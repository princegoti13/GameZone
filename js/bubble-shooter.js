/**
 * GameZone — Game 10: Bubble Shooter (HTML5 Canvas)
 * Staggered hex grid, BFS cluster & floating-drop detection, trajectory bounce preview,
 * Rainbow / Bomb / Color-Changer power-up bubbles.
 */
(function (global) {
  'use strict';

  const WIDTH = 460;
  const HEIGHT = 580;
  const R = 20;
  const DIAM = R * 2;
  const ROW_H = R * Math.sqrt(3);
  const TOP_PAD = 28;
  const LEFT_PAD = 30;
  const DANGER_Y = HEIGHT - 108;
  const SHOOTER_X = WIDTH / 2;
  const SHOOTER_Y = HEIGHT - 42;

  const COLORS = [
    { id: 'red', hex: '#f43f5e', label: 'Red' },
    { id: 'blue', hex: '#00d4ff', label: 'Blue' },
    { id: 'green', hex: '#10b981', label: 'Green' },
    { id: 'purple', hex: '#a855f7', label: 'Purple' },
    { id: 'amber', hex: '#f59e0b', label: 'Gold' },
    { id: 'pink', hex: '#ec4899', label: 'Pink' }
  ];

  const DIFF_CONFIG = {
    easy: { colorCount: 4, missLimit: 6, shotSpeed: 640 },
    medium: { colorCount: 5, missLimit: 5, shotSpeed: 700 },
    hard: { colorCount: 6, missLimit: 4, shotSpeed: 760 }
  };

  function colsForRow(r) {
    return r % 2 === 1 ? 9 : 10;
  }

  function cellCenter(r, c) {
    const xOffset = r % 2 === 1 ? R : 0;
    return {
      x: LEFT_PAD + c * DIAM + xOffset,
      y: TOP_PAD + r * ROW_H
    };
  }

  function getHexNeighbors(r, c) {
    const isOdd = r % 2 === 1;
    const dirs = isOdd
      ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]]
      : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
    const res = [];
    for (let i = 0; i < dirs.length; i += 1) {
      const nr = r + dirs[i][0];
      const nc = c + dirs[i][1];
      if (nr >= 0 && nr < 14 && nc >= 0 && nc < colsForRow(nr)) {
        res.push([nr, nc]);
      }
    }
    return res;
  }

  // BFS for connected matching-color group
  function findConnectedGroupBFS(grid, startR, startC, targetColor) {
    const visited = new Set();
    const queue = [[startR, startC]];
    const group = [];
    visited.add(`${startR},${startC}`);

    while (queue.length > 0) {
      const [r, c] = queue.shift();
      const cell = grid[r] && grid[r][c];
      if (!cell || cell.color !== targetColor) continue;
      group.push([r, c]);

      const neighbors = getHexNeighbors(r, c);
      for (let i = 0; i < neighbors.length; i += 1) {
        const [nr, nc] = neighbors[i];
        const key = `${nr},${nc}`;
        if (!visited.has(key) && grid[nr] && grid[nr][nc] && grid[nr][nc].color === targetColor) {
          visited.add(key);
          queue.push([nr, nc]);
        }
      }
    }
    return group;
  }

  // BFS from top row (row 0) to detect floating disconnected bubbles
  function findFloatingBubblesBFS(grid) {
    const anchored = new Set();
    const queue = [];

    if (grid[0]) {
      for (let c = 0; c < colsForRow(0); c += 1) {
        if (grid[0][c]) {
          anchored.add(`0,${c}`);
          queue.push([0, c]);
        }
      }
    }

    while (queue.length > 0) {
      const [r, c] = queue.shift();
      const neighbors = getHexNeighbors(r, c);
      for (let i = 0; i < neighbors.length; i += 1) {
        const [nr, nc] = neighbors[i];
        const key = `${nr},${nc}`;
        if (!anchored.has(key) && grid[nr] && grid[nr][nc]) {
          anchored.add(key);
          queue.push([nr, nc]);
        }
      }
    }

    const floating = [];
    for (let r = 0; r < grid.length; r += 1) {
      for (let c = 0; c < colsForRow(r); c += 1) {
        if (grid[r][c] && !anchored.has(`${r},${c}`)) {
          floating.push([r, c]);
        }
      }
    }
    return floating;
  }

  function computeTrajectoryPoints(grid, angle) {
    const points = [{ x: SHOOTER_X, y: SHOOTER_Y }];
    let tx = SHOOTER_X;
    let ty = SHOOTER_Y;
    let vx = Math.cos(angle);
    let vy = Math.sin(angle);
    const step = 4;

    for (let i = 0; i < 650; i += 1) {
      tx += vx * step;
      ty += vy * step;

      if (tx - R < 6) {
        tx = 6 + R;
        vx = Math.abs(vx);
        points.push({ x: tx, y: ty });
      } else if (tx + R > WIDTH - 6) {
        tx = WIDTH - 6 - R;
        vx = -Math.abs(vx);
        points.push({ x: tx, y: ty });
      }

      if (ty - R <= TOP_PAD) {
        points.push({ x: tx, y: TOP_PAD + R });
        break;
      }

      let hit = false;
      for (let r = 0; r < grid.length; r += 1) {
        for (let c = 0; c < colsForRow(r); c += 1) {
          if (!grid[r] || !grid[r][c]) continue;
          const pos = cellCenter(r, c);
          if (Math.hypot(tx - pos.x, ty - pos.y) <= DIAM - 3) {
            hit = true;
            break;
          }
        }
        if (hit) break;
      }

      if (hit) {
        points.push({ x: tx, y: ty });
        break;
      }

      if (i % 3 === 0) {
        points.push({ x: tx, y: ty });
      }
    }
    return points;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('bs-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const scoreEl = document.getElementById('bs-score');
    const highScoreEl = document.getElementById('bs-high-score');
    const levelEl = document.getElementById('bs-level');
    const comboEl = document.getElementById('bs-combo');
    const nextLabelEl = document.getElementById('bs-next-label');
    const statusEl = document.getElementById('bs-status');

    const diffSelect = document.getElementById('bs-difficulty');
    const startBtn = document.getElementById('bs-start-btn');
    const pauseBtn = document.getElementById('bs-pause-btn');
    const restartBtn = document.getElementById('bs-restart-btn');
    const aimLeftBtn = document.getElementById('bs-aim-left');
    const aimRightBtn = document.getElementById('bs-aim-right');
    const swapBtn = document.getElementById('bs-swap-btn');
    const shootBtn = document.getElementById('bs-shoot-btn');

    const overlay = document.getElementById('bs-overlay');
    const overlayTitle = document.getElementById('bs-overlay-title');
    const overlaySub = document.getElementById('bs-overlay-sub');
    const overlayAction = document.getElementById('bs-overlay-action');

    diffSelect.value = Storage.getGameDifficulty('bubble-shooter');

    let state = 'idle'; // 'idle' | 'running' | 'paused' | 'levelclear' | 'ended'
    let rafId = null;
    let lastTime = 0;
    let sessionToken = 0;

    let grid = [];
    let level = 1;
    let score = 0;
    let combo = 1;
    let misses = 0;
    let bubblesPoppedRun = 0;
    let shotCount = 0;

    let aimAngle = -Math.PI / 2; // straight up
    let currentBubble = null;
    let nextBubble = null;
    let projectile = null;
    let falling = [];
    let isDraggingTouch = false;

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function createEmptyGrid() {
      return Array.from({ length: 14 }, (_, r) => Array(colsForRow(r)).fill(null));
    }

    function availableColorsInGrid() {
      const present = new Set();
      grid.forEach((row) => row.forEach((cell) => { if (cell) present.add(cell.color); }));
      const cfg = DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium;
      const palette = COLORS.slice(0, cfg.colorCount);
      const filtered = palette.filter((c) => present.has(c.id));
      return filtered.length ? filtered : palette;
    }

    function makeShooterBubble() {
      shotCount += 1;
      const palette = availableColorsInGrid();
      const baseColor = palette[Math.floor(Math.random() * palette.length)];

      // Grant a special power-up bubble periodically
      if (shotCount > 1 && shotCount % 7 === 0) {
        const specials = ['rainbow', 'bomb', 'changer'];
        const sp = specials[Math.floor(Math.random() * specials.length)];
        return { color: baseColor.id, hex: baseColor.hex, special: sp };
      }
      return { color: baseColor.id, hex: baseColor.hex, special: null };
    }

    function populateLevel(lvl) {
      grid = createEmptyGrid();
      const cfg = DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium;
      const count = Math.min(COLORS.length, cfg.colorCount + (lvl >= 3 ? 1 : 0));
      const palette = COLORS.slice(0, count);
      const startRows = Math.min(7, 4 + Math.floor((lvl - 1) / 2));

      for (let r = 0; r < startRows; r += 1) {
        const cols = colsForRow(r);
        for (let c = 0; c < cols; c += 1) {
          if (lvl % 2 === 0 && r === startRows - 1 && c % 2 === 1) continue;
          const clr = palette[(r * 2 + Math.floor(Math.random() * count)) % count];
          grid[r][c] = { color: clr.id, hex: clr.hex };
        }
      }

      misses = 0;
      shotCount = 0;
      projectile = null;
      falling = [];
      currentBubble = makeShooterBubble();
      nextBubble = makeShooterBubble();
      updateHud();
    }

    function specialText(b) {
      if (!b) return '--';
      if (b.special === 'rainbow') return '🌈 Rainbow';
      if (b.special === 'bomb') return '💣 Bomb';
      if (b.special === 'changer') return '🎨 Changer';
      const found = COLORS.find((c) => c.id === b.color);
      return found ? found.label : 'Bubble';
    }

    function updateHud() {
      const diff = diffSelect.value;
      const best = Storage.getAll().highScores['bubble-shooter'][diff] || 0;
      scoreEl.textContent = String(score);
      highScoreEl.textContent = String(Math.max(best, score));
      levelEl.textContent = String(level);
      comboEl.textContent = `x${combo}`;
      nextLabelEl.textContent = specialText(nextBubble);
    }

    function hasGridBubbles() {
      return grid.some((row) => row.some((c) => c !== null));
    }

    function checkDangerLine() {
      for (let r = 0; r < grid.length; r += 1) {
        for (let c = 0; c < colsForRow(r); c += 1) {
          if (grid[r][c]) {
            const pos = cellCenter(r, c);
            if (pos.y + R >= DANGER_Y) return true;
          }
        }
      }
      return false;
    }

    function addCeilingRow() {
      const cfg = DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium;
      const palette = COLORS.slice(0, cfg.colorCount);
      for (let r = grid.length - 1; r >= 1; r -= 1) {
        const cols = colsForRow(r);
        for (let c = 0; c < cols; c += 1) {
          const prevCols = colsForRow(r - 1);
          grid[r][c] = c < prevCols ? grid[r - 1][c] : null;
        }
      }
      for (let c = 0; c < colsForRow(0); c += 1) {
        const clr = palette[Math.floor(Math.random() * palette.length)];
        grid[0][c] = { color: clr.id, hex: clr.hex };
      }
    }

    function findNearestFreeCell(px, py) {
      let best = null;
      let bestDist = Infinity;
      for (let r = 0; r < grid.length; r += 1) {
        for (let c = 0; c < colsForRow(r); c += 1) {
          if (grid[r][c] !== null) continue; // Prevent overlapping bubbles
          const pos = cellCenter(r, c);
          const d = Math.hypot(px - pos.x, py - pos.y);
          if (d < bestDist) {
            bestDist = d;
            best = { r, c };
          }
        }
      }
      return best;
    }

    function snapAndResolve(proj) {
      const slot = findNearestFreeCell(proj.x, proj.y);
      if (!slot) {
        finishGame(false);
        return;
      }

      const { r, c } = slot;
      let poppedCount = 0;

      if (proj.special === 'bomb') {
        Audio.crash();
        const blastCells = [[r, c], ...getHexNeighbors(r, c)];
        blastCells.forEach(([br, bc]) => {
          if (grid[br] && grid[br][bc]) {
            const pos = cellCenter(br, bc);
            falling.push({ x: pos.x, y: pos.y, vx: (Math.random() - 0.5) * 90, vy: -80, hex: grid[br][bc].hex });
            grid[br][bc] = null;
            poppedCount += 1;
          }
        });
      } else if (proj.special === 'changer') {
        grid[r][c] = { color: proj.color, hex: proj.hex };
        getHexNeighbors(r, c).forEach(([nr, nc]) => {
          if (grid[nr] && grid[nr][nc]) {
            grid[nr][nc] = { color: proj.color, hex: proj.hex };
          }
        });
        const group = findConnectedGroupBFS(grid, r, c, proj.color);
        if (group.length >= 3) {
          group.forEach(([gr, gc]) => {
            const pos = cellCenter(gr, gc);
            falling.push({ x: pos.x, y: pos.y, vx: (Math.random() - 0.5) * 60, vy: -50, hex: grid[gr][gc].hex });
            grid[gr][gc] = null;
            poppedCount += 1;
          });
        }
      } else if (proj.special === 'rainbow') {
        // Adopt the color of the largest adjacent matching group
        let bestGroup = [];
        let chosenColor = proj.color;
        let chosenHex = proj.hex;
        const neigh = getHexNeighbors(r, c);
        neigh.forEach(([nr, nc]) => {
          const nb = grid[nr] && grid[nr][nc];
          if (!nb) return;
          const grp = findConnectedGroupBFS(grid, nr, nc, nb.color);
          if (grp.length > bestGroup.length) {
            bestGroup = grp;
            chosenColor = nb.color;
            chosenHex = nb.hex;
          }
        });
        grid[r][c] = { color: chosenColor, hex: chosenHex };
        const fullGroup = findConnectedGroupBFS(grid, r, c, chosenColor);
        if (fullGroup.length >= 3) {
          fullGroup.forEach(([gr, gc]) => {
            const pos = cellCenter(gr, gc);
            falling.push({ x: pos.x, y: pos.y, vx: (Math.random() - 0.5) * 60, vy: -50, hex: grid[gr][gc].hex });
            grid[gr][gc] = null;
            poppedCount += 1;
          });
        }
      } else {
        grid[r][c] = { color: proj.color, hex: proj.hex };
        const group = findConnectedGroupBFS(grid, r, c, proj.color);
        if (group.length >= 3) {
          group.forEach(([gr, gc]) => {
            const pos = cellCenter(gr, gc);
            falling.push({ x: pos.x, y: pos.y, vx: (Math.random() - 0.5) * 60, vy: -50, hex: grid[gr][gc].hex });
            grid[gr][gc] = null;
            poppedCount += 1;
          });
        }
      }

      if (poppedCount > 0) {
        Audio.pop();
        const floaters = findFloatingBubblesBFS(grid);
        floaters.forEach(([fr, fc]) => {
          const pos = cellCenter(fr, fc);
          falling.push({ x: pos.x, y: pos.y, vx: (Math.random() - 0.5) * 50, vy: 20, hex: grid[fr][fc].hex });
          grid[fr][fc] = null;
        });

        const totalRemoved = poppedCount + floaters.length;
        bubblesPoppedRun += totalRemoved;
        score += (poppedCount * 15 + floaters.length * 25) * combo;
        combo = Math.min(8, combo + 1);
        misses = 0;
        statusEl.textContent =
          floaters.length > 0
            ? `Awesome! Popped ${poppedCount} + dropped ${floaters.length} floating bubbles! (x${combo - 1})`
            : `Popped ${poppedCount} bubbles!`;
      } else {
        combo = 1;
        misses += 1;
        Audio.bounce();
        const limit = (DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium).missLimit;
        if (misses >= limit) {
          misses = 0;
          addCeilingRow();
          statusEl.textContent = 'New row dropped! Aim carefully!';
        }
      }

      currentBubble = nextBubble || makeShooterBubble();
      nextBubble = makeShooterBubble();
      updateHud();

      if (!hasGridBubbles()) {
        handleLevelClear();
        return;
      }

      if (checkDangerLine()) {
        finishGame(false);
      }
    }

    function shoot() {
      if (state !== 'running' || projectile !== null || !currentBubble) return;
      const speed = (DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium).shotSpeed;
      projectile = {
        x: SHOOTER_X,
        y: SHOOTER_Y,
        vx: Math.cos(aimAngle) * speed,
        vy: Math.sin(aimAngle) * speed,
        color: currentBubble.color,
        hex: currentBubble.hex,
        special: currentBubble.special
      };
      currentBubble = null;
      Audio.shoot();
    }

    function handleLevelClear() {
      stopLoop();
      state = 'levelclear';
      score += 200 * level;
      Audio.win();
      UI.launchConfetti();

      Storage.recordGameResult({
        gameId: 'bubble-shooter',
        outcome: 'win',
        difficulty: diffSelect.value,
        score,
        levelReached: level,
        bubblesPopped: bubblesPoppedRun,
        scoreLabel: `Lv ${level} Clear (${score} pts)`
      });
      bubblesPoppedRun = 0;
      updateHud();

      overlayTitle.textContent = `Level ${level} Cleared!`;
      overlaySub.textContent = `Bonus +${200 * level} pts! Advance to Level ${level + 1}.`;
      overlayAction.textContent = `▶ Next Level (${level + 1})`;
      overlay.classList.add('is-visible');
      statusEl.textContent = `Level ${level} cleared!`;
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
        gameId: 'bubble-shooter',
        outcome: isVictory ? 'win' : 'played',
        difficulty: diff,
        score,
        levelReached: level,
        bubblesPopped: bubblesPoppedRun,
        scoreLabel: `${score} pts (Lv ${level})`
      });
      bubblesPoppedRun = 0;
      updateHud();

      overlayTitle.textContent = 'Game Over';
      overlaySub.textContent = `Bubbles reached the danger line! Score: ${score}`;
      overlayAction.textContent = '↻ Play Again';
      overlay.classList.add('is-visible');
      statusEl.textContent = `Game Over! Final Score: ${score} pts`;

      UI.showGameResultModal({
        icon: '🫧',
        title: 'Game Over',
        message: `Score: ${score} pts • Level Reached: ${level} on ${diff}.`,
        isVictory: false,
        onPlayAgain: startNewGame
      });
    }

    function startNewGame() {
      stopLoop();
      sessionToken += 1;
      level = 1;
      score = 0;
      combo = 1;
      bubblesPoppedRun = 0;
      populateLevel(1);
      beginLoop();
    }

    function beginLoop() {
      state = 'running';
      overlay.classList.remove('is-visible');
      pauseBtn.disabled = false;
      pauseBtn.textContent = '⏸ Pause';
      statusEl.textContent = `Level ${level} — Match 3+ bubbles!`;
      lastTime = performance.now();
      const myToken = sessionToken;
      rafId = requestAnimationFrame((now) => tick(now, myToken));
    }

    function updatePhysics(dt) {
      // Falling bubbles animation
      for (let i = falling.length - 1; i >= 0; i -= 1) {
        const f = falling[i];
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vy += 650 * dt;
        if (f.y > HEIGHT + 30) falling.splice(i, 1);
      }

      if (!projectile) return true;

      const steps = 3;
      const subDt = dt / steps;
      for (let s = 0; s < steps; s += 1) {
        projectile.x += projectile.vx * subDt;
        projectile.y += projectile.vy * subDt;

        // Bounce off left/right walls
        if (projectile.x - R < 6) {
          projectile.x = 6 + R;
          projectile.vx = Math.abs(projectile.vx);
          Audio.bounce();
        } else if (projectile.x + R > WIDTH - 6) {
          projectile.x = WIDTH - 6 - R;
          projectile.vx = -Math.abs(projectile.vx);
          Audio.bounce();
        }

        // Hit top wall
        if (projectile.y - R <= TOP_PAD) {
          const p = projectile;
          projectile = null;
          snapAndResolve(p);
          return state === 'running';
        }

        // Hit existing bubble
        for (let r = 0; r < grid.length; r += 1) {
          for (let c = 0; c < colsForRow(r); c += 1) {
            if (!grid[r][c]) continue;
            const pos = cellCenter(r, c);
            if (Math.hypot(projectile.x - pos.x, projectile.y - pos.y) <= DIAM - 3) {
              const p = projectile;
              projectile = null;
              snapAndResolve(p);
              return state === 'running';
            }
          }
        }
      }
      return true;
    }

    function drawBubble(x, y, hex, special) {
      ctx.save();
      if (special === 'rainbow') {
        const g = ctx.createLinearGradient(x - R, y - R, x + R, y + R);
        g.addColorStop(0, '#f43f5e');
        g.addColorStop(0.33, '#fbbf24');
        g.addColorStop(0.66, '#10b981');
        g.addColorStop(1, '#00d4ff');
        ctx.fillStyle = g;
      } else if (special === 'bomb') {
        ctx.fillStyle = '#1e293b';
      } else {
        ctx.fillStyle = hex;
      }

      ctx.beginPath();
      ctx.arc(x, y, R - 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Gloss highlight
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.arc(x - 6, y - 6, R * 0.28, 0, Math.PI * 2);
      ctx.fill();

      if (special) {
        ctx.font = '16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(special === 'rainbow' ? '🌈' : special === 'bomb' ? '💣' : '🎨', x, y + 6);
      }
      ctx.restore();
    }

    function drawTrajectory() {
      const points = computeTrajectoryPoints(grid, aimAngle);
      if (points.length < 2) return;

      ctx.save();
      ctx.strokeStyle = 'rgba(0, 212, 255, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i += 1) {
        ctx.lineTo(points[i].x, points[i].y);
      }
      ctx.stroke();

      // Target indicator ring where the bubble will touch
      const end = points[points.length - 1];
      ctx.setLineDash([]);
      ctx.strokeStyle = currentBubble ? currentBubble.hex : '#00d4ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(end.x, end.y, R - 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    function draw() {
      ctx.fillStyle = '#080e22';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Danger line
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(0, DANGER_Y);
      ctx.lineTo(WIDTH, DANGER_Y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Grid bubbles
      for (let r = 0; r < grid.length; r += 1) {
        for (let c = 0; c < colsForRow(r); c += 1) {
          const cell = grid[r][c];
          if (!cell) continue;
          const pos = cellCenter(r, c);
          drawBubble(pos.x, pos.y, cell.hex, null);
        }
      }

      // Falling bubbles
      falling.forEach((f) => drawBubble(f.x, f.y, f.hex, null));

      // Trajectory & Cannon
      if (state === 'running') drawTrajectory();

      // Next bubble preview near bottom-left (clickable/tappable to swap)
      if (nextBubble) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('NEXT (SWAP)', 54, SHOOTER_Y - 27);
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 212, 255, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(54, SHOOTER_Y, R + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        drawBubble(54, SHOOTER_Y, nextBubble.hex, nextBubble.special);
      }

      // Cannon base
      ctx.save();
      ctx.translate(SHOOTER_X, SHOOTER_Y);
      ctx.rotate(aimAngle + Math.PI / 2);
      ctx.fillStyle = '#334155';
      ctx.fillRect(-10, -40, 20, 40);
      ctx.restore();

      if (currentBubble) {
        drawBubble(SHOOTER_X, SHOOTER_Y, currentBubble.hex, currentBubble.special);
      }

      if (projectile) {
        drawBubble(projectile.x, projectile.y, projectile.hex, projectile.special);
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

    function clientToCanvasPoint(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return {
        cx: ((clientX - rect.left) / rect.width) * WIDTH,
        cy: ((clientY - rect.top) / rect.height) * HEIGHT
      };
    }

    function isPointOnNextBubble(pt) {
      return pt && Math.hypot(pt.cx - 54, pt.cy - SHOOTER_Y) <= R + 12;
    }

    function swapBubbles() {
      if (state !== 'running' || projectile !== null || !currentBubble || !nextBubble) return;
      const temp = currentBubble;
      currentBubble = nextBubble;
      nextBubble = temp;
      Audio.click();
      updateHud();
    }

    function aimAtClientPoint(clientX, clientY) {
      const pt = clientToCanvasPoint(clientX, clientY);
      if (!pt) return;
      const raw = Math.atan2(pt.cy - SHOOTER_Y, pt.cx - SHOOTER_X);
      // Clamp between -165 deg and -15 deg so shots always go upward
      aimAngle = Math.max(-Math.PI + 0.24, Math.min(-0.24, raw));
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
        beginLoop();
      }
    }

    canvas.addEventListener('mousemove', (e) => {
      if (state === 'running') {
        const pt = clientToCanvasPoint(e.clientX, e.clientY);
        canvas.style.cursor = isPointOnNextBubble(pt) ? 'pointer' : 'crosshair';
        if (!isPointOnNextBubble(pt)) aimAtClientPoint(e.clientX, e.clientY);
      }
    });
    canvas.addEventListener('click', (e) => {
      if (state !== 'running') return;
      const pt = clientToCanvasPoint(e.clientX, e.clientY);
      if (isPointOnNextBubble(pt)) {
        swapBubbles();
        return;
      }
      aimAtClientPoint(e.clientX, e.clientY);
      shoot();
    });

    canvas.addEventListener('touchstart', (e) => {
      if (state === 'running' && e.touches.length) {
        const pt = clientToCanvasPoint(e.touches[0].clientX, e.touches[0].clientY);
        if (isPointOnNextBubble(pt)) {
          isDraggingTouch = false;
          swapBubbles();
          return;
        }
        isDraggingTouch = true;
        aimAtClientPoint(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });
    canvas.addEventListener('touchmove', (e) => {
      if (state === 'running' && isDraggingTouch && e.touches.length) {
        e.preventDefault();
        aimAtClientPoint(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: false });
    canvas.addEventListener('touchend', () => {
      if (state === 'running' && isDraggingTouch) {
        isDraggingTouch = false;
        shoot();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') {
        aimAngle = Math.max(-Math.PI + 0.24, aimAngle - 0.08);
      } else if (k === 'arrowright' || k === 'd') {
        aimAngle = Math.min(-0.24, aimAngle + 0.08);
      } else if (e.code === 'Space' || k === 'arrowup' || k === 'enter') {
        if (state === 'running') {
          e.preventDefault();
          shoot();
        }
      } else if (k === 's' || k === 'c') {
        swapBubbles();
      } else if (k === 'p') {
        if (state === 'running' || state === 'paused') togglePause();
      }
    });

    aimLeftBtn.addEventListener('click', () => {
      aimAngle = Math.max(-Math.PI + 0.24, aimAngle - 0.12);
    });
    aimRightBtn.addEventListener('click', () => {
      aimAngle = Math.min(-0.24, aimAngle + 0.12);
    });
    if (swapBtn) swapBtn.addEventListener('click', swapBubbles);
    shootBtn.addEventListener('click', shoot);

    startBtn.addEventListener('click', () => {
      Audio.click();
      if (state === 'levelclear') {
        level += 1;
        populateLevel(level);
        beginLoop();
      } else {
        startNewGame();
      }
    });

    restartBtn.addEventListener('click', () => {
      Audio.click();
      startNewGame();
    });

    pauseBtn.addEventListener('click', () => {
      Audio.click();
      togglePause();
    });

    overlayAction.addEventListener('click', () => {
      Audio.click();
      if (state === 'paused') togglePause();
      else if (state === 'levelclear') {
        level += 1;
        populateLevel(level);
        beginLoop();
      } else startNewGame();
    });

    diffSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('bubble-shooter', diffSelect.value);
      stopLoop();
      state = 'idle';
      level = 1;
      score = 0;
      combo = 1;
      populateLevel(1);
      draw();
      overlayTitle.textContent = 'Bubble Shooter';
      overlayAction.textContent = '▶ Start Game';
      overlay.classList.add('is-visible');
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state === 'running') togglePause();
    });

    global.addEventListener('pagehide', stopLoop);

    populateLevel(1);
    draw();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.BubbleShooterLogic = {
    findConnectedGroupBFS,
    findFloatingBubblesBFS,
    computeTrajectoryPoints,
    colsForRow
  };
})(window);
