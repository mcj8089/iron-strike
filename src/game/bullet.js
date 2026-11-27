/**
 * ============================================================================
 * bullet.js —— 子弹（原作 bullet.js 1:1 移植）
 * ----------------------------------------------------------------------------
 * 判定顺序与原作完全一致：越界 → 弹弹抵消 → 地图块 → 坦克。
 * 数值：速度 3 / 尺寸 6（白名单，禁止改动）。
 * ============================================================================
 */
import { BULLET_TYPE_PLAYER, UP, DOWN, LEFT, RIGHT } from './constants.js';
import { CheckIntersect, bulletMapCollision } from './collision.js';

export class Bullet {
  /**
   * @param {CanvasRenderingContext2D} ctx 实体层上下文
   * @param {object} owner 发射者（坦克）
   * @param {number} type 1=玩家弹 2=敌方弹
   * @param {number} dir 初始方向
   * @param {object} G 引擎全局状态（map/bulletArray/crackArray/audio 等）
   */
  constructor(ctx, owner, type, dir, G) {
    this.ctx = ctx;
    this.x = 0;
    this.y = 0;
    this.owner = owner;
    this.type = type;
    this.dir = dir;
    this.speed = 3;          // 原作白名单
    this.size = 6;           // 原作白名单
    this.hit = false;
    this.isDestroyed = false;
    this.G = G;
  }

  /** 每逻辑帧：绘制 + 移动 + 碰撞（与原作 draw() 一致） */
  draw() {
    const sp = this.G.sprites.bullet[this.dir];
    this.ctx.drawImage(sp, this.x, this.y, this.size, this.size);
    this.move();
  }

  move() {
    if (this.dir === UP) this.y -= this.speed;
    else if (this.dir === DOWN) this.y += this.speed;
    else if (this.dir === RIGHT) this.x += this.speed;
    else if (this.dir === LEFT) this.x -= this.speed;
    this.isHit();
  }

  isHit() {
    if (this.isDestroyed) return;
    const G = this.G;
    const map = G.map;

    /* ---- 越界检测（弹头贴边并引爆） ---- */
    if (this.x < map.offsetX) {
      this.x = map.offsetX; this.hit = true;
    } else if (this.x > map.offsetX + map.mapWidth - this.size) {
      this.x = map.offsetX + map.mapWidth - this.size; this.hit = true;
    }
    if (this.y < map.offsetY) {
      this.y = map.offsetY; this.hit = true;
    } else if (this.y > map.offsetY + map.mapHeight - this.size) {
      this.y = map.offsetY + map.mapHeight - this.size; this.hit = true;
    }

    /* ---- 弹弹抵消（仅阵营不同的子弹互消，原作规则） ---- */
    if (!this.hit) {
      const arr = G.bulletArray;
      for (let i = 0; i < arr.length; i++) {
        const other = arr[i];
        if (other !== this && this.owner.isAI !== other.owner.isAI
            && other.hit === false && CheckIntersect(other, this, 0)) {
          this.hit = true;
          other.hit = true;
          break;
        }
      }
    }

    /* ---- 地图块与坦克 ---- */
    if (!this.hit) {
      if (bulletMapCollision(this, map,
          () => {},                                   // 砖块破坏已在 map.updateMap 内处理
          () => { G.baseHit(); })) {                  // 哨塔被击中 → 战败
        this.hit = true;
      }

      if (this.type === BULLET_TYPE_PLAYER) {
        /* 玩家弹 → 打敌军 */
        for (let i = 0; i < G.enemyArray.length; i++) {
          const enemyObj = G.enemyArray[i];
          if (!enemyObj.isDestroyed && CheckIntersect(this, enemyObj, 0)) {
            if (enemyObj.lives > 1) {
              enemyObj.lives--;
            } else {
              enemyObj.distroy();
            }
            this.hit = true;
            break;
          }
        }
      } else {
        /* 敌方弹 → 打玩家（出生保护期内免伤，原作规则） */
        const p1 = G.player1, p2 = G.player2;
        if (p1.lives > 0 && CheckIntersect(this, p1, 0)) {
          if (!p1.isProtected && !p1.isDestroyed) p1.distroy();
          this.hit = true;
        } else if (p2.lives > 0 && CheckIntersect(this, p2, 0)) {
          if (!p2.isProtected && !p2.isDestroyed) p2.distroy();
          this.hit = true;
        }
      }
    }

    if (this.hit) this.distroy();
  }

  /** 子弹销毁：小火花爆炸（原作 distroy） */
  distroy() {
    this.isDestroyed = true;
    this.G.crackArray.push(new (this.G.CrackAnimation)(this.G.CRACK_TYPE_BULLET, this.ctx, this, this.G));
    if (!this.owner.isAI) {
      this.G.audio.play('bullet_hit');
    }
  }
}
