/**
 * ============================================================================
 * effects.js —— 爆炸帧动画（原作 crackAnimation.js 1:1 移植）
 * ----------------------------------------------------------------------------
 * 坦克爆炸 66px / 子弹火花 32px；播放节奏：正向 3 帧一步 → 到末帧倒放 →
 * 回到 0 帧结束（原作 tempDir 回弹算法，视觉上"炸开又收拢"的余韵）。
 * ============================================================================
 */
export const CRACK_TYPE_TANK = 'tank';
export const CRACK_TYPE_BULLET = 'bullet';

export class CrackAnimation {
  constructor(type, ctx, crackObj, G) {
    this.times = 0;
    this.ctx = ctx;
    this.frame = 0;
    this.posName = '';
    this.size = 0;
    this.isOver = false;
    this.tempDir = 1;
    this.owner = crackObj;
    this.G = G;

    if (type === CRACK_TYPE_TANK) {
      this.posName = 'boomTank';
      this.size = 66;
      this.frame = 4;      // 5 帧（0-4）
    } else {
      this.posName = 'boomBullet';
      this.size = 32;
      this.frame = 2;      // 3 帧（0-2）
    }
    /* 居中于爆炸物（原作算法） */
    this.x = crackObj.x + parseInt((crackObj.size - this.size) / 2);
    this.y = crackObj.y + parseInt((crackObj.size - this.size) / 2);
  }

  /** 每帧播放一步（原作 draw 1:1：gaptime=3） */
  draw() {
    const gaptime = 3;
    const temp = parseInt(this.times / gaptime);
    const frames = this.G.sprites[this.posName];
    const idx = Math.min(temp, frames.length - 1);
    this.ctx.drawImage(frames[idx], this.x, this.y, this.size, this.size);
    this.times += this.tempDir;
    if (this.times > this.frame * gaptime - parseInt(gaptime / 2)) {
      this.tempDir = -1;   // 到顶倒放
    }
    if (this.times <= 0) {
      this.isOver = true;
    }
  }
}
