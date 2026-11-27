/**
 * ============================================================================
 * util.js —— 美术绘制工具库
 * ----------------------------------------------------------------------------
 * 提供圆角矩形、多段渐变、金属/塑料材质、软阴影、噪声纹理等基础绘制手段。
 * 所有游戏美术（坦克/地形/特效/UI）都基于这里的高层绘制原语组合出
 * 「完整造型 + 实心材质」，绝不使用裸几何占位。
 * ============================================================================
 */

/** 圆角矩形路径 */
export function roundRect(g, x, y, w, h, r) {
  if (typeof r === 'number') r = { tl: r, tr: r, br: r, bl: r };
  const { tl = 0, tr = 0, br = 0, bl = 0 } = r;
  g.beginPath();
  g.moveTo(x + tl, y);
  g.lineTo(x + w - tr, y);
  g.arcTo(x + w, y, x + w, y + tr, tr);
  g.lineTo(x + w, y + h - br);
  g.arcTo(x + w, y + h, x + w - br, y + h, br);
  g.lineTo(x + bl, y + h);
  g.arcTo(x, y + h, x, y + h - bl, bl);
  g.lineTo(x, y + tl);
  g.arcTo(x, y, x + tl, y, tl);
  g.closePath();
}

/** 垂直多段渐变：stops = [[offset, color], ...] */
export function vGrad(g, x, y0, y1, stops) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}

/** 线性渐变（任意角度向量） */
export function linGrad(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}

/** 径向渐变 */
export function radGrad(g, x, y, r0, r1, stops) {
  const gr = g.createRadialGradient(x, y, r0, x, y, r1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}

/**
 * 金属圆柱材质填充：亮-暗-反光三段式
 * 用于炮管、履带、金属条等横向/纵向构件
 */
export function metalFill(g, x, y, w, h, base, vertical = false) {
  const [light, mid, dark] = base;
  const gr = vertical
    ? linGrad(g, x, y, x + w, y, [[0, light], [0.35, mid], [0.75, dark], [1, mid]])
    : linGrad(g, x, y, x, y + h, [[0, light], [0.35, mid], [0.75, dark], [1, mid]]);
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
}

/**
 * 软阴影：在 (x,y,w,h) 区域下绘制椭圆软影
 */
export function softShadow(g, cx, cy, rx, ry, alpha = 0.35, color = '0,0,0') {
  g.save();
  g.fillStyle = radGrad(g, cx, cy, 0, Math.max(rx, ry), [
    [0, `rgba(${color},${alpha})`], [0.7, `rgba(${color},${alpha * 0.55})`], [1, `rgba(${color},0)`],
  ]);
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/**
 * 确定性伪随机（同一画布纹理每次重建一致）
 */
export function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * 铆钉：金属面板上的半球铆钉（亮部+暗部+高光点）
 */
export function rivet(g, x, y, r, base = '#8fae6f') {
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath(); g.arc(x + r * 0.18, y + r * 0.28, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = linGrad(g, x - r, y - r, x + r, y + r, [
    [0, '#f2f5ec'], [0.45, base], [1, 'rgba(0,0,0,0.55)'],
  ]);
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.32, 0, Math.PI * 2); g.fill();
  g.restore();
}

/**
 * 高光描边：沿路径描一条上亮下暗的立体轮廓
 */
export function bevelStroke(g, drawPath, lightC = 'rgba(255,255,255,0.55)', darkC = 'rgba(0,0,0,0.45)', w = 2) {
  g.save();
  g.lineWidth = w;
  g.strokeStyle = darkC;
  g.translate(0, w * 0.7); drawPath(g); g.stroke();
  g.translate(0, -w * 1.4); g.strokeStyle = lightC; drawPath(g); g.stroke();
  g.restore();
}

/** 新建离屏画布 */
export function makeCanvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  return cv;
}

/** 以高分辨率离屏画布预渲染精灵（返回 canvas，绘制时缩放到逻辑尺寸） */
export function renderSprite(scale, w, h, drawFn) {
  const cv = makeCanvas(Math.ceil(w * scale), Math.ceil(h * scale));
  const g = cv.getContext('2d');
  g.scale(scale, scale);
  drawFn(g, w, h);
  return cv;
}
