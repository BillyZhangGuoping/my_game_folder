/* =========================================================
   小鸟绘画 · 数据（12 色 / 6 只小鸟线稿 / 领养养成）
   ========================================================= */
const DRAW_COLORS = [
  { id:'red',       name:'红色',   hex:'#FF0000' },
  { id:'orange',    name:'橙色',   hex:'#FFA500' },
  { id:'yellow',    name:'黄色',   hex:'#FFFF00' },
  { id:'green',     name:'绿色',   hex:'#00AA00' },
  { id:'cyan',      name:'青色',   hex:'#00CED1' },
  { id:'blue',      name:'蓝色',   hex:'#0000FF' },
  { id:'purple',    name:'紫色',   hex:'#800080' },
  { id:'pink',      name:'粉色',   hex:'#FF69B4' },
  { id:'lightpink', name:'浅粉',   hex:'#FFB6C1' },
  { id:'apricot',   name:'杏黄色', hex:'#FFB347' },
  { id:'lightgreen',name:'浅绿色', hex:'#90EE90' },
  { id:'brown',     name:'棕色',   hex:'#8B4513' }
];

const BIRDS = [
  { id:'owl',      name:'猫头鹰', emoji:'🦉', desc:'圆眼睛大耳朵，夜里的守夜人' },
  { id:'parrot',   name:'鹦鹉',   emoji:'🦜', desc:'彩色羽毛大嘴巴，最爱学说话' },
  { id:'sparrow',  name:'小麻雀', emoji:'🐦', desc:'圆滚滚的小可爱，蹦蹦跳跳' },
  { id:'penguin',  name:'小企鹅', emoji:'🐧', desc:'摇摇摆摆的南极绅士' },
  { id:'flamingo', name:'火烈鸟', emoji:'🦩', desc:'粉粉的长腿舞者' },
  { id:'rooster',  name:'大公鸡', emoji:'🐓', desc:'清晨喔喔叫的报晓者' }
];

// 宠物园小鸟品种（可用星星解锁）
const PET_STYLES = {
  owl:      { body:'#8a6ad0', wing:'#5a3a9a', belly:'#f0e6ff' },
  parrot:   { body:'#7ce86a', wing:'#3c9a3a', belly:'#eaffd6' },
  sparrow:  { body:'#ffd94a', wing:'#e0a800', belly:'#fff7d6' },
  penguin:  { body:'#3a3f66', wing:'#232a4d', belly:'#ffffff' },
  flamingo: { body:'#ff8ac8', wing:'#e05a8a', belly:'#ffe3f2' },
  rooster:  { body:'#ff6b4a', wing:'#c13a2a', belly:'#ffe3d6' }
};
const PET_PRICE = 8;

// 服装店：每件 8 颗星星
const OUTFITS = [
  { id:'wreath',   name:'花朵花环',     icon:'🌸', price:8 },
  { id:'crown',    name:'花朵皇冠',     icon:'👑', price:8 },
  { id:'necklace', name:'花朵项链',     icon:'📿', price:8 },
  { id:'bow',      name:'凤凰小鹦鹉同款蝴蝶结', icon:'🎀', price:8 }
];

// 道具商店：每件 5 颗星星
const SHOP_ITEMS = [
  { id:'rainbow', name:'彩虹',   icon:'🌈', price:5, desc:'给小鸟照亮光线' },
  { id:'stone',   name:'石头',   icon:'🪨', price:5, desc:'给小鸟防御保护' },
  { id:'feed',    name:'鸟粮',   icon:'🌾', price:5, desc:'投喂小鸟的食物' },
  { id:'hat',     name:'小帽子', icon:'🎩', price:5, desc:'可爱装饰道具' }
];

// 治病牌：4 种病症与对应治疗
const ILLNESSES = [
  { id:'cold',     name:'感冒',   emoji:'🤧', cure:'泡一杯感冒颗粒给小鸟喝', cureIcon:'💊' },
  { id:'fever',    name:'发烧',   emoji:'🌡️', cure:'贴冰冰凉贴',          cureIcon:'🧊' },
  { id:'fracture', name:'骨折',   emoji:'🦴', cure:'用胶带缠绕小鸟的腿',    cureIcon:'🩹' },
  { id:'mosquito', name:'蚊子咬', emoji:'🦟', cure:'喷花露水',            cureIcon:'🧴' }
];

const ADOPT_UNLOCK_STARS = 10; // 累计满 10 颗解锁领养
const ADOPT_COST = 10;         // 领养消耗 10 颗
const DAILY_FEED_LIMIT = 10;   // 每日投喂 10 次
const DAILY_PLAY_LIMIT = 10;   // 每日陪玩 10 次
const PEBBLE_TAPS = 5;         // 碎石子点 5 下变成万能动物
const COLOR_TIME_LIMIT = 30;   // 填色限时（秒）
const HEART_INTERVAL_MS = 30000; // 宠物园每待 30 秒 +1 爱心
const HUNT_TIME = 30;          // 捕猎小鸟时长（秒）
const SICK_DAILY_CHANCE = 0.35; // 每天小鸟生病概率
const SICK_ACTION_CHANCE = 0.12; // 每次投喂/陪玩生病概率
const SAVE_KEY = 'birddraw_save_v1';
