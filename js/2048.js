/**
 * GameZone — Game 8: 2048 Puzzle
 * Supports 3x3 (Hard), 4x4 (Classic), 5x5 (Easy), Undo stack, Auto-Save, Continue after 2048.
 */
(function (global) {
  'use strict';

  const MODE_SIZE = { easy: 5, classic: 4, hard: 3 };

  function slideAndMergeLine(line) {
    const filtered = line.filter((v) => v !== 0);
    const out = [];
    let gainedScore = 0;

    for (let i = 0; i < filtered.length; i += 1) {
      if (i + 1 < filtered.length && filtered[i] === filtered[i + 1]) {
        const merged = filtered[i] * 2;
        out.push(merged);
        gainedScore += merged;
        i += 1; // Guarantee each tile merges at most once per move
      } else {
        out.push(filtered[i]);
      }
    }

    while (out.length < line.length) {
      out.push(0);
    }

    const moved = out.some((val, idx) => val !== line[idx]);
    return { line: out, gainedScore, moved };
  }

  function cloneGrid(grid) {
    return grid.map((row) => row.slice());
  }

  function moveGrid(grid, direction) {
    const n = grid.length;
    const next = cloneGrid(grid);
    let moved = false;
    let gainedScore = 0;

    if (direction === 'left' || direction === 'right') {
      for (let r = 0; r < n; r += 1) {
        const row = direction === 'right' ? next[r].slice().reverse() : next[r].slice();
        const res = slideAndMergeLine(row);
        if (res.moved) moved = true;
        gainedScore += res.gainedScore;
        next[r] = direction === 'right' ? res.line.reverse() : res.line;
      }
    } else if (direction === 'up' || direction === 'down') {
      for (let c = 0; c < n; c += 1) {
        const col = [];
        for (let r = 0; r < n; r += 1) col.push(next[r][c]);
        const oriented = direction === 'down' ? col.reverse() : col;
        const res = slideAndMergeLine(oriented);
        if (res.moved) moved = true;
        gainedScore += res.gainedScore;
        const finalCol = direction === 'down' ? res.line.reverse() : res.line;
        for (let r = 0; r < n; r += 1) next[r][c] = finalCol[r];
      }
    }

    return { grid: next, moved, gainedScore };
  }

  function hasAvailableMoves(grid) {
    const n = grid.length;
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        const v = grid[r][c];
        if (v === 0) return true;
        if (c + 1 < n && grid[r][c + 1] === v) return true;
        if (r + 1 < n && grid[r + 1][c] === v) return true;
      }
    }
    return false;
  }

  function spawnRandomTile(grid) {
    const empty = [];
    for (let r = 0; r < grid.length; r += 1) {
      for (let c = 0; c < grid.length; c += 1) {
        if (grid[r][c] === 0) empty.push({ r, c });
      }
    }
    if (!empty.length) return null;
    const spot = empty[Math.floor(Math.random() * empty.length)];
    grid[spot.r][spot.c] = Math.random() < 0.9 ? 2 : 4;
    return spot;
  }

  function getMaxTile(grid) {
    let max = 0;
    grid.forEach((row) => row.forEach((v) => { if (v > max) max = v; }));
    return max;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const boardEl = document.getElementById('g2048-board');
    if (!boardEl) return;

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const scoreEl = document.getElementById('g2048-score');
    const bestEl = document.getElementById('g2048-best');
    const movesEl = document.getElementById('g2048-moves');
    const maxTileEl = document.getElementById('g2048-max-tile');
    const statusEl = document.getElementById('g2048-status');

    const modeSelect = document.getElementById('g2048-mode');
    const startBtn = document.getElementById('g2048-start-btn');
    const undoBtn = document.getElementById('g2048-undo-btn');
    const pauseBtn = document.getElementById('g2048-pause-btn');
    const restartBtn = document.getElementById('g2048-restart-btn');
    const pauseOverlay = document.getElementById('g2048-pause-overlay');
    const resumeBtn = document.getElementById('g2048-resume-btn');
    const continueBtn = document.getElementById('g2048-continue-btn');
    const dpadBtns = document.querySelectorAll('.dpad-btn');

    const savedPref = Storage.getGameDifficulty('2048');
    if (['easy', 'classic', 'hard'].includes(savedPref)) {
      modeSelect.value = savedPref;
    }

    let grid = [];
    let score = 0;
    let moves = 0;
    let undoStack = [];
    let wonAcknowledged = false;
    let gameOver = false;
    let isPaused = false;
    let lastSpawn = null;

    function createEmptyGrid(size) {
      return Array.from({ length: size }, () => Array(size).fill(0));
    }

    function persistState() {
      const mode = modeSelect.value;
      Storage.save2048(mode, {
        grid: cloneGrid(grid),
        score,
        moves,
        undoStack: undoStack.slice(-15),
        wonAcknowledged,
        gameOver
      });
    }

    function renderBoard() {
      const n = grid.length;
      boardEl.className = `g2048-board g2048-board--${n}`;
      boardEl.innerHTML = '';

      for (let r = 0; r < n; r += 1) {
        for (let c = 0; c < n; c += 1) {
          const val = grid[r][c];
          const tile = document.createElement('div');
          let cls = 'g2048-tile';
          if (val > 0) {
            cls += val <= 2048 ? ` g2048-tile--${val}` : ' g2048-tile--super';
            if (lastSpawn && lastSpawn.r === r && lastSpawn.c === c) {
              cls += ' anim-pop';
            }
          }
          tile.className = cls;
          tile.textContent = val > 0 ? String(val) : '';
          boardEl.appendChild(tile);
        }
      }

      const mode = modeSelect.value;
      const storedBest = Storage.getAll().highScores['2048'][mode] || 0;
      const maxTile = getMaxTile(grid);

      scoreEl.textContent = String(score);
      bestEl.textContent = String(Math.max(storedBest, score));
      movesEl.textContent = String(moves);
      maxTileEl.textContent = String(maxTile);
      undoBtn.disabled = undoStack.length === 0 || isPaused;
    }

    function startNewGame() {
      const mode = modeSelect.value;
      const size = MODE_SIZE[mode] || 4;
      grid = createEmptyGrid(size);
      score = 0;
      moves = 0;
      undoStack = [];
      wonAcknowledged = false;
      gameOver = false;
      isPaused = false;
      pauseOverlay.classList.remove('is-visible');
      pauseBtn.textContent = '⏸ Pause';

      spawnRandomTile(grid);
      lastSpawn = spawnRandomTile(grid);
      statusEl.textContent = `Combine tiles to reach 2048 (${size}×${size})!`;
      persistState();
      renderBoard();
    }

    function loadOrStartMode() {
      const mode = modeSelect.value;
      const saved = Storage.getSaved2048(mode);
      const expectedSize = MODE_SIZE[mode] || 4;
      if (saved && Array.isArray(saved.grid) && saved.grid.length === expectedSize && !saved.gameOver) {
        grid = cloneGrid(saved.grid);
        score = Number(saved.score) || 0;
        moves = Number(saved.moves) || 0;
        undoStack = Array.isArray(saved.undoStack) ? saved.undoStack : [];
        wonAcknowledged = Boolean(saved.wonAcknowledged);
        gameOver = false;
        isPaused = false;
        lastSpawn = null;
        pauseOverlay.classList.remove('is-visible');
        statusEl.textContent = `Resumed saved ${mode} (${expectedSize}×${expectedSize}) game!`;
        renderBoard();
      } else {
        startNewGame();
      }
    }

    function performMove(direction) {
      if (gameOver || isPaused) return;
      const result = moveGrid(grid, direction);
      if (!result.moved) return;

      undoStack.push({
        grid: cloneGrid(grid),
        score,
        moves
      });
      if (undoStack.length > 20) undoStack.shift();

      grid = result.grid;
      score += result.gainedScore;
      moves += 1;
      lastSpawn = spawnRandomTile(grid);

      if (result.gainedScore > 0) Audio.merge();
      else Audio.move();

      const maxTile = getMaxTile(grid);
      const mode = modeSelect.value;

      // Update live high score immediately
      const currentBest = Storage.getAll().highScores['2048'][mode] || 0;
      if (score > currentBest) {
        // Record when reaching 2048 or game over; keep storage best fresh via save
      }

      if (!wonAcknowledged && maxTile >= 2048) {
        wonAcknowledged = true;
        Audio.win();
        statusEl.textContent = 'You reached 2048! Keep playing or start a new run!';
        Storage.recordGameResult({
          gameId: '2048',
          outcome: 'win',
          difficulty: mode,
          score,
          maxTile,
          reached2048: true,
          scoreLabel: `${score} pts (2048!)`
        });
        persistState();
        renderBoard();

        if (continueBtn) {
          continueBtn.hidden = false;
          continueBtn.onclick = () => {
            Audio.click();
            continueBtn.hidden = true;
            UI.closeModal('result-modal');
          };
        }

        UI.showGameResultModal({
          icon: '🏆',
          title: '2048 Reached!',
          message: `Awesome! You forged the 2048 tile in ${moves} moves (${score} pts). Keep playing to beat your record!`,
          isVictory: true,
          onPlayAgain: () => {
            if (continueBtn) continueBtn.hidden = true;
            startNewGame();
          }
        });
        return;
      }

      if (!hasAvailableMoves(grid)) {
        gameOver = true;
        Audio.lose();
        statusEl.textContent = `No legal moves left! Final Score: ${score} pts.`;
        Storage.recordGameResult({
          gameId: '2048',
          outcome: maxTile >= 2048 ? 'win' : 'played',
          difficulty: mode,
          score,
          maxTile,
          reached2048: maxTile >= 2048,
          scoreLabel: `${score} pts (Max ${maxTile})`
        });
        Storage.clearSaved2048(mode);
        renderBoard();

        if (continueBtn) continueBtn.hidden = true;
        UI.showGameResultModal({
          icon: '🔢',
          title: 'No Moves Remaining',
          message: `Game Over on ${mode}! Final Score: ${score} pts • Highest Tile: ${maxTile}`,
          isVictory: false,
          onPlayAgain: startNewGame
        });
        return;
      }

      persistState();
      renderBoard();
    }

    function undoMove() {
      if (!undoStack.length || isPaused) return;
      const prev = undoStack.pop();
      grid = cloneGrid(prev.grid);
      score = prev.score;
      moves = prev.moves;
      gameOver = false;
      lastSpawn = null;
      Audio.click();
      statusEl.textContent = 'Undid last move.';
      persistState();
      renderBoard();
    }

    function togglePause() {
      if (gameOver) return;
      isPaused = !isPaused;
      if (isPaused) {
        pauseOverlay.classList.add('is-visible');
        pauseBtn.textContent = '▶ Resume';
        statusEl.textContent = 'Game Paused';
      } else {
        pauseOverlay.classList.remove('is-visible');
        pauseBtn.textContent = '⏸ Pause';
        statusEl.textContent = 'Game Resumed';
      }
      renderBoard();
    }

    document.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k) && !isPaused && !gameOver) {
        e.preventDefault();
      }
      if (k === 'arrowleft' || k === 'a') performMove('left');
      else if (k === 'arrowright' || k === 'd') performMove('right');
      else if (k === 'arrowup' || k === 'w') performMove('up');
      else if (k === 'arrowdown' || k === 's') performMove('down');
      else if (k === 'z') undoMove();
    });

    dpadBtns.forEach((btn) => {
      btn.addEventListener('click', () => performMove(btn.getAttribute('data-dir')));
    });

    let sx = 0;
    let sy = 0;
    boardEl.addEventListener('touchstart', (e) => {
      if (e.touches.length) {
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
      }
    }, { passive: true });
    boardEl.addEventListener('touchend', (e) => {
      if (!e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) performMove(dx > 0 ? 'right' : 'left');
      else performMove(dy > 0 ? 'down' : 'up');
    }, { passive: true });

    startBtn.addEventListener('click', () => {
      Audio.click();
      startNewGame();
    });

    restartBtn.addEventListener('click', () => {
      Audio.click();
      startNewGame();
    });

    undoBtn.addEventListener('click', undoMove);
    pauseBtn.addEventListener('click', () => {
      Audio.click();
      togglePause();
    });
    resumeBtn.addEventListener('click', () => {
      Audio.click();
      togglePause();
    });

    modeSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('2048', modeSelect.value);
      loadOrStartMode();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !isPaused && !gameOver) togglePause();
    });

    loadOrStartMode();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.Puzzle2048Logic = {
    slideAndMergeLine,
    moveGrid,
    hasAvailableMoves,
    getMaxTile
  };
})(window);
