/**
 * GameZone — Game 11: Tetris (10x20 Canvas)
 * 7-bag randomizer, ghost piece, Hold slot (1x per block), wall-kick rotation, level speedups.
 */
(function (global) {
  'use strict';

  const COLS = 10;
  const ROWS = 20;
  const CELL = 30;

  const SHAPES = {
    I: { color: '#00d4ff', matrix: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]] },
    O: { color: '#fbbf24', matrix: [[1, 1], [1, 1]] },
    T: { color: '#a855f7', matrix: [[0, 1, 0], [1, 1, 1], [0, 0, 0]] },
    S: { color: '#10b981', matrix: [[0, 1, 1], [1, 1, 0], [0, 0, 0]] },
    Z: { color: '#f43f5e', matrix: [[1, 1, 0], [0, 1, 1], [0, 0, 0]] },
    J: { color: '#3b82f6', matrix: [[1, 0, 0], [1, 1, 1], [0, 0, 0]] },
    L: { color: '#f97316', matrix: [[0, 0, 1], [1, 1, 1], [0, 0, 0]] }
  };

  const PIECE_KEYS = Object.keys(SHAPES);
  const DIFF_BASE_MS = { easy: 820, medium: 600, hard: 400 };
  const LINE_SCORES = [0, 100, 300, 500, 800];

  function createEmptyBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function createSevenBag() {
    const bag = PIECE_KEYS.slice();
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = bag[i];
      bag[i] = bag[j];
      bag[j] = tmp;
    }
    return bag;
  }

  function rotateMatrixCW(matrix) {
    const n = matrix.length;
    const res = Array.from({ length: n }, () => Array(n).fill(0));
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        res[c][n - 1 - r] = matrix[r][c];
      }
    }
    return res;
  }

  function isValidPosition(board, matrix, offsetX, offsetY) {
    for (let r = 0; r < matrix.length; r += 1) {
      for (let c = 0; c < matrix[r].length; c += 1) {
        if (!matrix[r][c]) continue;
        const nx = offsetX + c;
        const ny = offsetY + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return false;
        if (ny >= 0 && board[ny][nx] !== null) return false;
      }
    }
    return true;
  }

  function clearCompletedLines(board) {
    const kept = board.filter((row) => row.some((cell) => cell === null));
    const cleared = ROWS - kept.length;
    while (kept.length < ROWS) {
      kept.unshift(Array(COLS).fill(null));
    }
    return { board: kept, cleared };
  }

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('tet-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const nextCtx = document.getElementById('tet-next-canvas').getContext('2d');
    const holdCtx = document.getElementById('tet-hold-canvas').getContext('2d');

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const scoreEl = document.getElementById('tet-score');
    const highScoreEl = document.getElementById('tet-high-score');
    const levelEl = document.getElementById('tet-level');
    const linesEl = document.getElementById('tet-lines');
    const statusEl = document.getElementById('tet-status');

    const diffSelect = document.getElementById('tet-difficulty');
    const startBtn = document.getElementById('tet-start-btn');
    const pauseBtn = document.getElementById('tet-pause-btn');
    const restartBtn = document.getElementById('tet-restart-btn');

    const leftBtn = document.getElementById('tet-left-btn');
    const rightBtn = document.getElementById('tet-right-btn');
    const rotateBtn = document.getElementById('tet-rotate-btn');
    const downBtn = document.getElementById('tet-down-btn');
    const dropBtn = document.getElementById('tet-drop-btn');
    const holdBtn = document.getElementById('tet-hold-btn');

    const overlay = document.getElementById('tet-overlay');
    const overlayTitle = document.getElementById('tet-overlay-title');
    const overlaySub = document.getElementById('tet-overlay-sub');
    const overlayAction = document.getElementById('tet-overlay-action');

    diffSelect.value = Storage.getGameDifficulty('tetris');

    let board = createEmptyBoard();
    let bag = [];
    let active = null;
    let nextType = null;
    let holdType = null;
    let canHold = true;

    let score = 0;
    let lines = 0;
    let level = 1;
    let maxLinesAtOnce = 0;

    let state = 'idle'; // 'idle' | 'running' | 'paused' | 'ended'
    let rafId = null;
    let lastTime = 0;
    let dropAcc = 0;
    let sessionToken = 0;

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function pullFromBag() {
      if (bag.length === 0) bag = createSevenBag();
      return bag.pop();
    }

    function makePiece(type) {
      const def = SHAPES[type];
      const matrix = def.matrix.map((row) => row.slice());
      return {
        type,
        color: def.color,
        matrix,
        x: Math.floor((COLS - matrix[0].length) / 2),
        y: type === 'I' ? -1 : 0
      };
    }

    function dropIntervalMs() {
      const base = DIFF_BASE_MS[diffSelect.value] || DIFF_BASE_MS.medium;
      return Math.max(85, base - (level - 1) * 55);
    }

    function updateHud() {
      const diff = diffSelect.value;
      const best = Storage.getAll().highScores.tetris[diff] || 0;
      scoreEl.textContent = String(score);
      highScoreEl.textContent = String(Math.max(best, score));
      levelEl.textContent = String(level);
      linesEl.textContent = String(lines);
    }

    function drawMiniPiece(miniCtx, type) {
      miniCtx.fillStyle = '#080e20';
      miniCtx.fillRect(0, 0, 96, 96);
      if (!type) return;
      const def = SHAPES[type];
      const m = def.matrix;
      const size = 18;
      const ox = (96 - m[0].length * size) / 2;
      const oy = (96 - m.length * size) / 2;

      miniCtx.fillStyle = def.color;
      for (let r = 0; r < m.length; r += 1) {
        for (let c = 0; c < m[r].length; c += 1) {
          if (m[r][c]) {
            miniCtx.fillRect(ox + c * size + 1, oy + r * size + 1, size - 2, size - 2);
          }
        }
      }
    }

    function computeGhostY() {
      if (!active) return 0;
      let gy = active.y;
      while (isValidPosition(board, active.matrix, active.x, gy + 1)) {
        gy += 1;
      }
      return gy;
    }

    function draw() {
      ctx.fillStyle = '#060b18';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle board grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1;
      for (let c = 1; c < COLS; c += 1) {
        ctx.beginPath();
        ctx.moveTo(c * CELL, 0);
        ctx.lineTo(c * CELL, ROWS * CELL);
        ctx.stroke();
      }
      for (let r = 1; r < ROWS; r += 1) {
        ctx.beginPath();
        ctx.moveTo(0, r * CELL);
        ctx.lineTo(COLS * CELL, r * CELL);
        ctx.stroke();
      }

      // Locked blocks
      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          const clr = board[r][c];
          if (!clr) continue;
          ctx.fillStyle = clr;
          ctx.fillRect(c * CELL + 1.5, r * CELL + 1.5, CELL - 3, CELL - 3);
        }
      }

      if (active) {
        // Ghost preview
        const ghostY = computeGhostY();
        ctx.save();
        ctx.strokeStyle = active.color;
        ctx.globalAlpha = 0.4;
        ctx.lineWidth = 2;
        for (let r = 0; r < active.matrix.length; r += 1) {
          for (let c = 0; c < active.matrix[r].length; c += 1) {
            if (active.matrix[r][c] && ghostY + r >= 0) {
              ctx.strokeRect((active.x + c) * CELL + 2, (ghostY + r) * CELL + 2, CELL - 4, CELL - 4);
            }
          }
        }
        ctx.restore();

        // Active piece
        ctx.fillStyle = active.color;
        for (let r = 0; r < active.matrix.length; r += 1) {
          for (let c = 0; c < active.matrix[r].length; c += 1) {
            if (active.matrix[r][c] && active.y + r >= 0) {
              ctx.fillRect((active.x + c) * CELL + 1.5, (active.y + r) * CELL + 1.5, CELL - 3, CELL - 3);
            }
          }
        }
      }

      drawMiniPiece(nextCtx, nextType);
      drawMiniPiece(holdCtx, holdType);
    }

    function endGame() {
      stopLoop();
      state = 'ended';
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pause';
      Audio.lose();

      const diff = diffSelect.value;
      Storage.recordGameResult({
        gameId: 'tetris',
        outcome: lines >= 10 ? 'win' : 'played',
        difficulty: diff,
        score,
        lines,
        maxLinesAtOnce,
        tetrisFourLines: maxLinesAtOnce >= 4,
        scoreLabel: `${score} pts (${lines} lines)`
      });
      updateHud();

      overlayTitle.textContent = 'Game Over';
      overlaySub.textContent = `Score: ${score} • Level ${level} • Lines: ${lines}`;
      overlayAction.textContent = '↻ Play Again';
      overlay.classList.add('is-visible');
      statusEl.textContent = `Game Over! Score: ${score} pts (${lines} lines)`;

      UI.showGameResultModal({
        icon: '🟦',
        title: 'Game Over',
        message: `Score: ${score} pts • Lines Cleared: ${lines} • Level: ${level}`,
        isVictory: lines >= 20,
        onPlayAgain: startNewGame
      });
    }

    function spawnNextPiece() {
      const type = nextType || pullFromBag();
      nextType = pullFromBag();
      active = makePiece(type);
      canHold = true;
      if (!isValidPosition(board, active.matrix, active.x, active.y)) {
        active = null;
        draw();
        endGame();
        return false;
      }
      return true;
    }

    function lockActivePiece() {
      if (!active) return;
      for (let r = 0; r < active.matrix.length; r += 1) {
        for (let c = 0; c < active.matrix[r].length; c += 1) {
          if (!active.matrix[r][c]) continue;
          const by = active.y + r;
          const bx = active.x + c;
          if (by < 0) {
            endGame();
            return;
          }
          board[by][bx] = active.color;
        }
      }

      const res = clearCompletedLines(board);
      board = res.board;
      if (res.cleared > 0) {
        lines += res.cleared;
        if (res.cleared > maxLinesAtOnce) maxLinesAtOnce = res.cleared;
        score += (LINE_SCORES[res.cleared] || 800) * level;
        level = 1 + Math.floor(lines / 10);
        Audio.lineClear(res.cleared);
        statusEl.textContent = res.cleared === 4 ? 'TETRIS! +4 Lines!' : `Cleared ${res.cleared} line${res.cleared > 1 ? 's' : ''}!`;
      } else {
        Audio.move();
      }

      updateHud();
      spawnNextPiece();
    }

    function moveHorizontal(dx) {
      if (state !== 'running' || !active) return;
      if (isValidPosition(board, active.matrix, active.x + dx, active.y)) {
        active.x += dx;
        Audio.click();
        draw();
      }
    }

    function softDrop() {
      if (state !== 'running' || !active) return;
      if (isValidPosition(board, active.matrix, active.x, active.y + 1)) {
        active.y += 1;
        score += 1;
        dropAcc = 0;
        updateHud();
        draw();
      } else {
        lockActivePiece();
        draw();
      }
    }

    function hardDrop() {
      if (state !== 'running' || !active) return;
      const gy = computeGhostY();
      score += Math.max(0, gy - active.y) * 2;
      active.y = gy;
      dropAcc = 0;
      lockActivePiece();
      updateHud();
      draw();
    }

    function rotateActive() {
      if (state !== 'running' || !active) return;
      const rotated = rotateMatrixCW(active.matrix);
      const kicks = [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1]];
      for (let i = 0; i < kicks.length; i += 1) {
        const [kx, ky] = kicks[i];
        if (isValidPosition(board, rotated, active.x + kx, active.y + ky)) {
          active.matrix = rotated;
          active.x += kx;
          active.y += ky;
          Audio.click();
          draw();
          return;
        }
      }
    }

    function holdActive() {
      if (state !== 'running' || !active || !canHold) return;
      canHold = false;
      const currentType = active.type;
      if (holdType === null) {
        holdType = currentType;
        spawnNextPiece();
      } else {
        const swapType = holdType;
        holdType = currentType;
        active = makePiece(swapType);
      }
      Audio.move();
      draw();
    }

    function startNewGame() {
      stopLoop();
      sessionToken += 1;
      board = createEmptyBoard();
      bag = createSevenBag();
      nextType = pullFromBag();
      holdType = null;
      canHold = true;
      score = 0;
      lines = 0;
      level = 1;
      maxLinesAtOnce = 0;
      dropAcc = 0;
      spawnNextPiece();
      updateHud();
      beginLoop();
    }

    function beginLoop() {
      state = 'running';
      overlay.classList.remove('is-visible');
      pauseBtn.disabled = false;
      pauseBtn.textContent = '⏸ Pause';
      statusEl.textContent = 'Stack blocks and clear horizontal lines!';
      lastTime = performance.now();
      const myToken = sessionToken;
      rafId = requestAnimationFrame((now) => tick(now, myToken));
    }

    function tick(now, token) {
      if (token !== sessionToken || state !== 'running') return;
      const dtMs = Math.min(50, Math.max(1, now - lastTime));
      lastTime = now;
      dropAcc += dtMs;
      const interval = dropIntervalMs();
      if (dropAcc >= interval) {
        dropAcc %= interval;
        if (active && isValidPosition(board, active.matrix, active.x, active.y + 1)) {
          active.y += 1;
        } else {
          lockActivePiece();
        }
      }
      draw();
      if (state === 'running') {
        rafId = requestAnimationFrame((nextNow) => tick(nextNow, token));
      }
    }

    function togglePause() {
      if (state === 'running') {
        stopLoop();
        state = 'paused';
        pauseBtn.textContent = '▶ Resume';
        overlayTitle.textContent = 'Paused';
        overlaySub.textContent = 'Press P or Resume to continue';
        overlayAction.textContent = '▶ Resume';
        overlay.classList.add('is-visible');
        statusEl.textContent = 'Game Paused';
      } else if (state === 'paused') {
        beginLoop();
      }
    }

    document.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowdown', 'arrowup', ' '].includes(k) && state === 'running') {
        e.preventDefault();
      }
      if (k === 'arrowleft') moveHorizontal(-1);
      else if (k === 'arrowright') moveHorizontal(1);
      else if (k === 'arrowdown') softDrop();
      else if (k === 'arrowup') rotateActive();
      else if (e.code === 'Space') hardDrop();
      else if (k === 'c') holdActive();
      else if (k === 'p') {
        if (state === 'running' || state === 'paused') togglePause();
      }
    });

    leftBtn.addEventListener('click', () => moveHorizontal(-1));
    rightBtn.addEventListener('click', () => moveHorizontal(1));
    rotateBtn.addEventListener('click', rotateActive);
    downBtn.addEventListener('click', softDrop);
    dropBtn.addEventListener('click', hardDrop);
    holdBtn.addEventListener('click', holdActive);

    startBtn.addEventListener('click', () => {
      Audio.click();
      startNewGame();
    });
    restartBtn.addEventListener('click', () => {
      Audio.click();
      startNewGame();
    });
    pauseBtn.addEventListener('click', () => {
      Audio.click();
      togglePause();
    });
    overlayAction.addEventListener('click', () => {
      Audio.click();
      if (state === 'paused') togglePause();
      else startNewGame();
    });

    diffSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('tetris', diffSelect.value);
      stopLoop();
      state = 'idle';
      board = createEmptyBoard();
      active = null;
      score = 0;
      lines = 0;
      level = 1;
      updateHud();
      draw();
      overlayTitle.textContent = 'Tetris';
      overlayAction.textContent = '▶ Start Game';
      overlay.classList.add('is-visible');
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state === 'running') togglePause();
    });

    global.addEventListener('pagehide', stopLoop);

    updateHud();
    draw();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.TetrisLogic = {
    createEmptyBoard,
    createSevenBag,
    rotateMatrixCW,
    isValidPosition,
    clearCompletedLines
  };
})(window);
