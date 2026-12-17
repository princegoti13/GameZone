/**
 * GameZone — Game 19: Stack Tower (Isometric 3D block stacker with perfect combos & debris physics)
 */
(function (global) {
  'use strict';

  const W = 440;
  const H = 560;
  const BASE_SIZE = 160;
  const BLOCK_THICK = 24;

  const THEMES = {
    aurora: ['#081029', '#12284e', '#10b981'],
    sunset: ['#1f0b29', '#5c1444', '#f59e0b'],
    cosmic: ['#040714', '#151038', '#8b5cf6']
  };

  function computeOverlapSlice(prev, curr, perfectTolerance) {
    const dx = Math.abs(curr.x - prev.x);
    const dz = Math.abs(curr.z - prev.z);

    if (dx <= perfectTolerance && dz <= perfectTolerance) {
      return {
        ok: true,
        perfect: true,
        kept: { x: prev.x, z: prev.z, w: prev.w, d: prev.d },
        debris: null
      };
    }

    const left = Math.max(prev.x, curr.x);
    const right = Math.min(prev.x + prev.w, curr.x + curr.w);
    const front = Math.max(prev.z, curr.z);
    const back = Math.min(prev.z + prev.d, curr.z + curr.d);
    const newW = right - left;
    const newD = back - front;

    if (newW <= 2 || newD <= 2) {
      return { ok: false, perfect: false, kept: null, debris: { ...curr } };
    }

    let debris = null;
    if (curr.x < prev.x) {
      debris = { x: curr.x, z: front, w: prev.x - curr.x, d: newD };
    } else if (curr.x + curr.w > prev.x + prev.w) {
      debris = { x: prev.x + prev.w, z: front, w: (curr.x + curr.w) - (prev.x + prev.w), d: newD };
    } else if (curr.z < prev.z) {
      debris = { x: left, z: curr.z, w: newW, d: prev.z - curr.z };
    } else if (curr.z + curr.d > prev.z + prev.d) {
      debris = { x: left, z: prev.z + prev.d, w: newW, d: (curr.z + curr.d) - (prev.z + prev.d) };
    }

    return {
      ok: true,
      perfect: false,
      kept: { x: left, z: front, w: newW, d: newD },
      debris
    };
  }

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('st-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const scoreEl = document.getElementById('st-score');
    const highScoreEl = document.getElementById('st-high-score');
    const heightEl = document.getElementById('st-height');
    const extraLabelEl = document.getElementById('st-extra-label');
    const extraValEl = document.getElementById('st-extra-val');
    const statusEl = document.getElementById('st-status');

    const modeSelect = document.getElementById('st-mode');
    const diffSelect = document.getElementById('st-difficulty');
    const themeSelect = document.getElementById('st-theme');
    const designSelect = document.getElementById('st-design');
    const startBtn = document.getElementById('st-start-btn');
    const pauseBtn = document.getElementById('st-pause-btn');
    const restartBtn = document.getElementById('st-restart-btn');
    const dropBtn = document.getElementById('st-drop-btn');

    const overlay = document.getElementById('st-overlay');
    const overlayTitle = document.getElementById('st-overlay-title');
    const overlaySub = document.getElementById('st-overlay-sub');
    const overlayAction = document.getElementById('st-overlay-action');

    diffSelect.value = Storage.getGameDifficulty('stack-tower');

    let stack = [];
    let activeBlock = null;
    let debrisList = [];
    let pulses = [];
    let hueOffset = 190;
    let score = 0;
    let height = 0;
    let perfectCombo = 0;
    let bestPerfectStreak = 0;
    let cameraY = 0;
    let targetCameraY = 0;
    let timeLeft = 60;
    let state = 'idle'; // 'idle' | 'running' | 'paused' | 'ended'
    let rafId = null;
    let lastTs = 0;
    let sessionToken = 0;

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function hslColors(hue, design) {
      if (design === 'pastel') {
        return {
          top: `hsl(${hue}, 75%, 72%)`,
          left: `hsl(${hue}, 65%, 56%)`,
          right: `hsl(${hue}, 65%, 44%)`
        };
      }
      return {
        top: `hsl(${hue}, 82%, 60%)`,
        left: `hsl(${hue}, 78%, 45%)`,
        right: `hsl(${hue}, 78%, 34%)`
      };
    }

    function isoProject(x, y, z) {
      const originX = W / 2;
      const originY = 430 + cameraY;
      return {
        sx: originX + (x - z) * 0.866,
        sy: originY + (x + z) * 0.44 - y
      };
    }

    function drawIsoBox(box, design) {
      const cols = hslColors(box.hue, design);
      const { x, y, z, w, d, h } = box;

      const t0 = isoProject(x, y + h, z);
      const t1 = isoProject(x + w, y + h, z);
      const t2 = isoProject(x + w, y + h, z + d);
      const t3 = isoProject(x, y + h, z + d);

      const b1 = isoProject(x + w, y, z);
      const b2 = isoProject(x + w, y, z + d);
      const b3 = isoProject(x, y, z + d);

      // Left-front face (x..x+w at z+d)
      ctx.fillStyle = cols.left;
      ctx.beginPath();
      ctx.moveTo(t3.sx, t3.sy);
      ctx.lineTo(t2.sx, t2.sy);
      ctx.lineTo(b2.sx, b2.sy);
      ctx.lineTo(b3.sx, b3.sy);
      ctx.closePath();
      ctx.fill();

      // Right-front face (z..z+d at x+w)
      ctx.fillStyle = cols.right;
      ctx.beginPath();
      ctx.moveTo(t2.sx, t2.sy);
      ctx.lineTo(t1.sx, t1.sy);
      ctx.lineTo(b1.sx, b1.sy);
      ctx.lineTo(b2.sx, b2.sy);
      ctx.closePath();
      ctx.fill();

      // Top diamond face
      ctx.fillStyle = cols.top;
      ctx.beginPath();
      ctx.moveTo(t0.sx, t0.sy);
      ctx.lineTo(t1.sx, t1.sy);
      ctx.lineTo(t2.sx, t2.sy);
      ctx.lineTo(t3.sx, t3.sy);
      ctx.closePath();
      ctx.fill();

      if (design === 'grid' || design === 'prism') {
        ctx.strokeStyle = design === 'grid' ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.16)';
        ctx.lineWidth = design === 'grid' ? 1.5 : 1;
        ctx.stroke();
      }
    }

    function updateHud() {
      const mode = modeSelect.value;
      const hs = Storage.getAll().highScores['stack-tower'] || {};
      const best = hs[mode] || 0;
      scoreEl.textContent = String(score);
      highScoreEl.textContent = String(Math.max(best, score));
      heightEl.textContent = String(height);
      if (mode === 'time') {
        extraLabelEl.textContent = 'Time Left';
        extraValEl.textContent = `${Math.max(0, Math.ceil(timeLeft))}s`;
      } else {
        extraLabelEl.textContent = 'Perfect Streak';
        extraValEl.textContent = String(perfectCombo);
      }
    }

    function spawnNextBlock() {
      const top = stack[stack.length - 1];
      const layer = stack.length;
      const axis = layer % 2 === 1 ? 'x' : 'z';
      const hue = (hueOffset + layer * 14) % 360;
      const diffMult = diffSelect.value === 'hard' ? 1.25 : (diffSelect.value === 'easy' ? 0.85 : 1);
      const modeMult = modeSelect.value === 'relax' ? 0.72 : (modeSelect.value === 'precision' ? 1.18 : 1);
      const speed = (145 + Math.min(220, layer * 3.8)) * diffMult * modeMult;
      const span = 185;

      activeBlock = {
        x: axis === 'x' ? top.x - span : top.x,
        z: axis === 'z' ? top.z - span : top.z,
        y: top.y + BLOCK_THICK,
        w: top.w,
        d: top.d,
        h: BLOCK_THICK,
        hue,
        axis,
        dir: 1,
        speed,
        minBound: (axis === 'x' ? top.x : top.z) - span,
        maxBound: (axis === 'x' ? top.x : top.z) + span
      };
    }

    function resetTower() {
      stopLoop();
      hueOffset = Math.floor(Math.random() * 360);
      score = 0;
      height = 0;
      perfectCombo = 0;
      bestPerfectStreak = 0;
      cameraY = 0;
      targetCameraY = 0;
      timeLeft = 60;
      debrisList = [];
      pulses = [];
      stack = [{
        x: -BASE_SIZE / 2,
        z: -BASE_SIZE / 2,
        y: 0,
        w: BASE_SIZE,
        d: BASE_SIZE,
        h: BLOCK_THICK * 2,
        hue: hueOffset
      }];
      spawnNextBlock();
      updateHud();
    }

    function drawScene() {
      const th = THEMES[themeSelect.value] || THEMES.aurora;
      const design = designSelect.value || 'prism';

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, th[0]);
      bg.addColorStop(0.65, th[1]);
      bg.addColorStop(1, th[2]);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Render visible stacked layers back-to-front (skip far below-screen layers)
      const startIdx = Math.max(0, stack.length - 26);
      for (let i = startIdx; i < stack.length; i += 1) {
        drawIsoBox(stack[i], design);
      }

      if (activeBlock && state !== 'ended') {
        drawIsoBox(activeBlock, design);
      }

      debrisList.forEach((deb) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, deb.alpha);
        drawIsoBox(deb, design);
        ctx.restore();
      });

      pulses.forEach((p) => {
        const c = isoProject(p.x + p.w / 2, p.y, p.z + p.d / 2);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 255, 255, ${p.alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(c.sx, c.sy, p.r, p.r * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      // Height watermark inside canvas
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.font = '900 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(height), W / 2, 54);
    }

    function finishTower(reason) {
      stopLoop();
      state = 'ended';
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pause';
      Audio.lose();

      const mode = modeSelect.value;
      const diff = diffSelect.value;
      Storage.recordGameResult({
        gameId: 'stack-tower',
        outcome: height >= 10 ? 'win' : 'played',
        difficulty: diff,
        mode,
        score,
        scoreLabel: `${score} pts (${height} blocks)`,
        height,
        bestPerfectStreak
      });
      updateHud();

      overlayTitle.textContent = reason || 'Tower Collapsed!';
      overlaySub.textContent = `Height: ${height} blocks • Score: ${score} pts`;
      overlayAction.textContent = '↻ Play Again';
      overlay.classList.add('is-visible');
      statusEl.textContent = `Game Over! Stacked ${height} blocks (${score} pts).`;

      UI.showGameResultModal({
        icon: height >= 20 ? '🏆' : '🏗️',
        title: reason || 'Tower Complete!',
        message: `You stacked ${height} blocks for ${score} points (Best Perfect Streak: ${bestPerfectStreak}).`,
        isVictory: height >= 20,
        onPlayAgain: startTowerGame
      });
    }

    function placeCurrentBlock() {
      if (state !== 'running' || !activeBlock) return;
      const top = stack[stack.length - 1];
      const tol = modeSelect.value === 'precision' ? 3.5 : (modeSelect.value === 'relax' ? 9.5 : 6.5);
      const res = computeOverlapSlice(top, activeBlock, tol);

      if (!res.ok) {
        debrisList.push({
          ...activeBlock,
          vy: -40,
          vx: activeBlock.axis === 'x' ? activeBlock.dir * 35 : 0,
          vz: activeBlock.axis === 'z' ? activeBlock.dir * 35 : 0,
          alpha: 1
        });
        activeBlock = null;
        finishTower('Missed the Platform!');
        return;
      }

      if (res.perfect) {
        perfectCombo += 1;
        if (perfectCombo > bestPerfectStreak) bestPerfectStreak = perfectCombo;
        pulses.push({ x: res.kept.x, y: activeBlock.y, z: res.kept.z, w: res.kept.w, d: res.kept.d, r: 28, alpha: 0.9 });
        statusEl.textContent = `PERFECT! Combo x${perfectCombo}!`;
      } else {
        perfectCombo = 0;
        if (res.debris) {
          debrisList.push({
            ...res.debris,
            y: activeBlock.y,
            h: BLOCK_THICK,
            hue: activeBlock.hue,
            vy: -20,
            vx: activeBlock.axis === 'x' ? activeBlock.dir * 30 : 0,
            vz: activeBlock.axis === 'z' ? activeBlock.dir * 30 : 0,
            alpha: 1
          });
        }
        statusEl.textContent = 'Good drop! Keep stacking carefully!';
      }

      stack.push({
        x: res.kept.x,
        z: res.kept.z,
        y: activeBlock.y,
        w: res.kept.w,
        d: res.kept.d,
        h: BLOCK_THICK,
        hue: activeBlock.hue
      });

      // Prune deep unseen tower blocks in huge towers for memory efficiency
      if (stack.length > 60) {
        stack.shift();
      }

      height += 1;
      const modeBonus = modeSelect.value === 'precision' ? 2 : 1;
      score += (10 + perfectCombo * 5) * modeBonus;
      Audio.stackPlace(perfectCombo);

      targetCameraY = Math.max(0, (height - 4) * BLOCK_THICK);
      spawnNextBlock();
      updateHud();
    }

    function step(dt) {
      if (modeSelect.value === 'time') {
        timeLeft -= dt;
        if (timeLeft <= 0) {
          timeLeft = 0;
          updateHud();
          finishTower('Time Up!');
          return;
        }
        updateHud();
      }

      cameraY += (targetCameraY - cameraY) * Math.min(1, dt * 6);

      if (activeBlock) {
        if (activeBlock.axis === 'x') {
          activeBlock.x += activeBlock.dir * activeBlock.speed * dt;
          if (activeBlock.x >= activeBlock.maxBound) { activeBlock.x = activeBlock.maxBound; activeBlock.dir = -1; }
          else if (activeBlock.x <= activeBlock.minBound) { activeBlock.x = activeBlock.minBound; activeBlock.dir = 1; }
        } else {
          activeBlock.z += activeBlock.dir * activeBlock.speed * dt;
          if (activeBlock.z >= activeBlock.maxBound) { activeBlock.z = activeBlock.maxBound; activeBlock.dir = -1; }
          else if (activeBlock.z <= activeBlock.minBound) { activeBlock.z = activeBlock.minBound; activeBlock.dir = 1; }
        }
      }

      debrisList.forEach((d) => {
        d.vy -= 460 * dt;
        d.y += d.vy * dt;
        d.x += (d.vx || 0) * dt;
        d.z += (d.vz || 0) * dt;
        d.alpha -= 1.2 * dt;
      });
      debrisList = debrisList.filter((d) => d.alpha > 0.02);

      pulses.forEach((p) => {
        p.r += 140 * dt;
        p.alpha -= 1.9 * dt;
      });
      pulses = pulses.filter((p) => p.alpha > 0.02);
    }

    function loop(now, token) {
      if (token !== sessionToken || state !== 'running') return;
      if (!lastTs) lastTs = now;
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      step(dt);
      drawScene();
      if (state === 'running') {
        rafId = requestAnimationFrame((nextNow) => loop(nextNow, token));
      }
    }

    function startTowerGame() {
      resetTower();
      sessionToken += 1;
      const myToken = sessionToken;
      state = 'running';
      lastTs = performance.now();
      overlay.classList.remove('is-visible');
      pauseBtn.disabled = false;
      pauseBtn.textContent = '⏸ Pause';
      statusEl.textContent = 'Tap or press Spacebar to drop the block!';
      rafId = requestAnimationFrame((now) => loop(now, myToken));
    }

    function togglePause() {
      if (state === 'running') {
        stopLoop();
        state = 'paused';
        pauseBtn.textContent = '▶ Resume';
        overlayTitle.textContent = 'Paused';
        overlaySub.textContent = 'Press P or Resume to continue building';
        overlayAction.textContent = '▶ Resume';
        overlay.classList.add('is-visible');
      } else if (state === 'paused') {
        state = 'running';
        lastTs = performance.now();
        pauseBtn.textContent = '⏸ Pause';
        overlay.classList.remove('is-visible');
        const myToken = sessionToken;
        rafId = requestAnimationFrame((now) => loop(now, myToken));
      }
    }

    canvas.addEventListener('pointerdown', (e) => {
      if (state === 'running') {
        e.preventDefault();
        placeCurrentBlock();
      }
    });
    dropBtn.addEventListener('click', () => {
      if (state === 'idle' || state === 'ended') startTowerGame();
      else placeCurrentBlock();
    });

    document.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === ' ' && (state === 'running' || state === 'idle')) {
        e.preventDefault();
        if (state === 'idle') startTowerGame();
        else placeCurrentBlock();
      } else if (k === 'p' && (state === 'running' || state === 'paused')) {
        togglePause();
      }
    });

    startBtn.addEventListener('click', () => { Audio.click(); startTowerGame(); });
    restartBtn.addEventListener('click', () => { Audio.click(); startTowerGame(); });
    pauseBtn.addEventListener('click', () => { Audio.click(); togglePause(); });
    overlayAction.addEventListener('click', () => {
      Audio.click();
      if (state === 'paused') togglePause();
      else startTowerGame();
    });
    modeSelect.addEventListener('change', () => { resetTower(); drawScene(); });
    diffSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('stack-tower', diffSelect.value);
      resetTower();
      drawScene();
    });
    themeSelect.addEventListener('change', drawScene);
    designSelect.addEventListener('change', drawScene);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state === 'running') togglePause();
    });
    global.addEventListener('pagehide', stopLoop);

    resetTower();
    drawScene();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.StackTowerLogic = { computeOverlapSlice, BASE_SIZE };
})(window);
