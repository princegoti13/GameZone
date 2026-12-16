/**
 * GameZone — Game 15: Candy Match (8x8 Match-Three Puzzle)
 * Generates match-free valid boards, Striped/Wrapped/Color Bomb candies, gravity cascades & deadlock reshuffle.
 */
(function (global) {
  'use strict';

  const SIZE = 8;
  const CANDIES = [
    { id: 0, icon: '🍓', bg: 'rgba(244, 63, 94, 0.25)' },
    { id: 1, icon: '💎', bg: 'rgba(0, 212, 255, 0.25)' },
    { id: 2, icon: '🍏', bg: 'rgba(16, 185, 129, 0.25)' },
    { id: 3, icon: '🍇', bg: 'rgba(168, 85, 247, 0.25)' },
    { id: 4, icon: '⭐', bg: 'rgba(245, 158, 11, 0.25)' },
    { id: 5, icon: '💖', bg: 'rgba(236, 72, 153, 0.25)' }
  ];

  function randomCandy(special = null) {
    return {
      color: Math.floor(Math.random() * CANDIES.length),
      special // null | 'striped-h' | 'striped-v' | 'wrapped' | 'bomb'
    };
  }

  function findMatches(board) {
    const matchedKeys = new Set();
    const groups = [];

    // Horizontal runs
    for (let r = 0; r < SIZE; r += 1) {
      let c = 0;
      while (c < SIZE) {
        const cell = board[r][c];
        if (!cell || cell.special === 'bomb') { c += 1; continue; }
        let end = c + 1;
        while (end < SIZE && board[r][end] && board[r][end].special !== 'bomb' && board[r][end].color === cell.color) {
          end += 1;
        }
        const len = end - c;
        if (len >= 3) {
          const cells = [];
          for (let k = c; k < end; k += 1) {
            cells.push([r, k]);
            matchedKeys.add(`${r},${k}`);
          }
          groups.push({ dir: 'h', len, color: cell.color, cells });
        }
        c = end;
      }
    }

    // Vertical runs
    for (let c = 0; c < SIZE; c += 1) {
      let r = 0;
      while (r < SIZE) {
        const cell = board[r][c];
        if (!cell || cell.special === 'bomb') { r += 1; continue; }
        let end = r + 1;
        while (end < SIZE && board[end][c] && board[end][c].special !== 'bomb' && board[end][c].color === cell.color) {
          end += 1;
        }
        const len = end - r;
        if (len >= 3) {
          const cells = [];
          for (let k = r; k < end; k += 1) {
            cells.push([k, c]);
            matchedKeys.add(`${k},${c}`);
          }
          groups.push({ dir: 'v', len, color: cell.color, cells });
        }
        r = end;
      }
    }

    return { matchedKeys, groups };
  }

  function findValidMove(board) {
    function swapsToMatch(r1, c1, r2, c2) {
      const a = board[r1][c1];
      const b = board[r2][c2];
      if (!a || !b) return false;
      if (a.special === 'bomb' || b.special === 'bomb') return true;
      board[r1][c1] = b;
      board[r2][c2] = a;
      const res = findMatches(board);
      board[r1][c1] = a;
      board[r2][c2] = b;
      return res.matchedKeys.size > 0;
    }

    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        if (c + 1 < SIZE && swapsToMatch(r, c, r, c + 1)) return [[r, c], [r, c + 1]];
        if (r + 1 < SIZE && swapsToMatch(r, c, r + 1, c)) return [[r, c], [r + 1, c]];
      }
    }
    return null;
  }

  function createInitialBoard() {
    let attempts = 0;
    while (attempts < 40) {
      attempts += 1;
      const board = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
      for (let r = 0; r < SIZE; r += 1) {
        for (let c = 0; c < SIZE; c += 1) {
          let cand = randomCandy();
          while (
            (c >= 2 && board[r][c - 1].color === cand.color && board[r][c - 2].color === cand.color) ||
            (r >= 2 && board[r - 1][c].color === cand.color && board[r - 2][c].color === cand.color)
          ) {
            cand = randomCandy();
          }
          board[r][c] = cand;
        }
      }
      if (findValidMove(board)) return board;
    }
    // Deterministic fallback with guaranteed valid move
    const board = Array.from({ length: SIZE }, (_, r) =>
      Array.from({ length: SIZE }, (_, c) => ({ color: (r + c * 2) % CANDIES.length, special: null }))
    );
    board[0][0] = { color: 0, special: null };
    board[0][1] = { color: 0, special: null };
    board[1][2] = { color: 0, special: null };
    return board;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const boardEl = document.getElementById('cm-board');
    if (!boardEl) return;

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const scoreEl = document.getElementById('cm-score');
    const highScoreEl = document.getElementById('cm-high-score');
    const limitLabelEl = document.getElementById('cm-limit-label');
    const limitValEl = document.getElementById('cm-limit-val');
    const levelEl = document.getElementById('cm-level');
    const goalEl = document.getElementById('cm-goal');
    const statusEl = document.getElementById('cm-status');
    const progressFill = document.getElementById('cm-progress-fill');

    const modeSelect = document.getElementById('cm-mode');
    const diffSelect = document.getElementById('cm-difficulty');
    const startBtn = document.getElementById('cm-start-btn');
    const hintBtn = document.getElementById('cm-hint-btn');
    const shuffleBtn = document.getElementById('cm-shuffle-btn');
    const pauseBtn = document.getElementById('cm-pause-btn');
    const restartBtn = document.getElementById('cm-restart-btn');
    const pauseOverlay = document.getElementById('cm-pause-overlay');
    const resumeBtn = document.getElementById('cm-resume-btn');
    const nextLevelBtn = document.getElementById('cm-next-level-btn');

    const savedMode = Storage.getGameDifficulty('candy-match');
    if (['relax', 'challenge', 'time', 'level'].includes(savedMode)) modeSelect.value = savedMode;

    let board = createInitialBoard();
    let selected = null;
    let hintPair = [];
    let score = 0;
    let level = 1;
    let levelsClearedRun = 0;
    let movesLeft = 25;
    let movesUsed = 0;
    let timeLeft = 60;
    let maxCascade = 0;
    let isBusy = false;
    let isPaused = false;
    let ended = false;

    let timerInterval = null;
    let cascadeTimer = null;

    function clearTimers() {
      if (timerInterval !== null) {
        clearInterval(timerInterval);
        timerInterval = null;
      }
      if (cascadeTimer !== null) {
        clearTimeout(cascadeTimer);
        cascadeTimer = null;
      }
    }

    function goalScore() {
      const diffMult = diffSelect.value === 'easy' ? 0.85 : diffSelect.value === 'hard' ? 1.25 : 1;
      if (modeSelect.value === 'level') return Math.round((500 + (level - 1) * 350) * diffMult);
      return Math.round(1200 * diffMult);
    }

    function updateHud() {
      const mode = modeSelect.value;
      const best = Storage.getAll().highScores['candy-match'][mode] || 0;
      const goal = goalScore();

      scoreEl.textContent = String(score);
      highScoreEl.textContent = String(Math.max(best, score));
      levelEl.textContent = String(level);
      goalEl.textContent = String(goal);

      if (mode === 'time') {
        limitLabelEl.textContent = 'Time Left';
        limitValEl.textContent = `${Math.max(0, timeLeft)}s`;
      } else if (mode === 'relax') {
        limitLabelEl.textContent = 'Moves';
        limitValEl.textContent = String(movesUsed);
      } else {
        limitLabelEl.textContent = 'Moves Left';
        limitValEl.textContent = String(Math.max(0, movesLeft));
      }

      const pct = Math.min(100, Math.round((score / goal) * 100));
      progressFill.style.width = `${pct}%`;
    }

    function renderBoard() {
      boardEl.innerHTML = '';
      for (let r = 0; r < SIZE; r += 1) {
        for (let c = 0; c < SIZE; c += 1) {
          const item = board[r][c];
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'candy-cell';
          btn.setAttribute('data-r', String(r));
          btn.setAttribute('data-c', String(c));
          btn.setAttribute('aria-label', `Candy row ${r + 1} col ${c + 1}`);

          if (item) {
            if (item.special === 'bomb') {
              btn.classList.add('candy-cell--bomb');
              btn.textContent = '🌈';
            } else {
              const meta = CANDIES[item.color] || CANDIES[0];
              btn.style.backgroundColor = meta.bg;
              btn.textContent = meta.icon;
              if (item.special === 'striped-h' || item.special === 'striped-v') btn.classList.add('candy-cell--striped');
              if (item.special === 'wrapped') btn.classList.add('candy-cell--wrapped');
            }
          }

          if (selected && selected[0] === r && selected[1] === c) btn.classList.add('is-selected');
          if (hintPair.some(([hr, hc]) => hr === r && hc === c)) btn.classList.add('is-hint');

          btn.addEventListener('click', () => handleCellClick(r, c));
          boardEl.appendChild(btn);
        }
      }
      updateHud();
    }

    function startTimerIfNeeded() {
      if (timerInterval !== null || modeSelect.value !== 'time') return;
      timerInterval = setInterval(() => {
        if (!isPaused && !ended) {
          timeLeft -= 1;
          updateHud();
          if (timeLeft <= 0) {
            endSession(false);
          }
        }
      }, 1000);
    }

    function setupLevel(lvl = 1, keepScore = false) {
      clearTimers();
      level = lvl;
      if (!keepScore) {
        score = 0;
        levelsClearedRun = 0;
        maxCascade = 0;
      }
      const diffMoves = diffSelect.value === 'easy' ? 28 : diffSelect.value === 'hard' ? 20 : 25;
      movesLeft = modeSelect.value === 'level' ? diffMoves + Math.min(10, lvl * 2) : diffMoves;
      movesUsed = 0;
      timeLeft = 60;
      selected = null;
      hintPair = [];
      isBusy = false;
      isPaused = false;
      ended = false;
      pauseOverlay.classList.remove('is-visible');
      pauseBtn.textContent = '⏸ Pause';

      board = createInitialBoard();
      statusEl.textContent =
        modeSelect.value === 'level'
          ? `Level ${level} — Reach ${goalScore()} pts!`
          : 'Swap adjacent candies to match 3 or more!';
      renderBoard();
      startTimerIfNeeded();
    }

    function expandSpecialClears(toClearSet) {
      const queue = [...toClearSet].map((k) => k.split(',').map(Number));
      const processed = new Set();

      while (queue.length > 0) {
        const [r, c] = queue.shift();
        const key = `${r},${c}`;
        if (processed.has(key)) continue;
        processed.add(key);

        const cell = board[r] && board[r][c];
        if (!cell) continue;

        if (cell.special === 'striped-h') {
          for (let cc = 0; cc < SIZE; cc += 1) {
            const nk = `${r},${cc}`;
            if (!toClearSet.has(nk)) { toClearSet.add(nk); queue.push([r, cc]); }
          }
        } else if (cell.special === 'striped-v') {
          for (let rr = 0; rr < SIZE; rr += 1) {
            const nk = `${rr},${c}`;
            if (!toClearSet.has(nk)) { toClearSet.add(nk); queue.push([rr, c]); }
          }
        } else if (cell.special === 'wrapped') {
          for (let dr = -1; dr <= 1; dr += 1) {
            for (let dc = -1; dc <= 1; dc += 1) {
              const nr = r + dr;
              const nc = c + dc;
              if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) {
                const nk = `${nr},${nc}`;
                if (!toClearSet.has(nk)) { toClearSet.add(nk); queue.push([nr, nc]); }
              }
            }
          }
        }
      }
    }

    function applyGravityAndRefill() {
      for (let c = 0; c < SIZE; c += 1) {
        let writeRow = SIZE - 1;
        for (let r = SIZE - 1; r >= 0; r -= 1) {
          if (board[r][c] !== null) {
            board[writeRow][c] = board[r][c];
            if (writeRow !== r) board[r][c] = null;
            writeRow -= 1;
          }
        }
        while (writeRow >= 0) {
          board[writeRow][c] = randomCandy();
          writeRow -= 1;
        }
      }
    }

    function ensurePlayableBoard() {
      if (!findValidMove(board)) {
        board = createInitialBoard();
        statusEl.textContent = 'No moves available — Board reshuffled automatically!';
      }
    }

    function endSession(isWin) {
      clearTimers();
      ended = true;
      isBusy = false;

      if (isWin) Audio.win();
      else Audio.lose();

      const mode = modeSelect.value;
      Storage.recordGameResult({
        gameId: 'candy-match',
        outcome: isWin ? 'win' : 'played',
        difficulty: mode,
        mode,
        score,
        levelReached: level,
        levelsCleared: levelsClearedRun,
        maxCascade,
        scoreLabel: `${score} pts (Lv ${level})`
      });
      updateHud();

      if (nextLevelBtn) {
        nextLevelBtn.hidden = !(isWin && mode === 'level');
        nextLevelBtn.onclick = () => {
          Audio.click();
          nextLevelBtn.hidden = true;
          UI.closeModal('result-modal');
          setupLevel(level + 1, false);
        };
      }

      UI.showGameResultModal({
        icon: isWin ? '🏆' : '🍬',
        title: isWin ? `Level ${level} Complete!` : 'Out of Moves / Time!',
        message: `Score: ${score} pts • Level: ${level} • Max Cascade: x${maxCascade}`,
        isVictory: isWin,
        onPlayAgain: () => {
          if (nextLevelBtn) nextLevelBtn.hidden = true;
          setupLevel(1, false);
        }
      });
    }

    function processCascades(stage = 1, lastSwapCells = []) {
      const { matchedKeys, groups } = findMatches(board);
      if (matchedKeys.size === 0) {
        ensurePlayableBoard();
        isBusy = false;
        renderBoard();

        const mode = modeSelect.value;
        if (mode === 'level' && score >= goalScore()) {
          levelsClearedRun += 1;
          endSession(true);
          return;
        }
        if ((mode === 'level' || mode === 'challenge') && movesLeft <= 0) {
          endSession(score >= goalScore());
        }
        return;
      }

      if (stage > maxCascade) maxCascade = stage;
      expandSpecialClears(matchedKeys);

      // Determine special candy spawns before clearing
      const spawns = [];
      const cellCounts = new Map();
      groups.forEach((g) => {
        g.cells.forEach(([r, c]) => {
          const k = `${r},${c}`;
          cellCounts.set(k, (cellCounts.get(k) || 0) + 1);
        });
      });

      groups.forEach((g) => {
        const anchor = g.cells.find(([r, c]) =>
          lastSwapCells.some(([sr, sc]) => sr === r && sc === c)
        ) || g.cells[0];
        const key = `${anchor[0]},${anchor[1]}`;
        if (g.len >= 5) {
          spawns.push({ r: anchor[0], c: anchor[1], candy: { color: g.color, special: 'bomb' } });
        } else if ((cellCounts.get(key) || 0) >= 2) {
          spawns.push({ r: anchor[0], c: anchor[1], candy: { color: g.color, special: 'wrapped' } });
        } else if (g.len === 4) {
          spawns.push({
            r: anchor[0],
            c: anchor[1],
            candy: { color: g.color, special: g.dir === 'h' ? 'striped-v' : 'striped-h' }
          });
        }
      });

      score += matchedKeys.size * 15 * stage;
      Audio.pop();
      statusEl.textContent = stage > 1 ? `Sweet Cascade x${stage}!` : `Matched ${matchedKeys.size} candies!`;

      matchedKeys.forEach((k) => {
        const [r, c] = k.split(',').map(Number);
        board[r][c] = null;
      });
      spawns.forEach((sp) => {
        board[sp.r][sp.c] = sp.candy;
      });

      applyGravityAndRefill();
      renderBoard();

      cascadeTimer = setTimeout(() => {
        cascadeTimer = null;
        if (!ended) processCascades(stage + 1, []);
      }, 220);
    }

    function attemptSwap(r1, c1, r2, c2) {
      if (isBusy || isPaused || ended) return;
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;

      const a = board[r1][c1];
      const b = board[r2][c2];
      if (!a || !b) return;

      hintPair = [];
      selected = null;

      // Color Bomb special swap!
      if (a.special === 'bomb' || b.special === 'bomb') {
        isBusy = true;
        const targetColor = a.special === 'bomb' ? b.color : a.color;
        let cleared = 0;
        for (let r = 0; r < SIZE; r += 1) {
          for (let c = 0; c < SIZE; c += 1) {
            if (board[r][c] && (board[r][c].color === targetColor || board[r][c].special === 'bomb')) {
              board[r][c] = null;
              cleared += 1;
            }
          }
        }
        score += cleared * 25;
        movesUsed += 1;
        if (modeSelect.value === 'level' || modeSelect.value === 'challenge') movesLeft -= 1;
        Audio.powerup();
        applyGravityAndRefill();
        renderBoard();
        cascadeTimer = setTimeout(() => {
          cascadeTimer = null;
          processCascades(2, []);
        }, 220);
        return;
      }

      board[r1][c1] = b;
      board[r2][c2] = a;
      const { matchedKeys } = findMatches(board);

      if (matchedKeys.size === 0) {
        // Reverse invalid swap
        board[r1][c1] = a;
        board[r2][c2] = b;
        Audio.mismatch();
        statusEl.textContent = 'No match — swap reversed!';
        renderBoard();
        return;
      }

      isBusy = true;
      movesUsed += 1;
      if (modeSelect.value === 'level' || modeSelect.value === 'challenge') {
        movesLeft -= 1;
      }
      renderBoard();
      processCascades(1, [[r1, c1], [r2, c2]]);
    }

    function handleCellClick(r, c) {
      if (isBusy || isPaused || ended) return;
      if (!selected) {
        selected = [r, c];
        Audio.click();
        renderBoard();
        return;
      }
      const [sr, sc] = selected;
      if (sr === r && sc === c) {
        selected = null;
        renderBoard();
        return;
      }
      if (Math.abs(sr - r) + Math.abs(sc - c) === 1) {
        attemptSwap(sr, sc, r, c);
      } else {
        selected = [r, c];
        Audio.click();
        renderBoard();
      }
    }

    // Touch / Mouse swipe on board
    let swipeStart = null;
    boardEl.addEventListener('touchstart', (e) => {
      if (!e.touches.length || isBusy || isPaused || ended) return;
      const t = e.touches[0];
      const cell = e.target && e.target.closest ? e.target.closest('.candy-cell') : null;
      if (cell) {
        swipeStart = { r: Number(cell.getAttribute('data-r')), c: Number(cell.getAttribute('data-c')), x: t.clientX, y: t.clientY };
      }
    }, { passive: true });
    boardEl.addEventListener('touchend', (e) => {
      if (!swipeStart || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - swipeStart.x;
      const dy = e.changedTouches[0].clientY - swipeStart.y;
      const { r, c } = swipeStart;
      swipeStart = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        const nc = c + (dx > 0 ? 1 : -1);
        if (nc >= 0 && nc < SIZE) attemptSwap(r, c, r, nc);
      } else {
        const nr = r + (dy > 0 ? 1 : -1);
        if (nr >= 0 && nr < SIZE) attemptSwap(r, c, nr, c);
      }
    });

    // Keyboard navigation when a candy is selected
    document.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (isBusy || isPaused || ended || !selected) return;
      const [r, c] = selected;
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') { e.preventDefault(); if (c > 0) attemptSwap(r, c, r, c - 1); }
      else if (k === 'arrowright' || k === 'd') { e.preventDefault(); if (c < SIZE - 1) attemptSwap(r, c, r, c + 1); }
      else if (k === 'arrowup' || k === 'w') { e.preventDefault(); if (r > 0) attemptSwap(r, c, r - 1, c); }
      else if (k === 'arrowdown' || k === 's') { e.preventDefault(); if (r < SIZE - 1) attemptSwap(r, c, r + 1, c); }
    });

    hintBtn.addEventListener('click', () => {
      if (isBusy || isPaused || ended) return;
      const move = findValidMove(board);
      if (move) {
        hintPair = move;
        Audio.click();
        statusEl.textContent = 'Hint highlighted!';
        renderBoard();
      }
    });

    shuffleBtn.addEventListener('click', () => {
      if (isBusy || isPaused || ended) return;
      board = createInitialBoard();
      selected = null;
      hintPair = [];
      Audio.move();
      statusEl.textContent = 'Board shuffled!';
      renderBoard();
    });

    function togglePause() {
      if (ended) return;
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
    }

    startBtn.addEventListener('click', () => {
      Audio.click();
      setupLevel(1, false);
    });
    restartBtn.addEventListener('click', () => {
      Audio.click();
      setupLevel(1, false);
    });
    pauseBtn.addEventListener('click', () => {
      Audio.click();
      togglePause();
    });
    resumeBtn.addEventListener('click', () => {
      Audio.click();
      togglePause();
    });

    modeSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('candy-match', modeSelect.value);
      setupLevel(1, false);
    });
    diffSelect.addEventListener('change', () => {
      setupLevel(1, false);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !isPaused && !ended) togglePause();
    });

    global.addEventListener('pagehide', clearTimers);

    setupLevel(1, false);
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.CandyMatchLogic = {
    createInitialBoard,
    findMatches,
    findValidMove
  };
})(window);
