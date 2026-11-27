/**
 * ============================================================================
 * sprites.js —— 精灵工厂（全部美术资产程序化绘制）
 * ----------------------------------------------------------------------------
 * 美术风格：欧美卡通玩具兵（明快饱和配色 + 金属/塑料材质 + 柔和光影）。
 * 所有造型均为「完整形体 + 分层材质」：装甲板有倒角高光、履带有链节细节、
 * 爆炸有多层火舌与烟尘、水面有波峰泡沫动画 —— 绝无裸几何占位拼凑。
 * 与原作像素图仅保留「功能对应」关系，造型/剪影/配色全部重新设计。
 *
 * 预渲染：启动时一次性烘焙到离屏画布（高分辨率），运行期仅做位块拷贝，
 * 保证 50Hz 逻辑帧下的渲染开销与原作一致。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import {
  roundRect, linGrad, radGrad, vGrad, softShadow, rivet, metalFill,
  makeCanvas, renderSprite, seededRand,
} from './util.js';

const T = GAME_CONFIG.theme;
const SS = 4; // 精灵超采样倍率（32px 坦克 → 128px 离屏，运行期缩回，边缘平滑）

/* ---------------------------------------------------------------------- */
/* 坦克造型绘制（顶视图，车头朝上，绘制在 34x34 逻辑框内）                 */
/* ---------------------------------------------------------------------- */

/**
 * 履带：圆角长条 + 等距链节 + 侧缘高光
 * (cx 为履带中心x, y 顶部, w 宽, h 高)
 */
function drawTrack(g, cx, y, w, h) {
  const r = w / 2;
  g.save();
  /* 投影 */
  g.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(g, cx - w / 2 + 1, y + 1.5, w, h, r); g.fill();
  /* 橡胶主体 */
  g.fillStyle = linGrad(g, cx - w / 2, y, cx + w / 2, y, [
    [0, T.track[2]], [0.3, T.track[1]], [0.65, T.track[0]], [1, T.track[2]],
  ]);
  roundRect(g, cx - w / 2, y, w, h, r); g.fill();
  /* 链节：横向刻痕 */
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1.1;
  for (let ly = y + 3; ly < y + h - 2; ly += 3.2) {
    g.beginPath(); g.moveTo(cx - w / 2 + 1.2, ly); g.lineTo(cx + w / 2 - 1.2, ly); g.stroke();
  }
  /* 链节亮肩 */
  g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 0.8;
  for (let ly = y + 3.9; ly < y + h - 2; ly += 3.2) {
    g.beginPath(); g.moveTo(cx - w / 2 + 1.6, ly); g.lineTo(cx + w / 2 - 1.6, ly); g.stroke();
  }
  /* 外缘描边 */
  g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 0.8;
  roundRect(g, cx - w / 2, y, w, h, r); g.stroke();
  g.restore();
}

/**
 * 车体装甲：圆角主板 + 前部倾斜装甲 + 面板线 + 铆钉 + 边缘光
 * colors = [亮, 中, 暗]
 */
function drawHull(g, x, y, w, h, colors, wide = false) {
  const [light, mid, dark] = colors;
  const r = 3;
  /* 底影 */
  g.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(g, x + 0.5, y + 1.5, w, h, r); g.fill();
  /* 主体渐变（车头亮 → 车尾暗） */
  g.fillStyle = linGrad(g, 0, y, 0, y + h, [
    [0, light], [0.42, mid], [1, dark],
  ]);
  roundRect(g, x, y, w, h, r); g.fill();
  /* 前部倾斜装甲板（浅色梯形斜面） */
  g.fillStyle = linGrad(g, 0, y, 0, y + h * 0.34, [
    [0, 'rgba(255,255,255,0.42)'], [1, 'rgba(255,255,255,0.05)'],
  ]);
  g.beginPath();
  g.moveTo(x + r * 0.4, y + h * 0.30);
  g.lineTo(x + w - r * 0.4, y + h * 0.30);
  g.lineTo(x + w - r - (wide ? 1 : 0), y + h * 0.10);
  g.quadraticCurveTo(x + w - r - (wide ? 1 : 0), y, x + w - r - 1.4, y);
  g.lineTo(x + r + 1.4, y);
  g.quadraticCurveTo(x + r, y, x + r + (wide ? 1 : 0), y + h * 0.10);
  g.closePath(); g.fill();
  /* 侧裙板暗缘 */
  g.fillStyle = 'rgba(0,0,0,0.22)';
  g.fillRect(x + 0.8, y + h * 0.55, 1.6, h * 0.4);
  g.fillRect(x + w - 2.4, y + h * 0.55, 1.6, h * 0.4);
  /* 尾部排气格栅 */
  g.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(g, x + w / 2 - 3.2, y + h - 4.6, 6.4, 3, 1.2); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 0.7;
  for (let i = 0; i < 3; i++) {
    const gy = y + h - 4 + i * 0.9;
    g.beginPath(); g.moveTo(x + w / 2 - 2.6, gy); g.lineTo(x + w / 2 + 2.6, gy); g.stroke();
  }
  /* 面板线 + 铆钉 */
  g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 0.8;
  roundRect(g, x + 1.6, y + 1.6, w - 3.2, h - 3.2, r - 1); g.stroke();
  const rr = 0.9;
  rivet(g, x + 2.6, y + 2.6, rr, mid);
  rivet(g, x + w - 2.6, y + 2.6, rr, mid);
  rivet(g, x + 2.6, y + h - 2.8, rr, mid);
  rivet(g, x + w - 2.6, y + h - 2.8, rr, mid);
  /* 整体描边 */
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 0.9;
  roundRect(g, x, y, w, h, r); g.stroke();
}

/**
 * 炮塔：圆润多边形基座 + 球面高光 + 舱盖 + 阵营徽章
 */
