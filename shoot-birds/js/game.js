/* =========================================================
   枪击小鸟 · 核心逻辑
   单人射击 / 双人分屏 · 星星兑换 · 饲养宠物 · 皮肤商店
   ========================================================= */
(() => {
'use strict';

// ==================== Canvas ====================
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = 960, H = 640;
canvas.width = W; canvas.height = H;
function resizeCanvas() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = (W * s) + 'px';
  canvas.style.height = (H * s) + 'px';
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ==================== 存档 ====================
const SAVE_KEY = 'shootbirds_save_v1';
function defaultSave() {
  return {
    stars: 0,
    gun: 'pistol',
    bulletFx: 'normal',
    ownedSkins: ['sparrow'],
    selectedSkin: 'sparrow',
    pet: { owned: false, hunger: 80, affection: 40, lastFeed: '', lastPlay: '' },
    dualRounds: 0,
    bestSingle: 0
  };
}
let save = loadSave();
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const d = Object.assign(defaultSave(), JSON.parse(raw));
      d.pet = Object.assign(defaultSave().pet, d.pet || {});
      return d;
    }
  } catch (e) { /* ignore */ }
  return defaultSave();
}
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }

// ==================== DOM ====================
const $ = id => document.getElementById(id);
const els = {
  hud: $('hud'), hudTime: $('hud-time'), hudDualScore: $('hud-dual-score'), hudRound: $('hud-round'), hudStars: $('hud-stars'),
  hudCombo: $('hud-combo'), hudComboN: $('hud-combo-n'), pauseTip: $('pause-tip'),
  menu: $('menu'), menuStars: $('menu-stars'), menuStar: $('menu-star'), redTip: $('red-tip'), petAvatar: $('pet-avatar'),
  gunlib: $('gunlib'), gunGrid: $('gun-grid'),
  exchange: $('exchange'), exStars: $('ex-stars'), exGrid: $('ex-grid'),
  pet: $('pet'), petBig: $('pet-big'), petMsg: $('pet-msg'), hungerBar: $('hunger-bar'), loveBar: $('love-bar'),
  shop: $('shop'), shopStars: $('shop-stars'), skinGrid: $('skin-grid'),
  gameover: $('gameover'), goTitle: $('go-title'), goScore: $('go-score'), goStars: $('go-stars'), goWinner: $('go-winner'),
  touchControls: $('touch-controls'), fire1: $('btn-fire1'), fire2: $('btn-fire2'),
  btnSingle: $('btn-single'), btnDual: $('btn-dual'), btnGunlib: $('btn-gunlib'), btnExchange: $('btn-exchange'), btnPet: $('btn-pet'), btnShop: $('btn-shop'), btnCollection: $('btn-collection'),
  btnGunlibBack: $('btn-gunlib-back'), btnExBack: $('btn-ex-back'), btnPetBack: $('btn-pet-back'), btnShopBack: $('btn-shop-back'),
  btnFeed: $('btn-feed'), btnPlay: $('btn-play'),
  btnAgain: $('btn-again'), btnGomenu: $('btn-gomenu'), btnGoCollection: $('btn-gocollection'),
  preview: $('preview'), pvName: $('pv-name'), pvCanvas: $('pv-canvas'), pvDesc: $('pv-desc'),
  btnPvPrev: $('btn-pv-prev'), btnPvNext: $('btn-pv-next'), btnPvClose: $('btn-pv-close')
};

// ==================== 工具 ====================
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
function getGun(id) { return GUNS.find(g => g.id === id) || GUNS[0]; }
function getFx(id) { return BULLET_FX.find(f => f.id === id) || BULLET_FX[0]; }
function getSkin(id) { return SKINS.find(s => s.id === id) || SKINS[0]; }
function todayStr() {
  const d = new Date();
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

// ==================== 音效 ====================
let actx = null;
function ensureAudio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
  if (actx && actx.state === 'suspended') actx.resume();
}
function tone(f0, f1, dur, type, vol) {
  if (!actx) return;
  const t = actx.currentTime;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(Math.max(30, f0), t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(vol || 0.1, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(actx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
function sound(name) {
  switch (name) {
    case 'shoot': tone(820, 420, 0.06, 'square', 0.05); break;
    case 'hit': tone(600, 900, 0.08, 'sine', 0.1); break;
    case 'bonus': tone(660, 990, 0.12, 'sine', 0.12); setTimeout(() => tone(880, 1320, 0.12, 'sine', 0.1), 90); break;
    case 'star': tone(660, 660, 0.08, 'sine', 0.12); setTimeout(() => tone(990, 990, 0.1, 'sine', 0.12), 90); break;
    case 'win': tone(523, 523, 0.1, 'sine', 0.12); setTimeout(() => tone(659, 659, 0.1, 'sine', 0.12), 110); setTimeout(() => tone(784, 784, 0.16, 'sine', 0.12), 220); break;
    case 'ui': tone(500, 700, 0.06, 'sine', 0.07); break;
  }
}

// ==================== 输入 ====================
const keys = {};
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys[k] = true;
  if ((k === 'p' || k === 'escape') && screen === 'playing') togglePause();
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
window.addEventListener('blur', () => { if (screen === 'playing') togglePause(); });
window.addEventListener('pointerdown', () => ensureAudio(), { once: true });

const isTouch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
// —— iOS 触摸防护 ——
const activePointers = new Set();
let ghostGuardUntil = 0;
document.addEventListener('click', (e) => {
  if (performance.now() < ghostGuardUntil) { e.stopPropagation(); e.preventDefault(); }
}, true);

// 指针（鼠标/触摸瞄准）
const pointer = { x: W / 2, y: 120, down: false, inLeft: true };
function toCanvas(cx, cy) {
  const r = canvas.getBoundingClientRect();
  return { x: (cx - r.left) * (W / r.width), y: (cy - r.top) * (H / r.height) };
}
function updatePointer(cx, cy) {
  const p = toCanvas(cx, cy);
  pointer.x = p.x; pointer.y = p.y;
  pointer.inLeft = p.x < W / 2;
}
canvas.addEventListener('mousemove', (e) => { updatePointer(e.clientX, e.clientY); });
canvas.addEventListener('mousedown', (e) => { if (e.button === 0) { updatePointer(e.clientX, e.clientY); pointer.down = true; } });
window.addEventListener('mouseup', (e) => { if (e.button === 0) pointer.down = false; });
canvas.addEventListener('touchstart', (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) touchAim.set(t.identifier, { x: t.clientX, y: t.clientY, inLeft: toCanvas(t.clientX, t.clientY).x < W / 2 });
  pointer.down = true;
  updatePointer(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
}, { passive: false });
canvas.addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (touchAim.has(t.identifier)) touchAim.set(t.identifier, { x: t.clientX, y: t.clientY, inLeft: toCanvas(t.clientX, t.clientY).x < W / 2 });
  }
  updatePointer(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
}, { passive: false });
function endTouch(e) {
  e.preventDefault();
  for (const t of e.changedTouches) touchAim.delete(t.identifier);
  if (touchAim.size === 0) pointer.down = false;
}
canvas.addEventListener('touchend', endTouch);
canvas.addEventListener('touchcancel', endTouch);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
const touchAim = new Map();

// 双人 P2 键盘瞄准（8方向）
const KEY_AIM = {
  up: 'w', down: 's', left: 'a', right: 'd'
};
function keyboardAim() {
  let ax = 0, ay = 0;
  if (keys['arrowup']) ay -= 1;
  if (keys['arrowdown']) ay += 1;
  if (keys['arrowleft']) ax -= 1;
  if (keys['arrowright']) ax += 1;
  if (ax === 0 && ay === 0) return null;
  return Math.atan2(ay, ax) + Math.PI / 2; // 画布坐标 y 向下
}

// 虚拟射击按钮
const input = { p1: { fire: false }, p2: { fire: false } };
function wireFireBtn(el, target) {
  if (!el) return;
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); activePointers.add(e.pointerId); target.fire = true; });
  el.addEventListener('pointerup', (e) => { activePointers.delete(e.pointerId); target.fire = false; });
  el.addEventListener('pointercancel', (e) => { activePointers.delete(e.pointerId); target.fire = false; });
}
wireFireBtn(els.fire1, input.p1);
wireFireBtn(els.fire2, input.p2);

