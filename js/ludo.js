/**
 * GameZone — Game 20: Classic Ludo (Accurate 4-color paths, safe stars, AI levels, local multiplayer, auto-save)
 */
(function (global) {
  'use strict';

  const COLORS = ['red', 'green', 'yellow', 'blue'];
  const COLOR_LABELS = { red: 'Red', green: 'Green', yellow: 'Yellow', blue: 'Blue' };
  const START_INDEX = { red: 0, green: 13, yellow: 26, blue: 39 };
  const SAFE_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
  const GOAL_PROGRESS = 56; // 0..50 shared outer track, 51..55 home path, 56 final home

  // Exact 52-cell clockwise outer track on 15x15 grid (rows 0..14, cols 0..14)
  const OUTER_TRACK = [
    [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
    [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
    [0, 7],
    [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
    [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
    [7, 14],
    [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
    [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
    [14, 7],
    [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
    [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
    [7, 0], [6, 0]
  ];

  const HOME_PATHS = {
    red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
    blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]]
  };

  function getOuterIndex(color, progress) {
    if (progress < 0 || progress > 50) return -1;
    return (START_INDEX[color] + progress) % 52;
  }

  function getTokenCoord(color, progress) {
    if (progress < 0 || progress >= GOAL_PROGRESS) return null;
    if (progress <= 50) return OUTER_TRACK[getOuterIndex(color, progress)];
    return HOME_PATHS[color][progress - 51];
  }

  function getLegalTokenIndices(player, dice) {
    if (!player || !dice || player.finished) return [];
    const legal = [];
    player.tokens.forEach((prog, idx) => {
      if (prog === -1) {
        if (dice === 6) legal.push(idx);
      } else if (prog < GOAL_PROGRESS && prog + dice <= GOAL_PROGRESS) {
        legal.push(idx);
      }
    });
    return legal;
  }

  function chooseAIToken(state, player, dice, difficulty) {
    const legal = getLegalTokenIndices(player, dice);
    if (!legal.length) return -1;
    if (difficulty === 'easy') {
      return legal[Math.floor(Math.random() * legal.length)];
    }

    let bestIdx = legal[0];
    let bestWeight = -Infinity;

    legal.forEach((idx) => {
      const curr = player.tokens[idx];
      const next = curr === -1 ? 0 : curr + dice;
      let score = next * 0.6;

      if (next === GOAL_PROGRESS) score += 90;
      else if (next > 50) score += 45;
      if (curr === -1 && dice === 6) score += 38;

      if (next <= 50) {
        const destOuter = getOuterIndex(player.color, next);
        if (SAFE_INDICES.has(destOuter)) score += 28;
        else {
          // Check capture opportunity
          const canCapture = state.players.some(
            (op) => op.color !== player.color && op.tokens.some((p) => getOuterIndex(op.color, p) === destOuter)
          );
          if (canCapture) score += 65;

          if (difficulty === 'hard') {
            // Penalize risky exposure behind an opponent within 1..6 squares
            const inDanger = state.players.some(
              (op) => op.color !== player.color && op.tokens.some((p) => {
                const opIdx = getOuterIndex(op.color, p);
                if (opIdx < 0) return false;
                const gap = (destOuter - opIdx + 52) % 52;
                return gap >= 1 && gap <= 6;
              })
            );
            if (inDanger) score -= 24;
          }
        }
      }

      if (score > bestWeight) {
        bestWeight = score;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const boardEl = document.getElementById('ludo-board');
    if (!boardEl) return;

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const turnLabelEl = document.getElementById('ludo-turn-label');
    const rollValEl = document.getElementById('ludo-roll-val');
    const winsEl = document.getElementById('ludo-wins');
    const capturesEl = document.getElementById('ludo-captures');
    const statusEl = document.getElementById('ludo-status');
    const customSetupEl = document.getElementById('ludo-custom-setup');
    const playersListEl = document.getElementById('ludo-players-list');

    const modeSelect = document.getElementById('ludo-mode');
    const diffSelect = document.getElementById('ludo-difficulty');
    const rankingCheck = document.getElementById('ludo-ranking-mode');
    const startBtn = document.getElementById('ludo-start-btn');
    const pauseBtn = document.getElementById('ludo-pause-btn');
    const restartBtn = document.getElementById('ludo-restart-btn');
    const rollBtn = document.getElementById('ludo-roll-btn');
    const diceNoteEl = document.getElementById('ludo-dice-note');
    const pauseOverlay = document.getElementById('ludo-pause-overlay');
    const resumeBtn = document.getElementById('ludo-resume-btn');

    diffSelect.value = Storage.getGameDifficulty('ludo');

    const DICE_FACES = ['🎲', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

    let match = null;
    let paused = false;
    let busy = false;
    let aiTimer = null;
    let stepTimer = null;
    let cellMap = new Map();
    let baseSlotMap = {};

    function clearTimers() {
      if (aiTimer !== null) { clearTimeout(aiTimer); aiTimer = null; }
      if (stepTimer !== null) { clearInterval(stepTimer); stepTimer = null; }
    }

    function modeRoster(mode) {
      if (mode === '1v1-ai') return [
        { color: 'red', name: 'Player 1', isAI: false },
        { color: 'yellow', name: 'Computer', isAI: true }
      ];
      if (mode === '1v3-ai') return [
        { color: 'red', name: 'Player 1', isAI: false },
        { color: 'green', name: 'Bot Green', isAI: true },
        { color: 'yellow', name: 'Bot Yellow', isAI: true },
        { color: 'blue', name: 'Bot Blue', isAI: true }
      ];
      if (mode === '2p-local') return [
        { color: 'red', name: 'Player 1', isAI: false },
        { color: 'yellow', name: 'Player 2', isAI: false }
      ];
      if (mode === '3p-local') return [
        { color: 'red', name: 'Player 1', isAI: false },
        { color: 'green', name: 'Player 2', isAI: false },
        { color: 'yellow', name: 'Player 3', isAI: false }
      ];
      if (mode === 'mixed') return [
        { color: 'red', name: 'Red', isAI: false },
        { color: 'green', name: 'Green AI', isAI: true },
        { color: 'yellow', name: 'Yellow', isAI: false },
        { color: 'blue', name: 'Blue AI', isAI: true }
      ];
      return [
        { color: 'red', name: 'Player 1', isAI: false },
        { color: 'green', name: 'Player 2', isAI: false },
        { color: 'yellow', name: 'Player 3', isAI: false },
        { color: 'blue', name: 'Player 4', isAI: false }
      ];
    }

    function buildStaticBoard() {
      boardEl.innerHTML = '';
      cellMap = new Map();
      baseSlotMap = {};

      // Home bases + center goal occupy blocks in the 15x15 grid
      function addHomeBase(color) {
        const base = document.createElement('div');
        base.className = `ludo-home-base ludo-home-base--${color}`;
        baseSlotMap[color] = [];
        for (let i = 0; i < 4; i += 1) {
          const slot = document.createElement('div');
          slot.className = 'ludo-base-slot';
          base.appendChild(slot);
          baseSlotMap[color].push(slot);
        }
        boardEl.appendChild(base);
      }

      addHomeBase('red');
      addHomeBase('green');
      addHomeBase('blue');
      addHomeBase('yellow');

      const center = document.createElement('div');
      center.className = 'ludo-center-goal';
      center.id = 'ludo-center-goal';
      center.textContent = 'HOME';
      boardEl.appendChild(center);

      function isReserved(r, c) {
        if (r < 6 && c < 6) return true;
        if (r < 6 && c > 8) return true;
        if (r > 8 && c < 6) return true;
        if (r > 8 && c > 8) return true;
        if (r >= 6 && r <= 8 && c >= 6 && c <= 8) return true;
        return false;
      }

      const startCoordClasses = {
        '6,1': 'ludo-cell--start-red',
        '1,8': 'ludo-cell--start-green',
        '8,13': 'ludo-cell--start-yellow',
        '13,6': 'ludo-cell--start-blue'
      };
      const safeCoordKeys = new Set(Array.from(SAFE_INDICES).map((idx) => `${OUTER_TRACK[idx][0]},${OUTER_TRACK[idx][1]}`));
      const homeCoordClasses = {};
      COLORS.forEach((col) => {
        HOME_PATHS[col].forEach(([r, c]) => {
          homeCoordClasses[`${r},${c}`] = `ludo-cell--${col}`;
        });
      });

      for (let r = 0; r < 15; r += 1) {
        for (let c = 0; c < 15; c += 1) {
          if (isReserved(r, c)) continue;
          const key = `${r},${c}`;
          const cell = document.createElement('div');
          cell.className = 'ludo-cell';
          cell.style.gridRow = String(r + 1);
          cell.style.gridColumn = String(c + 1);
          if (startCoordClasses[key]) cell.classList.add(startCoordClasses[key]);
          if (homeCoordClasses[key]) cell.classList.add(homeCoordClasses[key]);
          if (safeCoordKeys.has(key)) cell.classList.add('ludo-cell--safe');

          const stack = document.createElement('div');
          stack.className = 'ludo-token-stack';
          cell.appendChild(stack);
          boardEl.appendChild(cell);
          cellMap.set(key, stack);
        }
      }
    }

    function renderCustomSetup() {
      if (!customSetupEl || !match) return;
      customSetupEl.innerHTML = '';
      match.players.forEach((pl, idx) => {
        const box = document.createElement('div');
        box.style.display = 'flex';
        box.style.gap = '4px';
        box.style.alignItems = 'center';

        const inp = document.createElement('input');
        inp.type = 'text';
        inp.maxLength = 16;
        inp.className = 'form-control';
        inp.value = pl.name;
        inp.setAttribute('aria-label', `${COLOR_LABELS[pl.color]} player name`);
        inp.addEventListener('input', () => {
          const clean = inp.value.replace(/[<>]/g, '').trim().slice(0, 16) || COLOR_LABELS[pl.color];
          match.players[idx].name = clean;
          renderSidebar();
          persistMatch();
        });
        box.appendChild(inp);

        if (match.mode === 'mixed') {
          const aiToggle = document.createElement('button');
          aiToggle.type = 'button';
          aiToggle.className = 'btn btn--secondary btn--sm';
          aiToggle.textContent = pl.isAI ? '🤖' : '👤';
          aiToggle.title = pl.isAI ? 'Computer' : 'Human';
          aiToggle.addEventListener('click', () => {
            pl.isAI = !pl.isAI;
            aiToggle.textContent = pl.isAI ? '🤖' : '👤';
            renderSidebar();
            persistMatch();
          });
          box.appendChild(aiToggle);
        }
        customSetupEl.appendChild(box);
      });
    }

    function persistMatch() {
      if (!match) return;
      if (match.phase === 'ended') {
        Storage.clearSavedLudo();
      } else {
        Storage.saveLudoState(match);
      }
    }

    function renderSidebar() {
      if (!match) return;
      const hs = Storage.getAll().highScores.ludo || { wins: 0, captures: 0 };
      const curr = match.players[match.turnIdx];
      turnLabelEl.textContent = curr ? curr.name : '--';
      rollValEl.textContent = match.dice ? String(match.dice) : '-';
      winsEl.textContent = String(hs.wins || 0);
      capturesEl.textContent = String((hs.captures || 0) + (match.capturesTotal || 0));

      playersListEl.innerHTML = '';
      match.players.forEach((p, idx) => {
        const homeCount = p.tokens.filter((t) => t === GOAL_PROGRESS).length;
        const card = document.createElement('div');
        card.className = `ludo-player-card ${idx === match.turnIdx && match.phase !== 'ended' ? 'is-turn' : ''}`;
        const left = document.createElement('span');
        left.textContent = `${p.isAI ? '🤖' : '👤'} ${p.name} (${COLOR_LABELS[p.color]})`;
        const right = document.createElement('strong');
        if (p.rank) right.textContent = `#${p.rank} 🏆`;
        else right.textContent = `${homeCount}/4 Home`;
        card.appendChild(left);
        card.appendChild(right);
        playersListEl.appendChild(card);
      });

      rollBtn.textContent = DICE_FACES[match.dice || 0];
      rollBtn.disabled = paused || busy || match.phase !== 'roll' || (curr && curr.isAI);
      if (diceNoteEl) {
        if (match.phase === 'ended') diceNoteEl.textContent = 'Match completed!';
        else if (curr && curr.isAI) diceNoteEl.textContent = `${curr.name} thinking...`;
        else if (match.phase === 'move') diceNoteEl.textContent = `Pick a glowing ${COLOR_LABELS[curr.color]} token!`;
        else diceNoteEl.textContent = 'Tap dice or press Space to roll';
      }
    }

    function renderBoardTokens() {
      if (!match) return;
      COLORS.forEach((c) => {
        if (baseSlotMap[c]) baseSlotMap[c].forEach((s) => { s.innerHTML = ''; });
      });
      cellMap.forEach((stack) => { stack.innerHTML = ''; });

      const currPlayer = match.players[match.turnIdx];
      const legalSet = match.phase === 'move' && currPlayer && !currPlayer.isAI && !paused && !busy
        ? new Set(getLegalTokenIndices(currPlayer, match.dice))
        : new Set();

      // Count tokens per cell to switch to mini tokens cleanly when stacked
      const coordBuckets = new Map();
      match.players.forEach((p) => {
        p.tokens.forEach((prog, tidx) => {
          if (prog >= 0 && prog < GOAL_PROGRESS) {
            const coord = getTokenCoord(p.color, prog);
            if (coord) {
              const key = `${coord[0]},${coord[1]}`;
              if (!coordBuckets.has(key)) coordBuckets.set(key, []);
              coordBuckets.get(key).push({ player: p, prog, tidx });
            }
          }
        });
      });

      match.players.forEach((p) => {
        p.tokens.forEach((prog, tidx) => {
          if (prog === -1) {
            const btn = document.createElement('button');
            btn.type = 'button';
            const canPick = currPlayer && p.color === currPlayer.color && legalSet.has(tidx);
            btn.className = `ludo-token ludo-token--${p.color} ${canPick ? 'is-selectable' : ''}`;
            btn.textContent = String(tidx + 1);
            btn.disabled = !canPick;
            if (canPick) btn.addEventListener('click', () => moveToken(tidx));
            if (baseSlotMap[p.color] && baseSlotMap[p.color][tidx]) {
              baseSlotMap[p.color][tidx].appendChild(btn);
            }
          }
        });
      });

      coordBuckets.forEach((entries, key) => {
        const stack = cellMap.get(key);
        if (!stack) return;
        const useMini = entries.length > 1;
        entries.forEach(({ player, tidx }) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          const canPick = currPlayer && player.color === currPlayer.color && legalSet.has(tidx);
          btn.className = `ludo-token ludo-token--${player.color} ${useMini ? 'ludo-token--mini' : ''} ${canPick ? 'is-selectable' : ''}`;
          btn.textContent = String(tidx + 1);
          btn.disabled = !canPick;
          if (canPick) btn.addEventListener('click', () => moveToken(tidx));
          stack.appendChild(btn);
        });
      });

      renderSidebar();
    }

    function advanceTurn() {
      if (!match || match.phase === 'ended') return;
      match.dice = 0;
      match.consecutiveSixes = 0;
      match.phase = 'roll';
      let guard = 0;
      do {
        match.turnIdx = (match.turnIdx + 1) % match.players.length;
        guard += 1;
      } while (match.players[match.turnIdx].finished && guard < match.players.length);

      const curr = match.players[match.turnIdx];
      statusEl.textContent = `${curr.name}'s turn (${COLOR_LABELS[curr.color]})!`;
      persistMatch();
      renderBoardTokens();
      scheduleAIIfNeeded();
    }

    function finishMatch() {
      clearTimers();
      match.phase = 'ended';
      Storage.clearSavedLudo();

      const winner = match.rankings[0] || match.players[0];
      const humanWon = Boolean(winner && !winner.isAI);
      const pts = humanWon ? 300 + (match.humanCaptures || 0) * 35 : (match.humanCaptures || 0) * 25;

      if (humanWon) Audio.win();
      else Audio.lose();

      Storage.recordGameResult({
        gameId: 'ludo',
        outcome: humanWon ? 'win' : 'loss',
        difficulty: match.difficulty,
        mode: match.mode,
        score: pts,
        scoreLabel: `${winner.name} Won (${match.humanCaptures || 0} captures)`,
        captures: match.humanCaptures || 0
      });

      renderBoardTokens();
      const summary = match.rankings.length > 1
        ? `Rankings: ${match.rankings.map((r, i) => `#${i + 1} ${r.name}`).join(' · ')}`
        : `${winner.name} brought all 4 tokens home!`;
      statusEl.textContent = summary;

      UI.showGameResultModal({
        icon: humanWon ? '👑' : '🎲',
        title: `${winner.name} Wins Ludo!`,
        message: summary,
        isVictory: humanWon,
        onPlayAgain: () => startNewMatch(true)
      });
    }

    function moveToken(tidx) {
      if (!match || match.phase !== 'move' || busy || paused) return;
      const player = match.players[match.turnIdx];
      const dice = match.dice;
      const legal = getLegalTokenIndices(player, dice);
      if (!legal.includes(tidx)) return;

      const startProg = player.tokens[tidx];
      const targetProg = startProg === -1 ? 0 : startProg + dice;
      const stepsToAnimate = startProg === -1 ? 1 : dice;
      let stepCount = 0;
      busy = true;
      renderSidebar();

      stepTimer = setInterval(() => {
        if (paused) return;
        stepCount += 1;
        player.tokens[tidx] = startProg === -1 ? 0 : startProg + stepCount;
        Audio.tokenStep();
        renderBoardTokens();

        if (stepCount >= stepsToAnimate) {
          clearInterval(stepTimer);
          stepTimer = null;
          busy = false;
          player.tokens[tidx] = targetProg;

          let extraTurn = dice === 6;

          // Capture check on shared outer non-safe squares
          if (targetProg <= 50) {
            const destIdx = getOuterIndex(player.color, targetProg);
            if (!SAFE_INDICES.has(destIdx)) {
              match.players.forEach((op) => {
                if (op.color === player.color) return;
                op.tokens.forEach((opProg, opTidx) => {
                  if (getOuterIndex(op.color, opProg) === destIdx) {
                    op.tokens[opTidx] = -1;
                    extraTurn = true;
                    match.capturesTotal = (match.capturesTotal || 0) + 1;
                    if (!player.isAI) match.humanCaptures = (match.humanCaptures || 0) + 1;
                    Audio.tokenCapture();
                    statusEl.textContent = `${player.name} captured ${op.name}'s token! Bonus turn!`;
                  }
                });
              });
            }
          }

          if (targetProg === GOAL_PROGRESS) {
            extraTurn = true;
            Audio.goal();
            statusEl.textContent = `${player.name} brought a token Home!`;
            if (player.tokens.every((p) => p === GOAL_PROGRESS) && !player.finished) {
              player.finished = true;
              player.rank = match.rankings.length + 1;
              match.rankings.push({ color: player.color, name: player.name, isAI: player.isAI });

              const unfinishedCount = match.players.filter((p) => !p.finished).length;
              if (!match.rankingMode || unfinishedCount <= 1) {
                match.players.filter((p) => !p.finished).forEach((rem) => {
                  rem.finished = true;
                  rem.rank = match.rankings.length + 1;
                  match.rankings.push({ color: rem.color, name: rem.name, isAI: rem.isAI });
                });
                finishMatch();
                return;
              }
            }
          }

          if (extraTurn && !player.finished) {
            match.dice = 0;
            match.phase = 'roll';
            persistMatch();
            renderBoardTokens();
            scheduleAIIfNeeded();
          } else {
            advanceTurn();
          }
        }
      }, 150);
    }

    function rollDice() {
      if (!match || match.phase !== 'roll' || busy || paused) return;
      const player = match.players[match.turnIdx];
      busy = true;
      rollBtn.classList.add('is-rolling');
      Audio.diceRoll();

      setTimeout(() => {
        rollBtn.classList.remove('is-rolling');
        busy = false;
        if (!match || paused || match.phase !== 'roll') return;

        const rolled = 1 + Math.floor(Math.random() * 6);
        match.dice = rolled;

        if (rolled === 6) {
          match.consecutiveSixes = (match.consecutiveSixes || 0) + 1;
          if (match.consecutiveSixes >= 3) {
            statusEl.textContent = `${player.name} rolled three 6s in a row! Turn forfeited.`;
            renderBoardTokens();
            setTimeout(() => advanceTurn(), 650);
            return;
          }
        } else {
          match.consecutiveSixes = 0;
        }

        const legal = getLegalTokenIndices(player, rolled);
        if (!legal.length) {
          if (rolled === 6) {
            statusEl.textContent = `${player.name} rolled 6 with no legal move — bonus roll!`;
            match.dice = 0;
            match.phase = 'roll';
            persistMatch();
            renderBoardTokens();
            scheduleAIIfNeeded();
          } else {
            statusEl.textContent = `${player.name} rolled ${rolled} — no valid moves.`;
            renderBoardTokens();
            setTimeout(() => advanceTurn(), 600);
          }
          return;
        }

        match.phase = 'move';
        statusEl.textContent = `${player.name} rolled ${rolled}! Select a token.`;
        persistMatch();
        renderBoardTokens();

        if (player.isAI) {
          const chosen = chooseAIToken(match, player, rolled, match.difficulty);
          aiTimer = setTimeout(() => moveToken(chosen), 420);
        } else if (legal.length === 1) {
          // Convenience auto-step if only 1 legal move? Wait: let player click OR wait — user expects highlighting clickable tokens cleanly; keep clickable!
        }
      }, 280);
    }

    function scheduleAIIfNeeded() {
      clearTimeout(aiTimer);
      if (!match || paused || busy || match.phase === 'ended') return;
      const curr = match.players[match.turnIdx];
      if (!curr || !curr.isAI) return;
      if (match.phase === 'roll') {
        aiTimer = setTimeout(() => rollDice(), 450);
      } else if (match.phase === 'move') {
        const chosen = chooseAIToken(match, curr, match.dice, match.difficulty);
        if (chosen >= 0) aiTimer = setTimeout(() => moveToken(chosen), 450);
        else advanceTurn();
      }
    }

    function startNewMatch(forceFresh = true) {
      clearTimers();
      paused = false;
      busy = false;
      pauseOverlay.classList.remove('is-visible');
      pauseBtn.textContent = '⏸ Pause';

      const saved = !forceFresh ? Storage.getSavedLudo() : null;
      if (saved && Array.isArray(saved.players) && saved.players.length >= 2 && saved.phase !== 'ended') {
        match = saved;
        modeSelect.value = match.mode || '1v1-ai';
        diffSelect.value = match.difficulty || 'medium';
        if (rankingCheck) rankingCheck.checked = Boolean(match.rankingMode);
        statusEl.textContent = `Resumed saved match — ${match.players[match.turnIdx].name}'s turn!`;
      } else {
        const mode = modeSelect.value;
        const roster = modeRoster(mode);
        match = {
          mode,
          difficulty: diffSelect.value,
          rankingMode: rankingCheck ? rankingCheck.checked : false,
          players: roster.map((r) => ({
            color: r.color,
            name: r.name,
            isAI: r.isAI,
            tokens: [-1, -1, -1, -1],
            finished: false,
            rank: 0
          })),
          turnIdx: 0,
          dice: 0,
          consecutiveSixes: 0,
          phase: 'roll',
          rankings: [],
          capturesTotal: 0,
          humanCaptures: 0
        };
        persistMatch();
        statusEl.textContent = `${match.players[0].name}'s turn! Roll the dice or press Space.`;
      }

      renderCustomSetup();
      renderBoardTokens();
      scheduleAIIfNeeded();
    }

    function togglePause() {
      if (!match || match.phase === 'ended') return;
      paused = !paused;
      pauseBtn.textContent = paused ? '▶ Resume' : '⏸ Pause';
      pauseOverlay.classList.toggle('is-visible', paused);
      if (paused) clearTimers();
      else scheduleAIIfNeeded();
      renderSidebar();
    }

    rollBtn.addEventListener('click', () => {
      if (!match || paused || busy) return;
      const curr = match.players[match.turnIdx];
      if (curr && !curr.isAI) rollDice();
    });
    startBtn.addEventListener('click', () => { Audio.click(); startNewMatch(true); });
    restartBtn.addEventListener('click', () => { Audio.click(); startNewMatch(true); });
    pauseBtn.addEventListener('click', () => { Audio.click(); togglePause(); });
    resumeBtn.addEventListener('click', () => { Audio.click(); togglePause(); });

    modeSelect.addEventListener('change', () => startNewMatch(true));
    diffSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('ludo', diffSelect.value);
      if (match) {
        match.difficulty = diffSelect.value;
        persistMatch();
      }
    });
    if (rankingCheck) {
      rankingCheck.addEventListener('change', () => {
        if (match) {
          match.rankingMode = rankingCheck.checked;
          persistMatch();
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (k === ' ' && match && !paused && match.phase === 'roll') {
        e.preventDefault();
        const curr = match.players[match.turnIdx];
        if (curr && !curr.isAI) rollDice();
      } else if (k === 'p') {
        togglePause();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && match && match.phase !== 'ended' && !paused) togglePause();
    });
    global.addEventListener('pagehide', () => {
      clearTimers();
      persistMatch();
    });

    buildStaticBoard();
    startNewMatch(false);
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.LudoLogic = {
    OUTER_TRACK,
    HOME_PATHS,
    START_INDEX,
    SAFE_INDICES,
    GOAL_PROGRESS,
    getOuterIndex,
    getTokenCoord,
    getLegalTokenIndices,
    chooseAIToken
  };
})(window);