function drawTurret(g, cx, cy, r, colors, emblem) {
  const [light, mid, dark] = colors;
  /* 塔底阴影 */
  softShadow(g, cx, cy + r * 0.75, r * 1.05, r * 0.5, 0.4);
  /* 塔身：八边形圆化 */
  const path = (gg, dx = 0, dy = 0) => {
    gg.beginPath();
    const n = 8, off = Math.PI / 8;
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * Math.PI * 2;
      const px = cx + dx + Math.cos(a) * r * 1.04;
      const py = cy + dy + Math.sin(a) * r * 0.98;
      i === 0 ? gg.moveTo(px, py) : gg.lineTo(px, py);
    }
    gg.closePath();
  };
  g.fillStyle = 'rgba(0,0,0,0.35)'; path(g, 0.6, 1.2); g.fill();
  g.fillStyle = radGrad(g, cx - r * 0.3, cy - r * 0.4, r * 0.15, r * 1.35, [
    [0, light], [0.55, mid], [1, dark],
  ]);
  path(g); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 0.9; path(g); g.stroke();
  /* 球面高光 */
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.beginPath(); g.ellipse(cx - r * 0.32, cy - r * 0.42, r * 0.42, r * 0.28, -0.6, 0, Math.PI * 2); g.fill();
  /* 舱盖 */
  g.fillStyle = linGrad(g, cx, cy - 1, cx, cy + 4, [
    [0, light], [1, dark],
  ]);
  g.beginPath(); g.ellipse(cx + r * 0.30, cy + r * 0.34, r * 0.38, r * 0.30, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 0.7; g.stroke();
  /* 阵营徽章 */
  drawEmblem(g, cx - r * 0.34, cy - r * 0.05, emblem);
}

/** 阵营徽章：player 星徽 / e1 闪电 / e2 双弹 / e3 盾徽 */
function drawEmblem(g, x, y, kind) {
  g.save();
  g.translate(x, y);
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.strokeStyle = 'rgba(255,255,255,0.92)';
  g.lineWidth = 1.2;
  if (kind === 'player') {
    /* 五角星徽 */
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * (Math.PI * 4 / 5);
      const px = Math.cos(a) * 2.6, py = Math.sin(a) * 2.6;
      i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
    }
    g.closePath(); g.fill();
  } else if (kind === 'e1') {
    /* 闪电 */
    g.beginPath();
    g.moveTo(0.8, -2.8); g.lineTo(-1.4, 0.3); g.lineTo(0.1, 0.3);
    g.lineTo(-0.8, 2.8); g.lineTo(1.6, -0.5); g.lineTo(0.1, -0.5);
    g.closePath(); g.fill();
  } else if (kind === 'e2') {
    /* 交叉双弹 */
    g.beginPath(); g.ellipse(-1.1, -0.9, 1.5, 0.75, -0.7, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(1.1, 0.9, 1.5, 0.75, -0.7, 0, Math.PI * 2); g.fill();
  } else {
    /* 盾形 */
    g.beginPath();
    g.moveTo(0, -2.8); g.lineTo(2.3, -1.7); g.lineTo(2.3, 0.4);
    g.quadraticCurveTo(2.3, 2.2, 0, 3); g.quadraticCurveTo(-2.3, 2.2, -2.3, 0.4);
    g.lineTo(-2.3, -1.7); g.closePath(); g.fill();
    g.fillStyle = 'rgba(90,60,140,0.85)';
    g.beginPath();
    g.moveTo(0, -1.7); g.lineTo(1.5, -0.9); g.lineTo(1.5, 0.4);
    g.quadraticCurveTo(1.5, 1.6, 0, 2.2); g.quadraticCurveTo(-1.5, 1.6, -1.5, 0.4);
    g.lineTo(-1.5, -0.9); g.closePath(); g.fill();
  }
  g.restore();
}

/**
 * 单辆坦克完整绘制（车头朝上，34x34 框，中心 17,17）
 * spec = { hull:{x,y,w,h}, trackW, turret:{cy,r}, barrel:{w,top}, colors, emblem, barrelLen }
 */
function paintTank(g, spec) {
  const c = 17;
  const col = spec.colors;
  /* 全车投影 */
  softShadow(g, c, c + 1.5, 14.5, 14, 0.38);
  /* 炮管（在车体下层先画，被炮塔压住根部） */
  const bw = spec.barrel.w;
  const bx = c - bw / 2;
  const bTop = spec.barrel.top;
  const bBot = spec.turret.cy + 2;
  g.fillStyle = 'rgba(0,0,0,0.4)';
  roundRect(g, bx + 0.5, bTop - 1, bw, bBot - bTop + 1, bw / 2); g.fill();
  metalFill(g, bx, bTop, bw, bBot - bTop, [col[0], col[1], col[2]], true);
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 0.7;
  roundRect(g, bx, bTop, bw, bBot - bTop, bw / 2); g.stroke();
  /* 炮口制退器（加粗段） */
  const mw = bw + 1.8;
  g.fillStyle = 'rgba(0,0,0,0.4)';
  roundRect(g, c - mw / 2 + 0.5, bTop - 2.6, mw, 4.2, 1.4); g.fill();
  metalFill(g, c - mw / 2, bTop - 3, mw, 4, [col[0], col[1], col[2]], true);
  g.strokeStyle = 'rgba(0,0,0,0.5)';
  roundRect(g, c - mw / 2, bTop - 3, mw, 4, 1.4); g.stroke();
  g.fillStyle = 'rgba(0,0,0,0.65)';
  roundRect(g, c - mw / 2 + 0.8, bTop - 2.2, mw - 1.6, 1.1, 0.5); g.fill();
  /* 履带 */
  const hw = spec.hull.w;
  drawTrack(g, c - hw / 2 + spec.trackW / 2 - 1.2, 3.2, spec.trackW, 26);
  drawTrack(g, c + hw / 2 - spec.trackW / 2 + 1.2, 3.2, spec.trackW, 26);
  /* 车体 */
  drawHull(g, c - hw / 2, spec.hull.y, hw, spec.hull.h, col, spec.heavy);
  /* 炮塔 */
  drawTurret(g, c, spec.turret.cy, spec.turret.r, col, spec.emblem);
}

