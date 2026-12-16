/**
 * GameZone — Game 13: Fruit Slice (HTML5 Canvas)
 * 10 fruit varieties, Classic/Zen/Arcade modes, line-segment swipe slicing, juice particles & combos.
 */
(function (global) {
  'use strict';

  const WIDTH = 640;
  const HEIGHT = 440;
  const GRAVITY = 560;

  const FRUITS = [
    { name: 'Apple', emoji: '🍎', juice: '#ef4444', r: 24 },
    { name: 'Banana', emoji: '🍌', juice: '#fde047', r: 24 },
    { name: 'Watermelon', emoji: '🍉', juice: '#fb7185', r: 28 },
    { name: 'Orange', emoji: '🍊', juice: '#fb923c', r: 24 },
    { name: 'Mango', emoji: '🥭', juice: '#fbbf24', r: 25 },
    { name: 'Pineapple', emoji: '🍍', juice: '#eab308', r: 27 },
    { name: 'Strawberry', emoji: '🍓', juice: '#f43f5e', r: 22 },
    { name: 'Grapes', emoji: '🍇', juice: '#a855f7', r: 24 },
    { name: 'Kiwi', emoji: '🥝', juice: '#84cc16', r: 22 },
    { name: 'Coconut', emoji: '🥥', juice: '#e2e8f0', r: 25 }
  ];

  const DIFF_CONFIG = {
    easy: { spawnInterval: 1.25, batchMax: 2, speedScale: 0.92 },
    medium: { spawnInterval: 0.95, batchMax: 3, speedScale: 1.0 },
    hard: { spawnInterval: 0.72, batchMax: 4, speedScale: 1.1 }
  };

  function segmentIntersectsCircle(x1, y1, x2, y2, cx, cy, r) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(cx - x1, cy - y1) <= r;
    const t = Math.max(0, Math.min(1, ((cx - x1) * dx + (cy - y1) * dy) / lenSq));
    const px = x1 + t * dx;
    const py = y1 + t * dy;
    return Math.hypot(cx - px, cy - py) <= r;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('fs-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const scoreEl = document.getElementById('fs-score');
    const highScoreEl = document.getElementById('fs-high-score');
    const vitalLabelEl = document.getElementById('fs-vital-label');
    const vitalValEl = document.getElementById('fs-vital-value');
    const comboEl = document.getElementById('fs-combo');
    const statusEl = document.getElementById('fs-status');

    const modeSelect = document.getElementById('fs-mode');
    const diffSelect = document.getElementById('fs-difficulty');
    const startBtn = document.getElementById('fs-start-btn');
    const pauseBtn = document.getElementById('fs-pause-btn');
    const restartBtn = document.getElementById('fs-restart-btn');

    const overlay = document.getElementById('fs-overlay');
    const overlayTitle = document.getElementById('fs-overlay-title');
    const overlaySub = document.getElementById('fs-overlay-sub');
    const overlayAction = document.getElementById('fs-overlay-action');

    const savedMode = Storage.getGameDifficulty('fruit-slice');
    if (['classic', 'zen', 'arcade'].includes(savedMode)) {
      modeSelect.value = savedMode;
    }

    let state = 'idle'; // 'idle' | 'running' | 'paused' | 'ended'
    let rafId = null;
    let lastTime = 0;
    let sessionToken = 0;

    let objects = [];
    let halves = [];
    let particles = [];
    let trail = [];
    let score = 0;
    let lives = 3;
    let timeLeft = 60;
    let fruitsSlicedRun = 0;
    let maxSwipeCombo = 0;
    let currentSwipeCount = 0;
    let isSlicing = false;
    let spawnTimer = 0;

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function updateHud() {
      const mode = modeSelect.value;
      const best = Storage.getAll().highScores['fruit-slice'][mode] || 0;
      scoreEl.textContent = String(score);
      highScoreEl.textContent = String(Math.max(best, score));
      comboEl.textContent = String(maxSwipeCombo);
      if (mode === 'classic') {
        vitalLabelEl.textContent = 'Lives';
        vitalValEl.textContent = '❤️'.repeat(Math.max(0, lives)) || '0';
      } else {
        vitalLabelEl.textContent = 'Time Left';
        vitalValEl.textContent = `${Math.max(0, Math.ceil(timeLeft))}s`;
      }
    }

    function resetSession() {
      objects = [];
      halves = [];
      particles = [];
      trail = [];
      score = 0;
      lives = 3;
      timeLeft = 60;
      fruitsSlicedRun = 0;
      maxSwipeCombo = 0;
      currentSwipeCount = 0;
      isSlicing = false;
      spawnTimer = 0.2;
      updateHud();
    }

    function spawnWave() {
      const mode = modeSelect.value;
      const cfg = DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium;
      const count = 1 + Math.floor(Math.random() * cfg.batchMax);

      for (let i = 0; i < count; i += 1) {
        const allowBomb = mode !== 'zen';
        const isBomb = allowBomb && Math.random() < (mode === 'classic' ? 0.18 : 0.14);
        const isSpecial = !isBomb && mode === 'arcade' && Math.random() < 0.14;
        const fruitMeta = FRUITS[Math.floor(Math.random() * FRUITS.length)];

        const x = 80 + Math.random() * (WIDTH - 160);
        const vx = (WIDTH / 2 - x) * (0.35 + Math.random() * 0.45);
        const vy = -(490 + Math.random() * 145) * cfg.speedScale;

        objects.push({
          kind: isBomb ? 'bomb' : 'fruit',
          special: isSpecial,
          name: isBomb ? 'Bomb' : fruitMeta.name,
          emoji: isBomb ? '💣' : isSpecial ? '🌟' : fruitMeta.emoji,
          juice: isBomb ? '#ef4444' : isSpecial ? '#fde047' : fruitMeta.juice,
          r: isBomb ? 24 : fruitMeta.r,
          x,
          y: HEIGHT + 30,
          vx,
          vy,
          angle: Math.random() * Math.PI * 2,
          vAngle: (Math.random() - 0.5) * 5,
          sliced: false
        });
      }
    }

    function createJuiceSplash(obj) {
      for (let i = 0; i < 12; i += 1) {
        particles.push({
          x: obj.x,
          y: obj.y,
          vx: (Math.random() - 0.5) * 260,
          vy: (Math.random() - 0.5) * 260,
          r: 3 + Math.random() * 4,
          color: obj.juice,
          life: 0.5
        });
      }
      if (obj.kind === 'fruit') {
        halves.push(
          { emoji: obj.emoji, x: obj.x - 8, y: obj.y, vx: obj.vx - 70, vy: obj.vy - 40, angle: -0.3, life: 0.9 },
          { emoji: obj.emoji, x: obj.x + 8, y: obj.y, vx: obj.vx + 70, vy: obj.vy - 40, angle: 0.3, life: 0.9 }
        );
      }
    }

    function startSession() {
      stopLoop();
      sessionToken += 1;
      resetSession();
      state = 'running';
      overlay.classList.remove('is-visible');
      pauseBtn.disabled = false;
      pauseBtn.textContent = '⏸ Pause';
      statusEl.textContent =
        modeSelect.value === 'zen'
          ? 'Zen Mode: Slice peacefully for 60 seconds — zero bombs!'
          : 'Slice fruits & dodge bombs!';
      lastTime = performance.now();
      const myToken = sessionToken;
      rafId = requestAnimationFrame((now) => tick(now, myToken));
    }

    function endSession(reason) {
      stopLoop();
      state = 'ended';
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pause';

      const mode = modeSelect.value;
      const isWin = score >= 100;
      if (isWin) Audio.win();
      else Audio.lose();

      Storage.recordGameResult({
        gameId: 'fruit-slice',
        outcome: isWin ? 'win' : 'played',
        difficulty: mode,
        mode,
        score,
        fruitsSliced: fruitsSlicedRun,
        maxSwipeCombo,
        scoreLabel: `${score} pts (${fruitsSlicedRun} sliced)`
      });
      updateHud();

      overlayTitle.textContent = reason === 'bomb' ? 'Boom!' : "Time's Up!";
      overlaySub.textContent = `Score: ${score} • Sliced: ${fruitsSlicedRun} • Best Combo: ${maxSwipeCombo}`;
      overlayAction.textContent = '↻ Play Again';
      overlay.classList.add('is-visible');
      statusEl.textContent = `Finished! Score: ${score} pts`;

      UI.showGameResultModal({
        icon: reason === 'bomb' ? '💣' : '🍉',
        title: reason === 'bomb' ? 'Bomb Sliced!' : 'Fruit Slice Complete',
        message: `Mode: ${mode} • Score: ${score} pts • Fruits Sliced: ${fruitsSlicedRun} • Max Swipe Combo: ${maxSwipeCombo}`,
        isVictory: isWin,
        onPlayAgain: startSession
      });
    }

    function checkSwipeCollisions(x1, y1, x2, y2) {
      if (state !== 'running') return;
      for (let i = objects.length - 1; i >= 0; i -= 1) {
        const obj = objects[i];
        if (obj.sliced) continue;
        if (!segmentIntersectsCircle(x1, y1, x2, y2, obj.x, obj.y, obj.r + 6)) continue;

        obj.sliced = true;
        createJuiceSplash(obj);

        if (obj.kind === 'bomb') {
          objects.splice(i, 1);
          if (modeSelect.value === 'classic') {
            Audio.crash();
            endSession('bomb');
            return;
          }
          // Arcade bomb penalty
          score = Math.max(0, score - 15);
          currentSwipeCount = 0;
          Audio.crash();
          statusEl.textContent = 'Bomb hit! -15 pts penalty!';
          updateHud();
          continue;
        }

        // Fruit sliced (once only)
        fruitsSlicedRun += 1;
        currentSwipeCount += 1;
        if (currentSwipeCount > maxSwipeCombo) maxSwipeCombo = currentSwipeCount;

        const basePts = obj.special ? 25 : 10;
        const comboBonus = currentSwipeCount >= 3 ? currentSwipeCount * 5 : 0;
        score += basePts + comboBonus;
        Audio.slice();
        if (currentSwipeCount >= 3) {
          statusEl.textContent = `Combo x${currentSwipeCount}! +${basePts + comboBonus} pts!`;
        }
        objects.splice(i, 1);
        updateHud();
      }
    }

    function updatePhysics(dt) {
      const mode = modeSelect.value;
      const cfg = DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium;

      if (mode !== 'classic') {
        timeLeft -= dt;
        if (timeLeft <= 0) {
          timeLeft = 0;
          updateHud();
          endSession('time');
          return false;
        }
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnTimer = cfg.spawnInterval;
        spawnWave();
      }

      for (let i = objects.length - 1; i >= 0; i -= 1) {
        const o = objects[i];
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.vy += GRAVITY * dt;
        o.angle += o.vAngle * dt;

        if (o.y > HEIGHT + 55 && o.vy > 0) {
          if (mode === 'classic' && o.kind === 'fruit' && !o.sliced) {
            lives -= 1;
            Audio.miss();
            updateHud();
            if (lives <= 0) {
              objects.splice(i, 1);
              endSession('lives');
              return false;
            }
          }
          objects.splice(i, 1);
        }
      }

      for (let i = halves.length - 1; i >= 0; i -= 1) {
        const h = halves[i];
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.vy += GRAVITY * dt;
        h.life -= dt;
        if (h.life <= 0) halves.splice(i, 1);
      }

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      for (let i = trail.length - 1; i >= 0; i -= 1) {
        trail[i].life -= dt;
        if (trail[i].life <= 0) trail.splice(i, 1);
      }

      updateHud();
      return true;
    }

    function draw() {
      const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      grad.addColorStop(0, '#10162d');
      grad.addColorStop(1, '#1e1330');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Juice particles
      particles.forEach((p) => {
        ctx.save();
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life * 2);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Sliced fruit halves
      halves.forEach((h) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, h.life);
        ctx.translate(h.x, h.y);
        ctx.rotate(h.angle);
        ctx.font = '32px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(h.emoji, 0, 0);
        ctx.restore();
      });

      // Active flying fruits & bombs
      objects.forEach((o) => {
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.rotate(o.angle);
        if (o.special) {
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 16;
        }
        ctx.font = `${Math.round(o.r * 1.75)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(o.emoji, 0, 0);
        ctx.restore();
      });

      // Glowing blade swipe trail
      if (trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = '#00d4ff';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < trail.length; i += 1) {
          ctx.globalAlpha = Math.max(0, trail[i].life * 4);
          ctx.lineWidth = 6 * (i / trail.length);
          ctx.beginPath();
          ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
          ctx.lineTo(trail[i].x, trail[i].y);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function tick(now, token) {
      if (token !== sessionToken || state !== 'running') return;
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const keep = updatePhysics(dt);
      draw();
      if (keep) {
        rafId = requestAnimationFrame((nextNow) => tick(nextNow, token));
      }
    }

    function clientToCanvas(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return {
        x: ((clientX - rect.left) / rect.width) * WIDTH,
        y: ((clientY - rect.top) / rect.height) * HEIGHT
      };
    }

    function startSwipe(pt) {
      if (state !== 'running' || !pt) return;
      isSlicing = true;
      currentSwipeCount = 0;
      trail.push({ x: pt.x, y: pt.y, life: 0.22 });
    }

    function moveSwipe(pt) {
      if (!isSlicing || state !== 'running' || !pt) return;
      const prev = trail[trail.length - 1];
      trail.push({ x: pt.x, y: pt.y, life: 0.22 });
      if (prev) {
        checkSwipeCollisions(prev.x, prev.y, pt.x, pt.y);
      }
    }

    function endSwipe() {
      isSlicing = false;
      currentSwipeCount = 0;
    }

    canvas.addEventListener('mousedown', (e) => startSwipe(clientToCanvas(e.clientX, e.clientY)));
    canvas.addEventListener('mousemove', (e) => moveSwipe(clientToCanvas(e.clientX, e.clientY)));
    global.addEventListener('mouseup', endSwipe);

    canvas.addEventListener('touchstart', (e) => {
      if (e.touches.length) startSwipe(clientToCanvas(e.touches[0].clientX, e.touches[0].clientY));
    }, { passive: true });
    canvas.addEventListener('touchmove', (e) => {
      if (e.touches.length && state === 'running') {
        e.preventDefault();
        moveSwipe(clientToCanvas(e.touches[0].clientX, e.touches[0].clientY));
      }
    }, { passive: false });
    canvas.addEventListener('touchend', endSwipe);

    function togglePause() {
      if (state === 'running') {
        stopLoop();
        state = 'paused';
        pauseBtn.textContent = '▶ Resume';
        overlayTitle.textContent = 'Paused';
        overlaySub.textContent = 'Press Resume to keep slicing';
        overlayAction.textContent = '▶ Resume';
        overlay.classList.add('is-visible');
        statusEl.textContent = 'Game Paused';
      } else if (state === 'paused') {
        overlay.classList.remove('is-visible');
        state = 'running';
        pauseBtn.textContent = '⏸ Pause';
        lastTime = performance.now();
        const myToken = sessionToken;
        rafId = requestAnimationFrame((now) => tick(now, myToken));
      }
    }

    startBtn.addEventListener('click', () => {
      Audio.click();
      startSession();
    });
    restartBtn.addEventListener('click', () => {
      Audio.click();
      startSession();
    });
    pauseBtn.addEventListener('click', () => {
      Audio.click();
      togglePause();
    });
    overlayAction.addEventListener('click', () => {
      Audio.click();
      if (state === 'paused') togglePause();
      else startSession();
    });

    modeSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('fruit-slice', modeSelect.value);
      stopLoop();
      state = 'idle';
      resetSession();
      draw();
      overlayTitle.textContent = 'Fruit Slice';
      overlayAction.textContent = '▶ Start Slicing';
      overlay.classList.add('is-visible');
    });

    diffSelect.addEventListener('change', () => {
      if (state === 'running') startSession();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state === 'running') togglePause();
    });

    global.addEventListener('pagehide', stopLoop);

    resetSession();
    draw();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.FruitSliceLogic = { FRUITS, segmentIntersectsCircle };
})(window);
