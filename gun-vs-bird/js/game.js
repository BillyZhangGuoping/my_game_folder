/* =========================================================
   枪 VS 鸟 · 核心游戏逻辑
   单人模式：枪自动瞄准射击，玩家控制小鸟躲避
   双人模式：P1 控制枪（鼠标/键盘），P2 控制鸟（方向键）
   星星系统 + 皮肤商店（10/15/20/25/30/35 星）
   ========================================================= */
(() => {
'use strict';

// ==================== Canvas ====================
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = GAME_W, H = GAME_H;
canvas.width = W; canvas.height = H;

function resizeCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = (W * scale) + 'px';
  canvas.style.height = (H * scale) + 'px';
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ==================== 存档 ====================
const SAVE_KEY = 'gunvsbird_save_v1';
function defaultSave() {
  return { stars: 0, owned: ['classic'], equipped: 'classic', muted: false, bestTime: 0, bestDodges: 0 };
}
let save = loadSave();
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return Object.assign(defaultSave(), JSON.parse(raw));
  } catch (e) { /* ignore */ }
  return defaultSave();
}
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ }
}

// ==================== DOM ====================
const $ = id => document.getElementById(id);
const els = {
  hud: $('hud'), hearts: $('hearts'),
  hudTime: $('hud-time'), hudLevel: $('hud-level'), hudStars: $('hud-stars'),
  nextTime: $('hud-next-time'), nextDodge: $('hud-next-dodge'),
  barTime: $('bar-time'), barDodge: $('bar-dodge'),
  combo: $('hud-combo'), comboN: $('hud-combo-n'), pauseTip: $('pause-tip'),
  menu: $('menu'), menuStars: $('menu-stars'), menuBest: $('menu-best'),
  shop: $('shop'), shopStars: $('shop-stars'), skinGrid: $('skin-grid'),
  help: $('help'),
  gameover: $('gameover'), goTitle: $('go-title'),
  goTime: $('go-time'), goDodge: $('go-dodge'), goCombo: $('go-combo'), goStars: $('go-stars'), goNewbest: $('go-newbest'),
  btnSingle: $('btn-single'), btnDual: $('btn-dual'), btnShop: $('btn-shop'), btnHelp: $('btn-help'), btnCollection: $('btn-collection'),
  btnShopBack: $('btn-shop-back'), btnHelpBack: $('btn-help-back'), btnReset: $('btn-reset'),
  btnRetry: $('btn-retry'), btnGoMenu: $('btn-gomenu'), btnMute: $('btn-mute'),
  touchControls: $('touch-controls'), dpadTop: $('dpad-top'), dpadBottom: $('dpad-bottom'), fireBtn: $('fire-btn')
};

// ==================== 工具函数 ====================
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);
function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function angLerp(a, b, t) { return a + angDiff(b, a) * t; }
function formatTime(s) {
  const m = Math.floor(s / 60), ss = Math.floor(s % 60);
  return String(m).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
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

const mouse = { x: W / 2, y: 100, down: false };
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * (W / r.width);
  mouse.y = (e.clientY - r.top) * (H / r.height);
});
canvas.addEventListener('mousedown', (e) => { if (e.button === 0) mouse.down = true; });
window.addEventListener('mouseup', (e) => { if (e.button === 0) mouse.down = false; });

window.addEventListener('blur', () => { if (screen === 'playing') togglePause(); });
window.addEventListener('pointerdown', () => AudioSys.unlock(), { once: true });

// —— 触屏支持（iPad / 手机）——
function touchToCanvas(cx, cy) {
  const r = canvas.getBoundingClientRect();
  return { x: (cx - r.left) * (W / r.width), y: (cy - r.top) * (H / r.height) };
}
function startBirdDrag(id, p) {
  birdPointer = id;
  birdOffsetX = bird.x - p.x;
  birdOffsetY = bird.y - p.y;
  bird.tx = bird.x;
  bird.ty = bird.y;
}
canvas.addEventListener('touchstart', (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    const p = touchToCanvas(t.clientX, t.clientY);
    touchPoints.set(t.identifier, { x: p.x, y: p.y });
    if (screen !== 'playing') continue;
    if (mode !== 'dual' && birdPointer === null) {
      // 单人：触摸拖动小鸟（备用，主用虚拟方向键）
      startBirdDrag(t.identifier, p);
    }
  }
  AudioSys.unlock();
}, { passive: false });
canvas.addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    const p = touchToCanvas(t.clientX, t.clientY);
    const rec = touchPoints.get(t.identifier);
    if (rec) { rec.x = p.x; rec.y = p.y; }
    if (t.identifier === birdPointer) {
      const m = BIRD_CFG.radius + 6;
      bird.tx = clamp(p.x + birdOffsetX, m, W - m);
      bird.ty = clamp(p.y + birdOffsetY, m, GUN_CFG.y - BIRD_CFG.radius - 16);
    } else if (t.identifier === gunPointer) {
      gunTouch = { x: p.x, y: p.y };
    }
  }
}, { passive: false });
function endTouch(e) {
  e.preventDefault();
  for (const t of e.changedTouches) {
    touchPoints.delete(t.identifier);
    if (t.identifier === birdPointer) { birdPointer = null; }
    if (t.identifier === gunPointer) { gunPointer = null; gunTouch = null; }
  }
}
canvas.addEventListener('touchend', endTouch);
canvas.addEventListener('touchcancel', endTouch);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// ==================== 虚拟按键（iPad / 触屏） ====================
const isTouch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
const vkeys = { left: false, right: false, up: false, down: false };   // 小鸟方向
const gkeys = { left: false, right: false };                            // 枪瞄准方向
let vFire = false;                                                      // 射击按钮
const activePointers = new Set();
let ghostGuardUntil = 0;
document.addEventListener('click', (e) => {
  if (performance.now() < ghostGuardUntil) { e.stopPropagation(); e.preventDefault(); }
}, true);
if (isTouch && document.body) document.body.classList.add('touch-mode');

