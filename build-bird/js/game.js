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
canvas.width = W; canvas.height = H;
function resizeCanvas() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = (W * s) + 'px';
  canvas.style.height = (H * s) + 'px';
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ==================== 存档 ====================
const SAVE_KEY = 'buildbird_save_v1';
function defaultSave() {
  return { stars: 0, year: 0, adopted: false, items: [], feedToday: 0, playToday: 0, lastDate: '' };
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
  build: $('build'), buildYear: $('build-year'), buildTimer: $('build-timer'), buildTip: $('build-tip'), palette: $('palette'),
  confirm: $('confirm'),
  complete: $('complete'), completeCanvas: $('complete-canvas'), completeMsg: $('complete-msg'),
  adopt: $('adopt'), adoptBody: $('adopt-body'), dailyTip: $('daily-tip'),
  btnBuild: $('btn-build'), btnAdopt: $('btn-adopt'), btnCollection: $('btn-collection'),
  btnSceneBack: $('btn-scene-back'), btnDone: $('btn-done'),
  btnEdit: $('btn-edit'), btnConfirm: $('btn-confirm'), btnNext: $('btn-next'),
  btnFeed: $('btn-feed'), btnPlay: $('btn-play'), btnAdoptBack: $('btn-adopt-back')
};

// ==================== 工具 ====================
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);
function getCategory(id) { return SCENE_CATEGORIES.find(c => c.id === id) || SCENE_CATEGORIES[0]; }
function getScene(catId, sceneId) { const c = getCategory(catId); return c.scenes.find(s => s.id === sceneId) || c.scenes[0]; }
function getBuilding(catId, bId) { const c = getCategory(catId); return c.buildings.find(b => b.id === bId) || c.buildings[0]; }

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
  }
}

