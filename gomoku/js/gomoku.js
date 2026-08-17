/* =========================================================
   五子棋 · Gomoku
   双人对战 + 人机对战（简单/困难），支持 iPad 触屏
   ========================================================= */
(() => {
'use strict';

// ==================== Canvas ====================
const N = 15; // 15x15 棋盘
const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const W = 640, H = 640;
canvas.width = W; canvas.height = H;
const CELL = 40, M = 40;
const BS = M;                 // 棋盘起点
const BE = M + (N - 1) * CELL; // 棋盘终点 = 600

function resizeCanvas() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = (W * s) + 'px';
  canvas.style.height = (H * s) + 'px';
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ==================== DOM ====================
const $ = id => document.getElementById(id);
const els = {
  hud: $('hud'), turn: $('turn'), modeTag: $('mode-tag'),
  menu: $('menu'), gameover: $('gameover'), goTitle: $('go-title'),
  btnPvp: $('btn-pvp'), btnEasy: $('btn-easy'), btnHard: $('btn-hard'),
  btnCollection: $('btn-collection'),
  btnUndo: $('btn-undo'), btnRestart: $('btn-restart'), btnBack: $('btn-back'),
  btnAgain: $('btn-again'), btnGomenu: $('btn-gomenu'), btnGoCollection: $('btn-gocollection')
};

// ==================== 状态 ====================
let mode = 'pvp';        // 'pvp' | 'ai'
let difficulty = 'easy'; // 'easy' | 'hard'
let board = [];
let current = 1;         // 1=黑 2=白
let moves = [];
let lastMove = null;
let gameOver = false;
let winLine = null;
let aiThinking = false;
let screen = 'menu';

function showScreen(name) {
  screen = name;
  els.menu.classList.toggle('hidden', name !== 'menu');
  els.gameover.classList.toggle('hidden', name !== 'gameover');
  els.hud.classList.toggle('hidden', name !== 'playing');
}

// ==================== 音效 ====================
let actx = null;
function ensureAudio() {
  if (!actx) {
    try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
  }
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
    case 'place': tone(620, 430, 0.09, 'triangle', 0.15); break;
    case 'win': tone(523, 523, 0.12, 'sine', 0.13); setTimeout(() => tone(659, 659, 0.12, 'sine', 0.13), 110); setTimeout(() => tone(784, 784, 0.2, 'sine', 0.13), 220); break;
    case 'undo': tone(400, 300, 0.08, 'sine', 0.09); break;
    case 'ui': tone(500, 700, 0.06, 'sine', 0.08); break;
  }
}

// ==================== 对局控制 ====================
function newGame(m, d) {
  mode = m; difficulty = d;
  board = [];
  for (let i = 0; i < N; i++) board.push(new Array(N).fill(0));
  current = 1;
  moves = []; lastMove = null;
  gameOver = false; winLine = null; aiThinking = false;
  showScreen('playing');
  updateHUD();
  drawBoard();
}

function place(r, c, color) {
  board[r][c] = color;
  moves.push({ r: r, c: c, color: color });
  lastMove = { r: r, c: c };
  sound('place');
  const line = checkWin(r, c, color);
  if (line) {
    winLine = line;
    gameOver = true;
    sound('win');
    drawBoard();
    updateHUD();
    showGameOver(color);
    return;
  }
  if (moves.length >= N * N) {
    gameOver = true;
    drawBoard();
    updateHUD();
    showGameOver(0);
    return;
  }
  drawBoard();
  updateHUD();
}

function onCellTap(r, c) {
  if (gameOver || aiThinking) return;
  if (board[r][c] !== 0) return;
  place(r, c, current);
  if (!gameOver && mode === 'ai') {
    current = 3 - current;
    updateHUD();
    aiMove();
  } else if (!gameOver) {
    current = 3 - current;
    updateHUD();
  }
}

function undo() {
  if (gameOver || aiThinking) return;
  if (moves.length === 0) return;
  if (mode === 'ai') {
    const aiM = moves.pop(); if (aiM) board[aiM.r][aiM.c] = 0;
    const plM = moves.pop(); if (plM) board[plM.r][plM.c] = 0;
    lastMove = moves.length ? moves[moves.length - 1] : null;
    current = 1;
  } else {
    const m = moves.pop();
    board[m.r][m.c] = 0;
    lastMove = moves.length ? moves[moves.length - 1] : null;
    current = m.color;
  }
  sound('undo');
  drawBoard();
  updateHUD();
}

function showGameOver(winner) {
  let text;
  if (winner === 0) text = '🤝 平局！棋盘下满了';
  else if (mode === 'ai') text = winner === 1 ? '🎉 你赢了！' : '🤖 电脑赢了，再来一局！';
  else text = winner === 1 ? '🏆 黑棋获胜！' : '⚪ 白棋获胜！';
  els.goTitle.textContent = text;
  showScreen('gameover');
}

function updateHUD() {
  if (gameOver) return;
  let t;
  if (mode === 'ai') {
    if (aiThinking) t = '🤖 电脑思考中…';
    else t = current === 1 ? '● 你的回合' : '○ 电脑思考中…';
  } else {
    t = current === 1 ? '● 黑棋回合' : '○ 白棋回合';
  }
  els.turn.textContent = t;
  els.modeTag.textContent = mode === 'ai'
    ? (difficulty === 'easy' ? '人机 · 简单' : '人机 · 困难')
    : '双人对战';
}

// ==================== 胜负判断 ====================
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

function checkWin(r, c, color) {
  for (const d of DIRS) {
    const dr = d[0], dc = d[1];
    const cells = [{ r: r, c: c }];
    for (let s = 1; s < 5; s++) {
      const nr = r + dr * s, nc = c + dc * s;
      if (nr < 0 || nr >= N || nc < 0 || nc >= N || board[nr][nc] !== color) break;
      cells.push({ r: nr, c: nc });
    }
    for (let s = 1; s < 5; s++) {
      const nr = r - dr * s, nc = c - dc * s;
      if (nr < 0 || nr >= N || nc < 0 || nc >= N || board[nr][nc] !== color) break;
      cells.unshift({ r: nr, c: nc });
    }
    if (cells.length >= 5) return cells;
  }
  return null;
}

// ==================== AI ====================
function scorePattern(count, open) {
  if (count >= 5) return 1000000;
  if (open === 2) {
    if (count === 4) return 100000;
    if (count === 3) return 5000;
    if (count === 2) return 200;
    return 10;
  }
  if (open === 1) {
    if (count === 4) return 20000;
    if (count === 3) return 500;
    if (count === 2) return 20;
    return 1;
  }
  return 0;
}

function evalPoint(r, c, color) {
  let total = 0;
  for (const d of DIRS) {
    const dr = d[0], dc = d[1];
    let count = 1, open = 0;
    let i = 1;
    while (true) {
      const nr = r + dr * i, nc = c + dc * i;
      if (nr < 0 || nr >= N || nc < 0 || nc >= N) break;
      if (board[nr][nc] === color) { count++; i++; continue; }
      if (board[nr][nc] === 0) open++;
      break;
    }
    i = 1;
    while (true) {
      const nr = r - dr * i, nc = c - dc * i;
      if (nr < 0 || nr >= N || nc < 0 || nc >= N) break;
      if (board[nr][nc] === color) { count++; i++; continue; }
      if (board[nr][nc] === 0) open++;
      break;
    }
    total += scorePattern(count, open);
  }
  return total;
}

function getCandidates() {
  const set = new Set();
  let hasStone = false;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      if (board[i][j] === 0) continue;
      hasStone = true;
      for (let di = -2; di <= 2; di++) {
        for (let dj = -2; dj <= 2; dj++) {
          const ni = i + di, nj = j + dj;
          if (ni >= 0 && ni < N && nj >= 0 && nj < N && board[ni][nj] === 0) set.add(ni * N + nj);
        }
      }
    }
  }
  if (!hasStone) return [{ r: 7, c: 7 }];
  const list = [];
  set.forEach(k => list.push({ r: Math.floor(k / N), c: k % N }));
  return list;
}

