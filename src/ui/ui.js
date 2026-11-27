/**
 * ============================================================================
 * ui.js —— DOM UI 层（开屏 / 主菜单 / 触屏操控 / 新手引导 / 分享面板 / 战报）
 * ----------------------------------------------------------------------------
 * 面板体系：
 *   · 开屏三段式：站点展示（pipygames.com）→ 健康游戏忠告 → 动画加载
 *     （坦克驶入 + 动感进度条），点击/按键后解锁音频并进入主菜单；
 *   · 主菜单：1P/2P 选择 + 开始 + 作战手册 + 分享（与引擎菜单态双向联动）；
 *   · 触屏虚拟方向键 + 开火键（仅触屏设备、战斗中显示）；
 *   · 新手引导：幕布合拢后暂停，4 步图解（迷你画布实时动画，完整造型）；
 *   · 分享面板：可选昵称 + 9 平台宫格（展开/收起动画）；
 *   · 战报：战败回菜单后展示击毁数/抵达关卡，可重开/分享。
 * 所有按钮均为 styles.css 定义的军模立体风格，禁止几何占位。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import { t, getLang } from '../../config/locales.js';
import { Save } from '../core/save.js';
import { Share, PLATFORMS, ICON_PATHS } from '../core/share.js';
import { Audio2 } from '../core/audio.js';
import { GAME_STATE_INIT, GAME_STATE_START } from '../game/constants.js';

/** 圆角矩形路径（兼容无 roundRect 的旧内核） */
function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

class UI {
  constructor() {
    this.root = document.getElementById('ui-root');
    this.engine = null;
    this.sprites = null;
    this._guideShowing = false;
    this._raf = 0;
    this._build();
  }

