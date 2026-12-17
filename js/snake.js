/**
 * GameZone — Game 2: Classic Snake (HTML5 Canvas, 60 FPS smooth interpolation)
 */
(function (global) {
  'use strict';

  const GRID_SIZE = 16;
  const DIFFICULTY_CONFIG = {
    easy: { baseInterval: 175, minInterval: 95, stepDrop: 2.5 },
    medium: { baseInterval: 135, minInterval: 72, stepDrop: 3 },
    hard: { baseInterval: 100, minInterval: 55, stepDrop: 3.5 }
  };

  const DIRS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };

  function isOpposite(a, b) {
    return a.x + b.x === 0 && a.y + b.y === 0;
  }

  function wrapCoord(coord, gridSize = GRID_SIZE) {
    return {
      x: ((coord.x % gridSize) + gridSize) % gridSize,
      y: ((coord.y % gridSize) + gridSize) % gridSize
    };
  }

  function spawnFood(snake, gridSize = GRID_SIZE) {
    const occupied = new Set(snake.map((seg) => `${seg.x},${seg.y}`));
    const free = [];
    for (let y = 0; y < gridSize; y += 1) {
      for (let x = 0; x < gridSize; x += 1) {
        if (!occupied.has(`${x},${y}`)) {
          free.push({ x, y });
        }
      }
    }
    if (!free.length) return null;
    return free[Math.floor(Math.random() * free.length)];
  }

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('snake-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const scoreEl = document.getElementById('snake-score');
    const highScoreEl = document.getElementById('snake-high-score');
    const lengthEl = document.getElementById('snake-length');
    const speedEl = document.getElementById('snake-speed');
    const statusEl = document.getElementById('snake-status');

    const diffSelect = document.getElementById('snake-difficulty');
    const startBtn = document.getElementById('snake-start-btn');
    const pauseBtn = document.getElementById('snake-pause-btn');
    const restartBtn = document.getElementById('snake-restart-btn');

    const overlay = document.getElementById('snake-overlay');
    const overlayTitle = document.getElementById('snake-overlay-title');
    const overlaySub = document.getElementById('snake-overlay-sub');
    const overlayAction = document.getElementById('snake-overlay-action');
    const dpadBtns = document.querySelectorAll('.dpad-btn');

    diffSelect.value = Storage.getGameDifficulty('snake');

    let snake = [];
    let prevSnake = [];
    let direction = { ...DIRS.right };
    let inputQueue = [];
    let food = null;
    let score = 0;
    let stepInterval = 135;
    let lastStepTime = 0;
    let state = 'idle'; // 'idle' | 'countdown' | 'running' | 'paused' | 'ended'
    let rafId = null;
    let countdownTimer = null;
    let sessionToken = 0;

    function cancelLoops() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (countdownTimer !== null) {
        clearInterval(countdownTimer);
        countdownTimer = null;
      }
    }

    function updateHud() {
      const diff = diffSelect.value;
      const best = Storage.getAll().highScores.snake[diff] || 0;
      scoreEl.textContent = String(score);
      highScoreEl.textContent = String(Math.max(best, score));
      lengthEl.textContent = String(snake.length);
      const base = DIFFICULTY_CONFIG[diff].baseInterval;
      speedEl.textContent = `${(base / stepInterval).toFixed(1)}x`;
    }

    function resetBoardState() {
      const mid = Math.floor(GRID_SIZE / 2);
      snake = [
        { x: mid, y: mid },
        { x: mid - 1, y: mid },
        { x: mid - 2, y: mid }
      ];
      prevSnake = snake.map((s) => ({ ...s }));
      direction = { ...DIRS.right };
      inputQueue = [];
      score = 0;
      stepInterval = DIFFICULTY_CONFIG[diffSelect.value].baseInterval;
      food = spawnFood(snake);
      updateHud();
    }

    function drawFrame(progress) {
      const w = canvas.width;
      const h = canvas.height;
      const cell = w / GRID_SIZE;

      // Arena background
      ctx.fillStyle = '#070d1e';
      ctx.fillRect(0, 0, w, h);

      // Subtle grid lines
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1;
      for (let i = 1; i < GRID_SIZE; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * cell, 0);
        ctx.lineTo(i * cell, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * cell);
        ctx.lineTo(w, i * cell);
        ctx.stroke();
      }

      // Food orb
      if (food) {
        const fx = (food.x + 0.5) * cell;
        const fy = (food.y + 0.5) * cell;
        const pulse = 0.85 + 0.15 * Math.sin(performance.now() * 0.008);
        ctx.save();
        ctx.fillStyle = '#fb7185';
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(fx, fy, cell * 0.32 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Snake segments with smooth wrap-aware interpolation
      const t = state === 'running' ? Math.min(1, Math.max(0, progress)) : 1;
      for (let i = snake.length - 1; i >= 0; i -= 1) {
        const curr = snake[i];
        const prev = prevSnake[i] || curr;
        let dx = curr.x - prev.x;
        if (dx > 1) dx -= GRID_SIZE;
        else if (dx < -1) dx += GRID_SIZE;
        let dy = curr.y - prev.y;
        if (dy > 1) dy -= GRID_SIZE;
        else if (dy < -1) dy += GRID_SIZE;

        const wrappedX = Math.abs(curr.x - prev.x) > 1;
        const wrappedY = Math.abs(curr.y - prev.y) > 1;
        const ix = wrappedX ? (t < 0.5 ? prev.x + dx * t : curr.x - dx * (1 - t)) : prev.x + dx * t;
        const iy = wrappedY ? (t < 0.5 ? prev.y + dy * t : curr.y - dy * (1 - t)) : prev.y + dy * t;
        const px = ix * cell + 2;
        const py = iy * cell + 2;
        const size = cell - 4;

        ctx.fillStyle = i === 0 ? '#00d4ff' : i % 2 === 0 ? '#10b981' : '#34d399';
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(px, py, size, size, 7);
        } else {
          ctx.rect(px, py, size, size);
        }
        ctx.fill();

        // Eyes on head
        if (i === 0) {
          ctx.fillStyle = '#070d1e';
          const cx = px + size / 2;
          const cy = py + size / 2;
          ctx.beginPath();
          ctx.arc(cx + direction.x * 4 - direction.y * 4, cy + direction.y * 4 + direction.x * 4, 2.4, 0, Math.PI * 2);
          ctx.arc(cx + direction.x * 4 + direction.y * 4, cy + direction.y * 4 - direction.x * 4, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function finishGame(isVictory) {
      cancelLoops();
      state = 'ended';
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pause';

      const diff = diffSelect.value;
      if (isVictory) {
        Audio.win();
        statusEl.textContent = `Victory! You filled the entire board with ${score} pts!`;
      } else {
        Audio.lose();
        canvas.parentElement.classList.add('anim-shake');
        setTimeout(() => canvas.parentElement.classList.remove('anim-shake'), 420);
        statusEl.textContent = `Game Over! Final Score: ${score}`;
      }

      Storage.recordGameResult({
        gameId: 'snake',
        outcome: isVictory ? 'win' : 'played',
        difficulty: diff,
        score,
        scoreLabel: `${score} pts`
      });
      updateHud();

      overlayTitle.textContent = isVictory ? 'Victory!' : 'Game Over';
      overlaySub.textContent = `Score: ${score} pts • Length: ${snake.length}`;
      overlayAction.textContent = '↻ Play Again';
      overlay.classList.add('is-visible');

      UI.showGameResultModal({
        icon: isVictory ? '🏆' : '🐍',
        title: isVictory ? 'Board Cleared!' : 'Game Over',
        message: `You scored ${score} points on ${diff} difficulty (Length ${snake.length}).`,
        isVictory,
        onPlayAgain: startCountdownAndRun
      });
    }

    function stepSnake() {
      prevSnake = snake.map((s) => ({ ...s }));
      if (inputQueue.length) {
        direction = inputQueue.shift();
      }

      const head = snake[0];
      // Wrap around walls cleanly (left <-> right, top <-> bottom); only self-collision eliminates
      const nextHead = wrapCoord({ x: head.x + direction.x, y: head.y + direction.y });

      const willEat = food && nextHead.x === food.x && nextHead.y === food.y;
      const bodyToCheck = willEat ? snake : snake.slice(0, -1);

      if (bodyToCheck.some((seg) => seg.x === nextHead.x && seg.y === nextHead.y)) {
        finishGame(false);
        return false;
      }

      snake.unshift(nextHead);
      if (willEat) {
        score += 10;
        Audio.eat();
        const cfg = DIFFICULTY_CONFIG[diffSelect.value];
        stepInterval = Math.max(cfg.minInterval, stepInterval - cfg.stepDrop);
        food = spawnFood(snake);
        if (!food) {
          updateHud();
          drawFrame(1);
          finishGame(true);
          return false;
        }
      } else {
        snake.pop();
      }

      updateHud();
      return true;
    }

    function loop(now, token) {
      if (token !== sessionToken || state !== 'running') return;
      if (!lastStepTime) lastStepTime = now;

      let elapsed = now - lastStepTime;
      if (elapsed >= stepInterval) {
        lastStepTime = now - (elapsed % stepInterval);
        const alive = stepSnake();
        if (!alive) return;
        elapsed = now - lastStepTime;
      }

      drawFrame(elapsed / stepInterval);
      rafId = requestAnimationFrame((nextNow) => loop(nextNow, token));
    }

    function startCountdownAndRun() {
      cancelLoops();
      sessionToken += 1;
      const myToken = sessionToken;

      resetBoardState();
      drawFrame(1);
      state = 'countdown';
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pause';

      let count = 3;
      overlayTitle.textContent = String(count);
      overlaySub.textContent = 'Get ready!';
      overlayAction.style.display = 'none';
      overlay.classList.add('is-visible');
      statusEl.textContent = `Starting in ${count}...`;
      Audio.countdown(false);

      countdownTimer = setInterval(() => {
        if (myToken !== sessionToken) {
          clearInterval(countdownTimer);
          return;
        }
        count -= 1;
        if (count > 0) {
          overlayTitle.textContent = String(count);
          statusEl.textContent = `Starting in ${count}...`;
          Audio.countdown(false);
        } else {
          clearInterval(countdownTimer);
          countdownTimer = null;
          Audio.countdown(true);
          overlay.classList.remove('is-visible');
          overlayAction.style.display = '';
          state = 'running';
          lastStepTime = performance.now();
          pauseBtn.disabled = false;
          statusEl.textContent = 'Go! Collect energy orbs!';
          rafId = requestAnimationFrame((now) => loop(now, myToken));
        }
      }, 650);
    }

    function togglePause() {
      if (state === 'running') {
        cancelLoops();
        state = 'paused';
        pauseBtn.textContent = '▶ Resume';
        overlayTitle.textContent = 'Paused';
        overlaySub.textContent = 'Press Space, P, or Resume to continue';
        overlayAction.textContent = '▶ Resume';
        overlayAction.style.display = '';
        overlay.classList.add('is-visible');
        statusEl.textContent = 'Game Paused';
      } else if (state === 'paused') {
        overlay.classList.remove('is-visible');
        state = 'running';
        lastStepTime = performance.now();
        pauseBtn.textContent = '⏸ Pause';
        statusEl.textContent = 'Resumed — Go!';
        const myToken = sessionToken;
        rafId = requestAnimationFrame((now) => loop(now, myToken));
      }
    }

    function queueDirection(dirName) {
      const next = DIRS[dirName];
      if (!next || state !== 'running') return;
      const lastPlanned = inputQueue.length ? inputQueue[inputQueue.length - 1] : direction;
      if ((next.x === lastPlanned.x && next.y === lastPlanned.y) || isOpposite(next, lastPlanned)) {
        return;
      }
      if (inputQueue.length < 2) {
        inputQueue.push({ ...next });
      }
    }

    document.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        if (state === 'running' || state === 'paused' || state === 'countdown') {
          e.preventDefault();
        }
      }
      if (key === 'arrowup' || key === 'w') queueDirection('up');
      else if (key === 'arrowdown' || key === 's') queueDirection('down');
      else if (key === 'arrowleft' || key === 'a') queueDirection('left');
      else if (key === 'arrowright' || key === 'd') queueDirection('right');
      else if (key === 'p' || key === ' ') {
        if (state === 'running' || state === 'paused') togglePause();
      }
    });

    dpadBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        queueDirection(btn.getAttribute('data-dir'));
      });
    });

    // Touch swipe detection on canvas
    let touchStartX = 0;
    let touchStartY = 0;
    canvas.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length) {
          touchStartX = e.touches[0].clientX;
          touchStartY = e.touches[0].clientY;
        }
      },
      { passive: true }
    );
    canvas.addEventListener(
      'touchend',
      (e) => {
        if (!e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          queueDirection(dx > 0 ? 'right' : 'left');
        } else {
          queueDirection(dy > 0 ? 'down' : 'up');
        }
      },
      { passive: true }
    );

    startBtn.addEventListener('click', () => {
      Audio.click();
      startCountdownAndRun();
    });

    restartBtn.addEventListener('click', () => {
      Audio.click();
      startCountdownAndRun();
    });

    pauseBtn.addEventListener('click', () => {
      Audio.click();
      togglePause();
    });

    overlayAction.addEventListener('click', () => {
      Audio.click();
      if (state === 'paused') togglePause();
      else startCountdownAndRun();
    });

    diffSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('snake', diffSelect.value);
      if (state === 'idle' || state === 'ended') {
        resetBoardState();
        drawFrame(1);
      } else {
        startCountdownAndRun();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state === 'running') {
        togglePause();
      }
    });

    global.addEventListener('pagehide', cancelLoops);

    resetBoardState();
    drawFrame(1);
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.SnakeLogic = { spawnFood, isOpposite, wrapCoord };
})(window);