/* 六种坦克规格：玩家 / 敌1(快车) / 敌2(中型) / 敌3 重甲三段损毁态 */
const TANK_SPECS = {
  player: {
    hull: { x: 0, y: 6, w: 16, h: 22 }, trackW: 6.4, turret: { cy: 15.5, r: 6.6 },
    barrel: { w: 3.2, top: 2.2 }, colors: T.playerBody, emblem: 'player',
  },
  e1: {
    hull: { x: 0, y: 6.5, w: 15, h: 21 }, trackW: 5.8, turret: { cy: 15.5, r: 6 },
    barrel: { w: 2.9, top: 2.6 }, colors: T.enemy1Body, emblem: 'e1',
  },
  e2: {
    hull: { x: 0, y: 6, w: 16.5, h: 22 }, trackW: 6.6, turret: { cy: 15.5, r: 6.8 },
    barrel: { w: 3.2, top: 2.2 }, colors: T.enemy2Body, emblem: 'e2',
  },
  /* 敌3：重甲三态 —— 甲 3/2/1 由厚到薄，甲越少车体越暗、装甲裙越少 */
  e3_0: {
    hull: { x: 0, y: 5.5, w: 18.5, h: 23 }, trackW: 6.2, turret: { cy: 15, r: 7.6 },
    barrel: { w: 3.6, top: 1.6 }, colors: T.enemy3Body, emblem: 'e3', heavy: true, skirt: true,
  },
  e3_1: {
    hull: { x: 0, y: 5.8, w: 17.5, h: 22.5 }, trackW: 6.2, turret: { cy: 15.2, r: 7.2 },
    barrel: { w: 3.6, top: 1.9 }, colors: T.enemy3Body2, emblem: 'e3', heavy: true,
  },
  e3_2: {
    hull: { x: 0, y: 6.2, w: 16, h: 22 }, trackW: 6.2, turret: { cy: 15.5, r: 6.8 },
    barrel: { w: 3.4, top: 2.2 }, colors: T.enemy3Body, emblem: 'e3',
  },
};

/* ---------------------------------------------------------------------- */
/* 地形块绘制（16x16 逻辑尺寸）                                            */
/* ---------------------------------------------------------------------- */

/** 砖墙：错缝双层砖 + 每块斜面高光 + 深缝 */
function paintBrick(g) {
  const rnd = seededRand(52);
  g.fillStyle = T.brickGap; g.fillRect(0, 0, 16, 16);
  const bw = 7.4, bh = 7.2;
  for (let row = 0; row < 2; row++) {
    const off = row === 0 ? 0.2 : -3.6;
    for (let i = -1; i < 3; i++) {
      const x = off + i * (bw + 0.6);
      const y = row * (bh + 0.6) + 0.3;
      const [light, mid, dark] = T.brick;
      const tint = rnd();
      g.fillStyle = linGrad(g, x, y, x, y + bh, [
        [0, light], [0.55, mid], [1, dark],
      ]);
      if (tint > 0.72) g.globalAlpha = 0.88;
      roundRect(g, x, y, bw, bh, 1.4); g.fill();
      g.globalAlpha = 1;
      /* 砖面高光 */
      g.fillStyle = 'rgba(255,255,255,0.2)';
      roundRect(g, x + 0.9, y + 0.8, bw - 1.8, 1.7, 0.8); g.fill();
      /* 边缘 */
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 0.6;
      roundRect(g, x, y, bw, bh, 1.4); g.stroke();
    }
  }
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 15, 16, 1);
}

/** 钢板：拉丝金属 + 四角铆钉 + 斜面倒角 */
function paintSteel(g) {
  g.fillStyle = linGrad(g, 0, 0, 16, 16, [
    [0, T.steel[0]], [0.5, T.steel[1]], [1, T.steel[2]],
  ]);
  g.fillRect(0, 0, 16, 16);
  /* 拉丝 */
  const rnd = seededRand(7);
  g.strokeStyle = 'rgba(255,255,255,0.1)'; g.lineWidth = 0.7;
  for (let i = 0; i < 7; i++) {
    const y = rnd() * 16;
    g.beginPath(); g.moveTo(1, y); g.lineTo(15, y + (rnd() - 0.5) * 2); g.stroke();
  }
  g.strokeStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 6; i++) {
    const y = rnd() * 16;
    g.beginPath(); g.moveTo(1, y); g.lineTo(15, y + (rnd() - 0.5) * 2); g.stroke();
  }
  /* 倒角 */
  g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(0.5, 15.4); g.lineTo(0.5, 0.5); g.lineTo(15.4, 0.5); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.4)';
  g.beginPath(); g.moveTo(15.5, 0.8); g.lineTo(15.5, 15.5); g.lineTo(0.8, 15.5); g.stroke();
  /* 四角铆钉 */
  rivet(g, 3, 3, 1.5, T.steelRivet);
  rivet(g, 13, 3, 1.5, T.steelRivet);
  rivet(g, 3, 13, 1.5, T.steelRivet);
  rivet(g, 13, 13, 1.5, T.steelRivet);
}

