/**
 * GameZone — Game 18: Archery Master (Wind & gravity physics, moving targets, 5 modes, bow skins)
 */
(function (global) {
  'use strict';

  const W = 700;
  const H = 420;
  const GRAVITY = 480;
  const BOW_X = 92;
  const BOW_Y = 264;

  const DIFF_CONFIG = {
    easy: { radius: 56, windRange: 0, moving: false, moveSpeed: 0 },
    medium: { radius: 46, windRange: 45, moving: false, moveSpeed: 0 },
    hard: { radius: 38, windRange: 80, moving: true, moveSpeed: 105 }
  };

  const ARENAS = {
    meadow: { skyTop: '#0b2447', skyBottom: '#19376d', ground: '#0f3d2e', accent: '#34d399' },
    sunset: { skyTop: '#3b0764', skyBottom: '#9d174d', ground: '#2a1622', accent: '#fbbf24' },
    cyber: { skyTop: '#070b1a', skyBottom: '#17153b', ground: '#091124', accent: '#00d4ff' }
  };

  const BOW_SKINS = {
    'classic-bow': { color: '#d97706', shaft: '#fde68a', fletch: '#ef4444', cost: 0 },
    'cyber-bow': { color: '#00d4ff', shaft: '#e0f2fe', fletch: '#a855f7', cost: 50 },
    'gold-bow': { color: '#fbbf24', shaft: '#fef3c7', fletch: '#f59e0b', cost: 120 },
    'plasma-bow': { color: '#ec4899', shaft: '#f5d0fe', fletch: '#38bdf8', cost: 200 }
  };

  function scoreTargetHit(hitY, targetY, radius) {
    const dy = Math.abs(hitY - targetY);
    if (dy > radius) return 0;
    const ratio = dy / radius;
    if (ratio <= 0.22) return 10;
    if (ratio <= 0.44) return 8;
    if (ratio <= 0.66) return 6;
    if (ratio <= 0.85) return 4;
    return 2;
  }

  function calculateAccuracy(hits, shots) {
    if (!shots || shots <= 0) return 0;
    return Math.round((hits / shots) * 100);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('arch-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const scoreEl = document.getElementById('arch-score');
    const highScoreEl = document.getElementById('arch-high-score');
    const limitLabelEl = document.getElementById('arch-limit-label');
    const limitValEl = document.getElementById('arch-limit-val');
    const bullseyesEl = document.getElementById('arch-bullseyes');
    const accuracyEl = document.getElementById('arch-accuracy');
    const statusEl = document.getElementById('arch-status');

    const modeSelect = document.getElementById('arch-mode');
    const diffSelect = document.getElementById('arch-difficulty');
    const envSelect = document.getElementById('arch-env');
    const skinSelect = document.getElementById('arch-skin');
    const startBtn = document.getElementById('arch-start-btn');
    const pauseBtn = document.getElementById('arch-pause-btn');
    const restartBtn = document.getElementById('arch-restart-btn');

    const overlay = document.getElementById('arch-overlay');
    const overlayTitle = document.getElementById('arch-overlay-title');
    const overlaySub = document.getElementById('arch-overlay-sub');
    const overlayAction = document.getElementById('arch-overlay-action');

    const angUpBtn = document.getElementById('arch-ang-up');
    const angDownBtn = document.getElementById('arch-ang-down');
    const pwrUpBtn = document.getElementById('arch-pwr-up');
    const pwrDownBtn = document.getElementById('arch-pwr-down');
    const shootBtn = document.getElementById('arch-shoot-btn');

    const savedSkin = (Storage.getAll().archeryGarage && Storage.getAll().archeryGarage.selectedSkin) || 'classic-bow';
    if (BOW_SKINS[savedSkin]) skinSelect.value = savedSkin;

    let angleDeg = 22;
    let powerPct = 70;
    let wind = 0;
    let score = 0;
    let arrowsLeft = 10;
    let shots = 0;
    let hits = 0;
    let bullseyes = 0;
    let bullseyeStreak = 0;
    let bestBullseyeStreak = 0;
    let level = 1;
    let levelTargetScore = 40;
    let timeLeft = 60;
    let targetX = 585;
    let targetY = 230;
    let targetDir = 1;
    let targetRadius = 46;
    let arrow = { active: false, scored: false, x: BOW_X, y: BOW_Y, vx: 0, vy: 0 };
    let stuckArrows = [];
    let floatText = null;
    let dragAiming = false;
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

    function rollWind() {
      const cfg = DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium;
      const range = cfg.windRange + (modeSelect.value === 'level' ? (level - 1) * 15 : 0);
      if (range <= 0) {
        wind = 0;
        return;
      }
      wind = Math.round((Math.random() * 2 - 1) * range);
    }

    function setupTargetForLevel() {
      const cfg = DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium;
      targetRadius = Math.max(30, cfg.radius - (modeSelect.value === 'level' ? Math.min(14, (level - 1) * 3) : 0));
      targetX = 585 - (modeSelect.value === 'level' ? Math.min(40, (level - 1) * 5) : 0);
      targetY = 170 + Math.random() * 110;
      rollWind();
    }

    function updateHud() {
      const mode = modeSelect.value;
      const hs = Storage.getAll().highScores['archery-master'] || {};
      const best = hs[mode] || 0;
      scoreEl.textContent = String(score);
      highScoreEl.textContent = String(Math.max(best, score));
      bullseyesEl.textContent = String(bullseyes);
      accuracyEl.textContent = `${calculateAccuracy(hits, shots)}%`;

      if (mode === 'time') {
        limitLabelEl.textContent = 'Time Left';
        limitValEl.textContent = `${Math.max(0, Math.ceil(timeLeft))}s`;
      } else if (mode === 'practice') {
        limitLabelEl.textContent = 'Shots';
        limitValEl.textContent = String(shots);
      } else if (mode === 'level') {
        limitLabelEl.textContent = `Lv ${level} (${levelTargetScore})`;
        limitValEl.textContent = `${arrowsLeft} 🏹`;
      } else {
        limitLabelEl.textContent = 'Arrows Left';
        limitValEl.textContent = String(arrowsLeft);
      }
      if (shootBtn) {
        shootBtn.disabled = state === 'running' && arrow.active;
      }
    }

    function resetGame() {
      stopLoop();
      score = 0;
      shots = 0;
      hits = 0;
      bullseyes = 0;
      bullseyeStreak = 0;
      bestBullseyeStreak = 0;
      level = 1;
      levelTargetScore = 40;
      arrowsLeft = modeSelect.value === 'level' ? 8 : 10;
      timeLeft = 60;
      stuckArrows = [];
      floatText = null;
      arrow = { active: false, scored: false, x: BOW_X, y: BOW_Y, vx: 0, vy: 0 };
      setupTargetForLevel();
      updateHud();
    }

    function launchSpeedFromPower() {
      return 340 + (powerPct / 100) * 560;
    }

    function drawRange() {
      const arena = ARENAS[envSelect.value] || ARENAS.meadow;
      const skin = BOW_SKINS[skinSelect.value] || BOW_SKINS['classic-bow'];

      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, arena.skyTop);
      grad.addColorStop(1, arena.skyBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Ground strip
      ctx.fillStyle = arena.ground;
      ctx.fillRect(0, 345, W, H - 345);
      ctx.strokeStyle = arena.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 345);
      ctx.lineTo(W, 345);
      ctx.stroke();

      // Wind indicator badge
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(W / 2 - 96, 12, 192, 30);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.strokeRect(W / 2 - 96, 12, 192, 30);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      const windTxt = wind === 0 ? 'Wind: Calm (0)' : `Wind: ${wind > 0 ? '➡ +' : '⬅ '}${wind}`;
      ctx.fillText(windTxt, W / 2, 32);

      // Angle / Power readout
      ctx.textAlign = 'left';
      ctx.fillStyle = '#bae6fd';
      ctx.fillText(`Angle: ${Math.round(angleDeg)}° | Power: ${Math.round(powerPct)}%`, 16, 30);

      // Target stand & concentric rings (bullseye styling)
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(targetX, targetY + targetRadius * 0.7);
      ctx.lineTo(targetX - 10, 345);
      ctx.moveTo(targetX + 8, targetY + targetRadius * 0.7);
      ctx.lineTo(targetX + 18, 345);
      ctx.stroke();

      const rings = [
        { scale: 1.0, color: '#f8fafc' },
        { scale: 0.85, color: '#1e293b' },
        { scale: 0.66, color: '#0ea5e9' },
        { scale: 0.44, color: '#ef4444' },
        { scale: 0.22, color: '#fbbf24' }
      ];
      rings.forEach((r) => {
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.ellipse(targetX, targetY, targetRadius * 0.26 * r.scale, targetRadius * r.scale, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      // Stuck arrows in target
      stuckArrows.forEach((sa) => {
        ctx.strokeStyle = skin.shaft;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(targetX - 28, targetY + sa.dy - 4);
        ctx.lineTo(targetX, targetY + sa.dy);
        ctx.stroke();
      });

      // Trajectory preview dotted curve
      if (!arrow.active) {
        const rad = (-angleDeg * Math.PI) / 180;
        const speed = launchSpeedFromPower();
        const vx0 = Math.cos(rad) * speed;
        const vy0 = Math.sin(rad) * speed;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
        for (let i = 1; i <= 10; i += 1) {
          const t = i * 0.055;
          const px = BOW_X + vx0 * t + 0.5 * wind * t * t;
          const py = BOW_Y + vy0 * t + 0.5 * GRAVITY * t * t;
          if (px > targetX || py > 345) break;
          ctx.beginPath();
          ctx.arc(px, py, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Stylized Recurve Bow
      const aimRad = (-angleDeg * Math.PI) / 180;
      ctx.save();
      ctx.translate(BOW_X, BOW_Y);
      ctx.rotate(aimRad);
      ctx.strokeStyle = skin.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(-8, 0, 32, -Math.PI * 0.44, Math.PI * 0.44);
      ctx.stroke();

      const pull = !arrow.active ? 8 + (powerPct / 100) * 16 : 6;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(6, -31);
      ctx.lineTo(6 - pull, 0);
      ctx.lineTo(6, 31);
      ctx.stroke();

      if (!arrow.active) {
        ctx.strokeStyle = skin.shaft;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(6 - pull, 0);
        ctx.lineTo(44 - pull, 0);
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(49 - pull, 0);
        ctx.lineTo(41 - pull, -4);
        ctx.lineTo(41 - pull, 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Active flying arrow
      if (arrow.active) {
        const rot = Math.atan2(arrow.vy, arrow.vx);
        ctx.save();
        ctx.translate(arrow.x, arrow.y);
        ctx.rotate(rot);
        ctx.strokeStyle = skin.shaft;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.lineTo(14, 0);
        ctx.stroke();
        ctx.fillStyle = skin.fletch;
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.lineTo(-32, -5);
        ctx.lineTo(-20, 0);
        ctx.lineTo(-32, 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(19, 0);
        ctx.lineTo(11, -4);
        ctx.lineTo(11, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (floatText && floatText.alpha > 0) {
        ctx.save();
        ctx.globalAlpha = floatText.alpha;
        ctx.fillStyle = floatText.color;
        ctx.font = '900 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(floatText.text, targetX - 30, floatText.y);
        ctx.restore();
      }
    }

    function finishRound(reason) {
      stopLoop();
      state = 'ended';
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pause';

      const mode = modeSelect.value;
      const diff = diffSelect.value;
      const acc = calculateAccuracy(hits, shots);
      const isWin = mode === 'level' ? level > 1 : hits > 0;
      if (isWin) Audio.win();
      else Audio.lose();

      Storage.recordGameResult({
        gameId: 'archery-master',
        outcome: mode === 'practice' ? 'played' : (isWin ? 'win' : 'played'),
        difficulty: diff,
        mode,
        score,
        scoreLabel: `${score} pts (${bullseyes} bullseyes)`,
        bullseyes,
        bestBullseyeStreak,
        levelReached: level,
        accuracy: acc
      });
      updateHud();

      overlayTitle.textContent = reason || 'Round Complete';
      overlaySub.textContent = `Score: ${score} pts • Bullseyes: ${bullseyes} • Accuracy: ${acc}%`;
      overlayAction.textContent = '↻ Play Again';
      overlay.classList.add('is-visible');
      statusEl.textContent = `Finished! Score ${score} pts with ${acc}% accuracy.`;

      UI.showGameResultModal({
        icon: bullseyes > 0 ? '🏆' : '🏹',
        title: reason || 'Archery Round Finished',
        message: `Scored ${score} points (${bullseyes} bullseyes, ${acc}% accuracy) in ${mode.toUpperCase()} mode.`,
        isVictory: score >= 50 || level > 1,
        onPlayAgain: startGame
      });
    }

    function shootArrow() {
      if (state !== 'running' || arrow.active) return;
      if (modeSelect.value !== 'practice' && modeSelect.value !== 'time' && arrowsLeft <= 0) return;

      const rad = (-angleDeg * Math.PI) / 180;
      const speed = launchSpeedFromPower();
      arrow = {
        active: true,
        scored: false,
        x: BOW_X + Math.cos(rad) * 20,
        y: BOW_Y + Math.sin(rad) * 20,
        vx: Math.cos(rad) * speed,
        vy: Math.sin(rad) * speed
      };
      shots += 1;
      if (modeSelect.value !== 'practice' && modeSelect.value !== 'time') {
        arrowsLeft -= 1;
      }
      Audio.shoot();
      updateHud();
    }

    function awardCoinsSafe(amount) {
      if (typeof Storage.addVirtualCoins === 'function') {
        Storage.addVirtualCoins(amount);
      }
    }

    function onArrowComplete(points, hitDy) {
      if (points > 0) {
        hits += 1;
        let bonus = 0;
        if (points === 10) {
          bullseyes += 1;
          bullseyeStreak += 1;
          if (bullseyeStreak > bestBullseyeStreak) bestBullseyeStreak = bullseyeStreak;
          bonus = (bullseyeStreak - 1) * 5;
          awardCoinsSafe(10);
          floatText = { text: bonus > 0 ? `BULLSEYE +${10 + bonus}!` : 'BULLSEYE +10!', y: targetY - 50, color: '#fbbf24', alpha: 1 };
        } else {
          bullseyeStreak = 0;
          if (points >= 8) awardCoinsSafe(4);
          floatText = { text: `+${points} pts`, y: targetY - 45, color: '#38bdf8', alpha: 1 };
        }
        score += points + bonus;
        Audio.arrowHit(points);
        stuckArrows.push({ dy: hitDy });
        if (stuckArrows.length > 6) stuckArrows.shift();
        statusEl.textContent = points === 10
          ? `Bullseye! Streak x${bullseyeStreak}! (+${points + bonus} pts, +10 🪙) — Shoot next arrow!`
          : `Hit ring for +${points} points! Shoot next arrow!`;
      } else {
        bullseyeStreak = 0;
        Audio.miss();
        floatText = { text: 'Miss!', y: targetY - 40, color: '#fb7185', alpha: 1 };
        statusEl.textContent = 'Missed the target — adjust angle/wind and shoot again!';
      }

      if (diffSelect.value === 'hard') rollWind();

      const mode = modeSelect.value;
      if (mode === 'level' && score >= levelTargetScore) {
        level += 1;
        levelTargetScore += 40 + level * 15;
        arrowsLeft += 5;
        stuckArrows = [];
        setupTargetForLevel();
        Audio.powerup();
        statusEl.textContent = `Level ${level} Reached! +5 Bonus Arrows!`;
      } else if ((mode === 'classic' || mode === 'moving' || mode === 'level') && arrowsLeft <= 0) {
        updateHud();
        finishRound(mode === 'level' ? `Reached Level ${level}!` : 'All Arrows Shot!');
        return;
      }
      updateHud();
    }

    function step(dt) {
      const cfg = DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium;
      const shouldMoveTarget = cfg.moving || modeSelect.value === 'moving' || (modeSelect.value === 'level' && level >= 2);
      if (shouldMoveTarget) {
        const speed = (cfg.moveSpeed || 90) + (modeSelect.value === 'level' ? (level - 1) * 18 : 0);
        targetY += targetDir * speed * dt;
        if (targetY < 95) { targetY = 95; targetDir = 1; }
        else if (targetY > 290) { targetY = 290; targetDir = -1; }
      }

      if (modeSelect.value === 'time') {
        timeLeft -= dt;
        if (timeLeft <= 0) {
          timeLeft = 0;
          updateHud();
          finishRound('Time Up!');
          return;
        }
        updateHud();
      }

      if (floatText) {
        floatText.y -= 28 * dt;
        floatText.alpha = Math.max(0, floatText.alpha - 0.9 * dt);
      }

      if (arrow.active) {
        const prevX = arrow.x;
        const prevY = arrow.y;
        arrow.vx += wind * dt;
        arrow.vy += GRAVITY * dt;
        arrow.x += arrow.vx * dt;
        arrow.y += arrow.vy * dt;

        // Plane crossing check against targetX
        if (!arrow.scored && prevX <= targetX && arrow.x >= targetX) {
          const frac = (targetX - prevX) / Math.max(0.0001, arrow.x - prevX);
          const crossY = prevY + (arrow.y - prevY) * frac;
          const pts = scoreTargetHit(crossY, targetY, targetRadius);
          if (pts > 0) {
            arrow.scored = true;
            arrow.active = false;
            onArrowComplete(pts, crossY - targetY);
            return;
          }
        }

        if (arrow.x > W + 40 || arrow.x < -60 || arrow.y > 350 || arrow.y < -420) {
          if (!arrow.scored) {
            arrow.scored = true;
            arrow.active = false;
            onArrowComplete(0, 0);
          } else {
            arrow.active = false;
          }
        }
      }
    }

    function loop(now, token) {
      if (token !== sessionToken || state !== 'running') return;
      if (!lastTs) lastTs = now;
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      step(dt);
      drawRange();
      if (state === 'running') {
        rafId = requestAnimationFrame((nextNow) => loop(nextNow, token));
      }
    }

    function startGame() {
      resetGame();
      sessionToken += 1;
      const myToken = sessionToken;
      state = 'running';
      lastTs = performance.now();
      overlay.classList.remove('is-visible');
      pauseBtn.disabled = false;
      pauseBtn.textContent = '⏸ Pause';
      statusEl.textContent = 'Aim and release to hit the bullseye!';
      rafId = requestAnimationFrame((now) => loop(now, myToken));
    }

    function togglePause() {
      if (state === 'running') {
        stopLoop();
        state = 'paused';
        pauseBtn.textContent = '▶ Resume';
        overlayTitle.textContent = 'Paused';
        overlaySub.textContent = 'Click Resume to continue';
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

    function toCanvasCoords(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / Math.max(1, rect.width)) * W,
        y: ((clientY - rect.top) / Math.max(1, rect.height)) * H
      };
    }

    function updateAimFromPointer(pt) {
      // Pull back horizontally or aim forward intuitively
      const dx = BOW_X - pt.x;
      const dy = pt.y - BOW_Y;
      if (dx > 8) {
        const rawAng = (Math.atan2(dy, dx) * 180) / Math.PI;
        angleDeg = Math.max(-15, Math.min(62, rawAng));
        powerPct = Math.max(25, Math.min(100, (Math.hypot(dx, dy) / 145) * 100));
      } else {
        const fdx = Math.max(20, pt.x - BOW_X);
        const fdy = BOW_Y - pt.y;
        angleDeg = Math.max(-15, Math.min(62, (Math.atan2(fdy, fdx) * 180) / Math.PI));
        powerPct = Math.max(30, Math.min(100, (Math.hypot(fdx, fdy) / 360) * 100));
      }
    }

    canvas.addEventListener('mousedown', (e) => {
      if (state !== 'running' || arrow.active) return;
      dragAiming = true;
      Audio.bowDraw();
      updateAimFromPointer(toCanvasCoords(e.clientX, e.clientY));
    });
    canvas.addEventListener('mousemove', (e) => {
      if (!dragAiming || state !== 'running') return;
      updateAimFromPointer(toCanvasCoords(e.clientX, e.clientY));
    });
    global.addEventListener('mouseup', () => {
      if (!dragAiming) return;
      dragAiming = false;
      shootArrow();
    });

    canvas.addEventListener('touchstart', (e) => {
      if (state !== 'running' || arrow.active || !e.touches.length) return;
      dragAiming = true;
      Audio.bowDraw();
      updateAimFromPointer(toCanvasCoords(e.touches[0].clientX, e.touches[0].clientY));
    }, { passive: true });
    canvas.addEventListener('touchmove', (e) => {
      if (!dragAiming || state !== 'running' || !e.touches.length) return;
      e.preventDefault();
      updateAimFromPointer(toCanvasCoords(e.touches[0].clientX, e.touches[0].clientY));
    }, { passive: false });
    canvas.addEventListener('touchend', () => {
      if (!dragAiming) return;
      dragAiming = false;
      shootArrow();
    }, { passive: true });

    document.addEventListener('keydown', (e) => {
      if (state !== 'running' && state !== 'paused') return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (k === 'arrowup' || k === 'w') angleDeg = Math.min(62, angleDeg + 2);
      else if (k === 'arrowdown' || k === 's') angleDeg = Math.max(-15, angleDeg - 2);
      else if (k === 'arrowright' || k === 'd') powerPct = Math.min(100, powerPct + 4);
      else if (k === 'arrowleft' || k === 'a') powerPct = Math.max(25, powerPct - 4);
      else if (k === ' ') shootArrow();
      else if (k === 'p') togglePause();
    });

    angUpBtn.addEventListener('click', () => { angleDeg = Math.min(62, angleDeg + 3); drawRange(); });
    angDownBtn.addEventListener('click', () => { angleDeg = Math.max(-15, angleDeg - 3); drawRange(); });
    pwrUpBtn.addEventListener('click', () => { powerPct = Math.min(100, powerPct + 6); drawRange(); });
    pwrDownBtn.addEventListener('click', () => { powerPct = Math.max(25, powerPct - 6); drawRange(); });
    shootBtn.addEventListener('click', () => {
      if (state === 'idle' || state === 'ended') startGame();
      else shootArrow();
    });

    skinSelect.addEventListener('change', () => {
      const id = skinSelect.value;
      const meta = BOW_SKINS[id];
      if (!meta) return;
      const res = Storage.unlockArcherySkin(id, meta.cost);
      if (!res.ok) {
        UI.showToast('Not Enough Coins', `Need ${meta.cost} coins (you have ${res.coins}). Earn coins from hits!`, '🪙');
        skinSelect.value = Storage.getAll().archeryGarage.selectedSkin || 'classic-bow';
      } else {
        UI.showToast('Bow Equipped', `${id.replace('-bow', '').toUpperCase()} Bow ready!`, '🏹');
      }
      drawRange();
    });

    startBtn.addEventListener('click', () => { Audio.click(); startGame(); });
    restartBtn.addEventListener('click', () => { Audio.click(); startGame(); });
    pauseBtn.addEventListener('click', () => { Audio.click(); togglePause(); });
    overlayAction.addEventListener('click', () => {
      Audio.click();
      if (state === 'paused') togglePause();
      else startGame();
    });
    modeSelect.addEventListener('change', () => { resetGame(); drawRange(); });
    diffSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('archery-master', diffSelect.value);
      resetGame();
      drawRange();
    });
    envSelect.addEventListener('change', drawRange);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state === 'running') togglePause();
    });
    global.addEventListener('pagehide', stopLoop);

    resetGame();
    drawRange();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.ArcheryLogic = { scoreTargetHit, calculateAccuracy, BOW_SKINS };
})(window);
