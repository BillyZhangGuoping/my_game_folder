/* =========================================================
   小鸟绘画 · 数据（12 色 / 6 只小鸟线稿）
   领养小鸟已独立为单独游戏（adopt-bird/）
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

const COLOR_TIME_LIMIT = 30;   // 填色限时（秒）
const SAVE_KEY = 'birddraw_save_v1';