// ==================== 游戏状态 ====================
let screen = 'menu';
let mode = 'single';
let guns = [];
let birds = [];
let bullets = [];
let particles = [];
let popups = [];
let gameTime = 0, roundTime = 45;
let countdown = 3, countdownAcc = 0;
let paused = false;
let combo = 0, maxCombo = 0, roundStars = 0;
let score1 = 0, score2 = 0;
let spawnT = 0;
let menuT = 0;
let previewIdx = 0;

const GUN_Y = H - 44;// ==================== 屏幕 ====================
function showScreen(name) {
  screen = name;
  const set = (el, on) => { if (el) el.classList.toggle('hidden', !on); };
  set(els.menu, name === 'menu');
  set(els.gunlib, name === 'gunlib');
  set(els.exchange, name === 'exchange');
  set(els.pet, name === 'pet');
  set(els.shop, name === 'shop');
  set(els.gameover, name === 'gameover');
  set(els.preview, name === 'preview');
  set(els.hud, name === 'playing');
  if (name !== 'playing') els.pauseTip.classList.add('hidden');
  updateTouchControls();
}
function releaseInputState() {
  activePointers.clear();
  input.p1.fire = false;
  input.p2.fire = false;
  pointer.down = false;
  ghostGuardUntil = performance.now() + 300;
}
function updateTouchControls() {
  if (!els.touchControls) return;
  const show = isTouch && screen === 'playing';
  if (!show) releaseInputState();
  els.touchControls.classList.toggle('hidden', !show);
  els.fire2.classList.toggle('hidden', !(show && mode === 'dual'));
  layoutTouchControls();
}
function layoutTouchControls() {
  if (!isTouch) return;
  const cr = canvas.getBoundingClientRect();
  const bottomSpace = window.innerHeight - cr.bottom;
  const base = bottomSpace >= 170;
  if (els.fire1) { els.fire1.style.bottom = (base ? 18 : 22) + 'px'; }
  if (els.fire2) { els.fire2.style.bottom = (base ? 18 : 22) + 'px'; }
}
window.addEventListener('resize', () => { if (isTouch) layoutTouchControls(); });
window.addEventListener('orientationchange', () => { if (isTouch) layoutTouchControls(); });

function updateStarDisplay() {
  els.menuStars.textContent = save.stars;
  els.hudStars.textContent = save.stars;
  els.exStars.textContent = save.stars;
  els.shopStars.textContent = save.stars;
  const active = save.stars >= RED_STAR_AT;
  els.menuStar.classList.toggle('active', active);
  if (els.redTip) els.redTip.classList.toggle('hidden', !active);
  drawPetAvatar();
}
function addStars(n) {
  save.stars += n;
  persist();
  updateStarDisplay();
}

// ==================== 枪库 ====================
function renderGunLib() {
  els.gunGrid.innerHTML = '';
  for (const gun of GUNS) {
    const card = document.createElement('div');
    card.className = 'gun-card';
    const cv = document.createElement('canvas');
    cv.width = 240; cv.height = 140;
    drawGunPreview(cv.getContext('2d'), gun);
    const name = document.createElement('div');
    name.className = 'gun-name'; name.textContent = gun.name;
    const desc = document.createElement('div');
    desc.className = 'gun-desc'; desc.textContent = gun.desc;
    card.appendChild(cv); card.appendChild(name); card.appendChild(desc);
    card.addEventListener('click', () => {
      save.gun = gun.id;
      persist();
      sound('ui');
      renderGunLib();
    });
    if (save.gun === gun.id) card.style.borderColor = '#ffd24a';
    els.gunGrid.appendChild(card);
  }
}

// ==================== 兑换 ====================
function renderExchange() {
  updateStarDisplay();
  els.exGrid.innerHTML = '';
  for (const item of EXCHANGE_ITEMS) {
    const card = document.createElement('div');
    card.className = 'ex-card';
    const own = checkOwned(item);
    const can = save.stars >= EXCHANGE_COST;
    const ic = document.createElement('div');
    ic.style.fontSize = '40px'; ic.textContent = item.icon;
    const nm = document.createElement('div');
    nm.className = 'ex-name'; nm.textContent = item.name;
    const ds = document.createElement('div');
    ds.className = 'ex-desc'; ds.textContent = own ? '✅ 已拥有' : item.desc;
    const pr = document.createElement('div');
    pr.className = 'price';
    pr.textContent = own ? '已拥有' : '⭐' + EXCHANGE_COST;
    card.appendChild(ic); card.appendChild(nm); card.appendChild(ds); card.appendChild(pr);
    card.addEventListener('click', () => {
      if (own) { sound('ui'); return; }
      if (save.stars < EXCHANGE_COST) { addPopup(W / 2, H * 0.4, '星星不足！', '#ff6b6b', 1.2, 18); return; }
      save.stars -= EXCHANGE_COST;
      grantItem(item);
      persist();
      sound('star');
      addPopup(W / 2, H * 0.4, '🎉 兑换成功！', '#ffd24a', 1.4, 22);
      renderExchange();
    });
    els.exGrid.appendChild(card);
  }
}
function checkOwned(item) {
  if (item.type === 'pet') return save.pet.owned;
  if (item.type === 'fx') return save.bulletFx === item.id;
  if (item.type === 'skin') return save.ownedSkins.includes(item.id);
  return false;
}
function grantItem(item) {
  if (item.type === 'pet') save.pet.owned = true;
  else if (item.type === 'fx') save.bulletFx = item.id;
  else if (item.type === 'skin') { if (!save.ownedSkins.includes(item.id)) save.ownedSkins.push(item.id); save.selectedSkin = item.id; }
}