function findBestMove() {
  const aiColor = current;
  const humanColor = 3 - aiColor;
  const candidates = getCandidates();
  let best = null, bestScore = -Infinity;
  for (const p of candidates) {
    const attack = evalPoint(p.r, p.c, aiColor);
    const defense = evalPoint(p.r, p.c, humanColor);
    let score;
    if (difficulty === 'easy') {
      // 简单：主要防守 + 一点进攻 + 随机
      score = attack * 0.5 + defense * 1.0 + Math.random() * 40;
    } else {
      // 困难：攻防均衡 + 中心偏好 + 少量随机
      score = attack * 1.0 + defense * 1.0 + Math.random() * 4;
      score += (14 - (Math.abs(p.r - 7) + Math.abs(p.c - 7))) * 0.4;
    }
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

function aiMove() {
  aiThinking = true;
  updateHUD();
  setTimeout(() => {
    if (gameOver) { aiThinking = false; return; }
    const move = findBestMove();
    if (move) {
      place(move.r, move.c, current);
      if (!gameOver) {
        current = 3 - current;
        updateHUD();
      }
    }
    aiThinking = false;
    updateHUD();
  }, 240 + Math.random() * 160);
}

// ==================== 绘制 ====================
function drawBoard() {
  // 木纹背景
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#dba760');
  g.addColorStop(0.5, '#cc934c');
  g.addColorStop(1, '#b57b38');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // 棋盘外框
  ctx.strokeStyle = '#5b3a1a';
  ctx.lineWidth = 3;
  ctx.strokeRect(BS - 4, BS - 4, (BE - BS) + 8, (BE - BS) + 8);

  // 网格
  ctx.strokeStyle = '#5b3a1a';
  ctx.lineWidth = 1;
  for (let i = 0; i < N; i++) {
    const p = BS + i * CELL;
    ctx.beginPath(); ctx.moveTo(BS, p); ctx.lineTo(BE, p); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p, BS); ctx.lineTo(p, BE); ctx.stroke();
  }

  // 星位
  const starPts = [[3, 3], [3, 11], [11, 3], [11, 11], [7, 7]];
  ctx.fillStyle = '#5b3a1a';
  for (const s of starPts) {
    ctx.beginPath(); ctx.arc(BS + s[1] * CELL, BS + s[0] * CELL, 4.2, 0, Math.PI * 2); ctx.fill();
  }

  // 棋子
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      if (board[i][j] !== 0) drawStone(i, j, board[i][j]);
    }
  }

  // 上一步标记
  if (lastMove && !winLine) {
    ctx.fillStyle = 'rgba(255,60,60,0.95)';
    ctx.beginPath(); ctx.arc(BS + lastMove.c * CELL, BS + lastMove.r * CELL, 4.5, 0, Math.PI * 2); ctx.fill();
  }

  // 胜利连线
  if (winLine && winLine.length >= 2) {
    const a = winLine[0], b = winLine[winLine.length - 1];
    ctx.strokeStyle = 'rgba(255,70,70,0.9)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(BS + a.c * CELL, BS + a.r * CELL);
    ctx.lineTo(BS + b.c * CELL, BS + b.r * CELL);
    ctx.stroke();
  }
}

