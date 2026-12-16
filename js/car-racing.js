/**
 * GameZone — Game 9: Car Racing (HTML5 Canvas)
 * 3-lane endless highway racer with reachable escape-corridor wave generation,
 * uniform lane-safe traffic spacing, virtual coins, Garage unlocks, and Day/Night themes.
 */
(function (global) {
  'use strict';

  const WIDTH = 420;
  const HEIGHT = 560;
  const ROAD_X = 60;
  const ROAD_W = 300;
  const LANE_W = ROAD_W / 3;
  const LANE_CENTERS = [
    ROAD_X + LANE_W * 0.5,
    ROAD_X + LANE_W * 1.5,
    ROAD_X + LANE_W * 2.5
  ];

  const DIFF_CONFIG = {
    easy: { baseSpeed: 230, maxSpeed: 440, minWaveGap: 255 },
    medium: { baseSpeed: 285, maxSpeed: 520, minWaveGap: 225 },
    hard: { baseSpeed: 340, maxSpeed: 610, minWaveGap: 198 }
  };

  const GARAGE_CARS = [
    { id: 'neon-gt', name: 'Neon GT', cost: 0, body: '#00d4ff', accent: '#38bdf8' },
    { id: 'cyber-viper', name: 'Cyber Viper', cost: 100, body: '#a855f7', accent: '#ec4899' },
    { id: 'solar-apex', name: 'Solar Apex', cost: 250, body: '#f59e0b', accent: '#fde047' },
    { id: 'phantom-x', name: 'Phantom X', cost: 500, body: '#10b981', accent: '#34d399' }
  ];

  const TRAFFIC_COLORS = ['#f43f5e', '#fb923c', '#6366f1', '#94a3b8'];

  /**
   * Generates a guaranteed-fair obstacle wave:
   * - At least 1 lane is ALWAYS unobstructed (max 2 blocked lanes).
   * - The open lane is always adjacent to or equal to `prevOpenLane`
   *   so the player never hits an unavoidable 2-lane side-wall trap.
   */
  function generateFairWave(prevOpenLane = 1) {
    const validPrev = [0, 1, 2].includes(prevOpenLane) ? prevOpenLane : 1;
    const reachableOpenLanes = [0, 1, 2].filter((lane) => Math.abs(lane - validPrev) <= 1);
    const openLane = reachableOpenLanes[Math.floor(Math.random() * reachableOpenLanes.length)];

    const otherLanes = [0, 1, 2].filter((lane) => lane !== openLane);
    const blockBoth = Math.random() < 0.55;
    let blocked;
    if (blockBoth) {
      blocked = otherLanes;
    } else {
      blocked = [otherLanes[Math.floor(Math.random() * otherLanes.length)]];
    }

    return { blocked, openLane };
  }

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('car-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const scoreEl = document.getElementById('car-score');
    const highScoreEl = document.getElementById('car-high-score');
    const distEl = document.getElementById('car-distance');
    const coinsEl = document.getElementById('car-coins');
    const statusEl = document.getElementById('car-status');

    const diffSelect = document.getElementById('car-difficulty');
    const envSelect = document.getElementById('car-env');
    const startBtn = document.getElementById('car-start-btn');
    const pauseBtn = document.getElementById('car-pause-btn');
    const restartBtn = document.getElementById('car-restart-btn');
    const garageBtn = document.getElementById('car-garage-btn');
    const garagePanel = document.getElementById('car-garage-panel');
    const garageGrid = document.getElementById('car-garage-grid');
    const garageBadge = document.getElementById('garage-coins-badge');
    const leftBtn = document.getElementById('car-left-btn');
    const rightBtn = document.getElementById('car-right-btn');

    const overlay = document.getElementById('car-overlay');
    const overlayTitle = document.getElementById('car-overlay-title');
    const overlaySub = document.getElementById('car-overlay-sub');
    const overlayAction = document.getElementById('car-overlay-action');

    diffSelect.value = Storage.getGameDifficulty('car-racing');

    let state = 'idle'; // 'idle' | 'running' | 'paused' | 'ended'
    let rafId = null;
    let lastTime = 0;
    let sessionToken = 0;

    let playerLane = 1;
    let playerX = LANE_CENTERS[1];
    const playerY = HEIGHT - 96;
    const carW = 44;
    const carH = 76;

    let obstacles = [];
    let coins = [];
    let score = 0;
    let distance = 0;
    let runCoins = 0;
    let roadOffset = 0;
    let lastOpenLane = 1;

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function getActiveCarMeta() {
      const g = Storage.getGarage();
      return GARAGE_CARS.find((c) => c.id === g.selectedCar) || GARAGE_CARS[0];
    }

    function renderGarage() {
      const g = Storage.getGarage();
      garageBadge.textContent = `🪙 ${g.coins} Virtual Coins`;
      garageGrid.innerHTML = '';

      GARAGE_CARS.forEach((car) => {
        const unlocked = g.unlockedCars.includes(car.id);
        const equipped = g.selectedCar === car.id;

        const card = document.createElement('div');
        card.className = `glass-card garage-card ${equipped ? 'is-equipped' : ''}`;

        const swatch = document.createElement('div');
        swatch.className = 'garage-car-swatch';
        swatch.style.background = `linear-gradient(180deg, ${car.body}, ${car.accent})`;

        const name = document.createElement('strong');
        name.textContent = car.name;

        const price = document.createElement('span');
        price.style.fontSize = '0.82rem';
        price.style.color = 'var(--text-secondary)';
        price.textContent = unlocked ? 'Owned' : `Cost: ${car.cost} coins`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `btn btn--sm ${equipped ? 'btn--secondary' : 'btn--primary'}`;
        if (equipped) {
          btn.textContent = 'Equipped';
          btn.disabled = true;
        } else if (unlocked) {
          btn.textContent = 'Equip';
          btn.addEventListener('click', () => {
            Storage.selectCar(car.id);
            Audio.click();
            renderGarage();
            draw();
          });
        } else {
          btn.textContent = `Unlock (${car.cost})`;
          btn.disabled = g.coins < car.cost;
          btn.addEventListener('click', () => {
            const res = Storage.unlockCar(car.id, car.cost);
            if (res.ok) {
              Audio.powerup();
              UI.showToast('Car Unlocked!', `${car.name} is now equipped in your Garage!`, '🏎️');
              updateHud();
              renderGarage();
              draw();
            }
          });
        }

        card.appendChild(swatch);
        card.appendChild(name);
        card.appendChild(price);
        card.appendChild(btn);
        garageGrid.appendChild(card);
      });
    }

    function updateHud() {
      const diff = diffSelect.value;
      const best = Storage.getAll().highScores['car-racing'][diff] || 0;
      const garage = Storage.getGarage();
      scoreEl.textContent = String(Math.floor(score));
      highScoreEl.textContent = String(Math.max(best, Math.floor(score)));
      distEl.textContent = `${Math.floor(distance)}m`;
      coinsEl.textContent = String(garage.coins);
    }

    function resetRace() {
      playerLane = 1;
      playerX = LANE_CENTERS[1];
      lastOpenLane = 1;
      obstacles = [];
      coins = [];
      score = 0;
      distance = 0;
      runCoins = 0;
      updateHud();
    }

    function spawnWave() {
      const wave = generateFairWave(lastOpenLane);
      lastOpenLane = wave.openLane;
      const spawnY = -85;

      wave.blocked.forEach((lane) => {
        const isCone = Math.random() < 0.25;
        obstacles.push({
          lane,
          x: LANE_CENTERS[lane],
          y: spawnY,
          w: isCone ? 36 : 44,
          h: isCone ? 32 : 74,
          kind: isCone ? 'barrier' : 'car',
          color: TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)]
        });
      });

      if (Math.random() < 0.8) {
        coins.push({
          x: LANE_CENTERS[wave.openLane],
          y: spawnY,
          r: 13
        });
      }
    }

    function startRace() {
      stopLoop();
      sessionToken += 1;
      resetRace();
      state = 'running';
      overlay.classList.remove('is-visible');
      pauseBtn.disabled = false;
      pauseBtn.textContent = '⏸ Pause';
      statusEl.textContent = 'Race started! Dodge traffic & grab coins!';
      Audio.engine();
      lastTime = performance.now();
      const myToken = sessionToken;
      rafId = requestAnimationFrame((now) => tick(now, myToken));
    }

    function endRace() {
      stopLoop();
      state = 'ended';
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pause';
      Audio.crash();
      canvas.parentElement.classList.add('anim-shake');
      setTimeout(() => canvas.parentElement.classList.remove('anim-shake'), 420);

      const finalScore = Math.floor(score);
      const finalDist = Math.floor(distance);
      const diff = diffSelect.value;

      Storage.recordGameResult({
        gameId: 'car-racing',
        outcome: finalDist >= 1000 ? 'win' : 'played',
        difficulty: diff,
        score: finalScore,
        distance: finalDist,
        scoreLabel: `${finalScore} pts (${finalDist}m)`
      });
      updateHud();
      renderGarage();

      overlayTitle.textContent = 'Crash!';
      overlaySub.textContent = `Score: ${finalScore} • Distance: ${finalDist}m • Coins: +${runCoins}`;
      overlayAction.textContent = '↻ Race Again';
      overlay.classList.add('is-visible');
      statusEl.textContent = `Crashed at ${finalDist}m! Collected ${runCoins} coins.`;

      UI.showGameResultModal({
        icon: '🏎️',
        title: 'Race Complete',
        message: `Distance: ${finalDist}m • Score: ${finalScore} pts • Coins Collected: +${runCoins}`,
        isVictory: finalDist >= 1000,
        onPlayAgain: startRace
      });
    }

    function updatePhysics(dt) {
      const cfg = DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium;
      const speed = Math.min(cfg.maxSpeed, cfg.baseSpeed + distance * 0.11);
      // Uniform traffic speed prevents trailing waves from overtaking earlier waves into a 3-lane wall
      const trafficSpeed = speed * 0.88;

      // Snappy lane interpolation clamped strictly inside road boundaries
      const targetX = LANE_CENTERS[playerLane];
      playerX += (targetX - playerX) * Math.min(1, dt * 22);
      playerX = Math.max(ROAD_X + carW / 2 + 4, Math.min(ROAD_X + ROAD_W - carW / 2 - 4, playerX));

      const distStep = (speed * dt) / 10;
      distance += distStep;
      score += distStep * 2;
      roadOffset = (roadOffset + speed * dt) % 64;

      // Distance-based wave spawning: only spawn when the newest wave has cleared minWaveGap
      let minExistingY = Infinity;
      for (let i = 0; i < obstacles.length; i += 1) {
        if (obstacles[i].y < minExistingY) minExistingY = obstacles[i].y;
      }
      if (obstacles.length === 0 || minExistingY >= -85 + cfg.minWaveGap) {
        spawnWave();
      }

      // Update coins & collect
      for (let i = coins.length - 1; i >= 0; i -= 1) {
        const c = coins[i];
        c.y += trafficSpeed * dt;
        if (Math.abs(c.x - playerX) < carW * 0.68 && Math.abs(c.y - playerY) < carH * 0.56) {
          runCoins += 10;
          score += 50;
          Storage.addVirtualCoins(10);
          Audio.powerup();
          coins.splice(i, 1);
          renderGarage();
          continue;
        }
        if (c.y - c.r > HEIGHT + 20) coins.splice(i, 1);
      }

      // Update traffic obstacles & detect collisions
      for (let i = obstacles.length - 1; i >= 0; i -= 1) {
        const ob = obstacles[i];
        ob.y += trafficSpeed * dt;

        const padX = 7;
        const padY = 7;
        const overlapX = Math.abs(ob.x - playerX) < (ob.w + carW) / 2 - padX;
        const overlapY = Math.abs(ob.y - playerY) < (ob.h + carH) / 2 - padY;
        if (overlapX && overlapY) {
          endRace();
          return false;
        }
        if (ob.y - ob.h > HEIGHT + 40) obstacles.splice(i, 1);
      }

      updateHud();
      return true;
    }

    function drawCar(x, y, w, h, bodyColor, accentColor, isPlayer) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-w / 2, -h / 2, w, h, 10);
      else ctx.rect(-w / 2, -h / 2, w, h);
      ctx.fill();

      ctx.fillStyle = accentColor;
      ctx.fillRect(-4, -h / 2 + 4, 8, h - 8);

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-w / 2 + 6, isPlayer ? -14 : 4, w - 12, 18, 4);
      else ctx.rect(-w / 2 + 6, isPlayer ? -14 : 4, w - 12, 18);
      ctx.fill();

      ctx.fillStyle = isPlayer ? '#fef08a' : '#fb7185';
      const lightY = isPlayer ? -h / 2 + 2 : h / 2 - 6;
      ctx.fillRect(-w / 2 + 5, lightY, 8, 4);
      ctx.fillRect(w / 2 - 13, lightY, 8, 4);

      ctx.restore();
    }

    function draw() {
      const isDay = envSelect.value === 'day';

      ctx.fillStyle = isDay ? '#15803d' : '#081021';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      ctx.fillStyle = isDay ? '#334155' : '#111827';
      ctx.fillRect(ROAD_X, 0, ROAD_W, HEIGHT);

      ctx.fillStyle = '#00d4ff';
      ctx.fillRect(ROAD_X - 4, 0, 4, HEIGHT);
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(ROAD_X + ROAD_W, 0, 4, HEIGHT);

      ctx.fillStyle = 'rgba(241, 245, 249, 0.55)';
      for (let y = roadOffset - 64; y < HEIGHT; y += 64) {
        ctx.fillRect(ROAD_X + LANE_W - 2, y, 4, 34);
        ctx.fillRect(ROAD_X + LANE_W * 2 - 2, y, 4, 34);
      }

      coins.forEach((c) => {
        ctx.save();
        ctx.fillStyle = '#fbbf24';
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#78350f';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('$', c.x, c.y + 4);
        ctx.restore();
      });

      obstacles.forEach((ob) => {
        if (ob.kind === 'barrier') {
          ctx.fillStyle = '#f97316';
          ctx.fillRect(ob.x - ob.w / 2, ob.y - ob.h / 2, ob.w, ob.h);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(ob.x - ob.w / 2 + 4, ob.y - 4, ob.w - 8, 8);
        } else {
          drawCar(ob.x, ob.y, ob.w, ob.h, ob.color, '#cbd5e1', false);
        }
      });

      const activeCar = getActiveCarMeta();
      drawCar(playerX, playerY, carW, carH, activeCar.body, activeCar.accent, true);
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

    function steer(delta) {
      if (state !== 'running') return;
      const next = Math.max(0, Math.min(2, playerLane + delta));
      if (next !== playerLane) {
        playerLane = next;
        Audio.move();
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
        statusEl.textContent = 'Race Paused';
      } else if (state === 'paused') {
        overlay.classList.remove('is-visible');
        state = 'running';
        pauseBtn.textContent = '⏸ Pause';
        lastTime = performance.now();
        const myToken = sessionToken;
        rafId = requestAnimationFrame((now) => tick(now, myToken));
      }
    }

    document.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') steer(-1);
      else if (k === 'arrowright' || k === 'd') steer(1);
      else if (k === 'p') {
        if (state === 'running' || state === 'paused') togglePause();
      }
    });

    // Allow tapping/clicking a lane directly on the canvas
    canvas.addEventListener('click', (e) => {
      if (state !== 'running') return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      const cx = ((e.clientX - rect.left) / rect.width) * WIDTH;
      const laneIdx = Math.max(0, Math.min(2, Math.floor((cx - ROAD_X) / LANE_W)));
      if (laneIdx !== playerLane) {
        playerLane = laneIdx;
        Audio.move();
      }
    });

    leftBtn.addEventListener('click', () => steer(-1));
    rightBtn.addEventListener('click', () => steer(1));

    let touchX = 0;
    canvas.addEventListener('touchstart', (e) => {
      if (e.touches.length) touchX = e.touches[0].clientX;
    }, { passive: true });
    canvas.addEventListener('touchend', (e) => {
      if (!e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) >= 24) steer(dx > 0 ? 1 : -1);
    }, { passive: true });

    startBtn.addEventListener('click', () => {
      Audio.click();
      startRace();
    });
    restartBtn.addEventListener('click', () => {
      Audio.click();
      startRace();
    });
    pauseBtn.addEventListener('click', () => {
      Audio.click();
      togglePause();
    });
    overlayAction.addEventListener('click', () => {
      Audio.click();
      if (state === 'paused') togglePause();
      else startRace();
    });
    garageBtn.addEventListener('click', () => {
      Audio.click();
      if (garagePanel && garagePanel.scrollIntoView) {
        garagePanel.scrollIntoView({ behavior: 'smooth' });
      }
    });

    diffSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('car-racing', diffSelect.value);
      stopLoop();
      state = 'idle';
      resetRace();
      draw();
      overlayTitle.textContent = 'Ready to Race?';
      overlayAction.textContent = '▶ Start Race';
      overlay.classList.add('is-visible');
    });

    envSelect.addEventListener('change', draw);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state === 'running') togglePause();
    });

    global.addEventListener('pagehide', stopLoop);

    resetRace();
    renderGarage();
    draw();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.CarRacingLogic = { generateFairWave, GARAGE_CARS };
})(window);