function wireDpad(el, target) {
  if (!el) return;
  let pid = null;
  function update(e) {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const dx = e.clientX - cx, dy = e.clientY - cy;
    const th = Math.min(r.width, r.height) * 0.2;
    target.left = dx < -th;
    target.right = dx > th;
    target.up = dy < -th;
    target.down = dy > th;
  }
  function release(e) {
    if (pid === e.pointerId) {
      pid = null;
      activePointers.delete(e.pointerId);
      target.left = target.right = target.up = target.down = false;
    }
  }
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pid = e.pointerId;
    activePointers.add(e.pointerId);
    if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
    update(e);
  });
  el.addEventListener('pointermove', (e) => { if (pid === e.pointerId) update(e); });
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
}

// 顶部方向键：两种模式都控制小鸟（靠近鸟）
wireDpad(els.dpadTop, vkeys);

// 底部方向键：双人=旋转枪瞄准（靠近枪）；单人=也控制小鸟
if (els.dpadBottom) {
  let pid = null;
  function bUpdate(e) {
    const r = els.dpadBottom.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const dx = e.clientX - cx, dy = e.clientY - cy;
    const th = Math.min(r.width, r.height) * 0.2;
    const l = dx < -th, rt = dx > th, u = dy < -th, d = dy > th;
    if (mode === 'dual') { gkeys.left = l; gkeys.right = rt; }
    else { vkeys.left = l; vkeys.right = rt; vkeys.up = u; vkeys.down = d; }
  }
  function bRelease(e) {
    if (pid === e.pointerId) {
      pid = null;
      activePointers.delete(e.pointerId);
      gkeys.left = gkeys.right = false;
      vkeys.left = vkeys.right = vkeys.up = vkeys.down = false;
    }
  }
  els.dpadBottom.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pid = e.pointerId;
    activePointers.add(e.pointerId);
    if (els.dpadBottom.setPointerCapture) els.dpadBottom.setPointerCapture(e.pointerId);
    bUpdate(e);
  });
  els.dpadBottom.addEventListener('pointermove', (e) => { if (pid === e.pointerId) bUpdate(e); });
  els.dpadBottom.addEventListener('pointerup', bRelease);
  els.dpadBottom.addEventListener('pointercancel', bRelease);
}

// 射击按钮：双人模式按住开火
if (els.fireBtn) {
  els.fireBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); activePointers.add(e.pointerId); vFire = true; });
  els.fireBtn.addEventListener('pointerup', (e) => { activePointers.delete(e.pointerId); vFire = false; });
  els.fireBtn.addEventListener('pointercancel', (e) => { activePointers.delete(e.pointerId); vFire = false; });
  els.fireBtn.addEventListener('pointerleave', () => { vFire = false; });
}

function releaseInputState() {
  const ctrls = [els.dpadTop, els.dpadBottom, els.fireBtn];
  for (const el of ctrls) {
    if (!el) continue;
    for (const id of activePointers) {
      if (el.hasPointerCapture && el.hasPointerCapture(id)) {
        try { el.releasePointerCapture(id); } catch (err) { /* ignore */ }
      }
    }
  }
  activePointers.clear();
  vkeys.left = vkeys.right = vkeys.up = vkeys.down = false;
  gkeys.left = gkeys.right = false;
  vFire = false;
  ghostGuardUntil = performance.now() + 300;
}
function updateTouchControls() {
  if (!els.touchControls) return;
  const show = isTouch && screen === 'playing';
  if (!show) releaseInputState();
  els.touchControls.classList.toggle('hidden', !show);
  if (els.fireBtn) els.fireBtn.classList.toggle('hidden', !(show && mode === 'dual'));
  layoutTouchControls();
}
function layoutTouchControls() {
  if (!isTouch) return;
  const cr = canvas.getBoundingClientRect();
  const bottomSpace = window.innerHeight - cr.bottom;
  const topSpace = cr.top;
  const d = els.dpadTop, b = els.dpadBottom, f = els.fireBtn;
  if (d) { d.style.left = '18px'; d.style.bottom = 'auto'; d.style.top = (topSpace >= 150 ? 12 : 64) + 'px'; }
  if (b) { b.style.left = '18px'; b.style.top = 'auto'; b.style.bottom = (bottomSpace >= 190 ? 18 : 78) + 'px'; }
  if (f) { f.style.right = '22px'; f.style.bottom = (bottomSpace >= 190 ? 26 : 84) + 'px'; }
}
window.addEventListener('resize', () => { if (isTouch) layoutTouchControls(); });
window.addEventListener('orientationchange', () => { if (isTouch) layoutTouchControls(); });

// ==================== 游戏状态 ====================
let screen = 'menu';
let mode = 'single';           // 'single' | 'dual'
let gameTime = 0, level = 1;
let hp = 3, dodges = 0, combo = 0, maxCombo = 0, comboAge = 0;
let nextTimeStar, nextDodgeStar;
let starGainedThisRound = 0;
let countdown = 3, countdownAcc = 0, running = false;
let paused = false;
let shake = 0, hudAcc = 0;
let bullets = [], particles = [], popups = [];