// ==================== 饲养 ====================
function renderPet() {
  updateStarDisplay();
  if (!save.pet.owned) {
    els.petMsg.textContent = '还没有专属小鸟… 去「兑换」用 10 颗星星换一枚小鸟蛋吧！';
    els.hungerBar.style.width = '0%';
    els.loveBar.style.width = '0%';
    els.btnFeed.disabled = true;
    els.btnPlay.disabled = true;
    drawPetShape();
    return;
  }
  const p = save.pet;
  const t = todayStr();
  els.petMsg.textContent = p.hunger < 30 ? '🍗 小鸟饿了，快喂食！' : (p.affection >= 70 ? '💖 小鸟超喜欢你！' : '小鸟正在等你陪它玩~');
  els.hungerBar.style.width = clamp(p.hunger, 0, 100) + '%';
  els.loveBar.style.width = clamp(p.affection, 0, 100) + '%';
  els.btnFeed.disabled = p.lastFeed === t;
  els.btnFeed.textContent = p.lastFeed === t ? '🍗 今天已喂食' : '🍗 喂食（每天1次）';
  els.btnPlay.disabled = p.lastPlay === t;
  els.btnPlay.textContent = p.lastPlay === t ? '🎾 今天已玩耍' : '🎾 玩耍（每天1次）';
  drawPetShape();
}
function drawPetShape(t) {
  const skin = getSkin(save.selectedSkin);
  const c = els.petBig.getContext('2d');
  c.clearRect(0, 0, 220, 160);
  c.fillStyle = 'rgba(255,255,255,0.06)';
  c.beginPath(); c.arc(110, 80, 56, 0, Math.PI * 2); c.fill();
  const p = save.pet;
  const sad = p.owned && p.hunger < 30;
  drawPetBird(c, skin, 110, 84, t || 0, 1.6, { sad: sad, calm: true });
  if (p.owned && p.hunger >= 60 && p.affection >= 60) {
    c.fillStyle = '#ffd24a';
    c.font = '14px sans-serif';
    c.textAlign = 'center';
    c.fillText('😊', 110, 28);
  }
}

// ==================== 皮肤商店 ====================
function renderShop() {
  updateStarDisplay();
  els.skinGrid.innerHTML = '';
  for (const skin of SKINS) {
    const card = document.createElement('div');
    card.className = 'skin-card';
    const cv = document.createElement('canvas');
    cv.width = 240; cv.height = 140;
    drawSkinPreview(cv.getContext('2d'), skin);
    cv.addEventListener('click', () => openPreview(SKINS.indexOf(skin)));
    const name = document.createElement('div');
    name.className = 'skin-name'; name.textContent = skin.name;
    const desc = document.createElement('div');
    desc.className = 'skin-desc'; desc.textContent = skin.desc;
    const act = document.createElement('button');
    act.className = 'btn skin-desc';
    const owned = save.ownedSkins.includes(skin.id);
    const dualOk = save.dualRounds >= skin.dual;
    if (owned) {
      act.textContent = save.selectedSkin === skin.id ? '✅ 已选择' : '✨ 选择';
      act.disabled = save.selectedSkin === skin.id;
      act.addEventListener('click', () => {
        save.selectedSkin = skin.id;
        persist(); sound('ui'); renderShop(); drawPetAvatar();
      });
    } else if (!dualOk) {
      act.textContent = '🔒 需双人游玩 ' + skin.dual + ' 次';
      act.disabled = true;
    } else {
      const can = save.stars >= skin.price;
      act.innerHTML = can ? '购买 <span class="price">⭐' + skin.price + '</span>' : '<span style="opacity:.6">⭐' + skin.price + '</span>';
      act.disabled = !can;
      act.addEventListener('click', () => {
        if (save.stars < skin.price) return;
        save.stars -= skin.price;
        save.ownedSkins.push(skin.id);
        save.selectedSkin = skin.id;
        persist(); sound('star'); renderShop(); drawPetAvatar();
      });
    }
    card.appendChild(cv); card.appendChild(name); card.appendChild(desc); card.appendChild(act);
    els.skinGrid.appendChild(card);
  }
}

// ==================== 小鸟头像 ====================
function drawPetAvatar(t) {
  const c = els.petAvatar;
  if (!c) return;
  const cc = c.getContext('2d');
  cc.clearRect(0, 0, 72, 72);
  if (!save.pet.owned) {
    cc.fillStyle = 'rgba(255,255,255,0.25)';
    cc.font = '22px sans-serif';
    cc.textAlign = 'center';
    cc.fillText('🐣', 36, 42);
    return;
  }
  const skin = getSkin(save.selectedSkin);
  drawPetBird(cc, skin, 36, 38, t || 0, 1.3, { calm: true });
}
function drawPreviewBird(t) {
  const c = els.pvCanvas;
  if (!c) return;
  const cc = c.getContext('2d');
  cc.clearRect(0, 0, 480, 360);
  cc.fillStyle = 'rgba(255,255,255,0.05)';
  cc.beginPath(); cc.arc(240, 175, 118, 0, Math.PI * 2); cc.fill();
  const skin = SKINS[previewIdx];
  drawPetBird(cc, skin, 240, 178, t, 3.2, { tilt: Math.sin(t * 0.6) * 0.08 });
  cc.fillStyle = 'rgba(255,255,255,0.4)';
  cc.font = '900 20px "Microsoft YaHei", sans-serif';
  cc.textAlign = 'center';
  cc.fillText(skin.name, 240, 330);
}// ==================== 开局 ====================
function startGame(m) {
  mode = m;
  releaseInputState();
  guns = [];
  if (mode === 'dual') {
    guns.push({ x: W * 0.25, y: GUN_Y, angle: -Math.PI / 2, cd: 0, flash: 0, score: 0 });
    guns.push({ x: W * 0.75, y: GUN_Y, angle: -Math.PI / 2, cd: 0, flash: 0, score: 0 });
  } else {
    guns.push({ x: W / 2, y: GUN_Y, angle: -Math.PI / 2, cd: 0, flash: 0, score: 0 });
  }
  birds = []; bullets = []; particles = []; popups = [];
  gameTime = 0; roundTime = mode === 'dual' ? 60 : 45;
  countdown = 3; countdownAcc = 0; paused = false;
  combo = 0; maxCombo = 0; roundStars = 0;
  score1 = 0; score2 = 0;
  spawnT = 0;
  pointer.down = false;
  showScreen('playing');
  updateHUD();
  addPopup(W / 2, H * 0.4, mode === 'dual' ? '左右分屏，谁打得多？' : '开枪打小鸟！连击有加成', '#cfe0ff', 2.2, 18);
}
function endGame() {
  let stars = 0, hits = 0;
  let title = '';
  if (mode === 'single') {
    hits = guns[0].score;
    stars = roundStars;
    save.bestSingle = Math.max(save.bestSingle, hits);
    title = '🎉 时间到！击中 ' + hits + ' 只小鸟';
    els.goScore.textContent = hits + ' 只';
    els.goWinner.classList.add('hidden');
  } else {
    hits = score1 + score2;
    stars = roundStars;
    save.dualRounds++;
    const w = score1 >= score2 ? 0 : 1;
    const winStars = 3;
    addStars(winStars);
    roundStars += winStars;
    title = (score1 === score2 ? '🤝 平局！' : '🏆 玩家' + (w + 1) + ' 获胜！');
    els.goScore.textContent = score1 + ' : ' + score2;
    els.goWinner.textContent = '胜者额外 +3⭐';
    els.goWinner.classList.remove('hidden');
  }
  addStars(stars);
  els.goTitle.textContent = title;
  els.goStars.textContent = '+' + roundStars;
  showScreen('gameover');
  sound(stars > 0 ? 'win' : 'ui');
  persist();
}

