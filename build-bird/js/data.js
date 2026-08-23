/* =========================================================
   小鸟的建造想象力 · 场景与建筑数据
   3 类场景（居住/绿地/学校），每类 3 个场景 + 5~6 个建筑
   ========================================================= */

const SCENE_CATEGORIES = [
  {
    id: 'home', name: '居住场景',
    sceneBg: { sky1: '#7ec8ff', sky2: '#d6efff', ground: '#8fcf6a', ground2: '#6faf4a' },
    scenes: [
      { id: 'tower',    name: '高楼小区' },
      { id: 'elevator', name: '电梯房' },
      { id: 'villa',    name: '别墅' }
    ],
    buildings: [
      { id: 'tall',      name: '高楼',      shape: 'tall',   c: '#5a8fd0', c2: '#7fb0e8' },
      { id: 'villa2',    name: '小别墅',    shape: 'house',  c: '#e0a45a', c2: '#b97b3a' },
      { id: 'elev',      name: '电梯房',    shape: 'tall',   c: '#6fa0e0', c2: '#9fc0f0' },
      { id: 'garden',    name: '花园洋房',  shape: 'house',  c: '#d98a5a', c2: '#b0623a' },
      { id: 'cabin',     name: '小木屋',    shape: 'cabin',  c: '#a9743f', c2: '#7d5226' },
      { id: 'treehouse', name: '树屋',      shape: 'tree',   c: '#4a9e3a', c2: '#2f7a22' }
    ]
  },
  {
    id: 'green', name: '绿地场景',
    sceneBg: { sky1: '#9fe0ff', sky2: '#e8f9ff', ground: '#7fcf5f', ground2: '#5faf3f' },
    scenes: [
      { id: 'park', name: '绿地公园' },
      { id: 'mall', name: '小鸟商场' },
      { id: 'lake', name: '人工湖' }
    ],
    buildings: [
      { id: 'park2',   name: '小公园',   shape: 'tree',    c: '#5fbf4a', c2: '#3c9929' },
      { id: 'pond',    name: '人工湖',   shape: 'pond',    c: '#4aa8e8', c2: '#2f86c4' },
      { id: 'flower',  name: '花坛',     shape: 'flower',  c: '#ff7ac8', c2: '#ffb0dd' },
      { id: 'pavilion',name: '凉亭',     shape: 'pavilion',c: '#c98a5a', c2: '#a56a3a' },
      { id: 'swing',   name: '秋千',     shape: 'swing',   c: '#7b5ae0', c2: '#b08cff' },
      { id: 'cafe',    name: '小鸟咖啡屋', shape: 'cafe',  c: '#d9824a', c2: '#b0662f' }
    ]
  },
  {
    id: 'school', name: '学校场景',
    sceneBg: { sky1: '#b0d8ff', sky2: '#f0f8ff', ground: '#9fcf6f', ground2: '#7faf4f' },
    scenes: [
      { id: 'kg',      name: '幼儿小鸟幼儿园' },
      { id: 'primary', name: '小鸟小学' },
      { id: 'middle',  name: '小鸟中学' }
    ],
    buildings: [
      { id: 'kg2',     name: '幼儿园',  shape: 'school',  c: '#ff8a5a', c2: '#ffc07d' },
      { id: 'primary2',name: '小学',    shape: 'school',  c: '#5a9fd0', c2: '#9fc8f0' },
      { id: 'school2', name: '中学',    shape: 'school',  c: '#4a8ae0', c2: '#8ab8f0' },
      { id: 'library', name: '图书馆',  shape: 'library', c: '#b06ad0', c2: '#d0a0e8' },
      { id: 'track',   name: '操场',    shape: 'track',   c: '#e07a3a', c2: '#f0a060' },
      { id: 'art',     name: '艺术馆',  shape: 'art',     c: '#e05a8a', c2: '#f08ab0' }
    ]
  }
];