  /* ============================ 结构构建 ============================ */
  _build() {
    this.root.innerHTML = `
      <!-- 开屏加载（三段式动画） -->
      <div class="splash" id="splash">
        <div class="sp-site" id="sp-site">pipygames.com</div>
        <div class="sp-health" id="sp-health"></div>
        <div class="sp-stage">
          <canvas id="sp-canvas" width="512" height="130"></canvas>
          <div class="sp-load" id="sp-load">
            <div class="sp-bar"><i id="sp-fill"></i></div>
            <div class="sp-pct" id="sp-pct">0%</div>
          </div>
          <div class="sp-tap" id="sp-tap"></div>
        </div>
      </div>

      <!-- 主菜单（画布标题画之上的按钮层） -->
      <div class="menu-overlay" id="menu">
        <div class="mode-row" id="mode-row">
          <button class="mode-btn" id="m-1p"></button>
          <button class="mode-btn" id="m-2p"></button>
        </div>
        <button class="btn-start" id="m-start"></button>
        <div class="menu-row2">
          <button class="btn-mini" id="m-guide"></button>
          <button class="btn-mini" id="m-share"></button>
        </div>
        <div class="menu-best" id="m-best"></div>
      </div>

      <!-- 新手引导（分步图解，迷你画布动画） -->
      <div class="dlg-wrap" id="dlg-guide">
        <div class="guide-panel">
          <div class="guide-title" id="g-title"></div>
          <canvas id="g-canvas" width="360" height="150"></canvas>
          <div class="guide-text" id="g-text"></div>
          <div class="guide-dots" id="g-dots"></div>
          <div class="dlg-btns odd">
            <button class="btn btn-primary" id="g-next"></button>
          </div>
        </div>
      </div>

      <!-- 战报（战败回菜单后） -->
      <div class="dlg-wrap" id="dlg-report">
        <div class="dlg-panel">
          <div class="dlg-title" id="rp-title"></div>
          <div class="report-grid">
            <div class="rp-cell"><i id="rp-kills-label"></i><b id="rp-kills">0</b></div>
            <div class="rp-cell"><i id="rp-stage-label"></i><b id="rp-stage">1</b></div>
          </div>
          <div class="dlg-btns even">
            <button class="btn btn-primary" id="rp-retry"></button>
            <button class="btn btn-gold" id="rp-share"></button>
          </div>
          <div class="dlg-btns odd">
            <button class="btn" id="rp-menu"></button>
          </div>
        </div>
      </div>

      <!-- 分享面板（右上角 × 关闭 + 昵称 + 9 平台宫格） -->
      <div class="dlg-wrap" id="dlg-share">
        <div class="dlg-panel">
          <button class="dlg-close" id="sh-x" aria-label="close">&times;</button>
          <div class="dlg-title" id="sh-title"></div>
          <input class="nick-input" id="sh-nick" maxlength="20" />
          <div class="plat-grid" id="sh-grid"></div>
          <div class="dlg-btns odd"><button class="btn" data-close id="sh-close"></button></div>
        </div>
      </div>

      <!-- 触屏虚拟操控（方向 + 开火） -->
      <div class="vpad" id="vpad">
        <div class="vdpad">
          <button class="vd vd-up" data-v="up" aria-label="up">
            <svg viewBox="0 0 24 24"><path d="M12 4l8 9h-5v7h-6v-7H4z"/></svg>
          </button>
          <button class="vd vd-left" data-v="left" aria-label="left">
            <svg viewBox="0 0 24 24"><path d="M4 12l9-8v5h7v6h-7v5z"/></svg>
          </button>
          <button class="vd vd-right" data-v="right" aria-label="right">
            <svg viewBox="0 0 24 24"><path d="M20 12l-9 8v-5H4v-6h7V4z"/></svg>
          </button>
          <button class="vd vd-down" data-v="down" aria-label="down">
            <svg viewBox="0 0 24 24"><path d="M12 20l-8-9h5V4h6v7h5z"/></svg>
          </button>
        </div>
        <button class="vfire" data-v="fire" aria-label="fire">
          <svg viewBox="0 0 24 24"><path d="M12 2l2.4 6.2L21 9.3l-4.9 4.2 1.5 6.5L12 16.6 6.4 20l1.5-6.5L3 9.3l6.6-1.1z"/></svg>
        </button>
      </div>

      <div class="toast" id="toast"></div>
    `;

    /* 分享宫格 */
    this.root.querySelector('#sh-grid').innerHTML = PLATFORMS.map((p) => `
      <div class="plat" data-pid="${p.id}" style="--pc:${p.color}">
        <svg viewBox="0 0 24 24"><path d="${ICON_PATHS[p.id]}"/></svg>
        <span>${p.name}</span>
      </div>`).join('');

    /* 本地化文案填充 */
    const $ = (s) => this.root.querySelector(s);
    $('#m-1p').textContent = t('menuPlayers', { num: 1 });
    $('#m-2p').textContent = t('menuPlayers', { num: 2 });
    $('#m-start').textContent = t('menuStart');
    $('#m-guide').textContent = t('guideTitle');
    $('#m-share').textContent = t('overShare');
    $('#g-title').textContent = t('guideTitle');
    $('#rp-title').textContent = t('reportTitle');
    $('#rp-kills-label').textContent = t('reportKills');
    $('#rp-stage-label').textContent = t('reportReach');
    $('#rp-retry').textContent = t('overRetry');
    $('#rp-share').textContent = t('overShare');
    $('#rp-menu').textContent = t('overMenu');
    $('#sh-title').textContent = t('shareTitle');
    $('#sh-close').textContent = t('shareClose');
    $('#sh-nick').placeholder = t('shareNickname');
    $('#sp-health').textContent = t('splashHealth');
    $('#sp-tap').textContent = t('splashTapToStart');

    this._wire();
  }

