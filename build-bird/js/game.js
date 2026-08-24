/* =========================================================
   小鸟的建造想象力 · 核心逻辑
   场景选择 → 3分钟建造 → 确认 → 小鸟+小人入住动画
   年份线性解锁（一年~十六年）· 星星 · 领养小鸟养成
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
  const scale = s * DPR; // 内部分辨率 = 显示尺寸 x DPR，始终高清
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  canvas.style.width = (W * s) + 'px';
  canvas.style.height = (H * s) + 'px';
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ==================== 存档 ====================
const SAVE_KEY = 'buildbird_save_v1';
function defaultSave() {
  return { stars: 0, totalEarned: 0, year: 0, adopted: false, items: [], feedToday: 0, playToday: 0, lastDate: '' };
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
  menu: $('menu'), menuStars: $('menu-stars'), menuYear: $('menu-year'), adoptTip: $('adopt-tip'),
  sceneSelect: $('scene-select'), catTabs: $('cat-tabs'), sceneGrid: $('scene-grid'),
  build: $('build'), buildYear: $('build-year'), buildTimer: $('build-timer'), buildTip: $('build-tip'), buildSvg: $('build-svg'), buildGesture: $('build-gesture'),
  catBtn: $('cat-btn'), pbCat: $('pb-cat'), pbSel: $('pb-sel'),
  paletteDrawer: $('palette-drawer'), drawerBackdrop: $('drawer-backdrop'), catList: $('cat-list'), stripItems: $('strip-items'), btnDrawerClose: $('btn-drawer-close'), delBtn: $('del-btn'),
  confirm: $('confirm'),
  complete: $('complete'), completeCanvas: $('complete-canvas'), completeMsg: $('complete-msg'),
  adopt: $('adopt'), adoptBody: $('adopt-body'), dailyTip: $('daily-tip'),
  btnBuild: $('btn-build'), btnAdopt: $('btn-adopt'), btnCollection: $('btn-collection'),
  btnSceneBack: $('btn-scene-back'), btnDone: $('btn-done'),
  btnEdit: $('btn-edit'), btnConfirm: $('btn-confirm'), btnNext: $('btn-next'),
  btnFeed: $('btn-feed'), btnPlay: $('btn-play'), btnAdoptBack: $('btn-adopt-back'), btnAddMore: $('btn-addmore'),
  collection: $('collection'), colTabs: $('col-tabs'), colGrid: $('col-grid'), colTip: $('col-tip'),
  btnGallery: $('btn-gallery'), btnColBack: $('btn-col-back')
};

// ==================== 工具 ====================
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);
function getGround(id) { return GROUNDS.find(g => g.id === id) || GROUNDS[0]; }
function getBCat(id) { return BUILDING_CATEGORIES.find(c => c.id === id) || BUILDING_CATEGORIES[0]; }
function getBuilding(bId) { return ALL_BUILDINGS.find(b => b.id === bId) || ALL_BUILDINGS[0]; }
function getBird(id) { return BIRD_COLLECTION.find(b => b.id === id) || BIRD_COLLECTION[0]; }
function getPerson(id) { return PERSON_COLLECTION.find(p => p.id === id) || PERSON_COLLECTION[0]; }
function unlockedBirds() { return BIRD_COLLECTION.filter(b => save.totalEarned >= b.unlock); }
function unlockedPeople() { return PERSON_COLLECTION.filter(p => save.totalEarned >= p.unlock); }
function randomUnlockedBird() { const u = unlockedBirds(); return u[Math.floor(Math.random() * u.length)] || BIRD_COLLECTION[0]; }
function randomUnlockedPeople(n) { const u = unlockedPeople(); const arr = []; for (let i = 0; i < n; i++) arr.push(u[Math.floor(Math.random() * u.length)] || PERSON_COLLECTION[0]); return arr; }
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}
function isoDiamond(c, x, y, w, h) {
  c.beginPath();
  c.moveTo(x, y - h);
  c.lineTo(x + w, y);
  c.lineTo(x, y + h);
  c.lineTo(x - w, y);
  c.closePath();
}
function isoBox(c, x, y, w, h, depth, topColor, leftColor, rightColor) {
  const x0 = x - w, x1 = x, x2 = x + w;
  const tBack = y - h - depth, tMid = y - h, tFront = y - h + depth;
  const bMid = y, bFront = y + depth;
  // 右面（最深）
  c.fillStyle = rightColor;
  c.beginPath(); c.moveTo(x1, tFront); c.lineTo(x2, tMid); c.lineTo(x2, bMid); c.lineTo(x1, bFront); c.closePath(); c.fill();
  // 左面（中间）
  c.fillStyle = leftColor;
  c.beginPath(); c.moveTo(x1, tFront); c.lineTo(x0, tMid); c.lineTo(x0, bMid); c.lineTo(x1, bFront); c.closePath(); c.fill();
  // 顶面（最亮）
  c.fillStyle = topColor;
  c.beginPath(); c.moveTo(x1, tBack); c.lineTo(x2, tMid); c.lineTo(x1, tFront); c.lineTo(x0, tMid); c.closePath(); c.fill();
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
    case 'place': tone(500, 700, 0.08, 'sine', 0.1); break;
    case 'ui': tone(500, 700, 0.06, 'sine', 0.07); break;
    case 'star': tone(660, 660, 0.08, 'sine', 0.12); setTimeout(() => tone(990, 990, 0.1, 'sine', 0.12), 90); break;
    case 'win': tone(523, 523, 0.1, 'sine', 0.12); setTimeout(() => tone(659, 659, 0.1, 'sine', 0.12), 110); setTimeout(() => tone(784, 784, 0.16, 'sine', 0.12), 220); break;
    case 'feed': tone(700, 500, 0.12, 'triangle', 0.1); break;
    case 'select': tone(620, 840, 0.07, 'triangle', 0.09); break;
    case 'remove': tone(320, 150, 0.12, 'square', 0.06); break;
    case 'tick': tone(920, 920, 0.05, 'square', 0.05); break;
    case 'timeup': tone(660, 660, 0.08, 'sine', 0.1); setTimeout(() => tone(880, 880, 0.1, 'sine', 0.1), 100); break;
    case 'confirm': tone(520, 700, 0.08, 'sine', 0.09); break;
    case 'chime': tone(784, 784, 0.1, 'sine', 0.12); setTimeout(() => tone(1046, 1046, 0.14, 'sine', 0.12), 110); break;
    case 'buy': tone(700, 700, 0.07, 'sine', 0.1); setTimeout(() => tone(940, 940, 0.1, 'sine', 0.1), 90); break;
    case 'chirp': tone(1500, 1900, 0.12, 'sine', 0.06); break;
  }
}

// ==================== 输入 ====================
// 建造：点击画布放置建筑（伪3D 等距网格，地面 45°）
const ISO_COLS = 9, ISO_ROWS = 7;
const ISO_CW = 100, ISO_CH = 50;
const ISO_OX = W / 2, ISO_OY = 150;
function isoCenter(r, c) {
  return { x: ISO_OX + (c - r) * (ISO_CW / 2), y: ISO_OY + (r + c) * (ISO_CH / 2) };
}
function hitIsoCell(x, y) {
  const u = (x - ISO_OX) / (ISO_CW / 2);
  const v = (y - ISO_OY) / (ISO_CH / 2);
  const r = Math.round((v - u) / 2);
  const c = Math.round((v + u) / 2);
  if (r < 0 || r >= ISO_ROWS || c < 0 || c >= ISO_COLS) return null;
  const p = isoCenter(r, c);
  const dx = Math.abs(x - p.x) / (ISO_CW / 2), dy = Math.abs(y - p.y) / (ISO_CH / 2);
  return (dx + dy <= 1.05) ? { r, c } : null;
}
// 建造手势层：单指点击=放置，双指=捏合缩放，单指拖动=平移（放大后）
const gestureEl = els.buildGesture;
if (gestureEl) {
  gestureEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY };
    zoomP.set(e.pointerId, p);
    pinchStartDist = zoomP.size >= 2 ? pinchDist2() : 0;
    if (gestureEl.setPointerCapture) { try { gestureEl.setPointerCapture(e.pointerId); } catch (err) {} }
  });
  gestureEl.addEventListener('pointermove', (e) => {
    const p = zoomP.get(e.pointerId);
    if (!p) return;
    const prev = { x: p.x, y: p.y };
    p.x = e.clientX; p.y = e.clientY;
    if (zoomP.size >= 2) {
      const d = pinchDist2();
      if (pinchStartDist > 4) {
        const scale = pinchStartDist / d;
        const r = gestureEl.getBoundingClientRect();
        const mid = { x: (p.x + prev.x) / 2, y: (p.y + prev.y) / 2 };
        const lm = toCanvas(mid.x, mid.y);
        vw.w = clamp(vw.w * scale, MIN_VW_W, W);
        vw.h = vw.w * (H / W);
        const fx = (mid.x - r.left) / r.width, fy = (mid.y - r.top) / r.height;
        vw.x = lm.x - fx * vw.w;
        vw.y = lm.y - fy * vw.h;
        vw.x = clamp(vw.x, 0, W - vw.w);
        vw.y = clamp(vw.y, 0, H - vw.h);
        applyViewBox();
      }
      pinchStartDist = d;
    } else if (zoomP.size === 1 && vw.w < W - 0.5) {
      const r = gestureEl.getBoundingClientRect();
      vw.x -= (e.clientX - prev.x) * (vw.w / r.width);
      vw.y -= (e.clientY - prev.y) * (vw.h / r.height);
      vw.x = clamp(vw.x, 0, W - vw.w);
      vw.y = clamp(vw.y, 0, H - vw.h);
      applyViewBox();
    }
  });
  gestureEl.addEventListener('pointerup', (e) => {
    const p = zoomP.get(e.pointerId);
    if (!p) return;
    const moved = Math.hypot(e.clientX - p.sx, e.clientY - p.sy);
    zoomP.delete(e.pointerId);
    pinchStartDist = zoomP.size >= 2 ? pinchDist2() : 0;
    if (moved < 8 && zoomP.size === 0) {
      const lp = toCanvas(e.clientX, e.clientY);
      const cell = hitIsoCell(lp.x, lp.y);
      if (cell) placeAtCell(cell);
    }
  });
  gestureEl.addEventListener('pointercancel', (e) => { zoomP.delete(e.pointerId); pinchStartDist = zoomP.size >= 2 ? pinchDist2() : 0; });
}
function toCanvas(cx, cy) {
  const r = canvas.getBoundingClientRect();
  return { x: vw.x + (cx - r.left) / r.width * vw.w, y: vw.y + (cy - r.top) / r.height * vw.h };
}
function placeAtCell(cell) {
  if (screen !== 'build') return;
  if (grid[cell.r][cell.c]) {
    setDelTarget(cell);
  } else {
    hideDelButton();
  }
}
function applyViewBox() {
  if (els.buildSvg) els.buildSvg.setAttribute('viewBox', vw.x.toFixed(1) + ' ' + vw.y.toFixed(1) + ' ' + vw.w.toFixed(1) + ' ' + vw.h.toFixed(1));
}
function resetView() {
  vw = { x: 0, y: 0, w: W, h: H };
  zoomP.clear();
  pinchStartDist = 0;
  applyViewBox();
}
function pinchDist2() { const a = [...zoomP.values()]; return a.length >= 2 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0; }
// 拖拽放置：从「居家」按住建筑拖到地面
window.addEventListener('pointermove', (e) => {
  if (!dragState) return;
  const moved = Math.hypot(e.clientX - dragState.sx, e.clientY - dragState.sy);
  if (moved > 8 && !dragState.active) { dragState.active = true; closeDrawer(); }
  if (dragState.active) {
    const p = toCanvas(e.clientX, e.clientY);
    dragState.x = p.x; dragState.y = p.y;
    dragState.cell = hitIsoCell(p.x, p.y);
    updateGhostSVG();
  }
});
window.addEventListener('pointerup', (e) => {
  if (!dragState) return;
  if (dragState.active) {
    if (dragState.cell) {
      grid[dragState.cell.r][dragState.cell.c] = dragState.b;
      sound('place');
      renderBuildSVG();
      spawnBuildingFX(dragState.cell.r, dragState.cell.c);
      placedCount++;
      if (placedCount === 1) { buildRunning = false; lastTickSec = -1; setTimeout(openConfirm, 1400); }
      hideDelButton();
    }
    closeDrawer();
  } else {
    // 拖动放置：轻点横条建筑不选中，只支持按住拖到地面放置
  }
  dragState = null;
  updateGhostSVG(); // 拖拽结束清空幽灵（修复重影）
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('pointerdown', () => ensureAudio(), { once: true });
window.addEventListener('blur', () => { if (screen === 'build') openConfirm(); });

// ==================== 游戏状态 ====================
let screen = 'menu';
let curGround = 'grass';
let curBCat = 'house';
let grid = [];
let selectedBuilding = null;
let delTarget = null;      // 点击画布建筑后选中的待删除格
let buildTime = 0;          // 剩余秒
let buildRunning = false;
let completeT = 0;          // 完成动画时间
let firstDoneShown = false;
let menuT = 0;
let lastTickSec = -1;
let menuBird = BIRD_COLLECTION[0];
let completeBird = BIRD_COLLECTION[0];
let completeOwner = PERSON_COLLECTION[0];
let completeKids = [PERSON_COLLECTION[0], PERSON_COLLECTION[1], PERSON_COLLECTION[1]];
let dragState = null;   // 拖拽建筑 { b, sx, sy, x, y, cell, active }
let placedCount = 0;    // 已放置数量（首个放置后跳到完成确认）
let completionRewarded = false; // 完成奖励是否已发放（继续添加后再完成不重复发）
let vw = { x: 0, y: 0, w: W, h: H };        // 建造场景 viewBox（双指缩放/平移）
const zoomP = new Map();
let pinchStartDist = 0;
const MIN_VW_W = 260;
let suppressNextPaletteClick = false;
let spawnFX = [];        // 放置特效：小鸟/小人立刻飞出

// ==================== 屏幕 ====================
function showScreen(name) {
  screen = name;
  if (name === 'menu') menuBird = randomUnlockedBird();
  const set = (el, on) => { if (el) el.classList.toggle('hidden', !on); };
  set(els.menu, name === 'menu');
  set(els.sceneSelect, name === 'scene-select');
  set(els.build, name === 'build');
  set(els.confirm, name === 'confirm');
  set(els.complete, name === 'complete');
  set(els.adopt, name === 'adopt');
  set(els.collection, name === 'collection');
  if (els.buildSvg) els.buildSvg.classList.toggle('hidden', !(name === 'build' || name === 'confirm'));
  if (els.buildGesture) els.buildGesture.classList.toggle('hidden', !(name === 'build' || name === 'confirm'));
}
function updateStarDisplay() {
  els.menuStars.textContent = save.stars;
  const y = save.year;
  els.menuYear.textContent = y >= 16 ? '已完成十六年 🎉' : (y === 0 ? '尚未开始' : '已建 ' + YEAR_NAMES[y - 1]);
  const adoptUnlocked = save.adopted || save.stars >= ADOPT_UNLOCK_STARS;
  els.btnAdopt.disabled = !adoptUnlocked;
  els.btnAdopt.textContent = save.adopted ? '🐣 领养小鸟' : (adoptUnlocked ? '🐣 领养小鸟' : '🔒 领养小鸟（10⭐解锁）');
  if (els.adoptTip) els.adoptTip.classList.toggle('hidden', adoptUnlocked);
}
function addStars(n) {
  save.stars += n;
  persist();
  updateStarDisplay();
}// ==================== 场景选择 ====================
function renderGroundSelect() {
  els.catTabs.innerHTML = '';
  els.sceneGrid.innerHTML = '';
  const tab = document.createElement('div');
  tab.className = 'cat-tab active';
  tab.textContent = '先选一块地面';
  els.catTabs.appendChild(tab);
  for (const g of GROUNDS) {
    const card = document.createElement('div');
    card.className = 'scene-card';
    const cv = document.createElement('canvas');
    cv.width = 600; cv.height = 240;
    drawScenePreview(cv.getContext('2d'), g);
    const nm = document.createElement('div');
    nm.className = 'scene-name'; nm.textContent = g.name;
    card.appendChild(cv); card.appendChild(nm);
    card.addEventListener('click', () => { curGround = g.id; sound('ui'); startBuild(g.id); });
    els.sceneGrid.appendChild(card);
  }
}

// ==================== 建造 ====================
function startBuild(groundId) {
  curGround = groundId;
  curBCat = 'house';
  grid = [];
  for (let i = 0; i < ISO_ROWS; i++) grid.push(new Array(ISO_COLS).fill(null));
  selectedBuilding = null;
  buildTime = BUILD_TIME_LIMIT;
  buildRunning = true;
  lastTickSec = -1;
  placedCount = 0;
  completionRewarded = false;
  spawnFX = [];
  resetView();
  hideDelButton();
  renderStrip();
  updatePaletteBar();
  closeDrawer();
  renderBuildSVG();
  updateBuildHUD();
  els.buildTip.textContent = '从下方横条按住建筑，拖到地面放置；点已放好的建筑可删除';
  showScreen('build');
}
function renderCatList() {
  if (!els.catList) return;
  els.catList.innerHTML = '';
  for (const cat of BUILDING_CATEGORIES) {
    const opt = document.createElement('div');
    opt.className = 'cat-opt' + (cat.id === curBCat ? ' active' : '');
    const nm = document.createElement('div');
    nm.className = 'co-name';
    const icon = cat.id === 'house' ? '🏠' : (cat.id === 'school' ? '🏫' : (cat.id === 'shop' ? '🛍️' : '🌳'));
    nm.textContent = icon + ' ' + cat.name;
    const dc = document.createElement('div');
    dc.className = 'co-desc';
    dc.textContent = cat.buildings.length + ' 种建筑 · 按住可拖到地面';
    opt.appendChild(nm); opt.appendChild(dc);
    opt.addEventListener('click', () => { sound('ui'); selectCategory(cat.id); });
    els.catList.appendChild(opt);
  }
}
function selectCategory(catId) {
  curBCat = catId;
  hideDelButton();
  renderStrip();
  updatePaletteBar();
  closeDrawer();
}
function renderStrip() {
  if (!els.stripItems) return;
  els.stripItems.innerHTML = '';
  const cat = getBCat(curBCat);
  for (const b of cat.buildings) {
    const it = document.createElement('div');
    it.className = 'strip-item';
    const cv = document.createElement('canvas');
    cv.width = 288; cv.height = 208;
    drawPlacedBuilding(cv.getContext('2d'), b, 144, 168, 0);
    const nm = document.createElement('span');
    nm.className = 'p-name'; nm.textContent = b.name;
    it.appendChild(cv); it.appendChild(nm);
    it.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      hideDelButton();
      dragState = { b: b.id, sx: e.clientX, sy: e.clientY, x: 0, y: 0, cell: null, active: false };
      if (it.setPointerCapture) { try { it.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
    });
    els.stripItems.appendChild(it);
  }
}
function updatePaletteBar() {
  if (!els.pbCat || !els.pbSel) return;
  const cat = getBCat(curBCat);
  const icon = cat.id === 'house' ? '🏠' : (cat.id === 'school' ? '🏫' : (cat.id === 'shop' ? '🛍️' : '🌳'));
  els.pbCat.textContent = icon + ' ' + cat.name;
  els.pbSel.textContent = '换类型 ▾';
}
function toggleDrawer() {
  renderCatList();
  const open = els.paletteDrawer.classList.contains('hidden');
  els.paletteDrawer.classList.toggle('hidden', !open);
  els.drawerBackdrop.classList.toggle('hidden', !open);
}
function closeDrawer() {
  if (els.paletteDrawer) { els.paletteDrawer.classList.add('hidden'); }
  if (els.drawerBackdrop) { els.drawerBackdrop.classList.add('hidden'); }
}
// ==================== 建筑删除 ====================
function setDelTarget(cell) {
  delTarget = { r: cell.r, c: cell.c };
  renderBuildSVG();
  updateDelButton();
}
function hideDelButton() {
  delTarget = null;
  if (els.delBtn) els.delBtn.classList.add('hidden');
}
function updateDelButton() {
  const btn = els.delBtn;
  if (!btn) return;
  if (!delTarget) { btn.classList.add('hidden'); return; }
  const svg = els.buildSvg;
  if (!svg) return;
  const p = isoCenter(delTarget.r, delTarget.c);
  const vb = (svg.getAttribute('viewBox') || '0 0 960 640').split(/\s+/).map(Number);
  const rect = svg.getBoundingClientRect();
  const x = rect.left + (p.x - vb[0]) / vb[2] * rect.width;
  const y = rect.top + (p.y - vb[1]) / vb[3] * rect.height;
  btn.style.left = x + 'px';
  btn.style.top = y + 'px';
  btn.classList.remove('hidden');
}
function deleteDelTarget() {
  if (!delTarget) return;
  const r = delTarget.r, c = delTarget.c;
  if (grid[r] && grid[r][c]) {
    grid[r][c] = null;
    sound('remove');
    renderBuildSVG();
  }
  hideDelButton();
}
function updateBuildHUD() {
  const yIdx = Math.min(save.year, 15);
  els.buildYear.textContent = save.year >= 16 ? '再做一年（已满十六年）' : '做 ' + YEAR_NAMES[yIdx];
  const m = Math.floor(buildTime / 60), s = Math.floor(buildTime % 60);
  els.buildTimer.textContent = '⏱ ' + m + ':' + String(s).padStart(2, '0');
}
function openConfirm() {
  if (screen !== 'build') return;
  buildRunning = false;
  lastTickSec = -1;
  hideDelButton();
  sound('confirm');
  showScreen('confirm');
}

// ==================== 完成 ====================
function startComplete() {
  completeT = 0;
  spawnFX = [];
  hideDelButton();
  const isReward = !completionRewarded;
  let newYear = save.year;
  if (isReward) {
    completionRewarded = true;
    // 奖励：+1 星，年份 +1（最多十六年）——只在真正完成时发一次
    save.stars += 1;
    save.totalEarned += 1;
    newYear = save.year + 1;
    if (save.year < 16) save.year++;
    persist();
  }
  completeBird = randomUnlockedBird();
  const people = randomUnlockedPeople(4);
  completeOwner = people[0];
  completeKids = people.slice(1);
  let msg = isReward ? '第一次好了，你可以再玩一次！ +1⭐' : '加建完成！可继续添加或领取奖励';
  sound('chime');
  if (newYear === 1) msg += '\n🎓 解锁年份：做一年';
  else if (save.year >= 16) msg += '\n🏆 十六年全部完成！';
  else msg += '\n下一年：做' + YEAR_NAMES[Math.min(save.year, 15)];
  els.completeMsg.textContent = msg;
  updateStarDisplay();
  showScreen('complete');
}

// ==================== 图鉴（小鸟/人物） ====================
function renderCollection(tab) {
  tab = tab || 'bird';
  els.colTabs.innerHTML = '';
  for (const t of [['bird', '🐦 小鸟'], ['person', '🧑 人物']]) {
    const tb = document.createElement('div');
    tb.className = 'cat-tab' + (tab === t[0] ? ' active' : '');
    tb.textContent = t[1];
    tb.addEventListener('click', () => { sound('ui'); renderCollection(t[0]); });
    els.colTabs.appendChild(tb);
  }
  els.colGrid.innerHTML = '';
  const list = tab === 'bird' ? BIRD_COLLECTION : PERSON_COLLECTION;
  for (const item of list) {
    const card = document.createElement('div');
    card.className = 'col-card' + (item.unlock <= save.totalEarned ? ' owned' : '');
    const cv = document.createElement('canvas');
    cv.width = 140; cv.height = 96;
    const cc = cv.getContext('2d');
    cc.clearRect(0, 0, 140, 96);
    cc.fillStyle = 'rgba(255,255,255,0.05)';
    cc.beginPath(); cc.arc(70, 46, 42, 0, Math.PI * 2); cc.fill();
    if (item.unlock <= save.totalEarned) {
      if (tab === 'bird') drawBird(cc, item, 70, 48, 0.6, 1, 1, 0);
      else drawPerson(cc, 70, 50, 0, 1, item.color, 0);
    } else {
      cc.fillStyle = 'rgba(10,16,40,0.7)';
      cc.font = '30px sans-serif';
      cc.textAlign = 'center';
      cc.fillText('🔒', 70, 52);
    }
    const nm = document.createElement('div');
    nm.className = 'col-name'; nm.textContent = item.name;
    const st = document.createElement('div');
    st.className = 'col-status';
    st.textContent = item.unlock <= save.totalEarned ? '✅ 已解锁' : '⭐' + item.unlock + ' 解锁';
    card.appendChild(cv); card.appendChild(nm); card.appendChild(st);
    els.colGrid.appendChild(card);
  }
  els.colTip.textContent = '完成建造获得星星，解锁更多' + (tab === 'bird' ? '小鸟' : '人物') + '！当前累计 ' + save.totalEarned + ' 颗';
}

// ==================== 领养小鸟 ====================
function openAdopt() {
  resetDailyIfNeeded();
  renderAdopt();
  showScreen('adopt');
}
function renderAdopt() {
  els.adoptBody.innerHTML = '';
  const cv = document.createElement('canvas');
  cv.className = 'adopt-bird';
  cv.width = 440; cv.height = 300;
  drawAdoptBird(cv.getContext('2d'), 0);
  els.adoptBody.appendChild(cv);
  if (!save.adopted) {
    const p = document.createElement('p');
    p.className = 'subtitle';
    p.textContent = '⭐ 星星满 10 颗解锁！用 3 颗星星领养这只小鸟，成为它的主人吧。';
    els.adoptBody.appendChild(p);
    const btn = document.createElement('button');
    btn.className = 'btn btn-primary';
    btn.textContent = '🐣 领养（3⭐）';
    btn.disabled = save.stars < 3;
    btn.addEventListener('click', () => {
      if (save.stars < 3) return;
      save.stars -= 3;
      save.adopted = true;
      persist(); sound('buy'); sound('chime');
      renderAdopt(); updateStarDisplay();
    });
    els.adoptBody.appendChild(btn);
    els.btnFeed.disabled = true;
    els.btnPlay.disabled = true;
    els.dailyTip.textContent = '先领养小鸟，才能喂食和玩耍哦~';
    return;
  }
  // 已领养：物品商店
  const items = document.createElement('div');
  items.className = 'adopt-items';
  for (const it of ADOPT_ITEMS) {
    const div = document.createElement('div');
    const owned = save.items.includes(it.id);
    div.className = 'adopt-item' + (owned ? ' owned' : '');
    div.textContent = it.icon + ' ' + it.name + (owned ? ' ✅' : ' <span class="price">⭐' + it.price + '</span>');
    if (!owned) {
      div.addEventListener('click', () => {
        if (save.stars < it.price) return;
        save.stars -= it.price;
        save.items.push(it.id);
        persist(); sound('buy');
        renderAdopt(); updateStarDisplay();
      });
    }
    items.appendChild(div);
  }
  els.adoptBody.appendChild(items);
  const remainFeed = DAILY_FEED_LIMIT - save.feedToday;
  const remainPlay = DAILY_PLAY_LIMIT - save.playToday;
  els.btnFeed.disabled = remainFeed <= 0;
  els.btnFeed.textContent = remainFeed > 0 ? '🍗 喂食一次（今日剩 ' + remainFeed + '）' : '🍗 今日已喂满';
  els.btnPlay.disabled = remainPlay <= 0;
  els.btnPlay.textContent = remainPlay > 0 ? '🎾 和小鸟玩一次（今日剩 ' + remainPlay + '）' : '🎾 今日已玩满';
  els.dailyTip.textContent = '每日喂食/玩耍各限 5 次，明天自动刷新。星星：' + save.stars;
}
function doFeed() {
  resetDailyIfNeeded();
  if (save.feedToday >= DAILY_FEED_LIMIT) return;
  save.feedToday++;
  persist();
  sound('feed'); sound('chirp');
  renderAdopt();
}
function doPlay() {
  resetDailyIfNeeded();
  if (save.playToday >= DAILY_PLAY_LIMIT) return;
  save.playToday++;
  persist();
  sound('win'); sound('chirp');
  renderAdopt();
}// ==================== 场景背景 ====================
function drawScenePreview(c, ground) {
  const w = 300, h = 120;
  const grad = c.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#8ec9ff'); grad.addColorStop(1, '#d8f0ff');
  c.fillStyle = grad; c.fillRect(0, 0, w, h);
  c.fillStyle = ground.base; c.fillRect(0, h * 0.6, w, h * 0.4);
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i % 2 ? ground.cellA : ground.cellB;
    c.beginPath();
    const cx = w * 0.12 + i * 26, cy = h * 0.78;
    c.moveTo(cx, cy - 14); c.lineTo(cx + 16, cy); c.lineTo(cx, cy + 14); c.lineTo(cx - 16, cy);
    c.closePath(); c.fill();
  }
  c.fillStyle = '#fff';
  c.beginPath(); c.arc(w - 40, 26, 14, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(80,120,160,0.6)';
  c.fillRect(w / 2 - 30, h * 0.5, 60, 26);
}
// ---- SVG 矢量渲染：建筑转 SVG ----
function buildingSVG(b) {
  let s = '';
  if (isCubeBuilding(b)) {
    const top = shade(b.c2, 1.12), left = shade(b.c, 0.92), right = shade(b.c, 0.7);
    s += '<ellipse cx="0" cy="5" rx="38" ry="18" fill="rgba(0,0,0,0.18)"/>';
    s += '<polygon points="0,-58 30,-44 0,-30 -30,-44" fill="' + top + '"/>';
    s += '<polygon points="0,-30 -30,-44 -30,0 0,14" fill="' + left + '"/>';
    s += '<polygon points="0,-30 30,-44 30,0 0,14" fill="' + right + '"/>';
    s += '<text x="0" y="-37" text-anchor="middle" font-size="20">' + (EMBLEM_MAP[b.shape] || '⭐') + '</text>';
  } else {
    switch (b.shape) {
      case 'tree':
        s += '<rect x="-6" y="-10" width="12" height="24" fill="#6a4a2a"/>';
        s += '<circle cx="-12" cy="-22" r="16" fill="' + b.c + '"/><circle cx="12" cy="-22" r="16" fill="' + b.c + '"/><circle cx="0" cy="-34" r="17" fill="' + b.c + '"/>';
        break;
      case 'pond':
        s += '<ellipse cx="0" cy="0" rx="40" ry="18" fill="' + b.c + '"/>';
        s += '<ellipse cx="-7" cy="-3" rx="20" ry="8" fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="2"/>';
        break;
      case 'flower':
        for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; s += '<circle cx="' + (Math.cos(a) * 14).toFixed(1) + '" cy="' + (Math.sin(a) * 8 - 6).toFixed(1) + '" r="8" fill="' + (i % 2 ? b.c : b.c2) + '"/>'; }
        s += '<circle cx="0" cy="-6" r="6" fill="#ffd24a"/><rect x="-3" y="4" width="6" height="14" fill="#4a9e3a"/>';
        break;
      case 'pavilion':
        s += '<rect x="-28" y="2" width="56" height="5" fill="#a56a3a"/><rect x="-25" y="-22" width="4" height="24" fill="#8a5a2a"/><rect x="21" y="-22" width="4" height="24" fill="#8a5a2a"/>';
        s += '<polygon points="-38,-22 0,-44 38,-22" fill="' + b.c + '"/>';
        break;
      case 'swing':
        s += '<line x1="-22" y1="-26" x2="-22" y2="6" stroke="' + b.c + '" stroke-width="3"/><line x1="22" y1="-26" x2="22" y2="6" stroke="' + b.c + '" stroke-width="3"/>';
        s += '<line x1="-30" y1="-26" x2="30" y2="-26" stroke="' + b.c + '" stroke-width="3"/>';
        s += '<rect x="-20" y="1" width="12" height="3" fill="' + b.c2 + '"/><rect x="8" y="1" width="12" height="3" fill="' + b.c2 + '"/>';
        s += '<line x1="-20" y1="4" x2="-15" y2="-26" stroke="' + b.c + '" stroke-width="1.5"/><line x1="-8" y1="4" x2="-13" y2="-26" stroke="' + b.c + '" stroke-width="1.5"/>';
        s += '<line x1="20" y1="4" x2="15" y2="-26" stroke="' + b.c + '" stroke-width="1.5"/><line x1="8" y1="4" x2="13" y2="-26" stroke="' + b.c + '" stroke-width="1.5"/>';
        break;
      case 'cafe':
        s += '<rect x="-34" y="-14" width="68" height="24" fill="' + b.c2 + '"/><rect x="-34" y="-30" width="68" height="16" fill="' + b.c + '"/>';
        s += '<rect x="-22" y="-4" width="44" height="10" fill="#fff"/><rect x="-6" y="4" width="12" height="10" fill="#7a4a22"/>';
        break;
      case 'shop':
        s += '<rect x="-30" y="-22" width="60" height="34" fill="' + b.c2 + '"/><rect x="-30" y="-30" width="60" height="10" fill="' + b.c + '"/>';
        s += '<rect x="-6" y="-2" width="12" height="16" fill="#7a4a22"/><text x="0" y="-8" text-anchor="middle" font-size="16">🎁</text>';
        break;
      case 'school':
        s += '<rect x="-38" y="-26" width="76" height="38" fill="' + b.c2 + '"/><rect x="-38" y="-36" width="76" height="12" fill="' + b.c + '"/>';
        s += '<rect x="-28" y="-18" width="14" height="8" fill="#eaf4ff"/><rect x="-8" y="-18" width="14" height="8" fill="#eaf4ff"/><rect x="12" y="-18" width="14" height="8" fill="#eaf4ff"/>';
        s += '<rect x="-28" y="-6" width="14" height="8" fill="#eaf4ff"/><rect x="-8" y="-6" width="14" height="8" fill="#eaf4ff"/><rect x="12" y="-6" width="14" height="8" fill="#eaf4ff"/>';
        s += '<line x1="26" y1="-48" x2="26" y2="-36" stroke="#ff5a5a" stroke-width="3"/><polygon points="29,-48 40,-44 29,-40" fill="#ffd24a"/>';
        break;
      case 'library':
        s += '<rect x="-34" y="-24" width="68" height="36" fill="' + b.c + '"/><rect x="-34" y="-34" width="68" height="12" fill="' + b.c2 + '"/>';
        s += '<rect x="-24" y="-14" width="10" height="13" fill="#fff"/><rect x="-8" y="-14" width="10" height="13" fill="#fff"/><rect x="8" y="-14" width="10" height="13" fill="#fff"/>';
        s += '<rect x="-22" y="-11" width="6" height="7" fill="#8a4a9a"/><rect x="-6" y="-11" width="6" height="7" fill="#8a4a9a"/><rect x="10" y="-11" width="6" height="7" fill="#8a4a9a"/>';
        break;
      case 'track':
        s += '<ellipse cx="0" cy="2" rx="38" ry="15" fill="none" stroke="' + b.c2 + '" stroke-width="8"/><ellipse cx="0" cy="2" rx="25" ry="8" fill="none" stroke="#fff" stroke-width="2"/>';
        break;
      case 'art':
        s += '<rect x="-32" y="-24" width="64" height="34" fill="' + b.c2 + '"/><rect x="-32" y="-34" width="64" height="12" fill="' + b.c + '"/>';
        s += '<rect x="-22" y="-16" width="16" height="12" fill="#ffd24a"/><rect x="6" y="-16" width="16" height="12" fill="#7ce8ff"/>';
        s += '<circle cx="-14" cy="-10" r="3.5" fill="#ff7ac8"/><circle cx="14" cy="-10" r="3.5" fill="#ff7ac8"/>';
        break;
    }
  }
  s += '<rect x="-30" y="16" width="60" height="14" rx="6" fill="rgba(10,16,40,0.75)"/>';
  s += '<text x="0" y="27" text-anchor="middle" font-size="11" font-weight="bold" fill="#fff">' + b.name + '</text>';
  s += buildingAnimSVG(b);
  return s;
}
function buildingAnimSVG(b) {
  if (!b.anim) return '';
  if (b.anim === 'light') {
    return '<rect x="-19" y="-48" width="9" height="9" rx="1" fill="rgba(255,220,120,0.9)" class="anim-light"/><rect x="10" y="-48" width="9" height="9" rx="1" fill="rgba(255,220,120,0.9)" class="anim-light"/>';
  } else if (b.anim === 'flow') {
    return '<ellipse cx="0" cy="0" rx="16" ry="7" fill="none" stroke="rgba(255,255,255,0.7)" stroke-width="2" class="anim-ripple"/>';
  } else if (b.anim === 'people') {
    return '<g transform="translate(26,6)" class="anim-walk"><circle cy="-10" r="3" fill="#ffd9b8"/><rect x="-3" y="-7" width="6" height="7" rx="2" fill="#ff8a3d"/></g>';
  } else if (b.anim === 'spark' || b.anim === 'light') {
    return '<text x="0" y="-40" text-anchor="middle" font-size="11" fill="#ffe695" class="anim-spark">✦</text>';
  } else if (b.anim === 'sway') {
    return '<circle cx="14" cy="-30" r="2" fill="#fff" class="anim-spark"/>';
  }
  return '';
}
function renderBuildSVG() {
  const svg = els.buildSvg;
  if (!svg) return;
  const g = getGround(curGround);
  let h = '<defs><linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ec9ff"/><stop offset="1" stop-color="#d8f0ff"/></linearGradient></defs>';
  h += '<rect width="960" height="640" fill="url(#skyG)"/>';
  h += '<circle cx="850" cy="90" r="34" fill="rgba(255,244,190,0.95)"/>';
  h += '<ellipse cx="130" cy="70" rx="55" ry="18" fill="rgba(255,255,255,0.9)"/>';
  h += '<ellipse cx="430" cy="100" rx="55" ry="18" fill="rgba(255,255,255,0.9)"/>';
  h += '<ellipse cx="730" cy="80" rx="55" ry="18" fill="rgba(255,255,255,0.9)"/>';
  h += '<rect x="0" y="' + (ISO_OY - 34) + '" width="960" height="' + (640 - ISO_OY + 34) + '" fill="' + g.base + '"/>';
  for (let r = 0; r < ISO_ROWS; r++) {
    for (let ci = 0; ci < ISO_COLS; ci++) {
      const p = isoCenter(r, ci);
      h += '<path d="M ' + p.x + ',' + (p.y - ISO_CH / 2) + ' L ' + (p.x + ISO_CW / 2) + ',' + p.y + ' L ' + p.x + ',' + (p.y + ISO_CH / 2) + ' L ' + (p.x - ISO_CW / 2) + ',' + p.y + ' Z" fill="' + ((r + ci) % 2 ? g.cellA : g.cellB) + '" stroke="' + g.border + '" stroke-width="1.5"/>';
    }
  }
  for (let r = 0; r < ISO_ROWS; r++) {
    for (let ci = 0; ci < ISO_COLS; ci++) {
      if (grid[r][ci]) {
        const b = getBuilding(grid[r][ci]);
        const p = isoCenter(r, ci);
        h += '<g transform="translate(' + p.x + ',' + p.y + ')">' + buildingSVG(b) + '</g>';
      }
    }
  }
  if (selectedBuilding) {
    for (let r = 0; r < ISO_ROWS; r++) for (let ci = 0; ci < ISO_COLS; ci++) {
      const p = isoCenter(r, ci);
      h += '<path d="M ' + p.x + ',' + (p.y - ISO_CH / 2) + ' L ' + (p.x + ISO_CW / 2) + ',' + p.y + ' L ' + p.x + ',' + (p.y + ISO_CH / 2) + ' L ' + (p.x - ISO_CW / 2) + ',' + p.y + ' Z" fill="none" stroke="rgba(255,210,74,0.8)" stroke-width="1.5" stroke-dasharray="6 5"/>';
    }
  }
  h += '<g id="ghost-g"></g>';
  h += '<g id="fx-g"></g>';
  if (delTarget && grid[delTarget.r] && grid[delTarget.r][delTarget.c]) {
    const p = isoCenter(delTarget.r, delTarget.c);
    h += '<path d="M ' + p.x + ',' + (p.y - ISO_CH / 2) + ' L ' + (p.x + ISO_CW / 2) + ',' + p.y + ' L ' + p.x + ',' + (p.y + ISO_CH / 2) + ' L ' + (p.x - ISO_CW / 2) + ',' + p.y + ' Z" fill="rgba(255,80,80,0.12)" stroke="rgba(255,80,80,0.95)" stroke-width="2.5" stroke-dasharray="7 5"/>';
  }
  svg.innerHTML = h;
}
function updateGhostSVG() {
  const svg = els.buildSvg;
  if (!svg) return;
  const g = svg.querySelector ? svg.querySelector('#ghost-g') : null;
  if (!g) return;
  if (!dragState || !dragState.active) { g.innerHTML = ''; return; }
  const b = getBuilding(dragState.b);
  g.setAttribute('transform', 'translate(' + dragState.x + ',' + (dragState.y - 24) + ')');
  g.innerHTML = '<g opacity="0.65">' + buildingSVG(b) + '</g>';
}

// ==================== 放置特效：小鸟 + 小人立刻飞出 ====================
function spawnBuildingFX(r, c) {
  const p = isoCenter(r, c);
  const bird = randomUnlockedBird();
  const person = randomUnlockedPeople(1)[0] || PERSON_COLLECTION[0];
  const t0 = performance.now() / 1000;
  spawnFX.push({
    type: 'bird', bird,
    sx: p.x, sy: p.y - 46,
    dir: Math.random() < 0.5 ? -1 : 1,
    t0: t0 + Math.random() * 0.1, dur: 2.3, flap: Math.random() * 10
  });
  spawnFX.push({
    type: 'person', color: person.color,
    sx: p.x, sy: p.y + 3,
    dir: Math.random() < 0.5 ? -1 : 1,
    t0: t0 + 0.12, dur: 2.6, walk: Math.random() * 10
  });
  spawnFX.push({
    type: 'spark', sx: p.x, sy: p.y - 62,
    t0: t0, dur: 0.7
  });
  sound('chirp');
}
function birdSVG(b, scale, flap) {
  const wRot = Math.sin(flap) * 0.7 * 57.3;
  return '<g transform="scale(' + scale + ')">' +
    '<ellipse cx="0" cy="0" rx="20" ry="16" fill="' + b.body + '"/>' +
    '<ellipse cx="-10" cy="2" rx="12" ry="8" transform="rotate(17 -10 2)" fill="' + b.wing + '"/>' +
    '<ellipse cx="2" cy="6" rx="12" ry="8" fill="' + b.belly + '"/>' +
    '<circle cx="8" cy="-5" r="5" fill="#fff"/>' +
    '<circle cx="9.5" cy="-5" r="2.8" fill="#222"/>' +
    '<path d="M15 0 L27 4 L15 8 Z" fill="' + (b.beak || '#ffb347') + '"/>' +
    '<g transform="translate(-5,-3) rotate(' + wRot.toFixed(1) + ')"><ellipse cx="-7" cy="2" rx="11" ry="7" fill="' + b.wing + '"/></g>' +
    '</g>';
}
function personSVG(color, scale, walk) {
  const sw = Math.sin(walk) * 0.4;
  return '<g transform="scale(' + scale + ')">' +
    '<path d="M-4 2 L' + (-4 - Math.sin(sw) * 6).toFixed(1) + ' 20" stroke="' + color + '" stroke-width="3" stroke-linecap="round" fill="none"/>' +
    '<path d="M4 2 L' + (4 + Math.sin(sw) * 6).toFixed(1) + ' 20" stroke="' + color + '" stroke-width="3" stroke-linecap="round" fill="none"/>' +
    '<ellipse cx="0" cy="-8" rx="8" ry="10" fill="' + color + '"/>' +
    '<circle cx="0" cy="-22" r="8" fill="#ffd9b8"/>' +
    '<circle cx="4" cy="-23" r="1.4" fill="#222"/>' +
    '<path d="M-4 -27 A4 4 0 0 1 4 -27 Z" fill="' + color + '"/>' +
    '</g>';
}
function updateSpawnFX(t) {
  const svg = els.buildSvg;
  if (!svg) return;
  const fxG = svg.querySelector ? svg.querySelector('#fx-g') : null;
  if (!fxG) return;
  let h = '';
  const keep = [];
  for (const fx of spawnFX) {
    const k = clamp((t - fx.t0) / fx.dur, 0, 1);
    if (k >= 1) continue;
    keep.push(fx);
    if (fx.type === 'bird') {
      const x = fx.sx + fx.dir * (30 + k * 120 + Math.sin(k * Math.PI) * 22);
      const y = fx.sy - 16 - Math.sin(k * Math.PI * 0.85) * 58 - k * 6;
      const op = k > 0.82 ? 1 - (k - 0.82) / 0.18 : 1;
      h += '<g opacity="' + op.toFixed(2) + '" transform="translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ')">' +
        '<g transform="rotate(' + (fx.dir * (8 + k * 26)).toFixed(1) + ')">' +
        birdSVG(fx.bird, 0.85 + Math.sin(k * Math.PI) * 0.12, fx.flap + t * 16) + '</g></g>';
    } else if (fx.type === 'person') {
      const x = fx.sx + fx.dir * (10 + k * 78 + Math.sin(k * Math.PI) * 8);
      const y = fx.sy - Math.abs(Math.sin(k * Math.PI)) * 10;
      const op = k > 0.84 ? 1 - (k - 0.84) / 0.16 : 1;
      h += '<g opacity="' + op.toFixed(2) + '" transform="translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ')">' +
        personSVG(fx.color, 0.72 + Math.sin(k * Math.PI) * 0.05, fx.walk + t * 11) + '</g>';
    } else if (fx.type === 'spark') {
      const op = 1 - k;
      h += '<g opacity="' + op.toFixed(2) + '" transform="translate(' + fx.sx + ',' + fx.sy + ') scale(' + (0.6 + k * 0.9).toFixed(2) + ')">' +
        '<text text-anchor="middle" font-size="22" fill="#ffd24a">&#10022;</text></g>';
    }
  }
  spawnFX = keep;
  if (fxG.innerHTML !== h) fxG.innerHTML = h;
}
function drawSceneBg(ctx2, ground) {
  const g = ctx2.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#8ec9ff');
  g.addColorStop(0.75, '#d8f0ff');
  ctx2.fillStyle = g; ctx2.fillRect(0, 0, W, H);
  ctx2.fillStyle = 'rgba(255,244,190,0.95)';
  ctx2.beginPath(); ctx2.arc(W - 110, 90, 34, 0, Math.PI * 2); ctx2.fill();
  ctx2.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 3; i++) {
    const cx = 130 + i * 300, cy = 70 + i * 30;
    ctx2.beginPath(); ctx2.ellipse(cx, cy, 55, 18, 0, 0, Math.PI * 2); ctx2.fill();
  }
  drawIsoFloor(ctx2, ground);
}
function drawIsoFloor(c, ground) {
  c.fillStyle = ground.base;
  c.fillRect(0, ISO_OY - 34, W, H - (ISO_OY - 34));
  drawIsoTree(c, W * 0.07, ISO_OY + 7 * (ISO_CH / 2), 0.7);
  drawIsoTree(c, W * 0.93, ISO_OY + 6 * (ISO_CH / 2), 0.6);
  for (let r = 0; r < ISO_ROWS; r++) {
    for (let ci = 0; ci < ISO_COLS; ci++) {
      const p = isoCenter(r, ci);
      c.fillStyle = (r + ci) % 2 ? ground.cellA : ground.cellB;
      isoDiamond(c, p.x, p.y, ISO_CW / 2 - 1, ISO_CH / 2 - 1);
      c.fill();
      c.strokeStyle = ground.border;
      c.lineWidth = 1.5;
      isoDiamond(c, p.x, p.y, ISO_CW / 2 - 1, ISO_CH / 2 - 1);
      c.stroke();
    }
  }
}function drawIsoTree(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = '#6a4a2a'; c.fillRect(-5, -14, 10, 28);
  c.fillStyle = '#4a9e3a';
  isoDiamond(c, 0, -26, 24, 12); c.fill();
  c.fillStyle = '#5fbf4a';
  isoDiamond(c, 0, -30, 16, 8); c.fill();
  c.restore();
}
function drawTree(c, x, y, s) {
  c.fillStyle = '#6a4a2a';
  c.fillRect(x - 4 * s, y - 20 * s, 8 * s, 20 * s);
  c.fillStyle = '#4a9e3a';
  c.beginPath(); c.arc(x, y - 30 * s, 18 * s, 0, Math.PI * 2); c.fill();
}

// ==================== 建筑模型 ====================
function isCubeBuilding(b) {
  if (b.cat === 'house') return true;
  return b.shape === 'house' || b.shape === 'tall' || b.shape === 'cabin';
}
function drawPlacedBuilding(c, b, cx, cy, t) {
  if (isCubeBuilding(b)) drawCubeBuilding(c, b, cx, cy, t);
  else drawShapeBuilding(c, b, cx, cy, t);
}
function drawShapeBuilding(c, b, cx, cy, t) {
  c.save();
  c.translate(cx, cy - 8);
  c.scale(0.9, 0.9);
  switch (b.shape) {
    case 'tree': {
      c.fillStyle = '#6a4a2a'; c.fillRect(-6, -10, 12, 24);
      c.fillStyle = b.c;
      c.beginPath(); c.arc(-12, -22, 16, 0, Math.PI * 2); c.arc(12, -22, 16, 0, Math.PI * 2); c.arc(0, -34, 17, 0, Math.PI * 2); c.fill();
      break;
    }
    case 'pond': {
      c.fillStyle = b.c;
      c.beginPath(); c.ellipse(0, 0, 40, 18, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(-7, -3, 20, 8, 0.2, 0, Math.PI * 2); c.stroke();
      break;
    }
    case 'flower': {
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 2 / 5;
        c.fillStyle = i % 2 ? b.c : b.c2;
        c.beginPath(); c.arc(Math.cos(a) * 14, Math.sin(a) * 8 - 6, 8, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(0, -6, 6, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#4a9e3a'; c.fillRect(-3, 4, 6, 14);
      break;
    }
    case 'pavilion': {
      c.fillStyle = '#a56a3a'; c.fillRect(-28, 2, 56, 5);
      c.fillStyle = '#8a5a2a'; c.fillRect(-25, -22, 4, 24); c.fillRect(21, -22, 4, 24);
      c.fillStyle = b.c; c.beginPath(); c.moveTo(-38, -22); c.lineTo(0, -44); c.lineTo(38, -22); c.closePath(); c.fill();
      break;
    }
    case 'swing': {
      c.strokeStyle = b.c; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-22, -26); c.lineTo(-22, 6); c.moveTo(22, -26); c.lineTo(22, 6); c.stroke();
      c.beginPath(); c.moveTo(-30, -26); c.lineTo(30, -26); c.stroke();
      c.fillStyle = b.c2; c.fillRect(-20, 1, 12, 3); c.fillRect(8, 1, 12, 3);
      c.strokeStyle = b.c; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(-20, 4); c.lineTo(-15, -26); c.moveTo(-8, 4); c.lineTo(-13, -26); c.stroke();
      c.beginPath(); c.moveTo(20, 4); c.lineTo(15, -26); c.moveTo(8, 4); c.lineTo(13, -26); c.stroke();
      break;
    }
    case 'cafe': {
      c.fillStyle = b.c2; c.fillRect(-34, -14, 68, 24);
      c.fillStyle = b.c; c.fillRect(-34, -30, 68, 16);
      c.fillStyle = '#fff'; c.fillRect(-22, -4, 44, 10);
      c.fillStyle = '#7a4a22'; c.fillRect(-6, 4, 12, 10);
      break;
    }
    case 'shop': {
      c.fillStyle = b.c2; c.fillRect(-30, -22, 60, 34);
      c.fillStyle = b.c; c.fillRect(-30, -30, 60, 10);
      c.fillStyle = '#7a4a22'; c.fillRect(-6, -2, 12, 16);
      c.fillStyle = '#ffd24a'; c.font = '16px sans-serif'; c.textAlign = 'center'; c.fillText('🎁', 0, -8);
      break;
    }
    case 'school': {
      c.fillStyle = b.c2; c.fillRect(-38, -26, 76, 38);
      c.fillStyle = b.c; c.fillRect(-38, -36, 76, 12);
      c.fillStyle = '#eaf4ff';
      for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) c.fillRect(-28 + j * 20, -18 + i * 12, 14, 8);
      c.fillStyle = '#ff5a5a'; c.fillRect(26, -48, 3, 12);
      c.fillStyle = '#ffd24a'; c.beginPath(); c.moveTo(29, -48); c.lineTo(40, -44); c.lineTo(29, -40); c.closePath(); c.fill();
      break;
    }
    case 'library': {
      c.fillStyle = b.c; c.fillRect(-34, -24, 68, 36);
      c.fillStyle = b.c2; c.fillRect(-34, -34, 68, 12);
      c.fillStyle = '#fff';
      for (let i = 0; i < 3; i++) c.fillRect(-24 + i * 16, -14, 10, 13);
      c.fillStyle = '#8a4a9a';
      for (let i = 0; i < 3; i++) c.fillRect(-22 + i * 16, -11, 6, 7);
      break;
    }
    case 'track': {
      c.strokeStyle = b.c2; c.lineWidth = 8;
      c.beginPath(); c.ellipse(0, 2, 38, 15, 0, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(0, 2, 25, 8, 0, 0, Math.PI * 2); c.stroke();
      break;
    }
    case 'art': {
      c.fillStyle = b.c2; c.fillRect(-32, -24, 64, 34);
      c.fillStyle = b.c; c.fillRect(-32, -34, 64, 12);
      c.fillStyle = '#ffd24a'; c.fillRect(-22, -16, 16, 12);
      c.fillStyle = '#7ce8ff'; c.fillRect(6, -16, 16, 12);
      c.fillStyle = '#ff7ac8'; c.beginPath(); c.arc(-14, -10, 3.5, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(14, -10, 3.5, 0, Math.PI * 2); c.fill();
      break;
    }
  }
  c.restore();
  c.fillStyle = 'rgba(10,16,40,0.75)';
  c.beginPath(); c.roundRect ? c.roundRect(cx - 30, cy + 6, 60, 13, 6) : c.rect(cx - 30, cy + 6, 60, 13); c.fill();
  c.fillStyle = '#fff';
  c.font = 'bold 10px "Microsoft YaHei", sans-serif';
  c.textAlign = 'center';
  c.fillText(b.name, cx, cy + 16);
  drawShapeAnim(c, b, cx, cy, t);
}
function drawShapeAnim(c, b, cx, cy, t) {
  if (!b.anim) return;
  if (b.anim === 'flow') {
    const k = (t % 1.3) / 1.3;
    c.strokeStyle = 'rgba(255,255,255,' + (0.6 * (1 - k)) + ')';
    c.lineWidth = 1.5;
    c.beginPath(); c.ellipse(cx, cy - 10, 16 + k * 22, 7 + k * 9, 0, 0, Math.PI * 2); c.stroke();
  } else if (b.anim === 'people') {
    const cyc = t % 3.2;
    if (cyc < 1.6) {
      const k = cyc / 1.6;
      drawKid(c, cx + 34 - k * 20, cy - 10, t, 0.5, '#ff8a3d');
    }
  } else if (b.anim === 'spark' || b.anim === 'light') {
    if (Math.sin(t * 5 + cx) > 0.55) {
      c.fillStyle = 'rgba(255,230,150,0.95)';
      c.font = '10px sans-serif';
      c.textAlign = 'center';
      c.fillText('✦', cx, cy - 40);
    }
  } else if (b.anim === 'sway') {
    if (Math.sin(t * 4 + cy) > 0.6) {
      c.fillStyle = 'rgba(255,255,255,0.8)';
      c.beginPath(); c.arc(cx + 16, cy - 30, 2, 0, Math.PI * 2); c.fill();
    }
  }
}
function drawCubeBuilding(c, b, cx, cy, t) {
  const h = 44, w = 30, d = 13;
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.beginPath(); c.ellipse(cx, cy + 4, w + 6, d + 4, 0, 0, Math.PI * 2); c.fill();
  isoBox(c, cx, cy, w, h, d, shade(b.c2, 1.12), shade(b.c, 0.92), shade(b.c, 0.7));
  drawCubeEmblem(c, b, cx, cy - h, t);
  drawCubeAnim(c, b, cx, cy, cy - h, t);
  c.fillStyle = 'rgba(10,16,40,0.75)';
  c.beginPath(); c.roundRect ? c.roundRect(cx - 30, cy + d + 3, 60, 13, 6) : c.rect(cx - 30, cy + d + 3, 60, 13); c.fill();
  c.fillStyle = '#fff';
  c.font = 'bold 10px "Microsoft YaHei", sans-serif';
  c.textAlign = 'center';
  c.fillText(b.name, cx, cy + d + 13);
}
const EMBLEM_MAP = {
  house: '🏠', tall: '🏢', cabin: '🪵', tree: '🌳', pond: '🌊', flower: '🌸',
  pavilion: '⛱️', swing: '🎠', cafe: '☕', school: '🏫', library: '📚', track: '🏃', art: '🎨', shop: '🎁'
};
function drawCubeEmblem(c, b, cx, topY, t) {
  c.save();
  c.font = '20px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(EMBLEM_MAP[b.shape] || '⭐', cx, topY - 1);
  c.restore();
}
// 建筑放置后动画：亮灯 / 流水 / 小人出来 / 闪光 / 摆动
function drawCubeAnim(c, b, cx, cy, topY, t) {
  if (!b.anim) return;
  if (b.anim === 'light') {
    const on = 0.55 + 0.45 * Math.sin(t * 3 + cx * 0.13);
    c.fillStyle = 'rgba(255,220,120,' + Math.max(0.25, on) + ')';
    c.fillRect(cx - 19, topY + 10, 9, 9);
    c.fillRect(cx + 8, topY + 10, 9, 9);
    if (on > 0.85) {
      c.fillStyle = 'rgba(255,220,120,0.22)';
      c.beginPath(); c.arc(cx - 14, topY + 14, 12, 0, Math.PI * 2); c.fill();
    }
  } else if (b.anim === 'flow') {
    const k = (t % 1.3) / 1.3;
    c.strokeStyle = 'rgba(255,255,255,' + (0.6 * (1 - k)) + ')';
    c.lineWidth = 1.5;
    c.beginPath(); c.ellipse(cx, cy - 4, 12 + k * 20, 5 + k * 8, 0, 0, Math.PI * 2); c.stroke();
  } else if (b.anim === 'people') {
    const cyc = t % 3.2;
    if (cyc < 1.6) {
      const k = cyc / 1.6;
      const px = cx + 28 - k * 18;
      drawKid(c, px, cy - 12, t, 0.5, '#ff8a3d');
    }
  } else if (b.anim === 'spark') {
    if (Math.sin(t * 5 + cx) > 0.55) {
      c.fillStyle = 'rgba(255,230,150,0.95)';
      c.font = '10px sans-serif';
      c.textAlign = 'center';
      c.fillText('✦', cx, topY - 7);
    }
  } else if (b.anim === 'sway') {
    if (Math.sin(t * 4 + cy) > 0.6) {
      c.fillStyle = 'rgba(255,255,255,0.8)';
      c.beginPath(); c.arc(cx + 14, topY + 8, 2, 0, Math.PI * 2); c.fill();
    }
  }
}
// ==================== 小鸟 / 小人 ====================
function drawBird(c, bird, x, y, t, scale, facing, flap) {
  const b = bird || BIRD_COLLECTION[0];
  c.save();
  c.translate(x, y);
  c.scale(scale * facing, scale);
  c.fillStyle = b.body;
  c.beginPath(); c.ellipse(0, 0, 20, 16, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = b.wing;
  c.beginPath(); c.ellipse(-10, 2, 12, 8, 0.3, 0, Math.PI * 2); c.fill();
  c.fillStyle = b.belly;
  c.beginPath(); c.ellipse(2, 6, 12, 8, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(8, -5, 5, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#222'; c.beginPath(); c.arc(9.5, -5, 2.8, 0, Math.PI * 2); c.fill();
  c.fillStyle = b.beak || '#ffb347';
  c.beginPath(); c.moveTo(15, 0); c.lineTo(27, 4); c.lineTo(15, 8); c.closePath(); c.fill();
  c.fillStyle = b.wing;
  c.save(); c.translate(-5, -3); c.rotate(Math.sin(flap) * 0.7);
  c.beginPath(); c.ellipse(-7, 2, 11, 7, 0.3, 0, Math.PI * 2); c.fill();
  c.restore();
  c.restore();
}
function drawPerson(c, x, y, t, scale, color, walk) {
  const s = scale || 1;
  const sw = Math.sin(walk) * 0.4;
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  // 腿
  c.strokeStyle = color; c.lineWidth = 3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-4, 2); c.lineTo(-4 - Math.sin(sw) * 6, 20); c.stroke();
  c.beginPath(); c.moveTo(4, 2); c.lineTo(4 + Math.sin(sw) * 6, 20); c.stroke();
  // 身体
  c.fillStyle = color;
  c.beginPath(); c.ellipse(0, -8, 8, 10, 0, 0, Math.PI * 2); c.fill();
  // 头
  c.fillStyle = '#ffd9b8';
  c.beginPath(); c.arc(0, -22, 8, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#222';
  c.beginPath(); c.arc(4, -23, 1.4, 0, Math.PI * 2); c.fill();
  c.fillStyle = color;
  c.beginPath(); c.arc(0, -27, 4, Math.PI, Math.PI * 2); c.fill(); // 头发
  c.restore();
}
function drawKid(c, x, y, t, scale, color) {
  const s = scale || 0.7;
  const jump = Math.abs(Math.sin(t * 6)) * 6;
  c.save();
  c.translate(x, y - jump);
  c.scale(s, s);
  c.strokeStyle = color; c.lineWidth = 3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-4, 2); c.lineTo(-4 - Math.sin(t * 8) * 7, 20); c.stroke();
  c.beginPath(); c.moveTo(4, 2); c.lineTo(4 + Math.sin(t * 8) * 7, 20); c.stroke();
  c.fillStyle = color;
  c.beginPath(); c.ellipse(0, -8, 7, 9, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffd9b8';
  c.beginPath(); c.arc(0, -21, 7, 0, Math.PI * 2); c.fill();
  c.restore();
}
function drawAdoptBird(c, t) {
  c.clearRect(0, 0, 440, 300);
  c.fillStyle = 'rgba(255,255,255,0.05)';
  c.beginPath(); c.arc(220, 150, 120, 0, Math.PI * 2); c.fill();
  drawBird(c, randomUnlockedBird(), 220, 160, t, 2.2, 1, t * 8);
  if (save.adopted && save.items.includes('hat')) {
    c.fillStyle = '#ff7ac8';
    c.beginPath(); c.arc(236, 120, 14, Math.PI, Math.PI * 2); c.fill();
  }
  if (save.adopted) {
    c.fillStyle = '#ffd24a';
    c.font = '900 20px "Microsoft YaHei", sans-serif';
    c.textAlign = 'center';
    c.fillText('我的专属小鸟', 220, 270);
  } else {
    c.fillStyle = 'rgba(255,255,255,0.6)';
    c.font = '16px "Microsoft YaHei", sans-serif';
    c.textAlign = 'center';
    c.fillText('一只等待主人的小鸟', 220, 272);
  }
}// ==================== 主循环 ====================
function easeOut(k) { return 1 - (1 - k) * (1 - k); }
function update(dt, t) {
  if (screen === 'build' && buildRunning) {
    buildTime -= dt;
    const sec = Math.ceil(buildTime);
    if (sec <= 5 && sec >= 1 && sec !== lastTickSec) { lastTickSec = sec; sound('tick'); }
    if (buildTime <= 0) { buildTime = 0; lastTickSec = -1; sound('timeup'); openConfirm(); }
    if (Math.random() < 0.1) updateBuildHUD();
  } else if (screen === 'complete') {
    completeT += dt;
  }
  if ((screen === 'build' || screen === 'confirm') && spawnFX.length) updateSpawnFX(t);
  if (screen === 'build' && delTarget) updateDelButton();
  menuT += dt;
}
function drawSceneWithBuildings(c, t) {
  drawSceneBg(c, getGround(curGround));
  for (let r = 0; r < ISO_ROWS; r++) {
    for (let ci = 0; ci < ISO_COLS; ci++) {
      if (grid[r][ci]) {
        const b = getBuilding(grid[r][ci]);
        const p = isoCenter(r, ci);
        drawPlacedBuilding(c, b, p.x, p.y, t || 0);
      }
    }
  }
}
function drawCompleteScene(c) {
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.clearRect(0, 0, W, H);
  drawSceneWithBuildings(c, completeT);
  const t = completeT;
  const bp = isoCenter(1, 2);
  const birdTarget = { x: bp.x, y: bp.y - 78 };
  let bx, by, bFlap;
  if (t < 1.3) {
    const k = clamp(t / 1.3, 0, 1);
    bx = -60 + (birdTarget.x + 60) * easeOut(k);
    by = birdTarget.y - Math.sin(k * Math.PI) * 70;
  } else {
    bx = birdTarget.x;
    by = birdTarget.y + Math.sin(t * 3) * 6;
  }
  drawBird(c, completeBird, bx, by, t, 1, 1, t * 9);

  let pT = 1.3, pK = 0;
  if (t > pT) pK = clamp((t - pT) / 1.2, 0, 1);
  const pp = isoCenter(3, 4);
  const pTarget = { x: pp.x, y: pp.y - 10 };
  const px = W + 60 - (W + 60 - pTarget.x) * easeOut(pK);
  drawPerson(c, px, pTarget.y, t, 1, completeOwner.color, pK * 10);

  if (t > 2.4) {
    for (let i = 0; i < 3; i++) {
      const kx = ((t * 130 + i * 170) % (W + 220)) - 110;
      const ky = ISO_OY + 9 * (ISO_CH / 2) + Math.sin(t * 5 + i * 2) * 6;
      drawKid(c, kx, ky, t, 0.6, completeKids[i % completeKids.length].color);
    }
  }
  // 爱心
  c.fillStyle = 'rgba(255,120,150,0.85)';
  c.font = '34px sans-serif';
  c.textAlign = 'center';
  c.fillText('❤', birdTarget.x + 30, birdTarget.y - 26);
}
function draw(t) {
  if (screen === 'build' || screen === 'confirm') {
    return; // 建造场景由 #build-svg 矢量绘制
    drawSceneWithBuildings(ctx, t);
    // 选中的建筑跟随显示一个占位提示
    if (screen === 'build' && selectedBuilding) {
      ctx.strokeStyle = 'rgba(255,210,74,0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      for (let r = 0; r < ISO_ROWS; r++) {
        for (let ci = 0; ci < ISO_COLS; ci++) {
          const p = isoCenter(r, ci);
          isoDiamond(ctx, p.x, p.y, ISO_CW / 2 - 1, ISO_CH / 2 - 1);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);
    }
    // 拖拽中的幽灵方块 + 目标格高亮
    if (dragState && dragState.active) {
      if (dragState.cell) {
        const hp = isoCenter(dragState.cell.r, dragState.cell.c);
        ctx.fillStyle = 'rgba(255,210,74,0.28)';
        isoDiamond(ctx, hp.x, hp.y, ISO_CW / 2 - 1, ISO_CH / 2 - 1);
        ctx.fill();
      }
      ctx.globalAlpha = 0.65;
      drawPlacedBuilding(ctx, getBuilding(dragState.b), dragState.x, dragState.y - 24, 0);
      ctx.globalAlpha = 1;
    }
  } else if (screen === 'complete') {
    const c = els.completeCanvas.getContext('2d');
    drawCompleteScene(c);
  } else if (screen === 'menu') {
    drawSceneBg(ctx, getGround('grass'));
    drawBird(ctx, menuBird, W * 0.5 + Math.sin(t * 0.5) * 120, H * 0.3 + Math.sin(t * 0.8) * 20, t, 1, 1, t * 7);
  } else {
    // scene-select / adopt 等：显示一个简单的绿地背景
    drawSceneBg(ctx, getGround('grass'));
    drawBird(ctx, menuBird, W * 0.3 + Math.sin(t * 0.4) * 80, H * 0.35, t, 1, 1, t * 7);
  }
}

// ==================== 按钮 ====================
function wire(el, fn) { if (el) el.addEventListener('click', () => { ensureAudio(); fn(); }); }
wire(els.btnBuild, () => { sound('ui'); renderGroundSelect(); showScreen('scene-select'); });
wire(els.btnAdopt, () => { sound('ui'); openAdopt(); });
wire(els.btnGallery, () => { sound('ui'); renderCollection('bird'); showScreen('collection'); });
wire(els.catBtn, () => { sound('ui'); toggleDrawer(); });
wire(els.delBtn, () => { ensureAudio(); deleteDelTarget(); });
wire(els.btnDrawerClose, () => { sound('ui'); closeDrawer(); });
wire(els.drawerBackdrop, () => { sound('ui'); closeDrawer(); });
wire(els.btnColBack, () => { sound('ui'); showScreen('menu'); updateStarDisplay(); });
wire(els.btnCollection, () => { location.href = '../'; });
wire(els.btnSceneBack, () => { sound('ui'); showScreen('menu'); updateStarDisplay(); });
wire(els.btnDone, () => { sound('ui'); openConfirm(); });
wire(els.btnEdit, () => { sound('ui'); buildRunning = true; hideDelButton(); showScreen('build'); });
wire(els.btnConfirm, () => { sound('ui'); sound('win'); startComplete(); });
wire(els.btnAddMore, () => { sound('ui'); buildTime = BUILD_TIME_LIMIT; buildRunning = true; lastTickSec = -1; hideDelButton(); showScreen('build'); renderBuildSVG(); });
wire(els.btnNext, () => { sound('ui'); showScreen('menu'); updateStarDisplay(); });
wire(els.btnFeed, () => doFeed());
wire(els.btnPlay, () => doPlay());
wire(els.btnAdoptBack, () => { sound('ui'); showScreen('menu'); updateStarDisplay(); });

// ==================== 启动 ====================
els.completeCanvas.width = W * DPR;
els.completeCanvas.height = H * DPR;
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
if (typeof window !== 'undefined' && window.__BBLD_DEBUG__) {
  window.__BBLD__ = {
    get save() { return save; },
    get screen() { return screen; },
    get grid() { return grid; },
    get year() { return save.year; },
    startComplete, doFeed, doPlay, addStars, openAdopt, startBuild, renderGroundSelect, draw, renderCollection,
    unlockedBirds, unlockedPeople, randomUnlockedBird, randomUnlockedPeople,
    get selectedBuilding() { return selectedBuilding; },
    get spawnFX() { return spawnFX; },
    get delTarget() { return delTarget; },
    updateSpawnFX
    ,get totalEarned() { return save.totalEarned; }
  };
}
})();