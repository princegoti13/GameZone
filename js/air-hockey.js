/**
 * GameZone — Game 16: Air Hockey (HTML5 Canvas, 60 FPS sub-stepped physics)
 * Automatically switches to a Vertical rink on portrait phones (P1 bottom vs CPU/P2 top)
 * and a Horizontal rink on desktop/landscape screens (P1 left vs CPU/P2 right).
 */
(function (global) {
  'use strict';

  const HORIZ_W = 680;
  const HORIZ_H = 420;
  const VERT_W = 420;
  const VERT_H = 620;
  const PAD_R = 24;
  const PUCK_R = 14;
  const WIN_GOALS = 7;
  const TIME_ATTACK_SEC = 90;

  const AI_CONFIG = {
    easy: { maxSpeed: 290, reaction: 0.08, attackBias: 0.25 },
    medium: { maxSpeed: 430, reaction: 0.14, attackBias: 0.55 },
    hard: { maxSpeed: 610, reaction: 0.24, attackBias: 0.85 }
  };

  const TABLE_THEMES = {
    'neon-ice': { bg: '#071327', line: 'rgba(0, 212, 255, 0.32)', border: '#00d4ff', goal: '#38bdf8' },
    'midnight-purple': { bg: '#130b29', line: 'rgba(168, 85, 247, 0.34)', border: '#a855f7', goal: '#ec4899' },
    'classic-green': { bg: '#05221a', line: 'rgba(52, 211, 153, 0.34)', border: '#10b981', goal: '#fbbf24' }
  };

  const PADDLE_SKINS = {
    cyber: { p1: '#00d4ff', p2: '#f43f5e' },
    plasma: { p1: '#fbbf24', p2: '#a855f7' },
    emerald: { p1: '#10b981', p2: '#fb923c' }
  };

  function isPortraitPhoneViewport() {
    const w = global.innerWidth || 1024;
    const h = global.innerHeight || 768;
    return w <= 768 && h >= w;
  }

  function clampPaddle(paddle, isPlayer1, vertical = false, boardW = HORIZ_W, boardH = HORIZ_H) {
    if (vertical) {
      const minY = isPlayer1 ? boardH / 2 + PAD_R + 4 : PAD_R + 6;
      const maxY = isPlayer1 ? boardH - PAD_R - 6 : boardH / 2 - PAD_R - 4;
      paddle.x = Math.max(PAD_R + 6, Math.min(boardW - PAD_R - 6, paddle.x));
      paddle.y = Math.max(minY, Math.min(maxY, paddle.y));
    } else {
      const minX = isPlayer1 ? PAD_R + 6 : boardW / 2 + PAD_R + 4;
      const maxX = isPlayer1 ? boardW / 2 - PAD_R - 4 : boardW - PAD_R - 6;
      paddle.x = Math.max(minX, Math.min(maxX, paddle.x));
      paddle.y = Math.max(PAD_R + 6, Math.min(boardH - PAD_R - 6, paddle.y));
    }
    return paddle;
  }

  function resolvePaddlePuckCollision(paddle, puck) {
    const dx = puck.x - paddle.x;
    const dy = puck.y - paddle.y;
    const dist = Math.hypot(dx, dy);
    const minDist = PAD_R + PUCK_R;
    if (dist === 0 || dist >= minDist) return false;

    const nx = dx / dist;
    const ny = dy / dist;
    const overlap = minDist - dist + 0.5;
    puck.x += nx * overlap;
    puck.y += ny * overlap;

    const relVx = puck.vx - paddle.vx;
    const relVy = puck.vy - paddle.vy;
    const sepVel = relVx * nx + relVy * ny;
    if (sepVel < 0) {
      const restitution = 0.92;
      const impulse = -(1 + restitution) * sepVel;
      puck.vx += impulse * nx;
      puck.vy += impulse * ny;
    }
    puck.vx += paddle.vx * 0.25;
    puck.vy += paddle.vy * 0.25;

    const speed = Math.hypot(puck.vx, puck.vy);
    if (speed < 220) {
      puck.vx = nx * 260;
      puck.vy = ny * 260;
    } else if (speed > 860) {
      const scale = 860 / speed;
      puck.vx *= scale;
      puck.vy *= scale;
    }
    return true;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('ah-canvas');
    if (!canvas) return;

    const canvasWrap = canvas.parentElement;
    const ctx = canvas.getContext('2d');
    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const p1LabelEl = document.getElementById('ah-p1-label');
    const p2LabelEl = document.getElementById('ah-p2-label');
    const p1ScoreEl = document.getElementById('ah-p1-score');
    const p2ScoreEl = document.getElementById('ah-p2-score');
    const timerLabelEl = document.getElementById('ah-timer-label');
    const timerEl = document.getElementById('ah-timer');
    const winsEl = document.getElementById('ah-wins');
    const statusEl = document.getElementById('ah-status');

    const modeSelect = document.getElementById('ah-mode');
    const diffSelect = document.getElementById('ah-difficulty');
    const themeSelect = document.getElementById('ah-theme');
    const paddleSelect = document.getElementById('ah-paddle');
    const startBtn = document.getElementById('ah-start-btn');
    const pauseBtn = document.getElementById('ah-pause-btn');
    const restartBtn = document.getElementById('ah-restart-btn');

    const overlay = document.getElementById('ah-overlay');
    const overlayTitle = document.getElementById('ah-overlay-title');
    const overlaySub = document.getElementById('ah-overlay-sub');
    const overlayAction = document.getElementById('ah-overlay-action');

    diffSelect.value = Storage.getGameDifficulty('air-hockey');

    let isVertical = isPortraitPhoneViewport();
    let W = isVertical ? VERT_W : HORIZ_W;
    let H = isVertical ? VERT_H : HORIZ_H;
    let GOAL_SIZE = isVertical ? 152 : 144;

    function syncOrientation(preserveProgress = false) {
      const nextVert = isPortraitPhoneViewport();
      const changed = nextVert !== isVertical;
      isVertical = nextVert;
      W = isVertical ? VERT_W : HORIZ_W;
      H = isVertical ? VERT_H : HORIZ_H;
      GOAL_SIZE = isVertical ? 152 : 144;
      canvas.width = W;
      canvas.height = H;
      if (canvasWrap) canvasWrap.classList.toggle('is-vertical', isVertical);
      if (changed && preserveProgress) {
        resetPositions(true);
      }
      drawTable();
    }

    const keysHeld = new Set();
    let p1 = { x: 110, y: H / 2, vx: 0, vy: 0, targetX: null, targetY: null };
    let p2 = { x: W - 110, y: H / 2, vx: 0, vy: 0, targetX: null, targetY: null };
    let puck = { x: W / 2, y: H / 2, vx: 0, vy: 0 };

    let score1 = 0;
    let score2 = 0;
    let elapsedSec = 0;
    let timeLeft = TIME_ATTACK_SEC;
    let goalFreezeTimer = 0;
    let stuckTimer = 0;
    let goalFlash = 0;
    let state = 'idle'; // 'idle' | 'running' | 'paused' | 'ended'
    let rafId = null;
    let lastTs = 0;
    let sessionToken = 0;
    const activeTouches = new Map();

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function formatClock(sec) {
      const s = Math.max(0, Math.floor(sec));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${m}:${r < 10 ? '0' : ''}${r}`;
    }

    function updateHud() {
      const mode = modeSelect.value;
      const hs = Storage.getAll().highScores['air-hockey'] || { wins: 0 };
      if (p1LabelEl) p1LabelEl.textContent = mode === 'practice' ? 'Goals' : 'Player 1';
      if (p2LabelEl) p2LabelEl.textContent = mode === 'pvp' ? 'Player 2' : (mode === 'practice' ? 'Bot Guard' : 'Computer');
      p1ScoreEl.textContent = String(score1);
      p2ScoreEl.textContent = String(score2);
      if (timerLabelEl) timerLabelEl.textContent = mode === 'time' ? 'Time Left' : 'Elapsed';
      timerEl.textContent = mode === 'time' ? formatClock(timeLeft) : formatClock(elapsedSec);
      winsEl.textContent = String(hs.wins || 0);
    }

    function resetPositions(serveTowardP2) {
      if (isVertical) {
        // Vertical phone: P1 at bottom defending bottom goal, P2/CPU at top
        p1 = { x: W / 2, y: H - 96, vx: 0, vy: 0, targetX: null, targetY: null };
        p2 = { x: W / 2, y: 96, vx: 0, vy: 0, targetX: null, targetY: null };
        puck = {
          x: W / 2,
          y: H / 2 + (serveTowardP2 ? -42 : 42),
          vx: 0,
          vy: 0
        };
      } else {
        // Horizontal web: P1 at left, P2/CPU at right
        p1 = { x: 110, y: H / 2, vx: 0, vy: 0, targetX: null, targetY: null };
        p2 = { x: W - 110, y: H / 2, vx: 0, vy: 0, targetX: null, targetY: null };
        puck = {
          x: W / 2 + (serveTowardP2 ? 40 : -40),
          y: H / 2,
          vx: 0,
          vy: 0
        };
      }
      stuckTimer = 0;
    }

    function resetMatch() {
      stopLoop();
      isVertical = isPortraitPhoneViewport();
      W = isVertical ? VERT_W : HORIZ_W;
      H = isVertical ? VERT_H : HORIZ_H;
      GOAL_SIZE = isVertical ? 152 : 144;
      canvas.width = W;
      canvas.height = H;
      if (canvasWrap) canvasWrap.classList.toggle('is-vertical', isVertical);

      score1 = 0;
      score2 = 0;
      elapsedSec = 0;
      timeLeft = TIME_ATTACK_SEC;
      goalFreezeTimer = 0;
      goalFlash = 0;
      activeTouches.clear();
      resetPositions(true);
      updateHud();
    }

    function drawTable() {
      const theme = TABLE_THEMES[themeSelect.value] || TABLE_THEMES['neon-ice'];
      const skin = PADDLE_SKINS[paddleSelect.value] || PADDLE_SKINS.cyber;

      ctx.fillStyle = theme.bg;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = theme.line;
      ctx.lineWidth = 3;
      ctx.strokeRect(4, 4, W - 8, H - 8);

      // Center line & center circle
      ctx.beginPath();
      if (isVertical) {
        ctx.moveTo(4, H / 2);
        ctx.lineTo(W - 4, H / 2);
      } else {
        ctx.moveTo(W / 2, 4);
        ctx.lineTo(W / 2, H - 4);
      }
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 60, 0, Math.PI * 2);
      ctx.stroke();

      // Goal creases & openings
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      if (isVertical) {
        const gLeft = (W - GOAL_SIZE) / 2;
        ctx.fillRect(gLeft, 0, GOAL_SIZE, 16);
        ctx.fillRect(gLeft, H - 16, GOAL_SIZE, 16);
        ctx.fillStyle = theme.goal;
        ctx.fillRect(gLeft, 0, GOAL_SIZE, 5);
        ctx.fillRect(gLeft, H - 5, GOAL_SIZE, 5);
      } else {
        const gTop = (H - GOAL_SIZE) / 2;
        ctx.fillRect(0, gTop, 16, GOAL_SIZE);
        ctx.fillRect(W - 16, gTop, 16, GOAL_SIZE);
        ctx.fillStyle = theme.goal;
        ctx.fillRect(0, gTop, 5, GOAL_SIZE);
        ctx.fillRect(W - 5, gTop, 5, GOAL_SIZE);
      }

      // Subtle watermark score on each side of the rink
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.font = '900 84px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (isVertical) {
        ctx.fillText(String(score2), W / 2, H * 0.25);
        ctx.fillText(String(score1), W / 2, H * 0.75);
      } else {
        ctx.fillText(String(score1), W * 0.25, H / 2);
        ctx.fillText(String(score2), W * 0.75, H / 2);
      }
      ctx.restore();

      if (goalFlash > 0) {
        ctx.fillStyle = `rgba(251, 191, 36, ${Math.min(0.28, goalFlash * 0.28)})`;
        ctx.fillRect(0, 0, W, H);
      }

      // Mallets
      function drawMallet(m, color) {
        ctx.save();
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(m.x, m.y, PAD_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#f8fafc';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(m.x, m.y, PAD_R * 0.42, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fill();
        ctx.restore();
      }

      drawMallet(p1, skin.p1);
      drawMallet(p2, skin.p2);

      // Puck
      ctx.save();
      ctx.fillStyle = '#fbbf24';
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(puck.x, puck.y, PUCK_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fef3c7';
      ctx.stroke();
      ctx.restore();

      // In-rink Scoreboard Pill (positioned safely away from goal mouths in both orientations)
      ctx.save();
      const boxW = isVertical ? 174 : 246;
      const boxH = 34;
      const bx = isVertical ? W - boxW - 10 : (W - boxW) / 2;
      const by = isVertical ? (H - boxH) / 2 : 10;
      ctx.fillStyle = 'rgba(8, 15, 34, 0.86)';
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 2;
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(bx, by, boxW, boxH, 10);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(bx, by, boxW, boxH);
        ctx.strokeRect(bx, by, boxW, boxH);
      }

      const p2Name = modeSelect.value === 'pvp' ? 'P2' : (modeSelect.value === 'practice' ? 'BOT' : 'CPU');
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = skin.p1;
      ctx.textAlign = 'left';
      ctx.fillText('P1', bx + 11, by + boxH / 2);

      ctx.fillStyle = skin.p2;
      ctx.textAlign = 'right';
      ctx.fillText(p2Name, bx + boxW - 11, by + boxH / 2);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${score1} : ${score2}`, bx + boxW / 2, by + boxH / 2);

      if (modeSelect.value === 'time') {
        ctx.font = 'bold 11px sans-serif';
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(`⏱ ${formatClock(timeLeft)}`, bx + boxW / 2, by + boxH + 12);
      } else if (modeSelect.value !== 'practice') {
        ctx.font = 'bold 11px sans-serif';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(`First to ${WIN_GOALS}`, bx + boxW / 2, by + boxH + 12);
      }

      if (goalFlash > 0.15) {
        ctx.fillStyle = '#fbbf24';
        ctx.font = '900 32px sans-serif';
        ctx.fillText('GOAL!', W / 2, H / 2);
      }
      ctx.restore();
    }

    function finishMatch(reason) {
      stopLoop();
      state = 'ended';
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pause';

      const mode = modeSelect.value;
      const diff = diffSelect.value;
      const p1Won = score1 > score2;
      const isDraw = score1 === score2;
      const scorePoints = Math.max(score1 * 100, (score1 - score2) * 120 + score1 * 80);

      let outcome = 'played';
      if (mode !== 'practice') {
        outcome = p1Won ? 'win' : (isDraw ? 'draw' : 'loss');
      }
      const cleanSheet = mode !== 'practice' && p1Won && score2 === 0;

      if (outcome === 'win') Audio.win();
      else if (outcome === 'draw') Audio.draw();
      else Audio.lose();

      const summary = `${score1} - ${score2} (${reason})`;
      Storage.recordGameResult({
        gameId: 'air-hockey',
        outcome,
        difficulty: diff,
        mode,
        score: scorePoints,
        scoreLabel: summary,
        goalDiff: Math.max(0, score1 - score2),
        cleanSheet
      });
      updateHud();

      const title = mode === 'practice'
        ? 'Practice Complete'
        : (p1Won ? 'Victory!' : (isDraw ? 'Draw Match!' : 'Defeat!'));
      overlayTitle.textContent = title;
      overlaySub.textContent = `Final Score: ${score1} - ${score2} • Time: ${formatClock(elapsedSec)}`;
      overlayAction.textContent = '↻ Play Again';
      overlay.classList.add('is-visible');
      statusEl.textContent = `${title} Final Score: ${score1} - ${score2}`;

      UI.showGameResultModal({
        icon: p1Won ? '🏆' : (isDraw ? '🤝' : '🏒'),
        title,
        message: `${score1} - ${score2} in ${mode.toUpperCase()} (${diff}).`,
        isVictory: outcome === 'win',
        onPlayAgain: startMatch
      });
    }

    function updatePlayerInput(dt) {
      const keySpeed = 480;
      const prev1X = p1.x;
      const prev1Y = p1.y;

      let kx1 = 0;
      let ky1 = 0;
      if (keysHeld.has('a')) kx1 -= 1;
      if (keysHeld.has('d')) kx1 += 1;
      if (keysHeld.has('w')) ky1 -= 1;
      if (keysHeld.has('s')) ky1 += 1;
      const isPvp = modeSelect.value === 'pvp';
      if (!isPvp) {
        if (keysHeld.has('arrowleft')) kx1 -= 1;
        if (keysHeld.has('arrowright')) kx1 += 1;
        if (keysHeld.has('arrowup')) ky1 -= 1;
        if (keysHeld.has('arrowdown')) ky1 += 1;
      }

      if (kx1 !== 0 || ky1 !== 0) {
        p1.targetX = null;
        p1.targetY = null;
        const mag = Math.hypot(kx1, ky1);
        p1.x += (kx1 / mag) * keySpeed * dt;
        p1.y += (ky1 / mag) * keySpeed * dt;
      } else if (p1.targetX !== null && p1.targetY !== null) {
        p1.x += (p1.targetX - p1.x) * Math.min(1, dt * 22);
        p1.y += (p1.targetY - p1.y) * Math.min(1, dt * 22);
      }
      clampPaddle(p1, true, isVertical, W, H);
      p1.vx = (p1.x - prev1X) / Math.max(dt, 0.001);
      p1.vy = (p1.y - prev1Y) / Math.max(dt, 0.001);

      const prev2X = p2.x;
      const prev2Y = p2.y;

      if (isPvp) {
        let kx2 = 0;
        let ky2 = 0;
        if (keysHeld.has('arrowleft')) kx2 -= 1;
        if (keysHeld.has('arrowright')) kx2 += 1;
        if (keysHeld.has('arrowup')) ky2 -= 1;
        if (keysHeld.has('arrowdown')) ky2 += 1;
        if (kx2 !== 0 || ky2 !== 0) {
          p2.targetX = null;
          p2.targetY = null;
          const mag = Math.hypot(kx2, ky2);
          p2.x += (kx2 / mag) * keySpeed * dt;
          p2.y += (ky2 / mag) * keySpeed * dt;
        } else if (p2.targetX !== null && p2.targetY !== null) {
          p2.x += (p2.targetX - p2.x) * Math.min(1, dt * 22);
          p2.y += (p2.targetY - p2.y) * Math.min(1, dt * 22);
        }
      } else {
        const cfg = AI_CONFIG[diffSelect.value] || AI_CONFIG.medium;
        const speedScale = modeSelect.value === 'practice' ? 0.45 : 1;
        let goalX = isVertical ? W / 2 : W - 78;
        let goalY = isVertical ? 76 : H / 2;

        if (isVertical) {
          const puckInTop = puck.y < H / 2 + 12;
          if (puckInTop && modeSelect.value !== 'practice') {
            if (puck.y < p2.y) {
              goalY = 46;
              goalX = puck.x < W / 2 ? Math.min(W - 55, puck.x + 70) : Math.max(55, puck.x - 70);
            } else {
              goalY = Math.min(H / 2 - PAD_R - 12, puck.y - (1 - cfg.attackBias) * 45);
              goalX = puck.x + puck.vx * cfg.reaction;
            }
          } else {
            goalX = W / 2 + (puck.x - W / 2) * 0.55;
          }
        } else {
          const puckInRight = puck.x > W / 2 - 10;
          if (puckInRight && modeSelect.value !== 'practice') {
            if (puck.x > p2.x) {
              goalX = W - 46;
              goalY = puck.y < H / 2 ? Math.min(H - 55, puck.y + 70) : Math.max(55, puck.y - 70);
            } else {
              goalX = Math.max(W / 2 + PAD_R + 12, puck.x + (1 - cfg.attackBias) * 45);
              goalY = puck.y + puck.vy * cfg.reaction;
            }
          } else {
            goalY = H / 2 + (puck.y - H / 2) * 0.55;
          }
        }

        const dx = goalX - p2.x;
        const dy = goalY - p2.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 2) {
          const step = Math.min(dist, cfg.maxSpeed * speedScale * dt);
          p2.x += (dx / dist) * step;
          p2.y += (dy / dist) * step;
        }
      }
      clampPaddle(p2, false, isVertical, W, H);
      p2.vx = (p2.x - prev2X) / Math.max(dt, 0.001);
      p2.vy = (p2.y - prev2Y) / Math.max(dt, 0.001);
    }

    function awardGoal(scorer) {
      if (scorer === 1) score1 += 1;
      else score2 += 1;
      Audio.goal();
      goalFlash = 1;
      goalFreezeTimer = 0.85;
      resetPositions(scorer === 1);
      updateHud();

      if (modeSelect.value !== 'time' && modeSelect.value !== 'practice') {
        if ((scorer === 1 && score1 >= WIN_GOALS) || (scorer === 2 && score2 >= WIN_GOALS)) {
          finishMatch(`${WIN_GOALS} Goals`);
          return;
        }
      }
      statusEl.textContent = scorer === 1
        ? 'GOAL! Player 1 scores!'
        : (modeSelect.value === 'pvp' ? 'Goal! Player 2 scores!' : 'Goal! Computer scores!');
    }

    function stepPhysics(dt) {
      if (goalFlash > 0) goalFlash = Math.max(0, goalFlash - dt * 2.4);

      if (goalFreezeTimer > 0) {
        goalFreezeTimer -= dt;
        return;
      }

      elapsedSec += dt;
      if (modeSelect.value === 'time') {
        timeLeft -= dt;
        if (timeLeft <= 0) {
          timeLeft = 0;
          updateHud();
          finishMatch('Time Up');
          return;
        }
      }

      updatePlayerInput(dt);

      const subSteps = 4;
      const subDt = dt / subSteps;
      let hitPlayed = false;

      for (let s = 0; s < subSteps; s += 1) {
        puck.x += puck.vx * subDt;
        puck.y += puck.vy * subDt;

        const damp = Math.pow(0.993, subDt * 60);
        puck.vx *= damp;
        puck.vy *= damp;

        if (isVertical) {
          // Side walls bounce
          if (puck.x - PUCK_R < 6) {
            puck.x = 6 + PUCK_R;
            puck.vx = Math.abs(puck.vx) * 0.94;
            hitPlayed = true;
          } else if (puck.x + PUCK_R > W - 6) {
            puck.x = W - 6 - PUCK_R;
            puck.vx = -Math.abs(puck.vx) * 0.94;
            hitPlayed = true;
          }

          const gLeft = (W - GOAL_SIZE) / 2;
          const gRight = gLeft + GOAL_SIZE;
          const inGoalMouth = puck.x > gLeft + PUCK_R * 0.35 && puck.x < gRight - PUCK_R * 0.35;

          // Top wall / Top Goal (P1 scores)
          if (puck.y - PUCK_R < 6) {
            if (inGoalMouth) {
              if (puck.y < -PUCK_R * 0.3) {
                awardGoal(1);
                return;
              }
            } else {
              puck.y = 6 + PUCK_R;
              puck.vy = Math.abs(puck.vy) * 0.94;
              hitPlayed = true;
            }
          }
          // Bottom wall / Bottom Goal (P2 scores)
          if (puck.y + PUCK_R > H - 6) {
            if (inGoalMouth) {
              if (puck.y > H + PUCK_R * 0.3) {
                awardGoal(2);
                return;
              }
            } else {
              puck.y = H - 6 - PUCK_R;
              puck.vy = -Math.abs(puck.vy) * 0.94;
              hitPlayed = true;
            }
          }
        } else {
          // Top / bottom wall bounce
          if (puck.y - PUCK_R < 6) {
            puck.y = 6 + PUCK_R;
            puck.vy = Math.abs(puck.vy) * 0.94;
            hitPlayed = true;
          } else if (puck.y + PUCK_R > H - 6) {
            puck.y = H - 6 - PUCK_R;
            puck.vy = -Math.abs(puck.vy) * 0.94;
            hitPlayed = true;
          }

          const gTop = (H - GOAL_SIZE) / 2;
          const gBottom = gTop + GOAL_SIZE;
          const inGoalMouth = puck.y > gTop + PUCK_R * 0.35 && puck.y < gBottom - PUCK_R * 0.35;

          if (puck.x - PUCK_R < 6) {
            if (inGoalMouth) {
              if (puck.x < -PUCK_R * 0.3) {
                awardGoal(2);
                return;
              }
            } else {
              puck.x = 6 + PUCK_R;
              puck.vx = Math.abs(puck.vx) * 0.94;
              hitPlayed = true;
            }
          }
          if (puck.x + PUCK_R > W - 6) {
            if (inGoalMouth) {
              if (puck.x > W + PUCK_R * 0.3) {
                awardGoal(1);
                return;
              }
            } else {
              puck.x = W - 6 - PUCK_R;
              puck.vx = -Math.abs(puck.vx) * 0.94;
              hitPlayed = true;
            }
          }
        }

        if (resolvePaddlePuckCollision(p1, puck)) hitPlayed = true;
        if (resolvePaddlePuckCollision(p2, puck)) hitPlayed = true;
      }

      if (hitPlayed) Audio.hockeyHit();

      const puckSpeed = Math.hypot(puck.vx, puck.vy);
      const nearEdge = puck.x < 55 || puck.x > W - 55 || puck.y < 55 || puck.y > H - 55;
      const nearMid = isVertical ? Math.abs(puck.y - H / 2) < 35 : Math.abs(puck.x - W / 2) < 35;
      if (puckSpeed < 12 && (nearEdge || nearMid)) {
        stuckTimer += dt;
        if (stuckTimer > 2.2) {
          puck.vx = (W / 2 - puck.x) * 2.1 || 140;
          puck.vy = (H / 2 - puck.y) * 2.1 || 140;
          stuckTimer = 0;
        }
      } else {
        stuckTimer = 0;
      }

      updateHud();
    }

    function loop(now, token) {
      if (token !== sessionToken || state !== 'running') return;
      if (!lastTs) lastTs = now;
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      stepPhysics(dt);
      drawTable();
      if (state === 'running') {
        rafId = requestAnimationFrame((nextNow) => loop(nextNow, token));
      }
    }

    function startMatch() {
      resetMatch();
      sessionToken += 1;
      const myToken = sessionToken;
      state = 'running';
      lastTs = performance.now();
      overlay.classList.remove('is-visible');
      pauseBtn.disabled = false;
      pauseBtn.textContent = '⏸ Pause';
      statusEl.textContent = modeSelect.value === 'pvp'
        ? (isVertical ? 'Face Off! P1 Bottom vs P2 Top!' : 'Face Off! P1 Left vs P2 Right!')
        : 'Match Live! First to 7 goals wins!';
      rafId = requestAnimationFrame((now) => loop(now, myToken));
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
        statusEl.textContent = 'Match Paused';
      } else if (state === 'paused') {
        state = 'running';
        lastTs = performance.now();
        pauseBtn.textContent = '⏸ Pause';
        overlay.classList.remove('is-visible');
        statusEl.textContent = 'Resumed!';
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

    function routePointer(pt) {
      if (modeSelect.value === 'pvp') {
        const isP2Half = isVertical ? pt.y < H / 2 : pt.x > W / 2;
        if (isP2Half) { p2.targetX = pt.x; p2.targetY = pt.y; }
        else { p1.targetX = pt.x; p1.targetY = pt.y; }
      } else {
        p1.targetX = pt.x;
        p1.targetY = pt.y;
      }
    }

    canvas.addEventListener('mousemove', (e) => {
      if (state === 'running') routePointer(toCanvasCoords(e.clientX, e.clientY));
    });

    canvas.addEventListener('touchstart', (e) => {
      if (state !== 'running') return;
      Array.from(e.changedTouches).forEach((t) => {
        const pt = toCanvasCoords(t.clientX, t.clientY);
        const side = modeSelect.value === 'pvp' && (isVertical ? pt.y < H / 2 : pt.x > W / 2) ? 'p2' : 'p1';
        activeTouches.set(t.identifier, side);
        if (side === 'p2') { p2.targetX = pt.x; p2.targetY = pt.y; }
        else { p1.targetX = pt.x; p1.targetY = pt.y; }
      });
    }, { passive: true });

    canvas.addEventListener('touchmove', (e) => {
      if (state !== 'running') return;
      e.preventDefault();
      Array.from(e.changedTouches).forEach((t) => {
        const pt = toCanvasCoords(t.clientX, t.clientY);
        const side = activeTouches.get(t.identifier) || (modeSelect.value === 'pvp' && (isVertical ? pt.y < H / 2 : pt.x > W / 2) ? 'p2' : 'p1');
        if (side === 'p2') { p2.targetX = pt.x; p2.targetY = pt.y; }
        else { p1.targetX = pt.x; p1.targetY = pt.y; }
      });
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
      Array.from(e.changedTouches).forEach((t) => activeTouches.delete(t.identifier));
    }, { passive: true });

    document.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && state === 'running') {
        e.preventDefault();
      }
      keysHeld.add(k);
      if (k === 'p' && (state === 'running' || state === 'paused')) togglePause();
    });

    document.addEventListener('keyup', (e) => {
      keysHeld.delete(e.key.toLowerCase());
    });

    startBtn.addEventListener('click', () => { Audio.click(); startMatch(); });
    restartBtn.addEventListener('click', () => { Audio.click(); startMatch(); });
    pauseBtn.addEventListener('click', () => { Audio.click(); togglePause(); });
    overlayAction.addEventListener('click', () => {
      Audio.click();
      if (state === 'paused') togglePause();
      else startMatch();
    });
    diffSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('air-hockey', diffSelect.value);
      if (state !== 'running') resetMatch();
    });
    modeSelect.addEventListener('change', () => { resetMatch(); drawTable(); });
    themeSelect.addEventListener('change', drawTable);
    paddleSelect.addEventListener('change', drawTable);

    global.addEventListener('resize', () => syncOrientation(true));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state === 'running') togglePause();
    });
    global.addEventListener('pagehide', stopLoop);

    resetMatch();
    drawTable();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.AirHockeyLogic = {
    clampPaddle,
    resolvePaddlePuckCollision,
    HORIZ_W,
    HORIZ_H,
    VERT_W,
    VERT_H,
    W: HORIZ_W,
    H: HORIZ_H,
    PAD_R,
    PUCK_R,
    WIN_GOALS
  };
})(window);
