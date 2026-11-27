/**
 * ============================================================================
 * backdrop.js —— 场景背景美术
 * ----------------------------------------------------------------------------
 * 1) buildBackdrop：游戏外框「野战指挥台」背景（512x448 预烘焙）
 *    - 外围：军绿金属面板（铆钉/拉丝/暗角/警示纹）
 *    - 战场区：暗色夯土地面（碎石噪点纹理，非纯黑）
 * 2) drawTitleArt：主菜单动态标题画（黄昏战场 + 云层/探照灯动画）
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import { roundRect, linGrad, radGrad, vGrad, rivet, makeCanvas, seededRand } from './util.js';

const T = GAME_CONFIG.theme;

/**
 * 烘焙游戏底图：外围指挥台面板 + 战场夯土地面
 * 返回 { full: 512x448 canvas }
 */
export function buildBackdrop() {
  const W = GAME_CONFIG.canvas.designWidth, H = GAME_CONFIG.canvas.designHeight;
  const cv = makeCanvas(W * 2, H * 2);
  const g = cv.getContext('2d');
  g.scale(2, 2);
  const F = GAME_CONFIG.canvas.field;
  const fx = F.offsetX, fy = F.offsetY, fw = F.cols * F.tile, fh = F.rows * F.tile;

  /* ---- 外围：军绿金属面板 ---- */
  g.fillStyle = vGrad(g, 0, 0, H, [[0, T.panelMid], [0.5, T.panelDeep], [1, '#182414']]);
  g.fillRect(0, 0, W, H);
  /* 迷彩斑块 */
  const rnd = seededRand(521);
  const camo = (cx, cy, r, col, alpha) => {
    g.fillStyle = col;
    g.globalAlpha = alpha;
    g.beginPath();
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = r * (0.55 + rnd() * 0.5);
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.7;
      i === 0 ? g.moveTo(px, py) : g.quadraticCurveTo(
        cx + Math.cos(a + 0.4) * rr * 1.25, cy + Math.sin(a + 0.4) * rr * 0.85, px, py);
    }
    g.closePath(); g.fill();
    g.globalAlpha = 1;
  };
  for (let i = 0; i < 16; i++) {
    camo(rnd() * W, rnd() * H, 20 + rnd() * 40, i % 3 === 0 ? '#2c4024' : (i % 3 === 1 ? '#3a5230' : '#24351d'), 0.5);
  }
  /* 拉丝划痕 */
  g.strokeStyle = 'rgba(255,255,255,0.045)'; g.lineWidth = 0.7;
  for (let i = 0; i < 40; i++) {
    const x = rnd() * W, y = rnd() * H;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10 + rnd() * 30, y + (rnd() - 0.5) * 8); g.stroke();
  }
  /* 边框警示斜纹（战场区外沿） */
  const hazard = (x, y, w, h) => {
    g.save();
    roundRect(g, x, y, w, h, 3); g.clip();
    g.fillStyle = '#c9a02a';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#232b1c';
    for (let i = -h; i < w; i += 12) {
      g.beginPath();
      g.moveTo(x + i, y + h); g.lineTo(x + i + h, y);
      g.lineTo(x + i + h + 6, y); g.lineTo(x + i + 6, y + h);
      g.closePath(); g.fill();
    }
    g.restore();
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1;
    roundRect(g, x, y, w, h, 3); g.stroke();
  };
  hazard(fx - 7, fy - 7, fw + 14, 4);
  hazard(fx - 7, fy + fh + 3, fw + 14, 4);
  hazard(fx - 7, fy - 7, 4, fh + 14);
  hazard(fx + fw + 3, fy - 7, 4, fh + 14);
  /* 四角铆钉 */
  for (const [bx, by] of [[10, 8], [W - 10, 8], [10, H - 8], [W - 10, H - 8], [8, H / 2], [W - 8, H / 2]]) {
    rivet(g, bx, by, 3.4, T.panelBolt);
  }
  /* 暗角 */
  g.fillStyle = radGrad(g, W / 2, H / 2, H * 0.35, H * 0.85, [
    [0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.5)'],
  ]);
  g.fillRect(0, 0, W, H);

  /* ---- 战场区：夯土地面（碎石+尘土纹理） ---- */
  g.save();
  roundRect(g, fx, fy, fw, fh, 2); g.clip();
  g.fillStyle = T.fieldBg;
  g.fillRect(fx, fy, fw, fh);
  /* 土壤色斑 */
  for (let i = 0; i < 90; i++) {
    const x = fx + rnd() * fw, y = fy + rnd() * fh;
    g.fillStyle = T.fieldNoise[i % 3];
    g.globalAlpha = 0.35 + rnd() * 0.3;
    g.beginPath(); g.ellipse(x, y, 3 + rnd() * 12, 2 + rnd() * 6, rnd() * 3, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  /* 碎石 */
  for (let i = 0; i < 120; i++) {
    const x = fx + rnd() * fw, y = fy + rnd() * fh, r = 0.5 + rnd() * 1.1;
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.28)';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  /* 车辙印 */
  g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const y = fy + 30 + rnd() * (fh - 60);
    g.beginPath();
    g.moveTo(fx + 10, y);
    g.bezierCurveTo(fx + fw * 0.3, y + 12 - rnd() * 24, fx + fw * 0.6, y + 12 - rnd() * 24, fx + fw - 10, y);
    g.stroke();
  }
  /* 内暗角（聚焦战场） */
  g.fillStyle = radGrad(g, fx + fw / 2, fy + fh / 2, fh * 0.4, fh * 0.78, [
    [0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.42)'],
  ]);
  g.fillRect(fx, fy, fw, fh);
  g.restore();

  return { full: cv };
}