let bird = { x: W/2, y: H*0.32, vx: 0, vy: 0, facing: 1, invincible: 0, flapT: 0, tx: W/2, ty: H*0.32 };
let gun = { angle: -Math.PI/2, cooldown: 0, flash: 0, windup: 0, aiErr: 0, aiErrT: 0, charge: 0 };
let demoBird = { t: 0 };

// 触屏输入（iPad / 手机）
const touchPoints = new Map();   // identifier -> {x, y}
let birdPointer = null;          // 控制小鸟的触点 id
let gunPointer = null;           // 双人模式控制枪的触点 id
let gunTouch = null;             // 枪瞄准点
let birdOffsetX = 0, birdOffsetY = 0;

function currentSkin() { return SKINS.find(s => s.id === save.equipped) || SKINS[0]; }

// ==================== 界面切换 ====================
function showScreen(name) {
  screen = name;
  els.menu.classList.toggle('hidden', name !== 'menu');
  els.shop.classList.toggle('hidden', name !== 'shop');
  els.help.classList.toggle('hidden', name !== 'help');
  els.gameover.classList.toggle('hidden', name !== 'gameover');
  els.hud.classList.toggle('hidden', name !== 'playing');
  if (name === 'playing') els.pauseTip.classList.add('hidden');
  updateTouchControls();
}

function updateStarDisplays() {
  els.menuStars.textContent = save.stars;
  els.shopStars.textContent = save.stars;
  els.hudStars.textContent = save.stars;
  els.menuBest.textContent = formatTime(save.bestTime) + ' · 躲避 ' + save.bestDodges + ' 次';
}

// ==================== 开始 / 结束 ====================
function startGame(m) {
  mode = m;
  releaseInputState();
  gameTime = 0; level = 1;
  hp = BIRD_CFG.startHP;
  dodges = 0; combo = 0; maxCombo = 0; comboAge = 0;
  starGainedThisRound = 0;
  nextTimeStar = STAR.secondsPerStar;
  nextDodgeStar = STAR.dodgesPerStar;
  countdown = 3; countdownAcc = 0; running = false;
  paused = false; shake = 0;
  bullets = []; particles = []; popups = [];
  bird = { x: W/2, y: H*0.32, vx: 0, vy: 0, facing: 1, invincible: 0, flapT: 0, tx: W/2, ty: H*0.32 };
  gun = { angle: -Math.PI/2, cooldown: 0, flash: 0, windup: 0, aiErr: 0, aiErrT: 0, charge: 0 };
  touchPoints.clear();
  birdPointer = null; gunPointer = null; gunTouch = null;
  vkeys.left = vkeys.right = vkeys.up = vkeys.down = false;
  gkeys.left = gkeys.right = false;
  vFire = false;
  showScreen('playing');
  updateHUD();
  addPopup(W/2, H*0.5, m === 'dual' ? 'P1 底部方向键+射击按钮 · P2 顶部方向键' : '用方向键控制小鸟躲避！', '#cfe0ff', 2.0, 17);
}

function gameOver() {
  AudioSys.over();
  const isNewBest = Math.floor(gameTime) > save.bestTime;
  save.bestTime = Math.max(save.bestTime, Math.floor(gameTime));
  save.bestDodges = Math.max(save.bestDodges, dodges);
  persist();

  els.goTitle.textContent = mode === 'dual' ? '🏆 枪手获胜！小鸟阵亡' : '💥 小鸟被击中了！';
  els.goTime.textContent = formatTime(gameTime);
  els.goDodge.textContent = dodges;
  els.goCombo.textContent = maxCombo;
  els.goStars.textContent = '+' + starGainedThisRound;
  els.goNewbest.classList.toggle('hidden', !isNewBest);
  showScreen('gameover');
}

// ==================== 难度 ====================
function fireInterval() {
  return Math.max(DIFF.fireIntervalMin, DIFF.fireIntervalBase - (level - 1) * DIFF.fireIntervalStep);
}
function bulletSpeed() {
  return Math.min(DIFF.bulletSpeedMax, DIFF.bulletBaseSpeed + (level - 1) * DIFF.bulletSpeedPerLevel);
}
function aiError() {
  return Math.max(DIFF.aiErrorMin, DIFF.aiErrorBase - (level - 1) * DIFF.aiErrorStep);
}

function onLevelUp() {
  AudioSys.levelup();
  addPopup(W/2, H*0.4, '⚡ 等级 ' + level + '！子弹更快了', '#7ce8ff', 1.8, 22);
  updateHUD();
}

// ==================== 星星 ====================
function addStars(n) {
  save.stars += n;
  starGainedThisRound += n;
  persist();
  updateStarDisplays();
}
function checkTimeStar() {
  if (gameTime >= nextTimeStar) {
    nextTimeStar += STAR.secondsPerStar;
    addStars(1);
    AudioSys.star();
    addPopup(W/2, 86, '+1 ⭐', '#ffd24a', 1.6, 26);
    spawnStarBurst(W/2, 86);
    updateHUD();
  }
}
function checkDodgeStar() {
  if (dodges >= nextDodgeStar) {
    nextDodgeStar += STAR.dodgesPerStar;
    addStars(1);
    AudioSys.star();
    addPopup(W/2, 116, '+1 ⭐ 躲避达人！', '#ffd24a', 1.6, 22);
    spawnStarBurst(W/2, 116);
    updateHUD();
  }
}