// 年份名称：一年 ~ 十六年
const YEAR_NAMES = ['一年', '二年', '三年', '四年', '五年', '六年', '七年', '八年',
                    '九年', '十年', '十一年', '十二年', '十三年', '十四年', '十五年', '十六年'];

// 领养物件（用星星购买）
const ADOPT_ITEMS = [
  { id: 'food',  name: '鸟粮',  icon: '🌾', price: 2 },
  { id: 'toy',   name: '小球',  icon: '🎾', price: 2 },
  { id: 'house', name: '小窝',  icon: '🏡', price: 3 },
  { id: 'toy2',  name: '秋千',  icon: '🎠', price: 3 },
  { id: 'hat',   name: '小帽子', icon: '🎩', price: 4 }
];

const BUILD_TIME_LIMIT = 180; // 3 分钟
const ADOPT_UNLOCK_STARS = 10;
const DAILY_FEED_LIMIT = 5;
const DAILY_PLAY_LIMIT = 5;
// ---- 小鸟图集（10 种，开局解锁前 2 种，累计星星越多解锁越多）----
const BIRD_COLLECTION = [
  { id: 'b1',  name: '蓝天雀', body: '#4aa8ff', belly: '#fdf6e3', wing: '#2f7fd0', beak: '#ffb347', unlock: 0 },
  { id: 'b2',  name: '小黄鸟', body: '#ffd94a', belly: '#fff7d6', wing: '#e0a800', beak: '#ff8c42', unlock: 0 },
  { id: 'b3',  name: '红冠鸟', body: '#ff6b6b', belly: '#ffe3e3', wing: '#d13a3a', beak: '#ffb347', unlock: 3 },
  { id: 'b4',  name: '翡翠鸟', body: '#2fa86a', belly: '#eafff2', wing: '#1a7a4a', beak: '#ffb347', unlock: 6 },
  { id: 'b5',  name: '紫罗兰', body: '#9b59ff', belly: '#eadcff', wing: '#6a2fd0', beak: '#ffb347', unlock: 10 },
  { id: 'b6',  name: '橙火鸟', body: '#ff8a3d', belly: '#ffe3c2', wing: '#e05a1a', beak: '#ffd24a', unlock: 15 },
  { id: 'b7',  name: '粉啾啾', body: '#ff7ac8', belly: '#ffe3f2', wing: '#e04a9a', beak: '#ffb347', unlock: 21 },
  { id: 'b8',  name: '霜雪鸟', body: '#9fe8ff', belly: '#ffffff', wing: '#4ab8e0', beak: '#ffb347', unlock: 28 },
  { id: 'b9',  name: '曜石鸟', body: '#3a3f66', belly: '#d0d8ff', wing: '#232a4d', beak: '#8fb0ff', unlock: 36 },
  { id: 'b10', name: '金凤凰', body: '#ffd98a', belly: '#fff8e8', wing: '#e0a800', beak: '#ffffff', unlock: 45 }
];

// ---- 人物图集（10 种，规则同上）----
const PERSON_COLLECTION = [
  { id: 'p1',  name: '小红', color: '#ff5a8a', unlock: 0 },
  { id: 'p2',  name: '小蓝', color: '#5a9fe8', unlock: 0 },
  { id: 'p3',  name: '小绿', color: '#5ac06a', unlock: 3 },
  { id: 'p4',  name: '小橙', color: '#ff8a3d', unlock: 6 },
  { id: 'p5',  name: '小紫', color: '#9b59ff', unlock: 10 },
  { id: 'p6',  name: '小粉', color: '#ff7ac8', unlock: 15 },
  { id: 'p7',  name: '小黄', color: '#ffd94a', unlock: 21 },
  { id: 'p8',  name: '小棕', color: '#b07a4a', unlock: 28 },
  { id: 'p9',  name: '小青', color: '#2fb8b0', unlock: 36 },
  { id: 'p10', name: '小金', color: '#ffc24b', unlock: 45 }
];