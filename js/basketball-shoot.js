/**
 * GameZone — Game 14: Basketball Shoot (HTML5 Canvas)
 * Gravity trajectories, rim/backboard collisions, downward hoop scoring, Practice/Time/Challenge modes.
 */
(function (global) {
  'use strict';

  const WIDTH = 640;
  const HEIGHT = 440;
  const FLOOR_Y = HEIGHT - 32;
  const GRAVITY = 780;
  const BALL_R = 16;

  const DIFF_CONFIG = {
    easy: { ballX: 165, hoopMoveAmp: 0, hoopMoveSpeed: 0 },
    medium: { ballX: 125, hoopMoveAmp: 28, hoopMoveSpeed: 1.5 },
    hard: { ballX: 90, hoopMoveAmp: 52, hoopMoveSpeed: 2.2 }
  };

  const BALL_SKINS = {
    classic: { fill: '#f97316', seam: '#7c2d12' },
    cyber: { fill: '#00d4ff', seam: '#0f172a' },
    gold: { fill: '#fbbf24', seam: '#78350f' },
    plasma: { fill: '#a855f7', seam: '#fdf4ff' }
  };

  const COURTS = {
    neon: { bgTop: '#091026', bgBot: '#1b143d', floor: '#1e293b' },
    sunset: { bgTop: '#4c1d95', bgBot: '#db2777', floor: '#334155' },
    wood: { bgTop: '#0f172a', bgBot: '#1e293b', floor: '#b45309' }
  };

  function calculateAccuracy(made, missed) {
    const total = made + missed;
    if (total <= 0) return 0;
    return Math.round((made / total) * 100);
  }

  function isDownwardBasket(prevX, prevY, currX, currY, vy, hoopCenterX, hoopY, rimHalfGap) {
    if (vy <= 0) return false;
    if (prevY <= hoopY && currY > hoopY) {
      const avgX = (prevX + currX) / 2;
      return Math.abs(avgX - hoopCenterX) < rimHalfGap;
    }
    return false;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('bbk-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const scoreEl = document.getElementById('bbk-score');
    const highScoreEl = document.getElementById('bbk-high-score');
    const limitLabelEl = document.getElementById('bbk-limit-label');
    const limitValEl = document.getElementById('bbk-limit-val');
    const ratioEl = document.getElementById('bbk-ratio');
    const accEl = document.getElementById('bbk-accuracy');
    const statusEl = document.getElementById('bbk-status');

    const modeSelect = document.getElementById('bbk-mode');
    const diffSelect = document.getElementById('bbk-difficulty');
    const skinSelect = document.getElementById('bbk-skin');
    const courtSelect = document.getElementById('bbk-court');

    const startBtn = document.getElementById('bbk-start-btn');
    const pauseBtn = document.getElementById('bbk-pause-btn');
    const restartBtn = document.getElementById('bbk-restart-btn');
    const angUpBtn = document.getElementById('bbk-ang-up');
    const angDownBtn = document.getElementById('bbk-ang-down');
    const pwrUpBtn = document.getElementById('bbk-pwr-up');
    const pwrDownBtn = document.getElementById('bbk-pwr-down');
    const shootBtn = document.getElementById('bbk-shoot-btn');

    const overlay = document.getElementById('bbk-overlay');
    const overlayTitle = document.getElementById('bbk-overlay-title');
    const overlaySub = document.getElementById('bbk-overlay-sub');
    const overlayAction = document.getElementById('bbk-overlay-action');

    const savedMode = Storage.getGameDifficulty('basketball-shoot');
    if (['practice', 'time', 'challenge'].includes(savedMode)) modeSelect.value = savedMode;

    let state = 'idle'; // 'idle' | 'running' | 'paused' | 'ended'
    let rafId = null;
    let lastTime = 0;
    let sessionToken = 0;

    let score = 0;
    let made = 0;
    let missed = 0;
    let streak = 0;
    let bestStreak = 0;
    let timeLeft = 60;
    let ballsLeft = 10;

    let aimAngleDeg = 52;
    let aimPower = 68;
    let hoopBaseY = 175;
    let hoopY = 175;
    let hoopTime = 0;
    const hoopCenterX = 525;
    const rimHalfGap = 28;
    const boardX = 562;

    let ball = { x: 125, y: FLOOR_Y - 88, vx: 0, vy: 0, active: false, scored: false, lifeTimer: 0 };
    let isDragging = false;
    let dragStart = null;

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function resetBall() {
      const cfg = DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium;
      ball = {
        x: cfg.ballX,
        y: FLOOR_Y - 88,
        vx: 0,
        vy: 0,
        active: false,
        scored: false,
        lifeTimer: 0
      };
    }

    function updateHud() {
      const mode = modeSelect.value;
      const best = Storage.getAll().highScores['basketball-shoot'][mode] || 0;
      scoreEl.textContent = String(score);
      highScoreEl.textContent = String(Math.max(best, score));
      ratioEl.textContent = `${made} / ${missed}`;
      accEl.textContent = `${calculateAccuracy(made, missed)}%`;

      if (mode === 'time') {
        limitLabelEl.textContent = 'Time Left';
        limitValEl.textContent = `${Math.max(0, Math.ceil(timeLeft))}s`;
      } else if (mode === 'challenge') {
        limitLabelEl.textContent = 'Balls Left';
        limitValEl.textContent = String(ballsLeft);
      } else {
        limitLabelEl.textContent = 'Streak';
        limitValEl.textContent = String(streak);
      }
    }

    function resetSession() {
      score = 0;
      made = 0;
      missed = 0;
      streak = 0;
      bestStreak = 0;
      timeLeft = 60;
      ballsLeft = 10;
      hoopTime = 0;
      hoopY = hoopBaseY;
      resetBall();
      updateHud();
    }

    function startSession() {
      stopLoop();
      sessionToken += 1;
      resetSession();
      state = 'running';
      overlay.classList.remove('is-visible');
      pauseBtn.disabled = false;
      pauseBtn.textContent = '⏸ Pause';
      statusEl.textContent = 'Aim & release to sink baskets!';
      lastTime = performance.now();
      const myToken = sessionToken;
      rafId = requestAnimationFrame((now) => tick(now, myToken));
    }

    function finishSession() {
      stopLoop();
      state = 'ended';
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pause';

      const mode = modeSelect.value;
      const acc = calculateAccuracy(made, missed);
      const isWin = made >= 5;
      if (isWin) Audio.win();
      else Audio.lose();

      Storage.recordGameResult({
        gameId: 'basketball-shoot',
        outcome: isWin ? 'win' : 'played',
        difficulty: mode,
        mode,
        score,
        baskets: made,
        bestStreak,
        scoreLabel: `${score} pts (${acc}% acc)`
      });
      updateHud();

      overlayTitle.textContent = 'Game Over';
      overlaySub.textContent = `Score: ${score} • Baskets: ${made} • Accuracy: ${acc}%`;
      overlayAction.textContent = '↻ Play Again';
      overlay.classList.add('is-visible');
      statusEl.textContent = `Finished! Score: ${score} pts (${acc}% accuracy)`;

      UI.showGameResultModal({
        icon: isWin ? '🏆' : '🏀',
        title: 'Basketball Session Complete',
        message: `Mode: ${mode} • Score: ${score} pts • Made: ${made} • Missed: ${missed} • Accuracy: ${acc}% • Best Streak: ${bestStreak}`,
        isVictory: isWin,
        onPlayAgain: startSession
      });
    }

    function shoot() {
      if (state !== 'running' || ball.active) return;
      const rad = (aimAngleDeg * Math.PI) / 180;
      const launchSpeed = 480 + aimPower * 5.6;
      ball.vx = Math.cos(rad) * launchSpeed;
      ball.vy = -Math.sin(rad) * launchSpeed;
      ball.active = true;
      ball.scored = false;
      ball.lifeTimer = 0;
      Audio.shoot();
    }

    function completeShot() {
      if (!ball.scored) {
        missed += 1;
        streak = 0;
        statusEl.textContent = 'Shot missed! Adjust angle or power.';
      }
      if (modeSelect.value === 'challenge') {
        ballsLeft -= 1;
        if (ballsLeft <= 0) {
          updateHud();
          finishSession();
          return;
        }
      }
      resetBall();
      updateHud();
    }

    function collideRimCircle(rx, ry, rimR) {
      const dx = ball.x - rx;
      const dy = ball.y - ry;
      const dist = Math.hypot(dx, dy);
      const minD = BALL_R + rimR;
      if (dist > 0 && dist < minD) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = rx + nx * minD;
        ball.y = ry + ny * minD;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx = (ball.vx - 2 * dot * nx) * 0.72;
          ball.vy = (ball.vy - 2 * dot * ny) * 0.72;
          Audio.bounce();
        }
      }
    }

    function updatePhysics(dt) {
      const cfg = DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium;
      if (modeSelect.value === 'time') {
        timeLeft -= dt;
        if (timeLeft <= 0) {
          timeLeft = 0;
          updateHud();
          finishSession();
          return false;
        }
      }

      if (cfg.hoopMoveAmp > 0) {
        hoopTime += dt * cfg.hoopMoveSpeed;
        hoopY = hoopBaseY + Math.sin(hoopTime) * cfg.hoopMoveAmp;
      } else {
        hoopY = hoopBaseY;
      }

      if (ball.active) {
        const prevX = ball.x;
        const prevY = ball.y;

        ball.vy += GRAVITY * dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        ball.lifeTimer += dt;

        // Backboard bounce
        const boardTop = hoopY - 68;
        const boardBot = hoopY + 24;
        if (
          ball.x + BALL_R >= boardX &&
          ball.x - BALL_R <= boardX + 12 &&
          ball.y + BALL_R >= boardTop &&
          ball.y - BALL_R <= boardBot
        ) {
          ball.x = boardX - BALL_R - 1;
          ball.vx = -Math.abs(ball.vx) * 0.72;
          Audio.bounce();
        }

        // Rim edges
        collideRimCircle(hoopCenterX - rimHalfGap, hoopY, 5);
        collideRimCircle(hoopCenterX + rimHalfGap, hoopY, 5);

        // Score check (strictly downward pass through hoop, once per shot)
        if (
          !ball.scored &&
          isDownwardBasket(prevX, prevY, ball.x, ball.y, ball.vy, hoopCenterX, hoopY, rimHalfGap - 4)
        ) {
          ball.scored = true;
          made += 1;
          streak += 1;
          if (streak > bestStreak) bestStreak = streak;
          const bonus = streak > 1 ? streak - 1 : 0;
          score += 2 + bonus;
          Audio.swish();
          statusEl.textContent = streak > 1 ? `SWISH! +${2 + bonus} pts (${streak} streak!)` : 'SWISH! +2 pts!';

          if (modeSelect.value === 'practice') {
            Storage.recordGameResult({
              gameId: 'basketball-shoot',
              outcome: 'win',
              difficulty: 'practice',
              mode: 'practice',
              score,
              baskets: 1,
              bestStreak,
              allowRapid: true,
              scoreLabel: `${score} pts`
            });
          }
        }

        // Floor bounce
        if (ball.y + BALL_R >= FLOOR_Y) {
          ball.y = FLOOR_Y - BALL_R;
          ball.vy = -Math.abs(ball.vy) * 0.58;
          ball.vx *= 0.85;
          Audio.bounce();
        }

        if (ball.x > WIDTH + 40 || ball.x < -40 || ball.lifeTimer > 3.6 || (ball.scored && ball.y > hoopY + 95)) {
          completeShot();
        }
      }

      updateHud();
      return state === 'running';
    }

    function draw() {
      const court = COURTS[courtSelect.value] || COURTS.neon;
      const grad = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
      grad.addColorStop(0, court.bgTop);
      grad.addColorStop(1, court.bgBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Floor
      ctx.fillStyle = court.floor;
      ctx.fillRect(0, FLOOR_Y, WIDTH, HEIGHT - FLOOR_Y);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, FLOOR_Y);
      ctx.lineTo(WIDTH, FLOOR_Y);
      ctx.stroke();

      // Hoop pole, backboard, net & rim
      ctx.fillStyle = '#475569';
      ctx.fillRect(boardX + 6, hoopY - 20, 12, FLOOR_Y - (hoopY - 20));
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(boardX, hoopY - 68, 10, 92);
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 3;
      ctx.strokeRect(boardX - 1, hoopY - 36, 4, 26);

      // Net
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hoopCenterX - rimHalfGap + 2, hoopY);
      ctx.lineTo(hoopCenterX - 14, hoopY + 38);
      ctx.lineTo(hoopCenterX + 14, hoopY + 38);
      ctx.lineTo(hoopCenterX + rimHalfGap - 2, hoopY);
      ctx.stroke();

      // Rim bar
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hoopCenterX - rimHalfGap, hoopY);
      ctx.lineTo(hoopCenterX + rimHalfGap, hoopY);
      ctx.stroke();

      // Trajectory preview & Angle/Power HUD when ready
      if (!ball.active && state === 'running') {
        const rad = (aimAngleDeg * Math.PI) / 180;
        const speed = 480 + aimPower * 5.6;
        const vx = Math.cos(rad) * speed;
        const vy = -Math.sin(rad) * speed;

        ctx.save();
        ctx.fillStyle = 'rgba(0, 212, 255, 0.78)';
        for (let t = 0.05; t <= 0.75; t += 0.07) {
          const px = ball.x + vx * t;
          const py = ball.y + vy * t + 0.5 * GRAVITY * t * t;
          if (py > FLOOR_Y) break;
          ctx.beginPath();
          ctx.arc(px, py, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Angle: ${Math.round(aimAngleDeg)}°  Power: ${Math.round(aimPower)}%`, 16, 26);
      }

      // Basketball
      const skin = BALL_SKINS[skinSelect.value] || BALL_SKINS.classic;
      ctx.save();
      ctx.translate(ball.x, ball.y);
      ctx.fillStyle = skin.fill;
      ctx.beginPath();
      ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = skin.seam;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-BALL_R, 0);
      ctx.lineTo(BALL_R, 0);
      ctx.moveTo(0, -BALL_R);
      ctx.lineTo(0, BALL_R);
      ctx.stroke();
      ctx.restore();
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

    function updateAimFromDrag(pt) {
      if (!dragStart || !pt) return;
      // Support both drag-back slingshot or drag-toward-hoop naturally
      let dx = dragStart.x - pt.x;
      let dy = pt.y - dragStart.y;
      if (dx < 10 && pt.x > dragStart.x + 10) {
        dx = pt.x - dragStart.x;
        dy = dragStart.y - pt.y;
      }
      const dist = Math.hypot(dx, dy);
      if (dist < 10) return;
      const deg = (Math.atan2(Math.max(12, dy), Math.max(12, dx)) * 180) / Math.PI;
      aimAngleDeg = Math.max(20, Math.min(78, deg));
      aimPower = Math.max(25, Math.min(100, (dist / 160) * 100));
    }

    canvas.addEventListener('mousedown', (e) => {
      if (state !== 'running' || ball.active) return;
      isDragging = true;
      dragStart = clientToCanvas(e.clientX, e.clientY);
    });
    global.addEventListener('mousemove', (e) => {
      if (isDragging) updateAimFromDrag(clientToCanvas(e.clientX, e.clientY));
    });
    global.addEventListener('mouseup', () => {
      if (isDragging) {
        isDragging = false;
        shoot();
      }
    });

    canvas.addEventListener('touchstart', (e) => {
      if (state === 'running' && !ball.active && e.touches.length) {
        isDragging = true;
        dragStart = clientToCanvas(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });
    canvas.addEventListener('touchmove', (e) => {
      if (isDragging && e.touches.length) {
        e.preventDefault();
        updateAimFromDrag(clientToCanvas(e.touches[0].clientX, e.touches[0].clientY));
      }
    }, { passive: false });
    canvas.addEventListener('touchend', () => {
      if (isDragging) {
        isDragging = false;
        shoot();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && state === 'running') {
        e.preventDefault();
      }
      if (k === 'arrowup' || k === 'w') aimAngleDeg = Math.min(78, aimAngleDeg + 3);
      else if (k === 'arrowdown' || k === 's') aimAngleDeg = Math.max(20, aimAngleDeg - 3);
      else if (k === 'arrowright' || k === 'd') aimPower = Math.min(100, aimPower + 4);
      else if (k === 'arrowleft' || k === 'a') aimPower = Math.max(25, aimPower - 4);
      else if (e.code === 'Space' || k === 'enter') shoot();
      else if (k === 'p') {
        if (state === 'running' || state === 'paused') togglePause();
      }
    });

    angUpBtn.addEventListener('click', () => { aimAngleDeg = Math.min(78, aimAngleDeg + 4); });
    angDownBtn.addEventListener('click', () => { aimAngleDeg = Math.max(20, aimAngleDeg - 4); });
    pwrUpBtn.addEventListener('click', () => { aimPower = Math.min(100, aimPower + 6); });
    pwrDownBtn.addEventListener('click', () => { aimPower = Math.max(25, aimPower - 6); });
    shootBtn.addEventListener('click', shoot);

    function togglePause() {
      if (state === 'running') {
        stopLoop();
        state = 'paused';
        pauseBtn.textContent = '▶ Resume';
        overlayTitle.textContent = 'Paused';
        overlaySub.textContent = 'Press Resume to keep shooting';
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
      Storage.setGameDifficulty('basketball-shoot', modeSelect.value);
      stopLoop();
      state = 'idle';
      resetSession();
      draw();
      overlayTitle.textContent = 'Basketball Shoot';
      overlayAction.textContent = '▶ Hit the Court';
      overlay.classList.add('is-visible');
    });

    diffSelect.addEventListener('change', () => {
      stopLoop();
      state = 'idle';
      resetSession();
      draw();
      overlayTitle.textContent = 'Basketball Shoot';
      overlayAction.textContent = '▶ Hit the Court';
      overlay.classList.add('is-visible');
    });

    skinSelect.addEventListener('change', draw);
    courtSelect.addEventListener('change', draw);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state === 'running') togglePause();
    });

    global.addEventListener('pagehide', stopLoop);

    resetSession();
    draw();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.BasketballLogic = { calculateAccuracy, isDownwardBasket };
})(window);
