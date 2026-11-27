/**
 * ============================================================================
 * constants.js —— 游戏常量（与原作 const.js 1:1 对应，数值禁止改动）
 * ============================================================================
 */

/** 游戏状态机（原作 GAME_STATE_*） */
export const GAME_STATE_MENU = 0;
export const GAME_STATE_INIT = 1;   // 幕布过渡
export const GAME_STATE_START = 2;  // 战斗中
export const GAME_STATE_OVER = 3;   // 战败动画
export const GAME_STATE_WIN = 4;    // 过关（自动进入下一关）

/** 地图块类型（原作地图编码） */
export const EMPTY = 0;
export const WALL = 1;        // 砖墙（可被子弹摧毁）
export const GRID = 2;        // 钢板（子弹无效）
export const GRASS = 3;       // 草丛（遮挡视线，坦克/子弹可穿过）
export const WATER = 4;       // 河流（坦克不可过，子弹可飞过）
export const ICE = 5;         // 冰面（本复刻原作中仅装饰，可通过）
export const ANOTHREHOME = 8; // 哨塔底座（隐形判定块）
export const HOME = 9;        // 指挥哨塔

/** 方向（原作编码：0上 1下 2左 3右） */
export const UP = 0;
export const DOWN = 1;
export const LEFT = 2;
export const RIGHT = 3;

/** 子弹类型 */
export const BULLET_TYPE_PLAYER = 1;
export const BULLET_TYPE_ENEMY = 2;

/** 爆炸类型 */
export const CRACK_TYPE_TANK = 'tank';
export const CRACK_TYPE_BULLET = 'bullet';

/** 键盘键值（原作 keyboard.js） */
export const KEY = {
  UP: 38, DOWN: 40, LEFT: 37, RIGHT: 39,
  SPACE: 32, ENTER: 13,
  W: 87, A: 65, S: 83, D: 68,
  N: 78, P: 80,
};
