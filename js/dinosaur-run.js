/**
 * GameZone — Game 12: Dinosaur Run (HTML5 Canvas)
 * Gravity jump (no mid-air multi-jump), ducking, Day/Night cycle, coins & unlockable Dino skins.
 */
(function (global) {
  'use strict';

  const WIDTH = 680;
  const HEIGHT = 280;
  const GROUND_Y = 232;
  const GRAVITY = 1950;
  const JUMP_VEL = -640;

  const DIFF_CONFIG = {
    easy: { baseSpeed: 310, maxSpeed: 600, minGap: 300 },
    medium: { baseSpeed: 370, maxSpeed: 700, minGap: 265 },
    hard: { baseSpeed: 430, maxSpeed: 800, minGap: 235 }
  };

  const DINO_SKINS = [
    { id: 'cyber-rex', name: 'Cyber Rex', cost: 0, body: '#10b981', accent: '#34d399' },
    { id: 'emerald-raptor', name: 'Neon Raptor', cost: 100, body: '#00d4ff', accent: '#38bdf8' },
    { id: 'solar-dino', name: 'Solar Dino', cost: 250, body: '#f59e0b', accent: '#fde047' },
    { id: 'shadow-mecha', name: 'Shadow Mecha', cost: 450, body: '#a855f7', accent: '#ec4899' }
  ];

  function createObstacle(speed) {
    const isFlyer = Math.random() < 0.34;
    if (isFlyer) {
      // Mid-height flyer (requires ducking) or low flyer (jumpable)
      const duckHeight = Math.random() < 0.65;
      return {
        kind: 'flyer',
        x: WIDTH + 30,
        y: duckHeight ? GROUND_Y - 62 : GROUND_Y - 34,
        w: 44,
        h: 26
      };
    }
    const cluster = Math.random() < 0.4;
    const w = cluster ? 44 : 24;
    const h = cluster ? 44 : Math.random() < 0.5 ? 48 : 34;
    return {
      kind: 'cactus',
      x: WIDTH + 30,
      y: GROUND_Y - h,
      w,
      h,
      nextSpacingBonus: Math.min(120, speed * 0.14)
    };
  }

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('dino-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const scoreEl = document.getElementById('dino-score');
    const highScoreEl = document.getElementById('dino-high-score');
    const distEl = document.getElementById('dino-distance');
    const coinsEl = document.getElementById('dino-coins');
    const statusEl = document.getElementById('dino-status');

    const diffSelect = document.getElementById('dino-difficulty');
    const startBtn = document.getElementById('dino-start-btn');
    const pauseBtn = document.getElementById('dino-pause-btn');
    const restartBtn = document.getElementById('dino-restart-btn');
    const jumpBtn = document.getElementById('dino-jump-btn');
    const duckBtn = document.getElementById('dino-duck-btn');
    const skinsGrid = document.getElementById('dino-skins-grid');
    const lockerCoins = document.getElementById('dino-locker-coins');

    const overlay = document.getElementById('dino-overlay');
    const overlayTitle = document.getElementById('dino-overlay-title');
    const overlaySub = document.getElementById('dino-overlay-sub');
    const overlayAction = document.getElementById('dino-overlay-action');

    diffSelect.value = Storage.getGameDifficulty('dinosaur-run');

    let state = 'idle'; // 'idle' | 'running' | 'paused' | 'ended'
    let rafId = null;
    let lastTime = 0;
    let sessionToken = 0;

    let dino = { x: 64, y: GROUND_Y - 48, vy: 0, w: 36, h: 48, grounded: true, ducking: false, legPhase: 0 };
    let obstacles = [];
    let coins = [];
    let score = 0;
    let distance = 0;
    let runCoins = 0;
    let groundOffset = 0;

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function getActiveSkin() {
      const g = Storage.getDinoGarage();
      return DINO_SKINS.find((s) => s.id === g.selectedSkin) || DINO_SKINS[0];
    }

    function renderSkins() {
      const g = Storage.getDinoGarage();
      lockerCoins.textContent = `🪙 ${g.coins} Virtual Coins`;
      skinsGrid.innerHTML = '';

      DINO_SKINS.forEach((skin) => {
        const unlocked = g.unlockedSkins.includes(skin.id);
        const equipped = g.selectedSkin === skin.id;
        const card = document.createElement('div');
        card.className = `glass-card garage-card ${equipped ? 'is-equipped' : ''}`;

        const badge = document.createElement('div');
        badge.style.width = '48px';
        badge.style.height = '48px';
        badge.style.borderRadius = '12px';
        badge.style.background = `linear-gradient(135deg, ${skin.body}, ${skin.accent})`;
        badge.style.display = 'flex';
        badge.style.alignItems = 'center';
        badge.style.justifyContent = 'center';
        badge.style.fontSize = '1.5rem';
        badge.textContent = '🦖';

        const name = document.createElement('strong');
        name.textContent = skin.name;

        const price = document.createElement('span');
        price.style.fontSize = '0.82rem';
        price.style.color = 'var(--text-secondary)';
        price.textContent = unlocked ? 'Owned' : `Cost: ${skin.cost} coins`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `btn btn--sm ${equipped ? 'btn--secondary' : 'btn--primary'}`;
        if (equipped) {
          btn.textContent = 'Equipped';
          btn.disabled = true;
        } else if (unlocked) {
          btn.textContent = 'Equip';
          btn.addEventListener('click', () => {
            Storage.selectDinoSkin(skin.id);
            Audio.click();
            renderSkins();
            draw();
          });
        } else {
          btn.textContent = `Unlock (${skin.cost})`;
          btn.disabled = g.coins < skin.cost;
          btn.addEventListener('click', () => {
            const res = Storage.unlockDinoSkin(skin.id, skin.cost);
            if (res.ok) {
              Audio.powerup();
              UI.showToast('Dino Skin Unlocked!', `${skin.name} is ready to run!`, '🦖');
              updateHud();
              renderSkins();
              draw();
            }
          });
        }

        card.appendChild(badge);
        card.appendChild(name);
        card.appendChild(price);
        card.appendChild(btn);
        skinsGrid.appendChild(card);
      });
    }

    function updateHud() {
      const diff = diffSelect.value;
      const best = Storage.getAll().highScores['dinosaur-run'][diff] || 0;
      const g = Storage.getDinoGarage();
      scoreEl.textContent = String(Math.floor(score));
      highScoreEl.textContent = String(Math.max(best, Math.floor(score)));
      distEl.textContent = `${Math.floor(distance)}m`;
      coinsEl.textContent = String(g.coins);
    }

    function resetRun() {
      dino = { x: 64, y: GROUND_Y - 48, vy: 0, w: 36, h: 48, grounded: true, ducking: false, legPhase: 0 };
      obstacles = [];
      coins = [];
      score = 0;
      distance = 0;
      runCoins = 0;
      updateHud();
    }

    function jump() {
      if (state !== 'running' || !dino.grounded) return;
      dino.grounded = false;
      dino.ducking = false;
      dino.h = 48;
      dino.vy = JUMP_VEL;
      Audio.flap();
    }

    function setDuck(active) {
      if (state !== 'running') return;
      dino.ducking = active;
      if (active && !dino.grounded) {
        dino.vy = Math.max(dino.vy, 420); // Fast fall while airborne
      }
      if (dino.grounded) {
        dino.h = active ? 28 : 48;
        dino.y = GROUND_Y - dino.h;
      }
    }

    function startRun() {
      stopLoop();
      sessionToken += 1;
      resetRun();
      state = 'running';
      overlay.classList.remove('is-visible');
      pauseBtn.disabled = false;
      pauseBtn.textContent = '⏸ Pause';
      statusEl.textContent = 'Running! Jump over cactuses & duck flying drones!';
      lastTime = performance.now();
      const myToken = sessionToken;
      rafId = requestAnimationFrame((now) => tick(now, myToken));
    }

    function endRun() {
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
        gameId: 'dinosaur-run',
        outcome: finalDist >= 500 ? 'win' : 'played',
        difficulty: diff,
        score: finalScore,
        distance: finalDist,
        scoreLabel: `${finalScore} pts (${finalDist}m)`
      });
      updateHud();
      renderSkins();

      overlayTitle.textContent = 'Game Over';
      overlaySub.textContent = `Score: ${finalScore} • Distance: ${finalDist}m • Coins: +${runCoins}`;
      overlayAction.textContent = '↻ Run Again';
      overlay.classList.add('is-visible');
      statusEl.textContent = `Crashed at ${finalDist}m!`;

      UI.showGameResultModal({
        icon: '🦖',
        title: 'Run Complete',
        message: `Distance: ${finalDist}m • Score: ${finalScore} pts • Coins Collected: +${runCoins}`,
        isVictory: finalDist >= 500,
        onPlayAgain: startRun
      });
    }

    function updatePhysics(dt) {
      const cfg = DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium;
      const speed = Math.min(cfg.maxSpeed, cfg.baseSpeed + distance * 0.16);

      // Dino gravity & ground clamping
      if (!dino.grounded) {
        dino.vy += GRAVITY * dt;
        dino.y += dino.vy * dt;
        const targetH = dino.ducking ? 28 : 48;
        dino.h = targetH;
        if (dino.y + dino.h >= GROUND_Y) {
          dino.y = GROUND_Y - dino.h;
          dino.vy = 0;
          dino.grounded = true;
        }
      } else {
        dino.h = dino.ducking ? 28 : 48;
        dino.y = GROUND_Y - dino.h;
      }

      dino.legPhase += dt * (speed / 28);
      groundOffset = (groundOffset + speed * dt) % 40;
      const stepDist = (speed * dt) / 14;
      distance += stepDist;
      score += stepDist * 1.5;

      // Fair distance-based obstacle spawning
      let rightmostX = -Infinity;
      for (let i = 0; i < obstacles.length; i += 1) {
        if (obstacles[i].x + obstacles[i].w > rightmostX) rightmostX = obstacles[i].x + obstacles[i].w;
      }
      if (obstacles.length === 0 || WIDTH - rightmostX >= cfg.minGap) {
        if (Math.random() < 0.08 || obstacles.length === 0) {
          const ob = createObstacle(speed);
          obstacles.push(ob);
          if (Math.random() < 0.65) {
            coins.push({
              x: ob.x + ob.w / 2,
              y: ob.kind === 'cactus' ? ob.y - 44 : GROUND_Y - 22,
              r: 11
            });
          }
        }
      }

      // Coins
      for (let i = coins.length - 1; i >= 0; i -= 1) {
        const c = coins[i];
        c.x -= speed * dt;
        if (
          c.x + c.r > dino.x &&
          c.x - c.r < dino.x + dino.w &&
          c.y + c.r > dino.y &&
          c.y - c.r < dino.y + dino.h
        ) {
          runCoins += 10;
          score += 25;
          Storage.addVirtualCoins(10);
          Audio.powerup();
          coins.splice(i, 1);
          renderSkins();
          continue;
        }
        if (c.x + c.r < -20) coins.splice(i, 1);
      }

      // Obstacles + collision
      const pad = 5;
      for (let i = obstacles.length - 1; i >= 0; i -= 1) {
        const ob = obstacles[i];
        ob.x -= speed * dt;
        const hit =
          dino.x + pad < ob.x + ob.w - pad &&
          dino.x + dino.w - pad > ob.x + pad &&
          dino.y + pad < ob.y + ob.h - pad &&
          dino.y + dino.h - pad > ob.y + pad;
        if (hit) {
          endRun();
          return false;
        }
        if (ob.x + ob.w < -30) obstacles.splice(i, 1);
      }

      updateHud();
      return true;
    }

    function draw() {
      const isNight = Math.floor(distance / 500) % 2 === 1;
      const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      if (isNight) {
        skyGrad.addColorStop(0, '#070b1a');
        skyGrad.addColorStop(1, '#1e1b4b');
      } else {
        skyGrad.addColorStop(0, '#0ea5e9');
        skyGrad.addColorStop(1, '#bae6fd');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Sun or Moon
      ctx.fillStyle = isNight ? '#fef08a' : '#fde047';
      ctx.beginPath();
      ctx.arc(WIDTH - 78, 52, 20, 0, Math.PI * 2);
      ctx.fill();

      // Ground
      ctx.fillStyle = isNight ? '#1e293b' : '#b45309';
      ctx.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);
      ctx.strokeStyle = isNight ? '#38bdf8' : '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.lineTo(WIDTH, GROUND_Y);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      for (let x = -groundOffset; x < WIDTH + 40; x += 40) {
        ctx.fillRect(x, GROUND_Y + 14, 18, 4);
      }

      // Coins
      coins.forEach((c) => {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#78350f';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('$', c.x, c.y + 4);
      });

      // Obstacles
      obstacles.forEach((ob) => {
        if (ob.kind === 'cactus') {
          ctx.fillStyle = '#059669';
          ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
          ctx.fillStyle = '#34d399';
          ctx.fillRect(ob.x + 4, ob.y + 4, ob.w - 8, 6);
        } else {
          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.ellipse(ob.x + ob.w / 2, ob.y + ob.h / 2, ob.w / 2, ob.h / 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fda4af';
          const wingY = Math.sin(dino.legPhase * 1.4) * 5;
          ctx.fillRect(ob.x + 12, ob.y + ob.h / 2 - 4 + wingY, 18, 6);
        }
      });

      // Dinosaur character
      const skin = getActiveSkin();
      ctx.fillStyle = skin.body;
      if (dino.ducking && dino.grounded) {
        ctx.fillRect(dino.x, dino.y + 4, dino.w + 10, dino.h - 4);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(dino.x + dino.w + 2, dino.y + 8, 4, 4);
      } else {
        // Body + head
        ctx.fillRect(dino.x, dino.y + 14, dino.w - 6, dino.h - 20);
        ctx.fillRect(dino.x + 12, dino.y, dino.w - 10, 20);
        // Eye
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(dino.x + dino.w - 6, dino.y + 5, 4, 4);
        // Animated legs
        ctx.fillStyle = skin.accent;
        const legStep = dino.grounded ? Math.sin(dino.legPhase) * 5 : 0;
        ctx.fillRect(dino.x + 6, dino.y + dino.h - 10, 7, 10 + Math.max(0, legStep));
        ctx.fillRect(dino.x + 18, dino.y + dino.h - 10, 7, 10 + Math.max(0, -legStep));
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
      if (e.code === 'Space' || k === 'arrowup' || k === 'w') {
        if (state === 'running') {
          e.preventDefault();
          jump();
        }
      } else if (k === 'arrowdown' || k === 's') {
        if (state === 'running') {
          e.preventDefault();
          setDuck(true);
        }
      } else if (k === 'p') {
        if (state === 'running' || state === 'paused') togglePause();
      }
    });

    document.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowdown' || k === 's') setDuck(false);
    });

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state === 'running') jump();
    });

    jumpBtn.addEventListener('click', () => {
      if (state === 'idle' || state === 'ended') startRun();
      else jump();
    });

    duckBtn.addEventListener('mousedown', () => setDuck(true));
    duckBtn.addEventListener('mouseup', () => setDuck(false));
    duckBtn.addEventListener('mouseleave', () => setDuck(false));
    duckBtn.addEventListener('touchstart', (e) => { e.preventDefault(); setDuck(true); }, { passive: false });
    duckBtn.addEventListener('touchend', () => setDuck(false));

    startBtn.addEventListener('click', () => {
      Audio.click();
      startRun();
    });
    restartBtn.addEventListener('click', () => {
      Audio.click();
      startRun();
    });
    pauseBtn.addEventListener('click', () => {
      Audio.click();
      togglePause();
    });
    overlayAction.addEventListener('click', () => {
      Audio.click();
      if (state === 'paused') togglePause();
      else startRun();
    });

    diffSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('dinosaur-run', diffSelect.value);
      stopLoop();
      state = 'idle';
      resetRun();
      draw();
      overlayTitle.textContent = 'Dinosaur Run';
      overlayAction.textContent = '▶ Start Run';
      overlay.classList.add('is-visible');
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state === 'running') togglePause();
    });

    global.addEventListener('pagehide', stopLoop);

    resetRun();
    renderSkins();
    draw();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.DinoLogic = { createObstacle, DINO_SKINS };
})(window);
