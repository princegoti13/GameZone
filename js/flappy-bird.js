/**
 * GameZone — Game 7: Flappy Bird (Original Canvas Graphics)
 * Frame-rate-independent delta-time physics, Day/Night themes, Bird Skins, Medals.
 */
(function (global) {
  'use strict';

  const WIDTH = 420;
  const HEIGHT = 540;
  const GROUND_H = 64;
  const PIPE_W = 58;

  const DIFF_CONFIG = {
    easy: { gravity: 980, jump: -345, speed: 150, gap: 158, spawnDist: 235 },
    medium: { gravity: 1120, jump: -370, speed: 180, gap: 136, spawnDist: 215 },
    hard: { gravity: 1260, jump: -395, speed: 212, gap: 118, spawnDist: 195 }
  };

  const SKINS = {
    cyber: { body: '#00d4ff', wing: '#bae6fd', belly: '#0284c7' },
    gold: { body: '#fbbf24', wing: '#fef3c7', belly: '#d97706' },
    phoenix: { body: '#ec4899', wing: '#fbcfe8', belly: '#8b5cf6' },
    emerald: { body: '#10b981', wing: '#a7f3d0', belly: '#047857' }
  };

  function getMedal(score) {
    if (score >= 80) return '🏆 Platinum';
    if (score >= 50) return '🥇 Gold';
    if (score >= 25) return '🥈 Silver';
    if (score >= 10) return '🥉 Bronze';
    return '--';
  }

  function createPipe(canvasH = HEIGHT, groundH = GROUND_H, gap = 136) {
    const minTop = 58;
    const maxTop = Math.max(minTop + 20, canvasH - groundH - gap - 58);
    const gapY = minTop + Math.random() * (maxTop - minTop);
    return {
      x: WIDTH + 24,
      w: PIPE_W,
      gapY,
      gap,
      passed: false
    };
  }

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('fb-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const scoreEl = document.getElementById('fb-score');
    const highScoreEl = document.getElementById('fb-high-score');
    const medalEl = document.getElementById('fb-medal');
    const statusEl = document.getElementById('fb-status');

    const diffSelect = document.getElementById('fb-difficulty');
    const skinSelect = document.getElementById('fb-skin');
    const skySelect = document.getElementById('fb-sky');
    const startBtn = document.getElementById('fb-start-btn');
    const pauseBtn = document.getElementById('fb-pause-btn');
    const restartBtn = document.getElementById('fb-restart-btn');
    const flapBtn = document.getElementById('fb-flap-btn');

    const overlay = document.getElementById('fb-overlay');
    const overlayTitle = document.getElementById('fb-overlay-title');
    const overlaySub = document.getElementById('fb-overlay-sub');
    const overlayAction = document.getElementById('fb-overlay-action');

    diffSelect.value = Storage.getGameDifficulty('flappy-bird');

    let state = 'idle'; // 'idle' | 'countdown' | 'running' | 'paused' | 'ended'
    let rafId = null;
    let countdownTimer = null;
    let lastTime = 0;
    let sessionToken = 0;

    let bird = { x: 108, y: 230, vy: 0, r: 15, wingPhase: 0 };
    let pipes = [];
    let score = 0;
    let scrollOffset = 0;
    let distSincePipe = 0;

    function cancelTimers() {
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
      const best = Storage.getAll().highScores['flappy-bird'][diff] || 0;
      scoreEl.textContent = String(score);
      highScoreEl.textContent = String(Math.max(best, score));
      medalEl.textContent = getMedal(score);
    }

    function resetFlightState() {
      bird = { x: 108, y: (HEIGHT - GROUND_H) * 0.46, vy: 0, r: 15, wingPhase: 0 };
      pipes = [];
      score = 0;
      distSincePipe = 120;
      updateHud();
    }

    function flap() {
      if (state !== 'running') return;
      const cfg = DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium;
      bird.vy = cfg.jump;
      Audio.flap();
    }

    function endGame() {
      cancelTimers();
      state = 'ended';
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pause';
      Audio.crash();
      canvas.parentElement.classList.add('anim-shake');
      setTimeout(() => canvas.parentElement.classList.remove('anim-shake'), 420);

      const diff = diffSelect.value;
      const medal = getMedal(score);
      const isWin = score >= 10;

      Storage.recordGameResult({
        gameId: 'flappy-bird',
        outcome: isWin ? 'win' : 'played',
        difficulty: diff,
        score,
        scoreLabel: `${score} pipes (${medal})`
      });
      updateHud();

      overlayTitle.textContent = 'Flight Over!';
      overlaySub.textContent = `Pipes Passed: ${score} • Medal: ${medal}`;
      overlayAction.textContent = '↻ Play Again';
      overlayAction.style.display = '';
      overlay.classList.add('is-visible');
      statusEl.textContent = `Crashed! Score: ${score} pipes.`;

      UI.showGameResultModal({
        icon: isWin ? '🏅' : '🐦',
        title: 'Flight Complete',
        message: `You passed ${score} pipes on ${diff} difficulty! Medal earned: ${medal}.`,
        isVictory: score >= 25,
        onPlayAgain: startCountdown
      });
    }

    function checkCollisions() {
      if (bird.y - bird.r <= 0 || bird.y + bird.r >= HEIGHT - GROUND_H) {
        return true;
      }
      for (let i = 0; i < pipes.length; i += 1) {
        const p = pipes[i];
        const hitX = bird.x + bird.r - 3 > p.x && bird.x - bird.r + 3 < p.x + p.w;
        if (hitX) {
          if (bird.y - bird.r + 3 < p.gapY || bird.y + bird.r - 3 > p.gapY + p.gap) {
            return true;
          }
        }
      }
      return false;
    }

    function updatePhysics(dt) {
      const cfg = DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium;
      const dynamicSpeed = cfg.speed + Math.min(80, score * 1.4);

      bird.vy += cfg.gravity * dt;
      bird.y += bird.vy * dt;
      bird.wingPhase += dt * 14;

      scrollOffset = (scrollOffset + dynamicSpeed * dt) % 48;
      distSincePipe += dynamicSpeed * dt;
      if (distSincePipe >= cfg.spawnDist) {
        distSincePipe = 0;
        pipes.push(createPipe(HEIGHT, GROUND_H, cfg.gap));
      }

      for (let i = pipes.length - 1; i >= 0; i -= 1) {
        const p = pipes[i];
        p.x -= dynamicSpeed * dt;
        if (!p.passed && p.x + p.w < bird.x) {
          p.passed = true;
          score += 1;
          Audio.eat();
          updateHud();
        }
        if (p.x + p.w < -20) {
          pipes.splice(i, 1);
        }
      }

      if (checkCollisions()) {
        endGame();
        return false;
      }
      return true;
    }

    function draw() {
      const isDay = skySelect.value === 'day';

      // Sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT - GROUND_H);
      if (isDay) {
        skyGrad.addColorStop(0, '#38bdf8');
        skyGrad.addColorStop(1, '#bae6fd');
      } else {
        skyGrad.addColorStop(0, '#091026');
        skyGrad.addColorStop(1, '#1e1b4b');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Sun / Moon & Clouds / Stars
      if (isDay) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(340, 74, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        [75, 225].forEach((cx, idx) => {
          const xPos = ((cx - scrollOffset * 0.4 + WIDTH) % (WIDTH + 80)) - 40;
          ctx.beginPath();
          ctx.arc(xPos, 95 + idx * 45, 18, 0, Math.PI * 2);
          ctx.arc(xPos + 18, 95 + idx * 45, 22, 0, Math.PI * 2);
          ctx.arc(xPos + 36, 95 + idx * 45, 16, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(340, 72, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f1632';
        ctx.beginPath();
        ctx.arc(350, 66, 19, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        for (let i = 0; i < 18; i += 1) {
          ctx.fillRect((i * 73) % WIDTH, (i * 47) % (HEIGHT - GROUND_H - 90), 2, 2);
        }
      }

      // Pipes
      pipes.forEach((p) => {
        const pipeGrad = ctx.createLinearGradient(p.x, 0, p.x + p.w, 0);
        pipeGrad.addColorStop(0, '#059669');
        pipeGrad.addColorStop(0.5, '#34d399');
        pipeGrad.addColorStop(1, '#047857');
        ctx.fillStyle = pipeGrad;
        ctx.fillRect(p.x, 0, p.w, p.gapY);
        ctx.fillRect(p.x - 4, p.gapY - 18, p.w + 8, 18);

        const bottomY = p.gapY + p.gap;
        const bottomH = HEIGHT - GROUND_H - bottomY;
        ctx.fillRect(p.x, bottomY, p.w, bottomH);
        ctx.fillRect(p.x - 4, bottomY, p.w + 8, 18);
      });

      // Scrolling Ground
      ctx.fillStyle = isDay ? '#16a34a' : '#065f46';
      ctx.fillRect(0, HEIGHT - GROUND_H, WIDTH, 14);
      ctx.fillStyle = isDay ? '#d97706' : '#1e293b';
      ctx.fillRect(0, HEIGHT - GROUND_H + 14, WIDTH, GROUND_H - 14);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      for (let gx = -scrollOffset; gx < WIDTH + 48; gx += 48) {
        ctx.fillRect(gx, HEIGHT - GROUND_H + 22, 24, 6);
      }

      // Bird
      const skin = SKINS[skinSelect.value] || SKINS.cyber;
      const tilt = Math.max(-0.5, Math.min(1.1, bird.vy / 420));
      ctx.save();
      ctx.translate(bird.x, bird.y);
      ctx.rotate(tilt);

      ctx.fillStyle = skin.body;
      ctx.beginPath();
      ctx.ellipse(0, 0, bird.r + 3, bird.r - 1, 0, 0, Math.PI * 2);
      ctx.fill();

      // Animated wing
      const wingOffset = Math.sin(bird.wingPhase) * 4;
      ctx.fillStyle = skin.wing;
      ctx.beginPath();
      ctx.ellipse(-4, 2 + wingOffset * 0.5, 9, 5, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Eye
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(8, -4, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(9.5, -4, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Beak
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(14, -1);
      ctx.lineTo(24, 3);
      ctx.lineTo(14, 7);
      ctx.closePath();
      ctx.fill();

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

    function startCountdown() {
      cancelTimers();
      sessionToken += 1;
      const myToken = sessionToken;

      resetFlightState();
      draw();
      state = 'countdown';
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pause';

      let count = 3;
      overlayTitle.textContent = String(count);
      overlaySub.textContent = 'Get ready to flap!';
      overlayAction.style.display = 'none';
      overlay.classList.add('is-visible');
      statusEl.textContent = `Takeoff in ${count}...`;
      Audio.countdown(false);

      countdownTimer = setInterval(() => {
        if (myToken !== sessionToken) {
          clearInterval(countdownTimer);
          return;
        }
        count -= 1;
        if (count > 0) {
          overlayTitle.textContent = String(count);
          statusEl.textContent = `Takeoff in ${count}...`;
          Audio.countdown(false);
        } else {
          clearInterval(countdownTimer);
          countdownTimer = null;
          Audio.countdown(true);
          overlay.classList.remove('is-visible');
          overlayAction.style.display = '';
          state = 'running';
          lastTime = performance.now();
          pauseBtn.disabled = false;
          statusEl.textContent = 'Fly! Tap or press Space!';
          flap();
          rafId = requestAnimationFrame((now) => tick(now, myToken));
        }
      }, 600);
    }

    function togglePause() {
      if (state === 'running') {
        cancelTimers();
        state = 'paused';
        pauseBtn.textContent = '▶ Resume';
        overlayTitle.textContent = 'Paused';
        overlaySub.textContent = 'Press P or Resume to keep flying';
        overlayAction.textContent = '▶ Resume';
        overlayAction.style.display = '';
        overlay.classList.add('is-visible');
        statusEl.textContent = 'Game Paused';
      } else if (state === 'paused') {
        overlay.classList.remove('is-visible');
        state = 'running';
        lastTime = performance.now();
        pauseBtn.textContent = '⏸ Pause';
        statusEl.textContent = 'Resumed!';
        const myToken = sessionToken;
        rafId = requestAnimationFrame((now) => tick(now, myToken));
      }
    }

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state === 'running') flap();
    });

    flapBtn.addEventListener('click', () => {
      if (state === 'idle' || state === 'ended') startCountdown();
      else if (state === 'running') flap();
    });

    document.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.code === 'Space' || e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        if (state === 'running' || state === 'countdown') {
          e.preventDefault();
          if (state === 'running') flap();
        }
      } else if (e.key.toLowerCase() === 'p') {
        if (state === 'running' || state === 'paused') togglePause();
      }
    });

    startBtn.addEventListener('click', () => {
      Audio.click();
      startCountdown();
    });

    restartBtn.addEventListener('click', () => {
      Audio.click();
      startCountdown();
    });

    pauseBtn.addEventListener('click', () => {
      Audio.click();
      togglePause();
    });

    overlayAction.addEventListener('click', () => {
      Audio.click();
      if (state === 'paused') togglePause();
      else startCountdown();
    });

    diffSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('flappy-bird', diffSelect.value);
      cancelTimers();
      state = 'idle';
      resetFlightState();
      draw();
      overlayTitle.textContent = 'Ready to Fly?';
      overlayAction.textContent = '▶ Start Flight';
      overlayAction.style.display = '';
      overlay.classList.add('is-visible');
    });

    skinSelect.addEventListener('change', draw);
    skySelect.addEventListener('change', draw);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state === 'running') togglePause();
    });

    global.addEventListener('pagehide', cancelTimers);

    resetFlightState();
    draw();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.FlappyLogic = { getMedal, createPipe };
})(window);