/** 草丛：多层叶簇 + 亮斑，顶视图灌木 */
function paintGrass(g) {
  const rnd = seededRand(99);
  /* 底层暗叶 */
  const blob = (x, y, rx, ry, rot, fill) => {
    g.fillStyle = fill;
    g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill();
  };
  for (let i = 0; i < 7; i++) {
    blob(rnd() * 14 + 1, rnd() * 14 + 1, 3.6 + rnd() * 2.4, 2.6 + rnd() * 1.8, rnd() * 3, T.grass[2]);
  }
  /* 中层主叶 */
  for (let i = 0; i < 6; i++) {
    blob(rnd() * 13 + 1.5, rnd() * 13 + 1.5, 3 + rnd() * 2, 2.2 + rnd() * 1.6, rnd() * 3, T.grass[1]);
  }
  /* 上层受光叶 */
  for (let i = 0; i < 5; i++) {
    blob(rnd() * 12 + 2, rnd() * 12 + 2, 2.2 + rnd() * 1.6, 1.6 + rnd() * 1.2, rnd() * 3, T.grass[0]);
  }
  /* 叶尖高光点 */
  g.fillStyle = 'rgba(220,255,160,0.55)';
  for (let i = 0; i < 8; i++) {
    g.beginPath(); g.arc(rnd() * 13 + 1.5, rnd() * 13 + 1.5, 0.6 + rnd() * 0.5, 0, Math.PI * 2); g.fill();
  }
}

/** 河流：两帧动画（波峰错位） */
function paintWater(g, frame) {
  g.fillStyle = linGrad(g, 0, 0, 0, 16, [
    [0, T.water[1]], [0.5, T.water[0]], [1, T.water[2]],
  ]);
  g.fillRect(0, 0, 16, 16);
  const ph = frame === 0 ? 0 : 4;
  /* 波峰泡沫弧 */
  for (let i = 0; i < 3; i++) {
    const y = 2.5 + i * 5 + (ph % 8) * 0.4;
    g.strokeStyle = T.waterFoam;
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(-2 + (i % 2) * 4, y);
    g.quadraticCurveTo(4 + (i % 2) * 4, y - 2.4, 10 + (i % 2) * 4, y);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(1 + (i % 2) * 5, y + 1.4);
    g.quadraticCurveTo(6 + (i % 2) * 4, y - 0.6, 12 + (i % 2) * 3, y + 1.2);
    g.stroke();
  }
  /* 闪光点 */
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.beginPath(); g.arc(4 + ph, 4, 0.7, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(11 - ph, 12, 0.6, 0, Math.PI * 2); g.fill();
}

/** 冰面：淡蓝半透明 + 裂纹 + 星芒反光 */
function paintIce(g) {
  g.fillStyle = linGrad(g, 0, 0, 16, 16, [
    [0, T.ice[0]], [0.6, T.ice[1]], [1, T.ice[2]],
  ]);
  g.fillRect(0, 0, 16, 16);
  /* 裂纹（自然冰裂纹理） */
  g.strokeStyle = 'rgba(90,140,170,0.55)'; g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(1, 5); g.lineTo(6, 7.5); g.lineTo(9, 5.5); g.lineTo(15, 8);
  g.moveTo(6, 7.5); g.lineTo(5, 12); g.lineTo(8, 15);
  g.moveTo(11, 1); g.lineTo(9.5, 5); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 0.5;
  g.beginPath(); g.moveTo(1.5, 5.5); g.lineTo(6, 8); g.lineTo(9, 6); g.stroke();
  /* 星芒反光 */
  g.fillStyle = 'rgba(255,255,255,0.9)';
  const star = (x, y, r) => {
    g.beginPath();
    g.moveTo(x - r, y); g.lineTo(x + r, y);
    g.moveTo(x, y - r); g.lineTo(x, y + r);
    g.moveTo(x - r * 0.5, y - r * 0.5); g.lineTo(x + r * 0.5, y + r * 0.5);
    g.moveTo(x - r * 0.5, y + r * 0.5); g.lineTo(x + r * 0.5, y - r * 0.5);
    g.lineWidth = 0.6; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.stroke();
  };
  star(4, 11, 1.6); star(12, 3, 1.3);
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.beginPath(); g.arc(12, 3, 0.8, 0, Math.PI * 2); g.fill();
}

/* ---------------------------------------------------------------------- */
/* 指挥哨塔（老家）—— 全新造型：石基 + 金色信标塔 + 能量核心              */
/* ---------------------------------------------------------------------- */

function paintTower(g, dead) {
  /* 石砌基座 */
  const stone = dead ? ['#6f7570', '#585e58', '#444a44'] : T.towerStone;
  g.fillStyle = stone[1];
  roundRect(g, 2, 21, 28, 10.5, 2); g.fill();
  /* 石块 */
  const rnd = seededRand(dead ? 3 : 5);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 4; i++) {
      const x = 3 + i * 6.6 + (row % 2) * 1.4;
      const y = 22.4 + row * 4.4;
      g.fillStyle = linGrad(g, x, y, x, y + 3.8, [
        [0, stone[0]], [1, stone[2]],
      ]);
      roundRect(g, x, y, 5.6, 3.8, 1); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 0.5;
      roundRect(g, x, y, 5.6, 3.8, 1); g.stroke();
    }
  }
  /* 塔身 */
  if (!dead) {
    /* 金色塔身（上窄下宽的堡垒梯形） */
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath(); g.moveTo(9.5, 5.5); g.lineTo(22.5, 5.5); g.lineTo(24.5, 21.5); g.lineTo(7.5, 21.5); g.closePath(); g.fill();
    g.fillStyle = linGrad(g, 7, 4, 25, 21, [
      [0, T.tower[0]], [0.55, T.tower[1]], [1, T.tower[2]],
    ]);
    g.beginPath();
    g.moveTo(9, 4.5); g.lineTo(23, 4.5); g.lineTo(25, 21.5); g.lineTo(7, 21.5); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(90,60,10,0.6)'; g.lineWidth = 1;
    g.stroke();
    /* 砖缝细节 */
    g.strokeStyle = 'rgba(120,80,20,0.5)'; g.lineWidth = 0.7;
    for (let i = 1; i < 4; i++) {
      const y = 4.5 + i * 4.2;
      const w2 = 4.5 + i * 0.9;
      g.beginPath(); g.moveTo(16 - w2, y); g.lineTo(16 + w2, y); g.stroke();
    }
    /* 能量核心：发光宝石 */
    g.fillStyle = radGrad(g, 15, 12.5, 0.5, 5, [
      [0, '#fff8d0'], [0.4, '#ffd75e'], [1, '#c77f16'],
    ]);
    g.beginPath();
    g.moveTo(16, 7.5); g.quadraticCurveTo(20.5, 10.5, 19.5, 14.5);
    g.quadraticCurveTo(18, 17.5, 16, 17.8);
    g.quadraticCurveTo(14, 17.5, 12.5, 14.5);
    g.quadraticCurveTo(11.5, 10.5, 16, 7.5);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath(); g.ellipse(14.4, 11, 1.3, 2, -0.4, 0, Math.PI * 2); g.fill();
    /* 塔顶尖 + 小旗 */
    g.fillStyle = T.tower[1];
    g.beginPath(); g.moveTo(16, 0.5); g.lineTo(21.5, 6.5); g.lineTo(10.5, 6.5); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(90,60,10,0.6)'; g.stroke();
    g.strokeStyle = '#5a4a2a'; g.lineWidth = 1.1;
    g.beginPath(); g.moveTo(16, 0.8); g.lineTo(16, -0.5); g.stroke();
    g.fillStyle = '#e85d4a';
    g.beginPath();
    g.moveTo(16.4, -0.4); g.quadraticCurveTo(21, 0.6, 25, -0.8);
    g.quadraticCurveTo(21, 2.4, 16.4, 1.6); g.closePath(); g.fill();
  } else {
    /* 被毁：碎石堆 + 断裂金块 + 余烬 */
    const rubble = (x, y, r, col) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x - r, y + r * 0.5);
      g.lineTo(x - r * 0.4, y - r * 0.7);
      g.lineTo(x + r * 0.5, y - r * 0.5);
      g.lineTo(x + r, y + r * 0.4);
      g.lineTo(x + r * 0.2, y + r * 0.9);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 0.6; g.stroke();
    };
    rubble(9, 18, 4.5, stone[0]);
    rubble(20, 19, 5, stone[2]);
    rubble(15, 15, 3.4, T.tower[2]);
    rubble(13, 20, 3, stone[1]);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath(); g.ellipse(15, 20, 11, 4, 0, 0, Math.PI * 2); g.fill();
    /* 余烬红点 */
    g.fillStyle = '#e85d4a';
    g.beginPath(); g.arc(11, 16.5, 0.9, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(19.5, 17.5, 0.7, 0, Math.PI * 2); g.fill();
  }
}