function drawStone(i, j, color) {
  const x = BS + j * CELL, y = BS + i * CELL;
  const r = CELL * 0.42;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2.5;
  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.15, x, y, r);
  if (color === 1) {
    grad.addColorStop(0, '#6a6a6a');
    grad.addColorStop(1, '#0a0a0a');
  } else {
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, '#c9c9c9');
  }
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // 高光
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.arc(x - r * 0.32, y - r * 0.32, r * 0.26, 0, Math.PI * 2); ctx.fill();
}

// ==================== 输入 ====================
function cellFromPoint(x, y) {
  const j = Math.round((x - BS) / CELL);
  const i = Math.round((y - BS) / CELL);
  if (i < 0 || i >= N || j < 0 || j >= N) return null;
  const px = BS + j * CELL, py = BS + i * CELL;
  if (Math.abs(x - px) > CELL * 0.45 || Math.abs(y - py) > CELL * 0.45) return null;
  return { r: i, c: j };
}

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (W / rect.width);
  const y = (e.clientY - rect.top) * (H / rect.height);
  const cell = cellFromPoint(x, y);
  if (cell) onCellTap(cell.r, cell.c);
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('pointerdown', () => ensureAudio(), { once: true });

// ==================== 按钮 ====================
els.btnPvp.addEventListener('click', () => { ensureAudio(); sound('ui'); newGame('pvp', 'easy'); });
els.btnEasy.addEventListener('click', () => { ensureAudio(); sound('ui'); newGame('ai', 'easy'); });
els.btnHard.addEventListener('click', () => { ensureAudio(); sound('ui'); newGame('ai', 'hard'); });
els.btnCollection.addEventListener('click', () => { sound('ui'); location.href = '../'; });
els.btnUndo.addEventListener('click', () => undo());
els.btnRestart.addEventListener('click', () => { sound('ui'); newGame(mode, difficulty); });
els.btnBack.addEventListener('click', () => { sound('ui'); showScreen('menu'); });
els.btnAgain.addEventListener('click', () => { sound('ui'); newGame(mode, difficulty); });
els.btnGomenu.addEventListener('click', () => { sound('ui'); showScreen('menu'); });
els.btnGoCollection.addEventListener('click', () => { sound('ui'); location.href = '../'; });

// ==================== 启动 ====================
newGame('pvp', 'easy');
showScreen('menu');
drawBoard();

// 调试钩子（仅在 window.__GOMOKU_DEBUG__ 时启用，用于自动化测试）
if (typeof window !== 'undefined' && window.__GOMOKU_DEBUG__) {
  window.__GOMOKU__ = {
    get board() { return board; },
    get current() { return current; },
    set current(v) { current = v; },
    get gameOver() { return gameOver; },
    get moves() { return moves; },
    place, undo, newGame, checkWin, evalPoint, findBestMove, scorePattern,
    N: N, CELL: CELL, BS: BS
  };
}
})();