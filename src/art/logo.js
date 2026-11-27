/**
 * ============================================================================
 * logo.js —— 游戏 LOGO（金属立体字 + 坦克徽记）
 * ----------------------------------------------------------------------------
 * 提供两种用法：
 *   drawLogo(g, x, y, w, h)  —— 通用区域绘制（分享卡片角标等）
 *   drawLogoLarge(g, cx, cy, scale, time) —— 主菜单大标题（带微光扫过动画）
 * ============================================================================
 */

/** 五角星徽记（LOGO 两侧装饰 + 角标） */
function drawStar(g, cx, cy, r, fill, stroke) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = i % 2 === 0 ? r : r * 0.42;
    const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
    i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
  }
  g.closePath();
  g.fillStyle = fill; g.fill();
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = r * 0.14; g.lineJoin = 'round'; g.stroke(); }
}

/**
 * 主菜单大标题
 * cx/cy 为中心，scale 为缩放（1 = 大约 440x120）
 */
export function drawLogoLarge(g, cx, cy, scale = 1, time = 0) {
  g.save();
  g.translate(cx, cy);
  g.scale(scale, scale);

  /* 徽记横幅底板 */
  g.fillStyle = 'rgba(8,12,6,0.45)';
  roundRectPath(g, -225, -62, 450, 118, 18); g.fill();

  /* 双侧星徽 */
  drawStar(g, -196, -6, 22, linGrad2(g, -210, -24, -182, 14, [[0, '#ffe27a'], [0.55, '#e8a92a'], [1, '#8f5c10']]), 'rgba(40,24,4,0.8)');
  drawStar(g, 196, -6, 22, linGrad2(g, 182, -24, 210, 14, [[0, '#ffe27a'], [0.55, '#e8a92a'], [1, '#8f5c10']]), 'rgba(40,24,4,0.8)');

  /* 主标题 IRON STRIKE：三层立体金属字（按画布宽度自适应缩放，防止超出裁切） */
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.font = `900 74px "Arial Black", Arial, sans-serif`;

  const word = 'IRON STRIKE';
  const maxW = 430;                                   // 横幅内可用宽度（512 画布留边）
  const tw = g.measureText(word).width;
  if (tw > maxW) {
    const fs = Math.floor(74 * (maxW / tw));
    g.font = `900 ${fs}px "Arial Black", Arial, sans-serif`;
  }
  /* 投影层 */
  g.fillStyle = 'rgba(0,0,0,0.6)';
  g.fillText(word, 4, 12);
  /* 金属渐变主体 */
  g.fillStyle = linGrad2(g, 0, -34, 0, 38, [
    [0, '#fdfef4'], [0.38, '#cfd8c2'], [0.55, '#8a9a80'], [0.72, '#e8efdd'], [1, '#5c6a54'],
  ]);
  g.fillText(word, 0, 0);
  /* 顶部高光描边 */
  g.strokeStyle = 'rgba(255,255,255,0.75)';
  g.lineWidth = 2.4;
  g.strokeText(word, 0, -1);
  /* 暗轮廓 */
  g.strokeStyle = 'rgba(20,28,14,0.9)';
  g.lineWidth = 1;
  g.strokeText(word, 0, 3);

  /* 副标题飘带 */
  g.save();
  g.translate(0, 44);
  g.fillStyle = linGrad2(g, -130, -8, 130, 10, [[0, '#e85d4a'], [0.5, '#c73a28'], [1, '#a02a1c']]);
  bannerPath(g, 132, 13);
  g.fill();
  g.strokeStyle = 'rgba(60,12,6,0.8)'; g.lineWidth = 1.6; g.stroke();
  g.font = `800 19px Arial, sans-serif`;
  g.fillStyle = '#fff3d6';
  g.fillText('BATTLE CITY REBORN', 0, 1);
  g.restore();

  /* 微光扫过 */
  const shimmer = ((time * 0.35) % 3) - 1;   // -1..2 循环
  if (shimmer > -0.3 && shimmer < 1.3) {
    g.save();
    const sx = -230 + shimmer * 460;
    roundRectPath(g, -225, -62, 450, 118, 18);
    g.clip();
    const gr = linGrad2(g, sx - 40, 0, sx + 40, 0, [
      [0, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,255,255,0.22)'], [1, 'rgba(255,255,255,0)'],
    ]);
    g.fillStyle = gr;
    g.fillRect(sx - 40, -62, 80, 118);
    g.restore();
  }

  g.restore();
}

/** 小尺寸角标 LOGO（分享卡片等） */
export function drawLogoSmall(g, x, y, w, h) {
  g.save();
  g.translate(x + w / 2, y + h / 2);
  const s = Math.min(w / 300, h / 70);
  g.scale(s, s);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 34px "Arial Black", Arial, sans-serif`;
  g.lineJoin = 'round';
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillText('IRON STRIKE', 2, 4);
  g.fillStyle = linGrad2(g, 0, -14, 0, 16, [[0, '#fdfef4'], [0.5, '#b8c4ae'], [1, '#5c6a54']]);
  g.fillText('IRON STRIKE', 0, 0);
  drawStar(g, -86, 0, 13, '#ffcf3f', 'rgba(40,24,4,0.8)');
  drawStar(g, 86, 0, 13, '#ffcf3f', 'rgba(40,24,4,0.8)');
  g.restore();
}

/* ---- 内部路径工具 ---- */
function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function linGrad2(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}

/** 飘带形状（中段矩形 + 两端燕尾） */
function bannerPath(g, hw, hh) {
  g.beginPath();
  g.moveTo(-hw + 10, -hh);
  g.lineTo(hw - 10, -hh);
  g.lineTo(hw + 14, 0);
  g.lineTo(hw - 10, hh);
  g.lineTo(-hw + 10, hh);
  g.lineTo(-hw - 14, 0);
  g.closePath();
}