  /* ============================ 事件接线 ============================ */
  _wire() {
    const $ = (s) => this.root.querySelector(s);
    const click = (s, fn) => $(s).addEventListener('click', (e) => {
      e.stopPropagation();
      Audio2.play('ui_click');
      fn();
    });

    /* —— 主菜单 —— */
    click('#m-1p', () => this._selectMode(1));
    click('#m-2p', () => this._selectMode(2));
    click('#m-start', () => this._startBattle());
    click('#m-guide', () => this.showGuide(true));
    click('#m-share', () => this.showShare('menu'));

    /* —— 战报 —— */
    click('#rp-retry', () => { this.hide('dlg-report'); this._startBattle(); });
    click('#rp-share', () => { this._shareFrom = 'dlg-report'; this.hide('dlg-report'); this.showShare('report'); });
    click('#rp-menu', () => this.hide('dlg-report'));

    /* —— 分享关闭（右上角 × 与底部按钮同逻辑） —— */
    const closeShare = () => {
      Audio2.play('ui_back');
      this.hide('dlg-share');
      if (this._shareFrom === 'report') this.show('dlg-report');
      this._shareFrom = null;
    };
    $('#sh-close').addEventListener('click', closeShare);
    $('#sh-x').addEventListener('click', (e) => { e.stopPropagation(); closeShare(); });

    /* —— 平台分享 —— */
    this.root.querySelectorAll('.plat').forEach((el) => {
      el.addEventListener('click', async (e) => {
        e.stopPropagation();
        Audio2.play('ui_click');
        const nick = $('#sh-nick').value.trim();
        const pid = el.dataset.pid;
        el.classList.add('busy');
        const result = await Share.share(pid, nick);
        el.classList.remove('busy');
        if (result === 'card') this.toast(t('shareCardHint'));
        else if (result === 'fail') this.toast(t('shareCopied'));
        else this.toast(t('shareCopied'));
      });
    });

    /* —— 引导翻页 —— */
    click('#g-next', () => this._guideNext());

    /* —— 触屏虚拟键：按下/抬起 → 引擎 setVirtual —— */
    this.root.querySelectorAll('[data-v]').forEach((btn) => {
      const v = btn.dataset.v;
      const down = (e) => {
        e.preventDefault();
        btn.classList.add('on');
        this.engine && this.engine.setVirtual(v, true);
      };
      const up = (e) => {
        e.preventDefault();
        btn.classList.remove('on');
        this.engine && this.engine.setVirtual(v, false);
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('pointerleave', up);
      /* 阻止双击缩放/长按菜单 */
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  /** 主菜单 1P/2P 选择（同时驱动引擎菜单光标） */
  _selectMode(n) {
    if (!this.engine) return;
    while (this.engine.playNum !== n) this.engine.menuNext(1);   // 循环切换到目标人数
    Audio2.play('ui_move');
  }

  /** 开始战斗（引导保持由 onBeforeStart 钩子统一处理，键盘/点击两条路径都生效） */
  _startBattle() {
    if (!this.engine) return;
    this.hideAll();
    this.hideMenu();
    this.engine.startBattle();
    this._syncMenuMode();
  }

  /* ============================ 引擎绑定 ============================ */
  /** 注入引擎与精灵图集，并接好回调 */
  bind(engine, sprites) {
    this.engine = engine;
    this.sprites = sprites;
    engine.onMenuChange = () => this._syncMenuMode();
    engine.onBackToMenu = () => this._onBackToMenu();
    engine.onGuideHold = () => {
      if (this.engine._guideHold && !this._guideShowing) this.showGuide(false);
    };
    /* 开战前钩子（键盘 ENTER / 按钮 / 战报重开统一走这里）：
     * 首战标记引导，让幕布合拢后暂停展示新手引导 */
    engine.onBeforeStart = () => {
      if (!Save.data.tutorialSeen) {
        Save.data.tutorialSeen = true;
        Save.save();
        this.engine._guideHold = true;
      }
    };
    this._syncMenuMode();
    /* 触屏检测：战斗中显示虚拟键 */
    this.touchMode = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    setInterval(() => this._tickPad(), 240);
  }

  /** 虚拟键显隐轮询（战斗/幕布阶段显示） */
  _tickPad() {
    if (!this.engine || !this.touchMode) return;
    const inBattle = this.engine.gameState === GAME_STATE_INIT
      || this.engine.gameState === GAME_STATE_START;
    this.root.querySelector('#vpad').classList.toggle('show', inBattle);
  }

  /** 菜单 1P/2P 高亮同步 */
  _syncMenuMode() {
    if (!this.engine) return;
    const n = this.engine.playNum;
    this.root.querySelector('#m-1p').classList.toggle('on', n === 1);
    this.root.querySelector('#m-2p').classList.toggle('on', n === 2);
  }

  /** 战败回菜单：展示战报 */
  _onBackToMenu() {
    this.showMenu();
    const rp = this.root.querySelector('#dlg-report');
    if (this._reportArmed) {
      this.root.querySelector('#rp-kills').textContent = String(this.engine.stats.kills);
      this.root.querySelector('#rp-stage').textContent = String(this.engine.level);
      this.show('dlg-report');
      this._reportArmed = false;
    }
    rp.classList.remove('show');
    void rp.offsetWidth;   // 重新触发动画
  }

  /** 标记本局战败（OVER 态进入时由 main 调用） */
  armReport() { this._reportArmed = true; }

  /* ============================ 开屏三段式 ============================ */
  /**
   * 开屏：站点展示 → 健康忠告 → 动画加载（坦克驶入）→ 点击开始
   * 加载进度由 splashProgress(p) 外部驱动（main.js 在 preload 回调里喂入）。
   * @returns {Promise} 用户点击开始后 resolve
   */
  async runSplash() {
    const splash = this.root.querySelector('#splash');
    const health = this.root.querySelector('#sp-health');
    const tap = this.root.querySelector('#sp-tap');
    const fill = this.root.querySelector('#sp-fill');
    const pct = this.root.querySelector('#sp-pct');
    const cv = this.root.querySelector('#sp-canvas');
    const g = cv.getContext('2d');

    /* 阶段 1：站点 LOGO（0~1.4s） */
    splash.classList.add('ph-site');
    /* 阶段 2：健康忠告（1.4~3.2s） */
    setTimeout(() => { splash.classList.remove('ph-site'); splash.classList.add('ph-health'); }, 1400);
    /* 阶段 3：加载条（3.2s 起，随真实进度填充） */
    setTimeout(() => { splash.classList.remove('ph-health'); splash.classList.add('ph-load'); }, 3200);

    let done = 0;
    this._setProgress = (p) => {
      done = Math.max(done, p);
      fill.style.width = `${Math.round(p * 100)}%`;
      pct.textContent = `${Math.round(p * 100)}%`;
    };

    const t0 = performance.now();
    let stopped = false;
    /* 坦克巡逻动画（独立 RAF，加载中来回巡逻，完成后停驻） */
    const drive = (now) => {
      if (stopped) return;
      const time = (now - t0) / 1000;
      g.clearRect(0, 0, 512, 130);
      if (this.sprites) {
        /* 地面横带 + 车辙 */
        const grd = g.createLinearGradient(0, 96, 0, 130);
        grd.addColorStop(0, '#31462a'); grd.addColorStop(1, '#20301e');
        g.fillStyle = grd; g.fillRect(0, 96, 512, 34);
        g.fillStyle = 'rgba(0,0,0,0.25)';
        for (let i = 0; i < 6; i++) {
          const y = 100 + i * 5.5;
          g.fillRect(((time * (40 + i * 8)) % 560) - 40, y, 46, 2.4);
        }
        /* 巡逻坦克（加载中来回巡逻，完成后停驻敬礼位） */
        const sp = this.sprites.tank.player;
        const patrol = done < 1;
        const x = patrol ? 40 + ((time * 55) % 460) : 236;
        const dir = patrol ? (Math.floor((time * 55) / 460) % 2) : 1;   // 0=右 1=左
        g.save();
        if (dir === 1 && patrol) { g.translate(x + 32, 0); g.scale(-1, 1); g.drawImage(sp[3], 0, 58, 32, 32); }
        else g.drawImage(sp[3], x, 58, 32, 32);
        g.restore();
        /* 排气烟尘 */
        g.fillStyle = `rgba(200,200,190,${0.25 + Math.sin(time * 12) * 0.12})`;
        const ex = dir === 1 ? x + 2 : x + 30;
        g.beginPath(); g.arc(ex, 84 - (time * 30) % 18, 2.6, 0, Math.PI * 2); g.fill();
      }
      requestAnimationFrame(drive);
    };
    requestAnimationFrame(drive);

    /* 等待加载完成 → 显示点击提示 */
    await new Promise((res) => {
      const wait = setInterval(() => {
        if (done >= 1) {
          clearInterval(wait);
          setTimeout(() => {
            splash.classList.add('ph-tap');
            tap.classList.add('show');
            res();
          }, 350);
        }
      }, 120);
    });

    /* 等待用户点击/按键（解锁音频） */
    await new Promise((res) => {
      const go = () => {
        window.removeEventListener('pointerdown', go);
        window.removeEventListener('keydown', go);
        Audio2.unlock();
        Audio2.play('ui_click');
        stopped = true;                       // 停止开屏动画循环
        splash.classList.add('out');
        setTimeout(() => splash.remove(), 700);
        res();
      };
      window.addEventListener('pointerdown', go);
      window.addEventListener('keydown', go);
    });
  }

  /** 喂入加载进度（main.js 的 audio.preload 回调调用） */
  splashProgress(p) { this._setProgress && this._setProgress(p); }

  /* ============================ 菜单显隐 ============================ */
  showMenu() {
    this.hideAll();
    const menu = this.root.querySelector('#menu');
    menu.classList.add('show');
    this.root.querySelector('#m-best').innerHTML =
      `${t('menuBest')}<b>${Math.max(1, Save.data.bestStage || 1)}</b>`;
    this._syncMenuMode();
  }

  hideMenu() {
    this.root.querySelector('#menu').classList.remove('show');
  }

  /* ============================ 面板控制 ============================ */
  show(id) { const el = this.root.querySelector('#' + id); if (el) el.classList.add('show'); }
  hide(id) { const el = this.root.querySelector('#' + id); if (el) el.classList.remove('show'); }
  hideAll() { this.root.querySelectorAll('.dlg-wrap.show').forEach((el) => el.classList.remove('show')); }

  toast(msg) {
    const el = this.root.querySelector('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  /* ============================ 分享面板 ============================ */
  showShare(from = 'menu') {
    this._shareFrom = from;
    if (from === 'report') this.hide('dlg-report');
    this.show('dlg-share');
    /* 通知 SDK 埋点 */
    window.__SDK__ && window.__SDK__.track('share_panel_open', { from });
  }

  /* ============================ 新手引导 ============================ */
  /**
   * 显示引导（4 步图解）
   * @param {boolean} fromMenu 是否从菜单手动打开（打开时保持引导面板独立于战斗）
   */
  showGuide(fromMenu) {
    if (this._guideShowing) return;
    this._guideShowing = true;
    this._guideFromMenu = fromMenu;
    this._guideStep = 0;
    this.show('dlg-guide');
    this._renderGuideStep();
  }

  /** 渲染当前引导步骤（文案 + 迷你画布动画 + 圆点） */
  _renderGuideStep() {
    const step = this._guideStep;
    const texts = [t('guide1'), t('guide2'), t('guide3'), t('guide4')];
    this.root.querySelector('#g-text').textContent = texts[step];
    this.root.querySelector('#g-dots').innerHTML = [0, 1, 2, 3]
      .map((i) => `<i class="${i === step ? 'on' : ''}"></i>`).join('');
    this.root.querySelector('#g-next').textContent =
      step < 3 ? t('tapToContinue') : t('guideGo');

    /* 迷你画布动画循环 */
    const cv = this.root.querySelector('#g-canvas');
    const g = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    cancelAnimationFrame(this._raf);
    const t0 = performance.now();
    const sp = this.sprites;
    if (!sp) return;

    const drawGround = () => {
      const grd = g.createLinearGradient(0, H - 34, 0, H);
      grd.addColorStop(0, '#2b3c22'); grd.addColorStop(1, '#1a2416');
      g.fillStyle = grd; g.fillRect(0, H - 34, W, 34);
      g.fillStyle = 'rgba(255,255,255,0.05)';
      for (let i = 0; i < 5; i++) g.fillRect(8 + i * 74, H - 24 + (i % 2) * 8, 30, 3);
    };
    const tank = (x, y, key, dir, scale = 1.4) => {
      g.drawImage(sp.tank[key][dir], x, y, 32 * scale, 32 * scale);
    };

    const loop = (now) => {
      if (!this._guideShowing || this._guideStep !== step) return;
      /* RAF 帧时间戳可能早于 t0（vsync 采样时刻），钳制为非负防止取模出负索引 */
      const time = Math.max(0, (now - t0) / 1000);
      g.clearRect(0, 0, W, H);
      /* 军绿场景底 */
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#37492c'); bg.addColorStop(1, '#22301c');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      drawGround();

      if (step === 0) {
        /* —— 步骤 1：移动 —— 玩家坦克左右巡逻 + WASD 键帽高亮 —— */
        const cyc = Math.abs(Math.sin(time * 1.6));
        const x = 40 + cyc * (W - 130);
        const dir = Math.cos(time * 1.6) > 0 ? 3 : 2;   // 3=RIGHT 2=LEFT
        tank(x, H - 78, 'player', dir);
        /* 键帽（立体军牌风） */
        const keys = ['W', 'A', 'S', 'D'];
        const active = Math.floor(time * 2) % 4;
        const pos = [[168, 24], [140, 58], [168, 58], [196, 58]];
        keys.forEach((k, i) => {
          const [kx, ky] = pos[i];
          const on = i === active;
          g.save();
          g.fillStyle = on ? '#ffcf3f' : '#3d4a3a';
          g.strokeStyle = on ? '#9a7020' : '#12180f';
          g.lineWidth = 3;
          g.beginPath();
          rr(g, kx, ky, 26, 26, 6);
          g.fill(); g.stroke();
          g.fillStyle = on ? '#4d3182' : '#c9d6bf';
          g.font = '900 15px "Arial Black", Arial';
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(k, kx + 13, ky + 14);
          g.restore();
        });
      } else if (step === 1) {
        /* —— 步骤 2：开火 —— 坦克发射炮弹命中敌军爆炸 —— */
        const cyc = (time % 2) / 2;
        tank(36, H - 78, 'player', 3);
        /* 炮弹飞行 */
        if (cyc < 0.62) {
          g.drawImage(sp.bullet[3], 78 + cyc * 300, H - 58, 10, 10);
        } else {
          /* 命中爆炸（3 帧）+ 敌军消失 */
          const f = Math.min(2, Math.floor((cyc - 0.62) * 12));
          g.drawImage(sp.boomBullet[f], 350, H - 90, 44, 44);
        }
        if (cyc < 0.62) tank(360, H - 78, 'e1', 1);
        /* SPACE 键帽闪烁 */
        g.save();
        const on = cyc < 0.25;
        g.fillStyle = on ? '#ffcf3f' : '#3d4a3a';
        g.strokeStyle = '#12180f'; g.lineWidth = 3;
        g.beginPath(); rr(g, 120, 28, 90, 30, 7); g.fill(); g.stroke();
        g.fillStyle = on ? '#4d3182' : '#c9d6bf';
        g.font = '900 16px "Arial Black", Arial';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('SPACE', 165, 44);
        g.restore();
      } else if (step === 2) {
        /* —— 步骤 3：守护哨塔 —— 砖墙 + 哨塔 + 敌军压近 —— */
        for (let i = 0; i < 5; i++) g.drawImage(sp.tiles.brick, 128 + i * 22, H - 40, 22, 22);
        g.drawImage(sp.tower.ok, 190, H - 100, 64, 64);
        const ex = 340 - ((time * 26) % 130);
        tank(ex, H - 78, 'e2', 2);
        /* 盾形警示圈 */
        g.save();
        g.strokeStyle = `rgba(255,207,63,${0.5 + Math.sin(time * 5) * 0.3})`;
        g.lineWidth = 3;
        g.beginPath(); g.arc(222, H - 68, 52, 0, Math.PI * 2); g.stroke();
        g.restore();
      } else {
        /* —— 步骤 4：补给徽章 —— 6 种道具悬浮轮播 —— */
        const idx = Math.floor(time * 1.4) % 6;
        const bob = Math.sin(time * 4) * 5;
        g.save();
        g.translate(W / 2, H / 2 - 8 + bob);
        const sc = 2.4;
        g.drawImage(sp.props[idx], -15 * sc, -14 * sc, 30 * sc, 28 * sc);
        g.restore();
        /* 光环 */
        g.save();
        g.strokeStyle = `rgba(255,207,63,${0.55 - Math.abs(bob) / 14})`;
        g.lineWidth = 3;
        g.beginPath(); g.ellipse(W / 2, H - 40, 44, 10, 0, 0, Math.PI * 2); g.stroke();
        g.restore();
      }
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  /** 引导翻页 / 结束 */
  _guideNext() {
    if (this._guideStep < 3) {
      this._guideStep++;
      Audio2.play('ui_move');
      this._renderGuideStep();
      return;
    }
    /* 结束：回菜单或放行战斗 */
    Audio2.play('ui_click');
    this.hide('dlg-guide');
    this._guideShowing = false;
    cancelAnimationFrame(this._raf);
    if (!this._guideFromMenu && this.engine) {
      this.engine.releaseGuide();
    }
  }
}

export { UI };