// ==================== 小鸟 ====================
function updateBird(dt) {
  let ax = 0, ay = 0;
  if (birdPointer !== null) {
    // 触屏：朝目标点移动
    const dx = bird.tx - bird.x, dy = bird.ty - bird.y;
    const d = Math.hypot(dx, dy);
    if (d > 8) {
      const k = clamp(d / 90, 0, 1);
      ax = (dx / d) * k;
      ay = (dy / d) * k;
    }
  } else {
    // 键盘
    if (keys['arrowleft'] || keys['a'] || vkeys.left) ax -= 1;
    if (keys['arrowright'] || keys['d'] || vkeys.right) ax += 1;
    if (keys['arrowup'] || keys['w'] || vkeys.up) ay -= 1;
    if (keys['arrowdown'] || keys['s'] || vkeys.down) ay += 1;
    const len = Math.hypot(ax, ay);
    if (len > 0) { ax /= len; ay /= len; }
  }

  bird.vx += ax * BIRD_CFG.accel * dt;
  bird.vy += ay * BIRD_CFG.accel * dt;
  bird.vx *= BIRD_CFG.friction;
  bird.vy *= BIRD_CFG.friction;
  const spd = Math.hypot(bird.vx, bird.vy);
  if (spd > BIRD_CFG.maxSpeed) { bird.vx *= BIRD_CFG.maxSpeed / spd; bird.vy *= BIRD_CFG.maxSpeed / spd; }

  bird.x += bird.vx * dt;
  bird.y += bird.vy * dt;

  const m = BIRD_CFG.radius + 6;
  bird.x = clamp(bird.x, m, W - m);
  bird.y = clamp(bird.y, m, GUN_CFG.y - BIRD_CFG.radius - 16);
  if (bird.x <= m || bird.x >= W - m) bird.vx = 0;
  if (bird.y <= m) bird.vy = 0;

  if (Math.abs(bird.vx) > 8) bird.facing = bird.vx > 0 ? 1 : -1;
  bird.invincible = Math.max(0, bird.invincible - dt);
  bird.flapT += dt;
}

// ==================== 枪 ====================
function muzzlePos() {
  return {
    x: GUN_CFG.x + Math.cos(gun.angle) * GUN_CFG.barrel,
    y: GUN_CFG.y - 14 + Math.sin(gun.angle) * GUN_CFG.barrel
  };
}
function predictedAngle() {
  const m = muzzlePos();
  const d = Math.hypot(bird.x - m.x, bird.y - m.y);
  const tt = d / Math.max(1, bulletSpeed());
  let px = bird.x + bird.vx * tt;
  let py = bird.y + bird.vy * tt;
  px = clamp(px, 30, W - 30);
  py = clamp(py, 30, GUN_CFG.y - 70);
  return Math.atan2(py - m.y, px - m.x);
}

function fireBullet() {
  const m = muzzlePos();
  const speed = bulletSpeed();
  bullets.push({
    x: m.x, y: m.y,
    vx: Math.cos(gun.angle) * speed,
    vy: Math.sin(gun.angle) * speed,
    r: 6, dead: false
  });
  gun.flash = 0.08;
  gun.cooldown = 0.06;
  AudioSys.shoot();
  spawnMuzzle(m.x, m.y, gun.angle);
}

