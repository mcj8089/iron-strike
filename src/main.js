/**
 * ============================================================================
 * main.js —— 启动链与主循环
 * ----------------------------------------------------------------------------
 * 流程：SDK 初始化（域名锁守卫）→ 画布构建（DPR 高清缩放）→ 美术烘焙 →
 *       开屏三段式（并行预加载音频）→ 引擎创建 + UI 绑定 → 主菜单 →
 *       RAF 累积器驱动 50Hz 逻辑帧（与原作 setInterval(20ms) 完全同节奏）。
 * ============================================================================
 */
import { GAME_CONFIG } from '../config/game.config.js';
import { GameSDKInstance, Share } from './sdk/sdk.js';
import { Save } from './core/save.js';
import { Audio2 } from './core/audio.js';
import { buildSprites } from './art/sprites.js';
import { buildBackdrop } from './art/backdrop.js';
import { drawLogoSmall } from './art/logo.js';
import { GameEngine } from './game/engine.js';
import { UI } from './ui/ui.js';
import { GAME_STATE_OVER, GAME_STATE_MENU } from './game/constants.js';

const CFG = GAME_CONFIG.canvas;

/* ----------------------------------------------------------------------------
 * 0. 全局注入（音频/分享/埋点模块通过这些窗口对象读取存档与 SDK）
 * -------------------------------------------------------------------------- */
window.__SAVE__ = Save;
window.__SDK__ = GameSDKInstance;

/* ----------------------------------------------------------------------------
 * 启动主流程（异步 IIFE：兼容单文件版 iife 打包格式）
 * -------------------------------------------------------------------------- */
(async function boot() {

  /* ---- 1. SDK 初始化：域名锁不通过则展示遮罩并在 3 秒后跳转，阻断启动 ---- */
  const allowed = await GameSDKInstance.init();
  if (!allowed) {
    throw new Error('[iron-strike] unauthorized domain, redirecting...');
  }
  GameSDKInstance.track('boot', { v: GAME_CONFIG.meta.version });

  /* ---- 2. 画布构建：6 层逻辑 512x448，物理分辨率按 DPR 放大保证清晰 ---- */
  const layerIds = ['bg', 'map', 'ent', 'grass', 'fx', 'stage'];
  const ctxs = {};
  const dpr = Math.min(window.devicePixelRatio || 1, CFG.maxPixelRatio);
  for (const id of layerIds) {
    const cv = document.getElementById('cv-' + id);
    cv.width = CFG.designWidth * dpr;
    cv.height = CFG.designHeight * dpr;
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);          // 之后全部按逻辑坐标绘制
    g.imageSmoothingEnabled = true;
    ctxs[id] = g;
  }

  /* ---- 3. 美术烘焙：底图（512x448 迷彩操作台 + 战场地面）与全量精灵图集 ---- */
  const backdrop = buildBackdrop();                 // { full: 512x448 画布 }
  const backdropFull = backdrop.full;
  ctxs.bg.drawImage(backdropFull, 0, 0, CFG.designWidth, CFG.designHeight);
  const sprites = buildSprites();

  /* ---- 4. 开屏三段式（音频预加载并行推进进度条） ---- */
  const ui = new UI();
  const splashTask = ui.runSplash();
  Audio2.preload((p) => ui.splashProgress(p)).then(() => ui.splashProgress(1));
  await splashTask;                                // 等待加载完成 + 玩家点击开始

  /* ---- 5. 引擎与 UI 绑定 ---- */
  const engine = new GameEngine(ctxs, backdropFull, sprites, Audio2);
  ui.bind(engine, sprites);
  window.__engine = engine;      // 工具链/自动化测试句柄（GIF 录制、回归测试）
  window.__ui = ui;

  /* 分享模块注入：游戏画面快照 + LOGO 角标绘制器 */
  Share.setSnapshot(() => {
    const cv = document.createElement('canvas');
    cv.width = CFG.designWidth;
    cv.height = CFG.designHeight;
    const g = cv.getContext('2d');
    for (const id of layerIds) g.drawImage(document.getElementById('cv-' + id), 0, 0, CFG.designWidth, CFG.designHeight);
    return cv.toDataURL('image/png');
  });
  Share.setLogoDraw((g, x, y, w, h) => { try { drawLogoSmall(g, x, y, w, h); } catch (e) {} });

  /* 应用音画设置 + 进入主菜单 + 菜单 BGM */
  Audio2.applySettings();
  ui.showMenu();
  Audio2.music('bgm_menu');

  /* ---- 6. 战败统计挂钩：OVER 态进入时记存档 + 标记战报（表现层，不动核心判定） ---- */
  let overArmed = false;
  function watchGameOver() {
    if (engine.gameState === GAME_STATE_OVER && !overArmed) {
      overArmed = true;
      ui.armReport();
      Save.addRound(engine.level, engine.stats.kills);
      GameSDKInstance.track('game_over', { stage: engine.level, kills: engine.stats.kills });
    }
    if (engine.gameState === GAME_STATE_MENU) overArmed = false;
  }

  /* ---- 7. 主循环：RAF + 固定步长累积器 → 50Hz 逻辑帧（原作 dt=20ms 完全一致） ---- */
  const STEP = 1000 / CFG.fps;                     // 20ms
  const frameEl = document.getElementById('stage-frame');
  let last = performance.now();
  let acc = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = now - last;
    last = now;
    if (dt > 250) dt = 250;                        // 切后台回来防止追帧雪崩
    acc += dt;

    let steps = 0;
    while (acc >= STEP && steps < 5) {             // 上限 5 帧：极端卡顿丢弃多余帧
      engine.tick();
      watchGameOver();
      acc -= STEP;
      steps++;
    }

    /* 屏幕震动（表现层）：应用在整个画布栈容器上 */
    const off = engine.shakeOffset();
    if (off.x || off.y) {
      frameEl.style.transform = `translate(${off.x.toFixed(1)}px, ${off.y.toFixed(1)}px)`;
    } else if (frameEl.style.transform) {
      frameEl.style.transform = '';
    }
  }
  requestAnimationFrame(frame);

})().catch((e) => {
  console.error('[iron-strike] boot failed:', e);
});
