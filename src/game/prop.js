/**
 * ============================================================================
 * prop.js —— 战场道具（原作 prop.js 1:1 移植）
 * ----------------------------------------------------------------------------
 * 六种补给徽章（类型随机 0-5），判定/效果与原作一致：
 *   0 加命(+1)  1 全场冻结500帧  2 哨塔加固(钢板)500帧
 *   3 全歼在场敌军  4 整备(原作即无效果，保留占位)  5 玩家护盾500帧
 * 在场时长 600 帧；投放冷却由引擎 propTime 控制。
 * ============================================================================
 */
import { CheckIntersect } from './collision.js';

export class Prop {
  constructor(ctx, G) {
    this.ctx = ctx;
    this.x = 0;
    this.y = 0;
    this.duration = 600;      // 原作白名单
    this.type = 0;
    this.hit = false;
    this.width = 30;
    this.height = 28;
    this.size = 28;           // 碰撞尺寸（原作）
    this.isDestroyed = false;
    this.G = G;
  }

  /** 随机位置/类型投放（原作 init 1:1） */
  init() {
    this.duration = 600;
    this.type = parseInt(Math.random() * 6);
    this.x = parseInt(Math.random() * 384) + this.G.map.offsetX;
    this.y = parseInt(Math.random() * 384) + this.G.map.offsetY;
    this.isDestroyed = false;
    this.G.audio.play('spawn', { vol: 0.5 });
  }

  /** 每帧：倒计时 / 悬浮绘制 / 拾取判定（原作 draw 1:1） */
  draw() {
    if (this.duration > 0 && !this.isDestroyed) {
      /* 悬浮呼吸 + 金光闪（表现层） */
      const bob = Math.sin(this.duration * 0.08) * 2;
      this.ctx.save();
      this.ctx.globalAlpha = 0.9;
      this.ctx.drawImage(this.G.sprites.props[this.type], this.x, this.y + bob, this.width, this.height);
      this.ctx.restore();
      this.duration--;
      this.isHit();
    } else {
      this.isDestroyed = true;
    }
  }

  /** 玩家拾取判定 + 效果结算（原作 isHit 1:1） */
  isHit() {
    const G = this.G;
    let player = null;
    if (G.player1.lives > 0 && CheckIntersect(this, G.player1, 0)) {
      this.hit = true;
      player = G.player1;
    } else if (G.player2.lives > 0 && CheckIntersect(this, G.player2, 0)) {
      this.hit = true;
      player = G.player2;
    }
    if (this.hit) {
      G.audio.play('prop_pick');
      this.isDestroyed = true;
      this.applyEffect(player);
    }
  }

  /** 道具效果（原作 switch(type) 1:1） */
  applyEffect(player) {
    const G = this.G;
    switch (this.type) {
      case 0: // 加命
        player.lives++;
        G.audio.play('life_up');
        G.fxText(player.x, player.y, 'life');
        break;
      case 1: // 全场冻结
        G.emenyStopTime = 500;
        G.audio.play('freeze');
        for (const e of G.enemyArray) G.fxText(e.x, e.y, 'frost');
        break;
      case 2: // 哨塔加固：基座砖换成钢板（原作 GRID）
        G.map.updateMap([[23, 11], [23, 12], [23, 13], [23, 14], [24, 11], [24, 14], [25, 11], [25, 14]], 2);
        G.homeProtectedTime = 500;
        G.audio.play('shield_up');
        break;
      case 3: // 全歼在场敌军
        for (const e of G.enemyArray) e.distroy();
        break;
      case 4: // 整备（原作此类型无效果，1:1 保留）
        break;
      case 5: // 玩家护盾
        player.isProtected = true;
        player.protectedTime = 500;
        G.audio.play('shield_up');
        break;
    }
  }
}