// ==================== 枪 ====================
function updateGun(gun, dt) {
  gun.cd -= dt;
  gun.flash = Math.max(0, gun.flash - dt);
  let aim = null;
  if (mode === 'single') {
    aim = Math.atan2(pointer.y - gun.y, pointer.x - gun.x);
  } else {
    const isP1 = gun === guns[0];
    if (isP1) {
      if (pointer.inLeft) aim = Math.atan2(pointer.y - gun.y, pointer.x - gun.x);
      else aim = gun.angle;
    } else {
      const ka = keyboardAim();
      if (ka !== null) aim = ka;
      else {
        // P2 触屏右半瞄准
        let t = null;
        touchAim.forEach(v => { if (!t && v.inLeft === false) t = toCanvas(v.x, v.y); });
        if (t) aim = Math.atan2(t.y - gun.y, t.x - gun.x);
        else aim = gun.angle;
      }
    }
  }
  if (aim !== null) gun.angle = aim;
  // 开火
  const wantFire = (mode === 'dual' && gun === guns[0] && (input.p1.fire || (pointer.inLeft && pointer.down))) ||
                   (mode === 'dual' && gun === guns[1] && (input.p2.fire || keys['enter'])) ||
                   (mode === 'single' && (input.p1.fire || pointer.down || keys[' ']));
  if (wantFire && gun.cd <= 0) {
    fireGun(gun);
  }
}
function fireGun(gun) {
  const fx = getFx(save.bulletFx);
  const speed = 640;
  bullets.push({
    x: gun.x + Math.cos(gun.angle) * 30,
    y: gun.y + Math.sin(gun.angle) * 30,
    vx: Math.cos(gun.angle) * speed,
    vy: Math.sin(gun.angle) * speed,
    r: 6, color: fx.color, trail: fx.trail,
    owner: mode === 'dual' ? (gun === guns[0] ? 0 : 1) : 0,
    hitBirds: 0
  });
  gun.cd = 0.13;
  gun.flash = 0.06;
  spawnMuzzle(gun);
  sound('shoot');
}

// ==================== 小鸟 ====================
const BIRD_TYPES = [
  { name: '麻雀', r: 12, speed: 300, body: '#c99a6a', wing: '#a06a3a', score: 1, w: 1 },
  { name: '鸽子', r: 15, speed: 240, body: '#e8e8f0', wing: '#b0b8c8', score: 1, w: 2 },
  { name: '孔雀', r: 19, speed: 180, body: '#2fa86a', wing: '#1a7a4a', score: 1, w: 1.5 },
  { name: '金鸟', r: 14, speed: 320, body: '#ffd24a', wing: '#e0a800', score: 2, w: 0.25 }
];
function spawnBird(half) {
  const roll = Math.random();
  let type;
  if (roll < 0.25) type = BIRD_TYPES[3]; // 金鸟
  else if (roll < 0.25 + 0.3) type = BIRD_TYPES[2];
  else if (roll < 0.25 + 0.3 + 0.2) type = BIRD_TYPES[1];
  else type = BIRD_TYPES[0];
  const minX = half === 0 ? 10 : W / 2 + 10;
  const maxX = half === 0 ? W / 2 - 10 : W - 10;
  // 从随机边缘进入
  const side = Math.floor(rand(0, 4));
  let x, y, ang;
  const edge = rand(20, 40);
  if (half === 0) {
    if (side === 0) { x = rand(minX, maxX); y = -edge; ang = rand(0.15, Math.PI - 0.15); }
    else if (side === 1) { x = rand(minX, maxX); y = H - edge; ang = rand(Math.PI + 0.15, Math.PI * 2 - 0.15); }
    else if (side === 2) { x = minX - edge; y = rand(20, H - 20); ang = rand(-0.9, 0.9); }
    else { x = maxX + edge; y = rand(20, H - 20); ang = rand(Math.PI - 0.9, Math.PI + 0.9); }
  } else {
    const cx = W / 2;
    if (side === 0) { x = rand(minX, maxX); y = -edge; ang = rand(0.15, Math.PI - 0.15); }
    else if (side === 1) { x = rand(minX, maxX); y = H - edge; ang = rand(Math.PI + 0.15, Math.PI * 2 - 0.15); }
    else if (side === 2) { x = minX - edge; y = rand(20, H - 20); ang = rand(-0.9, 0.9); }
    else { x = maxX + edge; y = rand(20, H - 20); ang = rand(Math.PI - 0.9, Math.PI + 0.9); }
  }
  const sp = type.speed * (1 + gameTime / 120);
  const pattern = Math.floor(rand(0, 3));
  birds.push({
    x, y,
    vx: Math.cos(ang) * sp,
    vy: Math.sin(ang) * sp,
    r: type.r, body: type.body, wing: type.wing,
    score: type.score, pattern, phase: rand(0, Math.PI * 2),
    turnT: rand(1, 2.5), baseSpeed: sp, flapT: rand(0, 6)
  });
}
function updateBirds(dt) {
  // 生成
  spawnT -= dt;
  if (spawnT <= 0) {
    spawnT = Math.max(0.5, 1.4 - gameTime / 120);
    const maxBirds = mode === 'dual' ? 12 : 8;
    if (birds.length < maxBirds) {
      if (mode === 'dual') { spawnBird(0); spawnBird(1); }
      else spawnBird(0);
    }
  }
  for (const b of birds) {
    b.flapT += dt;
    // 轨迹：直线 / 弧线（正弦）/ 突然转向
    if (b.pattern === 1) {
      const side = Math.cos(b.phase + gameTime * 2.2) * 60;
      b.x += b.vx * dt + side * dt;
      b.y += b.vy * dt;
    } else if (b.pattern === 2) {
      b.turnT -= dt;
      if (b.turnT <= 0) {
        b.turnT = rand(1, 2.5);
        const ang = Math.atan2(b.vy, b.vx) + rand(-0.9, 0.9);
        b.vx = Math.cos(ang) * b.baseSpeed;
        b.vy = Math.sin(ang) * b.baseSpeed;
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
    } else {
      b.x += b.vx * dt; b.y += b.vy * dt;
    }
    // 边界：折返保持在场内
    const minX = mode === 'dual' && b.x < W / 2 ? 8 : 8;
    const maxX = mode === 'dual' && b.x > W / 2 ? W - 8 : W - 8;
    if (b.x < minX) { b.x = minX; b.vx = Math.abs(b.vx); }
    if (b.x > maxX) { b.x = maxX; b.vx = -Math.abs(b.vx); }
    if (b.y < 10) { b.y = 10; b.vy = Math.abs(b.vy); }
    if (b.y > H - 30) { b.y = H - 30; b.vy = -Math.abs(b.vy); }
  }
  // 清理
  birds = birds.filter(b => b.y > -60 && b.y < H + 60 && b.x > -60 && b.x < W + 60);
}
function hitBird(bird, gunOwner) {
  if (mode === 'dual') {
    if (gunOwner === 0) score1++; else score2++;
    roundStars += bird.score;
    addPopup(bird.x, bird.y - 16, (bird.score > 1 ? '+2⭐' : '+1⭐'), '#ffd24a', 0.8, 16);
  } else {
    roundStars += bird.score;
    combo++;
    maxCombo = Math.max(maxCombo, combo);
    addPopup(bird.x, bird.y - 16, (bird.score > 1 ? '+2⭐' : '+1⭐'), '#ffd24a', 0.8, 16);
    if (combo > 0 && combo % 5 === 0) {
      roundStars += 2;
      addPopup(bird.x, bird.y - 34, '🔥 连击 x' + combo + ' +2⭐', '#ffb347', 1.2, 18);
      sound('bonus');
    }
  }
  spawnBurst(bird.x, bird.y, bird.body);
  sound('hit');
  updateHUD();
}

// ==================== 子弹 / 碰撞 ====================
function updateBullets(dt) {
  for (const b of bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    // 拖尾
    if (b.trail) {
      if (Math.random() < dt * 50) {
        const tc = b.trail === 'hsl' ? 'hsl(' + rand(0, 360) + ',90%,70%)' : b.trail;
        addParticle({ x: b.x, y: b.y, vx: -b.vx * 0.06, vy: -b.vy * 0.06, t: 0, life: 0.3, size: 4, color: tc, blend: 'add' });
      }
    }
    // 碰撞
    let hitCount = 0;
    for (let i = birds.length - 1; i >= 0; i--) {
      const bird = birds[i];
      if (dist(b.x, b.y, bird.x, bird.y) < b.r + bird.r) {
        hitBird(bird, b.owner);
        birds.splice(i, 1);
        hitCount++;
      }
    }
    if (hitCount >= 2 && mode === 'single') {
      roundStars += 2;
      addPopup(b.x, b.y - 30, '🎯 一枪双鸟 +2⭐！', '#7ce8ff', 1.2, 20);
      sound('bonus');
    }
    // 出屏：单发未命中重置连击
    if (b.x < -40 || b.x > W + 40 || b.y < -40 || b.y > H + 40) {
      if (mode === 'single' && hitCount === 0) {
        if (combo >= 3) addPopup(b.x, b.y, '连击中断', '#9db4e8', 0.8, 14);
        combo = 0;
      }
    }
  }
  bullets = bullets.filter(b => b.x > -40 && b.x < W + 40 && b.y > -40 && b.y < H + 40);
}

// ==================== 粒子 / 弹字 ====================
function addParticle(p) { particles.push(p); }
function spawnMuzzle(gun) {
  for (let i = 0; i < 6; i++) {
    const a = gun.angle + rand(-0.5, 0.5);
    const sp = rand(120, 280);
    addParticle({ x: gun.x + Math.cos(gun.angle) * 30, y: gun.y + Math.sin(gun.angle) * 30, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.18, size: rand(3, 6), color: '#fff2c0', blend: 'add' });
  }
}
function spawnBurst(x, y, color) {
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = rand(60, 180);
    addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.6, size: rand(4, 8), color, drag: 0.9, type: 'feather' });
  }
}
function updateParticles(dt) {
  for (const p of particles) {
    p.t += dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.drag) { p.vx *= p.drag; p.vy *= p.drag; }
  }
  particles = particles.filter(p => p.t < p.life);
}
function addPopup(x, y, text, color, life, size) {
  popups.push({ x, y, text, color, t: 0, life: life || 1.2, size: size || 18 });
}
function updatePopups(dt) {
  for (const p of popups) p.t += dt;
  popups = popups.filter(p => p.t < p.life);
}

