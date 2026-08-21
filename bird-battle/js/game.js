/* =========================================================
   小鸟对战 · 核心逻辑
   单人闯关（波次） / 双人对战（先到5分）
   武器系统（长按呼出、免费、融合）+ 皮肤技能
   星星经济 + 皮肤商店 + 抽奖活动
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
const SAVE_KEY = 'birdbattle_save_v1';
function defaultSave() { return { stars: 0, owned: ['classic'], equipped: ['classic', 'classic'], muted: false }; }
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
  hud: $('hud'), hudStars: $('hud-stars'), hudRound: $('hud-round'), hudScore: $('hud-score'),
  hpRow1: $('hp-row1'), hpName1: $('hp-name1'), hpFill1: $('hp-fill1'), hpNum1: $('hp-num1'),
  hpRow2: $('hp-row2'), hpName2: $('hp-name2'), hpFill2: $('hp-fill2'), hpNum2: $('hp-num2'),
  weaponTag: $('weapon-tag'), fusionTag: $('fusion-tag'), skillTag: $('skill-tag'), pauseTip: $('pause-tip'),
  menu: $('menu'), menuStars: $('menu-stars'), heartBtn: $('heart-btn'), lotteryTip: $('lottery-tip'),
  modeselect: $('modeselect'),
  skinpick: $('skinpick'), pickTitle: $('pick-title'), pickGrid: $('pick-grid'),
  shop: $('shop'), shopStars: $('shop-stars'), skinGrid: $('skin-grid'),
  lottery: $('lottery'), lotteryStars: $('lottery-stars'), lotteryOptions: $('lottery-options'), lotteryResult: $('lottery-result'),
  weaponmenu: $('weaponmenu'), wmOwner: $('wm-owner'), weaponGrid: $('weapon-grid'),
  gameover: $('gameover'), goTitle: $('go-title'), goScore: $('go-score'), goStars: $('go-stars'),
  touchControls: $('touch-controls'), joyLeft: $('joy-left'), joyRight: $('joy-right'),
  leftBtns: $('left-btns'), rightBtns: $('right-btns'),
  btnStart: $('btn-start'), btnDual: $('btn-dual'), btnSingle: $('btn-single'), btnShop: $('btn-shop'), btnCollection: $('btn-collection'),
  btnMsSingle: $('btn-ms-single'), btnMsDual: $('btn-ms-dual'), btnMsBack: $('btn-ms-back'),
  btnPickBack: $('btn-pick-back'),
  btnShopBack: $('btn-shop-back'), btnLotteryBack: $('btn-lottery-back'),
  btnFuse: $('btn-fuse'), btnWmClose: $('btn-wm-close'),
  btnAgain: $('btn-again'), btnGomenu: $('btn-gomenu'), btnGoCollection: $('btn-gocollection'),
  btnAtk1: $('btn-atk1'), btnSkill1: $('btn-skill1'), btnWm1: $('btn-wm1'),
  btnAtk2: $('btn-atk2'), btnSkill2: $('btn-skill2'), btnWm2: $('btn-wm2')
};

// ==================== 工具 ====================
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
function getSkin(id) { return SKINS.find(s => s.id === id) || SKINS[0]; }
function getWeapon(id) { return WEAPONS.find(w => w.id === id) || WEAPONS[0]; }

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
    case 'shoot': tone(760, 400, 0.08, 'square', 0.05); break;
    case 'hit': tone(300, 120, 0.12, 'sawtooth', 0.1); break;
    case 'kill': tone(200, 500, 0.15, 'square', 0.1); break;
    case 'skill': tone(500, 900, 0.15, 'triangle', 0.1); break;
    case 'star': tone(660, 660, 0.08, 'sine', 0.12); setTimeout(() => tone(990, 990, 0.1, 'sine', 0.12), 90); break;
    case 'win': tone(523, 523, 0.1, 'sine', 0.12); setTimeout(() => tone(659, 659, 0.1, 'sine', 0.12), 110); setTimeout(() => tone(784, 784, 0.16, 'sine', 0.12), 220); break;
    case 'lose': tone(400, 120, 0.5, 'sawtooth', 0.1); break;
    case 'ui': tone(500, 700, 0.06, 'sine', 0.07); break;
  }
}

// ==================== 输入 ====================
const keys = {};
let prevKeys = {};
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys[k] = true;
  if ((k === 'p' || k === 'escape') && screen === 'playing') togglePause();
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
window.addEventListener('blur', () => { if (screen === 'playing') togglePause(); });
window.addEventListener('pointerdown', () => ensureAudio(), { once: true });

const input = {
  p1: { atk: false, skill: false, wm: false },
  p2: { atk: false, skill: false, wm: false }
};
const isTouch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
// —— iOS 触摸防护 ——
const activePointers = new Set();
let ghostGuardUntil = 0;
document.addEventListener('click', (e) => {
  if (performance.now() < ghostGuardUntil) { e.stopPropagation(); e.preventDefault(); }
}, true);

const joys = {
  left: { active: false, id: null, dx: 0, dy: 0 },
  right: { active: false, id: null, dx: 0, dy: 0 }
};
function wireJoy(el, joy) {
  if (!el) return;
  const base = el.querySelector('.joy-base');
  const knob = el.querySelector('.joy-knob');
  function update(e) {
    const r = base.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width / 2);
    let dy = (e.clientY - cy) / (r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    joy.dx = dx; joy.dy = dy;
    if (knob) { knob.style.transform = 'translate(' + (dx * r.width * 0.3) + 'px,' + (dy * r.height * 0.3) + 'px)'; }
  }
  function release(e) {
    if (joy.id === e.pointerId) {
      joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
      activePointers.delete(e.pointerId);
      if (knob) knob.style.transform = '';
    }
  }
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    joy.active = true; joy.id = e.pointerId;
    activePointers.add(e.pointerId);
    if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
    update(e);
  });
  el.addEventListener('pointermove', (e) => { if (joy.active && joy.id === e.pointerId) update(e); });
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
}
wireJoy(els.joyLeft, joys.left);
wireJoy(els.joyRight, joys.right);

function wireBtn(el, target, prop) {
  if (!el) return;
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); activePointers.add(e.pointerId); target[prop] = true; });
  el.addEventListener('pointerup', (e) => { activePointers.delete(e.pointerId); target[prop] = false; });
  el.addEventListener('pointercancel', (e) => { activePointers.delete(e.pointerId); target[prop] = false; });
}
wireBtn(els.btnAtk1, input.p1, 'atk');
wireBtn(els.btnSkill1, input.p1, 'skill');
wireBtn(els.btnWm1, input.p1, 'wm');
wireBtn(els.btnAtk2, input.p2, 'atk');
wireBtn(els.btnSkill2, input.p2, 'skill');
wireBtn(els.btnWm2, input.p2, 'wm');

let canvasPointer = null;
function toCanvas(cx, cy) {
  const r = canvas.getBoundingClientRect();
  return { x: (cx - r.left) * (W / r.width), y: (cy - r.top) * (H / r.height) };
}
function hitPlayerAt(x, y) {
  for (const p of players) {
    if (p.alive && dist(p.x, p.y, x, y) < 34) return p;
  }
  return null;
}
canvas.addEventListener('pointerdown', (e) => {
  const pos = toCanvas(e.clientX, e.clientY);
  const p = hitPlayerAt(pos.x, pos.y);
  if (p && screen === 'playing' && !paused) {
    canvasPointer = { id: e.pointerId, pid: p.index, t: performance.now(), menu: false };
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (canvasPointer && canvasPointer.id === e.pointerId) {
    const pos = toCanvas(e.clientX, e.clientY);
    const p = players[canvasPointer.pid];
    if (p && dist(p.x, p.y, pos.x, pos.y) > 50) canvasPointer = null;
  }
});
function endCanvasPointer(e) {
  if (canvasPointer && canvasPointer.id === e.pointerId) {
    if (!canvasPointer.menu) {
      const p = players[canvasPointer.pid];
      if (p && p.alive && p.cd <= 0) fireWeapon(p);
    }
    canvasPointer = null;
  }
}
canvas.addEventListener('pointerup', endCanvasPointer);
canvas.addEventListener('pointercancel', endCanvasPointer);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());// ==================== 游戏状态 ====================
let screen = 'menu';
let mode = 'single';
let players = [];
let enemies = [];
let projectiles = [];
let particles = [];
let popups = [];
let wave = 0, totalWaves = 3;
let score1 = 0, score2 = 0;
let countdown = 3, countdownAcc = 0;
let paused = false;
let menuT = 0;
let wmPlayer = null;
let pickMode = 'single', pickStep = 0;
let pickStep1Skin = 'classic';
let starGainedThisRound = 0;

const ACCEL = 1500, FRICTION = 0.86, MAXSPEED = 320;
const P_R = 16, E_R = 14;

// ==================== 屏幕 ====================
function showScreen(name) {
  screen = name;
  const set = (el, on) => { if (el) el.classList.toggle('hidden', !on); };
  set(els.menu, name === 'menu');
  set(els.modeselect, name === 'modeselect');
  set(els.skinpick, name === 'skinpick');
  set(els.shop, name === 'shop');
  set(els.lottery, name === 'lottery');
  set(els.weaponmenu, name === 'weaponmenu');
  set(els.gameover, name === 'gameover');
  set(els.hud, name === 'playing');
  if (name !== 'playing') els.pauseTip.classList.add('hidden');
  updateTouchControls();
}
function releaseInputState() {
  for (const el of [els.joyLeft, els.joyRight]) {
    if (!el) continue;
    for (const id of activePointers) {
      if (el.hasPointerCapture && el.hasPointerCapture(id)) {
        try { el.releasePointerCapture(id); } catch (err) { /* ignore */ }
      }
    }
  }
  activePointers.clear();
  joys.left.active = false; joys.left.id = null; joys.left.dx = 0; joys.left.dy = 0;
  joys.right.active = false; joys.right.id = null; joys.right.dx = 0; joys.right.dy = 0;
  input.p1.atk = input.p1.skill = input.p1.wm = false;
  input.p2.atk = input.p2.skill = input.p2.wm = false;
  canvasPointer = null;
  ghostGuardUntil = performance.now() + 300;
}
function updateTouchControls() {
  if (!els.touchControls) return;
  const show = isTouch && screen === 'playing';
  if (!show) releaseInputState();
  els.touchControls.classList.toggle('hidden', !show);
  const dual = mode === 'dual' && show;
  els.joyRight.classList.toggle('hidden', !dual);
  els.rightBtns.classList.toggle('hidden', !dual);
  layoutTouchControls();
}
function layoutTouchControls() {
  if (!isTouch) return;
  const cr = canvas.getBoundingClientRect();
  const bottomSpace = window.innerHeight - cr.bottom;
  const base = bottomSpace >= 200;
  const jl = els.joyLeft, jr = els.joyRight, lb = els.leftBtns, rb = els.rightBtns;
  if (jl) { jl.style.left = '16px'; jl.style.top = 'auto'; jl.style.bottom = (base ? 18 : 78) + 'px'; }
  if (jr) { jr.style.right = '16px'; jr.style.top = 'auto'; jr.style.bottom = (base ? 18 : 78) + 'px'; }
  // 按钮放在摇杆右侧同一排，横屏时叠在画布上
  if (lb) { lb.style.left = '168px'; lb.style.top = 'auto'; lb.style.bottom = (base ? 18 : 84) + 'px'; }
  if (rb) { rb.style.right = '168px'; rb.style.top = 'auto'; rb.style.bottom = (base ? 18 : 84) + 'px'; }
}
window.addEventListener('resize', () => { if (isTouch) layoutTouchControls(); });
window.addEventListener('orientationchange', () => { if (isTouch) layoutTouchControls(); });
function updateStarDisplays() {
  els.menuStars.textContent = save.stars;
  els.shopStars.textContent = save.stars;
  els.hudStars.textContent = save.stars;
  els.lotteryStars.textContent = save.stars;
  const active = save.stars >= 10;
  els.heartBtn.classList.toggle('active', active);
  if (els.lotteryTip) els.lotteryTip.classList.toggle('hidden', !active);
}
function addStars(n) {
  save.stars += n;
  starGainedThisRound += n;
  persist();
  updateStarDisplays();
}