// ==================== 输入 ====================
// 建造：点击画布放置建筑
const COLS = 6, ROWS = 4;
const CELL_W = 140, CELL_H = 110;
const GRID_X = 40, GRID_Y = 160;
canvas.addEventListener('click', (e) => {
  if (screen !== 'build') return;
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (W / r.width);
  const y = (e.clientY - r.top) * (H / r.height);
  const col = Math.floor((x - GRID_X) / CELL_W);
  const row = Math.floor((y - GRID_Y) / CELL_H);
  if (col >= 0 && col < COLS && row >= 0 && row < ROWS) {
    if (selectedBuilding) {
      grid[row][col] = selectedBuilding;
      sound('place');
    } else if (grid[row][col]) {
      grid[row][col] = null; // 无选中时点击已放置建筑 = 拆除
      sound('ui');
    }
  }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('pointerdown', () => ensureAudio(), { once: true });
window.addEventListener('blur', () => { if (screen === 'build') openConfirm(); });

// ==================== 游戏状态 ====================
let screen = 'menu';
let curCat = 'home';
let curScene = 'tower';
let grid = [];
let selectedBuilding = null;
let buildTime = 0;          // 剩余秒
let buildRunning = false;
let completeT = 0;          // 完成动画时间
let firstDoneShown = false;
let menuT = 0;

// ==================== 屏幕 ====================
function showScreen(name) {
  screen = name;
  const set = (el, on) => { if (el) el.classList.toggle('hidden', !on); };
  set(els.menu, name === 'menu');
  set(els.sceneSelect, name === 'scene-select');
  set(els.build, name === 'build');
  set(els.confirm, name === 'confirm');
  set(els.complete, name === 'complete');
  set(els.adopt, name === 'adopt');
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
function renderSceneSelect() {
  els.catTabs.innerHTML = '';
  els.sceneGrid.innerHTML = '';
  for (const cat of SCENE_CATEGORIES) {
    const tab = document.createElement('div');
    tab.className = 'cat-tab' + (cat.id === curCat ? ' active' : '');
    tab.textContent = cat.name;
    tab.addEventListener('click', () => { curCat = cat.id; sound('ui'); renderSceneSelect(); });
    els.catTabs.appendChild(tab);
  }
  const cat = getCategory(curCat);
  for (const sc of cat.scenes) {
    const card = document.createElement('div');
    card.className = 'scene-card';
    const cv = document.createElement('canvas');
    cv.width = 300; cv.height = 120;
    drawScenePreview(cv.getContext('2d'), cat, sc);
    const nm = document.createElement('div');
    nm.className = 'scene-name'; nm.textContent = sc.name;
    card.appendChild(cv); card.appendChild(nm);
    card.addEventListener('click', () => { curScene = sc.id; sound('ui'); startBuild(cat.id, sc.id); });
    els.sceneGrid.appendChild(card);
  }
}

// ==================== 建造 ====================
function startBuild(catId, sceneId) {
  curCat = catId;
  curScene = sceneId;
  grid = [];
  for (let i = 0; i < ROWS; i++) grid.push(new Array(COLS).fill(null));
  selectedBuilding = null;
  buildTime = BUILD_TIME_LIMIT;
  buildRunning = true;
  renderPalette();
  updateBuildHUD();
  els.buildTip.textContent = '点击「居家」里的建筑，再点画面放置 · 再点一次可拆除';
  showScreen('build');
}
function renderPalette() {
  els.palette.innerHTML = '';
  const label = document.createElement('div');
  label.className = 'palette-label';
  label.textContent = '居家';
  els.palette.appendChild(label);
  const cat = getCategory(curCat);
  for (const b of cat.buildings) {
    const item = document.createElement('div');
    item.className = 'palette-item' + (selectedBuilding === b.id ? ' selected' : '');
    const cv = document.createElement('canvas');
    cv.width = 144; cv.height = 104;
    drawBuildingModel(cv.getContext('2d'), b, 72, 66, 110, 78, 0);
    const nm = document.createElement('div');
    nm.className = 'p-name'; nm.textContent = b.name;
    item.appendChild(cv); item.appendChild(nm);
    item.addEventListener('click', () => {
      selectedBuilding = selectedBuilding === b.id ? null : b.id;
      sound('ui');
      renderPalette();
    });
    els.palette.appendChild(item);
  }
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
  showScreen('confirm');
}

// ==================== 完成 ====================
function startComplete() {
  completeT = 0;
  // 奖励：+1 星，年份 +1（最多十六年）
  save.stars += 1;
  const newYear = save.year + 1;
  if (save.year < 16) save.year++;
  persist();
  let msg = '第一次好了，你可以再玩一次！ +1⭐';
  if (newYear === 1) msg += '\n🎓 解锁年份：做一年';
  else if (save.year >= 16) msg += '\n🏆 十六年全部完成！';
  else msg += '\n下一年：做' + YEAR_NAMES[Math.min(save.year, 15)];
  els.completeMsg.textContent = msg;
  updateStarDisplay();
  showScreen('complete');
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
      persist(); sound('win');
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
        persist(); sound('star');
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
  sound('feed');
  renderAdopt();
}
function doPlay() {
  resetDailyIfNeeded();
  if (save.playToday >= DAILY_PLAY_LIMIT) return;
  save.playToday++;
  persist();
  sound('win');
  renderAdopt();
}// ==================== 场景背景 ====================
function drawScenePreview(c, cat, sc) {
  const w = 300, h = 120;
  const bg = cat.sceneBg;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, bg.sky1); g.addColorStop(1, bg.sky2);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = bg.ground; c.fillRect(0, h * 0.7, w, h * 0.3);
  // 简单装饰
  c.fillStyle = 'rgba(255,255,255,0.7)';
  c.beginPath(); c.arc(w - 40, 26, 14, 0, Math.PI * 2); c.fill();
  drawMiniBuilding(c, sc.id, w / 2, h * 0.72);
}
function drawMiniBuilding(c, sceneId, x, y) {
  c.fillStyle = '#e0e8f0';
  c.fillRect(x - 34, y - 46, 68, 46);
  c.fillStyle = '#3a5f8a';
  c.fillRect(x - 34, y - 50, 68, 8);
  c.fillStyle = '#cfe0ff';
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) c.fillRect(x - 26 + j * 18, y - 38 + i * 16, 10, 10);
}
function drawSceneBg(ctx2, cat, sc) {
  const bg = cat.sceneBg;
  const g = ctx2.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, bg.sky1); g.addColorStop(0.75, bg.sky2);
  ctx2.fillStyle = g; ctx2.fillRect(0, 0, W, H);
  // 太阳 + 云
  ctx2.fillStyle = 'rgba(255,244,190,0.95)';
  ctx2.beginPath(); ctx2.arc(W - 110, 90, 34, 0, Math.PI * 2); ctx2.fill();
  ctx2.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 3; i++) {
    const cx = 130 + i * 300, cy = 70 + i * 30;
    ctx2.beginPath(); ctx2.ellipse(cx, cy, 55, 18, 0, 0, Math.PI * 2); ctx2.fill();
  }
  // 远景小山
  ctx2.fillStyle = 'rgba(90,150,90,0.35)';
  ctx2.beginPath();
  ctx2.moveTo(0, H * 0.62);
  for (let x = 0; x <= W; x += 80) ctx2.lineTo(x, H * 0.62 - Math.sin(x * 0.01) * 40 - 10);
  ctx2.lineTo(W, H * 0.62);
  ctx2.closePath(); ctx2.fill();
  // 地面
  ctx2.fillStyle = bg.ground; ctx2.fillRect(0, H * 0.62, W, H * 0.38);
  ctx2.fillStyle = bg.ground2; ctx2.fillRect(0, H * 0.86, W, H * 0.14);
  // 场景装饰
  if (sc.id === 'lake') {
    ctx2.fillStyle = 'rgba(90,170,230,0.8)';
    ctx2.beginPath(); ctx2.ellipse(W / 2, H * 0.8, 300, 60, 0, 0, Math.PI * 2); ctx2.fill();
    ctx2.strokeStyle = 'rgba(255,255,255,0.5)'; ctx2.lineWidth = 2;
    ctx2.beginPath(); ctx2.moveTo(W / 2 - 120, H * 0.8); ctx2.lineTo(W / 2 - 60, H * 0.8); ctx2.stroke();
  } else if (sc.id === 'mall') {
    ctx2.fillStyle = 'rgba(120,150,200,0.5)';
    ctx2.fillRect(W * 0.7, H * 0.45, 180, 120);
    ctx2.fillStyle = '#3a5f8a'; ctx2.fillRect(W * 0.7, H * 0.42, 180, 10);
  } else if (sc.id === 'kg' || sc.id === 'primary' || sc.id === 'middle') {
    // 操场
    ctx2.strokeStyle = 'rgba(255,255,255,0.6)'; ctx2.lineWidth = 4;
    ctx2.beginPath(); ctx2.ellipse(W * 0.28, H * 0.78, 90, 26, 0, 0, Math.PI * 2); ctx2.stroke();
  } else if (sc.id === 'park') {
    for (let i = 0; i < 4; i++) drawTree(ctx2, 90 + i * 120, H * 0.66, 0.6);
  }
  // 地面网格（建造区）
  ctx2.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx2.lineWidth = 1;
  for (let r = 0; r <= ROWS; r++) {
    ctx2.beginPath(); ctx2.moveTo(GRID_X, GRID_Y + r * CELL_H); ctx2.lineTo(GRID_X + COLS * CELL_W, GRID_Y + r * CELL_H); ctx2.stroke();
  }
  for (let cIdx = 0; cIdx <= COLS; cIdx++) {
    ctx2.beginPath(); ctx2.moveTo(GRID_X + cIdx * CELL_W, GRID_Y); ctx2.lineTo(GRID_X + cIdx * CELL_W, GRID_Y + ROWS * CELL_H); ctx2.stroke();
  }
}
function drawTree(c, x, y, s) {
  c.fillStyle = '#6a4a2a';
  c.fillRect(x - 4 * s, y - 20 * s, 8 * s, 20 * s);
  c.fillStyle = '#4a9e3a';
  c.beginPath(); c.arc(x, y - 30 * s, 18 * s, 0, Math.PI * 2); c.fill();
}

