// =========================================================
// SERVER EXPRESS + WEBSOCKET — KẾT NỐI TAY CẦM ĐIỆN THOẠI
// Chạy chung cổng 3000 với Vite middleware (dev) và static dist (prod)
// =========================================================

import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Giới hạn an toàn
const MAX_ROOMS = 500;
const MAX_MSG_BYTES = 4096;
const ROOM_TTL_MS = 30 * 60 * 1000;
const ROOM_CODE_RE = /^[A-Z0-9]{4,8}$/;
const ALLOWED_INPUT_KEYS = [
  'left',
  'right',
  'up',
  'down',
  'attack',
  'skill1',
  'skill2',
  'skill3',
  'ulti',
] as const;

type InputKey = (typeof ALLOWED_INPUT_KEYS)[number];
type PlayerSlot = 0 | 1;

interface Room {
  code: string;
  host: WebSocket;
  controllers: [WebSocket | null, WebSocket | null];
  lastActive: number;
}

const rooms = new Map<string, Room>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

function safeSend(ws: WebSocket | null, payload: unknown) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // Bỏ qua lỗi gửi trên socket đã đóng
  }
}

function broadcastRoomStatus(room: Room) {
  safeSend(room.host, {
    type: 'room:status',
    code: room.code,
    connected: [
      Boolean(room.controllers[0] && room.controllers[0].readyState === WebSocket.OPEN),
      Boolean(room.controllers[1] && room.controllers[1].readyState === WebSocket.OPEN),
    ],
  });
}

function cleanupRoom(code: string) {
  const room = rooms.get(code);
  if (!room) return;
  room.controllers.forEach((ctrl) => {
    if (ctrl && ctrl.readyState === WebSocket.OPEN) {
      safeSend(ctrl, { type: 'room:closed' });
      ctrl.close();
    }
  });
  rooms.delete(code);
}

// Dọn phòng không hoạt động định kỳ
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.lastActive > ROOM_TTL_MS || room.host.readyState !== WebSocket.OPEN) {
      cleanupRoom(code);
    }
  }
}, 60 * 1000).unref();

function sanitizeInputDelta(raw: unknown): Partial<Record<InputKey, boolean>> {
  if (!raw || typeof raw !== 'object') return {};
  const src = raw as Record<string, unknown>;
  const out: Partial<Record<InputKey, boolean>> = {};
  for (const k of ALLOWED_INPUT_KEYS) {
    if (typeof src[k] === 'boolean') {
      out[k] = src[k] as boolean;
    }
  }
  return out;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  // Kiểm tra trạng thái & lấy gợi ý URL công khai
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/room/:code', (req, res) => {
    const code = String(req.params.code || '').toUpperCase().trim();
    if (!ROOM_CODE_RE.test(code)) {
      res.status(400).json({ exists: false });
      return;
    }
    const room = rooms.get(code);
    if (!room) {
      res.json({ exists: false });
      return;
    }
    res.json({
      exists: true,
      connected: [
        Boolean(room.controllers[0] && room.controllers[0].readyState === WebSocket.OPEN),
        Boolean(room.controllers[1] && room.controllers[1].readyState === WebSocket.OPEN),
      ],
    });
  });

  const server = http.createServer(app);

  // WebSocket server chạy chung cổng 3000 tại đường dẫn /ws
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: MAX_MSG_BYTES,
  });

  wss.on('connection', (ws) => {
    let role: 'host' | 'controller' | null = null;
    let roomCode: string | null = null;
    let playerSlot: PlayerSlot | null = null;

    ws.on('message', (data) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(data.toString('utf8'));
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'ping') {
        safeSend(ws, { type: 'pong', ts: Date.now() });
        return;
      }

      // Máy tính (Host) tạo phòng
      if (msg.type === 'host:create') {
        if (role === 'host' && roomCode && rooms.has(roomCode)) {
          const existing = rooms.get(roomCode)!;
          existing.lastActive = Date.now();
          broadcastRoomStatus(existing);
          return;
        }
        if (rooms.size >= MAX_ROOMS) {
          safeSend(ws, { type: 'error', message: 'Máy chủ đang đầy phòng.' });
          return;
        }
        let code = generateRoomCode();
        while (rooms.has(code)) code = generateRoomCode();

        const room: Room = {
          code,
          host: ws,
          controllers: [null, null],
          lastActive: Date.now(),
        };
        rooms.set(code, room);
        role = 'host';
        roomCode = code;
        safeSend(ws, { type: 'host:created', code });
        broadcastRoomStatus(room);
        return;
      }

      // Điện thoại kết nối làm tay cầm P1 hoặc P2
      if (msg.type === 'controller:join') {
        const code = String(msg.code || '').toUpperCase().trim();
        const slot: PlayerSlot = msg.slot === 0 ? 0 : 1;
        if (!ROOM_CODE_RE.test(code)) {
          safeSend(ws, { type: 'error', message: 'Mã phòng không hợp lệ.' });
          return;
        }
        const room = rooms.get(code);
        if (!room || room.host.readyState !== WebSocket.OPEN) {
          safeSend(ws, { type: 'error', message: 'Không tìm thấy phòng chơi này trên máy tính.' });
          return;
        }

        // Nếu khe này đang có điện thoại cũ -> đá ra nhẹ nhàng
        const prevCtrl = room.controllers[slot];
        if (prevCtrl && prevCtrl !== ws && prevCtrl.readyState === WebSocket.OPEN) {
          safeSend(prevCtrl, { type: 'controller:replaced' });
          prevCtrl.close();
        }

        room.controllers[slot] = ws;
        room.lastActive = Date.now();
        role = 'controller';
        roomCode = code;
        playerSlot = slot;

        safeSend(ws, { type: 'controller:joined', code, slot });
        broadcastRoomStatus(room);
        return;
      }

      // Điện thoại gửi trạng thái nút bấm lên máy tính
      if (msg.type === 'controller:input') {
        if (role !== 'controller' || !roomCode || playerSlot === null) return;
        const room = rooms.get(roomCode);
        if (!room) return;
        room.lastActive = Date.now();
        const input = sanitizeInputDelta(msg.input);
        safeSend(room.host, {
          type: 'controller:input',
          slot: playerSlot,
          input,
        });
        return;
      }

      // Máy tính đồng bộ nhẹ trạng thái nhân vật (máu, nộ, hồi chiêu) về điện thoại
      if (msg.type === 'host:state') {
        if (role !== 'host' || !roomCode) return;
        const room = rooms.get(roomCode);
        if (!room) return;
        room.lastActive = Date.now();
        const slots = msg.slots;
        if (Array.isArray(slots)) {
          if (slots[0]) safeSend(room.controllers[0], { type: 'host:state', state: slots[0] });
          if (slots[1]) safeSend(room.controllers[1], { type: 'host:state', state: slots[1] });
        }
      }
    });

    ws.on('close', () => {
      if (!roomCode) return;
      const room = rooms.get(roomCode);
      if (!room) return;

      if (role === 'host' && room.host === ws) {
        cleanupRoom(roomCode);
      } else if (role === 'controller' && playerSlot !== null && room.controllers[playerSlot] === ws) {
        room.controllers[playerSlot] = null;
        // Xóa ngay mọi phím đang giữ để nhân vật không bị chạy kẹt
        safeSend(room.host, {
          type: 'controller:reset',
          slot: playerSlot,
        });
        broadcastRoomStatus(room);
      }
    });
  });

  // Mount Vite middleware khi dev hoặc phục vụ dist khi prod
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SCIENCE FIGHTERS server đang chạy tại http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Lỗi khởi động server:', err);
  process.exit(1);
});
