/**
 * ============================================================================
 * tank.js —— 坦克基类 / 玩家坦克 / 三类敌军坦克
 * ----------------------------------------------------------------------------
 * 移动、AI 转向、射击、碰撞回弹逻辑全部从原作 tank.js 1:1 移植：
 *  · 玩家速度 2；敌1 1.5(1血) / 敌2 1.0(2血) / 敌3 0.5(3血重甲)
 *  · 敌 AI：每 100 帧或撞墙时随机换向；每 50 帧以 60% 概率开火
 *  · 出场动画 34/35 帧，落地立即开一炮
 *  · 玩家出生保护 500 帧（能量罩闪烁）
 * 渲染层替换为精灵图集（4 方向预旋转位图）。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import { UP, DOWN, LEFT, RIGHT } from './constants.js';
import { tankMapCollision } from './collision.js';

const GP = GAME_CONFIG.gameplay;

export class Tank {
  constructor(ctx, G) {
    this.ctx = ctx;
    this.x = 0;
    this.y = 0;
    this.size = GP.tankSize;  // 32
    this.dir = UP;
    this.speed = 1;
    this.frame = 0;           // AI 换向计时
    this.hit = false;         // 本帧是否被阻挡
    this.isAI = false;
    this.isShooting = false;  // 弹丸在飞时为 true（原作单发限制）
    this.bullet = null;
    this.shootRate = 0.6;     // AI 射击概率（原作白名单）
    this.isDestroyed = false;
    this.tempX = 0;
    this.tempY = 0;
    this.G = G;
  }

  /**
   * 移动一步（原作 move 1:1）：先试探 tempX/tempY，被阻挡则贴墙回弹。
   * AI 坦克在全场冻结（emenyStopTime>0）时不移动。
   */
  move() {
    const G = this.G;
    if (this.isAI && G.emenyStopTime > 0) return;

    this.tempX = this.x;
    this.tempY = this.y;

    if (this.isAI) {
      this.frame++;
      if (this.frame % GP.aiTurnFrames === 0 || this.hit) {
        this.dir = parseInt(Math.random() * 4);   // 随机换向（原作逻辑）
        this.hit = false;
        this.frame = 0;
      }
    }

    if (this.dir === UP) this.tempY -= this.speed;
    else if (this.dir === DOWN) this.tempY += this.speed;
    else if (this.dir === RIGHT) this.tempX += this.speed;
    else if (this.dir === LEFT) this.tempX -= this.speed;

    this.isHit();
    if (!this.hit) {
      this.x = this.tempX;
      this.y = this.tempY;
    }
  }

  /** 阻挡检测（原作 isHit 1:1）：战场边界 + 地图块 */
  isHit() {
    const map = this.G.map;
    if (this.dir === LEFT) {
      if (this.x <= map.offsetX) { this.x = map.offsetX; this.hit = true; }
    } else if (this.dir === RIGHT) {
      if (this.x >= map.offsetX + map.mapWidth - this.size) {
        this.x = map.offsetX + map.mapWidth - this.size; this.hit = true;
      }
    } else if (this.dir === UP) {
      if (this.y <= map.offsetY) { this.y = map.offsetY; this.hit = true; }
    } else if (this.dir === DOWN) {
      if (this.y >= map.offsetY + map.mapHeight - this.size) {
        this.y = map.offsetY + map.mapHeight - this.size; this.hit = true;
      }
    }
    if (!this.hit) {
      if (tankMapCollision(this, map)) this.hit = true;
    }
  }

  /**
   * 射击（原作 shoot 1:1）：炮口按方向出弹；单发在飞期间不能再射。
   * @param {number} type 子弹类型
   */
  shoot(type) {
    const G = this.G;
    if (this.isAI && G.emenyStopTime > 0) return;
    if (this.isShooting) return;

    let tempX = this.x;
    let tempY = this.y;
    this.bullet = new G.Bullet(this.ctx, this, type, this.dir, G);
    const bs = this.bullet.size;
    if (this.dir === UP) {
      tempX = this.x + parseInt(this.size / 2) - parseInt(bs / 2);
      tempY = this.y - bs;
    } else if (this.dir === DOWN) {
      tempX = this.x + parseInt(this.size / 2) - parseInt(bs / 2);
      tempY = this.y + this.size;
    } else if (this.dir === LEFT) {
      tempX = this.x - bs;
      tempY = this.y + parseInt(this.size / 2) - parseInt(bs / 2);
    } else if (this.dir === RIGHT) {
      tempX = this.x + this.size;
      tempY = this.y + parseInt(this.size / 2) - parseInt(bs / 2);
    }
    this.bullet.x = tempX;
    this.bullet.y = tempY;
    if (!this.isAI) {
      G.audio.play('attack');
    } else {
      G.audio.play('enemy_fire', { vol: 0.6 });
    }
    this.bullet.draw();
    G.bulletArray.push(this.bullet);
    this.isShooting = true;
  }

  /** 坦克被击毁：大爆炸帧动画 + 音效（原作 distroy） */
  distroy() {
    this.isDestroyed = true;
    this.G.crackArray.push(new (this.G.CrackAnimation)('tank', this.ctx, this, this.G));
    this.G.audio.play('tank_boom');
    /* 战报统计（表现层，仅敌军计数） */
    if (this.G.stats && !this.playerIndex) this.G.stats.kills++;
  }
}

