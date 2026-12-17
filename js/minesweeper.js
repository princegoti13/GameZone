/**
 * GameZone — Game 17: Classic Minesweeper (Safe first click, BFS flood-fill, chord reveal, custom grids)
 */
(function (global) {
  'use strict';

  const PRESETS = {
    easy: { rows: 9, cols: 9, mines: 10 },
    medium: { rows: 16, cols: 16, mines: 40 },
    hard: { rows: 16, cols: 30, mines: 99 }
  };

  function validateCustomConfig(rows, cols, mines) {
    const r = Math.min(20, Math.max(6, Math.floor(Number(rows) || 9)));
    const c = Math.min(30, Math.max(6, Math.floor(Number(cols) || 9)));
    const maxMines = Math.max(1, r * c - 9);
    const m = Math.min(maxMines, Math.max(1, Math.floor(Number(mines) || 10)));
    return { rows: r, cols: c, mines: m };
  }

  function createEmptyGrid(rows, cols) {
    const grid = [];
    for (let r = 0; r < rows; r += 1) {
      const row = [];
      for (let c = 0; c < cols; c += 1) {
        row.push({ r, c, mine: false, revealed: false, flagged: false, adj: 0, exploded: false });
      }
      grid.push(row);
    }
    return grid;
  }

  function getNeighbors(r, c, rows, cols) {
    const res = [];
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          res.push([nr, nc]);
        }
      }
    }
    return res;
  }

  function placeMinesSafe(grid, rows, cols, mineCount, safeR, safeC) {
    const candidates = [];
    const safeZone = new Set();
    safeZone.add(`${safeR},${safeC}`);
    if (rows * cols - mineCount >= 9) {
      getNeighbors(safeR, safeC, rows, cols).forEach(([nr, nc]) => safeZone.add(`${nr},${nc}`));
    }

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (!safeZone.has(`${r},${c}`)) candidates.push([r, c]);
      }
    }
    // Fisher-Yates shuffle
    for (let i = candidates.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    for (let i = 0; i < Math.min(mineCount, candidates.length); i += 1) {
      const [mr, mc] = candidates[i];
      grid[mr][mc].mine = true;
    }

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (grid[r][c].mine) continue;
        let count = 0;
        getNeighbors(r, c, rows, cols).forEach(([nr, nc]) => {
          if (grid[nr][nc].mine) count += 1;
        });
        grid[r][c].adj = count;
      }
    }
    return grid;
  }

  function revealCellsBFS(grid, rows, cols, startR, startC) {
    const queue = [[startR, startC]];
    const visited = new Set([`${startR},${startC}`]);
    const opened = [];

    while (queue.length > 0) {
      const [r, c] = queue.shift();
      const cell = grid[r][c];
      if (cell.flagged || cell.revealed) continue;
      cell.revealed = true;
      opened.push(cell);
      if (cell.mine) break;
      if (cell.adj === 0) {
        getNeighbors(r, c, rows, cols).forEach(([nr, nc]) => {
          const key = `${nr},${nc}`;
          if (!visited.has(key) && !grid[nr][nc].revealed && !grid[nr][nc].flagged) {
            visited.add(key);
            queue.push([nr, nc]);
          }
        });
      }
    }
    return opened;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const gridEl = document.getElementById('ms-grid');
    if (!gridEl) return;

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const minesLeftEl = document.getElementById('ms-mines-left');
    const timerEl = document.getElementById('ms-timer');
    const bestTimeEl = document.getElementById('ms-best-time');
    const winsEl = document.getElementById('ms-wins');
    const statusEl = document.getElementById('ms-status');

    const diffSelect = document.getElementById('ms-difficulty');
    const themeSelect = document.getElementById('ms-theme');
    const flagModeBtn = document.getElementById('ms-flag-mode-btn');
    const hintBtn = document.getElementById('ms-hint-btn');
    const startBtn = document.getElementById('ms-start-btn');
    const restartBtn = document.getElementById('ms-restart-btn');

    const customPanel = document.getElementById('ms-custom-panel');
    const customRowsInput = document.getElementById('ms-custom-rows');
    const customColsInput = document.getElementById('ms-custom-cols');
    const customMinesInput = document.getElementById('ms-custom-mines');
    const applyCustomBtn = document.getElementById('ms-apply-custom-btn');

    const savedDiff = Storage.getGameDifficulty('minesweeper');
    if (['easy', 'medium', 'hard', 'custom'].includes(savedDiff)) diffSelect.value = savedDiff;

    let rows = 9;
    let cols = 9;
    let totalMines = 10;
    let grid = [];
    let minesGenerated = false;
    let flagMode = false;
    let elapsedSec = 0;
    let timerId = null;
    let gameEnded = false;
    let focusPos = { r: 0, c: 0 };
    let longPressTimer = null;
    let longPressFired = false;

    function stopTimer() {
      if (timerId !== null) {
        clearInterval(timerId);
        timerId = null;
      }
    }

    function startTimer() {
      if (timerId !== null || gameEnded) return;
      timerId = setInterval(() => {
        if (gameEnded) {
          stopTimer();
          return;
        }
        elapsedSec += 1;
        timerEl.textContent = `${elapsedSec}s`;
      }, 1000);
    }

    function countFlags() {
      let flags = 0;
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          if (grid[r][c].flagged) flags += 1;
        }
      }
      return flags;
    }

    function updateHud() {
      const hs = Storage.getAll().highScores.minesweeper || { wins: 0 };
      const diff = diffSelect.value;
      minesLeftEl.textContent = String(totalMines - countFlags());
      timerEl.textContent = `${elapsedSec}s`;
      const bestKey = diff === 'easy' ? 'easyBest' : (diff === 'medium' ? 'mediumBest' : (diff === 'hard' ? 'hardBest' : null));
      const best = bestKey ? hs[bestKey] : null;
      bestTimeEl.textContent = best !== null && best !== undefined ? `${best}s` : '--';
      winsEl.textContent = String(hs.wins || 0);
    }

    function syncTheme() {
      gridEl.classList.remove('ms-grid--theme-cyber', 'ms-grid--theme-emerald', 'ms-grid--theme-crimson');
      gridEl.classList.add(`ms-grid--theme-${themeSelect.value || 'cyber'}`);
    }

    function computeCellSize(numCols) {
      const viewportW = global.innerWidth || 420;
      if (numCols >= 24) return viewportW < 640 ? 24 : 26;
      if (numCols >= 14) return viewportW < 640 ? 24 : 28;
      if (viewportW < 640) {
        return Math.min(42, Math.max(28, Math.floor((Math.min(viewportW, 440) - 44) / Math.max(1, numCols))));
      }
      return 36;
    }

    function renderGrid() {
      gridEl.innerHTML = '';
      gridEl.style.gridTemplateColumns = `repeat(${cols}, var(--ms-cell-size, 32px))`;
      if (typeof gridEl.style.setProperty === 'function') {
        gridEl.style.setProperty('--ms-cell-size', `${computeCellSize(cols)}px`);
      } else {
        gridEl.style['--ms-cell-size'] = `${computeCellSize(cols)}px`;
      }
      syncTheme();

      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const cell = grid[r][c];
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'ms-cell';
          btn.setAttribute('data-r', String(r));
          btn.setAttribute('data-c', String(c));

          if (cell.revealed) {
            btn.classList.add('is-revealed');
            if (cell.mine) {
              btn.classList.add('is-mine');
              if (cell.exploded) btn.classList.add('is-exploded');
              btn.textContent = '💣';
            } else if (cell.adj > 0) {
              btn.classList.add(`ms-cell--n${cell.adj}`);
              btn.textContent = String(cell.adj);
            }
          } else if (cell.flagged) {
            btn.classList.add('is-flagged');
            btn.textContent = '🚩';
          }

          btn.addEventListener('click', () => {
            if (longPressFired) {
              longPressFired = false;
              return;
            }
            focusPos = { r, c };
            if (flagMode) toggleFlag(r, c);
            else handleCellAction(r, c);
          });

          btn.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            focusPos = { r, c };
            toggleFlag(r, c);
          });

          btn.addEventListener('touchstart', () => {
            longPressFired = false;
            if (longPressTimer) clearTimeout(longPressTimer);
            longPressTimer = setTimeout(() => {
              longPressFired = true;
              toggleFlag(r, c);
            }, 420);
          }, { passive: true });

          const clearLP = () => {
            if (longPressTimer) {
              clearTimeout(longPressTimer);
              longPressTimer = null;
            }
          };
          btn.addEventListener('touchend', clearLP, { passive: true });
          btn.addEventListener('touchmove', clearLP, { passive: true });

          gridEl.appendChild(btn);
        }
      }
    }

    function checkWin() {
      let safeLeft = 0;
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          if (!grid[r][c].mine && !grid[r][c].revealed) safeLeft += 1;
        }
      }
      if (safeLeft === 0) {
        endGame(true);
      }
    }

    function endGame(isWin) {
      gameEnded = true;
      stopTimer();
      if (!isWin) {
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            if (grid[r][c].mine) grid[r][c].revealed = true;
          }
        }
      } else {
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            if (grid[r][c].mine) grid[r][c].flagged = true;
          }
        }
      }
      renderGrid();

      const diff = diffSelect.value;
      const finalSec = Math.max(1, elapsedSec);
      const pts = isWin ? Math.max(100, (rows * cols * 4) - finalSec * 3) : 0;

      if (isWin) Audio.win();
      else Audio.mineBoom();

      Storage.recordGameResult({
        gameId: 'minesweeper',
        outcome: isWin ? 'win' : 'loss',
        difficulty: diff,
        score: pts,
        scoreLabel: isWin ? `Cleared in ${finalSec}s` : 'Hit Mine',
        durationSec: finalSec
      });
      updateHud();

      statusEl.textContent = isWin
        ? `Victory! Board cleared in ${finalSec} seconds!`
        : 'Boom! You hit a mine. Try again!';

      UI.showGameResultModal({
        icon: isWin ? '🏆' : '💣',
        title: isWin ? 'Mines Cleared!' : 'Mine Detonated!',
        message: isWin
          ? `Solved ${rows}×${cols} (${totalMines} mines) in ${finalSec}s!`
          : `You hit a mine after ${elapsedSec}s on ${rows}×${cols}.`,
        isVictory: isWin,
        onPlayAgain: initBoard
      });
    }

    function toggleFlag(r, c) {
      if (gameEnded) return;
      const cell = grid[r][c];
      if (cell.revealed) return;
      cell.flagged = !cell.flagged;
      Audio.mineFlag();
      renderGrid();
      updateHud();
    }

    function handleCellAction(r, c) {
      if (gameEnded) return;
      const cell = grid[r][c];
      if (cell.flagged) return;

      if (!minesGenerated) {
        placeMinesSafe(grid, rows, cols, totalMines, r, c);
        minesGenerated = true;
        startTimer();
      }

      if (cell.revealed) {
        // Chord reveal when matching adjacent flag count is placed
        if (cell.adj > 0) {
          const neighbors = getNeighbors(r, c, rows, cols);
          const adjFlags = neighbors.filter(([nr, nc]) => grid[nr][nc].flagged).length;
          if (adjFlags === cell.adj) {
            let hitMine = false;
            neighbors.forEach(([nr, nc]) => {
              const nb = grid[nr][nc];
              if (!nb.revealed && !nb.flagged) {
                if (nb.mine) {
                  nb.exploded = true;
                  hitMine = true;
                } else {
                  revealCellsBFS(grid, rows, cols, nr, nc);
                }
              }
            });
            if (hitMine) {
              endGame(false);
              return;
            }
            Audio.mineReveal();
            renderGrid();
            checkWin();
          }
        }
        return;
      }

      if (cell.mine) {
        cell.exploded = true;
        endGame(false);
        return;
      }

      revealCellsBFS(grid, rows, cols, r, c);
      Audio.mineReveal();
      renderGrid();
      updateHud();
      checkWin();
    }

    function useHint() {
      if (gameEnded) return;
      if (!minesGenerated) {
        handleCellAction(Math.floor(rows / 2), Math.floor(cols / 2));
        return;
      }
      const safeChoices = [];
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          if (!grid[r][c].mine && !grid[r][c].revealed && !grid[r][c].flagged) {
            safeChoices.push([r, c]);
          }
        }
      }
      if (!safeChoices.length) return;
      const [hr, hc] = safeChoices[Math.floor(Math.random() * safeChoices.length)];
      Audio.powerup();
      const btn = gridEl.querySelector(`[data-r="${hr}"][data-c="${hc}"]`);
      if (btn) btn.classList.add('is-hint');
      statusEl.textContent = `Hint highlighted a safe tile at Row ${hr + 1}, Col ${hc + 1}!`;
    }

    function initBoard() {
      stopTimer();
      const diff = diffSelect.value;
      if (customPanel) customPanel.hidden = diff !== 'custom';
      if (diff === 'custom') {
        const cfg = validateCustomConfig(customRowsInput.value, customColsInput.value, customMinesInput.value);
        rows = cfg.rows;
        cols = cfg.cols;
        totalMines = cfg.mines;
        customRowsInput.value = String(rows);
        customColsInput.value = String(cols);
        customMinesInput.value = String(totalMines);
      } else {
        const p = PRESETS[diff] || PRESETS.easy;
        rows = p.rows;
        cols = p.cols;
        totalMines = p.mines;
      }
      grid = createEmptyGrid(rows, cols);
      minesGenerated = false;
      elapsedSec = 0;
      gameEnded = false;
      focusPos = { r: 0, c: 0 };
      renderGrid();
      updateHud();
      statusEl.textContent = 'Tap any cell to start — your first click is guaranteed safe!';
    }

    flagModeBtn.addEventListener('click', () => {
      Audio.click();
      flagMode = !flagMode;
      flagModeBtn.textContent = `🚩 Flag Mode: ${flagMode ? 'ON' : 'OFF'}`;
      flagModeBtn.classList.toggle('btn--primary', flagMode);
      flagModeBtn.classList.toggle('btn--secondary', !flagMode);
    });

    hintBtn.addEventListener('click', () => { Audio.click(); useHint(); });
    startBtn.addEventListener('click', () => { Audio.click(); initBoard(); });
    restartBtn.addEventListener('click', () => { Audio.click(); initBoard(); });
    applyCustomBtn.addEventListener('click', () => { Audio.click(); initBoard(); });
    diffSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('minesweeper', diffSelect.value);
      initBoard();
    });
    themeSelect.addEventListener('change', syncTheme);

    document.addEventListener('keydown', (e) => {
      if (gameEnded) return;
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (k === 'arrowup') { e.preventDefault(); focusPos.r = Math.max(0, focusPos.r - 1); }
      else if (k === 'arrowdown') { e.preventDefault(); focusPos.r = Math.min(rows - 1, focusPos.r + 1); }
      else if (k === 'arrowleft') { e.preventDefault(); focusPos.c = Math.max(0, focusPos.c - 1); }
      else if (k === 'arrowright') { e.preventDefault(); focusPos.c = Math.min(cols - 1, focusPos.c + 1); }
      else if (k === 'f') { toggleFlag(focusPos.r, focusPos.c); return; }
      else if (k === 'enter' || k === ' ') {
        e.preventDefault();
        handleCellAction(focusPos.r, focusPos.c);
        return;
      } else {
        return;
      }
      const btn = gridEl.querySelector(`[data-r="${focusPos.r}"][data-c="${focusPos.c}"]`);
      if (btn && btn.focus) btn.focus();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopTimer();
      else if (minesGenerated && !gameEnded) startTimer();
    });
    global.addEventListener('pagehide', stopTimer);

    initBoard();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.MinesweeperLogic = {
    PRESETS,
    validateCustomConfig,
    createEmptyGrid,
    placeMinesSafe,
    revealCellsBFS
  };
})(window);
