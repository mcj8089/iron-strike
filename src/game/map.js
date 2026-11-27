/**
 * ============================================================================
 * map.js —— 战场地图（原作 map.js 移植 + 全新美术渲染）
 * ----------------------------------------------------------------------------
 * 数据层与原作 1:1（26x26 tile、16px、老家 2x2）；渲染层全部替换为
 * 程序化烘焙的卡通军模素材：砖墙/钢板/草丛/河流（双帧动画）/冰面/哨塔。
 * ============================================================================
 */
import { GAME_CONFIG } from '../../config/game.config.js';
import { LEVELS } from '../../config/levels.js';
import { WALL, GRID, GRASS, WATER, ICE, HOME } from './constants.js';

const F = GAME_CONFIG.canvas.field;

export class GameMap {
  /**
   * @param {object} layers { map, grass } 两个 2D 上下文
   * @param {HTMLCanvasElement} backdropFull 预烘焙底图（用于摧毁砖块后的干净擦除）
   * @param {object} sprites 精灵图集
   */
  constructor(layers, backdropFull, sprites) {
    this.mapCtx = layers.map;
    this.grassCtx = layers.grass;
    this.backdrop = backdropFull;
    this.sprites = sprites;

    this.level = 1;
    this.mapLevel = null;
    this.offsetX = F.offsetX;             // 战场区 X 偏移（原作 32）
    this.offsetY = F.offsetY;             // 战场区 Y 偏移（原作 16）
    this.wTileCount = F.cols;             // 26
    this.HTileCount = F.rows;             // 26
    this.tileSize = F.tile;               // 16
    this.homeSize = 32;                   // 哨塔 2x2
    this.mapWidth = F.cols * F.tile;      // 416
    this.mapHeight = F.rows * F.tile;     // 416
    this.waterFrame = 0;                  // 河流动画帧
    this._waterTimer = 0;
  }

  /** 载入关卡地图（深拷贝，保证重复进入同一关时地形完整） */
  setMapLevel(level) {
    this.level = level;
    const src = LEVELS[level - 1];
    this.mapLevel = src.map((row) => row.slice());
  }

  /** 河流动画推进（由引擎每逻辑帧调用，8 帧一换） */
  tickWater() {
    if (++this._waterTimer >= 16) {
      this._waterTimer = 0;
      this.waterFrame ^= 1;
      this.repaintWater();
    }
  }

  /** 重绘全部河流 tile（动画帧切换） */
  repaintWater() {
    const sp = this.sprites.tiles.water[this.waterFrame];
    for (let i = 0; i < this.HTileCount; i++) {
      for (let j = 0; j < this.wTileCount; j++) {
        if (this.mapLevel[i][j] === WATER) {
          this.mapCtx.drawImage(sp, j * this.tileSize + this.offsetX, i * this.tileSize + this.offsetY,
            this.tileSize, this.tileSize);
        }
      }
    }
  }

  /** 绘制整张地图（关卡开始时调用一次） */
  draw() {
    const mc = this.mapCtx;
    const gc = this.grassCtx;
    /* 清空并铺底图（含面板+夯土地面） */
    mc.clearRect(0, 0, 512, 448);
    mc.drawImage(this.backdrop, 0, 0, 512, 448);
    gc.clearRect(0, 0, 512, 448);

    for (let i = 0; i < this.HTileCount; i++) {
      for (let j = 0; j < this.wTileCount; j++) {
        const v = this.mapLevel[i][j];
        const x = j * this.tileSize + this.offsetX;
        const y = i * this.tileSize + this.offsetY;
        if (v === WALL || v === GRID || v === WATER || v === ICE) {
          const name = ['', 'brick', 'steel', '', 'water', 'ice'][v];
          const spr = v === WATER
            ? this.sprites.tiles.water[this.waterFrame]
            : this.sprites.tiles[name];
          mc.drawImage(spr, x, y, this.tileSize, this.tileSize);
        } else if (v === GRASS) {
          gc.drawImage(this.sprites.tiles.grass, x, y, this.tileSize, this.tileSize);
        } else if (v === HOME) {
          /* 哨塔精灵占 2x2（与原作 32px 绘制一致） */
          mc.drawImage(this.sprites.tower.ok, x, y, this.homeSize, this.homeSize);
        }
      }
    }
  }

  /**
   * 更新地图块（原作 updateMap）：target=0 表示摧毁（用底图干净擦除）
   * @param {number[][]} indexArr [row, col] 数组
   * @param {number} target 目标类型
   */
  updateMap(indexArr, target) {
    if (!indexArr || indexArr.length === 0) return;
    for (const [r, c] of indexArr) {
      this.mapLevel[r][c] = target;
      const x = c * this.tileSize + this.offsetX;
      const y = r * this.tileSize + this.offsetY;
      if (target > 0 && target !== GRASS) {
        this.mapCtx.drawImage(this.sprites.tiles[[
          , 'brick', 'steel', , 'water', 'ice',
        ][target]], x, y, this.tileSize, this.tileSize);
      } else if (target === GRASS) {
        this.grassCtx.drawImage(this.sprites.tiles.grass, x, y, this.tileSize, this.tileSize);
      } else {
        /* 用预烘焙底图对应区域回贴（夯土地面，无残影） */
        this.mapCtx.drawImage(this.backdrop,
          x * 2, y * 2, this.tileSize * 2, this.tileSize * 2,
          x, y, this.tileSize, this.tileSize);
      }
    }
  }

  /** 哨塔被摧毁（原作 homeHit） */
  homeHit() {
    this.mapCtx.drawImage(this.sprites.tower.dead,
      12 * this.tileSize + this.offsetX, 24 * this.tileSize + this.offsetY,
      this.homeSize, this.homeSize);
  }
}