/* ---------------------------------------------------------------------- */
/* 玩家坦克                                                                */
/* ---------------------------------------------------------------------- */
export class PlayTank extends Tank {
  constructor(ctx, G, playerIndex = 1) {
    super(ctx, G);
    this.playerIndex = playerIndex;
    this.lives = GP.playerLives;          // 3 条命
    this.isProtected = true;              // 出生保护
    this.protectedTime = GP.protectedFrames; // 500 帧
    this.speed = GP.playerSpeed;          // 2
  }

  /** 玩家绘制（原作 draw 1:1）：护盾闪烁节律 parseInt((500-t)/5)%2 */
  draw() {
    this.hit = false;
    const sp = this.G.sprites.tank.player[this.dir];
    this.ctx.drawImage(sp, this.x - 1, this.y - 1, 34, 34);
    /* 履带移动微尘 */
    if (this.G.moving) {
      this.drawDust();
    }
    if (this.isProtected) {
      const temp = parseInt((GP.protectedFrames - this.protectedTime) / 5) % 2;
      this.ctx.drawImage(this.G.sprites.shield[temp], this.x, this.y, 32, 32);
      this.protectedTime--;
      if (this.protectedTime === 0) this.isProtected = false;
    }
  }

  /** 履带扬尘（表现层，不影响判定） */
  drawDust() {
    const g = this.ctx;
    g.save();
    const cx = this.x + 16, cy = this.y + 16;
    const a = -this.dir * Math.PI / 2 + Math.PI; // 车尾方向
    for (let i = 0; i < 2; i++) {
      const d = 14 + Math.random() * 6;
      const px = cx + Math.cos(a + (i ? 0.5 : -0.5)) * d * 0.6;
      const py = cy + Math.sin(a + (i ? 0.5 : -0.5)) * d * 0.6;
      g.fillStyle = `rgba(200,190,160,${0.14 + Math.random() * 0.1})`;
      g.beginPath();
      g.arc(px, py, 1.6 + Math.random() * 2.2, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  /** 玩家被毁音效（与敌军不同） */
  distroy() {
    this.isDestroyed = true;
    this.G.crackArray.push(new (this.G.CrackAnimation)('tank', this.ctx, this, this.G));
    this.G.audio.play('player_boom');
  }

  /** 重生（原作 renascenc 1:1）：生命-1、回出生点、重新保护 */
  renascenc(player) {
    this.lives--;
    this.dir = UP;
    this.isProtected = true;
    this.protectedTime = GP.protectedFrames;
    this.isDestroyed = false;
    const temp = player === 1 ? 129 : 256;
    this.x = temp + this.G.map.offsetX;
    this.y = 385 + this.G.map.offsetY;
  }
}

/* ---------------------------------------------------------------------- */
/* 敌军坦克工厂：三类共用同一绘制节奏，仅参数不同（原作三子类合并）        */
/* ---------------------------------------------------------------------- */
export class EnemyTank extends Tank {
  /**
   * @param {number} kind 0=敌1(快车) 1=敌2(中型) 2=敌3(重甲)
   */
  constructor(ctx, G, kind) {
    super(ctx, G);
    this.kind = kind;
    this.isAppear = false;                  // 出场动画未结束
    this.times = 0;
    this.lives = kind === 0 ? 1 : kind === 1 ? 2 : 3;
    this.isAI = true;
    this.speed = GP.enemySpeed[kind];       // 1.5 / 1.0 / 0.5
    this.appearFrames = GP.enemySpawnAnim[kind]; // 34 / 35 / 35
  }

  /** 精灵键：敌3 按剩余装甲换外观（lives 3→e3_0, 2→e3_1, 1→e3_2） */
  get spriteKey() {
    if (this.kind === 0) return 'e1';
    if (this.kind === 1) return 'e2';
    return 'e3_' + Math.min(2, 3 - this.lives);
  }

  draw() {
    this.times++;
    const G = this.G;
    if (!this.isAppear) {
      /* ---- 空降传送动画（7 帧，原作星标节奏 parseInt(times/5)%7） ---- */
      const temp = parseInt(this.times / 5) % 7;
      this.ctx.drawImage(G.sprites.spawn[temp], this.x, this.y, 32, 32);
      if (this.times === this.appearFrames) {
        this.isAppear = true;
        this.times = 0;
        this.shoot(2);   // 落地立即开一炮（原作规则）
      }
      return;
    }
    /* ---- 正常战斗绘制 ---- */
    this.ctx.drawImage(G.sprites.tank[this.spriteKey][this.dir], this.x - 1, this.y - 1, 34, 34);
    /* 每 50 帧判定射击（60% 概率，原作白名单） */
    if (this.times % GP.enemyShootGap === 0) {
      if (Math.random() < this.shootRate) this.shoot(2);
      this.times = 0;
    }
    this.move();
  }
}
