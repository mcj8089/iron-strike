/**
 * ============================================================================
 * stage.js —— 关卡幕布过渡（原作 stage.js 1:1 移植）
 * ----------------------------------------------------------------------------
 * 节奏与原作一致：15px 高的横带逐条合拢（15 步）→ 停顿（约 39 帧）展示
 * 「STAGE N」战情牌 → 反向展开；展开时播放进场音。
 * 渲染替换为装甲闸门风格（警示斜纹 + 金属横梁 + 战情牌）。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import { linGrad, roundRect, rivet } from '../art/util.js';

const T = GAME_CONFIG.theme;

export class Stage {
  constructor(ctx, G) {
    this.ctx = ctx;              // 顶层舞台画布
    this.G = G;
    this.drawHeigth = 15;        // 原作横带高度
    this.level = 1;
    this.temp = 0;
    this.dir = 1;                // 1 合拢 / -1 展开
    this.isReady = false;        // 幕布完全打开
    this.mapInited = false;
  }

  init(level) {
    this.dir = 1;
    this.isReady = false;
    this.mapInited = false;
    this.level = level;
    this.temp = 0;
    this.ctx.clearRect(0, 0, 512, 448);
  }

  draw() {
    const g = this.ctx;
    if (this.dir === 1) {
      if (this.temp === 225) {
        /* 合拢完成：绘制战情牌 + 载入地图（原作在 225 时刻 initMap） */
        if (!this.mapInited) {
          this.G.initMap();
          this.mapInited = true;
        }
        this.drawBands(g, 225);
        this.drawPlaque(g, this.level);
      } else if (this.temp === 225 + 600) {
        /* 停顿结束（原作 600 帧）→ 反向展开 */
        this.temp = 225;
        this.dir = -1;
        g.clearRect(0, 0, 512, 448);
        this.G.audio.play('stage_in');
      } else if (this.temp < 448) {
        /* 合拢中：每帧只画当前新横带（原作节奏） */
        this.drawBand(g, this.temp);
      }
    } else {
      if (this.temp >= 0) {
        /* 展开：清除当前横带（原作 clearRect 节奏），战情牌保持 */
        g.clearRect(0, this.temp, 512, this.drawHeigth);
        this.drawPlaque(g, this.level, true);
      } else {
        g.clearRect(0, 0, 512, 448);
        this.isReady = true;
        return;
      }
    }
    this.temp += this.drawHeigth * this.dir;
  }

  /** 单条装甲横带（含警示斜纹边） */
  drawBand(g, y) {
    if (y >= 448) return;
    const shade = y % 30 === 0;
    g.fillStyle = linGrad(g, 0, y, 0, y + this.drawHeigth, [
      [0, shade ? '#4a5c42' : '#3c4c36'], [1, shade ? '#2c3a26' : '#24301f'],
    ]);
    g.fillRect(0, y, 512, this.drawHeigth - 1);
    if (shade) {
      rivet(g, 10, y + 7, 2.6, T.panelBolt);
      rivet(g, 502, y + 7, 2.6, T.panelBolt);
      this.hazardEdge(g, y + this.drawHeigth - 1);
    }
  }

  /** 装甲横带（合拢到 temp，展开时清除 temp 以下） */
  drawBands(g, temp) {
    for (let y = 0; y < temp; y += this.drawHeigth) {
      const shade = y % 30 === 0;
      g.fillStyle = linGrad(g, 0, y, 0, y + this.drawHeigth, [
        [0, shade ? '#4a5c42' : '#3c4c36'], [1, shade ? '#2c3a26' : '#24301f'],
      ]);
      g.fillRect(0, y, 512, this.drawHeigth - 1);
      /* 铆钉装饰 */
      if (y % 30 === 0) {
        rivet(g, 10, y + 7, 2.6, T.panelBolt);
        rivet(g, 502, y + 7, 2.6, T.panelBolt);
      }
    }
    /* 底部警示斜纹边 */
    const edge = Math.min(temp, 448);
    if (edge > 0 && this.dir === 1) {
      this.hazardEdge(g, edge - 5);
      this.hazardEdgeBottom(g, 448 - Math.min(temp, 448));
    }
  }

  hazardEdge(g, y) {
    if (y < 0) return;
    g.fillStyle = '#c9a02a';
    g.fillRect(0, y, 512, 5);
    g.fillStyle = '#232b1c';
    for (let x = -10; x < 512; x += 14) {
      g.beginPath();
      g.moveTo(x, y + 5); g.lineTo(x + 5, y);
      g.lineTo(x + 10, y); g.lineTo(x + 5, y + 5);
      g.closePath(); g.fill();
    }
  }

  hazardEdgeBottom(g, y) {
    if (y >= 448) return;
    g.fillStyle = '#c9a02a';
    g.fillRect(0, y, 512, 5);
    g.fillStyle = '#232b1c';
    for (let x = -10; x < 512; x += 14) {
      g.beginPath();
      g.moveTo(x, y); g.lineTo(x + 5, y + 5);
      g.lineTo(x + 10, y + 5); g.lineTo(x + 5, y);
      g.closePath(); g.fill();
    }
  }

  /** 战情牌：STAGE N（金属铭牌 + 铆钉 + 数字） */
  drawPlaque(g, level, dim = false) {
    g.save();
    if (dim) g.globalAlpha = 0.92;
    const px = 156, py = 196, pw = 200, ph = 56;
    /* 牌体 */
    g.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(g, px + 3, py + 4, pw, ph, 10); g.fill();
    g.fillStyle = linGrad(g, px, py, px, py + ph, [
      [0, '#5c7048'], [0.5, '#42543a'], [1, '#2c3a26'],
    ]);
    roundRect(g, px, py, pw, ph, 10); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 2;
    roundRect(g, px, py, pw, ph, 10); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1;
    roundRect(g, px + 2.5, py + 2.5, pw - 5, ph - 5, 8); g.stroke();
    /* 铆钉 */
    rivet(g, px + 12, py + 12, 3, T.panelBolt);
    rivet(g, px + pw - 12, py + 12, 3, T.panelBolt);
    rivet(g, px + 12, py + ph - 12, 3, T.panelBolt);
    rivet(g, px + pw - 12, py + ph - 12, 3, T.panelBolt);
    /* 文案 */
    const lang = this.G.lang;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '900 20px "Arial Black", Arial, sans-serif';
    g.fillStyle = '#ffcf3f';
    g.strokeStyle = 'rgba(30,20,4,0.9)';
    g.lineWidth = 3;
    const label = lang === 'zh' ? `第 ${level} 关` : `STAGE ${level}`;
    g.strokeText(label, px + pw / 2, py + ph / 2);
    g.fillText(label, px + pw / 2, py + ph / 2);
    g.restore();
  }
}
