/* =========================================================
   小鸟的建造想象力 · 场景与建筑数据
   3 类场景（居住/绿地/学校），每类 3 个场景 + 5~6 个建筑
   ========================================================= */

// ---- 地面类型（先选地面：水泥地 / 沙地 / 绿地）----
const GROUNDS = [
  { id: 'cement', name: '水泥地', base: '#8f9096', cellA: '#b9babd', cellB: '#aaaaae', border: 'rgba(60,60,66,0.4)' },
  { id: 'sand',   name: '沙地',   base: '#c2a96a', cellA: '#e6cf8c', cellB: '#d8c179', border: 'rgba(120,90,40,0.35)' },
  { id: 'grass',  name: '绿地',   base: '#5f9f42', cellA: '#93da70', cellB: '#86cd60', border: 'rgba(40,90,40,0.3)' }
];

// ---- 建筑类别（点击类别出现一批对应建筑；anim 决定放置后动画）----
const BUILDING_CATEGORIES = [
  {
    id: 'house', name: '民居', anim: 'light',
    buildings: [
      { id: 'tall',      name: '高楼',     shape: 'tall',   c: '#5a8fd0', c2: '#7fb0e8', anim: 'light' },
      { id: 'villa',     name: '小别墅',   shape: 'house',  c: '#e0a45a', c2: '#b97b3a', anim: 'light' },
      { id: 'elev',      name: '电梯房',   shape: 'tall',   c: '#6fa0e0', c2: '#9fc0f0', anim: 'light' },
      { id: 'cabin',     name: '小木屋',   shape: 'cabin',  c: '#a9743f', c2: '#7d5226', anim: 'light' },
      { id: 'treehouse', name: '树屋',     shape: 'tree',   c: '#4a9e3a', c2: '#2f7a22', anim: 'light' },
      { id: 'garden',    name: '花园洋房', shape: 'house',  c: '#d98a5a', c2: '#b0623a', anim: 'light' }
    ]
  },
  {
    id: 'school', name: '学校', anim: 'people',
    buildings: [
      { id: 'kg',      name: '幼儿园', shape: 'school',  c: '#ff8a5a', c2: '#ffc07d', anim: 'people' },
      { id: 'primary', name: '小学',   shape: 'school',  c: '#5a9fd0', c2: '#9fc8f0', anim: 'people' },
      { id: 'middle',  name: '中学',   shape: 'school',  c: '#4a8ae0', c2: '#8ab8f0', anim: 'people' },
      { id: 'library', name: '图书馆', shape: 'library', c: '#b06ad0', c2: '#d0a0e8', anim: 'people' },
      { id: 'track',   name: '操场',   shape: 'track',   c: '#e07a3a', c2: '#f0a060', anim: 'people' },
      { id: 'art',     name: '艺术馆', shape: 'art',     c: '#e05a8a', c2: '#f08ab0', anim: 'people' }
    ]
  },
  {
    id: 'shop', name: '商店', anim: 'people',
    buildings: [
      { id: 'cafe',     name: '小鸟咖啡屋', shape: 'cafe',   c: '#d9824a', c2: '#b0662f', anim: 'light' },
      { id: 'mall2',    name: '小商场',     shape: 'tall',   c: '#7a8fd0', c2: '#a0b0e8', anim: 'light' },
      { id: 'flower',   name: '花店',       shape: 'flower', c: '#ff7ac8', c2: '#ffb0dd', anim: 'spark' },
      { id: 'bakery',   name: '面包房',     shape: 'cafe',   c: '#d0a04a', c2: '#b0802f', anim: 'light' },
      { id: 'toy',      name: '玩具店',     shape: 'shop',   c: '#ff8a5a', c2: '#ffc07d', anim: 'spark' },
      { id: 'fountain', name: '喷泉',       shape: 'pond',   c: '#5ab8f0', c2: '#2f86c4', anim: 'flow' }
    ]
  },
  {
    id: 'park', name: '公园', anim: 'flow',
    buildings: [
      { id: 'park2',    name: '小公园', shape: 'tree',    c: '#5fbf4a', c2: '#3c9929', anim: 'sway' },
      { id: 'pond',     name: '人工湖', shape: 'pond',    c: '#4aa8e8', c2: '#2f86c4', anim: 'flow' },
      { id: 'pavilion', name: '凉亭',   shape: 'pavilion',c: '#c98a5a', c2: '#a56a3a', anim: 'people' },
      { id: 'swing',    name: '秋千',   shape: 'swing',   c: '#7b5ae0', c2: '#b08cff', anim: 'people' },
      { id: 'flowerbed',name: '花坛',   shape: 'flower',  c: '#ff7ac8', c2: '#ffb0dd', anim: 'spark' },
      { id: 'bench',    name: '长椅',   shape: 'pavilion',c: '#8a6a4a', c2: '#6a4a2a', anim: 'people' }
    ]
  }
];

// 所有建筑扁平面（供查找）
const ALL_BUILDINGS = [];
for (const cat of BUILDING_CATEGORIES) for (const b of cat.buildings) ALL_BUILDINGS.push(Object.assign({}, b, { cat: cat.id }));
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