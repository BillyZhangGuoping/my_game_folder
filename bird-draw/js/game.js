/* =========================================================
   小鸟绘画 · 核心逻辑
   主菜单 → 填色/单独绘画/画册/领养宠物园
   12 色固定调色盘 · 星星 · 每日投喂/玩耍
   ========================================================= */
(() => {
'use strict';

// ==================== Canvas ====================
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = 960, H = 640;
const DPR = Math.max(2, Math.min(3, window.devicePixelRatio || 1));
function resizeCanvas() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  const scale = s * DPR;
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  canvas.style.width = (W * s) + 'px';
  canvas.style.height = (H * s) + 'px';
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ==================== 存档 ====================
function defaultSave() {
  return {
    stars: 0, totalEarned: 0,
    adopted: false, items: [],
    feedToday: 0, playToday: 0, lastDate: '',
    hearts: 0, pebble: 0, pebbleDone: false,
    album: [],
    petType: 'sparrow', unlockedPets: ['sparrow'],
    lastHeartTime: 0, timerPref: false
  };
}
let save = loadSave();
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return Object.assign(defaultSave(), JSON.parse(raw));
  } catch (e) { /* ignore */ }
  return defaultSave();
}
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }
function todayStr() {
  const d = new Date();
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}
function resetDailyIfNeeded() {
  const t = todayStr();
  if (save.lastDate !== t) {
    save.lastDate = t;
    save.feedToday = 0;
    save.playToday = 0;
    persist();
  }
}

// ==================== DOM ====================
const $ = id => document.getElementById(id);
const els = {
  menu: $('menu'), menuStars: $('menu-stars'), menuStarTip: $('menu-star-tip'), adoptTip: $('adopt-tip'),
  colorSelect: $('color-select'), birdGrid: $('bird-grid'),
  color: $('color'), colorCanvas: $('color-canvas'), colorPalette: $('color-palette'), colorTitle: $('color-title'), timerPill: $('timer-pill'), btnTimerToggle: $('btn-timer-toggle'),
  draw: $('draw'), drawCanvas: $('draw-canvas'), drawPalette: $('draw-palette'),
  album: $('album'), albumGrid: $('album-grid'), albumTip: $('album-tip'),
  albumView: $('album-view'), viewImg: $('view-img'), btnViewRedraw: $('btn-view-redraw'), btnViewDel: $('btn-view-del'),
  saveDialog: $('save-dialog'),
  adopt: $('adopt'), adoptTitle: $('adopt-title'), adoptBody: $('adopt-body'), petTypes: $('pet-types'),
  petItems: $('pet-items'), dailyTip: $('daily-tip'),
  pebble: $('pebble'), petHearts: $('pet-hearts'),
  btnColor: $('btn-color'), btnDraw: $('btn-draw'), btnAlbum: $('btn-album'), btnAdopt: $('btn-adopt'), btnCollection: $('btn-collection'),
  btnCsBack: $('btn-cs-back'), btnColorBack: $('btn-color-back'), btnColorDone: $('btn-color-done'),
  btnDrawBack: $('btn-draw-back'), btnDrawDone: $('btn-draw-done'),
  btnSaveYes: $('btn-save-yes'), btnSaveNo: $('btn-save-no'),
  confirmDialog: $('confirm-dialog'), confirmMsg: $('confirm-msg'), btnConfirmYes: $('btn-confirm-yes'), btnConfirmNo: $('btn-confirm-no'),
  btnAlbumBack: $('btn-album-back'), btnViewClose: $('btn-view-close'),
  btnFeed: $('btn-feed'), btnPlay: $('btn-play'), btnAdoptBack: $('btn-adopt-back'),
  toast: $('toast')
};

// ==================== 工具 ====================
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
function getBird(id) { return BIRDS.find(b => b.id === id) || BIRDS[0]; }
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}
let toastTimer = null;
function toast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 2000);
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
    case 'ui': tone(500, 700, 0.06, 'sine', 0.07); break;
    case 'select': tone(620, 840, 0.07, 'triangle', 0.09); break;
    case 'place': tone(500, 700, 0.08, 'sine', 0.1); break;
    case 'buy': tone(700, 700, 0.07, 'sine', 0.1); setTimeout(() => tone(940, 940, 0.1, 'sine', 0.1), 90); break;
    case 'chime': tone(784, 784, 0.1, 'sine', 0.12); setTimeout(() => tone(1046, 1046, 0.14, 'sine', 0.12), 110); break;
    case 'feed': tone(700, 500, 0.12, 'triangle', 0.1); break;
    case 'win': tone(523, 523, 0.1, 'sine', 0.12); setTimeout(() => tone(659, 659, 0.1, 'sine', 0.12), 110); setTimeout(() => tone(784, 784, 0.16, 'sine', 0.12), 220); break;
    case 'tick': tone(920, 920, 0.05, 'square', 0.05); break;
    case 'chirp': tone(1500, 1900, 0.12, 'sine', 0.06); break;
    case 'remove': tone(320, 150, 0.12, 'square', 0.06); break;
    case 'timeup': tone(660, 660, 0.08, 'sine', 0.1); setTimeout(() => tone(880, 880, 0.1, 'sine', 0.1), 100); break;
  }
}

// ==================== 屏幕 ====================
let screen = 'menu';
function showScreen(name) {
  screen = name;
  const set = (el, on) => { if (el) el.classList.toggle('hidden', !on); };
  set(els.menu, name === 'menu');
  set(els.colorSelect, name === 'color-select');
  set(els.color, name === 'color');
  set(els.draw, name === 'draw');
  set(els.album, name === 'album');
  set(els.albumView, name === 'album-view');
  set(els.saveDialog, name === 'save-dialog');
  set(els.adopt, name === 'adopt');
  set(els.confirmDialog, name === 'confirm-dialog');
  if (name === 'menu') updateStarDisplay();
}