/* ---------------------------------------------------------------------- */
/* 特效帧                                                                  */
/* ---------------------------------------------------------------------- */

/** 坦克爆炸：5 帧膨胀火球（层叠火舌 + 烟团 + 火花），66x66 */
function paintBoomTank(g, f, size) {
  const t = f / 4;                       // 0..1 展开进度
  const R = size * (0.18 + 0.30 * t);
  const c = size / 2;
  /* 外圈烟尘 */
  g.fillStyle = radGrad(g, c, c, R * 0.4, R * 1.35, [
    [0, 'rgba(70,60,55,0.65)'], [0.7, 'rgba(60,55,50,0.35)'], [1, 'rgba(60,55,50,0)'],
  ]);
  g.beginPath(); g.arc(c, c, R * 1.35, 0, Math.PI * 2); g.fill();
  /* 火舌（6 瓣贝塞尔火焰） */
  const petals = 6;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2 + f * 0.5;
    const len = R * (1.0 + 0.38 * Math.sin(i * 2.3 + f));
    const w2 = R * 0.52;
    const px = c + Math.cos(a) * len, py = c + Math.sin(a) * len;
    g.fillStyle = linGrad(g, c, c, px, py, [
      [0, 'rgba(255,120,20,0.9)'], [1, 'rgba(230,60,10,0)'],
    ]);
    g.beginPath();
    g.moveTo(c + Math.cos(a + 1.4) * R * 0.5, c + Math.sin(a + 1.4) * R * 0.5);
    g.quadraticCurveTo(c + Math.cos(a) * len * 1.15, c + Math.sin(a) * len * 1.15, px, py);
    g.quadraticCurveTo(c + Math.cos(a) * len * 0.8, c + Math.sin(a) * len * 0.8, c + Math.cos(a - 1.4) * R * 0.5, c + Math.sin(a - 1.4) * R * 0.5);
    g.closePath(); g.fill();
  }
  /* 主火球 */
  g.fillStyle = radGrad(g, c - R * 0.15, c - R * 0.15, R * 0.1, R * 1.05, [
    [0, '#fff8d0'], [0.3, '#ffd23f'], [0.62, '#ff7a1e'], [0.85, '#e6410e'], [1, 'rgba(180,40,10,0.15)'],
  ]);
  g.beginPath(); g.arc(c, c, R * 1.02, 0, Math.PI * 2); g.fill();
  /* 白热核心（前 3 帧） */
  if (f < 3) {
    g.fillStyle = radGrad(g, c, c, 0, R * 0.62, [
      [0, '#ffffff'], [0.6, 'rgba(255,240,180,0.9)'], [1, 'rgba(255,200,80,0)'],
    ]);
    g.beginPath(); g.arc(c, c, R * 0.62, 0, Math.PI * 2); g.fill();
  }
  /* 飞散火花 */
  const rnd = seededRand(f * 17 + 3);
  g.strokeStyle = 'rgba(255,190,60,0.9)'; g.lineWidth = size * 0.02;
  for (let i = 0; i < 8; i++) {
    const a = rnd() * Math.PI * 2;
    const d1 = R * (0.8 + rnd() * 0.5), d2 = d1 + R * 0.3;
    g.beginPath();
    g.moveTo(c + Math.cos(a) * d1, c + Math.sin(a) * d1);
    g.lineTo(c + Math.cos(a) * d2, c + Math.sin(a) * d2);
    g.stroke();
  }
}