// ==================== HUD ====================
function updateHUD() {
  const remain = Math.max(0, Math.ceil(roundTime - gameTime));
  els.hudTime.textContent = remain;
  els.hudStars.textContent = save.stars;
  if (mode === 'dual') {
    els.hudDualScore.classList.remove('hidden');
    els.hudRound.classList.add('hidden');
    els.hudDualScore.textContent = score1 + ' : ' + score2;
  } else {
    els.hudDualScore.classList.add('hidden');
    els.hudRound.classList.remove('hidden');
    els.hudRound.textContent = '单人射击';
  }
  els.hudCombo.classList.toggle('hidden', combo < 2);
  els.hudComboN.textContent = combo;
}
function togglePause() {
  paused = !paused;
  els.pauseTip.classList.toggle('hidden', !paused);
}// ==================== 绘制 ====================
function drawBackground(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b1438');
  g.addColorStop(0.6, '#14275c');
  g.addColorStop(1, '#0e1a40');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 260 + t * (12 + i * 4)) % (W + 220)) - 110;
    const cy = 60 + i * 80;
    ctx.fillStyle = 'rgba(120,150,220,0.10)';
    ctx.beginPath(); ctx.ellipse(cx, cy, 90 + i * 12, 26, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(10,16,40,0.65)';
  ctx.fillRect(0, GUN_Y - 6, W, H - (GUN_Y - 6));
  ctx.strokeStyle = 'rgba(120,160,255,0.2)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, GUN_Y - 6); ctx.lineTo(W, GUN_Y - 6); ctx.stroke();
  if (mode === 'dual') {
    ctx.strokeStyle = 'rgba(120,160,255,0.25)';
    ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, GUN_Y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(180,200,255,0.5)';
    ctx.font = '12px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('P1', W * 0.25, 22);
    ctx.fillText('P2', W * 0.75, 22);
  }
}
function drawBirdShape(c, x, y, skin, flap, tilt, scale, facing, alpha, sad) {
  c.save();
  c.globalAlpha = alpha === undefined ? 1 : alpha;
  c.translate(x, y);
  c.rotate(tilt);
  c.scale(scale * facing, scale);
  let body = skin.body, belly = skin.belly, wing = skin.wing, accent = skin.accent;
  if (skin.id === 'rainbow') body = 'hsl(' + ((x + y) % 360) + ',85%,62%)';
  c.fillStyle = wing;
  c.beginPath();
  c.moveTo(-16, -6);
  c.quadraticCurveTo(-30, -14 + flap * 3, -28, 0);
  c.quadraticCurveTo(-30, 14 + flap * 3, -16, 6);
  c.closePath(); c.fill();
  c.fillStyle = body;
  c.beginPath(); c.ellipse(0, 0, 20, 16, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = belly;
  c.beginPath(); c.ellipse(2, 6, 13, 9, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = wing;
  c.save(); c.translate(-5, -3); c.rotate(flap * 0.9);
  c.beginPath(); c.ellipse(-7, 2, 12, 8, 0.3, 0, Math.PI * 2); c.fill();
  c.restore();
  c.fillStyle = '#fff';
  c.beginPath(); c.arc(8, -5, 5.5, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#222';
  c.beginPath(); c.arc(9.5, -5, 3, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff';
  c.beginPath(); c.arc(10.8, -6.4, 1.1, 0, Math.PI * 2); c.fill();
  c.fillStyle = accent;
  c.beginPath();
  c.moveTo(16, 0); c.lineTo(28, 4); c.lineTo(16, 8);
  c.closePath(); c.fill();
  if (sad) {
    c.strokeStyle = 'rgba(80,120,255,0.9)';
    c.lineWidth = 1.5;
    c.beginPath(); c.arc(10, 3, 2, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(4, -1); c.lineTo(12, 1); c.stroke();
  }
  c.restore();
}
// ---- 每种小鸟独立造型（宠物/皮肤） ----
function drawPetBird(c, skin, x, y, t, scale, opts) {
  opts = opts || {};
  const s = scale || 1;
  const face = opts.facing === undefined ? 1 : opts.facing;
  const alpha = opts.alpha === undefined ? 1 : opts.alpha;
  const flap = Math.sin(t * 7) * (opts.calm ? 0.16 : 0.3);
  c.save();
  c.globalAlpha = alpha;
  c.translate(x, y);
  c.scale(s * face, s);
  c.rotate(opts.tilt || 0);
  const id = skin.id;
  if (id === 'golden') { c.shadowColor = '#ffd98a'; c.shadowBlur = 18; }
  else if (id === 'phoenix') { c.shadowColor = '#ff8a3d'; c.shadowBlur = 14; }
  if (id === 'sparrow') mdl_sparrow(c, skin, flap, t);
  else if (id === 'canary') mdl_canary(c, skin, flap, t);
  else if (id === 'bluejay') mdl_bluejay(c, skin, flap, t);
  else if (id === 'rainbow') mdl_rainbow(c, skin, flap, t);
  else if (id === 'phoenix') mdl_phoenix(c, skin, flap, t);
  else if (id === 'crystal') mdl_crystal(c, skin, flap, t);
  else mdl_golden(c, skin, flap, t);
  c.shadowBlur = 0;
  if (opts.sad) {
    c.fillStyle = 'rgba(90,140,255,0.9)';
    c.beginPath(); c.ellipse(11, 2, 2, 3, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(90,140,255,0.8)';
    c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(4, -2); c.lineTo(12, 0); c.stroke();
  }
  c.restore();
}
function mdl_sparrow(c, skin, flap, t) {
  c.fillStyle = skin.body;
  c.beginPath(); c.ellipse(-1, 0, 18, 14, 0, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(10, -9, 9, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.wing;
  c.beginPath(); c.moveTo(-16, -3); c.lineTo(-26, -8 + flap * 2); c.lineTo(-16, 5); c.closePath(); c.fill();
  c.save(); c.translate(-4, -2); c.rotate(flap * 0.9);
  c.beginPath(); c.ellipse(-6, 2, 11, 7, 0.3, 0, Math.PI * 2); c.fill();
  c.restore();
  c.fillStyle = skin.belly;
  c.beginPath(); c.ellipse(1, 6, 11, 8, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(12, -10, 4.2, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#222'; c.beginPath(); c.arc(13.2, -10, 2.3, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(14, -11, 0.9, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.accent;
  c.beginPath(); c.moveTo(19, -8); c.lineTo(26, -5); c.lineTo(19, -3); c.closePath(); c.fill();
}
function mdl_canary(c, skin, flap, t) {
  c.fillStyle = skin.body;
  c.beginPath(); c.ellipse(0, 2, 19, 17, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.wing;
  c.beginPath(); c.moveTo(-16, -2); c.lineTo(-25, -6 + flap * 2); c.lineTo(-16, 6); c.closePath(); c.fill();
  c.fillStyle = skin.belly;
  c.beginPath(); c.ellipse(2, 9, 13, 10, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.wing;
  c.save(); c.translate(-4, -1); c.rotate(flap * 0.8);
  c.beginPath(); c.ellipse(-6, 2, 10, 7, 0.3, 0, Math.PI * 2); c.fill();
  c.restore();
  c.strokeStyle = skin.wing; c.lineWidth = 2; c.lineCap = 'round';
  c.beginPath(); c.moveTo(2, -15); c.quadraticCurveTo(0, -22, -4, -24); c.stroke();
  c.beginPath(); c.moveTo(6, -15); c.quadraticCurveTo(6, -22, 3, -25); c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(9, -5, 4.6, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#222'; c.beginPath(); c.arc(10.2, -5, 2.5, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.accent;
  c.beginPath(); c.moveTo(15, -2); c.lineTo(24, 0); c.lineTo(15, 4); c.closePath(); c.fill();
}
function mdl_bluejay(c, skin, flap, t) {
  c.fillStyle = skin.wing;
  c.beginPath(); c.moveTo(-16, -4);
  c.quadraticCurveTo(-34, -16 + flap * 3, -32, 0);
  c.quadraticCurveTo(-34, 16 + flap * 3, -16, 5);
  c.closePath(); c.fill();
  c.fillStyle = skin.body;
  c.beginPath(); c.ellipse(0, 0, 20, 13, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.belly;
  c.beginPath(); c.ellipse(2, 5, 13, 8, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.wing;
  c.save(); c.translate(-5, -2); c.rotate(flap * 0.8);
  c.beginPath(); c.ellipse(-7, 2, 12, 7, 0.3, 0, Math.PI * 2); c.fill();
  c.restore();
  c.fillStyle = skin.wing;
  c.beginPath();
  c.moveTo(-2, -12);
  c.quadraticCurveTo(6, -26, 16, -24);
  c.quadraticCurveTo(8, -20, 12, -11);
  c.closePath(); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(8, -4, 4.4, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#222'; c.beginPath(); c.arc(9.3, -4, 2.4, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.accent;
  c.beginPath(); c.moveTo(18, -1); c.lineTo(29, 1); c.lineTo(18, 5); c.closePath(); c.fill();
}
function mdl_rainbow(c, skin, flap, t) {
  const body = 'hsl(' + ((t * 80) % 360) + ',85%,62%)';
  const wing = 'hsl(' + ((t * 80 + 60) % 360) + ',80%,65%)';
  c.fillStyle = wing;
  c.beginPath(); c.moveTo(-16, -5);
  for (let i = 0; i <= 4; i++) {
    const px = -16 - i * 5, py = -6 + Math.sin(t * 6 + i) * 5;
    c.quadraticCurveTo(px - 2, py + 6, px, py);
  }
  c.closePath(); c.fill();
  c.fillStyle = body;
  c.beginPath(); c.ellipse(0, 0, 19, 15, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath(); c.ellipse(2, 6, 12, 8, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = wing;
  c.save(); c.translate(-5, -2); c.rotate(flap * 0.9);
  c.beginPath(); c.ellipse(-7, 2, 13, 7, 0.3, 0, Math.PI * 2); c.fill();
  c.restore();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(8, -5, 4.6, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#222'; c.beginPath(); c.arc(9.3, -5, 2.4, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.accent;
  c.beginPath(); c.moveTo(17, 0); c.lineTo(27, 3); c.lineTo(17, 6); c.closePath(); c.fill();
  for (let i = 0; i < 4; i++) {
    const a = t * 2 + i * 1.7;
    c.fillStyle = 'rgba(255,255,255,0.7)';
    c.beginPath(); c.arc(Math.cos(a) * 22, Math.sin(a) * 10 - 6, 1.5, 0, Math.PI * 2); c.fill();
  }
}
function mdl_phoenix(c, skin, flap, t) {
  for (let i = 0; i < 3; i++) {
    c.fillStyle = i === 0 ? 'rgba(255,220,120,0.9)' : (i === 1 ? 'rgba(255,140,50,0.8)' : 'rgba(230,70,30,0.6)');
    c.beginPath();
    c.moveTo(-16, -4 + i);
    c.quadraticCurveTo(-34 - i * 6, -12 + Math.sin(t * 14 + i * 2) * 5, -40 - i * 6, 0);
    c.quadraticCurveTo(-34 - i * 6, 12 + Math.sin(t * 14 + i * 2) * 5, -16, 4 - i);
    c.closePath(); c.fill();
  }
  c.fillStyle = skin.body;
  c.beginPath(); c.ellipse(0, 0, 20, 15, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.belly;
  c.beginPath(); c.ellipse(2, 6, 13, 9, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.wing;
  c.save(); c.translate(-4, -3); c.rotate(flap * 0.7);
  c.beginPath(); c.ellipse(-8, 3, 14, 8, 0.3, 0, Math.PI * 2); c.fill();
  c.restore();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(8, -5, 4.8, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#222'; c.beginPath(); c.arc(9.3, -5, 2.5, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.accent;
  c.beginPath(); c.moveTo(18, 0); c.lineTo(29, 3); c.lineTo(18, 7); c.closePath(); c.fill();
}
function mdl_crystal(c, skin, flap, t) {
  c.fillStyle = skin.wing;
  c.beginPath();
  c.moveTo(-16, -4);
  c.lineTo(-30, -14 + flap * 3);
  c.lineTo(-22, 0);
  c.lineTo(-30, 14 + flap * 3);
  c.lineTo(-16, 5);
  c.closePath(); c.fill();
  c.fillStyle = skin.body;
  c.beginPath();
  c.moveTo(0, -18);
  c.lineTo(16, -10);
  c.lineTo(18, 6);
  c.lineTo(6, 16);
  c.lineTo(-12, 12);
  c.lineTo(-16, -6);
  c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.5)';
  c.lineWidth = 1;
  c.beginPath(); c.moveTo(0, -18); c.lineTo(2, 0); c.stroke();
  c.beginPath(); c.moveTo(16, -10); c.lineTo(2, 0); c.stroke();
  c.beginPath(); c.moveTo(18, 6); c.lineTo(2, 0); c.stroke();
  c.fillStyle = skin.wing;
  c.save(); c.translate(-4, -2); c.rotate(flap * 0.6);
  c.beginPath();
  c.moveTo(-4, -8); c.lineTo(-18, -16); c.lineTo(-16, 0); c.lineTo(-8, 6);
  c.closePath(); c.fill();
  c.restore();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(8, -6, 4.4, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#3a3f66'; c.beginPath(); c.arc(9.3, -6, 2.3, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.accent;
  c.beginPath(); c.moveTo(17, 2); c.lineTo(28, 4); c.lineTo(17, 7); c.closePath(); c.fill();
}
function mdl_golden(c, skin, flap, t) {
  c.strokeStyle = '#ffd98a';
  c.lineWidth = 3.5;
  c.beginPath(); c.ellipse(4, -22, 9, 3.4, 0, 0, Math.PI * 2); c.stroke();
  c.fillStyle = skin.body;
  c.beginPath(); c.ellipse(0, 0, 19, 15, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.belly;
  c.beginPath(); c.ellipse(2, 6, 12, 9, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.wing;
  c.save(); c.translate(-6, -4); c.rotate(-0.4 + flap * 0.4);
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-14, -22, -4, -26); c.quadraticCurveTo(4, -18, 2, -8); c.closePath(); c.fill();
  c.restore();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(8, -5, 4.6, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#8a6a00'; c.beginPath(); c.arc(9.3, -5, 2.4, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.accent;
  c.beginPath(); c.moveTo(17, 0); c.lineTo(27, 3); c.lineTo(17, 6); c.closePath(); c.fill();
}
function drawGun(gun, t) {
  const g = getGun(save.gun);
  ctx.save();
  ctx.translate(gun.x, gun.y);
  ctx.rotate(gun.angle);
  ctx.fillStyle = g.body;
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = g.barrel === 'hsl' ? 'hsl(' + ((t * 120) % 360) + ',85%,60%)' : g.barrel;
  ctx.fillRect(8, -5, 34, 10);
  ctx.fillStyle = g.muzzle;
  ctx.fillRect(36, -7, 9, 14);
  ctx.restore();
  ctx.fillStyle = '#2c3a63';
  ctx.beginPath(); ctx.arc(gun.x, gun.y, 22, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(120,160,255,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(gun.x, gun.y, 22, 0, Math.PI * 2); ctx.stroke();
  if (gun.flash > 0) {
    const mx = gun.x + Math.cos(gun.angle) * 44, my = gun.y + Math.sin(gun.angle) * 44;
    const fg = ctx.createRadialGradient(mx, my, 2, mx, my, 24);
    fg.addColorStop(0, 'rgba(255,240,180,0.95)');
    fg.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(mx, my, 24, 0, Math.PI * 2); ctx.fill();
  }
}
function drawGunPreview(c, gun) {
  c.clearRect(0, 0, 240, 140);
  c.fillStyle = 'rgba(255,255,255,0.06)';
  c.beginPath(); c.arc(120, 70, 52, 0, Math.PI * 2); c.fill();
  c.save();
  c.translate(120, 78);
  c.rotate(-0.5);
  c.fillStyle = gun.body;
  c.beginPath(); c.arc(0, 0, 13, 0, Math.PI * 2); c.fill();
  c.fillStyle = gun.barrel === 'hsl' ? '#ff7ac8' : gun.barrel;
  c.fillRect(6, -4, 30, 8);
  c.fillStyle = gun.muzzle;
  c.fillRect(32, -6, 8, 12);
  c.restore();
  c.fillStyle = '#2c3a63';
  c.beginPath(); c.arc(120, 78, 18, 0, Math.PI * 2); c.fill();
}
function drawSkinPreview(c, skin) {
  c.clearRect(0, 0, 240, 140);
  c.fillStyle = 'rgba(255,255,255,0.06)';
  c.beginPath(); c.arc(120, 70, 52, 0, Math.PI * 2); c.fill();
  drawPetBird(c, skin, 120, 74, 0.8, 1.5, {});
}
function drawTargetBird(b, t) {
  drawBirdShape(ctx, b.x, b.y, { id: 'target', body: b.body, belly: '#fff', wing: b.wing, accent: '#222' }, Math.sin(b.flapT * 8), clamp(b.vx / 300, -1, 1) * 0.2, b.r / 16, b.vx < 0 ? 1 : -1, 1, false);
}
function drawBullets() {
  for (const b of bullets) {
    ctx.save();
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}
function drawParticles() {
  for (const p of particles) {
    const a = Math.max(0, 1 - p.t / p.life);
    ctx.globalAlpha = a;
    ctx.globalCompositeOperation = p.blend === 'add' ? 'lighter' : 'source-over';
    ctx.fillStyle = p.color;
    if (p.type === 'feather') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.t * 8);
      ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}
function drawPopups() {
  for (const p of popups) {
    const k = p.t / p.life;
    const a = k < 0.15 ? k / 0.15 : Math.max(0, 1 - (k - 0.15) / 0.85);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.font = '900 ' + p.size + 'px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.text, p.x, p.y - k * 40);
  }
  ctx.globalAlpha = 1;
}

// ==================== 主循环 ====================
function update(dt, t) {
  if (screen !== 'playing') {
    menuT += dt;
    updateParticles(dt);
    updatePopups(dt);
    return;
  }
  if (paused) return;
  if (countdown > 0) {
    countdownAcc += dt;
    if (countdownAcc >= 1) {
      countdownAcc -= 1;
      countdown--;
      if (countdown > 0) { addPopup(W / 2, H * 0.4, String(countdown), '#ffffff', 0.9, 46); sound('ui'); }
      else { addPopup(W / 2, H * 0.4, 'GO!', '#7ce8ff', 0.9, 46); sound('win'); }
    }
    updateParticles(dt);
    updatePopups(dt);
    return;
  }
  gameTime += dt;
  for (const gun of guns) updateGun(gun, dt);
  updateBirds(dt);
  updateBullets(dt);
  updateParticles(dt);
  updatePopups(dt);
  if (gameTime >= roundTime) endGame();
  if (Math.random() < 0.2) updateHUD();
}
function draw(t) {
  drawBackground(t);
  if (screen === 'playing' || screen === 'gameover') {
    for (const b of birds) drawTargetBird(b, t);
    drawBullets();
    for (const gun of guns) drawGun(gun, t);
  } else if (screen === 'menu') {
    drawPetBird(ctx, getSkin(save.selectedSkin), W * 0.3 + Math.sin(t * 0.4) * 60, H * 0.3, t, 1, { facing: 1, alpha: 0.85, calm: true });
    drawPetBird(ctx, getSkin('canary'), W * 0.7 + Math.cos(t * 0.3) * 60, H * 0.55, t, 1, { facing: -1, alpha: 0.7, calm: true });
  }
  drawParticles();
  drawPopups();
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  if (screen === 'menu') drawPetAvatar(t);
  if (screen === 'pet') drawPetShape(t);
  if (screen === 'preview') drawPreviewBird(t);
}

// ==================== 小鸟大图预览 ====================
function openPreview(idx) {
  previewIdx = ((idx % SKINS.length) + SKINS.length) % SKINS.length;
  const skin = SKINS[previewIdx];
  els.pvName.textContent = skin.name;
  let state;
  if (save.ownedSkins.includes(skin.id)) state = '✅ 已拥有';
  else if (save.dualRounds >= skin.dual) state = '⭐ 价格 ' + skin.price + ' 星';
  else state = '🔒 需双人游玩 ' + skin.dual + ' 次解锁';
  els.pvDesc.textContent = skin.desc + '｜' + state;
  showScreen('preview');
}

// ==================== 按钮 ====================
function wireBtnClick(el, fn) { if (el) el.addEventListener('click', () => { ensureAudio(); fn(); }); }
wireBtnClick(els.btnSingle, () => { sound('ui'); startGame('single'); });
wireBtnClick(els.btnDual, () => { sound('ui'); startGame('dual'); });
wireBtnClick(els.btnGunlib, () => { sound('ui'); renderGunLib(); showScreen('gunlib'); });
wireBtnClick(els.btnExchange, () => { sound('ui'); renderExchange(); showScreen('exchange'); });
wireBtnClick(els.btnPet, () => { sound('ui'); renderPet(); showScreen('pet'); });
wireBtnClick(els.btnShop, () => { sound('ui'); renderShop(); showScreen('shop'); });
wireBtnClick(els.btnCollection, () => { location.href = '../'; });
wireBtnClick(els.btnGoCollection, () => { location.href = '../'; });
wireBtnClick(els.btnGunlibBack, () => { sound('ui'); showScreen('menu'); updateStarDisplay(); });
wireBtnClick(els.btnExBack, () => { sound('ui'); showScreen('menu'); updateStarDisplay(); });
wireBtnClick(els.btnPetBack, () => { sound('ui'); showScreen('menu'); updateStarDisplay(); });
wireBtnClick(els.btnShopBack, () => { sound('ui'); showScreen('menu'); updateStarDisplay(); });
wireBtnClick(els.btnFeed, () => {
  const p = save.pet;
  const t = todayStr();
  if (!p.owned || p.lastFeed === t) return;
  p.lastFeed = t;
  p.hunger = clamp(p.hunger + 25, 0, 100);
  persist();
  sound('star');
  addPopup(W / 2, H * 0.35, '🍗 真香！', '#ffd24a', 1.2, 20);
  renderPet();
});
wireBtnClick(els.btnPlay, () => {
  const p = save.pet;
  const t = todayStr();
  if (!p.owned || p.lastPlay === t) return;
  p.lastPlay = t;
  p.affection = clamp(p.affection + 15, 0, 100);
  persist();
  sound('win');
  addPopup(W / 2, H * 0.35, '🎾 玩得真开心！', '#ff9db8', 1.2, 20);
  renderPet();
});
wireBtnClick(els.menuStar, () => {
  sound('ui');
  if (save.stars >= RED_STAR_AT) { renderExchange(); showScreen('exchange'); }
  else addPopup(W / 2, H * 0.45, '还需要 ' + (RED_STAR_AT - save.stars) + ' 颗星星', '#ff6b6b', 1.4, 18);
});
wireBtnClick(els.btnAgain, () => { sound('ui'); startGame(mode); });
wireBtnClick(els.btnPvPrev, () => { sound('ui'); openPreview(previewIdx - 1); });
wireBtnClick(els.btnPvNext, () => { sound('ui'); openPreview(previewIdx + 1); });
wireBtnClick(els.btnPvClose, () => { sound('ui'); showScreen('shop'); renderShop(); });
wireBtnClick(els.btnGomenu, () => { sound('ui'); showScreen('menu'); updateStarDisplay(); });

// ==================== 启动 ====================
updateStarDisplay();
showScreen('menu');
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  update(dt, t);
  draw(t);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// 调试钩子
if (typeof window !== 'undefined' && window.__SB_DEBUG__) {
  window.__SB__ = {
    get save() { return save; },
    get mode() { return mode; },
    get screen() { return screen; },
    get guns() { return guns; },
    get birds() { return birds; },
    get bullets() { return bullets; },
    get score1() { return score1; },
    get score2() { return score2; },
    get roundStars() { return roundStars; },
    get combo() { return combo; },
    startGame, endGame, addStars, renderShop, renderExchange, renderGunLib, renderPet, updateHUD
  };
}
})();