// ==================== 星星 ====================
function updateStarDisplay() {
  els.menuStars.textContent = save.stars;
  els.menuStarTip.textContent = '累计 ' + save.totalEarned + ' 颗 · 满10解锁领养';
  const unlocked = save.adopted || save.totalEarned >= ADOPT_UNLOCK_STARS;
  els.btnAdopt.disabled = !unlocked;
  els.btnAdopt.textContent = save.adopted ? '🐣 宠物园' : (unlocked ? '🐣 领养小鸟' : '🔒 领养小鸟（10⭐解锁）');
  if (els.adoptTip) els.adoptTip.classList.toggle('hidden', unlocked);
}

// ==================== 线稿（480x480 逻辑坐标） ====================
const OUTLINE = { r: 74, g: 59, b: 50 }; // #4a3b32
function isOutlinePix(r, g, b) {
  return Math.abs(r - OUTLINE.r) < 60 && Math.abs(g - OUTLINE.g) < 60 && Math.abs(b - OUTLINE.b) < 60;
}
function drawOwlLine(c) {
  const O = '#4a3b32', W = '#fffdf5';
  c.lineWidth = 4; c.lineJoin = 'round'; c.lineCap = 'round';
  const fs = (fn) => { c.fillStyle = W; c.strokeStyle = O; fn(); c.fill(); c.stroke(); };
  fs(() => { c.beginPath(); c.moveTo(118, 150); c.lineTo(150, 56); c.lineTo(194, 126); c.closePath(); });
  fs(() => { c.beginPath(); c.moveTo(362, 150); c.lineTo(330, 56); c.lineTo(286, 126); c.closePath(); });
  fs(() => { c.beginPath(); c.ellipse(240, 282, 140, 160, 0, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(118, 300, 32, 96, 0.12, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(362, 300, 32, 96, -0.12, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(240, 352, 86, 76, 0, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.arc(176, 185, 42, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.arc(304, 185, 42, 0, Math.PI * 2); });
  c.fillStyle = O;
  c.beginPath(); c.arc(176, 185, 12, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(304, 185, 12, 0, Math.PI * 2); c.fill();
  fs(() => { c.beginPath(); c.moveTo(240, 228); c.lineTo(219, 264); c.lineTo(261, 264); c.closePath(); });
  c.strokeStyle = O; c.lineWidth = 4;
  c.beginPath(); c.moveTo(198, 438); c.lineTo(198, 462); c.lineTo(183, 474); c.moveTo(198, 462); c.lineTo(213, 474); c.stroke();
  c.beginPath(); c.moveTo(282, 438); c.lineTo(282, 462); c.lineTo(267, 474); c.moveTo(282, 462); c.lineTo(297, 474); c.stroke();
}
function drawParrotLine(c) {
  const O = '#4a3b32', W = '#fffdf5';
  c.lineWidth = 4; c.lineJoin = 'round'; c.lineCap = 'round';
  const fs = (fn) => { c.fillStyle = W; c.strokeStyle = O; fn(); c.fill(); c.stroke(); };
  fs(() => { c.beginPath(); c.moveTo(160, 380); c.lineTo(95, 478); c.lineTo(205, 430); c.closePath(); });
  fs(() => { c.beginPath(); c.ellipse(252, 300, 96, 122, 0, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(205, 300, 38, 86, 0.15, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(285, 340, 46, 62, 0, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(248, 150, 74, 66, 0, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.moveTo(308, 132); c.quadraticCurveTo(398, 152, 352, 218); c.quadraticCurveTo(326, 196, 314, 182); c.closePath(); });
  fs(() => { c.beginPath(); c.arc(282, 126, 16, 0, Math.PI * 2); });
  c.fillStyle = O; c.beginPath(); c.arc(282, 126, 5, 0, Math.PI * 2); c.fill();
  c.strokeStyle = O; c.lineWidth = 4;
  c.beginPath(); c.moveTo(222, 418); c.lineTo(222, 446); c.lineTo(206, 458); c.moveTo(222, 446); c.lineTo(238, 458); c.stroke();
  c.beginPath(); c.moveTo(286, 416); c.lineTo(286, 444); c.lineTo(270, 456); c.moveTo(286, 444); c.lineTo(302, 456); c.stroke();
}
function drawSparrowLine(c) {
  const O = '#4a3b32', W = '#fffdf5';
  c.lineWidth = 4; c.lineJoin = 'round'; c.lineCap = 'round';
  const fs = (fn) => { c.fillStyle = W; c.strokeStyle = O; fn(); c.fill(); c.stroke(); };
  fs(() => { c.beginPath(); c.moveTo(150, 340); c.lineTo(92, 408); c.lineTo(165, 382); c.closePath(); });
  fs(() => { c.beginPath(); c.ellipse(240, 290, 86, 96, 0, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(198, 290, 36, 72, 0.15, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(280, 318, 44, 54, 0, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(246, 180, 56, 50, 0, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.moveTo(292, 172); c.lineTo(332, 184); c.lineTo(292, 196); c.closePath(); });
  fs(() => { c.beginPath(); c.arc(272, 164, 11, 0, Math.PI * 2); });
  c.fillStyle = O; c.beginPath(); c.arc(272, 164, 4, 0, Math.PI * 2); c.fill();
  c.strokeStyle = O; c.lineWidth = 4;
  c.beginPath(); c.moveTo(220, 384); c.lineTo(220, 408); c.lineTo(205, 420); c.moveTo(220, 408); c.lineTo(235, 420); c.stroke();
  c.beginPath(); c.moveTo(272, 382); c.lineTo(272, 406); c.lineTo(257, 418); c.moveTo(272, 406); c.lineTo(287, 418); c.stroke();
}
function drawPenguinLine(c) {
  const O = '#4a3b32', W = '#fffdf5';
  c.lineWidth = 4; c.lineJoin = 'round'; c.lineCap = 'round';
  const fs = (fn) => { c.fillStyle = W; c.strokeStyle = O; fn(); c.fill(); c.stroke(); };
  fs(() => { c.beginPath(); c.ellipse(240, 292, 100, 126, 0, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(146, 300, 24, 70, 0.35, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(334, 300, 24, 70, -0.35, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(240, 332, 76, 90, 0, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(240, 165, 52, 50, 0, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.arc(222, 158, 11, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.arc(258, 158, 11, 0, Math.PI * 2); });
  c.fillStyle = O;
  c.beginPath(); c.arc(222, 158, 4, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(258, 158, 4, 0, Math.PI * 2); c.fill();
  fs(() => { c.beginPath(); c.moveTo(240, 172); c.lineTo(227, 192); c.lineTo(253, 192); c.closePath(); });
  fs(() => { c.beginPath(); c.ellipse(205, 418, 30, 15, 0.1, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(275, 418, 30, 15, -0.1, 0, Math.PI * 2); });
}
function drawFlamingoLine(c) {
  const O = '#4a3b32', W = '#fffdf5';
  c.lineWidth = 4; c.lineJoin = 'round'; c.lineCap = 'round';
  const fs = (fn) => { c.fillStyle = W; c.strokeStyle = O; fn(); c.fill(); c.stroke(); };
  fs(() => { c.beginPath(); c.ellipse(180, 352, 32, 52, 0.5, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(250, 320, 88, 78, 0, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(225, 320, 44, 60, 0.2, 0, Math.PI * 2); });
  fs(() => {
    c.beginPath();
    c.moveTo(262, 250);
    c.quadraticCurveTo(278, 180, 296, 140);
    c.quadraticCurveTo(308, 108, 330, 118);
    c.quadraticCurveTo(318, 160, 300, 210);
    c.quadraticCurveTo(288, 258, 282, 296);
    c.closePath();
  });
  fs(() => { c.beginPath(); c.arc(312, 112, 30, 0, Math.PI * 2); });
  fs(() => {
    c.beginPath();
    c.moveTo(336, 102);
    c.quadraticCurveTo(396, 118, 368, 148);
    c.quadraticCurveTo(352, 138, 338, 126);
    c.closePath();
  });
  fs(() => { c.beginPath(); c.arc(318, 104, 8, 0, Math.PI * 2); });
  c.fillStyle = O; c.beginPath(); c.arc(318, 104, 3.5, 0, Math.PI * 2); c.fill();
  c.strokeStyle = O; c.lineWidth = 5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(238, 395); c.lineTo(230, 468); c.lineTo(212, 478); c.moveTo(230, 468); c.lineTo(244, 478); c.stroke();
  c.beginPath(); c.moveTo(272, 392); c.lineTo(264, 466); c.lineTo(246, 476); c.moveTo(264, 466); c.lineTo(278, 476); c.stroke();
}
function drawRoosterLine(c) {
  const O = '#4a3b32', W = '#fffdf5';
  c.lineWidth = 4; c.lineJoin = 'round'; c.lineCap = 'round';
  const fs = (fn) => { c.fillStyle = W; c.strokeStyle = O; fn(); c.fill(); c.stroke(); };
  fs(() => { c.beginPath(); c.moveTo(150, 280); c.quadraticCurveTo(60, 200, 92, 140); c.quadraticCurveTo(150, 210, 180, 270); c.closePath(); });
  fs(() => { c.beginPath(); c.moveTo(158, 310); c.quadraticCurveTo(55, 280, 62, 220); c.quadraticCurveTo(130, 260, 182, 300); c.closePath(); });
  fs(() => { c.beginPath(); c.ellipse(242, 320, 96, 86, 0, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(205, 320, 38, 56, 0.15, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(290, 340, 44, 54, 0, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.ellipse(258, 238, 42, 56, 0, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.arc(286, 186, 34, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.moveTo(268, 162); c.quadraticCurveTo(270, 128, 288, 134); c.quadraticCurveTo(296, 112, 310, 128); c.quadraticCurveTo(324, 142, 312, 162); c.closePath(); });
  fs(() => { c.beginPath(); c.moveTo(314, 182); c.lineTo(358, 194); c.lineTo(314, 206); c.closePath(); });
  fs(() => { c.beginPath(); c.arc(310, 216, 13, 0, Math.PI * 2); });
  fs(() => { c.beginPath(); c.arc(296, 180, 9, 0, Math.PI * 2); });
  c.fillStyle = O; c.beginPath(); c.arc(296, 180, 4, 0, Math.PI * 2); c.fill();
  c.strokeStyle = O; c.lineWidth = 5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(222, 404); c.lineTo(218, 470); c.lineTo(202, 480); c.moveTo(218, 470); c.lineTo(232, 480); c.stroke();
  c.beginPath(); c.moveTo(268, 402); c.lineTo(264, 468); c.lineTo(248, 478); c.moveTo(264, 468); c.lineTo(278, 478); c.stroke();
}
function drawLineArt(c, id) {
  if (id === 'owl') drawOwlLine(c);
  else if (id === 'parrot') drawParrotLine(c);
  else if (id === 'penguin') drawPenguinLine(c);
  else if (id === 'flamingo') drawFlamingoLine(c);
  else if (id === 'rooster') drawRoosterLine(c);
  else drawSparrowLine(c);
}
function drawBirdPreview(cv, id) {
  const c = cv.getContext('2d');
  const w = cv.width, h = cv.height;
  c.fillStyle = '#fffdf5'; c.fillRect(0, 0, w, h);
  c.save();
  const k = Math.min(w / 480, h / 480);
  c.translate(w / 2 - 240 * k, h / 2 - 250 * k);
  c.scale(k, k);
  drawLineArt(c, id);
  c.restore();
}

// ==================== 泛洪填色（扫描线） ====================
function floodFill(img, x, y, hex) {
  const w = img.width, h = img.height, d = img.data;
  const fr = (hex >> 16) & 255, fg = (hex >> 8) & 255, fb = hex & 255;
  const sx0 = Math.round(x), sy0 = Math.round(y);
  if (sx0 < 0 || sy0 < 0 || sx0 >= w || sy0 >= h) return false;
  const i0 = (sy0 * w + sx0) * 4;
  if (isOutlinePix(d[i0], d[i0 + 1], d[i0 + 2])) return false;
  if (d[i0] === fr && d[i0 + 1] === fg && d[i0 + 2] === fb) return false;
  const stack = [[sx0, sy0]];
  while (stack.length) {
    const [cx, cy] = stack.pop();
    let sx = cx;
    while (sx >= 0) {
      const i = (cy * w + sx) * 4;
      const pr = d[i], pg = d[i + 1], pb = d[i + 2];
      if (isOutlinePix(pr, pg, pb) || (pr === fr && pg === fg && pb === fb)) break;
      sx--;
    }
    sx++;
    let up = false, dn = false;
    while (sx < w) {
      const i = (cy * w + sx) * 4;
      const pr = d[i], pg = d[i + 1], pb = d[i + 2];
      if (isOutlinePix(pr, pg, pb) || (pr === fr && pg === fg && pb === fb)) break;
      d[i] = fr; d[i + 1] = fg; d[i + 2] = fb; d[i + 3] = 255;
      if (cy > 0) {
        const j = ((cy - 1) * w + sx) * 4;
        const ur = d[j], ug = d[j + 1], ub = d[j + 2];
        if (!up && !isOutlinePix(ur, ug, ub) && !(ur === fr && ug === fg && ub === fb)) { stack.push([sx, cy - 1]); up = true; }
        else if (up && (isOutlinePix(ur, ug, ub) || (ur === fr && ug === fg && ub === fb))) up = false;
      }
      if (cy < h - 1) {
        const j = ((cy + 1) * w + sx) * 4;
        const dr = d[j], dg = d[j + 1], db = d[j + 2];
        if (!dn && !isOutlinePix(dr, dg, db) && !(dr === fr && dg === fg && db === fb)) { stack.push([sx, cy + 1]); dn = true; }
        else if (dn && (isOutlinePix(dr, dg, db) || (dr === fr && dg === fg && db === fb))) dn = false;
      }
      sx++;
    }
  }
  return true;
}

// ==================== 调色盘 ====================
let curColor = DRAW_COLORS[0];
function renderPalette(el, selectedId, onPick) {
  el.innerHTML = '';
  for (const c of DRAW_COLORS) {
    const s = document.createElement('button');
    s.className = 'swatch' + (c.id === selectedId ? ' selected' : '');
    s.style.background = c.hex;
    s.title = c.name;
    s.addEventListener('click', () => { sound('ui'); if (onPick) onPick(c); });
    el.appendChild(s);
  }
}

// ==================== 模块A：小鸟填色 ====================
let curBird = 'owl';
let colorsUsed = new Set();
let timerEnabled = false, timeLeft = 0, timerLastSec = -1;
let viewWork = null;   // 画册中当前查看的作品
function canvasArea() {
  const w = window.innerWidth, h = window.innerHeight;
  return { w: w * 0.92, h: h * 0.62 };
}
function fitCanvas(cv, maxW, maxH) {
  const dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 1));
  const size = Math.round(Math.min(maxW, maxH));
  cv.style.width = size + 'px';
  cv.style.height = size + 'px';
  cv.width = Math.min(900, Math.round(size * dpr));
  cv.height = Math.min(900, Math.round(size * dpr));
}
function renderBirdSelect() {
  els.birdGrid.innerHTML = '';
  for (const b of BIRDS) {
    const card = document.createElement('div');
    card.className = 'bird-card';
    const cv = document.createElement('canvas');
    cv.width = 260; cv.height = 180;
    drawBirdPreview(cv, b.id);
    const nm = document.createElement('div'); nm.className = 'bird-name'; nm.textContent = b.emoji + ' ' + b.name;
    const dc = document.createElement('div'); dc.className = 'bird-desc'; dc.textContent = b.desc;
    card.appendChild(cv); card.appendChild(nm); card.appendChild(dc);
    card.addEventListener('click', () => { sound('select'); startColor(b.id); });
    els.birdGrid.appendChild(card);
  }
}
function startColor(birdId) {
  curBird = birdId;
  curColor = DRAW_COLORS[0];
  colorsUsed = new Set();
  const cv = els.colorCanvas;
  const a = canvasArea();
  fitCanvas(cv, a.w, a.h);
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#fffdf5';
  c.fillRect(0, 0, cv.width, cv.height);
  const k = cv.width / 480;
  c.scale(k, k);
  drawLineArt(c, birdId);
  c.setTransform(1, 0, 0, 1, 0, 0);
  const colorPick = (p) => { curColor = p; renderPalette(els.colorPalette, curColor.id, colorPick); };
  renderPalette(els.colorPalette, curColor.id, colorPick);
  timerEnabled = !!save.timerPref;
  timeLeft = timerEnabled ? COLOR_TIME_LIMIT : 0;
  timerLastSec = -1;
  updateTimerUI();
  els.colorTitle.textContent = '🐦 ' + getBird(birdId).name + ' · 填色';
  showScreen('color');
}
els.colorCanvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  ensureAudio();
  const cv = els.colorCanvas;
  const rect = cv.getBoundingClientRect();
  const x = (e.clientX - rect.left) * cv.width / rect.width;
  const y = (e.clientY - rect.top) * cv.height / rect.height;
  const c = cv.getContext('2d');
  const img = c.getImageData(0, 0, cv.width, cv.height);
  const hex = parseInt(curColor.hex.slice(1), 16);
  const changed = floodFill(img, x, y, hex);
  c.putImageData(img, 0, 0);
  if (changed) { sound('place'); colorsUsed.add(curColor.id); }
});
// ==================== 填色限时（30秒可开关） ====================
function toggleTimer() {
  timerEnabled = !timerEnabled;
  save.timerPref = timerEnabled;
  persist();
  timeLeft = timerEnabled ? COLOR_TIME_LIMIT : 0;
  timerLastSec = -1;
  updateTimerUI();
  sound('ui');
}
function updateTimerUI() {
  if (!els.timerPill || !els.btnTimerToggle) return;
  els.timerPill.classList.toggle('hidden', !timerEnabled);
  const sec = Math.max(0, Math.ceil(timeLeft));
  if (sec !== timerLastSec) { timerLastSec = sec; els.timerPill.textContent = '⏱ ' + sec; }
  els.btnTimerToggle.textContent = timerEnabled ? '⏱ 限时填色：开（' + COLOR_TIME_LIMIT + '秒）' : '⏱ 限时填色：关';
}

// ==================== 模块B：单独绘画 ====================
let drawing = false, lastPt = null, brushSize = 10, eraseMode = false;
function startDraw() {
  curColor = DRAW_COLORS[0];
  brushSize = 10; eraseMode = false;
  const cv = els.drawCanvas;
  const a = canvasArea();
  fitCanvas(cv, a.w, a.h);
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, cv.width, cv.height);
  const drawPick = (p) => { curColor = p; renderPalette(els.drawPalette, curColor.id, drawPick); };
  renderPalette(els.drawPalette, curColor.id, drawPick);
  showScreen('draw');
}
function cvPos(cv, e) {
  const rect = cv.getBoundingClientRect();
  return { x: (e.clientX - rect.left) * cv.width / rect.width, y: (e.clientY - rect.top) * cv.height / rect.height };
}
function strokeTo(p0, p1) {
  const cv = els.drawCanvas;
  const c = cv.getContext('2d');
  c.strokeStyle = eraseMode ? '#ffffff' : curColor.hex;
  c.lineWidth = brushSize * (cv.width / 480);
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(p1.x, p1.y); c.stroke();
}
els.drawCanvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  ensureAudio();
  drawing = true;
  lastPt = cvPos(els.drawCanvas, e);
  strokeTo(lastPt, lastPt);
  try { els.drawCanvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
});
els.drawCanvas.addEventListener('pointermove', (e) => {
  if (!drawing) return;
  const p = cvPos(els.drawCanvas, e);
  strokeTo(lastPt, p);
  lastPt = p;
});
els.drawCanvas.addEventListener('pointerup', () => { drawing = false; });
els.drawCanvas.addEventListener('pointercancel', () => { drawing = false; });

// ==================== 保存 ====================
let pendingSave = null;
function openSave(type, birdId) {
  pendingSave = { type: type, bird: birdId || null };
  showScreen('save-dialog');
}
function shrinkDataURL(src, max) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.width * k));
      c.height = Math.max(1, Math.round(im.height * k));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      res(c.toDataURL('image/png'));
    };
    im.onerror = () => res(src);
    im.src = src;
  });
}
function doSave() {
  if (!pendingSave) return;
  const cv = pendingSave.type === 'color' ? els.colorCanvas : els.drawCanvas;
  const src = cv.toDataURL('image/png');
  shrinkDataURL(src, 480).then((img) => {
    save.album.push({ img: img, type: pendingSave.type, bird: pendingSave.bird, time: Date.now() });
    let star = 1;
    if (pendingSave.type === 'color' && colorsUsed.size >= 6) star = 2; // 画得好：多用几种颜色奖励
    save.stars += star;
    save.totalEarned += star;
    persist();
    updateStarDisplay();
    toast('保存成功！+' + star + '⭐');
    pendingSave = null;
    colorsUsed = new Set();
    showScreen('menu');
  }).catch(() => { toast('保存失败，请重试'); });
}

// ==================== 模块C：画册 ====================
function renderAlbum() {
  els.albumGrid.innerHTML = '';
  const list = save.album.slice().sort((a, b) => b.time - a.time);
  if (!list.length) {
    els.albumTip.textContent = '还没有作品，快去画一只小鸟吧！';
    return;
  }
  els.albumTip.textContent = '共 ' + list.length + ' 幅作品 · 按时间倒序';
  for (const wk of list) {
    const item = document.createElement('div');
    item.className = 'album-item';
    const img = document.createElement('img');
    img.src = wk.img;
    const tag = document.createElement('div');
    tag.className = 'ai-tag';
    tag.textContent = wk.type === 'color' ? '🎨填色' : '✏️绘画';
    const tm = document.createElement('div');
    tm.className = 'ai-time';
    const d = new Date(wk.time);
    tm.textContent = (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    item.appendChild(img); item.appendChild(tag); item.appendChild(tm);
    item.addEventListener('click', () => { sound('ui'); openView(wk); });
    els.albumGrid.appendChild(item);
  }
}

// ==================== 领养 / 宠物园 ====================
function openAdopt() {
  resetDailyIfNeeded();
  renderAdopt();
  showScreen('adopt');
}
function drawAdoptScene(c, t) {
  c.clearRect(0, 0, 440, 340);
  if (save.rainbow) {
    const cols = ['#ff6b6b', '#ffd24a', '#7ce86a', '#5ab8f0', '#9b59ff', '#ff7ac8'];
    for (let i = 0; i < 6; i++) {
      c.strokeStyle = cols[i]; c.lineWidth = 12;
      c.beginPath(); c.arc(220, 300, 128 - i * 14, Math.PI, Math.PI * 2); c.stroke();
    }
  }
  c.fillStyle = 'rgba(255,255,255,0.07)';
  c.beginPath(); c.ellipse(220, 300, 140, 38, 0, 0, Math.PI * 2); c.fill();
  drawPet(c, 220, 225, t, 1.15);
  if (save.items.indexOf('feed') >= 0) {
    c.font = '30px sans-serif'; c.textAlign = 'center';
    c.fillText('🌾', 300, 322);
  }
  if (save.items.indexOf('colorlock') >= 0) {
    c.font = '28px sans-serif'; c.textAlign = 'center';
    c.fillText('🔒', 118, 310);
  }
  if (!save.adopted) {
    c.fillStyle = 'rgba(255,255,255,0.6)';
    c.font = '15px "Microsoft YaHei", sans-serif';
    c.textAlign = 'center';
    c.fillText('一只等待主人的小鸟', 220, 332);
  }
}
function drawPet(c, x, y, t, s) {
  const scl = s || 1;
  c.save(); c.translate(x, y); c.scale(scl, scl);
  const hasClothes = save.items.indexOf('clothes') >= 0;
  const st = PET_STYLES[save.petType] || PET_STYLES.sparrow;
  const bodyC = st.body;
  const wingC = st.wing;
  const bellyC = hasClothes ? '#ffd9ec' : st.belly;
  c.translate(0, Math.sin(t * 2) * 3);
  c.fillStyle = wingC;
  c.beginPath(); c.moveTo(-20, 8); c.lineTo(-38, 26); c.lineTo(-18, 22); c.closePath(); c.fill();
  c.fillStyle = bodyC;
  c.beginPath(); c.ellipse(0, 0, 28, 24, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = bellyC;
  c.beginPath(); c.ellipse(4, 8, 16, 12, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = wingC;
  c.save(); c.translate(-8, -2); c.rotate(Math.sin(t) * 0.4);
  c.beginPath(); c.ellipse(-8, 4, 14, 9, 0.3, 0, Math.PI * 2); c.fill(); c.restore();
  c.fillStyle = bodyC;
  c.beginPath(); c.arc(8, -22, 17, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(13, -24, 5.5, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#222'; c.beginPath(); c.arc(14, -24, 2.8, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ff8c42';
  c.beginPath(); c.moveTo(21, -20); c.lineTo(33, -16); c.lineTo(21, -12); c.closePath(); c.fill();
  if (save.items.indexOf('hat') >= 0) {
    c.fillStyle = '#ff5a8a';
    c.beginPath(); c.arc(8, -37, 12, Math.PI, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.fillRect(-1, -39, 19, 4);
  }
  if (hasClothes) {
    c.fillStyle = '#ff5a8a';
    c.beginPath(); c.arc(6, -8, 4, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(3, -8); c.lineTo(-6, -14); c.lineTo(-2, -6); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(9, -8); c.lineTo(18, -14); c.lineTo(14, -6); c.closePath(); c.fill();
  }
  c.strokeStyle = '#e0a800'; c.lineWidth = 3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-6, 24); c.lineTo(-6, 32); c.moveTo(6, 24); c.lineTo(6, 32); c.stroke();
  c.restore();
}
function renderAdopt() {
  const unlocked = save.adopted || save.totalEarned >= ADOPT_UNLOCK_STARS;
  els.adoptTitle.textContent = save.adopted ? '🐣 宠物园' : '🐣 领养小鸟';
  els.adoptBody.innerHTML = '';
  const cv = document.createElement('canvas');
  cv.className = 'adopt-body-canvas';
  cv.width = 440; cv.height = 340;
  drawAdoptScene(cv.getContext('2d'), 0);
  els.adoptBody.appendChild(cv);
  els.pebble.textContent = save.pebbleDone ? '🦄' : '🪨';
  els.pebble.classList.toggle('done', !!save.pebbleDone);
  els.petHearts.textContent = '❤ ' + save.hearts;
  if (!save.adopted) {
    const p = document.createElement('p');
    p.className = 'subtitle';
    p.textContent = unlocked ? '累计满 10 颗，消耗 10 颗星星领养一只小鸟！' : ('还差 ' + (ADOPT_UNLOCK_STARS - save.totalEarned) + ' 颗累计星星解锁领养');
    els.adoptBody.appendChild(p);
    const btn = document.createElement('button');
    btn.className = 'btn btn-primary';
    btn.textContent = '🐣 领养（10⭐）';
    btn.disabled = !unlocked || save.stars < ADOPT_COST;
    btn.addEventListener('click', () => {
      if (save.stars < ADOPT_COST) { toast('星星不足'); return; }
      save.stars -= ADOPT_COST;
      save.adopted = true;
      save.hearts += 1;
      persist(); sound('buy'); sound('chime');
      renderAdopt(); updateStarDisplay();
    });
    els.adoptBody.appendChild(btn);
    els.btnFeed.disabled = true;
    els.btnPlay.disabled = true;
    els.dailyTip.textContent = unlocked ? ('你有 ⭐' + save.stars + ' 颗，领养后进入宠物园') : '继续画画赚星星吧！';
    els.petItems.innerHTML = '';
    return;
  }
  renderPetTypes();
  renderPetItems();
  updatePetButtons();
}
function renderPetTypes() {
  if (!els.petTypes) return;
  els.petTypes.innerHTML = '';
  for (const b of BIRDS) {
    const owned = save.unlockedPets.indexOf(b.id) >= 0;
    const chip = document.createElement('div');
    chip.className = 'pet-type' + (owned ? ' owned' : '') + (save.petType === b.id ? ' active' : '');
    chip.textContent = (owned ? (save.petType === b.id ? '● ' : '') + b.emoji : '⭐' + PET_PRICE) + ' ' + b.name;
    chip.addEventListener('click', () => {
      if (owned) {
        save.petType = b.id;
        persist(); sound('select'); renderAdopt();
      } else if (save.stars >= PET_PRICE) {
        save.stars -= PET_PRICE;
        save.unlockedPets.push(b.id);
        save.petType = b.id;
        persist(); sound('buy'); renderAdopt(); updateStarDisplay();
      } else {
        toast('星星不足（需 ' + PET_PRICE + '⭐）');
      }
    });
    els.petTypes.appendChild(chip);
  }
}
function renderPetItems() {
  els.petItems.innerHTML = '';
  for (const it of ADOPT_ITEMS) {
    const owned = save.items.indexOf(it.id) >= 0;
    const div = document.createElement('div');
    div.className = 'adopt-item' + (owned ? ' owned' : '');
    div.innerHTML = it.icon + ' ' + it.name + (owned ? ' ✅' : ' <span class="price">⭐' + it.price + '</span>');
    if (!owned) {
      div.addEventListener('click', () => {
        if (save.stars < it.price) { toast('星星不足'); return; }
        save.stars -= it.price;
        save.items.push(it.id);
        persist(); sound('buy'); renderAdopt(); updateStarDisplay();
      });
    }
    els.petItems.appendChild(div);
  }
}
function updatePetButtons() {
  const remainFeed = DAILY_FEED_LIMIT - save.feedToday;
  const remainPlay = DAILY_PLAY_LIMIT - save.playToday;
  els.btnFeed.disabled = remainFeed <= 0;
  els.btnFeed.textContent = remainFeed > 0 ? '🍗 投喂（今日剩 ' + remainFeed + '）' : '🍗 今日已投喂完成';
  els.btnPlay.disabled = remainPlay <= 0;
  els.btnPlay.textContent = remainPlay > 0 ? '🎾 玩玩（今日剩 ' + remainPlay + '）' : '🎾 今日已玩完成';
  const feedDone = remainFeed <= 0, playDone = remainPlay <= 0;
  els.dailyTip.textContent = (feedDone && playDone) ? '✅ 今日任务已完成！' : ('每日投喂/玩耍各 5 次 · ⭐' + save.stars + ' · ❤' + save.hearts);
}
function doFeed() {
  resetDailyIfNeeded();
  if (save.feedToday >= DAILY_FEED_LIMIT) return;
  save.feedToday++;
  save.hearts++;
  persist(); sound('feed'); sound('chirp');
  const remain = DAILY_FEED_LIMIT - save.feedToday;
  toast(remain > 0 ? '🍗 还剩 ' + remain + ' 次' : '🍗 投喂完成！');
  renderAdopt();
}
function doPlay() {
  resetDailyIfNeeded();
  if (save.playToday >= DAILY_PLAY_LIMIT) return;
  save.playToday++;
  save.hearts++;
  persist(); sound('win'); sound('chirp');
  const remain = DAILY_PLAY_LIMIT - save.playToday;
  toast(remain > 0 ? '🎾 还剩 ' + remain + ' 次' : '🎾 玩够啦！');
  renderAdopt();
}

// ==================== 画册大图操作 ====================
function openView(wk) {
  viewWork = wk;
  els.viewImg.src = wk.img;
  showScreen('album-view');
}

// ==================== 主循环 ====================
function easeOut(k) { return 1 - (1 - k) * (1 - k); }
function draw(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a1130'); g.addColorStop(0.72, '#18275c'); g.addColorStop(1, '#0d1633');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 22; i++) {
    const sx = (i * 47) % W, sy = (i * 71) % 180;
    ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(t * 2 + i));
    ctx.fillStyle = '#cfe0ff'; ctx.fillRect(sx, sy, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
  if (screen === 'menu') {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.62, 220, 60, 0, 0, Math.PI * 2); ctx.fill();
    drawPet(ctx, W * 0.5, H * 0.42, t, 1.25);
    ctx.font = '26px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('🎨', W * 0.5, H * 0.20 + Math.sin(t * 1.5) * 6);
  }
}
function update(dt, t) {
  // 填色限时倒计时
  if (screen === 'color' && timerEnabled) {
    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      timerEnabled = false;
      save.timerPref = false;
      persist();
      updateTimerUI();
      sound('timeup');
      openSave('color', curBird);
    } else {
      updateTimerUI();
    }
  }
  // 宠物园爱心随时间增长（每 30 秒 +1）
  if (screen === 'adopt' && save.adopted) {
    const nowMs = Date.now();
    if (!save.lastHeartTime) save.lastHeartTime = nowMs;
    if (nowMs - save.lastHeartTime >= HEART_INTERVAL_MS) {
      save.lastHeartTime = nowMs;
      if (save.hearts < 50) save.hearts++;
      persist();
      els.petHearts.textContent = '❤ ' + save.hearts;
      toast('❤ 爱心 +1（在宠物园待了一会儿）');
    }
  }
}
function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  update(dt, t);
  if (screen === 'adopt' && save.adopted) {
    const cv = els.adoptBody.querySelector ? els.adoptBody.querySelector('canvas') : null;
    if (cv) drawAdoptScene(cv.getContext('2d'), t);
  }
  draw(t);
  requestAnimationFrame(loop);
}

// ==================== 按钮 ====================
function wire(el, fn) { if (el) el.addEventListener('click', () => { ensureAudio(); fn(); }); }
wire(els.btnColor, () => { sound('ui'); renderBirdSelect(); showScreen('color-select'); });
wire(els.btnDraw, () => { sound('ui'); startDraw(); });
wire(els.btnAlbum, () => { sound('ui'); renderAlbum(); showScreen('album'); });
wire(els.btnAdopt, () => { sound('ui'); openAdopt(); });
wire(els.btnCollection, () => { location.href = '../'; });
wire(els.btnCsBack, () => { sound('ui'); showScreen('menu'); });
wire(els.btnColorBack, () => { sound('ui'); showScreen('color-select'); });
wire(els.btnDrawBack, () => { sound('ui'); showScreen('menu'); });
wire(els.btnColorDone, () => { sound('ui'); sound('win'); openSave('color', curBird); });
wire(els.btnTimerToggle, () => toggleTimer());
wire(els.btnDrawDone, () => { sound('ui'); sound('win'); openSave('draw'); });
wire(els.btnSaveYes, () => { ensureAudio(); doSave(); });
wire(els.btnSaveNo, () => {
  sound('ui');
  toast('下次再保存吧~');
  const backTo = pendingSave && pendingSave.type === 'color' ? 'color-select' : 'menu';
  pendingSave = null;
  colorsUsed = new Set();
  showScreen(backTo);
  updateStarDisplay();
});
wire(els.btnAlbumBack, () => { sound('ui'); showScreen('menu'); });
wire(els.btnViewClose, () => { sound('ui'); showScreen('album'); });
wire(els.btnViewRedraw, () => {
  if (!viewWork) return;
  const type = viewWork.type, bird = viewWork.bird;
  sound('select');
  showScreen('menu');
  if (type === 'color' && bird) startColor(bird);
  else startDraw();
});
wire(els.btnViewDel, () => {
  if (!viewWork) return;
  els.confirmMsg.textContent = '删除这幅作品？删除后无法恢复';
  sound('ui');
  showScreen('confirm-dialog');
});
wire(els.btnConfirmYes, () => {
  if (viewWork) {
    const idx = save.album.indexOf(viewWork);
    if (idx >= 0) { save.album.splice(idx, 1); persist(); sound('remove'); toast('已删除'); }
  }
  viewWork = null;
  showScreen('album');
  renderAlbum();
});
wire(els.btnConfirmNo, () => { sound('ui'); showScreen('album-view'); });
wire(els.btnFeed, () => doFeed());
wire(els.btnPlay, () => doPlay());
wire(els.btnAdoptBack, () => { sound('ui'); showScreen('menu'); updateStarDisplay(); });

// 画笔粗细
document.querySelectorAll('.brush-btn[data-s]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.brush-btn[data-s]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    brushSize = parseInt(btn.dataset.s, 10);
    eraseMode = !!btn.dataset.erase;
    sound('ui');
  });
});
wire(els.btnClear, () => {
  const cv = els.drawCanvas;
  const c = cv.getContext('2d');
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, cv.width, cv.height);
  c.restore();
  sound('remove');
});
wire(els.pebble, () => {
  if (save.pebbleDone) { toast('🦄 万能动物已经醒啦！'); return; }
  save.pebble++;
  persist(); sound('tick');
  if (save.pebble >= PEBBLE_TAPS) {
    save.pebbleDone = true;
    save.hearts += 2;
    persist(); sound('chime');
    toast('🦄 碎石子打开了！获得万能动物 +2❤');
  } else {
    toast('🪨 敲碎石子...（' + save.pebble + '/' + PEBBLE_TAPS + '）');
  }
  renderAdopt();
});

// ==================== 启动 ====================
window.addEventListener('pointerdown', () => ensureAudio(), { once: true });
updateStarDisplay();
showScreen('menu');
let last = performance.now();
requestAnimationFrame(loop);

// 调试钩子
if (typeof window !== 'undefined' && window.__BDPT_DEBUG__) {
  window.__BDPT__ = {
    get save() { return save; },
    get screen() { return screen; },
    startDraw, startColor, renderAlbum, openAdopt, doFeed, doPlay, doSave, updateStarDisplay,
    floodFill, drawLineArt, update, toggleTimer, openView, renderPetTypes,
    get colorsUsed() { return colorsUsed; },
    get pendingSave() { return pendingSave; },
    get timeLeft() { return timeLeft; },
    get viewWork() { return viewWork; }
  };
}
})();