/** 子弹命中小火花：3 帧，32x32 */
function paintBoomBullet(g, f) {
  const c = 16;
  const t = f / 2;
  const R = 4 + t * 7;
  /* 光晕 */
  g.fillStyle = radGrad(g, c, c, 0, R * 1.4, [
    [0, 'rgba(255,220,120,0.85)'], [0.55, 'rgba(255,150,40,0.5)'], [1, 'rgba(255,120,20,0)'],
  ]);
  g.beginPath(); g.arc(c, c, R * 1.4, 0, Math.PI * 2); g.fill();
  /* 星芒 */
  g.strokeStyle = '#ffe9a0'; g.lineWidth = 1.6; g.lineCap = 'round';
  for (let i = 0; i < (f === 0 ? 4 : 6); i++) {
    const a = (i / (f === 0 ? 4 : 6)) * Math.PI * 2 + f * 0.3;
    g.beginPath();
    g.moveTo(c + Math.cos(a) * R * 0.4, c + Math.sin(a) * R * 0.4);
    g.lineTo(c + Math.cos(a) * R * (1.0 + t * 0.3), c + Math.sin(a) * R * (1.0 + t * 0.3));
    g.stroke();
  }
  g.fillStyle = f === 2 ? 'rgba(255,200,90,0.8)' : '#fff6d8';
  g.beginPath(); g.arc(c, c, R * (f === 2 ? 0.3 : 0.42), 0, Math.PI * 2); g.fill();
}

/** 敌军空降：7 帧能量传送阵，32x32 */
function paintSpawn(g, f) {
  const c = 16;
  const t = f / 6;                        // 0..1
  const R = 3 + t * 11;
  /* 顶部光束 */
  if (f < 5) {
    const bw = 9 * (1 - t * 0.6);
    g.fillStyle = linGrad(g, 0, 0, 0, c, [
      [0, 'rgba(180,230,255,0.75)'], [1, 'rgba(180,230,255,0)'],
    ]);
    g.beginPath();
    g.moveTo(c - bw / 2, 0); g.lineTo(c + bw / 2, 0);
    g.lineTo(c + R * 0.7, c); g.lineTo(c - R * 0.7, c);
    g.closePath(); g.fill();
  }
  /* 双层能量环 */
  for (const [rr, al] of [[R, 0.85], [R * 0.62, 0.5]]) {
    g.strokeStyle = `rgba(160,220,255,${al})`;
    g.lineWidth = 2 - t;
    g.beginPath(); g.ellipse(c, c + 2, rr, rr * 0.5, 0, 0, Math.PI * 2); g.stroke();
  }
  /* 环上光点 */
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + f * 0.8;
    g.fillStyle = '#dff2ff';
    g.beginPath();
    g.arc(c + Math.cos(a) * R, c + 2 + Math.sin(a) * R * 0.5, 1.2 - t * 0.6, 0, Math.PI * 2);
    g.fill();
  }
  /* 汇聚星尘 */
  const rnd = seededRand(f * 31 + 7);
  g.fillStyle = 'rgba(200,240,255,0.9)';
  for (let i = 0; i < 6; i++) {
    const a = rnd() * Math.PI * 2;
    const d = R * (1.5 - t);
    g.beginPath();
    g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d * 0.7, 0.8, 0, Math.PI * 2);
    g.fill();
  }
}