// ==================== 玩家 ====================
function createPlayer(index, skinId) {
  const skin = getSkin(skinId);
  const p1 = index === 0;
  return {
    index, skinId, skin,
    x: p1 ? W * 0.22 : W * 0.78,
    y: H * 0.5,
    vx: 0, vy: 0,
    hp: 100, maxHp: 100,
    weapon: 'slingshot', fused: false,
    cd: 0, skillCd: 0, invincible: 0, frozen: 0, invisible: 0,
    skillCharge: 0, dashT: 0, dashAng: 0,
    facing: p1 ? 1 : -1, alive: true, respawnT: 0,
    kills: 0, flapT: 0
  };
}
const KEYMAP = {
  p1: { up: 'w', down: 's', left: 'a', right: 'd', atk: ' ', skill: 'c', wm: 'e' },
  p2: { up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright', atk: 'l', skill: 'k', wm: 'o' }
};
function updatePlayer(p, dt) {
  p.flapT += dt;
  if (!p.alive) {
    p.respawnT -= dt;
    if (p.respawnT <= 0) {
      p.alive = true; p.hp = p.maxHp; p.invincible = 1;
      p.x = p.index === 0 ? W * 0.22 : W * 0.78;
      p.y = H * 0.5; p.vx = 0; p.vy = 0;
    }
    return;
  }
  p.cd -= dt; p.skillCd -= dt; p.invincible -= dt; p.invisible -= dt; p.frozen -= dt;
  spawnSkinParticles(p, dt);
  if (p.frozen > 0) return;

  const k = KEYMAP[p.index === 0 ? 'p1' : 'p2'];
  let ax = 0, ay = 0;
  if (keys[k.up]) ay -= 1;
  if (keys[k.down]) ay += 1;
  if (keys[k.left]) ax -= 1;
  if (keys[k.right]) ax += 1;
  const joy = p.index === 0 ? joys.left : joys.right;
  ax += joy.dx; ay += joy.dy;
  const len = Math.hypot(ax, ay);
  if (len > 1) { ax /= len; ay /= len; }

  if (p.dashT > 0) {
    p.dashT -= dt;
    p.vx += Math.cos(p.dashAng) * 2400 * dt;
    p.vy += Math.sin(p.dashAng) * 2400 * dt;
  } else {
    p.vx += ax * ACCEL * dt;
    p.vy += ay * ACCEL * dt;
  }
  p.vx *= FRICTION; p.vy *= FRICTION;
  const spd = Math.hypot(p.vx, p.vy);
  const maxSpd = MAXSPEED * (p.dashT > 0 ? 2.2 : 1);
  if (spd > maxSpd) { p.vx *= maxSpd / spd; p.vy *= maxSpd / spd; }
  p.x += p.vx * dt; p.y += p.vy * dt;
  const m = P_R + 4;
  p.x = clamp(p.x, m, W - m);
  p.y = clamp(p.y, m, H - m);
  if (Math.abs(p.vx) > 10) p.facing = p.vx > 0 ? 1 : -1;

  const iname = p.index === 0 ? 'p1' : 'p2';
  if ((input[iname].atk || keys[k.atk]) && p.cd <= 0) fireWeapon(p);
  if (input[iname].skill) { input[iname].skill = false; if (p.skillCd <= 0) useSkill(p); }
  if (keys[k.skill] && !prevKeys[k.skill] && p.skillCd <= 0) useSkill(p);
  if (input[iname].wm) { input[iname].wm = false; openWeaponMenu(p); }
  if (keys[k.wm] && !prevKeys[k.wm]) openWeaponMenu(p);
}

// ==================== 武器 ====================
function findTarget(p) {
  if (mode === 'single') {
    let best = null, bd = 1e9;
    for (const e of enemies) {
      const d = dist(p.x, p.y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  const opp = players[1 - p.index];
  return (opp && opp.alive) ? opp : null;
}
function fireWeapon(p) {
  const weapon = getWeapon(p.weapon);
  const dmg = weapon.damage * (p.fused ? FUSION_MULT : 1);
  const target = findTarget(p);
  let ang;
  if (target) ang = Math.atan2(target.y - p.y, target.x - p.x);
  else ang = p.facing > 0 ? 0 : Math.PI;
  const color = p.fused ? p.skin.accent : weapon.color;
  const fx = p.x + Math.cos(ang) * 22, fy = p.y + Math.sin(ang) * 22;
  if (weapon.type === 'melee') {
    for (const t of targetsOf(p)) {
      const d = dist(p.x, p.y, t.x, t.y);
      if (d < weapon.range) {
        const a = Math.atan2(t.y - p.y, t.x - p.x);
        if (Math.abs(a - ang) < 1.1 || Math.abs(a - ang - Math.PI * 2) < 1.1 || Math.abs(a - ang + Math.PI * 2) < 1.1) {
          damageTarget(t, dmg, p);
        }
      }
    }
    spawnMeleeFx(fx, fy, ang, color);
  } else if (weapon.type === 'beam') {
    for (const t of targetsOf(p)) {
      if (dist(p.x, p.y, t.x, t.y) < weapon.range) {
        const a = Math.atan2(t.y - p.y, t.x - p.x);
        if (Math.abs(a - ang) < 0.25 || Math.abs(a - ang - Math.PI * 2) < 0.25 || Math.abs(a - ang + Math.PI * 2) < 0.25) {
          damageTarget(t, dmg, p);
        }
      }
    }
    addProjectile({ x: fx, y: fy, vx: Math.cos(ang) * 900, vy: Math.sin(ang) * 900, dmg: dmg, owner: p.index, color: color, r: 5, life: 0.5, kind: 'beam' });
  } else {
    const speed = weapon.speed || 420;
    addProjectile({ x: fx, y: fy, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, dmg: dmg, owner: p.index, color: color, r: weapon.radius || 7, life: 2.2, slow: weapon.slow || 0, explosive: weapon.explosive || 0, kind: 'projectile' });
  }
  p.cd = weapon.cooldown;
  sound('shoot');
}
function targetsOf(p) {
  if (mode === 'single') return enemies;
  const opp = players[1 - p.index];
  return opp.alive ? [opp] : [];
}
function damageTarget(t, dmg, p) {
  if (!t || t.hp === undefined || t.alive === false) return;
  t.hp -= dmg;
  addPopup(t.x, t.y - 20, '-' + Math.round(dmg), '#ff8a8a', 0.7, 16);
  spawnHitFx(t.x, t.y, '#ffffff');
  sound('hit');
  if (t.hp <= 0) {
    if (mode === 'single') onEnemyKilled(t);
    else onKill(p, t);
  }
}
function onKill(killer, victim) {
  killer.kills++;
  sound('kill');
  addPopup(killer.x, killer.y - 28, '💥 +1 分！', '#ffd24a', 1.1, 22);
  spawnBurst(victim.x, victim.y, victim.skin.body);
  if (killer.kills >= 5) {
    endGame(killer.index);
    return;
  }
  victim.alive = false; victim.respawnT = 1.2; victim.hp = victim.maxHp;
  victim.x = victim.index === 0 ? W * 0.22 : W * 0.78;
  victim.y = H * 0.5;
}
function onEnemyKilled(e) {
  score1++;
  sound('kill');
  addPopup(e.x, e.y - 22, '💥 击败！', '#ffd24a', 0.9, 18);
  spawnBurst(e.x, e.y, e.body);
  enemies = enemies.filter(x => x !== e);
  if (enemies.length === 0) {
    if (wave >= totalWaves) {
      endGame(null);
    } else {
      wave++;
      addStars(1);
      sound('star');
      addPopup(W / 2, H * 0.4, '第 ' + wave + ' 波来袭！ +1⭐', '#7ce8ff', 1.6, 22);
      scheduleWave();
    }
  }
}

// ==================== 技能 ====================
function useSkill(p) {
  const s = p.skin.skillName;
  if (!s) return;
  p.skillCd = 12;
  sound('skill');
  const target = findTarget(p);
  switch (s) {
    case '黑洞': {
      const bx = target ? target.x : p.x + p.facing * 100;
      const by = target ? target.y : p.y;
      addProjectile({ x: bx, y: by, vx: 0, vy: 0, dmg: 4, owner: p.index, color: '#7b4bd8', r: 26, life: 2.6, kind: 'blackhole' });
      addPopup(p.x, p.y - 26, '🕳 黑洞！', '#b78cff', 1.2, 20);
      break;
    }
    case '隐身': {
      p.invisible = 3;
      addPopup(p.x, p.y - 26, '👻 隐身 3 秒', '#c99bff', 1.2, 18);
      spawnBurst(p.x, p.y, '#9b59ff');
      break;
    }
    case '伽马射线': {
      p.skillCharge++;
      const dmg = 22 * (1 + 0.5 * p.skillCharge);
      let ang = p.facing > 0 ? 0 : Math.PI;
      if (target) ang = Math.atan2(target.y - p.y, target.x - p.x);
      addProjectile({ x: p.x + Math.cos(ang) * 24, y: p.y + Math.sin(ang) * 24, vx: Math.cos(ang) * 820, vy: Math.sin(ang) * 820, dmg: dmg, owner: p.index, color: '#8fb0ff', r: 9, life: 1.6, kind: 'gamma' });
      if (p.skillCharge >= 3) {
        p.skillCharge = 0;
        addProjectile({ x: p.x, y: p.y, vx: 0, vy: 0, dmg: 12, owner: p.index, color: '#5a4bd8', r: 34, life: 2.0, kind: 'blackhole' });
        addPopup(p.x, p.y - 26, '🌌 黑洞翔！', '#8fb0ff', 1.4, 24);
      } else {
        addPopup(p.x, p.y - 26, '☢ 伽马射线 威力+' + p.skillCharge, '#8fb0ff', 1.0, 18);
      }
      break;
    }
    case '闪电冲刺': {
      const j = joys[p.index === 0 ? 'left' : 'right'];
      if (Math.hypot(j.dx, j.dy) > 0.2) p.dashAng = Math.atan2(j.dy, j.dx);
      else p.dashAng = p.facing > 0 ? 0 : Math.PI;
      p.dashT = 0.28;
      addPopup(p.x, p.y - 26, '⚡ 闪电冲刺！', '#7ce8ff', 1.0, 20);
      break;
    }
    case '冰霜领域': {
      for (const t of targetsOf(p)) { if (t.frozen !== undefined) t.frozen = 2; }
      addPopup(p.x, p.y - 26, '❄ 冰霜领域！', '#9fe8ff', 1.2, 20);
      spawnBurst(p.x, p.y, '#9fe8ff');
      break;
    }
    case '圣光': {
      p.hp = Math.min(p.maxHp, p.hp + 30);
      for (const t of targetsOf(p)) damageTarget(t, 15, p);
      addPopup(p.x, p.y - 26, '☀ 圣光庇佑 +30', '#ffd98a', 1.2, 20);
      spawnBurst(p.x, p.y, '#ffd98a');
      break;
    }
  }
}

// ==================== 敌人（单人） ====================
const ENEMY_TYPES = {
  basic: { hp: 30, speed: 60, dmg: 8, cd: 2.6, r: 14, body: '#ff5a5a', wing: '#c12a2a' },
  fast: { hp: 18, speed: 130, dmg: 5, cd: 3.2, r: 11, body: '#ffd94a', wing: '#c79a00' },
  tank: { hp: 70, speed: 42, dmg: 12, cd: 3.4, r: 18, body: '#b06aff', wing: '#6a2fd0' }
};
function spawnEnemy(type) {
  const cfg = ENEMY_TYPES[type];
  enemies.push({
    type: type, body: cfg.body, wing: cfg.wing, r: cfg.r,
    hp: cfg.hp, maxHp: cfg.hp, dmg: cfg.dmg, cd: rand(0.5, 1.5),
    speed: cfg.speed, frozen: 0, slowT: 0,
    x: W + 50, y: rand(70, H - 70),
    vx: 0, vy: 0, flapT: rand(0, 6)
  });
}
function scheduleWave() {
  const defs = [
    [['basic', 'basic', 'basic']],
    [['basic', 'basic', 'basic', 'basic'], ['fast', 'fast']],
    [['basic', 'basic', 'basic'], ['fast', 'fast', 'fast'], ['tank', 'tank']]
  ];
  const groups = defs[wave - 1] || defs[0];
  for (const group of groups) {
    for (const type of group) {
      setTimeout(() => { if (screen === 'playing') spawnEnemy(type); }, rand(300, 1000));
    }
  }
}
function updateEnemies(dt) {
  const p = players[0];
  if (!p || !p.alive) return;
  for (const e of enemies) {
    e.flapT += dt;
    if (e.frozen > 0) { e.frozen -= dt; continue; }
    if (e.slowT > 0) e.slowT -= dt;
    const spdMul = e.slowT > 0 ? 0.35 : 1;
    const dx = p.x - e.x, dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    let mvx = dx / d, mvy = dy / d;
    if (d < 90) { mvx = -mvx; mvy = -mvy; }
    e.vx += mvx * e.speed * 3 * spdMul * dt;
    e.vy += mvy * e.speed * 3 * spdMul * dt;
    e.vx *= 0.92; e.vy *= 0.92;
    const spd = Math.hypot(e.vx, e.vy);
    if (spd > e.speed) { e.vx *= e.speed / spd; e.vy *= e.speed / spd; }
    e.x += e.vx * dt; e.y += e.vy * dt;
    e.x = clamp(e.x, 40, W + 30); e.y = clamp(e.y, 60, H - 40);
    e.cd -= dt;
    if (e.cd <= 0 && p.invisible <= 0 && d < 460) {
      e.cd = ENEMY_TYPES[e.type].cd;
      const ang = Math.atan2(p.y - e.y, p.x - e.x);
      addProjectile({ x: e.x + Math.cos(ang) * e.r, y: e.y + Math.sin(ang) * e.r, vx: Math.cos(ang) * 260, vy: Math.sin(ang) * 260, dmg: e.dmg, owner: -1, color: '#ff9d8a', r: 6, life: 3, kind: 'projectile' });
      sound('shoot');
    }
    if (dist(p.x, p.y, e.x, e.y) < P_R + e.r - 2 && p.invincible <= 0) {
      damagePlayer(p, e.dmg);
      e.hp -= 20;
      if (e.hp <= 0) onEnemyKilled(e);
    }
  }
}
function damagePlayer(p, dmg) {
  if (p.invincible > 0) return;
  p.hp -= dmg;
  p.invincible = 0.4;
  addPopup(p.x, p.y - 22, '-' + Math.round(dmg), '#ff6b6b', 0.8, 18);
  spawnHitFx(p.x, p.y, p.skin.body);
  sound('hit');
  if (p.hp <= 0) {
    p.hp = 0;
    endGame(null, true);
  }
}// ==================== 投射物 ====================
function addProjectile(pr) { projectiles.push(pr); }
function updateProjectiles(dt) {
  for (const pr of projectiles) {
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    if (pr.kind === 'blackhole') {
      for (const t of targetsOfOwner(pr.owner)) {
        if (t.alive === false) continue;
        const dx = pr.x - t.x, dy = pr.y - t.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 160) {
          t.x += dx / d * 260 * dt;
          t.y += dy / d * 260 * dt;
        }
        if (d < pr.r + (t.r || 14) + 8) {
          t.hp -= pr.dmg * dt * 6;
          if (t.hp <= 0) {
            if (mode === 'single') onEnemyKilled(t);
            else onKill(players[pr.owner], t);
          }
        }
      }
      if (Math.random() < dt * 40) {
        addParticle({ x: pr.x + rand(-20, 20), y: pr.y + rand(-20, 20), vx: rand(-20, 20), vy: rand(-20, 20), t: 0, life: 0.3, size: rand(4, 9), color: '#7b4bd8', blend: 'add' });
      }
    } else {
      for (const t of targetsOfOwner(pr.owner)) {
        if (!t || t.hp === undefined || t.alive === false) continue;
        if (dist(pr.x, pr.y, t.x, t.y) < pr.r + (t.r || 14)) {
          if (pr.owner === -1) {
            // 敌方子弹打玩家：走 damagePlayer（带无敌帧）
            damagePlayer(t, pr.dmg);
          } else {
            const attacker = players[pr.owner];
            damageTarget(t, pr.dmg, attacker);
            if (pr.slow && t.slowT !== undefined) { t.slowT = 1.2; }
            if (pr.explosive) {
              for (const t2 of targetsOfOwner(pr.owner)) {
                if (t2 !== t && t2.alive && dist(pr.x, pr.y, t2.x, t2.y) < pr.explosive) damageTarget(t2, pr.dmg * 0.6, attacker);
              }
              spawnBurst(pr.x, pr.y, '#ff9d3d');
            }
          }
          pr.life = 0;
          break;
        }
      }
    }
  }
  projectiles = projectiles.filter(pr => pr.life > 0 && pr.x > -60 && pr.x < W + 60 && pr.y > -60 && pr.y < H + 60);
}
function targetsOfOwner(owner) {
  if (mode === 'single') {
    if (owner === -1) return players[0].alive ? [players[0]] : [];
    return enemies;
  }
  if (owner === 0) return players[1].alive ? [players[1]] : [];
  return players[0].alive ? [players[0]] : [];
}

// ==================== 粒子 / 弹字 ====================
function addParticle(p) { particles.push(p); }
function spawnHitFx(x, y, color) {
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = rand(40, 140);
    addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.4, size: rand(3, 6), color, drag: 0.9 });
  }
}
function spawnBurst(x, y, color) {
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const sp = rand(60, 160);
    addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.6, size: rand(4, 8), color, drag: 0.92, blend: 'add' });
  }
}
function spawnMeleeFx(x, y, ang, color) {
  for (let i = 0; i < 6; i++) {
    const a = ang + rand(-0.6, 0.6);
    const sp = rand(120, 260);
    addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.18, size: rand(3, 6), color, blend: 'add' });
  }
}
function spawnSkinParticles(p, dt) {
  if (!p.alive) return;
  const s = p.skin.skillName;
  if (!s) return;
  let color = '#fff';
  if (s === '黑洞') color = '#ff9d5a';
  else if (s === '隐身') color = '#b78cff';
  else if (s === '伽马射线') color = '#8fb0ff';
  else if (s === '闪电冲刺') color = '#7ce8ff';
  else if (s === '冰霜领域') color = '#eaffff';
  else if (s === '圣光') color = '#ffd98a';
  if (Math.random() < dt * 10) {
    addParticle({ x: p.x + rand(-14, 14), y: p.y + rand(-12, 12), vx: rand(-8, 8), vy: rand(-14, -4), t: 0, life: 0.5, size: 3, color: color, blend: 'add' });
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

// ==================== 开始 / 结束 ====================
function startGame(m, skins) {
  mode = m;
  releaseInputState();
  players = [createPlayer(0, skins[0])];
  if (mode === 'dual') players.push(createPlayer(1, skins[1]));
  enemies = []; projectiles = []; particles = []; popups = [];
  wave = 1; score1 = 0; score2 = 0;
  countdown = 3; countdownAcc = 0; paused = false;
  starGainedThisRound = 0;
  canvasPointer = null;
  showScreen('playing');
  updateHUD();
  if (mode === 'single') scheduleWave();
  addPopup(W / 2, H * 0.4, mode === 'dual' ? '先拿 5 分获胜！' : '往前飞！击败所有敌人！', '#cfe0ff', 2.2, 18);
}
function endGame(winnerIndex, isLose) {
  let stars = 0;
  let title = '';
  if (mode === 'single') {
    if (isLose) { title = '💔 小鸟被击败了…'; stars = 0; }
    else { title = '🏆 通关成功！'; stars = 3; }
    els.goScore.textContent = score1 + ' 击败';
  } else {
    const winner = players[winnerIndex];
    title = '🏆 玩家' + (winnerIndex + 1) + '（' + winner.skin.name + '）获胜！';
    stars = 3;
    save.stars += 1; // 参与奖
    persist();
    els.goScore.textContent = winner.kills + ' 分';
  }
  if (stars > 0) addStars(stars);
  els.goTitle.textContent = title;
  els.goStars.textContent = '+' + starGainedThisRound;
  showScreen('gameover');
  sound(stars > 0 ? 'win' : 'lose');
}
function togglePause() {
  paused = !paused;
  els.pauseTip.classList.toggle('hidden', !paused);
}

// ==================== HUD ====================
function updateHUD() {
  els.hudStars.textContent = save.stars;
  const dual = mode === 'dual';
  const p1 = players[0];
  const p2 = players[1];
  if (p1) {
    els.hpName1.textContent = (p1.alive ? '' : '💀 ') + p1.skin.name;
    els.hpFill1.style.width = clamp(p1.hp / p1.maxHp * 100, 0, 100) + '%';
    els.hpNum1.textContent = Math.max(0, Math.round(p1.hp));
    const w = getWeapon(p1.weapon);
    els.weaponTag.textContent = '🪄 ' + w.name + (p1.fused ? '🔥' : '');
    els.fusionTag.classList.toggle('hidden', !p1.fused);
    els.skillTag.textContent = p1.skillCd > 0 ? '⏳ 技能 ' + Math.ceil(p1.skillCd) + 's' : '✨ ' + (p1.skin.skillName || '无技能') + ' 就绪';
  }
  if (p2) {
    els.hpRow2.classList.toggle('hidden', !dual);
    els.hpName2.textContent = (p2.alive ? '' : '💀 ') + p2.skin.name;
    els.hpFill2.style.width = clamp(p2.hp / p2.maxHp * 100, 0, 100) + '%';
    els.hpNum2.textContent = Math.max(0, Math.round(p2.hp));
  }
  if (dual) {
    els.hudRound.classList.add('hidden');
    els.hudScore.classList.remove('hidden');
    els.hudScore.textContent = players[0].kills + ' : ' + players[1].kills;
  } else {
    els.hudRound.classList.remove('hidden');
    els.hudScore.classList.add('hidden');
    els.hudRound.textContent = '第 ' + wave + ' 波';
  }
}

// ==================== 商店 ====================
function drawSkinPreview(c, skin) {
  c.clearRect(0, 0, 200, 140);
  c.fillStyle = 'rgba(255,255,255,0.06)';
  c.beginPath(); c.arc(100, 70, 54, 0, Math.PI * 2); c.fill();
  drawBirdShape(c, 100, 72, skin, 0, 0, 1.6, 1);
  if (skin.skillName) {
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.font = '900 11px "Microsoft YaHei", sans-serif';
    c.textAlign = 'center';
    c.fillText('✨' + skin.skillName, 100, 128);
  }
}
function renderShop() {
  els.skinGrid.innerHTML = '';
  for (const skin of SKINS) {
    const card = document.createElement('div');
    card.className = 'skin-card';
    const cv = document.createElement('canvas');
    cv.width = 200; cv.height = 140;
    drawSkinPreview(cv.getContext('2d'), skin);
    const name = document.createElement('div');
    name.className = 'skin-name'; name.textContent = skin.name;
    const desc = document.createElement('div');
    desc.className = 'skin-desc'; desc.textContent = skin.desc + '（' + skin.source + '）';
    const act = document.createElement('button');
    act.className = 'btn skin-action';
    if (save.owned.includes(skin.id)) {
      act.textContent = save.equipped[0] === skin.id ? '✅ 装备中' : '✨ 装备';
      act.disabled = save.equipped[0] === skin.id;
      act.addEventListener('click', () => {
        save.equipped[0] = skin.id;
        persist(); sound('ui'); renderShop(); updateStarDisplays();
      });
    } else {
      const can = save.stars >= skin.price;
      act.innerHTML = can ? '兑换 <span class="skin-price">⭐' + skin.price + '</span>' : '<span style="opacity:.6">⭐' + skin.price + '</span> 星不够';
      act.disabled = !can;
      act.addEventListener('click', () => {
        if (save.stars < skin.price) return;
        save.stars -= skin.price;
        save.owned.push(skin.id);
        save.equipped[0] = skin.id;
        persist(); sound('star'); renderShop(); updateStarDisplays();
      });
    }
    card.appendChild(cv);
    card.appendChild(name);
    card.appendChild(desc);
    card.appendChild(act);
    els.skinGrid.appendChild(card);
  }
}

// ==================== 选择皮肤 ====================
function openSkinPick(m, step) {
  pickMode = m;
  pickStep = step || 0;
  els.pickTitle.textContent = m === 'dual'
    ? (pickStep === 0 ? '👤 玩家1 选择你的小鸟' : '👤 玩家2 选择你的小鸟')
    : '🐦 选择你的小鸟';
  renderPickGrid();
  showScreen('skinpick');
}
function renderPickGrid() {
  els.pickGrid.innerHTML = '';
  for (const skin of SKINS) {
    if (!save.owned.includes(skin.id)) continue;
    const card = document.createElement('div');
    card.className = 'skin-card';
    const cv = document.createElement('canvas');
    cv.width = 200; cv.height = 140;
    drawSkinPreview(cv.getContext('2d'), skin);
    const name = document.createElement('div');
    name.className = 'skin-name'; name.textContent = skin.name;
    card.appendChild(cv);
    card.appendChild(name);
    if (skin.skillName) {
      const sk = document.createElement('div');
      sk.className = 'skin-desc'; sk.textContent = '技能：' + skin.skillName;
      card.appendChild(sk);
    }
    card.addEventListener('click', () => {
      sound('ui');
      if (pickMode === 'dual' && pickStep === 0) {
        pickStep1Skin = skin.id;
        pickStep = 1;
        els.pickTitle.textContent = '👤 玩家2 选择你的小鸟';
        renderPickGrid();
        return;
      }
      const skins = [save.equipped[0], save.equipped[0]];
      if (pickMode === 'dual') { skins[0] = pickStep1Skin; skins[1] = skin.id; }
      else { skins[0] = skin.id; }
      startGame(pickMode, skins);
    });
    els.pickGrid.appendChild(card);
  }
}

// ==================== 抽奖 ====================
function renderLottery() {
  updateStarDisplays();
  els.lotteryResult.classList.add('hidden');
  els.lotteryOptions.innerHTML = '';
  const pool = LOTTERY_POOL.slice();
  const unowned = pool.filter(id => !save.owned.includes(id));
  const source = unowned.length >= 3 ? unowned : pool;
  const opts = [];
  while (opts.length < 3 && source.length > 0) {
    const i = Math.floor(Math.random() * source.length);
    opts.push(source.splice(i, 1)[0]);
  }
  while (opts.length < 3) opts.push('phoenix');
  for (const id of opts) {
    const skin = getSkin(id);
    const card = document.createElement('div');
    card.className = 'lottery-card';
    const cv = document.createElement('canvas');
    cv.width = 200; cv.height = 140;
    drawSkinPreview(cv.getContext('2d'), skin);
    const nm = document.createElement('div');
    nm.className = 'lt-name';
    nm.textContent = save.owned.includes(id) ? skin.name + '（已拥有→⭐+3）' : skin.name;
    card.appendChild(cv);
    card.appendChild(nm);
    card.addEventListener('click', () => doLotteryDraw(id));
    els.lotteryOptions.appendChild(card);
  }
}
function doLotteryDraw(chosenId) {
  if (save.stars < 10) { addPopup(W / 2, H * 0.4, '需要 10 颗星星！', '#ff6b6b', 1.2, 20); return; }
  save.stars -= 5;
  persist();
  const r = Math.random();
  const skin = getSkin(chosenId);
  let msg = '';
  if (r < 0.5 && !save.owned.includes(chosenId)) {
    save.owned.push(chosenId);
    msg = '🎉 抽中了 ' + skin.name + '！';
    sound('win');
  } else if (r < 0.5) {
    save.stars += 3;
    msg = '🎁 已拥有该皮肤，获得 +3 星星！';
    sound('star');
  } else if (r < 0.8) {
    const bonus = Math.floor(rand(3, 8));
    save.stars += bonus;
    msg = '⭐ 幸运加成！额外获得 ' + bonus + ' 颗星星！';
    sound('star');
  } else {
    msg = '🍀 差一点！下次更好运~';
    sound('ui');
  }
  persist();
  els.lotteryResult.textContent = msg;
  els.lotteryResult.classList.remove('hidden');
  updateStarDisplays();
}

// ==================== 武器菜单 ====================
function openWeaponMenu(p) {
  if (!p) return;
  wmPlayer = p;
  paused = true;
  els.wmOwner.textContent = '（玩家' + (p.index + 1) + ' · ' + p.skin.name + '）';
  renderWeaponMenu();
  showScreen('weaponmenu');
}
function renderWeaponMenu() {
  els.weaponGrid.innerHTML = '';
  for (const w of WEAPONS) {
    const card = document.createElement('div');
    card.className = 'weapon-card' + (wmPlayer.weapon === w.id ? ' equipped' : '');
    const nm = document.createElement('div');
    nm.className = 'w-name';
    nm.textContent = (wmPlayer.fused && wmPlayer.weapon === w.id ? '🔥 ' : '') + w.name;
    const ds = document.createElement('div');
    ds.className = 'w-desc';
    ds.textContent = w.desc + '（伤害 ' + Math.round(w.damage * (wmPlayer.fused && wmPlayer.weapon === w.id ? FUSION_MULT : 1)) + '）';
    card.appendChild(nm);
    card.appendChild(ds);
    card.addEventListener('click', () => {
      wmPlayer.weapon = w.id;
      sound('ui');
      renderWeaponMenu();
    });
    els.weaponGrid.appendChild(card);
  }
  const canFuse = wmPlayer.skin.id !== 'classic' && !wmPlayer.fused;
  els.btnFuse.classList.toggle('hidden', !canFuse);
  els.btnFuse.textContent = '🔥 融合 ' + wmPlayer.skin.name + ' + 武器';
}// ==================== 绘制 ====================
function drawBackground(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b1438');
  g.addColorStop(0.6, '#14275c');
  g.addColorStop(1, '#0e1a40');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 260 + t * (14 + i * 4)) % (W + 220)) - 110;
    const cy = 60 + i * 70;
    ctx.fillStyle = 'rgba(120,150,220,0.10)';
    ctx.beginPath(); ctx.ellipse(cx, cy, 90 + i * 12, 28, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(10,16,40,0.6)';
  ctx.fillRect(0, H - 26, W, 26);
  ctx.strokeStyle = 'rgba(120,160,255,0.2)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, H - 26); ctx.lineTo(W, H - 26); ctx.stroke();
}
function drawBirdShape(c, x, y, skin, flap, tilt, scale, facing, alpha) {
  c.save();
  c.globalAlpha = alpha === undefined ? 1 : alpha;
  c.translate(x, y);
  c.rotate(tilt);
  c.scale(scale * facing, scale);
  c.fillStyle = skin.wing;
  c.beginPath();
  c.moveTo(-16, -6);
  c.quadraticCurveTo(-30, -14 + flap * 3, -28, 0);
  c.quadraticCurveTo(-30, 14 + flap * 3, -16, 6);
  c.closePath(); c.fill();
  c.fillStyle = skin.body;
  c.beginPath(); c.ellipse(0, 0, 20, 16, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.belly;
  c.beginPath(); c.ellipse(2, 6, 13, 9, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.wing;
  c.save(); c.translate(-5, -3); c.rotate(flap * 0.9);
  c.beginPath(); c.ellipse(-7, 2, 12, 8, 0.3, 0, Math.PI * 2); c.fill();
  c.restore();
  c.fillStyle = '#fff';
  c.beginPath(); c.arc(8, -5, 5.5, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#222';
  c.beginPath(); c.arc(9.5, -5, 3, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff';
  c.beginPath(); c.arc(10.8, -6.4, 1.1, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin.accent;
  c.beginPath();
  c.moveTo(16, 0); c.lineTo(28, 4); c.lineTo(16, 8);
  c.closePath(); c.fill();
  c.restore();
}
function drawBird(p, t) {
  if (!p.alive) return;
  const alpha = p.invisible > 0 ? 0.3 : 1;
  let a = alpha;
  if (p.invincible > 0) a = alpha * (Math.floor(p.invincible * 14) % 2 === 0 ? 0.45 : 1);
  const tilt = clamp(p.vx / MAXSPEED, -1, 1) * 0.22 + clamp(p.vy / MAXSPEED, -1, 1) * 0.1;
  if (p.skin.skillName === '圣光') {
    ctx.save();
    ctx.shadowColor = '#ffd98a'; ctx.shadowBlur = 16;
    drawBirdShape(ctx, p.x, p.y, p.skin, Math.sin(p.flapT * 9), tilt, 1, p.facing, a);
    ctx.restore();
  } else {
    drawBirdShape(ctx, p.x, p.y, p.skin, Math.sin(p.flapT * 9), tilt, 1, p.facing, a);
  }
  if (p.fused) {
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 6);
    ctx.strokeStyle = p.skin.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}
function drawEnemy(e, t) {
  const tilt = clamp(e.vx / 130, -1, 1) * 0.2;
  const frozen = e.frozen > 0;
  ctx.save();
  if (frozen) { ctx.shadowColor = '#9fe8ff'; ctx.shadowBlur = 10; }
  drawBirdShape(ctx, e.x, e.y, { body: e.body, belly: '#fff', wing: e.wing, accent: '#222' }, Math.sin(e.flapT * 8), tilt, e.r / 16, e.vx < 0 ? 1 : -1, frozen ? 0.75 : 1);
  ctx.restore();
  const bw = e.r * 2.4;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(e.x - bw / 2, e.y - e.r - 10, bw, 4);
  ctx.fillStyle = '#ff5a5a';
  ctx.fillRect(e.x - bw / 2, e.y - e.r - 10, bw * clamp(e.hp / e.maxHp, 0, 1), 4);
}
function drawProjectiles() {
  for (const pr of projectiles) {
    ctx.save();
    if (pr.kind === 'blackhole') {
      const g = ctx.createRadialGradient(pr.x, pr.y, 2, pr.x, pr.y, pr.r);
      g.addColorStop(0, 'rgba(20,10,50,0.95)');
      g.addColorStop(0.7, 'rgba(90,50,180,0.6)');
      g.addColorStop(1, 'rgba(90,50,180,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.shadowColor = pr.color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = pr.color;
      ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r * 0.45, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}
function drawParticles() {
  for (const p of particles) {
    const a = Math.max(0, 1 - p.t / p.life);
    ctx.globalAlpha = a;
    ctx.globalCompositeOperation = p.blend === 'add' ? 'lighter' : 'source-over';
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * a), 0, Math.PI * 2); ctx.fill();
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
  if (canvasPointer && !canvasPointer.menu && screen === 'playing' && !paused) {
    if (performance.now() - canvasPointer.t > 480) {
      canvasPointer.menu = true;
      const p = players[canvasPointer.pid];
      if (p && p.alive) openWeaponMenu(p);
    }
  }
  if (screen === 'menu' || screen === 'modeselect' || screen === 'skinpick' || screen === 'shop' || screen === 'lottery' || screen === 'weaponmenu' || screen === 'gameover') {
    menuT += dt;
    updateParticles(dt);
    updatePopups(dt);
    return;
  }
  if (screen !== 'playing') return;
  if (paused) return;

  if (countdown > 0) {
    countdownAcc += dt;
    if (countdownAcc >= 1) {
      countdownAcc -= 1;
      countdown--;
      if (countdown > 0) { addPopup(W / 2, H * 0.4, String(countdown), '#ffffff', 0.9, 48); sound('ui'); }
      else { addPopup(W / 2, H * 0.4, 'GO!', '#7ce8ff', 0.9, 48); sound('win'); }
    }
    updateParticles(dt);
    updatePopups(dt);
    return;
  }

  for (const p of players) updatePlayer(p, dt);
  if (mode === 'single') updateEnemies(dt);
  if (mode === 'dual') {
    const p1 = players[0], p2 = players[1];
    if (p1.alive && p2.alive && dist(p1.x, p1.y, p2.x, p2.y) < P_R * 2 - 2) {
      if (p1.invincible <= 0) damagePlayer(p1, 6);
      if (p2.invincible <= 0) damagePlayer(p2, 6);
    }
  }
  updateProjectiles(dt);
  updateParticles(dt);
  updatePopups(dt);
  if (mode === 'single' && players[0].hp <= 0) endGame(null, true);
  if (Math.random() < 0.2) updateHUD();
  prevKeys = Object.assign({}, keys);
}
function draw(t) {
  drawBackground(t);
  if (screen === 'playing' || screen === 'weaponmenu' || screen === 'gameover') {
    for (const e of enemies) drawEnemy(e, t);
    drawProjectiles();
    for (const p of players) drawBird(p, t);
  } else if (screen === 'menu') {
    drawBirdShape(ctx, W * 0.28 + Math.sin(t * 0.4) * 60, H * 0.32, getSkin(save.equipped[0]), Math.sin(t * 8), 0, 1, 1, 0.8);
    drawBirdShape(ctx, W * 0.72 + Math.cos(t * 0.3) * 60, H * 0.5, getSkin('neutron'), Math.sin(t * 7 + 2), 0, 1, -1, 0.8);
  }
  drawParticles();
  drawPopups();
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

// ==================== 按钮 ====================
function wireBtnClick(el, fn) { if (el) el.addEventListener('click', () => { ensureAudio(); fn(); }); }
wireBtnClick(els.btnStart, () => { sound('ui'); showScreen('modeselect'); });
wireBtnClick(els.btnMsSingle, () => { sound('ui'); openSkinPick('single', 0); });
wireBtnClick(els.btnMsDual, () => { sound('ui'); openSkinPick('dual', 0); });
wireBtnClick(els.btnMsBack, () => { sound('ui'); showScreen('menu'); updateStarDisplays(); });
wireBtnClick(els.btnSingle, () => { sound('ui'); openSkinPick('single', 0); });
wireBtnClick(els.btnDual, () => { sound('ui'); openSkinPick('dual', 0); });
wireBtnClick(els.btnShop, () => { sound('ui'); showScreen('shop'); renderShop(); updateStarDisplays(); });
wireBtnClick(els.btnShopBack, () => { sound('ui'); showScreen('menu'); updateStarDisplays(); });
wireBtnClick(els.btnPickBack, () => { sound('ui'); showScreen('menu'); updateStarDisplays(); });
wireBtnClick(els.btnCollection, () => { location.href = '../'; });
wireBtnClick(els.btnGoCollection, () => { location.href = '../'; });
wireBtnClick(els.heartBtn, () => {
  sound('ui');
  if (save.stars >= 10) { renderLottery(); showScreen('lottery'); }
  else addPopup(W / 2, H * 0.45, '还需要 ' + (10 - save.stars) + ' 颗星星', '#ff6b6b', 1.4, 18);
});
wireBtnClick(els.btnLotteryBack, () => { sound('ui'); showScreen('menu'); updateStarDisplays(); });
wireBtnClick(els.btnWmClose, () => { sound('ui'); paused = false; showScreen('playing'); });
wireBtnClick(els.btnFuse, () => {
  if (!wmPlayer || wmPlayer.fused) return;
  wmPlayer.fused = true;
  sound('win');
  addPopup(wmPlayer.x, wmPlayer.y - 30, '🔥 融合成功！威力大增！', '#ffb347', 1.6, 20);
  renderWeaponMenu();
});
wireBtnClick(els.btnAgain, () => {
  sound('ui');
  const skins = [save.equipped[0], save.equipped[1]];
  startGame(mode, skins);
});
wireBtnClick(els.btnGomenu, () => { sound('ui'); showScreen('menu'); updateStarDisplays(); });

// ==================== 启动 ====================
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

// 调试钩子
if (typeof window !== 'undefined' && window.__BB_DEBUG__) {
  window.__BB__ = {
    get players() { return players; },
    get enemies() { return enemies; },
    get projectiles() { return projectiles; },
    get mode() { return mode; },
    get screen() { return screen; },
    get save() { return save; },
    get score1() { return score1; },
    get wave() { return wave; },
    get starGainedThisRound() { return starGainedThisRound; },
    startGame, openSkinPick, renderShop, doLotteryDraw, addStars, endGame, fireWeapon, useSkill, openWeaponMenu
  };
}
})();