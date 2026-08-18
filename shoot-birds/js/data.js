/* =========================================================
   枪击小鸟 · 数据（枪型 / 子弹特效 / 皮肤 / 兑换品）
   ========================================================= */

// ---- 枪型（全部免费，仅外观）----
const GUNS = [
  { id: 'pistol',  name: '经典手枪', desc: '经典耐看，枪界常青树',  barrel: '#39466e', body: '#4a5f9e', muzzle: '#232d4d' },
  { id: 'laser',   name: '激光炮',   desc: '未来科技感十足',        barrel: '#2f7fd0', body: '#59c2ff', muzzle: '#0b2a55' },
  { id: 'rainbow', name: '彩虹枪',   desc: '七彩炫光，酷炫出彩',    barrel: 'hsl',    body: '#ff7ac8', muzzle: '#7ce8ff' },
  { id: 'frost',   name: '冰霜枪',   desc: '冰蓝冷艳，寒光凛凛',    barrel: '#4ab8e0', body: '#9fe8ff', muzzle: '#1f7fa8' },
  { id: 'gold',    name: '黄金枪',   desc: '土豪金，闪瞎全场',      barrel: '#e0a800', body: '#ffd94a', muzzle: '#8a6a00' }
];

// ---- 子弹特效（兑换获得，仅外观）----
const BULLET_FX = [
  { id: 'normal',  name: '普通子弹', desc: '经典黄色弹丸',        color: '#ffd76a', trail: null },
  { id: 'fire',    name: '火焰弹',   desc: '拖着火焰尾巴',        color: '#ff6b35', trail: '#ff9d3d' },
  { id: 'rainbow', name: '彩虹弹',   desc: '七彩流光',            color: '#ff7ac8', trail: 'hsl' },
  { id: 'laser',   name: '激光弹',   desc: '笔直光束，又快又准',  color: '#7ce8ff', trail: '#59c2ff' }
];

// ---- 小鸟皮肤（饲养/头像用，仅外观；部分需双人游玩解锁）----
const SKINS = [
  { id: 'sparrow', name: '小麻雀',  price: 0,  dual: 0, desc: '最常见的鸟，朴实可爱', body: '#c99a6a', belly: '#f3dfc0', wing: '#a06a3a', accent: '#ffb347' },
  { id: 'canary',  name: '金丝雀',  price: 15, dual: 0, desc: '金黄闪亮，歌声动听',   body: '#ffd94a', belly: '#fff7d6', wing: '#e0a800', accent: '#ff8c42' },
  { id: 'bluejay', name: '蓝松鸦',  price: 25, dual: 0, desc: '天空蓝，聪明机灵',     body: '#59c2ff', belly: '#e6f7ff', wing: '#1f8fe0', accent: '#7bd3ff' },
  { id: 'rainbow', name: '彩虹鸟',  price: 40, dual: 0, desc: '七彩魔法小鸟',         body: 'hsl',    belly: '#fff',   wing: '#b088ff', accent: '#7ce8ff' },
  { id: 'phoenix', name: '火焰凤凰', price: 60, dual: 0, desc: '火焰中的神鸟',        body: '#ff6b35', belly: '#ffe3c2', wing: '#e23b1f', accent: '#ffc24b' },
  { id: 'crystal', name: '水晶鸟',  price: 50, dual: 2, desc: '双人游玩 2 次解锁',    body: '#cfe8ff', belly: '#fff',   wing: '#8fd0ff', accent: '#b78cff' },
  { id: 'golden',  name: '黄金天使', price: 80, dual: 5, desc: '双人游玩 5 次解锁',   body: '#ffd98a', belly: '#fff8e8', wing: '#e0a800', accent: '#fff' }
];

// ---- 兑换奖品（每件 10 星）----
const EXCHANGE_ITEMS = [
  { type: 'pet',  id: 'petegg',  name: '专属小鸟蛋', desc: '孵化后获得专属小鸟，可饲养', icon: '🥚' },
  { type: 'fx',   id: 'fire',    name: '火焰弹',     desc: '子弹特效：火焰尾巴',         icon: '🔥' },
  { type: 'fx',   id: 'rainbow', name: '彩虹弹',     desc: '子弹特效：七彩流光',         icon: '🌈' },
  { type: 'fx',   id: 'laser',   name: '激光弹',     desc: '子弹特效：笔直光束',         icon: '⚡' },
  { type: 'skin', id: 'canary',  name: '金丝雀皮肤', desc: '永久解锁小鸟皮肤',           icon: '🐤' }
];
const EXCHANGE_COST = 10;

// 兑换条件（星星数）
const RED_STAR_AT = 10;