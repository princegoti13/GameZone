/**
 * GameZone — Game 5: Whack-a-Mole
 * 3x3 animated mole grid, 30s countdown, accuracy tracking, 3 difficulty speeds.
 */
(function (global) {
  'use strict';

  const ROUND_SECONDS = 30;
  const DIFF_CONFIG = {
    easy: { minStay: 950, maxStay: 1350, spawnDelay: 220 },
    medium: { minStay: 650, maxStay: 950, spawnDelay: 160 },
    hard: { minStay: 420, maxStay: 700, spawnDelay: 110 }
  };

  function calculateAccuracy(hits, misses) {
    const total = hits + misses;
    if (total <= 0) return 0;
    return Math.round((hits / total) * 100);
  }

  function createMoleSvg() {
    return `
      <svg viewBox="0 0 100 95" aria-hidden="true">
        <path d="M16 95V48c0-22 15-38 34-38s34 16 34 38v47H16z" fill="#b45309" stroke="#78350f" stroke-width="3"/>
        <ellipse cx="50" cy="64" rx="22" ry="18" fill="#fde68a"/>
        <circle cx="38" cy="39" r="5.5" fill="#0f172a"/>
        <circle cx="62" cy="39" r="5.5" fill="#0f172a"/>
        <circle cx="39.5" cy="37.5" r="1.8" fill="#ffffff"/>
        <circle cx="63.5" cy="37.5" r="1.8" fill="#ffffff"/>
        <ellipse cx="50" cy="50" rx="8" ry="5.5" fill="#f43f5e"/>
        <path d="M40 60c6 5 14 5 20 0" stroke="#78350f" stroke-width="3" stroke-linecap="round" fill="none"/>
      </svg>
    `;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const gridEl = document.getElementById('wam-grid');
    if (!gridEl) return;

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const scoreEl = document.getElementById('wam-score');
    const timeEl = document.getElementById('wam-time');
    const hitsEl = document.getElementById('wam-hits');
    const missesEl = document.getElementById('wam-misses');
    const accuracyEl = document.getElementById('wam-accuracy');
    const highScoreEl = document.getElementById('wam-high-score');
    const statusEl = document.getElementById('wam-status');

    const diffSelect = document.getElementById('wam-difficulty');
    const startBtn = document.getElementById('wam-start-btn');
    const pauseBtn = document.getElementById('wam-pause-btn');
    const restartBtn = document.getElementById('wam-restart-btn');
    const pauseOverlay = document.getElementById('wam-pause-overlay');
    const resumeBtn = document.getElementById('wam-resume-btn');

    diffSelect.value = Storage.getGameDifficulty('whack-a-mole');

    const holes = [];
    for (let i = 0; i < 9; i += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wam-hole';
      btn.setAttribute('data-hole', String(i));
      btn.setAttribute('aria-label', `Hole ${i + 1}`);

      const mole = document.createElement('div');
      mole.className = 'wam-mole';
      mole.innerHTML = createMoleSvg();
      btn.appendChild(mole);

      btn.addEventListener('click', () => handleHoleClick(i));
      gridEl.appendChild(btn);
      holes.push(btn);
    }

    let score = 0;
    let timeLeft = ROUND_SECONDS;
    let hits = 0;
    let emptyMisses = 0;
    let escapedMoles = 0;
    let activeHole = -1;
    let lastHole = -1;
    let activeMoleHit = false;
    let isRunning = false;
    let isPaused = false;
    let countdownTimer = null;
    let moleTimeout = null;
    let spawnTimeout = null;

    function clearAllTimers() {
      if (countdownTimer !== null) {
        clearInterval(countdownTimer);
        countdownTimer = null;
      }
      if (moleTimeout !== null) {
        clearTimeout(moleTimeout);
        moleTimeout = null;
      }
      if (spawnTimeout !== null) {
        clearTimeout(spawnTimeout);
        spawnTimeout = null;
      }
    }

    function hideAllMoles() {
      holes.forEach((h) => h.classList.remove('is-up', 'is-whacked'));
      activeHole = -1;
      activeMoleHit = false;
    }

    function updateHud() {
      const diff = diffSelect.value;
      const best = Storage.getAll().highScores['whack-a-mole'][diff] || 0;
      const acc = calculateAccuracy(hits, emptyMisses);
      scoreEl.textContent = String(score);
      timeEl.textContent = `${timeLeft}s`;
      hitsEl.textContent = String(hits);
      missesEl.textContent = String(emptyMisses);
      accuracyEl.textContent = `${acc}%`;
      highScoreEl.textContent = String(Math.max(best, score));
    }

    function spawnFloatingText(holeEl, text, isMiss = false) {
      const tag = document.createElement('span');
      tag.className = `wam-float-score ${isMiss ? 'wam-float-miss' : ''}`;
      tag.textContent = text;
      holeEl.appendChild(tag);
      setTimeout(() => tag.remove(), 550);
    }

    function scheduleNextMole() {
      if (!isRunning || isPaused) return;
      const cfg = DIFF_CONFIG[diffSelect.value] || DIFF_CONFIG.medium;

      spawnTimeout = setTimeout(() => {
        spawnTimeout = null;
        if (!isRunning || isPaused) return;

        let nextHole = Math.floor(Math.random() * holes.length);
        if (nextHole === lastHole) {
          nextHole = (nextHole + 1 + Math.floor(Math.random() * (holes.length - 1))) % holes.length;
        }
        lastHole = nextHole;
        activeHole = nextHole;
        activeMoleHit = false;
        holes[nextHole].classList.remove('is-whacked');
        holes[nextHole].classList.add('is-up');

        const stayDuration = cfg.minStay + Math.random() * (cfg.maxStay - cfg.minStay);
        moleTimeout = setTimeout(() => {
          moleTimeout = null;
          if (!isRunning || isPaused) return;
          if (activeHole === nextHole && !activeMoleHit) {
            escapedMoles += 1;
          }
          holes[nextHole].classList.remove('is-up', 'is-whacked');
          activeHole = -1;
          activeMoleHit = false;
          scheduleNextMole();
        }, stayDuration);
      }, cfg.spawnDelay);
    }

    function endGame() {
      clearAllTimers();
      hideAllMoles();
      isRunning = false;
      isPaused = false;
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pause';
      pauseOverlay.classList.remove('is-visible');

      const acc = calculateAccuracy(hits, emptyMisses);
      const diff = diffSelect.value;
      const isWin = score >= 80;

      if (isWin) Audio.win();
      else Audio.lose();

      statusEl.textContent = `Time's Up! Final Score: ${score} • Accuracy: ${acc}%`;
      Storage.recordGameResult({
        gameId: 'whack-a-mole',
        outcome: isWin ? 'win' : 'played',
        difficulty: diff,
        score,
        hits,
        accuracy: acc,
        scoreLabel: `${score} pts (${acc}% acc)`
      });
      updateHud();

      UI.showGameResultModal({
        icon: isWin ? '🏆' : '🔨',
        title: "Time's Up!",
        message: `Score: ${score} pts • Hits: ${hits} • Empty Misses: ${emptyMisses} • Escaped: ${escapedMoles} • Accuracy: ${acc}%`,
        isVictory: isWin,
        onPlayAgain: startGame
      });
    }

    function handleHoleClick(index) {
      if (!isRunning || isPaused) return;

      if (index === activeHole && !activeMoleHit) {
        activeMoleHit = true;
        hits += 1;
        score += 10;
        Audio.whack();
        holes[index].classList.add('is-whacked');
        spawnFloatingText(holes[index], '+10', false);
        setTimeout(() => {
          if (holes[index]) holes[index].classList.remove('is-up', 'is-whacked');
        }, 140);
      } else {
        emptyMisses += 1;
        Audio.miss();
        spawnFloatingText(holes[index], 'Miss', true);
      }
      updateHud();
    }

    function startGame() {
      clearAllTimers();
      hideAllMoles();

      score = 0;
      timeLeft = ROUND_SECONDS;
      hits = 0;
      emptyMisses = 0;
      escapedMoles = 0;
      isRunning = true;
      isPaused = false;

      pauseOverlay.classList.remove('is-visible');
      pauseBtn.disabled = false;
      pauseBtn.textContent = '⏸ Pause';
      statusEl.textContent = 'Whack the moles! 30 seconds on the clock!';
      updateHud();

      countdownTimer = setInterval(() => {
        if (!isRunning || isPaused) return;
        timeLeft -= 1;
        updateHud();
        if (timeLeft <= 0) {
          endGame();
        }
      }, 1000);

      scheduleNextMole();
    }

    function resetIdle() {
      clearAllTimers();
      hideAllMoles();
      score = 0;
      timeLeft = ROUND_SECONDS;
      hits = 0;
      emptyMisses = 0;
      escapedMoles = 0;
      isRunning = false;
      isPaused = false;
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pause';
      pauseOverlay.classList.remove('is-visible');
      statusEl.textContent = 'Press Start Game and whack moles as fast as you can!';
      updateHud();
    }

    function togglePause() {
      if (!isRunning) return;
      isPaused = !isPaused;
      if (isPaused) {
        if (moleTimeout !== null) {
          clearTimeout(moleTimeout);
          moleTimeout = null;
        }
        if (spawnTimeout !== null) {
          clearTimeout(spawnTimeout);
          spawnTimeout = null;
        }
        hideAllMoles();
        pauseOverlay.classList.add('is-visible');
        pauseBtn.textContent = '▶ Resume';
        statusEl.textContent = 'Game Paused';
      } else {
        pauseOverlay.classList.remove('is-visible');
        pauseBtn.textContent = '⏸ Pause';
        statusEl.textContent = 'Game Resumed — Keep whacking!';
        scheduleNextMole();
      }
    }

    startBtn.addEventListener('click', () => {
      Audio.click();
      startGame();
    });

    restartBtn.addEventListener('click', () => {
      Audio.click();
      startGame();
    });

    pauseBtn.addEventListener('click', () => {
      Audio.click();
      togglePause();
    });

    resumeBtn.addEventListener('click', () => {
      Audio.click();
      togglePause();
    });

    diffSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('whack-a-mole', diffSelect.value);
      resetIdle();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && isRunning && !isPaused) {
        togglePause();
      }
    });

    global.addEventListener('pagehide', clearAllTimers);

    resetIdle();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.WhackLogic = { calculateAccuracy };
})(window);