function updateGun(dt) {
  gun.flash = Math.max(0, gun.flash - dt);
  gun.cooldown -= dt;
  gun.charge = 0;

  if (mode === 'dual') {
    // 双人：底部方向键旋转枪瞄准，射击按钮 / 空格 / 鼠标开火
    if (gkeys.left) gun.angle -= GUN_CFG.turnSpeed * dt;
    if (gkeys.right) gun.angle += GUN_CFG.turnSpeed * dt;
    const dxm = mouse.x - GUN_CFG.x, dym = mouse.y - GUN_CFG.y;
    const mouseFar = Math.hypot(dxm, dym) > 40;
    if (mouseFar) gun.angle = angLerp(gun.angle, Math.atan2(dym, dxm), Math.min(1, dt * 14));
    if ((vFire || mouse.down || keys[' ']) && gun.cooldown <= 0) fireBullet();
  } else {
    // 单人：AI 瞄准（带误差，随等级变准）+ 自动射击
    gun.aiErrT -= dt;
    if (gun.aiErrT <= 0) {
      gun.aiErrT = rand(0.3, 0.55);
      gun.aiErr = (Math.random() * 2 - 1) * aiError();
    }
    const desired = predictedAngle() + gun.aiErr;
    gun.angle = angLerp(gun.angle, desired, Math.min(1, dt * 3.0));
    gun.windup += dt;
    const interval = fireInterval();
    if (gun.windup >= interval) {
      if (Math.abs(angDiff(gun.angle, desired)) < 0.14) {
        fireBullet();
        gun.windup = interval * rand(0.35, 0.6);
      } else {
        gun.windup = Math.min(gun.windup, interval);
      }
    }
    gun.charge = clamp(gun.windup / interval, 0, 1);
  }
  // 角度规整到 [-PI, PI]，避免持续旋转导致数值无限增长
  gun.angle = ((gun.angle + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
}

// ==================== 子弹 ====================
function updateBullets(dt) {
  for (const b of bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (Math.random() < dt * 40) {
      addParticle({ x: b.x, y: b.y, vx: -b.vx * 0.05, vy: -b.vy * 0.05, t: 0, maxLife: 0.25, size: 4, color: '#ffd76a', alpha: 0.8, drag: 0.9, blend: 'add' });
    }
    if (!b.dead && bird.invincible <= 0) {
      const dx = b.x - bird.x, dy = b.y - bird.y;
      const rr = b.r + BIRD_CFG.hitRadius;
      if (dx * dx + dy * dy < rr * rr) { b.dead = true; onHitBird(b); }
    }
    if (!b.dead && (b.x < -30 || b.x > W + 30 || b.y < -30 || b.y > H + 30)) {
      b.dead = true; onBulletDodged(b);
    }
  }
  bullets = bullets.filter(b => !b.dead);
}

function onHitBird() {
  hp--;
  combo = 0; comboAge = 0;
  bird.invincible = BIRD_CFG.invincibleTime;
  shake = 0.4;
  AudioSys.hit();
  spawnHitFx(bird.x, bird.y);
  addPopup(bird.x, bird.y - 30, '💥 哎哟！', '#ff6b6b', 1.1, 20);
  updateHUD();
  if (hp <= 0) gameOver();
}

function onBulletDodged() {
  dodges++;
  combo++;
  maxCombo = Math.max(maxCombo, combo);
  comboAge = 0;
  if (combo > 0 && combo % 5 === 0) AudioSys.combo(combo);
  checkDodgeStar();
  updateHUD();
}

// ==================== 粒子 / 弹字 ====================
function addParticle(p) { particles.push(p); }

function spawnMuzzle(x, y, ang) {
  for (let i = 0; i < 6; i++) {
    const a = ang + rand(-0.5, 0.5);
    const sp = rand(120, 300);
    addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, maxLife: 0.18, size: rand(3, 6), color: Math.random() < 0.5 ? '#ffd76a' : '#fff2c0', alpha: 1, blend: 'add' });
  }
}
function spawnHitFx(x, y) {
  const skin = currentSkin();
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = rand(60, 200);
    addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, t: 0, maxLife: 0.7, size: rand(4, 8), color: Math.random() < 0.5 ? skin.body : skin.wing, alpha: 1, gravity: 260, type: 'feather', rot: Math.random() * 6, vrot: rand(-8, 8) });
  }
  for (let i = 0; i < 8; i++) {
    addParticle({ x, y, vx: rand(-80, 80), vy: rand(-80, 80), t: 0, maxLife: 0.5, size: rand(8, 16), color: '#ffffff', alpha: 0.6, drag: 0.9 });
  }
}
function spawnStarBurst(x, y) {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const sp = rand(90, 180);
    addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, t: 0, maxLife: 0.7, size: 11, color: '#ffd24a', alpha: 1, drag: 0.92, type: 'star', rot: 0, vrot: 4, blend: 'add' });
  }
}
function updateBirdSpecials(dt, t) {
  const skin = currentSkin();
  if (skin.special === 'flame') {
    if (Math.random() < dt * 34) {
      addParticle({ x: bird.x - bird.facing * 20 + rand(-4, 4), y: bird.y + 2, vx: rand(-20, 20), vy: rand(-80, -30), t: 0, maxLife: rand(0.4, 0.7), size: rand(5, 9), color: Math.random() < 0.5 ? '#ff9d3d' : '#ff5a2a', alpha: 0.9, drag: 0.96, blend: 'add' });
    }
  } else if (skin.special === 'glow') {
    if (Math.random() < dt * 8) {
      addParticle({ x: bird.x + rand(-20, 20), y: bird.y + rand(-20, 20), vx: rand(-10, 10), vy: rand(-30, -10), t: 0, maxLife: 0.6, size: 3, color: skin.accent, alpha: 0.8, blend: 'add' });
    }
  } else if (skin.special === 'rainbow') {
    if (Math.random() < dt * 10) {
      addParticle({ x: bird.x + rand(-16, 16), y: bird.y + rand(-16, 16), vx: 0, vy: -16, t: 0, maxLife: 0.5, size: 3, color: 'hsl(' + ((t * 70 + Math.random() * 40) % 360) + ',90%,70%)', alpha: 0.7, blend: 'add' });
    }
  }
}

function updateParticles(dt) {
  for (const p of particles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.gravity) p.vy += p.gravity * dt;
    if (p.drag) { p.vx *= p.drag; p.vy *= p.drag; }
    if (p.vrot) p.rot += p.vrot * dt;
  }
  particles = particles.filter(p => p.t < p.maxLife);
}
function addPopup(x, y, text, color, life, size) {
  popups.push({ x, y, text, color, t: 0, life: life || 1.2, size: size || 20 });
}
function updatePopups(dt) {
  for (const p of popups) p.t += dt;
  popups = popups.filter(p => p.t < p.life);
}

// ==================== HUD ====================
function updateHUD() {
  els.hudTime.textContent = formatTime(gameTime);
  els.hudLevel.textContent = 'Lv.' + level;
  els.hudStars.textContent = save.stars;
  let h = '';
  for (let i = 0; i < BIRD_CFG.startHP; i++) h += '<span class="heart' + (i < hp ? '' : ' lost') + '">❤️</span>';
  els.hearts.innerHTML = h;

  const remainTime = Math.max(0, nextTimeStar - gameTime);
  els.nextTime.textContent = Math.max(0, Math.ceil(remainTime));
  els.barTime.style.width = (clamp(1 - remainTime / STAR.secondsPerStar, 0, 1) * 100) + '%';

  const remainDodge = Math.max(0, nextDodgeStar - dodges);
  els.nextDodge.textContent = Math.max(0, Math.ceil(remainDodge));
  els.barDodge.style.width = (clamp(1 - remainDodge / STAR.dodgesPerStar, 0, 1) * 100) + '%';

  els.combo.classList.toggle('hidden', combo < 2);
  els.comboN.textContent = combo;
}

