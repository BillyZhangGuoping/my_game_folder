/* =========================================================
   小鸟对战 · 皮肤与武器数据
   7 只小鸟（价格递增）+ 5 把免费武器 + 融合
   ========================================================= */

// ---- 小鸟皮肤 ----
const SKINS = [
  { id: 'classic', name: '经典小鸟', price: 0, source: '开局自带',
    desc: '普通小鸟，喜欢坐树枝上晒太阳',
    skillName: null,
    body: '#4aa8ff', belly: '#fdf6e3', wing: '#2f7fd0', accent: '#ffb347' },
  { id: 'phoenix', name: '凤凰小鹦鹉', price: 2, source: '星星兑换',
    desc: '温柔的小太阳，黑洞能力可吸收对方能量',
    skillName: '黑洞', skillDesc: '释放黑洞，吸住敌人并持续伤害',
    body: '#ff6b35', belly: '#ffe3c2', wing: '#e23b1f', accent: '#ffc24b' },
  { id: 'ghost', name: '紫幽灵小鹦鹉', price: 4, source: '星星兑换',
    desc: '可隐身成紫色物体，让敌人忽略你，安全存活',
    skillName: '隐身', skillDesc: '进入隐身，敌人暂时找不到你',
    body: '#9b59ff', belly: '#eadcff', wing: '#6a2fd0', accent: '#c99bff' },
  { id: 'neutron', name: '中子星小鹦鹉', price: 6, source: '星星兑换',
    desc: '点击释放伽马射线，持续使用会增强，最终变成黑洞翔',
    skillName: '伽马射线', skillDesc: '释放伽马射线，连续使用威力增强',
    body: '#3a3f66', belly: '#d0d8ff', wing: '#232a4d', accent: '#8fb0ff' },
  { id: 'thunder', name: '闪电翠鸟', price: 10, source: '星星兑换',
    desc: '快如闪电，自带闪电冲刺',
    skillName: '闪电冲刺', skillDesc: '向前闪电冲刺，撞飞沿途敌人',
    body: '#ffd94a', belly: '#fff7d6', wing: '#e0a800', accent: '#7ce8ff' },
  { id: 'frost', name: '冰晶雪鸮', price: 15, source: '星星兑换',
    desc: '冰霜之力，冻结敌人的时间',
    skillName: '冰霜领域', skillDesc: '冻结全场敌人 2 秒',
    body: '#9fe8ff', belly: '#eaffff', wing: '#4ab8e0', accent: '#ffffff' },
  { id: 'angel', name: '圣光天使鸟', price: 20, source: '星星兑换',
    desc: '圣光庇佑，治疗自己并爆发伤害',
    skillName: '圣光', skillDesc: '回复生命，并对周围敌人造成伤害',
    body: '#fff3d6', belly: '#ffffff', wing: '#ffd98a', accent: '#ffc24b' }
];

// ---- 武器（全部免费，从弱到强）----
const WEAPONS = [
  { id: 'stick',     name: '木棍',     desc: '近身挥击，简单粗暴',      type: 'melee',      damage: 14, cooldown: 0.55, range: 72, color: '#a9743f' },
  { id: 'slingshot', name: '弹弓',     desc: '射出石子，又快又准',      type: 'projectile', damage: 9,  cooldown: 0.32, speed: 540, radius: 6,  color: '#c8a06a' },
  { id: 'bubble',    name: '泡泡枪',   desc: '泡泡困住敌人，减速控制',  type: 'projectile', damage: 6,  cooldown: 0.5,  speed: 400, radius: 13, color: '#7ce8ff', slow: 0.5 },
  { id: 'laser',     name: '激光笔',   desc: '一束强光，贯穿伤害',      type: 'beam',       damage: 20, cooldown: 0.9,  range: 430, color: '#ff5a8a' },
  { id: 'rocket',    name: '火箭筒',   desc: '爆炸范围伤害，酷炫',      type: 'projectile', damage: 28, cooldown: 1.15, speed: 320, radius: 15, color: '#ff9d3d', explosive: 64 }
];

// 融合：武器 + 皮肤 → 高伤害武器（伤害倍数）
const FUSION_MULT = 1.7;

// 抽奖奖品池（可被抽到的皮肤）
const LOTTERY_POOL = ['phoenix', 'ghost', 'neutron', 'thunder', 'frost', 'angel'];