/* ---------------------------------------------------------------------- */
/* 主菜单标题画（动态：黄昏天光 / 云层漂移 / 探照灯 / 远山战场）           */
/* ---------------------------------------------------------------------- */

let titleCache = null;

/**
 * 绘制标题画背景（每帧调用，g 已缩放到逻辑 512x448）
 * 内部预烘焙静态层（天空/远山/废墟剪影），运行期只叠加动态元素。
 */
export function drawTitleArt(g, W, H, time, tankSprites) {
  if (!titleCache) {
    /* ---- 静态层烘焙 ---- */
    const cv = makeCanvas(W * 2, H * 2);
    const s = cv.getContext('2d');
    s.scale(2, 2);
    /* 黄昏天空 */
    s.fillStyle = vGrad(s, 0, 0, H, [
      [0, '#2c3a55'], [0.35, '#7a5a72'], [0.62, '#e08a52'], [0.82, '#f4b95e'], [1, '#8a6a3a'],
    ]);
    s.fillRect(0, 0, W, H);
    /* 落日光晕 */
    s.fillStyle = radGrad(s, W * 0.68, H * 0.52, 10, 240, [
      [0, 'rgba(255,230,160,0.95)'], [0.35, 'rgba(255,180,90,0.55)'], [1, 'rgba(255,150,60,0)'],
    ]);
    s.fillRect(0, 0, W, H);
    s.fillStyle = '#ffe9b0';
    s.beginPath(); s.arc(W * 0.68, H * 0.52, 34, 0, Math.PI * 2); s.fill();
    s.fillStyle = 'rgba(255,244,200,0.65)';
    s.beginPath(); s.arc(W * 0.68, H * 0.52, 42, 0, Math.PI * 2); s.fill();
    /* 远山三层 */
    const hills = (baseY, amp, col, seed) => {
      const rnd = seededRand(seed);
      s.fillStyle = col;
      s.beginPath();
      s.moveTo(0, H);
      s.lineTo(0, baseY);
      let x = 0;
      while (x < W) {
        const w2 = 60 + rnd() * 90;
        s.quadraticCurveTo(x + w2 / 2, baseY - amp * (0.4 + rnd()), x + w2, baseY - rnd() * amp * 0.3);
        x += w2;
      }
      s.lineTo(W, H);
      s.closePath(); s.fill();
    };
    hills(H * 0.56, 46, '#4a3a58', 11);
    hills(H * 0.64, 34, '#3a2c46', 22);
    /* 废墟城市剪影 */
    const rnd = seededRand(33);
    s.fillStyle = '#2c2135';
    let bx = 8;
    while (bx < W - 20) {
      const bw = 14 + rnd() * 30;
      const bh = 18 + rnd() * 60;
      const by = H * 0.68 - bh;
      if (rnd() > 0.25) {
        s.fillRect(bx, by, bw, bh + 30);
        if (rnd() > 0.5) s.fillRect(bx + bw * 0.3, by - 8 - rnd() * 10, bw * 0.4, 12);
      } else {
        /* 断墙 */
        s.beginPath();
        s.moveTo(bx, by + bh); s.lineTo(bx, by + bh * 0.4);
        s.lineTo(bx + bw * 0.55, by + bh * 0.55);
        s.lineTo(bx + bw, by + bh * 0.2);
        s.lineTo(bx + bw, by + bh); s.closePath(); s.fill();
      }
      bx += bw + 4 + rnd() * 14;
    }
    /* 前景大地 */
    hills(H * 0.78, 22, '#243518', 44);
    s.fillStyle = vGrad(s, 0, H * 0.8, H, [[0, '#2c4020'], [1, '#141f0f']]);
    s.fillRect(0, H * 0.8, W, H * 0.2);
    /* 地面碎石 */
    for (let i = 0; i < 60; i++) {
      const x = rnd() * W, y = H * 0.82 + rnd() * H * 0.17;
      s.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.3)';
      s.beginPath(); s.ellipse(x, y, 1 + rnd() * 3, 0.6 + rnd() * 1.2, rnd(), 0, Math.PI * 2); s.fill();
    }
    /* 弹坑 */
    for (let i = 0; i < 3; i++) {
      const x = 60 + rnd() * (W - 120), y = H * 0.86 + rnd() * 20;
      s.fillStyle = 'rgba(0,0,0,0.35)';
      s.beginPath(); s.ellipse(x, y, 16 + rnd() * 10, 4 + rnd() * 2, 0, 0, Math.PI * 2); s.fill();
      s.strokeStyle = 'rgba(255,255,255,0.06)';
      s.beginPath(); s.ellipse(x, y - 1, 12 + rnd() * 8, 3, 0, 0, Math.PI * 2); s.stroke();
    }
    /* 铁丝网（前景地平线） */
    s.strokeStyle = 'rgba(10,14,8,0.65)'; s.lineWidth = 1;
    for (let x = 0; x < W; x += 14) {
      s.beginPath(); s.moveTo(x, H * 0.83); s.lineTo(x + 9, H * 0.845); s.stroke();
      s.beginPath(); s.moveTo(x + 9, H * 0.83); s.lineTo(x, H * 0.845); s.stroke();
    }
    s.beginPath(); s.moveTo(0, H * 0.836); s.lineTo(W, H * 0.836); s.stroke();
    titleCache = cv;
  }

  /* ---- 静态层 ---- */
  g.drawImage(titleCache, 0, 0, 512, 448);

  /* ---- 动态元素 ---- */
  const rnd = seededRand(77);
  /* 云层漂移（预生成云团参数） */
  if (!drawTitleArt.clouds) {
    drawTitleArt.clouds = Array.from({ length: 7 }, () => ({
      x: rnd() * 512, y: 24 + rnd() * 150, s: 0.7 + rnd() * 1.1, v: 3 + rnd() * 7, a: 0.16 + rnd() * 0.2,
    }));
  }
  for (const c of drawTitleArt.clouds) {
    const x = (c.x - time * c.v) % (512 + 160) ;
    const cx = x < -160 ? x + 512 + 160 : x;
    g.fillStyle = `rgba(235,220,235,${c.a})`;
    g.beginPath();
    g.ellipse(cx, c.y, 44 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
    g.ellipse(cx + 26 * c.s, c.y + 4, 30 * c.s, 9 * c.s, 0, 0, Math.PI * 2);
    g.ellipse(cx - 28 * c.s, c.y + 5, 26 * c.s, 8 * c.s, 0, 0, Math.PI * 2);
    g.fill();
  }
  /* 探照灯扫摆 */
  const sweep = Math.sin(time * 0.5) * 0.5;
  for (const [lx, ly, ph] of [[90, 448, 0], [430, 448, Math.PI]]) {
    const a = -Math.PI / 2 + Math.sin(time * 0.4 + ph) * 0.5;
    g.save();
    g.translate(lx, ly);
    g.rotate(a);
    g.fillStyle = linGrad(g, 0, 0, 0, -430, [
      [0, 'rgba(255,240,190,0.22)'], [1, 'rgba(255,240,190,0)'],
    ]);
    g.beginPath();
    g.moveTo(-8, 0); g.lineTo(-90, -430); g.lineTo(90, -430); g.lineTo(8, 0);
    g.closePath(); g.fill();
    g.restore();
    /* 灯座 */
    g.fillStyle = '#1a2412';
    roundRect(g, lx - 10, ly - 14, 20, 14, 3); g.fill();
    g.fillStyle = radGrad(g, lx, ly - 12, 1, 8, [[0, '#fff4c0'], [0.6, 'rgba(255,220,120,0.5)'], [1, 'rgba(255,220,120,0)']]);
    g.beginPath(); g.arc(lx, ly - 12, 8, 0, Math.PI * 2); g.fill();
  }
  /* 山脊上的坦克剪影（复用精灵，暗化处理 + 微微怠速起伏） */
  if (tankSprites) {
    const bob = Math.sin(time * 2.2) * 0.8;
    const put = (key, x, y, sc, alpha) => {
      const spr = tankSprites[key] && tankSprites[key][0];
      if (!spr) return;
      g.save();
      g.globalAlpha = alpha;
      g.drawImage(spr, x, y + bob * sc, 34 * sc, 34 * sc);
      g.restore();
    };
    put('e2', 96, H * 0.735, 0.9, 0.9);
    put('e3_0', 150, H * 0.745, 0.8, 0.85);
    put('player', 348, H * 0.745, 0.85, 0.9);
    put('e1', 402, H * 0.735, 0.75, 0.8);
  }
  /* 前景尘埃粒子 */
  if (!drawTitleArt.dust) {
    drawTitleArt.dust = Array.from({ length: 14 }, () => ({
      x: rnd() * 512, y: 200 + rnd() * 240, v: 6 + rnd() * 14, r: 0.6 + rnd() * 1.2, a: 0.1 + rnd() * 0.22,
    }));
  }
  for (const d of drawTitleArt.dust) {
    const x = (d.x + time * d.v) % 520;
    const y = d.y + Math.sin(time + d.x) * 6;
    g.fillStyle = `rgba(255,225,170,${d.a})`;
    g.beginPath(); g.arc(x, y, d.r, 0, Math.PI * 2); g.fill();
  }
  /* 底部暗角（压住菜单文字区） */
  g.fillStyle = vGrad(g, 0, H * 0.55, H, [[0, 'rgba(10,14,8,0)'], [1, 'rgba(10,14,8,0.72)']]);
  g.fillRect(0, H * 0.55, 512, H * 0.45);
}