function togglePause() {
  paused = !paused;
  els.pauseTip.classList.toggle('hidden', !paused);
}

// ==================== 主循环：更新 ====================
function update(dt, t) {
  if (screen === 'menu') {
    demoBird.t += dt;
    updateParticles(dt);
    updatePopups(dt);
    return;
  }
  if (screen !== 'playing') {
    updateParticles(dt);
    updatePopups(dt);
    return;
  }
  if (paused) return;

  // 倒计时
  if (countdown > 0) {
    countdownAcc += dt;
    updateBird(dt);
    if (countdownAcc >= 1) {
      countdownAcc -= 1;
      countdown--;
      if (countdown > 0) { addPopup(W/2, H*0.42, String(countdown), '#ffffff', 0.9, 48); AudioSys.ui(); }
      else { addPopup(W/2, H*0.42, 'GO!', '#7ce8ff', 0.9, 48); AudioSys.levelup(); running = true; }
    }
    updateParticles(dt);
    updatePopups(dt);
    return;
  }

  gameTime += dt;
  checkTimeStar();
  const nl = Math.floor(gameTime / DIFF.levelDuration) + 1;
  if (nl > level) { level = nl; onLevelUp(); }

  if (combo > 0) {
    comboAge += dt;
    if (comboAge > 3) { combo = 0; updateHUD(); }
  }

  updateBird(dt);
  updateGun(dt);
  updateBullets(dt);
  updateBirdSpecials(dt, t);
  updateParticles(dt);
  updatePopups(dt);

  hudAcc += dt;
  if (hudAcc >= 0.1) { hudAcc = 0; updateHUD(); }
}

// ==================== 绘制：背景 ====================
const bgStars = [];
for (let i = 0; i < 60; i++) {
  bgStars.push({ x: Math.random() * W, y: Math.random() * (H - 40), r: rand(0.6, 1.8), ph: Math.random() * Math.PI * 2, sp: rand(1, 3) });
}
const bgClouds = [
  { x: 130, y: 120, r: 60, sp: 6 }, { x: 720, y: 190, r: 46, sp: 9 }, { x: 430, y: 260, r: 34, sp: 12 }
];