// ==================== 建筑模型 ====================
function drawBuildingModel(c, b, x, y, w, h, t) {
  c.save();
  c.translate(x, y);
  const s = Math.min(w / 110, h / 78);
  c.scale(s, s);
  switch (b.shape) {
    case 'house': {
      c.fillStyle = b.c2; c.fillRect(-42, -24, 84, 34);           // 墙
      c.fillStyle = b.c; c.beginPath(); c.moveTo(-50, -24); c.lineTo(0, -48); c.lineTo(50, -24); c.closePath(); c.fill(); // 屋顶
      c.fillStyle = '#7a4a22'; c.fillRect(-8, -2, 16, 22);         // 门
      c.fillStyle = '#cfe8ff'; c.fillRect(-30, -16, 18, 14); c.fillRect(14, -16, 18, 14); // 窗
      break;
    }
    case 'tall': {
      c.fillStyle = b.c; c.fillRect(-34, -50, 68, 58);
      c.fillStyle = b.c2; c.fillRect(-34, -54, 68, 8);
      c.fillStyle = '#eaf4ff';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) c.fillRect(-26 + j * 18, -44 + i * 14, 11, 8);
      break;
    }
    case 'cabin': {
      c.fillStyle = '#7d5226'; c.fillRect(-42, -22, 84, 30);
      c.strokeStyle = '#5a3a18'; c.lineWidth = 2;
      for (let i = -30; i <= 30; i += 15) { c.beginPath(); c.moveTo(i, -22); c.lineTo(i, 8); c.stroke(); }
      c.fillStyle = '#6a4a2a'; c.beginPath(); c.moveTo(-48, -22); c.lineTo(0, -46); c.lineTo(48, -22); c.closePath(); c.fill();
      c.fillStyle = '#5a3a18'; c.fillRect(-7, -4, 14, 12);
      break;
    }
    case 'tree': {
      c.fillStyle = '#6a4a2a'; c.fillRect(-8, -14, 16, 26);
      c.fillStyle = b.c;
      c.beginPath(); c.arc(-16, -30, 20, 0, Math.PI * 2); c.arc(16, -30, 20, 0, Math.PI * 2); c.arc(0, -44, 22, 0, Math.PI * 2); c.fill();
      c.fillStyle = b.c2;
      c.beginPath(); c.arc(0, -40, 12, 0, Math.PI * 2); c.fill();
      break;
    }
    case 'pond': {
      c.fillStyle = b.c;
      c.beginPath(); c.ellipse(0, 0, 46, 22, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(-8, -4, 24, 10, 0.2, 0, Math.PI * 2); c.stroke();
      break;
    }
    case 'flower': {
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 2 / 5;
        c.fillStyle = i % 2 ? b.c : b.c2;
        c.beginPath(); c.arc(Math.cos(a) * 16, Math.sin(a) * 10 - 6, 9, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(0, -6, 7, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#4a9e3a'; c.fillRect(-3, 4, 6, 14);
      break;
    }
    case 'pavilion': {
      c.fillStyle = '#a56a3a'; c.fillRect(-34, 4, 68, 6);         // 台
      c.fillStyle = '#8a5a2a'; c.fillRect(-30, -26, 5, 30); c.fillRect(25, -26, 5, 30); // 柱
      c.fillStyle = b.c; c.beginPath(); c.moveTo(-44, -26); c.lineTo(0, -52); c.lineTo(44, -26); c.closePath(); c.fill();
      break;
    }
    case 'swing': {
      c.fillStyle = b.c; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-26, -30); c.lineTo(-26, 8); c.moveTo(26, -30); c.lineTo(26, 8); c.stroke();
      c.beginPath(); c.moveTo(-34, -30); c.lineTo(34, -30); c.stroke();
      c.fillStyle = b.c2; c.fillRect(-24, 2, 14, 4); c.fillRect(10, 2, 14, 4);
      c.strokeStyle = b.c; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(-24, 6); c.lineTo(-19, -30); c.moveTo(-10, 6); c.lineTo(-15, -30); c.stroke();
      c.beginPath(); c.moveTo(24, 6); c.lineTo(19, -30); c.moveTo(10, 6); c.lineTo(15, -30); c.stroke();
      break;
    }
    case 'cafe': {
      c.fillStyle = b.c2; c.fillRect(-40, -18, 80, 28);            // 店身
      c.fillStyle = b.c; c.fillRect(-40, -34, 80, 16);             // 篷
      c.fillStyle = '#fff'; c.fillRect(-28, -4, 56, 12);           // 窗
      c.fillStyle = '#7a4a22'; c.fillRect(-6, 4, 12, 12);          // 门
      break;
    }
    case 'school': {
      c.fillStyle = b.c2; c.fillRect(-44, -30, 88, 42);
      c.fillStyle = b.c; c.fillRect(-44, -40, 88, 12);
      c.fillStyle = '#eaf4ff';
      for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) c.fillRect(-34 + j * 24, -22 + i * 14, 16, 10);
      c.fillStyle = '#ff5a5a'; c.fillRect(30, -52, 3, 14);         // 旗杆
      c.fillStyle = '#ffd24a'; c.beginPath(); c.moveTo(33, -52); c.lineTo(46, -48); c.lineTo(33, -44); c.closePath(); c.fill();
      break;
    }
    case 'library': {
      c.fillStyle = b.c; c.fillRect(-40, -30, 80, 42);
      c.fillStyle = b.c2; c.fillRect(-40, -40, 80, 12);
      c.fillStyle = '#fff';
      for (let i = 0; i < 3; i++) c.fillRect(-28 + i * 20, -20, 12, 16);
      c.fillStyle = '#8a4a9a';
      for (let i = 0; i < 3; i++) c.fillRect(-26 + i * 20, -16, 8, 9);
      break;
    }
    case 'track': {
      c.strokeStyle = b.c2; c.lineWidth = 8;
      c.beginPath(); c.ellipse(0, 4, 42, 18, 0, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(0, 4, 28, 10, 0, 0, Math.PI * 2); c.stroke();
      break;
    }
    case 'art': {
      c.fillStyle = b.c2; c.fillRect(-36, -28, 72, 40);
      c.fillStyle = b.c; c.fillRect(-36, -38, 72, 12);
      c.fillStyle = '#ffd24a'; c.fillRect(-26, -18, 18, 14);
      c.fillStyle = '#7ce8ff'; c.fillRect(8, -18, 18, 14);
      c.fillStyle = '#ff7ac8'; c.beginPath(); c.arc(-17, -11, 4, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(17, -11, 4, 0, Math.PI * 2); c.fill();
      break;
    }
  }
  // 名字
  c.fillStyle = 'rgba(10,16,40,0.75)';
  c.beginPath(); c.roundRect ? c.roundRect(-30, 14, 60, 14, 6) : c.rect(-30, 14, 60, 14); c.fill();
  c.fillStyle = '#fff';
  c.font = 'bold 10px "Microsoft YaHei", sans-serif';
  c.textAlign = 'center';
  c.fillText(b.name, 0, 24);
  c.restore();
}

// ==================== 小鸟 / 小人 ====================
function drawBird(c, x, y, t, scale, facing, flap) {
  c.save();
  c.translate(x, y);
  c.scale(scale * facing, scale);
  c.fillStyle = '#4aa8ff';
  c.beginPath(); c.ellipse(0, 0, 20, 16, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#2f7fd0';
  c.beginPath(); c.ellipse(-10, 2, 12, 8, 0.3, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fdf6e3';
  c.beginPath(); c.ellipse(2, 6, 12, 8, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(8, -5, 5, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#222'; c.beginPath(); c.arc(9.5, -5, 2.8, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffb347';
  c.beginPath(); c.moveTo(15, 0); c.lineTo(27, 4); c.lineTo(15, 8); c.closePath(); c.fill();
  // 翅膀扑扇
  c.fillStyle = '#2f7fd0';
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
  drawBird(c, 220, 160, t, 2.2, 1, t * 8);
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
    if (buildTime <= 0) { buildTime = 0; openConfirm(); }
    if (Math.random() < 0.1) updateBuildHUD();
  } else if (screen === 'complete') {
    completeT += dt;
  }
  menuT += dt;
}
function drawSceneWithBuildings(c) {
  drawSceneBg(c, getCategory(curCat), getScene(curCat, curScene));
  for (let r = 0; r < ROWS; r++) {
    for (let col = 0; col < COLS; col++) {
      if (grid[r][col]) {
        const b = getBuilding(curCat, grid[r][col]);
        drawBuildingModel(c, b,
          GRID_X + col * CELL_W + CELL_W / 2,
          GRID_Y + r * CELL_H + CELL_H / 2,
          CELL_W, CELL_H, 0);
      }
    }
  }
}
function drawCompleteScene(c) {
  c.clearRect(0, 0, 960, 640);
  drawSceneWithBuildings(c);
  const t = completeT;
  const birdTarget = { x: W * 0.42, y: H * 0.4 };
  let bx, by, bFlap;
  if (t < 1.3) {
    const k = clamp(t / 1.3, 0, 1);
    bx = -60 + (birdTarget.x + 60) * easeOut(k);
    by = birdTarget.y - Math.sin(k * Math.PI) * 70;
  } else {
    bx = birdTarget.x;
    by = birdTarget.y + Math.sin(t * 3) * 6;
  }
  drawBird(c, bx, by, t, 1, 1, t * 9);

  let pT = 1.3, pK = 0;
  if (t > pT) pK = clamp((t - pT) / 1.2, 0, 1);
  const pTarget = { x: W * 0.58, y: H * 0.52 };
  const px = W + 60 - (W + 60 - pTarget.x) * easeOut(pK);
  drawPerson(c, px, pTarget.y, t, 1, '#ff8a3d', pK * 10);

  if (t > 2.4) {
    const colors = ['#ff5a8a', '#7ce8ff', '#ffd24a'];
    for (let i = 0; i < 3; i++) {
      const kx = ((t * 130 + i * 170) % (W + 220)) - 110;
      const ky = H * 0.72 + Math.sin(t * 5 + i * 2) * 8;
      drawKid(c, kx, ky, t, 0.6, colors[i]);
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
    drawSceneWithBuildings(ctx);
    // 选中的建筑跟随显示一个占位提示
    if (screen === 'build' && selectedBuilding) {
      ctx.strokeStyle = 'rgba(255,210,74,0.8)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(GRID_X, GRID_Y, COLS * CELL_W, ROWS * CELL_H);
      ctx.setLineDash([]);
    }
  } else if (screen === 'complete') {
    const c = els.completeCanvas.getContext('2d');
    drawCompleteScene(c);
  } else if (screen === 'menu') {
    drawSceneBg(ctx, getCategory('home'), getScene('home', 'tower'));
    drawBird(ctx, W * 0.5 + Math.sin(t * 0.5) * 120, H * 0.3 + Math.sin(t * 0.8) * 20, t, 1, 1, t * 7);
  } else {
    // scene-select / adopt 等：显示一个简单的绿地背景
    drawSceneBg(ctx, getCategory('green'), getScene('green', 'park'));
    drawBird(ctx, W * 0.3 + Math.sin(t * 0.4) * 80, H * 0.35, t, 1, 1, t * 7);
  }
}

// ==================== 按钮 ====================
function wire(el, fn) { if (el) el.addEventListener('click', () => { ensureAudio(); fn(); }); }
wire(els.btnBuild, () => { sound('ui'); renderSceneSelect(); showScreen('scene-select'); });
wire(els.btnAdopt, () => { sound('ui'); openAdopt(); });
wire(els.btnCollection, () => { location.href = '../'; });
wire(els.btnSceneBack, () => { sound('ui'); showScreen('menu'); updateStarDisplay(); });
wire(els.btnDone, () => { sound('ui'); openConfirm(); });
wire(els.btnEdit, () => { sound('ui'); buildRunning = true; showScreen('build'); });
wire(els.btnConfirm, () => { sound('ui'); sound('win'); startComplete(); });
wire(els.btnNext, () => { sound('ui'); showScreen('menu'); updateStarDisplay(); });
wire(els.btnFeed, () => doFeed());
wire(els.btnPlay, () => doPlay());
wire(els.btnAdoptBack, () => { sound('ui'); showScreen('menu'); updateStarDisplay(); });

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
if (typeof window !== 'undefined' && window.__BBLD_DEBUG__) {
  window.__BBLD__ = {
    get save() { return save; },
    get screen() { return screen; },
    get grid() { return grid; },
    get year() { return save.year; },
    startComplete, doFeed, doPlay, addStars, openAdopt, startBuild, renderSceneSelect,
    get selectedBuilding() { return selectedBuilding; }
  };
}
})();