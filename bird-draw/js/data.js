/* =========================================================
   小鸟绘画 · 数据（12 色 / 3 只小鸟线稿 / 宠物园物品）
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
  { id:'owl',     name:'猫头鹰', emoji:'🦉', desc:'圆眼睛大耳朵，夜里的守夜人' },
  { id:'parrot',  name:'鹦鹉',   emoji:'🦜', desc:'彩色羽毛大嘴巴，最爱学说话' },
  { id:'sparrow', name:'小麻雀', emoji:'🐦', desc:'圆滚滚的小可爱，蹦蹦跳跳' }
];

// 宠物园可解锁物品
const ADOPT_ITEMS = [
  { id:'clothes',   name:'小花衣', icon:'👕', price:3, desc:'给小鸟穿上花衣服' },
  { id:'hat',       name:'小帽子', icon:'🎩', price:4, desc:'解锁帽子套装' },
  { id:'rainbow',   name:'彩虹',   icon:'🌈', price:5, desc:'宠物园出现彩虹' },
  { id:'colorlock', name:'彩锁',   icon:'🔒', price:5, desc:'漂亮的装饰彩锁' },
  { id:'feed',      name:'小鸟鸟粮', icon:'🌾', price:2, desc:'投喂专用口粮' }
];

const ADOPT_UNLOCK_STARS = 10; // 累计满 10 颗解锁领养
const ADOPT_COST = 10;         // 领养消耗 10 颗
const DAILY_FEED_LIMIT = 5;
const DAILY_PLAY_LIMIT = 5;
const PEBBLE_TAPS = 5;         // 碎石子点 5 下变成万能动物
const SAVE_KEY = 'birddraw_save_v1';
