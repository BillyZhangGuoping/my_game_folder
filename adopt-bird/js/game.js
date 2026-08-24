/* =========================================================
   领养小鸟 · 小鸟公园版（独立游戏）
   公园里有喂养屋/捕捉森林/换装屋/道具店/诊所，点门牌进入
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
    adopted: false, items: [], outfits: [], wearing: null, sick: null,
    feedToday: 0, playToday: 0, lastDate: '',
    hearts: 0, pebble: 0, pebbleDone: false,
    petType: 'sparrow', unlockedPets: ['sparrow'],
    lastHeartTime: 0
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
    if (!save.sick && Math.random() < SICK_DAILY_CHANCE) {
      save.sick = ILLNESSES[Math.floor(Math.random() * ILLNESSES.length)].id;
    }
    persist();
  }
}

// ==================== DOM ====================
const $ = id => document.getElementById(id);
const els = {
  menu: $('menu'), menuStars: $('menu-stars'),
  park: $('park'), parkCanvas: $('park-canvas'), parkStars: $('park-stars'), parkHearts: $('park-hearts'), parkTask: $('park-task'),
  petTypes: $('pet-types'), pebble: $('pebble'),
  feed: $('feed'), feedBody: $('feed-body'), dailyTip: $('daily-tip'), btnFeed: $('btn-feed'), btnPlay: $('btn-play'),
  adoptDialog: $('adopt-dialog'), adoptMsg: $('adopt-msg'), btnAdoptYes: $('btn-adopt-yes'), btnAdoptNo: $('btn-adopt-no'),
  hunt: $('hunt'), huntCanvas: $('hunt-canvas'), huntTimer: $('hunt-timer'), huntCount: $('hunt-count'), huntStars: $('hunt-stars'),
  clothes: $('clothes'), outfitGrid: $('outfit-grid'),
  items: $('items'), shopGrid: $('shop-grid'),
  sick: $('sick'), sickBody: $('sick-body'),
  amuse: $('amuse'), wheelCanvas: $('wheel-canvas'), wheelMsg: $('wheel-msg'), btnWheelSpin: $('btn-wheel-spin'), btnWheelStop: $('btn-wheel-stop'), btnAmuseBack: $('btn-amuse-back'),
  pond: $('pond'), pondCanvas: $('pond-canvas'), pondTimer: $('pond-timer'), pondCount: $('pond-count'), pondStars: $('pond-stars'), btnPondBack: $('btn-pond-back'),
  library: $('library'), libraryBody: $('library-body'), btnLibraryBack: $('btn-library-back'),
  btnEnter: $('btn-enter'), btnCollection: $('btn-collection'),
  btnParkBack: $('btn-park-back'), btnFeedBack: $('btn-feed-back'),
  btnHuntBack: $('btn-hunt-back'), btnClothesBack: $('btn-clothes-back'), btnItemsBack: $('btn-items-back'), btnSickBack: $('btn-sick-back'),
  toast: $('toast')
};

// ==================== 工具 ====================
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);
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
    case 'buy': tone(700, 700, 0.07, 'sine', 0.1); setTimeout(() => tone(940, 940, 0.1, 'sine', 0.1), 90); break;
    case 'chime': tone(784, 784, 0.1, 'sine', 0.12); setTimeout(() => tone(1046, 1046, 0.14, 'sine', 0.12), 110); break;
    case 'feed': tone(700, 500, 0.12, 'triangle', 0.1); break;
    case 'win': tone(523, 523, 0.1, 'sine', 0.12); setTimeout(() => tone(659, 659, 0.1, 'sine', 0.12), 110); setTimeout(() => tone(784, 784, 0.16, 'sine', 0.12), 220); break;
    case 'tick': tone(920, 920, 0.05, 'square', 0.05); break;
    case 'chirp': tone(1500, 1900, 0.12, 'sine', 0.06); break;
  }
}

// ==================== 屏幕 ====================
let screen = 'menu';
function showScreen(name) {
  screen = name;
  const set = (el, on) => { if (el) el.classList.toggle('hidden', !on); };
  set(els.menu, name === 'menu');
  set(els.park, name === 'park');
  set(els.feed, name === 'feed');
  set(els.adoptDialog, name === 'adopt-dialog');
  set(els.hunt, name === 'hunt');
  set(els.clothes, name === 'clothes');
  set(els.items, name === 'items');
  set(els.sick, name === 'sick');
  set(els.amuse, name === 'amuse');
  set(els.pond, name === 'pond');
  set(els.library, name === 'library');
  if (name === 'menu') updateStarDisplay();
}

// ==================== 星星 ====================
function updateStarDisplay() {
  els.menuStars.textContent = save.stars;
}

// ==================== 小鸟公园（主页面） ====================
const parkSpots = [
  { id:'library', label:'图鉴',   icon:'📚', x:150, y:150, roof:'#c08a5a', radius:62, smoke:true },
  { id:'sick',    label:'治疗',   icon:'🏥', x:480, y:105, roof:'#ff6b6b', radius:62, smoke:true },
  { id:'amuse',   label:'游乐园', icon:'🎡', x:810, y:150, roof:'#ff9a6a', radius:62 },
  { id:'items',   label:'道具',   icon:'🧰', x:150, y:320, roof:'#5ab8f0', radius:62 },
  { id:'hunt',    label:'捕捉',   icon:'🌳', x:480, y:250, roof:'#8fdc72', radius:62 },
  { id:'clothes', label:'换装',   icon:'👗', x:810, y:320, roof:'#ff8ac8', radius:62 },
  { id:'feed',    label:'喂养',   icon:'🍗', x:240, y:480, roof:'#ffd24a', radius:62, smoke:true },
  { id:'pond',    label:'池塘',   icon:'🐟', x:720, y:480, roof:'#4ab8e8', radius:62 },
  { id:'adopt',   label:'领养',   icon:'🐣', x:480, y:430, roof:'#ffb347', radius:74 }
];
function fitParkCanvas() {
  const cv = els.parkCanvas;
  const dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 1));
  const maxW = window.innerWidth * 0.96, maxH = window.innerHeight * 0.64;
  const s = Math.min(maxW / 960, maxH / 640);
  cv.width = Math.max(1, Math.round(960 * s * dpr));
  cv.height = Math.max(1, Math.round(640 * s * dpr));
  cv.style.width = (cv.width / dpr) + 'px';
  cv.style.height = (cv.height / dpr) + 'px';
}
function openPark() {
  resetDailyIfNeeded();
  fitParkCanvas();
  renderPark();
  showScreen('park');
}
function renderPark() {
  els.parkStars.textContent = '⭐ ' + save.stars;
  els.parkHearts.textContent = '❤ ' + save.hearts;
  const remainF = DAILY_FEED_LIMIT - save.feedToday;
  const remainP = DAILY_PLAY_LIMIT - save.playToday;
  const done = remainF <= 0 && remainP <= 0;
  els.parkTask.textContent = done ? '✅ 今日任务完成' : ('投喂 ' + (DAILY_FEED_LIMIT - remainF) + '/' + DAILY_FEED_LIMIT + ' · 陪玩 ' + (DAILY_PLAY_LIMIT - remainP) + '/' + DAILY_PLAY_LIMIT);
  if (save.adopted) renderPetTypes(); else els.petTypes.innerHTML = '';
  els.pebble.textContent = save.pebbleDone ? '🦄' : '🪨';
  els.pebble.classList.toggle('done', !!save.pebbleDone);
}
function drawParkHouse(c, spot, t, doorOpen) {
  const x = spot.x, y = spot.y, roof = spot.roof, icon = spot.icon, label = spot.label;
  c.save();
  // 烟囱 + 冒烟动画
  if (spot.smoke) {
    c.fillStyle = '#8a5a2a';
    c.fillRect(x + 22, y - 50, 10, 18);
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.5 + i / 3) % 1;
      const sy = y - 50 - ph * 42;
      c.globalAlpha = (1 - ph) * 0.5;
      c.fillStyle = '#e8e8e8';
      c.beginPath(); c.arc(x + 27, sy, 4 + ph * 8, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
  }
  // 房子
  c.fillStyle = '#fdf6e3';
  c.strokeStyle = '#6a4a2a'; c.lineWidth = 3;
  c.beginPath(); c.roundRect ? c.roundRect(x - 34, y - 26, 68, 48, 6) : c.rect(x - 34, y - 26, 68, 48); c.fill(); c.stroke();
  c.fillStyle = roof;
  c.beginPath(); c.moveTo(x - 42, y - 26); c.lineTo(x, y - 58); c.lineTo(x + 42, y - 26); c.closePath(); c.fill(); c.stroke();
  // 门（开门动画）
  if (doorOpen) {
    c.save();
    c.translate(x, y + 2);
    c.rotate(0.65);
    c.fillStyle = '#8a5a2a';
    c.beginPath(); c.ellipse(0, 0, 11, 16, 0, 0, Math.PI * 2); c.fill();
    c.restore();
  } else {
    c.fillStyle = '#8a5a2a';
    c.beginPath(); c.arc(x, y + 2, 10, 0, Math.PI * 2); c.fill();
  }
  c.font = '24px sans-serif'; c.textAlign = 'center';
  c.fillText(icon, x, y - 8);
  c.fillStyle = '#5a3a1a';
  c.beginPath(); c.roundRect ? c.roundRect(x - 36, y + 26, 72, 20, 5) : c.rect(x - 36, y + 26, 72, 20); c.fill();
  c.fillStyle = '#fff';
  c.font = 'bold 13px "Microsoft YaHei", sans-serif';
  c.fillText(label, x, y + 40);
  c.restore();
}
function drawPark(t) {
  const cv = els.parkCanvas;
  if (!cv) return;
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cv.width, cv.height);
  const kx = cv.width / 960, ky = cv.height / 640;
  c.scale(kx, ky);
  // 天空
  const g = c.createLinearGradient(0, 0, 0, 640);
  g.addColorStop(0, '#7ec8ff'); g.addColorStop(0.6, '#cdeeff'); g.addColorStop(1, '#bfe8a0');
  c.fillStyle = g; c.fillRect(0, 0, 960, 640);
  // 太阳
  c.fillStyle = 'rgba(255,244,190,0.95)'; c.beginPath(); c.arc(880, 80, 34, 0, Math.PI * 2); c.fill();
  // 云
  c.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 3; i++) {
    c.beginPath(); c.arc(120 + i * 320, 60 + i * 22, 40, 0, Math.PI * 2); c.arc(168 + i * 320, 60 + i * 22, 28, 0, Math.PI * 2); c.fill();
  }
  // 地面
  c.fillStyle = '#6fbf5a'; c.fillRect(0, 340, 960, 300);
  c.fillStyle = '#8fdc72'; c.fillRect(0, 360, 960, 60);
  // 小路
  c.fillStyle = '#e6cf8c';
  c.beginPath(); c.ellipse(480, 430, 210, 70, 0, 0, Math.PI * 2); c.fill();
  // 树
  for (const [tx, ty, ts] of [[70, 470, 1], [890, 470, 1], [60, 150, 0.9], [900, 150, 0.9], [250, 470, 0.8]]) {
    c.fillStyle = '#6a4a2a'; c.fillRect(tx - 5 * ts, ty - 14 * ts, 10 * ts, 24 * ts);
    c.fillStyle = '#4a9e3a'; c.beginPath(); c.arc(tx, ty - 26 * ts, 20 * ts, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#5fbf4a'; c.beginPath(); c.arc(tx + 8 * ts, ty - 32 * ts, 13 * ts, 0, Math.PI * 2); c.fill();
  }
  // 小屋们（含冒烟/开门动画）
  const doorOpen = doorAnim && (t - doorAnim.t0) < 0.5;
  for (const s of parkSpots) {
    if (s.id === 'adopt') continue;
    const dOpen = doorOpen && doorAnim.id === s.id;
    drawParkHouse(c, s, t, dOpen);
  }
  // 中间：领养屋或宠物
  const adoptSpot = parkSpots[parkSpots.length - 1];
  if (save.adopted) {
    drawParkHouse(c, adoptSpot, t, doorOpen && doorAnim.id === 'adopt');
    let hy = 380;
    if (petHopT && t - petHopT < 1) hy -= Math.abs(Math.sin((t - petHopT) * 10)) * 14;
    drawPet(c, 480, hy, t, 1.25);
    if (petBubble && t - petBubble.t0 < 2.4) {
      const bx = 480, by = 300;
      c.fillStyle = '#fff';
      c.beginPath(); c.roundRect ? c.roundRect(bx - 105, by - 22, 210, 38, 14) : c.rect(bx - 105, by - 22, 210, 38); c.fill();
      c.strokeStyle = '#e0a800'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#5a3a1a';
      c.font = 'bold 16px "Microsoft YaHei", sans-serif'; c.textAlign = 'center';
      c.fillText(petBubble.text, bx, by + 5);
    }
  } else {
    drawParkHouse(c, adoptSpot, t, doorOpen && doorAnim.id === 'adopt');
  }
  // 互动粒子
  for (const p of parkParticles) {
    const k = clamp((t - p.t0) / 0.9, 0, 1);
    if (k >= 1) continue;
    c.globalAlpha = 1 - k;
    c.font = '20px sans-serif'; c.textAlign = 'center';
    c.fillText(p.icon, p.x, p.y - k * 42);
  }
  c.globalAlpha = 1;
  // 花朵
  c.font = '18px sans-serif';
  c.fillText('🌸', 300, 430); c.fillText('🌷', 640, 470); c.fillText('🌼', 720, 445);
}
// 公园互动：爱心粒子 + 气泡
function parkHappy(text) {
  const nowS = performance.now() / 1000;
  for (let i = 0; i < 7; i++) {
    parkParticles.push({ x: 480 + rand(-45, 45), y: 400 + rand(-30, 10), icon: i % 2 ? '❤' : '✨', t0: nowS });
  }
  petBubble = { text: text || '啾啾！', t0: nowS };
  petHopT = nowS;
}
function interactPet() {
  const lines = ['啾啾！好喜欢你~', '今天也要开心哦！', '陪我玩嘛！', '有点饿啦~', '摸摸我～'];
  parkHappy(lines[Math.floor(Math.random() * lines.length)]);
  sound('chirp');
}
function gotoSpot(id) {
  if (id === 'feed') openFeed();
  else if (id === 'hunt') startHunt();
  else if (id === 'clothes') openClothes();
  else if (id === 'items') openItems();
  else if (id === 'sick') openSick();
  else if (id === 'amuse') openAmuse();
  else if (id === 'pond') openPond();
  else if (id === 'library') openLibrary();
  else if (id === 'adopt') openAdoptDialog();
}
els.parkCanvas.addEventListener('pointerdown', (e) => {
  if (screen !== 'park') return;
  e.preventDefault();
  const cv = els.parkCanvas;
  const rect = cv.getBoundingClientRect();
  const lx = (e.clientX - rect.left) * 960 / rect.width;
  const ly = (e.clientY - rect.top) * 640 / rect.height;
  const nowS = performance.now() / 1000;
  for (const s of parkSpots) {
    if (s.id === 'adopt' && save.adopted) continue;
    const dx = lx - s.x, dy = ly - s.y;
    if (dx * dx + dy * dy < s.radius * s.radius) {
      sound('ui');
      if ((s.id === 'clothes' || s.id === 'items' || s.id === 'sick') && !save.adopted) { toast('先领养一只小鸟哦'); return; }
      doorAnim = { id: s.id, t0: nowS };
      setTimeout(() => { doorAnim = null; gotoSpot(s.id); }, 320);
      return;
    }
  }
  // 点中心的小鸟互动
  if (save.adopted) {
    const dx = lx - 480, dy = ly - 430;
    if (dx * dx + dy * dy < 75 * 75) { interactPet(); return; }
  }
});

// ==================== 领养 ====================
function openAdoptDialog() {
  const unlocked = save.totalEarned >= ADOPT_UNLOCK_STARS;
  els.adoptMsg.textContent = unlocked ? ('你有 ⭐' + save.stars + '，消耗 10⭐ 领养一只专属小鸟！') : ('还差 ' + (ADOPT_UNLOCK_STARS - save.totalEarned) + ' 颗累计星星解锁领养（去「捕捉森林」抓鸟赚星吧！）');
  els.btnAdoptYes.disabled = !unlocked || save.stars < ADOPT_COST;
  els.btnAdoptYes.textContent = unlocked ? '🐣 领养（10⭐）' : '🔒 未解锁';
  showScreen('adopt-dialog');
}
function doAdopt() {
  if (save.stars < ADOPT_COST) { toast('星星不足'); showScreen('park'); return; }
  save.stars -= ADOPT_COST;
  save.adopted = true;
  save.hearts += 1;
  persist(); sound('buy'); sound('chime');
  toast('🎉 领养成功！快照顾你的小鸟吧');
  renderPark();
  showScreen('park');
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
        persist(); sound('select'); renderPark();
      } else if (save.stars >= PET_PRICE) {
        save.stars -= PET_PRICE;
        save.unlockedPets.push(b.id);
        save.petType = b.id;
        persist(); sound('buy'); renderPark(); updateStarDisplay();
      } else {
        toast('星星不足（需 ' + PET_PRICE + '⭐）');
      }
    });
    els.petTypes.appendChild(chip);
  }
}

// ==================== 喂养屋 ====================
function openFeed() {
  if (!save.adopted) { toast('先领养一只小鸟哦'); return; }
  updatePetButtons();
  renderFeedBody();
  showScreen('feed');
}
function renderFeedBody() {
  els.feedBody.innerHTML = '';
  const cv = document.createElement('canvas');
  cv.className = 'adopt-body-canvas';
  cv.width = 440; cv.height = 250;
  const c = cv.getContext('2d');
  c.fillStyle = 'rgba(255,255,255,0.05)';
  c.beginPath(); c.ellipse(220, 210, 130, 35, 0, 0, Math.PI * 2); c.fill();
  drawPet(c, 220, 160, performance.now() / 1000, 1.05);
  if (save.items.indexOf('feed') >= 0) {
    c.font = '30px sans-serif'; c.textAlign = 'center';
    c.fillText('🌾', 320, 220);
  }
  els.feedBody.appendChild(cv);
}
function updatePetButtons() {
  const remainFeed = DAILY_FEED_LIMIT - save.feedToday;
  const remainPlay = DAILY_PLAY_LIMIT - save.playToday;
  const feedDone = remainFeed <= 0, playDone = remainPlay <= 0;
  els.btnFeed.disabled = feedDone;
  els.btnFeed.textContent = feedDone ? '✅ 投喂小鸟（今日完成）' : '🍗 投喂小鸟（还需 ' + remainFeed + ' 次）';
  els.btnPlay.disabled = playDone;
  els.btnPlay.textContent = playDone ? '✅ 陪小鸟玩（今日完成）' : '🎾 陪小鸟玩（还需 ' + remainPlay + ' 次）';
  els.btnFeed.classList.toggle('task-done', feedDone);
  els.btnPlay.classList.toggle('task-done', playDone);
  els.dailyTip.textContent = (feedDone && playDone) ? '✅ 今日任务已完成！' : ('每日投喂/陪玩各 ' + DAILY_FEED_LIMIT + ' 次 · ⭐' + save.stars + ' · ❤' + save.hearts);
}
function maybeSick() {
  if (!save.sick && Math.random() < SICK_ACTION_CHANCE) {
    save.sick = ILLNESSES[Math.floor(Math.random() * ILLNESSES.length)].id;
    toast('🤒 小鸟好像生病了！去「诊所」看看吧');
  }
}
function doFeed() {
  resetDailyIfNeeded();
  if (save.feedToday >= DAILY_FEED_LIMIT) return;
  save.feedToday++;
  save.hearts++;
  maybeSick();
  persist(); sound('feed'); sound('chirp');
  const remain = DAILY_FEED_LIMIT - save.feedToday;
  toast(remain > 0 ? '🍗 还需投喂 ' + remain + ' 次' : '🍗 投喂完成！');
  renderFeedBody();
  updatePetButtons();
  renderPark();
  parkHappy(remain > 0 ? '好吃！再来一口~' : '吃饱啦！好满足~');
}
function doPlay() {
  resetDailyIfNeeded();
  if (save.playToday >= DAILY_PLAY_LIMIT) return;
  save.playToday++;
  save.hearts++;
  maybeSick();
  persist(); sound('win'); sound('chirp');
  const remain = DAILY_PLAY_LIMIT - save.playToday;
  toast(remain > 0 ? '🎾 还需陪玩 ' + remain + ' 次' : '🎾 陪玩完成！');
  renderFeedBody();
  updatePetButtons();
  renderPark();
  parkHappy(remain > 0 ? '哈哈真好玩！' : '玩得超开心！');
}

// ==================== 宠物绘制 ====================
function drawPet(c, x, y, t, s) {
  const scl = s || 1;
  c.save(); c.translate(x, y); c.scale(scl, scl);
  const st = PET_STYLES[save.petType] || PET_STYLES.sparrow;
  const bodyC = st.body;
  const wingC = st.wing;
  const bellyC = st.belly;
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
  if (save.wearing === 'wreath') {
    c.fillStyle = '#fff';
    c.beginPath(); c.ellipse(8, -34, 15, 5, 0, 0, Math.PI * 2); c.fill();
    const petals = ['#ff7ac8', '#ffd24a', '#ff8ac8', '#ff6b6b', '#ffb0dd'];
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
      c.fillStyle = petals[i];
      c.beginPath(); c.arc(8 + Math.cos(a) * 15, -34 + Math.sin(a) * 5, 4, 0, Math.PI * 2); c.fill();
    }
  } else if (save.wearing === 'crown') {
    c.fillStyle = '#ffd24a';
    c.beginPath(); c.moveTo(8, -48); c.lineTo(0, -36); c.lineTo(8, -40); c.lineTo(16, -36); c.closePath(); c.fill();
    c.fillRect(0, -36, 16, 3);
    c.fillStyle = '#ff5a8a';
    c.beginPath(); c.arc(8, -48, 3, 0, Math.PI * 2); c.fill();
  } else if (save.wearing === 'necklace') {
    c.strokeStyle = '#ff7ac8'; c.lineWidth = 2;
    c.beginPath(); c.arc(8, -14, 12, Math.PI * 0.2, Math.PI * 0.8); c.stroke();
    for (let i = 0; i < 4; i++) {
      const a = Math.PI * 0.25 + i * Math.PI * 0.16;
      c.fillStyle = i % 2 ? '#ffd24a' : '#ff7ac8';
      c.beginPath(); c.arc(8 + Math.cos(a) * 12, -14 + Math.sin(a) * 12, 2.6, 0, Math.PI * 2); c.fill();
    }
  } else if (save.wearing === 'bow') {
    c.fillStyle = '#ff5a8a';
    c.beginPath(); c.arc(6, -8, 4, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(3, -8); c.lineTo(-6, -14); c.lineTo(-2, -6); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(9, -8); c.lineTo(18, -14); c.lineTo(14, -6); c.closePath(); c.fill();
  }
  c.strokeStyle = '#e0a800'; c.lineWidth = 3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-6, 24); c.lineTo(-6, 32); c.moveTo(6, 24); c.lineTo(6, 32); c.stroke();
  c.restore();
}
function drawSickScene(c, ill) {
  c.clearRect(0, 0, 440, 240);
  c.fillStyle = 'rgba(255,255,255,0.05)';
  c.beginPath(); c.ellipse(220, 200, 130, 35, 0, 0, Math.PI * 2); c.fill();
  drawPet(c, 220, 150, 0, 1);
  if (ill) {
    c.font = '40px sans-serif'; c.textAlign = 'center';
    c.fillText(ill.emoji, 300, 90);
  }
}

// ==================== 换装屋 / 道具店 / 诊所 ====================
function openClothes() { sound('ui'); renderClothes(); showScreen('clothes'); }
function openItems() { sound('ui'); renderShopItems(); showScreen('items'); }
function openSick() { sound('ui'); renderSick(); showScreen('sick'); }
function renderClothes() {
  if (!els.outfitGrid) return;
  els.outfitGrid.innerHTML = '';
  for (const o of OUTFITS) {
    const owned = save.outfits.indexOf(o.id) >= 0;
    const wearing = save.wearing === o.id;
    const card = document.createElement('div');
    card.className = 'shop-card' + (owned ? ' owned' : '') + (wearing ? ' active' : '');
    card.innerHTML = '<div class="sc-icon">' + o.icon + '</div><div class="sc-name">' + o.name + '</div>' +
      (wearing ? '<div class="sc-state">✅ 穿戴中</div>' : (owned ? '<div class="sc-state">点一下穿上</div>' : '<div class="sc-state">⭐8</div>'));
    card.addEventListener('click', () => {
      if (owned) {
        save.wearing = o.id;
        persist(); sound('select'); renderClothes();
      } else if (save.stars >= o.price) {
        save.stars -= o.price;
        save.outfits.push(o.id);
        save.wearing = o.id;
        persist(); sound('buy'); renderClothes(); updateStarDisplay();
      } else {
        toast('星星不足（需 ' + o.price + '⭐）');
      }
    });
    els.outfitGrid.appendChild(card);
  }
}
function renderShopItems() {
  if (!els.shopGrid) return;
  els.shopGrid.innerHTML = '';
  for (const it of SHOP_ITEMS) {
    const owned = save.items.indexOf(it.id) >= 0;
    const card = document.createElement('div');
    card.className = 'shop-card' + (owned ? ' owned' : '');
    card.innerHTML = '<div class="sc-icon">' + it.icon + '</div><div class="sc-name">' + it.name + '</div><div class="sc-desc">' + it.desc + '</div>' +
      (owned ? '<div class="sc-state">✅ 已拥有</div>' : '<div class="sc-state">⭐' + it.price + '</div>');
    if (!owned) {
      card.addEventListener('click', () => {
        if (save.stars < it.price) { toast('星星不足（需 ' + it.price + '⭐）'); return; }
        save.stars -= it.price;
        save.items.push(it.id);
        persist(); sound('buy'); renderShopItems(); updateStarDisplay();
      });
    }
    els.shopGrid.appendChild(card);
  }
}
function renderSick() {
  if (!els.sickBody) return;
  els.sickBody.innerHTML = '';
  const ill = ILLNESSES.find(x => x.id === save.sick);
  const cv = document.createElement('canvas');
  cv.className = 'adopt-body-canvas';
  cv.width = 440; cv.height = 240;
  drawSickScene(cv.getContext('2d'), ill);
  els.sickBody.appendChild(cv);
  if (!ill) {
    const p = document.createElement('p');
    p.className = 'subtitle';
    p.textContent = '🩺 小鸟现在很健康，状态棒棒的！';
    els.sickBody.appendChild(p);
    return;
  }
  const p = document.createElement('p');
  p.className = 'subtitle';
  p.textContent = ill.emoji + ' 小鸟得了「' + ill.name + '」！快给它治疗吧。';
  els.sickBody.appendChild(p);
  const btn = document.createElement('button');
  btn.className = 'btn btn-primary';
  btn.textContent = ill.cureIcon + ' ' + ill.cure;
  btn.addEventListener('click', () => {
    save.sick = null;
    save.hearts += 1;
    persist(); sound('win'); sound('chime');
    toast('治好啦！小鸟又精神了 +1❤');
    parkHappy('治好啦！我又精神啦！');
    renderPark();
    showScreen('park');
  });
  els.sickBody.appendChild(btn);
}

// ==================== 游乐园·转转乐 ====================
const WHEEL_SECTORS = [
  { label:'⭐1', type:'star', n:1, color:'#ff8a5a' },
  { label:'❤1', type:'heart', n:1, color:'#ff7ac8' },
  { label:'⭐2', type:'star', n:2, color:'#ffd24a' },
  { label:'❤1', type:'heart', n:1, color:'#ff7ac8' },
  { label:'⭐1', type:'star', n:1, color:'#ff8a5a' },
  { label:'❤2', type:'heart', n:2, color:'#ff5a8a' },
  { label:'⭐3', type:'star', n:3, color:'#ffb347' },
  { label:'❤1', type:'heart', n:1, color:'#ff7ac8' }
];
function openAmuse() {
  if (!save.adopted) { toast('先领养一只小鸟哦'); return; }
  wheelAngle = 0; wheelSpinning = false; wheelStop = 0;
  els.wheelMsg.textContent = '点「转」转一转，赢星星和爱心！';
  els.btnWheelSpin.disabled = false;
  els.btnWheelStop.disabled = true;
  drawWheel();
  showScreen('amuse');
}
function drawWheel() {
  const cv = els.wheelCanvas;
  if (!cv) return;
  const c = cv.getContext('2d');
  const w = cv.width, h = cv.height, cx = w / 2, cy = h / 2, r = w / 2 - 10;
  c.clearRect(0, 0, w, h);
  const n = WHEEL_SECTORS.length, seg = Math.PI * 2 / n;
  for (let i = 0; i < n; i++) {
    c.beginPath(); c.moveTo(cx, cy);
    c.arc(cx, cy, r, wheelAngle + i * seg, wheelAngle + (i + 1) * seg);
    c.closePath();
    c.fillStyle = WHEEL_SECTORS[i].color; c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
    c.save(); c.translate(cx, cy); c.rotate(wheelAngle + i * seg + seg / 2);
    c.fillStyle = '#5a3a1a'; c.font = 'bold 16px sans-serif'; c.textAlign = 'center';
    c.fillText(WHEEL_SECTORS[i].label, r * 0.72, 6);
    c.restore();
  }
  c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, 18, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#e0a800'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#e03a3a';
  c.beginPath(); c.moveTo(cx, cy - r - 14); c.lineTo(cx - 9, cy - r + 4); c.lineTo(cx + 9, cy - r + 4); c.closePath(); c.fill();
}
function startSpin() {
  if (wheelSpinning) return;
  wheelSpinning = true;
  wheelStop = wheelAngle;
  wheelSpinT = performance.now() / 1000;
  wheelSpinDur = rand(2.5, 4);
  wheelSpeed = rand(6, 9);
  els.btnWheelSpin.disabled = true;
  els.btnWheelStop.disabled = false;
  els.wheelMsg.textContent = '转起来啦！点「停」停下~';
  sound('ui');
}
function stopWheel() {
  if (!wheelSpinning) return;
  wheelSpinning = false;
  const n = WHEEL_SECTORS.length, seg = Math.PI * 2 / n;
  const ptr = -Math.PI / 2;
  let rel = (ptr - wheelAngle) % (Math.PI * 2);
  if (rel < 0) rel += Math.PI * 2;
  const sec = WHEEL_SECTORS[Math.floor(rel / seg) % n];
  if (sec.type === 'star') { save.stars += sec.n; save.totalEarned += sec.n; toast('🎉 获得 ⭐' + sec.n + '！'); }
  else { save.hearts += sec.n; toast('💖 获得 ❤' + sec.n + '！'); }
  persist(); updateStarDisplay(); renderPark(); sound('chime');
  els.btnWheelSpin.disabled = false;
  els.btnWheelStop.disabled = true;
  els.wheelMsg.textContent = '再来一次！点「转」';
}

// ==================== 池塘·钓鱼 ====================
function openPond() {
  pondFishes = [];
  pondTime = 20;
  pondCaught = 0;
  pondRunning = true;
  const cv = els.pondCanvas;
  const dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 1));
  const maxW = window.innerWidth * 0.96, maxH = window.innerHeight * 0.68;
  cv.width = Math.min(1000, Math.round(maxW * dpr));
  cv.height = Math.min(680, Math.round(maxH * dpr));
  cv.style.width = (cv.width / dpr) + 'px';
  cv.style.height = (cv.height / dpr) + 'px';
  for (let i = 0; i < 6; i++) spawnPondFish(true);
  updatePondHUD();
  showScreen('pond');
}
function spawnPondFish(initial) {
  const w = els.pondCanvas.width, h = els.pondCanvas.height;
  const dir = Math.random() < 0.5 ? 1 : -1;
  pondFishes.push({
    x: initial ? rand(40, w - 40) : (dir > 0 ? -30 : w + 30),
    y: rand(h * 0.3, h * 0.75),
    r: 22,
    vx: dir * rand(40, 90) * (w / 700),
    phase: Math.random() * Math.PI * 2,
    amp: rand(8, 18),
    hue: Math.floor(rand(0, 360)),
    wob: rand(1, 2.5)
  });
  if (pondFishes.length > 12) pondFishes.splice(0, pondFishes.length - 12);
}
function updatePondHUD() {
  if (!els.pondTimer) return;
  els.pondTimer.textContent = '⏱ ' + Math.max(0, Math.ceil(pondTime));
  els.pondCount.textContent = '🐟 钓了 ' + pondCaught;
  els.pondStars.textContent = '⭐ ' + save.stars;
}
function finishPond() {
  pondRunning = false;
  if (pondCaught > 0) sound('chime');
  toast('🐟 钓鱼结束！钓到 ' + pondCaught + ' 条 · +' + pondCaught + '⭐');
  renderPark();
  showScreen('park');
}
function drawPond(t) {
  const cv = els.pondCanvas;
  if (!cv) return;
  const c = cv.getContext('2d');
  const w = cv.width, h = cv.height;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#7ec8ff'); g.addColorStop(0.35, '#cdeeff'); g.addColorStop(0.42, '#bfe8a0'); g.addColorStop(1, '#8fdc72');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#6fbf5a'; c.fillRect(0, h * 0.42, w, h * 0.58);
  const pg = c.createLinearGradient(0, h * 0.5, 0, h);
  pg.addColorStop(0, '#5ab8f0'); pg.addColorStop(1, '#2f6fa0');
  c.fillStyle = pg;
  c.beginPath(); c.ellipse(w * 0.5, h * 0.68, w * 0.42, h * 0.24, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 2;
  c.beginPath(); c.ellipse(w * 0.45, h * 0.63, w * 0.2, h * 0.08, 0.1, 0, Math.PI * 2); c.stroke();
  for (const f of pondFishes) {
    c.save();
    c.translate(f.x, f.y);
    c.fillStyle = 'hsl(' + f.hue + ',72%,58%)';
    c.beginPath(); c.ellipse(0, 0, 20, 13, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(-18, 0); c.lineTo(-30, -8); c.lineTo(-30, 8); c.closePath(); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(7, -4, 4, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#222'; c.beginPath(); c.arc(8, -4, 2, 0, Math.PI * 2); c.fill();
    c.restore();
  }
}
els.pondCanvas.addEventListener('pointerdown', (e) => {
  if (screen !== 'pond' || !pondRunning) return;
  e.preventDefault();
  const cv = els.pondCanvas;
  const rect = cv.getBoundingClientRect();
  const x = (e.clientX - rect.left) * cv.width / rect.width;
  const y = (e.clientY - rect.top) * cv.height / rect.height;
  for (let i = pondFishes.length - 1; i >= 0; i--) {
    const f = pondFishes[i];
    const dx = x - f.x, dy = y - f.y;
    if (dx * dx + dy * dy < (f.r + 10) * (f.r + 10)) {
      pondFishes.splice(i, 1);
      pondCaught++;
      save.stars++;
      save.totalEarned++;
      persist(); updateStarDisplay();
      spawnPondFish(false);
      sound('chirp');
      break;
    }
  }
  updatePondHUD();
});

// ==================== 图书馆·小鸟图鉴 ====================
function openLibrary() {
  renderLibrary();
  showScreen('library');
}
function renderLibrary() {
  if (!els.libraryBody) return;
  els.libraryBody.innerHTML = '';
  const pet = BIRDS.find(b => b.id === save.petType) || BIRDS[0];
  const row = (k, v) => {
    const d = document.createElement('div');
    d.className = 'lib-row';
    d.innerHTML = '<span class="lr-k">' + k + '</span><span class="lr-v">' + v + '</span>';
    return d;
  };
  const ill = ILLNESSES.find(x => x.id === save.sick);
  els.libraryBody.appendChild(row('🐦 我的小鸟', pet.emoji + ' ' + pet.name));
  els.libraryBody.appendChild(row('⭐ 当前星星', save.stars));
  els.libraryBody.appendChild(row('⭐ 累计获得', save.totalEarned));
  els.libraryBody.appendChild(row('❤ 爱心', save.hearts));
  els.libraryBody.appendChild(row('🍗 今日投喂', save.feedToday + ' / ' + DAILY_FEED_LIMIT));
  els.libraryBody.appendChild(row('🎾 今日陪玩', save.playToday + ' / ' + DAILY_PLAY_LIMIT));
  els.libraryBody.appendChild(row('🩺 健康', save.sick ? ('生病中：' + (ill ? ill.name : '?')) : '很健康'));
  const own = document.createElement('div');
  own.className = 'subtitle'; own.textContent = '🎁 我的收藏';
  els.libraryBody.appendChild(own);
  const chips = document.createElement('div');
  chips.className = 'lib-own';
  for (const o of OUTFITS) {
    const c = document.createElement('span');
    c.className = 'lib-chip' + (save.outfits.indexOf(o.id) >= 0 ? '' : ' miss');
    c.textContent = o.icon + ' ' + o.name;
    chips.appendChild(c);
  }
  for (const it of SHOP_ITEMS) {
    const c = document.createElement('span');
    c.className = 'lib-chip' + (save.items.indexOf(it.id) >= 0 ? '' : ' miss');
    c.textContent = it.icon + ' ' + it.name;
    chips.appendChild(c);
  }
  const uni = document.createElement('span');
  uni.className = 'lib-chip' + (save.pebbleDone ? '' : ' miss');
  uni.textContent = '🦄 万能动物';
  chips.appendChild(uni);
  els.libraryBody.appendChild(chips);
}

// ==================== 捕捉森林 ====================
let huntBirds = [], huntTime = 0, huntRunning = false, huntCaught = 0, huntFloats = [];
let parkParticles = [], petBubble = null, doorAnim = null, petHopT = 0;
let wheelAngle = 0, wheelSpinning = false, wheelSpinT = 0, wheelSpinDur = 0, wheelStop = 0, wheelSpeed = 0;
let pondFishes = [], pondTime = 0, pondRunning = false, pondCaught = 0;
function startHunt() {
  huntBirds = [];
  huntFloats = [];
  huntTime = HUNT_TIME;
  huntCaught = 0;
  huntRunning = true;
  const cv = els.huntCanvas;
  const dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 1));
  const maxW = window.innerWidth * 0.96, maxH = window.innerHeight * 0.68;
  cv.width = Math.min(1000, Math.round(maxW * dpr));
  cv.height = Math.min(680, Math.round(maxH * dpr));
  cv.style.width = (cv.width / dpr) + 'px';
  cv.style.height = (cv.height / dpr) + 'px';
  for (let i = 0; i < 7; i++) spawnHuntBird(true);
  updateHuntHUD();
  showScreen('hunt');
}
function spawnHuntBird(initial) {
  const w = els.huntCanvas.width, h = els.huntCanvas.height;
  const dir = Math.random() < 0.5 ? 1 : -1;
  huntBirds.push({
    x: initial ? rand(40, w - 40) : (dir > 0 ? -30 : w + 30),
    y: rand(60, h - 60),
    r: 24,
    vx: dir * rand(50, 110) * (w / 700),
    phase: Math.random() * Math.PI * 2,
    amp: rand(12, 34),
    hue: Math.floor(rand(0, 360)),
    wob: rand(1, 2.5)
  });
  if (huntBirds.length > 14) huntBirds.splice(0, huntBirds.length - 14);
}
function updateHuntHUD() {
  if (!els.huntTimer) return;
  els.huntTimer.textContent = '⏱ ' + Math.max(0, Math.ceil(huntTime));
  els.huntCount.textContent = '🕸 抓了 ' + huntCaught;
  els.huntStars.textContent = '⭐ ' + save.stars;
}
function finishHunt() {
  huntRunning = false;
  if (huntCaught > 0) sound('chime');
  toast('🕸 捕猎完成！抓到 ' + huntCaught + ' 只 · +' + huntCaught + '⭐');
  renderPark();
  showScreen('park');
}
function drawHuntBird(c, b, t) {
  const flap = Math.sin(t * 10 + b.phase) * 0.5;
  c.save();
  c.translate(b.x, b.y);
  c.fillStyle = 'hsl(' + b.hue + ',72%,55%)';
  c.beginPath(); c.ellipse(0, 0, 18, 14, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'hsl(' + b.hue + ',60%,82%)';
  c.beginPath(); c.ellipse(2, 5, 11, 8, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'hsl(' + b.hue + ',72%,38%)';
  c.save(); c.translate(-5, -2); c.rotate(flap);
  c.beginPath(); c.ellipse(-8, 3, 10, 6, 0.3, 0, Math.PI * 2); c.fill();
  c.restore();
  c.fillStyle = '#ffb347';
  c.beginPath(); c.moveTo(14, 0); c.lineTo(24, 3); c.lineTo(14, 6); c.closePath(); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(7, -4, 4, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#222'; c.beginPath(); c.arc(8, -4, 2, 0, Math.PI * 2); c.fill();
  c.restore();
}
function drawHunt(t) {
  const cv = els.huntCanvas;
  if (!cv) return;
  const c = cv.getContext('2d');
  const w = cv.width, h = cv.height;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1f7a3a'); g.addColorStop(1, '#0e4a22');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(0,0,0,0.15)';
  for (let i = 0; i < 8; i++) {
    const tx = (i * 137) % w, ty = h * 0.55 + ((i * 61) % 80);
    c.beginPath(); c.arc(tx, ty, 26 + (i % 3) * 14, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = '#2f9a4a';
  c.fillRect(0, h * 0.78, w, h * 0.22);
  c.fillStyle = '#3cb85c';
  for (let i = 0; i < 30; i++) {
    const gx = (i * 47) % w, gy = h * 0.78 + ((i * 29) % (h * 0.2));
    c.fillRect(gx, gy, 3, 9);
  }
  for (const b of huntBirds) drawHuntBird(c, b, t);
  for (const f of huntFloats) {
    const k = clamp((t - f.t0) / 0.8, 0, 1);
    c.globalAlpha = 1 - k;
    c.fillStyle = '#ffd24a';
    c.font = '22px sans-serif'; c.textAlign = 'center';
    c.fillText('+1⭐', f.x, f.y - k * 30);
  }
  c.globalAlpha = 1;
}
els.huntCanvas.addEventListener('pointerdown', (e) => {
  if (screen !== 'hunt' || !huntRunning) return;
  e.preventDefault();
  const cv = els.huntCanvas;
  const rect = cv.getBoundingClientRect();
  const x = (e.clientX - rect.left) * cv.width / rect.width;
  const y = (e.clientY - rect.top) * cv.height / rect.height;
  for (let i = huntBirds.length - 1; i >= 0; i--) {
    const b = huntBirds[i];
    const dx = x - b.x, dy = y - b.y;
    if (dx * dx + dy * dy < (b.r + 10) * (b.r + 10)) {
      huntBirds.splice(i, 1);
      huntCaught++;
      save.stars++;
      save.totalEarned++;
      persist();
      updateStarDisplay();
      huntFloats.push({ x: x, y: y, t0: performance.now() / 1000 });
      spawnHuntBird(false);
      sound('chirp');
      break;
    }
  }
  updateHuntHUD();
});

// ==================== 主循环 ====================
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
    ctx.fillText('🐣', W * 0.5, H * 0.20 + Math.sin(t * 1.5) * 6);
  }
}
function update(dt, t) {
  if (screen === 'hunt' && huntRunning) {
    huntTime -= dt;
    if (huntTime <= 0) {
      huntTime = 0;
      finishHunt();
    } else {
      updateHuntHUD();
      const w = els.huntCanvas.width, h = els.huntCanvas.height;
      for (const b of huntBirds) {
        b.x += b.vx * dt;
        b.y += Math.sin(t * b.wob + b.phase) * b.amp * dt * 0.5;
        if (b.x < -40) b.x = w + 30;
        if (b.x > w + 40) b.x = -30;
        if (b.y < 20) b.y = h - 20;
        if (b.y > h - 20) b.y = 20;
      }
      const nowS = performance.now() / 1000;
      huntFloats = huntFloats.filter(f => nowS - f.t0 < 0.9);
    }
  }
  if (screen === 'amuse' && wheelSpinning) {
    const nowS = performance.now() / 1000;
    const k = (nowS - wheelSpinT) / wheelSpinDur;
    if (k >= 1) { wheelAngle = wheelStop + wheelSpeed * wheelSpinDur; stopWheel(); }
    else wheelAngle = wheelStop + wheelSpeed * wheelSpinDur * (1 - (1 - k) * (1 - k));
    drawWheel();
  }
  if (screen === 'pond' && pondRunning) {
    pondTime -= dt;
    if (pondTime <= 0) { pondTime = 0; finishPond(); }
    else {
      updatePondHUD();
      const w = els.pondCanvas.width, h = els.pondCanvas.height;
      for (const f of pondFishes) {
        f.x += f.vx * dt;
        f.y += Math.sin(t * f.wob + f.phase) * f.amp * dt * 0.5;
        if (f.x < -40) f.x = w + 30;
        if (f.x > w + 40) f.x = -30;
        if (f.y < 20) f.y = h - 20;
        if (f.y > h - 20) f.y = 20;
      }
    }
  }
  // 公园特效清理
  const nowS = performance.now() / 1000;
  parkParticles = parkParticles.filter(p => nowS - p.t0 < 1);
  if (doorAnim && nowS - doorAnim.t0 > 0.6) doorAnim = null;
  if (screen === 'park' && save.adopted) {
    const nowMs = Date.now();
    if (!save.lastHeartTime) save.lastHeartTime = nowMs;
    if (nowMs - save.lastHeartTime >= HEART_INTERVAL_MS) {
      save.lastHeartTime = nowMs;
      if (save.hearts < 50) save.hearts++;
      persist();
      renderPark();
      toast('❤ 爱心 +1（在公园待了一会儿）');
    }
  }
}
function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  update(dt, t);
  if (screen === 'park') drawPark(t);
  if (screen === 'hunt') drawHunt(t);
  if (screen === 'amuse') drawWheel();
  if (screen === 'pond') drawPond(t);
  if (screen === 'feed' && save.adopted) {
    const cv = els.feedBody.querySelector ? els.feedBody.querySelector('canvas') : null;
    if (cv) drawPet(cv.getContext('2d'), 220 * (cv.width / 440), 160 * (cv.height / 250), t, 1.05 * (cv.width / 440));
  }
  draw(t);
  requestAnimationFrame(loop);
}

// ==================== 按钮 ====================
function wire(el, fn) { if (el) el.addEventListener('click', () => { ensureAudio(); fn(); }); }
wire(els.btnEnter, () => { sound('ui'); openPark(); });
wire(els.btnCollection, () => { location.href = '../'; });
wire(els.btnParkBack, () => { sound('ui'); showScreen('menu'); updateStarDisplay(); });
wire(els.btnFeedBack, () => { sound('ui'); renderPark(); showScreen('park'); });
wire(els.btnAdoptYes, () => doAdopt());
wire(els.btnAdoptNo, () => { sound('ui'); showScreen('park'); });
wire(els.btnFeed, () => doFeed());
wire(els.btnPlay, () => doPlay());
wire(els.btnHuntBack, () => { sound('ui'); renderPark(); showScreen('park'); });
wire(els.btnClothesBack, () => { sound('ui'); renderPark(); showScreen('park'); });
wire(els.btnItemsBack, () => { sound('ui'); renderPark(); showScreen('park'); });
wire(els.btnSickBack, () => { sound('ui'); renderPark(); showScreen('park'); });
wire(els.btnAmuseBack, () => { sound('ui'); renderPark(); showScreen('park'); });
wire(els.btnWheelSpin, () => startSpin());
wire(els.btnWheelStop, () => stopWheel());
wire(els.btnPondBack, () => { sound('ui'); pondRunning = false; renderPark(); showScreen('park'); });
wire(els.btnLibraryBack, () => { sound('ui'); showScreen('park'); });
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
  renderPark();
});

// ==================== 启动 ====================
window.addEventListener('pointerdown', () => ensureAudio(), { once: true });
updateStarDisplay();
showScreen('menu');
let last = performance.now();
requestAnimationFrame(loop);

// 调试钩子
if (typeof window !== 'undefined' && window.__ADB_DEBUG__) {
  window.__ADB__ = {
    get save() { return save; },
    get screen() { return screen; },
    openPark, renderPark, doFeed, doPlay, renderPetTypes, renderClothes, renderShopItems, renderSick,
    openFeed, openAdoptDialog, doAdopt, startHunt, finishHunt, spawnHuntBird, updateStarDisplay, update,
    openAmuse, startSpin, stopWheel, openPond, finishPond, spawnPondFish, openLibrary, interactPet,
    get huntCaught() { return huntCaught; },
    get huntBirds() { return huntBirds; },
    get huntTime() { return huntTime; },
    get pondCaught() { return pondCaught; },
    get pondFishes() { return pondFishes; },
    get petBubble() { return petBubble; },
    get parkParticles() { return parkParticles; },
    get wheelSpinning() { return wheelSpinning; }
  };
}
})();
