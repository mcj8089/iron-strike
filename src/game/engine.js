/**
 * ============================================================================
 * engine.js —— 游戏引擎（原作 main.js 的 1:1 移植 + 渲染编排）
 * ----------------------------------------------------------------------------
 * 状态机与原作完全一致：MENU → INIT(幕布) → START → WIN/OVER → MENU。
 * 固定 50Hz 逻辑帧（原作 setInterval(gameLoop,20)，dt=20ms 累积器）。
 * 核心循环 drawAll() 的调用顺序、出兵节奏、道具投放、保护计时全部 1:1。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import { t, getLang } from '../../config/locales.js';
import {
  GAME_STATE_MENU, GAME_STATE_INIT, GAME_STATE_START, GAME_STATE_OVER, GAME_STATE_WIN,
  KEY,
} from './constants.js';
import { Bullet } from './bullet.js';
import { Tank, PlayTank, EnemyTank } from './tank.js';
import { Prop } from './prop.js';
import { CrackAnimation, CRACK_TYPE_TANK, CRACK_TYPE_BULLET } from './effects.js';
import { GameMap } from './map.js';
import { Stage } from './stage.js';
import { drawTitleArt } from '../art/backdrop.js';
import { drawLogoLarge } from '../art/logo.js';

const GP = GAME_CONFIG.gameplay;
const T = GAME_CONFIG.theme;

export class GameEngine {
  /**
   * @param {object} ctxs 五层画布上下文 { bg, map, ent, grass, fx, stage }
   * @param {HTMLCanvasElement} backdropFull 预烘焙底图
   * @param {object} sprites 精灵图集
   * @param {object} audio 音频管理器
   */
  constructor(ctxs, backdropFull, sprites, audio) {
    this.ctxs = ctxs;
    this.sprites = sprites;
    this.audio = audio;
    this.backdropFull = backdropFull;
    this.lang = getLang();

    /* 全局对象挂载（供 tank/bullet/prop 通过 G 引用） */
    this.G = this;
    this.Bullet = Bullet;
    this.CrackAnimation = CrackAnimation;
    this.CRACK_TYPE_BULLET = CRACK_TYPE_BULLET;
    this.CRACK_TYPE_TANK = CRACK_TYPE_TANK;

    this.map = new GameMap({ map: ctxs.map, grass: ctxs.grass }, backdropFull, sprites);
    this.stage = new Stage(ctxs.stage, this.G);

    /* ---- 与原作 main.js 一致的状态字段 ---- */
    this.gameState = GAME_STATE_MENU;
    this.level = 1;
    this.isGameOver = false;
    this.overX = 176;
    this.overY = 384;
    this.emenyStopTime = 0;
    this.homeProtectedTime = -1;
    this.propTime = 1000;

    /* 菜单（原作 Menu 状态字段） */
    this.menuTimes = 0;
    this.menuY = GAME_CONFIG.canvas.designHeight;  // 标题画自底部上滑
    this.playNum = 1;                              // 1P / 2P

    /* 输入 */
    this.keys = [];                // 按键栈（原作 keys）
    this.virtual = new Set();      // 触屏虚拟方向
    this.moving = false;           // 本帧玩家是否移动（扬尘/履带声）
    this._moveSndTimer = 0;

    /* 飘字特效 */
    this.fxTexts = [];

    /* 战报统计（表现层：UI 结算/菜单展示用，不影响核心判定） */
    this.stats = { kills: 0 };

    /* 引导保持钩子：true 时幕布合拢完成后暂停在 INIT 态，等 UI 引导结束 */
    this._guideHold = false;

    this.initObject();
    this._bindKeyboard();
  }

  /** 引导结束放行（UI 调用）：INIT → START */
  releaseGuide() {
    this._guideHold = false;
    if (this.gameState === GAME_STATE_INIT && this.stage.isReady) {
      this.gameState = GAME_STATE_START;
    }
  }

  /* ------------------------------------------------------------------ */
  /* 对象初始化（原作 initObject 1:1）                                    */
  /* ------------------------------------------------------------------ */
  initObject() {
    const ent = this.ctxs.ent;
    this.player1 = new PlayTank(ent, this.G, 1);
    this.player1.x = 129 + this.map.offsetX;
    this.player1.y = 385 + this.map.offsetY;
    this.player2 = new PlayTank(ent, this.G, 2);
    this.player2.x = 256 + this.map.offsetX;
    this.player2.y = 385 + this.map.offsetY;

    this.appearEnemy = 0;
    this.enemyArray = [];
    this.bulletArray = [];
    this.crackArray = [];
    this.prop = null;
    this.keys = [];
    this.isGameOver = false;
    this.overX = 176;
    this.overY = 384;
    this.ctxs.stage.clearRect(0, 0, 512, 448);
    this.emenyStopTime = 0;
    this.homeProtectedTime = -1;
    this.propTime = 1000;
    this.mainframe = 0;        // 出兵节奏计数（原作 mainframe）
    this.fxTexts = [];
  }

  /* ------------------------------------------------------------------ */
  /* 键盘（原作 keydown/keyup 1:1）                                       */
  /* ------------------------------------------------------------------ */
  _bindKeyboard() {
    const contain = (k) => this.keys.includes(k) || this.virtual.has(k);

    document.addEventListener('keydown', (e) => {
      /* 阻止方向键/空格滚动页面 */
      if ([KEY.UP, KEY.DOWN, KEY.LEFT, KEY.RIGHT, KEY.SPACE].includes(e.keyCode)) e.preventDefault();
      if (this.gameState === GAME_STATE_MENU) {
        if (e.keyCode === KEY.ENTER) {
          this.startBattle();
        } else {
          let n = 0;
          if (e.keyCode === KEY.DOWN || e.keyCode === KEY.S) n = 1;
          else if (e.keyCode === KEY.UP || e.keyCode === KEY.W) n = -1;
          if (n !== 0) {
            this.menuNext(n);
            this.audio.play('ui_move');
          }
        }
        return;
      }
      if (this.gameState !== GAME_STATE_START) return;
      if (!this.keys.includes(e.keyCode)) this.keys.push(e.keyCode);
      /* 射击（原作：Space=P1，Enter=P2；N/P 跳关为原作隐藏键） */
      if (e.keyCode === KEY.SPACE && this.player1.lives > 0) {
        this.player1.shoot(1);
      } else if (e.keyCode === KEY.ENTER && this.player2.lives > 0) {
        /* 修正原作笔误：P2 弹道类型给玩家弹（原作误传敌方弹导致 P2 无法击敌） */
        this.player2.shoot(1);
      } else if (e.keyCode === KEY.N) {
        this.nextLevel();
      } else if (e.keyCode === KEY.P) {
        this.preLevel();
      }
    });

    document.addEventListener('keyup', (e) => {
      const i = this.keys.indexOf(e.keyCode);
      if (i >= 0) this.keys.splice(i, 1);
    });
  }

  /** 触屏虚拟按键（ui.js 注入） */
  setVirtual(dirKey, on) {
    const map = { up: KEY.W, down: KEY.S, left: KEY.A, right: KEY.D, fire: KEY.SPACE };
    const k = map[dirKey];
    if (!k) return;
    if (on) {
      this.virtual.add(k);
      if (k === KEY.SPACE && this.gameState === GAME_STATE_START && this.player1.lives > 0) {
        this.player1.shoot(1);
      }
    } else {
      this.virtual.delete(k);
    }
  }

  /** 菜单：切换 1P/2P（原作 menu.next） */
  menuNext(n) {
    this.playNum += n;
    if (this.playNum > 2) this.playNum = 1;
    else if (this.playNum < 1) this.playNum = 2;
    this.onMenuChange && this.onMenuChange(this.playNum);
  }

  /** 菜单：开始战斗（原作 ENTER 分支 1:1） */
  startBattle() {
    this.onBeforeStart && this.onBeforeStart();   // UI 钩子：首战引导标记
    this.audio.play('ui_click');
    this.audio.unlock();
    this.gameState = GAME_STATE_INIT;
    if (this.playNum === 1) this.player2.lives = 0;
    this.onMenuChange && this.onMenuChange(this.playNum);
    this.audio.music('bgm_play');
  }

  /* ------------------------------------------------------------------ */
  /* 关卡流程（原作 nextLevel/preLevel/initMap/gameOver 1:1）             */
  /* ------------------------------------------------------------------ */
  initMap() {
    this.map.setMapLevel(this.level);
    this.map.draw();
  }

  nextLevel() {
    this.level++;
    if (this.level === GP.levelWrap + 1) this.level = 1;   // 22 → 1 循环
    this.initObject();
    if (this.playNum === 1) this.player2.lives = 0;
    this.stage.init(this.level);
    this.gameState = GAME_STATE_INIT;
  }

  preLevel() {
    this.level--;
    if (this.level === 0) this.level = GP.levelWrap;
    this.initObject();
    if (this.playNum === 1) this.player2.lives = 0;
    this.stage.init(this.level);
    this.gameState = GAME_STATE_INIT;
  }

  /** 哨塔被击中（原作 isGameOver 分支 1:1） */
  baseHit() {
    this.isGameOver = true;
  }

  /** 战败动画（原作 gameOver 1:1）：GAME OVER 牌自底部升至中央 */
  gameOverStep() {
    const g = this.ctxs.stage;
    g.clearRect(0, 0, 512, 448);
    this.drawOverBanner(g, this.overX, this.overY);
    this.overY -= 2;
    if (this.overY <= parseInt(this.map.mapHeight / 2)) {
      this.initObject();
      if (this.playNum === 1) this.player2.lives = 0;
      this.gameState = GAME_STATE_MENU;
      this.audio.music('bgm_menu');
      this.onBackToMenu && this.onBackToMenu();
    }
  }

  drawOverBanner(g, x, y) {
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.55)';
    roundRectPath(g, x - 8, y - 6, 80, 44, 8);
    g.fill();
    g.fillStyle = '#e8452e';
    roundRectPath(g, x - 8, y - 8, 80, 44, 8);
    g.fill();
    g.strokeStyle = 'rgba(90,14,6,0.9)';
    g.lineWidth = 2;
    roundRectPath(g, x - 8, y - 8, 80, 44, 8);
    g.stroke();
    g.fillStyle = '#ffe9b0';
    g.font = '900 17px "Arial Black", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('GAME', x + 32, y + 6);
    g.fillText('OVER', x + 32, y + 24);
    g.restore();
  }

  /* ------------------------------------------------------------------ */
  /* 出兵（原作 addEnemyTank 1:1）                                        */
  /* ------------------------------------------------------------------ */
  addEnemyTank() {
    if (this.enemyArray.length >= GP.maxAppearEnemy || this.appearEnemy >= GP.maxEnemy) return;
    this.appearEnemy++;
    const kind = parseInt(Math.random() * 3);
    const obj = new EnemyTank(this.ctxs.ent, this.G, kind);
    obj.x = GP.enemySpawnX[parseInt(Math.random() * 3)] + this.map.offsetX;
    obj.y = this.map.offsetY;
    obj.dir = 1;   // DOWN
    this.enemyArray.push(obj);
    this.audio.play('spawn', { vol: 0.45 });
  }

  /* ------------------------------------------------------------------ */
  /* 核心帧驱动：每逻辑帧调用（原作 gameLoop 1:1）                        */
  /* ------------------------------------------------------------------ */
  tick() {
    switch (this.gameState) {
      case GAME_STATE_MENU:
        this.tickMenu();
        break;
      case GAME_STATE_INIT:
        this.stage.draw();
        if (this.stage.isReady) {
          /* 首战引导：幕布合拢后保持，等待 UI 引导动画结束（表现层） */
          if (this._guideHold) { this.onGuideHold && this.onGuideHold(); break; }
          this.gameState = GAME_STATE_START;
        }
        break;
      case GAME_STATE_START:
        this.drawAll();
        if (this.isGameOver || (this.player1.lives <= 0 && this.player2.lives <= 0)) {
          this.gameState = GAME_STATE_OVER;
          this.map.homeHit();
          this.audio.play('base_boom');
          this.audio.play('game_over', { vol: 0.7 });
          this.shake(14);
        }
        if (this.appearEnemy === GP.maxEnemy && this.enemyArray.length === 0) {
          this.audio.play('stage_clear');
          this.gameState = GAME_STATE_WIN;
          this.winDelay = 60;   // 战果停留约 1.2s 再进下一关（表现层）
        }
        break;
      case GAME_STATE_WIN:
        /* 胜利延迟后自动进入下一关（原作为立即切换，此处仅加短暂停顿） */
        if (--this.winDelay <= 0) this.nextLevel();
        break;
      case GAME_STATE_OVER:
        this.gameOverStep();
        break;
    }
    /* 河流动画 */
    if (this.gameState === GAME_STATE_START || this.gameState === GAME_STATE_INIT) {
      this.map.tickWater();
    }
    /* 屏幕震动衰减（表现层） */
    if (this._shake > 0) this._shake *= 0.86;
  }

  /* ------------------------------------------------------------------ */
  /* 战斗帧（原作 drawAll 1:1）                                           */
  /* ------------------------------------------------------------------ */
  drawAll() {
    const ent = this.ctxs.ent;
    const fx = this.ctxs.fx;
    ent.clearRect(0, 0, 512, 448);
    fx.clearRect(0, 0, 512, 448);

    /* 全场冻结时叠一层霜蓝滤镜（表现层） */
    if (this.emenyStopTime > 0) {
      ent.save();
      ent.fillStyle = 'rgba(140,200,255,0.08)';
      ent.fillRect(this.map.offsetX, this.map.offsetY, this.map.mapWidth, this.map.mapHeight);
      ent.restore();
    }

    if (this.player1.lives > 0) this.player1.draw();
    if (this.player2.lives > 0) this.player2.draw();

    /* 出兵节奏（原作 mainframe%100） */
    if (this.appearEnemy < GP.maxEnemy) {
      if (this.mainframe % GP.spawnGapFrames === 0) {
        this.addEnemyTank();
        this.mainframe = 0;
      }
      this.mainframe++;
    }

    /* 敌军（销毁清理 + 冻结计时递减，原作 drawEnemyTanks 1:1） */
    for (let i = 0; i < this.enemyArray.length; i++) {
      const e = this.enemyArray[i];
      if (e.isDestroyed) {
        this.enemyArray.splice(i, 1);
        i--;
      } else {
        e.draw();
      }
    }
    if (this.emenyStopTime > 0) this.emenyStopTime--;

    /* 子弹（原作 drawBullet 1:1） */
    for (let i = 0; i < this.bulletArray.length; i++) {
      const b = this.bulletArray[i];
      if (b.isDestroyed) {
        b.owner.isShooting = false;
        this.bulletArray.splice(i, 1);
        i--;
      } else {
        b.draw();
      }
    }

    /* 爆炸（原作 drawCrack 1:1：玩家爆炸结束后重生） */
    for (let i = 0; i < this.crackArray.length; i++) {
      const c = this.crackArray[i];
      if (c.isOver) {
        this.crackArray.splice(i, 1);
        i--;
        if (c.owner === this.player1) this.player1.renascenc(1);
        else if (c.owner === this.player2) this.player2.renascenc(2);
      } else {
        c.draw();
      }
    }

    /* 玩家输入（原作 keyEvent 1:1） */
    this.keyEvent();

    /* 道具（原作 drawProp 1:1：冷却 1000 帧 + 40% 概率） */
    if (this.propTime <= 0) {
      const rand = Math.random();
      if (rand < GP.propChance && this.prop == null) {
        this.prop = new Prop(fx, this.G);
        this.prop.init();
      }
      if (this.prop != null) {
        this.prop.draw();
        if (this.prop.isDestroyed) {
          this.prop = null;
          this.propTime = 1000;
        }
      }
    } else {
      this.propTime--;
    }

    /* 哨塔保护倒计时（原作 homeProtectedTime 1:1） */
    if (this.homeProtectedTime > 0) {
      this.homeProtectedTime--;
    } else if (this.homeProtectedTime === 0) {
      this.homeProtectedTime = -1;
      /* 保护结束：钢板退回砖墙（原作 homeNoProtected） */
      this.map.updateMap([[23, 11], [23, 12], [23, 13], [23, 14], [24, 11], [24, 14], [25, 11], [25, 14]], 1);
    }

    /* HUD / 飘字 */
    this.drawHud(fx);
    this.drawFxTexts(fx);

    /* 移动履带声（表现层，软节奏） */
    if (this.moving && ++this._moveSndTimer >= 14) {
      this._moveSndTimer = 0;
      this.audio.play('move', { vol: 0.3 });
    }
    this.moving = false;
  }

  /* ------------------------------------------------------------------ */
  /* 玩家输入映射（原作 keyEvent 1:1：W>S>A>D / 上>下>左>右 优先级）       */
  /* ------------------------------------------------------------------ */
  keyEvent() {
    const K = KEY;
    const has = (k) => this.keys.includes(k) || this.virtual.has(k);
    const p1 = this.player1, p2 = this.player2;

    if (has(K.W)) { p1.dir = 0; p1.hit = false; p1.move(); this.moving = true; }
    else if (has(K.S)) { p1.dir = 1; p1.hit = false; p1.move(); this.moving = true; }
    else if (has(K.A)) { p1.dir = 2; p1.hit = false; p1.move(); this.moving = true; }
    else if (has(K.D)) { p1.dir = 3; p1.hit = false; p1.move(); this.moving = true; }

    if (p2.lives > 0) {
      if (has(K.UP)) { p2.dir = 0; p2.hit = false; p2.move(); }
      else if (has(K.DOWN)) { p2.dir = 1; p2.hit = false; p2.move(); }
      else if (has(K.LEFT)) { p2.dir = 2; p2.hit = false; p2.move(); }
      else if (has(K.RIGHT)) { p2.dir = 3; p2.hit = false; p2.move(); }
    }
  }

  /* ------------------------------------------------------------------ */
  /* HUD（右侧战情栏：兵力/生命/关卡，与原作布局对应）                    */
  /* ------------------------------------------------------------------ */
  drawHud(g) {
    const sp = this.sprites;
    /* —— 敌军剩余兵力（两列图标，自上而下，原作布局） —— */
    const remain = GP.maxEnemy - this.appearEnemy;
    for (let i = 0; i < remain; i++) {
      const col = i % 2, row = parseInt(i / 2);
      g.drawImage(sp.iconEnemy, 461 + col * 16, 48 + row * 16, 14, 14);
    }
    /* —— 玩家生命 —— */
    const life = (x, y, n) => {
      g.drawImage(sp.iconLife, x, y, 14, 14);
      this.drawNum(g, Math.max(0, n), x + 16, y + 1, 12);
    };
    life(452, 262, this.player1.lives);
    if (this.playNum === 2) life(452, 310, this.player2.lives);
    /* —— 关卡旗帜 + 编号 —— */
    g.drawImage(sp.flag, 460, 344, 30, 32);
    this.drawNum(g, this.level, 470, 384, 14, '#ffcf3f');
    /* 冻结倒计时时给兵力栏挂霜 */
    if (this.emenyStopTime > 0) {
      g.save();
      g.globalAlpha = 0.5;
      g.fillStyle = '#bfe4ff';
      g.font = '700 9px Arial';
      g.textAlign = 'center';
      g.fillText('FROZEN', 478, 40);
      g.restore();
    }
  }

  /** HUD 数字（立体小数字，原作 Num 位图替代） */
  drawNum(g, num, x, y, size, color = '#fff3d6') {
    g.save();
    g.font = `900 ${size + 2}px "Arial Black", Arial, sans-serif`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(10,16,6,0.9)';
    g.lineJoin = 'round';
    const s = String(num);
    g.strokeText(s, x, y);
    g.fillStyle = color;
    g.fillText(s, x, y);
    g.restore();
  }

  /* ------------------------------------------------------------------ */
  /* 菜单帧：标题画 + 上滑入场（原作 menu.draw 的滚动节奏）               */
  /* ------------------------------------------------------------------ */
  tickMenu() {
    const g = this.ctxs.ent;
    g.clearRect(0, 0, 512, 448);
    this.menuTimes++;
    if (this.menuY > 0) this.menuY -= 5;      // 原作 y-=5 上滑
    if (this.menuY < 0) this.menuY = 0;

    const t2 = this.menuTimes / 50;
    g.save();
    g.translate(0, this.menuY);
    drawTitleArt(g, 512, 448, t2, this.sprites.tank);
    /* 主标题（带微光动画） */
    drawLogoLarge(g, 256, 120, 1, t2);
    /* 底部操作提示 */
    g.font = '700 13px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillStyle = 'rgba(255,243,214,0.85)';
    g.fillText(this.lang === 'zh'
      ? 'WASD 移动 · 空格开火 · 回车开始 · 方向键选择人数'
      : 'WASD MOVE · SPACE FIRE · ENTER START · ARROWS SELECT PLAYERS', 256, 432);
    g.restore();
  }

  /* ------------------------------------------------------------------ */
  /* 表现层：屏幕震动 / 飘字                                              */
  /* ------------------------------------------------------------------ */
  shake(px) { this._shake = Math.max(this._shake || 0, px); }

  /** 震动偏移（main.js 每帧应用到容器 transform） */
  shakeOffset() {
    if (!this._shake || this._shake < 0.4) return { x: 0, y: 0 };
    return {
      x: (Math.random() - 0.5) * this._shake,
      y: (Math.random() - 0.5) * this._shake,
    };
  }

  /** 飘字/图标特效（加命 / 冻结提示，表现层） */
  fxText(x, y, kind) {
    this.fxTexts.push({ x: x + 16, y, kind, ttl: 50 });
  }

  drawFxTexts(g) {
    for (let i = this.fxTexts.length - 1; i >= 0; i--) {
      const f = this.fxTexts[i];
      f.ttl--;
      f.y -= 0.7;
      if (f.ttl <= 0) { this.fxTexts.splice(i, 1); continue; }
      g.save();
      g.globalAlpha = Math.min(1, f.ttl / 25);
      g.textAlign = 'center';
      if (f.kind === 'life') {
        g.font = '900 13px "Arial Black", Arial';
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(20,10,0,0.9)';
        g.strokeText('+1', f.x, f.y);
        g.fillStyle = '#ffd75e';
        g.fillText('+1', f.x, f.y);
      } else if (f.kind === 'frost') {
        g.fillStyle = '#bfe4ff';
        g.beginPath();
        g.arc(f.x, f.y, 2.2, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
  }
}

/* 内部圆角路径 */
function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
