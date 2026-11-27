/**
 * ============================================================================
 * IRON STRIKE —— 多语言文案
 * ----------------------------------------------------------------------------
 * 支持 en / zh 双语，默认语言由 DEFAULT_LANG 控制（配置驱动，页面不提供切换
 * 按钮）。同一页面只渲染单一语言，禁止中英混排。
 * 用法：t('key', { name: 'xx' }) 做 {name} 占位符插值。
 * ============================================================================
 */

/** 默认语言（英文），由配置统一控制 */
export const DEFAULT_LANG = 'en';

/** 文案表 */
const STRINGS = {
  en: {
    /* 开屏 */
    splashSite: 'pipygames.com',
    splashHealth: 'This game is intended for entertainment only. Beware of excessive gaming, it may harm your health. Balance work and rest, and enjoy a healthy lifestyle.',
    splashTapToStart: 'TAP OR PRESS ANY KEY',
    splashLoading: 'LOADING',
    /* 主菜单 */
    menuStart: 'START BATTLE',
    menuPlayers: '{num} PLAYER',
    menuHint: 'WASD MOVE · SPACE FIRE · ENTER CONFIRM',
    menuBest: 'BEST STAGE',
    /* 玩法引导 */
    guideTitle: 'FIELD MANUAL',
    guide1: 'Move your tank with WASD (or arrow keys on touch pads)',
    guide2: 'Fire with SPACE — smash enemy armor',
    guide3: 'Defend the COMMAND TOWER at the bottom',
    guide4: 'Grab supply badges for battlefield power-ups',
    guideGo: 'ENGAGE!',
    guideGotIt: 'GOT IT',
    /* HUD */
    hudStage: 'STAGE {n}',
    hudEnemies: 'ENEMY FORCES',
    hudLives: 'LIVES',
    /* 结算 */
    stageClear: 'STAGE {n} CLEARED',
    gameTitle: 'IRON STRIKE',
    gameOver: 'GAME OVER',
    reportTitle: 'BATTLE REPORT',
    reportKills: 'ARMOR DESTROYED',
    reportReach: 'REACHED STAGE',
    overRetry: 'RETRY',
    overMenu: 'MAIN MENU',
    overShare: 'SHARE VICTORY',
    /* 分享 */
    shareTitle: 'SHARE THE BATTLE',
    shareNickname: 'Your callsign (optional)',
    shareText: '@{name} invites you to play Iron Strike — defend the tower, crush the armor!',
    shareTextNoName: 'Come play Iron Strike — defend the tower, crush the armor!',
    shareCopied: 'Link copied! Card downloaded.',
    shareCardHint: 'Share card saved — paste the link in your post',
    shareClose: 'CLOSE',
    /* 其他 */
    paused: 'PAUSED',
    tapToContinue: 'TAP TO CONTINUE',
  },

  zh: {
    splashSite: 'pipygames.com',
    splashHealth: '本游戏仅供娱乐，抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。',
    splashTapToStart: '点击屏幕或按任意键开始',
    splashLoading: '加载中',
    menuStart: '开始战斗',
    menuPlayers: '{num} 人对战',
    menuHint: 'WASD 移动 · 空格开火 · 回车确认',
    menuBest: '最佳关卡',
    guideTitle: '作战手册',
    guide1: '使用 WASD（或触屏方向键）驾驶坦克',
    guide2: '按空格开炮，击碎敌方装甲',
    guide3: '守住底部的指挥哨塔',
    guide4: '拾取补给徽章可获得战场增益',
    guideGo: '出击！',
    guideGotIt: '知道了',
    hudStage: '第 {n} 关',
    hudEnemies: '敌军兵力',
    hudLives: '剩余装甲',
    stageClear: '第 {n} 关 战斗胜利',
    gameTitle: '铁甲突击',
    gameOver: '任务失败',
    reportTitle: '战 报',
    reportKills: '击毁敌军',
    reportReach: '抵达关卡',
    overRetry: '重新出击',
    overMenu: '返回基地',
    overShare: '分享战报',
    shareTitle: '分享战报',
    shareNickname: '你的呼号（可选）',
    shareText: '@{name} 邀请你来玩铁甲突击——守住哨塔，碾碎铁甲！',
    shareTextNoName: '快来玩铁甲突击——守住哨塔，碾碎铁甲！',
    shareCopied: '链接已复制，卡片已保存！',
    shareCardHint: '分享卡片已保存，发帖时粘贴链接即可',
    shareClose: '关 闭',
    paused: '暂停',
    tapToContinue: '点击继续',
  },
};

let _lang = DEFAULT_LANG;

/** 设置语言（内部启动时调用） */
export function setLang(lang) { if (STRINGS[lang]) _lang = lang; }

/** 当前语言 */
export function getLang() { return _lang; }

/** 取文案：t('key', { name: 'x' }) —— {name} 占位符插值 */
export function t(key, params) {
  let s = (STRINGS[_lang] && STRINGS[_lang][key]) ?? (STRINGS.en[key] ?? key);
  if (params) {
    for (const k of Object.keys(params)) {
      s = s.replace(new RegExp(`\\{${k}\\}`, 'g'), String(params[k]));
    }
  }
  return s;
}
