/* ============ 枪 VS 鸟 - 配置 & 皮肤 ============ */

// 游戏尺寸（逻辑像素）
const GAME_W = 960;
const GAME_H = 640;

// 六款小鸟皮肤：价格 10 / 15 / 20 / 25 / 30 / 35 星，越往后越贵
const SKINS = [
  {
    id: 'classic', name: '经典小鸟', price: 0,
    desc: '最初的鸟，蓝色小可爱',
    body: '#4aa8ff', belly: '#fdf6e3', wing: '#2f7fd0', accent: '#ffb347',
    special: null, crest: false
  },
  {
    id: 'canary', name: '金丝雀', price: 10,
    desc: '金黄闪亮，歌声动听',
    body: '#ffd94a', belly: '#fff7d6', wing: '#e0a800', accent: '#ff8c42',
    special: null, crest: false
  },
  {
    id: 'bluey', name: '蓝精灵', price: 15,
    desc: '头顶呆毛小蓝冠',
    body: '#59c2ff', belly: '#e6f7ff', wing: '#1f8fe0', accent: '#7bd3ff',
    special: null, crest: true
  },
  {
    id: 'cactus', name: '绿皮皮', price: 20,
    desc: '浑身绿油油，扎人',
    body: '#6fce5a', belly: '#eaffd6', wing: '#3f9e2f', accent: '#a5e88a',
    special: null, crest: true
  },
  {
    id: 'rainbow', name: '彩虹鸟', price: 25,
    desc: '颜色流动的魔法小鸟',
    body: '#ff7ac8', belly: '#ffffff', wing: '#b088ff', accent: '#7ce8ff',
    special: 'rainbow', crest: false
  },
  {
    id: 'phoenix', name: '火焰鸟', price: 30,
    desc: '尾巴拖着火焰',
    body: '#ff6b35', belly: '#ffe3c2', wing: '#e23b1f', accent: '#ffc24b',
    special: 'flame', crest: false
  },
  {
    id: 'dark', name: '暗夜凤凰', price: 35,
    desc: '来自黑夜的神秘凤凰',
    body: '#7b4bd8', belly: '#e8ddff', wing: '#4a2599', accent: '#b78cff',
    special: 'glow', crest: true
  }
];

// 难度参数
const DIFF = {
  bulletBaseSpeed: 300,   // 基础子弹速度
  bulletSpeedPerLevel: 22,// 每级提升的子弹速度
  bulletSpeedMax: 580,    // 子弹速度上限
  fireIntervalBase: 0.85, // 基础射击间隔（秒）
  fireIntervalStep: 0.065,// 每级减少的射击间隔
  fireIntervalMin: 0.34,  // 射击间隔下限
  levelDuration: 10,      // 每级持续秒数
  // 单人模式 AI 瞄准误差（弧度），随等级变准
  aiErrorBase: 0.24,
  aiErrorStep: 0.018,
  aiErrorMin: 0.04
};

// 星星规则
const STAR = {
  secondsPerStar: 10,   // 每存活 10 秒 +1 星
  dodgesPerStar: 20     // 每躲过 20 颗子弹 +1 星
};

// 小鸟
const BIRD_CFG = {
  radius: 18,
  hitRadius: 13,      // 判定略小，玩起来更公平
  maxSpeed: 305,
  accel: 1600,
  friction: 0.86,
  startHP: 3,
  invincibleTime: 1.2 // 受伤后无敌时间
};

// 枪
const GUN_CFG = {
  x: GAME_W / 2,
  y: GAME_H - 56,
  barrel: 46,
  turnSpeed: 7      // 双人模式下键盘旋转速度（弧度/秒）
};