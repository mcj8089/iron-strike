/**
 * ============================================================================
 * IRON STRIKE（铁甲突击）—— 全局游戏配置
 * ----------------------------------------------------------------------------
 * 集中管理：画布尺寸、核心玩法节奏（严格对齐原作 Battle City 复刻版的判定
 * 与手感参数，白名单数值禁止改动）、音频清单、玩具兵主题色板、调试开关。
 * 修改数值只需改这里，无需触碰游戏逻辑。
 * ============================================================================
 */
export const GAME_CONFIG = {

  /** 游戏标识与站点（分享/OG/域名锁共用） */
  meta: {
    id: 'iron-strike',
    title: 'Iron Strike',
    titleZh: '铁甲突击',
    site: 'pipygames.com',
    siteUrl: 'https://pipygames.com',
    version: '1.0.0',
  },

  /** 画布：512x448 逻辑分辨率（与原作一致），渲染层按 DPR 放大保证清晰 */
  canvas: {
    designWidth: 512,
    designHeight: 448,
    /** 战场主区域：26x26 个 16px 地图块，位于 (32,16) —— 与原作完全一致 */
    field: { offsetX: 32, offsetY: 16, tile: 16, cols: 26, rows: 26 },
    maxPixelRatio: 2,        // DPR 上限（移动端降配防过载）
    fps: 50,                 // 逻辑帧率 50Hz（原作 setInterval 20ms，1:1 对齐）
  },

  /**
   * 玩法核心数值 —— 白名单：与原作 1:1 对齐，禁止改动。
   * 原作参数（js/const.js、js/main.js、js/tank.js、js/bullet.js、js/prop.js）：
   *   每关敌军 20 辆；同屏最多 5 辆；每 100 逻辑帧出一辆；
   *   出动点 X（相对战场）[192,0,384]，Y 固定战场顶端，初始朝下；
   *   玩家速度 2 / 敌1 1.5 / 敌2 1.0 / 敌3 0.5；坦克 32px；子弹 6px 速度 3；
   *   玩家 3 条命，出生保护 500 帧（闪烁）；敌 AI 每 100 帧或撞墙随机转向；
   *   敌军射击概率 0.6 / 每 50 帧；出场动画 34/35 帧后立即开一炮；
   *   道具：propTime 1000 帧冷却后 40% 概率投放，存在 600 帧；
   *   道具效果时长 500 帧（冻结 / 老家加固 / 护盾），加命道具 +1；
   *   关卡循环 1→21→1；GAME OVER 字样从底部升到中央后回菜单。
   */
  gameplay: {
    maxEnemy: 20,            // 每关敌军总数（原作 maxEnemy）
    maxAppearEnemy: 5,       // 同屏敌军上限（原作 maxAppearEnemy）
    spawnGapFrames: 100,     // 出兵间隔（逻辑帧，原作 mainframe%100）
    enemySpawnX: [192, 0, 384],  // 三个出动点（相对战场，原作 ENEMY_LOCATION）
    enemySpawnAnim: [34, 35, 35],// 敌1/敌2/敌3 出场动画帧数（原作 34/35/35）
    playerSpeed: 2,
    enemySpeed: [1.5, 1.0, 0.5],
    bulletSpeed: 3,
    bulletSize: 6,
    tankSize: 32,
    playerLives: 3,          // 初始生命
    protectedFrames: 500,    // 出生保护时长
    shootRate: 0.6,          // 敌军射击概率（每 50 帧判定）
    enemyShootGap: 50,       // 敌军射击判定间隔
    aiTurnFrames: 100,       // 敌军随机转向间隔
    propCooldown: 1000,      // 道具冷却（逻辑帧）
    propDuration: 600,       // 道具在场时长
    propChance: 0.4,         // 冷却结束后投放概率
    effectFrames: 500,       // 冻结/加固/护盾时长
    levelWrap: 21,           // 关卡总数（22→1 循环）
  },

  /** 玩具兵主题色板（欧美卡通军模风：明快饱和 + 金属质感） */
  theme: {
    /* 站台外壳（战场外围操作台） */
    panelDeep:  '#20301e',
    panelMid:   '#31462a',
    panelEdge:  '#4a6b3a',
    panelBolt:  '#8fae6f',
    panelRivet: '#16220f',
    /* 战场地面（暗色作土壤，带碎石纹理，非纯黑） */
    fieldBg:    '#1a2416',
    fieldNoise: ['#24331d', '#151f11', '#2b3c22'],
    /* 阵营 */
    playerBody:  ['#5fb7e8', '#2f7fb8', '#1d5a8a'],   // 玩家：钴蓝钢
    enemy1Body:  ['#ef6a4e', '#c7432e', '#8f2a1c'],   // 敌1 快车：绯红
    enemy2Body:  ['#f5a83c', '#cf7f1e', '#96560e'],   // 敌2 中型：琥珀
    enemy3Body:  ['#9b7fd4', '#6f4fb0', '#4d3182'],   // 敌3 重甲：紫晶
    enemy3Body2: ['#c8a8ee', '#9b7fd4', '#6f4fb0'],   // 敌3 掉甲后
    track:       ['#3a3f3a', '#23271f', '#171a14'],   // 履带
    /* 地形 */
    brick:    ['#c46b4a', '#a04f33', '#7c3a22'],
    brickGap: '#4f2617',
    steel:    ['#aebfb5', '#7e938a', '#55665e'],
    steelRivet: '#3d4a44',
    grass:    ['#5aa332', '#3f8422', '#2c6316'],
    water:    ['#3f8fd4', '#2f6fb0', '#22528a'],
    waterFoam:'#bfe4ff',
    ice:      ['#bfe4f5', '#8ec4e0', '#6a9fc0'],
    /* 老家：金鹰塔 → 全新设计为「指挥哨塔」 */
    tower:    ['#e8c35a', '#c79a35', '#9a7020'],
    towerStone:['#9aa5a0', '#75807b', '#586058'],
    /* UI */
    uiGold:   '#ffcf3f',
    uiCream:  '#fff3d6',
    uiPanel:  'rgba(20,30,16,0.92)',
  },

  /** 音频清单：文件名 => {vol 音量, loop 是否循环, music 是否 BGM}（全部原创合成） */
  audio: {
    ui_click:   { vol: 0.7 },    // UI 点击
    ui_move:    { vol: 0.5 },    // 菜单光标移动
    ui_back:    { vol: 0.6 },    // 返回
    attack:     { vol: 0.85 },   // 玩家开炮
    enemy_fire: { vol: 0.6 },    // 敌军开炮
    bullet_hit: { vol: 0.75 },   // 子弹撞墙/抵消
    tank_boom:  { vol: 0.95 },   // 敌军爆炸
    player_boom:{ vol: 1.0 },    // 玩家被毁
    base_boom:  { vol: 1.0 },    // 老家被毁
    prop_pick:  { vol: 0.9 },    // 吃到道具
    freeze:     { vol: 0.85 },   // 敌军冻结
    shield_up:  { vol: 0.8 },    // 护盾展开
    life_up:    { vol: 0.9 },    // 加命
    spawn:      { vol: 0.55 },   // 敌军空降
    stage_in:   { vol: 0.8 },    // 关卡幕布开启
    stage_clear:{ vol: 0.95 },   // 过关号角
    game_over:  { vol: 0.95 },   // 战败低音
    move:       { vol: 0.4 },    // 移动履带声
    bgm_menu:   { music: true, vol: 0.4, loop: true },
    bgm_play:   { music: true, vol: 0.42, loop: true },
  },

  /** 调试开关 */
  debug: {
    skipSplash: false,       // 跳过开屏（自动化测试用）
    showFps: false,
  },
};