/** 出生护盾：2 帧六边形能量罩，32x32 */
function paintShield(g, f) {
  const c = 16;
  const ph = f === 0 ? 0 : 0.5;
  g.save();
  g.globalCompositeOperation = 'lighter';
  /* 外罩 */
  g.strokeStyle = `rgba(140,220,255,${f === 0 ? 0.85 : 0.55})`;
  g.lineWidth = 1.6;
  g.beginPath();
  for (let i = 0; i <= 6; i++) {
    const a = -Math.PI / 2 + (i + ph) * (Math.PI * 2 / 6);
    const px = c + Math.cos(a) * 14.5, py = c + Math.sin(a) * 14.5;
    i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
  }
  g.stroke();
  /* 内微光 */
  g.fillStyle = radGrad(g, c, c, 4, 15, [
    [0, 'rgba(160,230,255,0.06)'], [0.8, `rgba(140,220,255,${f === 0 ? 0.2 : 0.1})`], [1, 'rgba(140,220,255,0)'],
  ]);
  g.beginPath(); g.arc(c, c, 15, 0, Math.PI * 2); g.fill();
  /* 顶点光珠 */
  g.fillStyle = '#cfeeff';
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i + ph) * (Math.PI * 2 / 6);
    g.beginPath();
    g.arc(c + Math.cos(a) * 14.5, c + Math.sin(a) * 14.5, 1.1, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** 子弹：4 方向发光弹头，8x8 */
function paintBullet(g, dir) {
  const c = 4;
  /* 拖尾光晕 */
  const ang = dir * Math.PI / 2 - Math.PI / 2; // UP=0 朝上
  const tx = c - Math.cos(ang) * 3.2, ty = c - Math.sin(ang) * 3.2;
  g.fillStyle = radGrad(g, tx, ty, 0, 3.4, [
    [0, 'rgba(255,220,120,0.55)'], [1, 'rgba(255,220,120,0)'],
  ]);
  g.beginPath(); g.arc(tx, ty, 3.4, 0, Math.PI * 2); g.fill();
  /* 弹体 */
  g.save();
  g.translate(c, c); g.rotate(ang);
  g.fillStyle = linGrad(g, 0, -1.6, 0, 1.6, [
    [0, '#fffbe8'], [0.5, '#ffd75e'], [1, '#d98a18'],
  ]);
  roundRect(g, -2.4, -1.6, 5.2, 3.2, 1.4); g.fill();
  g.fillStyle = '#fffef4';
  roundRect(g, 0.4, -1.1, 1.7, 2.2, 0.9); g.fill();
  g.restore();
}

/* ---------------------------------------------------------------------- */
/* 道具徽章：6 种战场补给（金边盾形徽章 + 立体图标），30x28                 */
/* ---------------------------------------------------------------------- */

function paintProp(g, type) {
  const W = 30, H = 28, cx = 15, cy = 13.5;
  /* 投影 */
  softShadow(g, cx, cy + 10, 12, 3.2, 0.4);
  /* 盾形徽章底盘 */
  const path = (gg, s = 1, dy = 0) => {
    gg.beginPath();
    gg.moveTo(cx, cy - 11.5 * s + dy);
    gg.quadraticCurveTo(cx + 12.5 * s, cy - 9 * s + dy, cx + 12.5 * s, cy - 2 * s + dy);
    gg.quadraticCurveTo(cx + 12.5 * s, cy + 6.5 * s + dy, cx, cy + 10.5 * s + dy);
    gg.quadraticCurveTo(cx - 12.5 * s, cy + 6.5 * s + dy, cx - 12.5 * s, cy - 2 * s + dy);
    gg.quadraticCurveTo(cx - 12.5 * s, cy - 9 * s + dy, cx, cy - 11.5 * s + dy);
    gg.closePath();
  };
  /* 外金边 */
  g.fillStyle = linGrad(g, 2, 2, 28, 26, [
    [0, '#ffe98a'], [0.5, '#e8b93a'], [1, '#a4741a'],
  ]);
  path(g, 1, 0.8); g.fill();
  /* 内盘 */
  const inner = ['#274a68', '#5c2e22', '#274a40', '#4a2848', '#4a4228', '#2e3c58'][type];
  g.fillStyle = radGrad(g, cx - 4, cy - 5, 2, 16, [
    [0, inner], [1, '#0e1a10'],
  ]);
  path(g); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 1;
  path(g); g.stroke();
  /* 顶部高光弧 */
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(cx - 9, cy - 6.5);
  g.quadraticCurveTo(cx, cy - 11, cx + 9, cy - 6.5);
  g.stroke();
  /* 类型图标 */
  g.save();
  g.translate(cx, cy + 0.5);
  const gold = '#ffd75e', white = '#f4f9ff';
  if (type === 0) {
    /* 加命：金星 */
    g.fillStyle = radGrad(g, -1, -1, 0.5, 7, [[0, '#fff4c0'], [0.6, gold], [1, '#c78a18']]);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 === 0 ? 8.6 : 3.8;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
    }
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(120,70,10,0.6)'; g.lineWidth = 0.9; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath(); g.ellipse(-1.6, -1.4, 1.5, 1, -0.6, 0, Math.PI * 2); g.fill();
  } else if (type === 1) {
    /* 冻结：雪花 */
    g.strokeStyle = white; g.lineWidth = 1.7; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      const ex = Math.cos(a) * 8.6, ey = Math.sin(a) * 8.6;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(ex, ey); g.stroke();
      g.beginPath();
      g.moveTo(ex, ey); g.lineTo(ex - Math.cos(a - 0.5) * 2.8, ey - Math.sin(a - 0.5) * 2.8);
      g.moveTo(ex, ey); g.lineTo(ex - Math.cos(a + 0.5) * 2.8, ey - Math.sin(a + 0.5) * 2.8);
      g.stroke();
    }
    g.fillStyle = white;
    g.beginPath(); g.arc(0, 0, 2, 0, Math.PI * 2); g.fill();
  } else if (type === 2) {
    /* 哨塔加固：迷你塔 + 环护盾 */
    g.fillStyle = gold;
    g.beginPath();
    g.moveTo(0, -9); g.lineTo(4.4, -4); g.lineTo(5.2, 6); g.lineTo(-5.2, 6); g.lineTo(-4.4, -4);
    g.closePath(); g.fill();
    g.fillStyle = '#7c4a10';
    roundRect(g, -2, -2.5, 4, 3.4, 1); g.fill();
    g.strokeStyle = 'rgba(150,220,255,0.95)'; g.lineWidth = 1.7;
    g.beginPath(); g.arc(0, 0, 9.4, Math.PI * 0.15, Math.PI * 0.85, true); g.stroke();
    g.beginPath(); g.arc(0, 0, 11.4, Math.PI * 0.25, Math.PI * 0.75, true); g.stroke();
  } else if (type === 3) {
    /* 全灭：炸弹 */
    g.fillStyle = radGrad(g, -2, -2, 1, 9, [[0, '#6a726c'], [0.6, '#39413a'], [1, '#141a14']]);
    g.beginPath(); g.arc(0, 2, 6.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath(); g.ellipse(-2.2, -0.5, 2, 1.2, -0.6, 0, Math.PI * 2); g.fill();
    /* 引信 + 火花 */
    g.strokeStyle = '#c9a05a'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(1.5, -4); g.quadraticCurveTo(4, -7.5, 6.4, -6.5); g.stroke();
    g.fillStyle = '#ffdf6e';
    g.beginPath(); g.arc(6.8, -6.4, 1.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,180,40,0.9)'; g.lineWidth = 0.8;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.4;
      g.beginPath();
      g.moveTo(6.8 + Math.cos(a) * 2, -6.4 + Math.sin(a) * 2);
      g.lineTo(6.8 + Math.cos(a) * 3.6, -6.4 + Math.sin(a) * 3.6);
      g.stroke();
    }
  } else if (type === 4) {
    /* 整备（原作无效道具，保留同位）：扳手 */
    g.rotate(-0.7);
    g.fillStyle = linGrad(g, -6, -6, 6, 6, [[0, '#e8eef2'], [0.5, '#9fb0ba'], [1, '#5c6a72']]);
    roundRect(g, -1.7, -3, 3.4, 11, 1.6); g.fill();
    g.beginPath();
    g.arc(0, -4.6, 3.6, Math.PI * 0.15, Math.PI * 0.85, false);
    g.arc(0, -4.6, 1.7, Math.PI * 0.85, Math.PI * 0.15, true);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 0.7;
    roundRect(g, -1.7, -3, 3.4, 11, 1.6); g.stroke();
  } else {
    /* 护盾：头盔 */
    g.fillStyle = linGrad(g, 0, -7, 0, 7, [[0, '#8fd4f5'], [0.6, '#3f8fd4'], [1, '#1d5a8a']]);
    g.beginPath();
    g.arc(0, 0.5, 7.4, Math.PI, 0);
    g.quadraticCurveTo(7.4, 4.5, 5.2, 4.8);
    g.lineTo(-5.2, 4.8);
    g.quadraticCurveTo(-7.4, 4.5, -7.4, 0.5);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(10,40,70,0.7)'; g.lineWidth = 0.9; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.beginPath(); g.ellipse(-2.4, -2.4, 2.4, 1.5, -0.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffcf3f';
    g.beginPath(); g.moveTo(-5.2, 4.8); g.lineTo(5.2, 4.8); g.lineTo(4.2, 6.6); g.lineTo(-4.2, 6.6); g.closePath(); g.fill();
  }
  g.restore();
}

