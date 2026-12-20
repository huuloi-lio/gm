// =========================================================
// TRÍ TUỆ NHÂN TẠO (AI) 3 MỨC ĐỘ KHÓ: DỄ / VỪA / KHÓ
// Biết giữ khoảng cách, đỡ đòn, nhảy né đạn, dùng 3 kĩ năng
// và kích hoạt Ulti khi đầy nộ ở vị trí thuận lợi.
// =========================================================

import { Difficulty, FighterState, InputState, Projectile } from './types';

export function emptyInput(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    attack: false,
    skill1: false,
    skill2: false,
    skill3: false,
    ulti: false,
  };
}

export class FighterAI {
  private decisionTimer = 0;
  private currentAction: 'approach' | 'retreat' | 'strafe' | 'guard' = 'approach';
  private jumpCooldown = 0;

  public computeInput(
    ai: FighterState,
    opponent: FighterState,
    projectiles: Projectile[],
    difficulty: Difficulty,
    dt: number
  ): InputState {
    const input = emptyInput();
    if (ai.state === 'ko' || ai.state === 'ulti') return input;

    this.decisionTimer -= dt;
    this.jumpCooldown = Math.max(0, this.jumpCooldown - dt);

    const dx = opponent.x - ai.x;
    const dist = Math.abs(dx);
    const dirToOpp = dx >= 0 ? 1 : -1;

    // Tham số theo mức độ khó
    const reactRate = difficulty === 'hard' ? 0.14 : difficulty === 'normal' ? 0.28 : 0.48;
    const blockChance = difficulty === 'hard' ? 0.56 : difficulty === 'normal' ? 0.3 : 0.12;
    const skillChance = difficulty === 'hard' ? 0.55 : difficulty === 'normal' ? 0.32 : 0.16;
    const ultiChance = difficulty === 'hard' ? 0.72 : difficulty === 'normal' ? 0.45 : 0.25;

    // Kiểm tra đạn bay tới gần để né hoặc đỡ
    const incomingProj = projectiles.find(
      (p) =>
        p.owner !== ai.playerIndex &&
        Math.abs(p.x - ai.x) < 220 &&
        Math.abs(p.y - (ai.y - 52)) < 95 &&
        (p.x < ai.x ? p.vx > 0 : p.vx < 0)
    );

    if (incomingProj) {
      if (ai.scientistId === 'maxwell' && ai.cooldowns[1] <= 0 && difficulty !== 'easy') {
        input.skill2 = true;
        return input;
      }
      if (Math.random() < blockChance) {
        input.down = true;
        return input;
      }
      if (ai.onGround && this.jumpCooldown <= 0 && difficulty !== 'easy') {
        input.up = true;
        this.jumpCooldown = 0.75;
      }
    }

    // Đổi chiến thuật di chuyển định kỳ
    if (this.decisionTimer <= 0) {
      this.decisionTimer = reactRate + Math.random() * 0.24;
      const roll = Math.random();
      if (dist > 340) {
        this.currentAction = roll < 0.78 ? 'approach' : 'strafe';
      } else if (dist < 115) {
        if (opponent.state === 'attack' && roll < blockChance) {
          this.currentAction = 'guard';
        } else if (roll < 0.36) {
          this.currentAction = 'retreat';
        } else {
          this.currentAction = 'strafe';
        }
      } else {
        if (roll < 0.48) this.currentAction = 'approach';
        else if (roll < 0.75) this.currentAction = 'retreat';
        else this.currentAction = 'strafe';
      }
    }

    // Di chuyển
    if (this.currentAction === 'approach') {
      if (dirToOpp > 0) input.right = true;
      else input.left = true;
    } else if (this.currentAction === 'retreat') {
      if (dirToOpp > 0) input.left = true;
      else input.right = true;
    } else if (this.currentAction === 'guard') {
      input.down = true;
    }

    // Nhảy bất ngờ để tiếp cận hoặc né
    if (ai.onGround && this.jumpCooldown <= 0 && dist > 150 && dist < 380 && Math.random() < (difficulty === 'hard' ? 0.03 : 0.015)) {
      input.up = true;
      this.jumpCooldown = 1.1;
    }

    // Kích hoạt Ulti khi đầy nộ và đối thủ trong tầm hiệu quả
    if (ai.rage >= ai.maxRage && dist < 680 && Math.random() < ultiChance * dt * 5) {
      input.ulti = true;
      return input;
    }

    // Dùng kĩ năng theo tầm đánh và vai trò nhân vật
    if (Math.random() < skillChance * dt * 5.2) {
      // Kĩ năng 1: Tầm trung/xa
      if (ai.cooldowns[0] <= 0 && dist > 130 && dist < 620) {
        input.skill1 = true;
        return input;
      }
      // Kĩ năng 2: Khống chế / đánh dấu / lá chắn
      if (ai.cooldowns[1] <= 0) {
        const isDefensive2 = ai.scientistId === 'faraday' || ai.scientistId === 'maxwell';
        if ((isDefensive2 && opponent.state === 'attack') || (!isDefensive2 && dist < 440)) {
          input.skill2 = true;
          return input;
        }
      }
      // Kĩ năng 3: Dịch chuyển / lướt / lá chắn / vòng bảo vệ
      if (ai.cooldowns[2] <= 0) {
        if (ai.scientistId === 'newton' && dist < 310) {
          input.skill3 = true;
          return input;
        }
        if (ai.scientistId !== 'newton' && (dist < 260 || ai.hp < ai.maxHp * 0.55)) {
          input.skill3 = true;
          return input;
        }
      }
    }

    // Đánh thường cận chiến khi gần
    if (dist < 118 && Math.abs(opponent.y - ai.y) < 85 && Math.random() < (difficulty === 'hard' ? 0.14 : difficulty === 'normal' ? 0.08 : 0.045)) {
      input.attack = true;
    }

    return input;
  }
}
