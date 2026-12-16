/**
 * GameZone — Game 6: Brick Breaker (HTML5 Canvas)
 * Multi-level layouts, multi-hit bricks, 5 power-ups, anti-stuck ball physics, delta-time loop.
 */
(function (global) {
  'use strict';

  const WIDTH = 640;
  const HEIGHT = 440;
  const DIFFICULTY = {
    easy: { ballSpeed: 295, paddleWidth: 118, paddleSpeed: 460 },
    medium: { ballSpeed: 350, paddleWidth: 96, paddleSpeed: 500 },
    hard: { ballSpeed: 420, paddleWidth: 78, paddleSpeed: 540 }
  };

  const BRICK_COLORS = ['#f43f5e', '#f59e0b', '#10b981', '#00d4ff', '#8b5cf6', '#ec4899'];
  const POWERUP_TYPES = [
    { type: 'life', label: '+1 Life', badge: '❤️', color: '#fb7185' },
    { type: 'wide', label: 'Wide Paddle', badge: '↔️', color: '#38bdf8' },
    { type: 'slow', label: 'Slow Ball', badge: '🐢', color: '#34d399' },
    { type: 'multi', label: 'Multi-Ball', badge: '⚡', color: '#fbbf24' },
    { type: 'power', label: 'Power Ball', badge: '🔥', color: '#a855f7' }
  ];

  function createLevelBricks(levelNum) {
    const cols = 9;
    const rows = Math.min(7, 4 + Math.floor((levelNum - 1) / 2));
    const padX = 24;
    const gap = 6;
    const brickW = (WIDTH - padX * 2 - gap * (cols - 1)) / cols;
    const brickH = 22;
    const topOffset = 52;
    const bricks = [];

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        let include = true;
        let hp = 1;
        let indestructible = false;

        const pattern = (levelNum - 1) % 5;
        if (pattern === 1 && (r + c) % 2 === 1 && r > 0) hp = 2;
        if (pattern === 2) {
          const mid = Math.floor(cols / 2);
          if (Math.abs(c - mid) > r + 1) include = false;
          if (r === rows - 1) hp = 2;
        } else if (pattern === 3) {
          if (c === 4) include = false;
          if (r === rows - 1 && (c === 1 || c === 7)) indestructible = true;
          else if (r === 0) hp = 3;
        } else if (pattern === 4) {
          if ((r + c) % 3 === 0) hp = 2;
          if (r === 0 && (c === 2 || c === 6)) indestructible = true;
        } else if (levelNum > 5 && r === 0) {
          hp = 3;
        }

        if (!include) continue;
        bricks.push({
          x: padX + c * (brickW + gap),
          y: topOffset + r * (brickH + gap),
          w: brickW,
          h: brickH,
          hp: indestructible ? 999 : hp,
          maxHp: hp,
          indestructible,
          color: indestructible ? '#64748b' : BRICK_COLORS[r % BRICK_COLORS.length]
        });
      }
    }
    return bricks;
  }

  function circleIntersectsRect(cx, cy, r, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy <= r * r;
  }

  function normalizeBallVelocity(ball, targetSpeed) {
    const mag = Math.hypot(ball.vx, ball.vy) || 1;
    let vx = (ball.vx / mag) * targetSpeed;
    let vy = (ball.vy / mag) * targetSpeed;
    const minVy = targetSpeed * 0.32;
    if (Math.abs(vy) < minVy) {
      vy = (vy >= 0 ? 1 : -1) * minVy;
      const rem = Math.sqrt(Math.max(1, targetSpeed * targetSpeed - vy * vy));
      vx = (vx >= 0 ? 1 : -1) * rem;
    }
    ball.vx = vx;
    ball.vy = vy;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('bb-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const scoreEl = document.getElementById('bb-score');
    const highScoreEl = document.getElementById('bb-high-score');
    const livesEl = document.getElementById('bb-lives');
    const levelEl = document.getElementById('bb-level');
    const statusEl = document.getElementById('bb-status');
    const powerupsEl = document.getElementById('bb-powerups');

    const diffSelect = document.getElementById('bb-difficulty');
    const startBtn = document.getElementById('bb-start-btn');
    const pauseBtn = document.getElementById('bb-pause-btn');
    const restartBtn = document.getElementById('bb-restart-btn');
    const leftBtn = document.getElementById('bb-left-btn');
    const rightBtn = document.getElementById('bb-right-btn');

    const overlay = document.getElementById('bb-overlay');
    const overlayTitle = document.getElementById('bb-overlay-title');
    const overlaySub = document.getElementById('bb-overlay-sub');
    const overlayAction = document.getElementById('bb-overlay-action');

    diffSelect.value = Storage.getGameDifficulty('brick-breaker');

    let state = 'idle'; // 'idle' | 'running' | 'paused' | 'levelclear' | 'ended'
    let rafId = null;
    let lastTime = 0;
    let sessionToken = 0;

    let score = 0;
    let lives = 3;
    let level = 1;
    let levelsClearedThisRun = 0;
    let bricks = [];
    let balls = [];
    let drops = [];
    let particles = [];
    let paddle = { x: WIDTH / 2 - 48, y: HEIGHT - 28, w: 96, h: 14 };
    let timers = { wide: 0, slow: 0, power: 0 };
    const keys = { left: false, right: false };

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function currentBaseSpeed() {
      const cfg = DIFFICULTY[diffSelect.value] || DIFFICULTY.medium;
      const levelBoost = (level - 1) * 24;
      const slowFactor = timers.slow > 0 ? 0.68 : 1;
      return (cfg.ballSpeed + levelBoost) * slowFactor;
    }

    function currentPaddleWidth() {
      const cfg = DIFFICULTY[diffSelect.value] || DIFFICULTY.medium;
      return timers.wide > 0 ? Math.min(180, cfg.paddleWidth * 1.45) : cfg.paddleWidth;
    }

    function spawnBallOnPaddle() {
      const speed = currentBaseSpeed();
      const angle = (Math.random() * 0.6 - 0.3);
      balls = [
        {
          x: paddle.x + paddle.w / 2,
          y: paddle.y - 9,
          r: 8,
          vx: Math.sin(angle) * speed,
          vy: -Math.cos(angle) * speed
        }
      ];
    }

    function updateHud() {
      const diff = diffSelect.value;
      const best = Storage.getAll().highScores['brick-breaker'][diff] || 0;
      scoreEl.textContent = String(score);
      highScoreEl.textContent = String(Math.max(best, score));
      livesEl.textContent = '❤️'.repeat(Math.max(0, lives)) || '0';
      levelEl.textContent = String(level);

      powerupsEl.innerHTML = '';
      if (timers.wide > 0) addPill(`↔️ Wide ${Math.ceil(timers.wide)}s`);
      if (timers.slow > 0) addPill(`🐢 Slow ${Math.ceil(timers.slow)}s`);
      if (timers.power > 0) addPill(`🔥 Power ${Math.ceil(timers.power)}s`);
      if (balls.length > 1) addPill(`⚡ Balls x${balls.length}`);
    }

    function addPill(text) {
      const span = document.createElement('span');
      span.className = 'badge';
      span.textContent = text;
      powerupsEl.appendChild(span);
    }

    function initLevel(lvl) {
      level = lvl;
      timers = { wide: 0, slow: 0, power: 0 };
      paddle.w = currentPaddleWidth();
      paddle.x = (WIDTH - paddle.w) / 2;
      bricks = createLevelBricks(level);
      drops = [];
      particles = [];
      spawnBallOnPaddle();
      updateHud();
    }

    function startNewRun() {
      stopLoop();
      sessionToken += 1;
      score = 0;
      lives = 3;
      levelsClearedThisRun = 0;
      initLevel(1);
      beginPlaying();
    }

    function beginPlaying() {
      state = 'running';
      overlay.classList.remove('is-visible');
      pauseBtn.disabled = false;
      pauseBtn.textContent = '⏸ Pause';
      statusEl.textContent = `Level ${level} — Break all colorful bricks!`;
      lastTime = performance.now();
      const myToken = sessionToken;
      rafId = requestAnimationFrame((now) => tick(now, myToken));
    }

    function finishGame(isVictory) {
      stopLoop();
      state = 'ended';
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pause';

      if (isVictory) Audio.win();
      else Audio.lose();

      const diff = diffSelect.value;
      Storage.recordGameResult({
        gameId: 'brick-breaker',
        outcome: isVictory ? 'win' : 'played',
        difficulty: diff,
        score,
        levelReached: level,
        levelsCleared: levelsClearedThisRun,
        scoreLabel: `${score} pts (Lv ${level})`
      });
      updateHud();

      overlayTitle.textContent = isVictory ? 'Victory!' : 'Game Over';
      overlaySub.textContent = `Score: ${score} pts • Level ${level}`;
      overlayAction.textContent = '↻ Play Again';
      overlay.classList.add('is-visible');
      statusEl.textContent = `Game Over! Final Score: ${score} pts`;

      UI.showGameResultModal({
        icon: isVictory ? '🏆' : '🧱',
        title: isVictory ? 'Champion Brick Breaker!' : 'Game Over',
        message: `You scored ${score} points and reached Level ${level} on ${diff}.`,
        isVictory,
        onPlayAgain: startNewRun
      });
    }

    function handleLevelCleared() {
      stopLoop();
      state = 'levelclear';
      levelsClearedThisRun += 1;
      score += 100 * level;
      Audio.win();
      UI.launchConfetti();

      Storage.recordGameResult({
        gameId: 'brick-breaker',
        outcome: 'win',
        difficulty: diffSelect.value,
        score,
        levelReached: level,
        levelsCleared: 1,
        scoreLabel: `Lv ${level} Clear (${score} pts)`
      });
      updateHud();

      overlayTitle.textContent = `Level ${level} Cleared!`;
      overlaySub.textContent = `Bonus +${100 * level} pts! Ready for Level ${level + 1}?`;
      overlayAction.textContent = `▶ Next Level (${level + 1})`;
      overlay.classList.add('is-visible');
      statusEl.textContent = `Level ${level} complete! Click Next Level to continue.`;
    }

    function applyPowerup(type) {
      Audio.powerup();
      if (type === 'life') {
        lives = Math.min(5, lives + 1);
      } else if (type === 'wide') {
        timers.wide = 10;
        paddle.w = currentPaddleWidth();
        paddle.x = Math.min(WIDTH - paddle.w, Math.max(0, paddle.x));
      } else if (type === 'slow') {
        timers.slow = 9;
        const target = currentBaseSpeed();
        balls.forEach((b) => normalizeBallVelocity(b, target));
      } else if (type === 'power') {
        timers.power = 8;
      } else if (type === 'multi') {
        const ref = balls[0] || { x: paddle.x + paddle.w / 2, y: paddle.y - 10, r: 8 };
        const spd = currentBaseSpeed();
        [-0.45, 0.45].forEach((ang) => {
          if (balls.length < 5) {
            balls.push({
              x: ref.x,
              y: ref.y,
              r: 8,
              vx: Math.sin(ang) * spd,
              vy: -Math.cos(ang) * spd
            });
          }
        });
      }
      updateHud();
    }

    function spawnExplosion(x, y, color) {
      for (let i = 0; i < 7; i += 1) {
        particles.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 180,
          vy: (Math.random() - 0.5) * 180,
          life: 0.4,
          color
        });
      }
    }

    function updatePhysics(dt) {
      const cfg = DIFFICULTY[diffSelect.value] || DIFFICULTY.medium;

      // Power-up countdowns
      ['wide', 'slow', 'power'].forEach((k) => {
        if (timers[k] > 0) {
          timers[k] = Math.max(0, timers[k] - dt);
          if (timers[k] === 0 && k === 'wide') {
            paddle.w = currentPaddleWidth();
            paddle.x = Math.min(WIDTH - paddle.w, paddle.x);
          }
          if (timers[k] === 0 && k === 'slow') {
            const target = currentBaseSpeed();
            balls.forEach((b) => normalizeBallVelocity(b, target));
          }
        }
      });

      // Keyboard paddle movement
      if (keys.left) paddle.x -= cfg.paddleSpeed * dt;
      if (keys.right) paddle.x += cfg.paddleSpeed * dt;
      paddle.x = Math.max(0, Math.min(WIDTH - paddle.w, paddle.x));

      const targetSpeed = currentBaseSpeed();
      const survivors = [];

      for (let bi = 0; bi < balls.length; bi += 1) {
        const b = balls[bi];
        const steps = 2;
        const subDt = dt / steps;
        let lost = false;

        for (let s = 0; s < steps; s += 1) {
          b.x += b.vx * subDt;
          b.y += b.vy * subDt;

          // Wall collisions
          if (b.x - b.r < 0) {
            b.x = b.r;
            b.vx = Math.abs(b.vx);
            Audio.bounce();
          } else if (b.x + b.r > WIDTH) {
            b.x = WIDTH - b.r;
            b.vx = -Math.abs(b.vx);
            Audio.bounce();
          }
          if (b.y - b.r < 0) {
            b.y = b.r;
            b.vy = Math.abs(b.vy);
            Audio.bounce();
          }
          if (b.y - b.r > HEIGHT) {
            lost = true;
            break;
          }

          // Paddle collision
          if (
            b.vy > 0 &&
            b.x + b.r >= paddle.x &&
            b.x - b.r <= paddle.x + paddle.w &&
            b.y + b.r >= paddle.y &&
            b.y - b.r <= paddle.y + paddle.h
          ) {
            const hitRatio = ((b.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2));
            const clamped = Math.max(-0.92, Math.min(0.92, hitRatio));
            const bounceAngle = clamped * (Math.PI / 3);
            b.vx = Math.sin(bounceAngle) * targetSpeed;
            b.vy = -Math.cos(bounceAngle) * targetSpeed;
            b.y = paddle.y - b.r - 0.5;
            Audio.bounce();
          }

          // Brick collisions
          for (let i = bricks.length - 1; i >= 0; i -= 1) {
            const br = bricks[i];
            if (!circleIntersectsRect(b.x, b.y, b.r, br)) continue;

            if (!timers.power || br.indestructible) {
              const overlapLeft = b.x + b.r - br.x;
              const overlapRight = br.x + br.w - (b.x - b.r);
              const overlapTop = b.y + b.r - br.y;
              const overlapBottom = br.y + br.h - (b.y - b.r);
              const minOverlapX = Math.min(overlapLeft, overlapRight);
              const minOverlapY = Math.min(overlapTop, overlapBottom);
              if (minOverlapX < minOverlapY) b.vx = -b.vx;
              else b.vy = -b.vy;
              normalizeBallVelocity(b, targetSpeed);
            }

            if (!br.indestructible) {
              br.hp -= timers.power > 0 ? 3 : 1;
              if (br.hp <= 0) {
                score += 10 * br.maxHp;
                Audio.brickBreak();
                spawnExplosion(br.x + br.w / 2, br.y + br.h / 2, br.color);
                if (Math.random() < 0.24) {
                  const p = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
                  drops.push({
                    x: br.x + br.w / 2,
                    y: br.y + br.h / 2,
                    vy: 145,
                    r: 13,
                    ...p
                  });
                }
                bricks.splice(i, 1);
              } else {
                score += 5;
                Audio.bounce();
              }
            } else {
              Audio.bounce();
            }
            break;
          }
        }

        if (!lost) survivors.push(b);
      }

      balls = survivors;

      // Falling power-ups
      for (let i = drops.length - 1; i >= 0; i -= 1) {
        const d = drops[i];
        d.y += d.vy * dt;
        if (
          d.x + d.r >= paddle.x &&
          d.x - d.r <= paddle.x + paddle.w &&
          d.y + d.r >= paddle.y &&
          d.y - d.r <= paddle.y + paddle.h
        ) {
          applyPowerup(d.type);
          drops.splice(i, 1);
          continue;
        }
        if (d.y - d.r > HEIGHT) drops.splice(i, 1);
      }

      // Particles
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      // Check ball loss
      if (balls.length === 0) {
        lives -= 1;
        Audio.miss();
        if (lives <= 0) {
          updateHud();
          finishGame(false);
          return false;
        }
        spawnBallOnPaddle();
        statusEl.textContent = `Ball lost! ${lives} ${lives === 1 ? 'life' : 'lives'} remaining.`;
      }

      // Check level completion (only breakable bricks count)
      const remainingBreakable = bricks.some((br) => !br.indestructible);
      if (!remainingBreakable) {
        updateHud();
        handleLevelCleared();
        return false;
      }

      updateHud();
      return true;
    }

    function draw() {
      ctx.fillStyle = '#070d1f';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Subtle grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
      ctx.lineWidth = 1;
      for (let x = 40; x < WIDTH; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, HEIGHT);
        ctx.stroke();
      }

      // Bricks
      bricks.forEach((br) => {
        ctx.fillStyle = br.color;
        ctx.globalAlpha = br.indestructible ? 0.9 : 0.55 + 0.45 * (br.hp / br.maxHp);
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(br.x, br.y, br.w, br.h, 5);
        else ctx.rect(br.x, br.y, br.w, br.h);
        ctx.fill();
        ctx.globalAlpha = 1;

        if (br.hp > 1 && !br.indestructible) {
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(br.hp), br.x + br.w / 2, br.y + 15);
        }
      });

      // Power-ups
      drops.forEach((d) => {
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(d.badge, d.x, d.y + 5);
      });

      // Particles
      particles.forEach((p) => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life * 2);
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      });
      ctx.globalAlpha = 1;

      // Paddle
      const pGrad = ctx.createLinearGradient(paddle.x, paddle.y, paddle.x + paddle.w, paddle.y);
      pGrad.addColorStop(0, '#00d4ff');
      pGrad.addColorStop(1, '#8b5cf6');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(paddle.x, paddle.y, paddle.w, paddle.h, 7);
      else ctx.rect(paddle.x, paddle.y, paddle.w, paddle.h);
      ctx.fill();

      // Balls
      balls.forEach((b) => {
        ctx.save();
        ctx.fillStyle = timers.power > 0 ? '#f59e0b' : '#ffffff';
        ctx.shadowColor = timers.power > 0 ? '#f43f5e' : '#00d4ff';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    function tick(now, token) {
      if (token !== sessionToken || state !== 'running') return;
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const keepGoing = updatePhysics(dt);
      draw();
      if (keepGoing) {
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
        beginPlaying();
      }
    }

    function movePaddleClientX(clientX) {
      if (state !== 'running') return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      const scaleX = WIDTH / rect.width;
      const x = (clientX - rect.left) * scaleX - paddle.w / 2;
      paddle.x = Math.max(0, Math.min(WIDTH - paddle.w, x));
    }

    canvas.addEventListener('mousemove', (e) => movePaddleClientX(e.clientX));
    canvas.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length) {
          e.preventDefault();
          movePaddleClientX(e.touches[0].clientX);
        }
      },
      { passive: false }
    );

    document.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keys.left = true;
      else if (k === 'arrowright' || k === 'd') keys.right = true;
      else if (k === 'p') {
        if (state === 'running' || state === 'paused') togglePause();
      }
    });

    document.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keys.left = false;
      else if (k === 'arrowright' || k === 'd') keys.right = false;
    });

    function bindHoldButton(btn, keyName) {
      btn.addEventListener('mousedown', () => { keys[keyName] = true; });
      btn.addEventListener('mouseup', () => { keys[keyName] = false; });
      btn.addEventListener('mouseleave', () => { keys[keyName] = false; });
      btn.addEventListener('touchstart', (e) => { e.preventDefault(); keys[keyName] = true; }, { passive: false });
      btn.addEventListener('touchend', () => { keys[keyName] = false; });
    }
    bindHoldButton(leftBtn, 'left');
    bindHoldButton(rightBtn, 'right');

    startBtn.addEventListener('click', () => {
      Audio.click();
      if (state === 'levelclear') {
        initLevel(level + 1);
        beginPlaying();
      } else {
        startNewRun();
      }
    });

    restartBtn.addEventListener('click', () => {
      Audio.click();
      startNewRun();
    });

    pauseBtn.addEventListener('click', () => {
      Audio.click();
      togglePause();
    });

    overlayAction.addEventListener('click', () => {
      Audio.click();
      if (state === 'paused') togglePause();
      else if (state === 'levelclear') {
        initLevel(level + 1);
        beginPlaying();
      } else startNewRun();
    });

    diffSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('brick-breaker', diffSelect.value);
      stopLoop();
      state = 'idle';
      score = 0;
      lives = 3;
      initLevel(1);
      draw();
      overlayTitle.textContent = 'Brick Breaker';
      overlayAction.textContent = '▶ Start Game';
      overlay.classList.add('is-visible');
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state === 'running') togglePause();
    });

    global.addEventListener('pagehide', stopLoop);

    initLevel(1);
    draw();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.BrickBreakerLogic = {
    createLevelBricks,
    circleIntersectsRect,
    normalizeBallVelocity
  };
})(window);