/* ---------------------------------------------------------------------- */
/* HUD 小图标                                                              */
/* ---------------------------------------------------------------------- */

/** 敌军剩余兵力小图标（14px 敌1 造型剪影） */
function paintIconEnemy(g) {
  paintTank(g, { ...TANK_SPECS.e1, colors: ['#8a9490', '#5f6a64', '#3f4a44'], emblem: 'e1' });
}
/** 玩家生命小图标 */
function paintIconLife(g) {
  paintTank(g, { ...TANK_SPECS.player, colors: T.playerBody, emblem: 'player' });
}

/** 关卡旗帜（30x32） */
function paintFlag(g) {
  /* 旗杆 */
  metalFill(g, 12, 2, 2.6, 29, ['#f0f4ee', '#b8c0b4', '#7a847a'], true);
  g.fillStyle = 'radial-gradient(#fff 0%, #c8d0c8 60%)';
  g.beginPath(); g.arc(13.3, 2.4, 2.2, 0, Math.PI * 2); g.fill();
  g.fillStyle = linGrad(g, 12, 2, 12, 2, [[0, '#f5f8f2'], [1, '#c0c8bc']]);
  g.beginPath(); g.arc(13.3, 2.4, 2.2, 0, Math.PI * 2); g.fill();
  /* 双层波浪旗 */
  const wave = (dy, c1, c2) => {
    g.fillStyle = linGrad(g, 0, 6 + dy, 0, 16 + dy, [[0, c1], [1, c2]]);
    g.beginPath();
    g.moveTo(14.6, 6 + dy);
    g.quadraticCurveTo(20, 4.6 + dy, 25, 7 + dy);
    g.quadraticCurveTo(28, 8.6 + dy, 29.6, 8 + dy);
    g.quadraticCurveTo(27, 11 + dy, 24.5, 10.6 + dy);
    g.quadraticCurveTo(19.5, 10 + dy, 14.6, 12.6 + dy);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 0.6; g.stroke();
  };
  wave(0, '#ff8a5a', '#d84a2a');
  wave(7, '#ffcf3f', '#d8961a');
}

/* ---------------------------------------------------------------------- */
/* 烘焙入口                                                                 */
/* ---------------------------------------------------------------------- */

/** 烘焙全部精灵 → atlas 对象（启动时调用一次） */
export function buildSprites() {
  const S = SS;
  const tankFromSpec = (key) => {
    const cv = makeCanvas(34 * S, 34 * S);
    const g = cv.getContext('2d');
    g.scale(S, S);
    paintTank(g, TANK_SPECS[key]);
    return cv;
  };

  /* 坦克 4 方向预旋转（UP=0, DOWN=1, LEFT=2, RIGHT=3 → 旋转 0/180/270/90 度） */
  const rotate = (src, quarter) => {
    const cv = makeCanvas(src.width, src.height);
    const g = cv.getContext('2d');
    g.translate(src.width / 2, src.height / 2);
    g.rotate(quarter * Math.PI / 2);
    g.drawImage(src, -src.width / 2, -src.height / 2);
    return cv;
  };

  const tank = {};
  for (const key of Object.keys(TANK_SPECS)) {
    const up = tankFromSpec(key);
    tank[key] = [up, rotate(up, 2), rotate(up, 3), rotate(up, 1)];
  }

  const mk = (w, h, fn, ...args) => renderSprite(S, w, h, (g) => fn(g, ...args));

  const atlas = {
    tank,
    /* 敌3 装甲态索引：lives 3→0, 2→1, 1→2 */
    spawn: Array.from({ length: 7 }, (_, f) => mk(32, 32, paintSpawn, f)),
    shield: [mk(32, 32, paintShield, 0), mk(32, 32, paintShield, 1)],
    bullet: Array.from({ length: 4 }, (_, d) => mk(8, 8, paintBullet, d)),
    boomTank: Array.from({ length: 5 }, (_, f) => mk(66, 66, (g, ff, sz) => paintBoomTank(g, ff, sz), f, 66)),
    boomBullet: Array.from({ length: 3 }, (_, f) => mk(32, 32, paintBoomBullet, f)),
    tiles: {
      brick: mk(16, 16, paintBrick),
      steel: mk(16, 16, paintSteel),
      grass: mk(16, 16, paintGrass),
      water: [mk(16, 16, paintWater, 0), mk(16, 16, paintWater, 1)],
      ice: mk(16, 16, paintIce),
    },
    tower: { ok: mk(32, 32, paintTower, false), dead: mk(32, 32, paintTower, true) },
    props: Array.from({ length: 6 }, (_, t2) => mk(30, 28, paintProp, t2)),
    iconEnemy: mk(14, 14, paintIconEnemy),
    iconLife: mk(14, 14, paintIconLife),
    flag: mk(30, 32, paintFlag),
  };
  return atlas;
}