function drawBackground(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a1130');
  g.addColorStop(0.65, '#12224f');
  g.addColorStop(1, '#101a3e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // 星星闪烁
  for (const s of bgStars) {
    const a = 0.35 + 0.55 * Math.abs(Math.sin(t * s.sp + s.ph));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfe0ff';
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;

  // 月亮
  const mg = ctx.createRadialGradient(W - 130, 96, 8, W - 130, 96, 70);
  mg.addColorStop(0, 'rgba(255,244,214,0.9)');
  mg.addColorStop(0.4, 'rgba(255,235,190,0.35)');
  mg.addColorStop(1, 'rgba(255,235,190,0)');
  ctx.fillStyle = mg;
  ctx.beginPath(); ctx.arc(W - 130, 96, 70, 0, Math.PI * 2); ctx.fill();

  // 云
  for (const c of bgClouds) {
    const cx = ((c.x - t * c.sp) % (W + 200) + (W + 200)) % (W + 200) - 100;
    ctx.fillStyle = 'rgba(120,150,220,0.10)';
    ctx.beginPath(); ctx.ellipse(cx, c.y, c.r, c.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  }

  // 地面
  const gg = ctx.createLinearGradient(0, GUN_CFG.y - 20, 0, H);
  gg.addColorStop(0, '#1c2c55');
  gg.addColorStop(1, '#0d1530');
  ctx.fillStyle = gg;
  ctx.fillRect(0, GUN_CFG.y - 20, W, H - (GUN_CFG.y - 20));
  ctx.strokeStyle = 'rgba(120,160,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, GUN_CFG.y - 20); ctx.lineTo(W, GUN_CFG.y - 20); ctx.stroke();
}

// ==================== 绘制：枪 ====================
function drawGun(t) {
  const x = GUN_CFG.x, y = GUN_CFG.y;

  // 底座
  ctx.fillStyle = '#2c3a63';
  rr(x - 48, y - 16, 96, 26, 12);
  ctx.fillStyle = '#3f5285';
  rr(x - 38, y - 12, 76, 18, 9);
  ctx.fillStyle = '#4a5f9e';
  ctx.beginPath(); ctx.arc(x, y - 14, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a71bd';
  ctx.beginPath(); ctx.arc(x, y - 14, 15, 0, Math.PI * 2); ctx.fill();

  // 炮管
  ctx.save();
  ctx.translate(x, y - 14);
  ctx.rotate(gun.angle);
  ctx.fillStyle = '#39466e';
  rr(4, -7, GUN_CFG.barrel, 14, 5);
  ctx.fillStyle = '#4f5f8f';
  rr(4, -7, GUN_CFG.barrel - 8, 14, 5);
  ctx.fillStyle = '#232d4d';
  rr(GUN_CFG.barrel - 6, -9, 12, 18, 4);
  ctx.restore();

  // 枪口火光
  if (gun.flash > 0) {
    const m = muzzlePos();
    const fg = ctx.createRadialGradient(m.x, m.y, 2, m.x, m.y, 26);
    fg.addColorStop(0, 'rgba(255,240,180,0.95)');
    fg.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(m.x, m.y, 26, 0, Math.PI * 2); ctx.fill();
  }

  // AI 蓄力提示（要开火前炮口发光）
  if (mode === 'single' && gun.charge > 0.72) {
    const m = muzzlePos();
    const cg = ctx.createRadialGradient(m.x, m.y, 2, m.x, m.y, 16 + gun.charge * 12);
    cg.addColorStop(0, 'rgba(255,120,80,0.9)');
    cg.addColorStop(1, 'rgba(255,120,80,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(m.x, m.y, 16 + gun.charge * 12, 0, Math.PI * 2); ctx.fill();
  }
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

// ==================== 绘制：小鸟 ====================
function drawBirdShape(c, x, y, skin, flap, tilt, t, scale, facing) {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.scale(scale * facing, scale);

  let body = skin.body, belly = skin.belly, wing = skin.wing, accent = skin.accent;
  if (skin.special === 'rainbow') body = 'hsl(' + ((t * 70) % 360) + ',85%,62%)';
  if (skin.special === 'glow') { c.shadowColor = skin.accent; c.shadowBlur = 16; }

  // 尾巴
  c.fillStyle = wing;
  c.beginPath();
  c.moveTo(-16, -6);
  c.quadraticCurveTo(-30, -14 + flap * 3, -28, 0);
  c.quadraticCurveTo(-30, 14 + flap * 3, -16, 6);
  c.closePath();
  c.fill();

  // 火焰尾巴（火焰鸟）
  if (skin.special === 'flame') {
    c.fillStyle = 'rgba(255,140,50,0.9)';
    c.beginPath();
    c.moveTo(-15, -4);
    c.quadraticCurveTo(-34, -10 + Math.sin(t * 18) * 4, -40, -3 + Math.sin(t * 14) * 4);
    c.quadraticCurveTo(-32, 1, -15, 4);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255,220,120,0.9)';
    c.beginPath();
    c.moveTo(-15, -2);
    c.quadraticCurveTo(-30, -5 + Math.sin(t * 21) * 3, -34, 0);
    c.quadraticCurveTo(-28, 2, -15, 3);
    c.closePath();
    c.fill();
  }

  // 身体
  c.fillStyle = body;
  c.beginPath(); c.ellipse(0, 0, 20, 16, 0, 0, Math.PI * 2); c.fill();

  // 肚子
  c.fillStyle = belly;
  c.beginPath(); c.ellipse(2, 6, 13, 9, 0, 0, Math.PI * 2); c.fill();

  // 翅膀（扑扇）
  c.fillStyle = wing;
  c.save();
  c.translate(-5, -3);
  c.rotate(flap * 0.9);
  c.beginPath(); c.ellipse(-7, 2, 12, 8, 0.3, 0, Math.PI * 2); c.fill();
  c.restore();

  // 呆毛（带 crest 的皮肤）
  if (skin.crest) {
    c.fillStyle = wing;
    c.beginPath();
    c.moveTo(-4, -16);
    c.quadraticCurveTo(2, -30, 11, -23);
    c.quadraticCurveTo(3, -20, 6, -13);
    c.closePath();
    c.fill();
  }

  // 腮红
  c.fillStyle = 'rgba(255,140,160,0.55)';
  c.beginPath(); c.arc(7, 4, 3.2, 0, Math.PI * 2); c.fill();

  // 眼睛
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(8, -5, 5.5, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#222222';
  c.beginPath(); c.arc(9.5, -5, 3, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(10.8, -6.4, 1.1, 0, Math.PI * 2); c.fill();

  // 嘴巴
  c.fillStyle = accent;
  c.beginPath();
  c.moveTo(16, 0);
  c.lineTo(28, 4);
  c.lineTo(16, 8);
  c.closePath();
  c.fill();

  c.restore();
}

function drawGameBird(t) {
  const skin = currentSkin();
  if (bird.invincible > 0) {
    ctx.globalAlpha = Math.floor(bird.invincible * 12) % 2 === 0 ? 0.35 : 0.85;
  }
  const tilt = clamp(bird.vx / BIRD_CFG.maxSpeed, -1, 1) * 0.22 + clamp(bird.vy / BIRD_CFG.maxSpeed, -1, 1) * 0.1;
  drawBirdShape(ctx, bird.x, bird.y, skin, Math.sin(bird.flapT * 9), tilt, t, 1, bird.facing);
  ctx.globalAlpha = 1;
}

function drawDemoBird(t) {
  const d = demoBird;
  const x = W * 0.5 + Math.cos(d.t * 0.5) * W * 0.3;
  const y = H * 0.35 + Math.sin(d.t * 0.72) * H * 0.15;
  const facing = Math.sin(d.t * 0.5) > 0 ? 1 : -1;
  drawBirdShape(ctx, x, y, currentSkin(), Math.sin(d.t * 9), 0, t, 1, facing);
}

// ==================== 绘制：子弹 / 粒子 / 弹字 ====================
function drawBullets() {
  for (const b of bullets) {
    ctx.save();
    ctx.shadowColor = '#ffd76a';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#fff2c0';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb83d';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawParticles() {
  for (const p of particles) {
    const a = Math.max(0, 1 - p.t / p.maxLife);
    ctx.globalAlpha = a * (p.alpha !== undefined ? p.alpha : 1);
    ctx.globalCompositeOperation = p.blend === 'add' ? 'lighter' : 'source-over';
    ctx.fillStyle = p.color;
    if (p.type === 'star') {
      ctx.font = '900 ' + p.size + 'px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', p.x, p.y);
    } else if (p.type === 'feather') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * (0.5 + 0.5 * a)), 0, Math.PI * 2); ctx.fill();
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
    ctx.textBaseline = 'middle';
    ctx.fillText(p.text, p.x, p.y - k * 42);
  }
  ctx.globalAlpha = 1;
}

// ==================== 主循环：绘制 ====================
function draw(t) {
  ctx.save();
  if (shake > 0) {
    ctx.translate(rand(-shake, shake) * 8, rand(-shake, shake) * 8);
    shake = Math.max(0, shake - 0.03);
  }
  drawBackground(t);
  if (screen === 'playing') {
    drawGun(t);
    drawGameBird(t);
    drawBullets(t);
  } else if (screen === 'menu') {
    drawGun(t);
    drawDemoBird(t);
  }
  drawParticles();
  drawPopups();

  // 暗角
  const vg = ctx.createRadialGradient(W/2, H/2, H*0.45, W/2, H/2, H*0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// ==================== 商店 ====================
function drawSkinPreview(c, skin) {
  c.clearRect(0, 0, 240, 168);
  c.fillStyle = 'rgba(255,255,255,0.07)';
  c.beginPath(); c.arc(120, 84, 64, 0, Math.PI * 2); c.fill();
  drawBirdShape(c, 120, 84, skin, 0, 0, 1.5, 1.9, 1);
}

function renderSkinGrid() {
  els.skinGrid.innerHTML = '';
  for (const skin of SKINS) {
    const card = document.createElement('div');
    card.className = 'skin-card' + (save.equipped === skin.id ? ' equipped' : '');

    const cv = document.createElement('canvas');
    cv.width = 240; cv.height = 168;
    drawSkinPreview(cv.getContext('2d'), skin);

    const name = document.createElement('div');
    name.className = 'skin-name'; name.textContent = skin.name;

    const desc = document.createElement('div');
    desc.className = 'skin-desc'; desc.textContent = skin.desc;

    const action = document.createElement('button');
    action.className = 'btn skin-action';
    if (save.equipped === skin.id) {
      action.textContent = '✅ 装备中'; action.disabled = true;
    } else if (save.owned.includes(skin.id)) {
      action.textContent = '✨ 装备';
      action.addEventListener('click', () => { AudioSys.equip(); save.equipped = skin.id; persist(); renderSkinGrid(); updateStarDisplays(); });
    } else {
      const affordable = save.stars >= skin.price;
      action.innerHTML = affordable
        ? '购买 <span class="skin-price">⭐' + skin.price + '</span>'
        : '<span style="opacity:.65">⭐' + skin.price + '</span> 星不够';
      action.disabled = !affordable;
      action.addEventListener('click', () => {
        if (save.stars < skin.price) { AudioSys.deny(); return; }
        save.stars -= skin.price;
        save.owned.push(skin.id);
        save.equipped = skin.id;
        persist();
        AudioSys.buy();
        renderSkinGrid();
        updateStarDisplays();
      });
    }

    card.appendChild(cv);
    card.appendChild(name);
    card.appendChild(desc);
    card.appendChild(action);
    els.skinGrid.appendChild(card);
  }
}

// ==================== 按钮 ====================
function refreshMuteBtn() {
  els.btnMute.textContent = save.muted ? '🔇 音效关' : '🔊 音效开';
}

els.btnSingle.addEventListener('click', () => { AudioSys.ui(); startGame('single'); });
els.btnDual.addEventListener('click', () => { AudioSys.ui(); startGame('dual'); });
els.btnShop.addEventListener('click', () => { AudioSys.ui(); showScreen('shop'); renderSkinGrid(); updateStarDisplays(); });
els.btnHelp.addEventListener('click', () => { AudioSys.ui(); showScreen('help'); });
els.btnCollection.addEventListener('click', () => { AudioSys.ui(); location.href = '../'; });
els.btnShopBack.addEventListener('click', () => { AudioSys.ui(); showScreen('menu'); updateStarDisplays(); });
els.btnHelpBack.addEventListener('click', () => { AudioSys.ui(); showScreen('menu'); });
els.btnRetry.addEventListener('click', () => { AudioSys.ui(); startGame(mode); });
els.btnGoMenu.addEventListener('click', () => { AudioSys.ui(); showScreen('menu'); updateStarDisplays(); });
els.btnMute.addEventListener('click', () => {
  save.muted = !save.muted;
  AudioSys.setMuted(save.muted);
  persist();
  refreshMuteBtn();
  AudioSys.ui();
});
els.btnReset.addEventListener('click', () => {
  if (confirm('确定要清除所有星星和皮肤进度吗？此操作无法撤销。')) {
    save = defaultSave();
    persist();
    updateStarDisplays();
    renderSkinGrid();
    refreshMuteBtn();
    AudioSys.ui();
  }
});

// ==================== 启动 ====================
AudioSys.setMuted(save.muted);
refreshMuteBtn();
updateStarDisplays();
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

// 调试钩子（仅在 window.__GVB_DEBUG__ 时启用，用于自动化测试）
if (typeof window !== 'undefined' && window.__GVB_DEBUG__) {
  window.__GVB__ = {
    get bird() { return bird; },
    get gun() { return gun; },
    get bullets() { return bullets; },
    get mode() { return mode; },
    get screen() { return screen; },
    get gameTime() { return gameTime; },
    get vkeys() { return vkeys; },
    get gkeys() { return gkeys; },
    get vFire() { return vFire; },
    startGame, gameOver
  };
}
})();