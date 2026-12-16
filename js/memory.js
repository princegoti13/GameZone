/**
 * GameZone — Game 3: Memory Card Matching
 * Uses Fisher-Yates shuffle, 3D card flips, per-difficulty best time & minimum moves.
 */
(function (global) {
  'use strict';

  const EMOJI_POOL = [
    '🚀', '🎮', '⚡', '💎', '🔥', '🌈',
    '🦊', '🐉', '🍕', '🎧', '🌟', '🪐',
    '🏆', '🎯', '🧩', '🦄', '🍀', '🎸'
  ];

  const DIFF_CONFIG = {
    easy: { pairs: 6, gridClass: 'memory-grid--4x3' },
    medium: { pairs: 8, gridClass: 'memory-grid--4x4' },
    hard: { pairs: 18, gridClass: 'memory-grid--6x6' }
  };

  function fisherYatesShuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const gridEl = document.getElementById('mem-grid');
    if (!gridEl) return;

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const movesEl = document.getElementById('mem-moves');
    const timerEl = document.getElementById('mem-timer');
    const pairsEl = document.getElementById('mem-pairs');
    const bestEl = document.getElementById('mem-best');
    const statusEl = document.getElementById('mem-status');
    const progressFill = document.getElementById('mem-progress-fill');

    const diffSelect = document.getElementById('mem-difficulty');
    const startBtn = document.getElementById('mem-start-btn');
    const pauseBtn = document.getElementById('mem-pause-btn');
    const restartBtn = document.getElementById('mem-restart-btn');
    const pauseOverlay = document.getElementById('mem-pause-overlay');
    const resumeOverlayBtn = document.getElementById('mem-resume-overlay-btn');

    diffSelect.value = Storage.getGameDifficulty('memory');

    let cards = [];
    let flippedIndices = [];
    let matchedCount = 0;
    let totalPairs = 8;
    let moves = 0;
    let elapsedSec = 0;
    let timerInterval = null;
    let flipTimeout = null;
    let isLocked = false;
    let isRunning = false;
    let isPaused = false;
    let isCompleted = false;

    function clearTimers() {
      if (timerInterval !== null) {
        clearInterval(timerInterval);
        timerInterval = null;
      }
      if (flipTimeout !== null) {
        clearTimeout(flipTimeout);
        flipTimeout = null;
      }
    }

    function startTimer() {
      if (timerInterval !== null) return;
      isRunning = true;
      pauseBtn.disabled = false;
      timerInterval = setInterval(() => {
        if (!isPaused && !isCompleted) {
          elapsedSec += 1;
          timerEl.textContent = `${elapsedSec}s`;
        }
      }, 1000);
    }

    function updateHud() {
      movesEl.textContent = String(moves);
      timerEl.textContent = `${elapsedSec}s`;
      pairsEl.textContent = `${matchedCount}/${totalPairs}`;
      const pct = totalPairs ? Math.round((matchedCount / totalPairs) * 100) : 0;
      progressFill.style.width = `${pct}%`;

      const memBest = Storage.getAll().highScores.memory[diffSelect.value];
      if (memBest && memBest.bestTime !== null) {
        bestEl.textContent = `${memBest.bestTime}s / ${memBest.minMoves}m`;
      } else {
        bestEl.textContent = '--';
      }
    }

    function setupBoard(autoStartTimer = false) {
      clearTimers();
      const diff = diffSelect.value;
      const cfg = DIFF_CONFIG[diff] || DIFF_CONFIG.medium;
      totalPairs = cfg.pairs;

      const selectedEmojis = EMOJI_POOL.slice(0, totalPairs);
      const deck = fisherYatesShuffle([...selectedEmojis, ...selectedEmojis]).map((emoji, idx) => ({
        id: idx,
        emoji,
        flipped: false,
        matched: false
      }));

      cards = deck;
      flippedIndices = [];
      matchedCount = 0;
      moves = 0;
      elapsedSec = 0;
      isLocked = false;
      isRunning = false;
      isPaused = false;
      isCompleted = false;

      pauseOverlay.classList.remove('is-visible');
      pauseBtn.disabled = true;
      pauseBtn.textContent = '⏸ Pause';

      gridEl.className = `memory-grid ${cfg.gridClass}`;
      gridEl.innerHTML = '';

      cards.forEach((card, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'memory-card';
        btn.setAttribute('data-idx', String(idx));
        btn.setAttribute('aria-label', `Card ${idx + 1}`);

        const front = document.createElement('span');
        front.className = 'memory-card__face memory-card__front';
        front.textContent = '?';

        const back = document.createElement('span');
        back.className = 'memory-card__face memory-card__back';
        back.textContent = card.emoji;

        btn.appendChild(front);
        btn.appendChild(back);

        btn.addEventListener('click', () => handleCardClick(idx));
        gridEl.appendChild(btn);
      });

      statusEl.textContent = autoStartTimer
        ? 'Timer started! Find all matching pairs.'
        : 'Flip any two cards or press Start to begin!';
      updateHud();

      if (autoStartTimer) {
        startTimer();
      }
    }

    function handleWin() {
      isCompleted = true;
      isRunning = false;
      clearTimers();
      pauseBtn.disabled = true;

      const finalTime = Math.max(1, elapsedSec);
      const diff = diffSelect.value;
      Audio.win();
      statusEl.textContent = `Completed in ${finalTime}s and ${moves} moves!`;

      Storage.recordGameResult({
        gameId: 'memory',
        outcome: 'win',
        difficulty: diff,
        durationSec: finalTime,
        moves,
        scoreLabel: `${finalTime}s (${moves} moves)`
      });
      updateHud();

      UI.showGameResultModal({
        icon: '🎉',
        title: 'Memory Master!',
        message: `You matched all ${totalPairs} pairs on ${diff} in ${finalTime} seconds and ${moves} moves.`,
        isVictory: true,
        onPlayAgain: () => setupBoard(true)
      });
    }

    function handleCardClick(idx) {
      if (isLocked || isPaused || isCompleted) return;
      const card = cards[idx];
      if (!card || card.flipped || card.matched) return;

      if (!isRunning) {
        startTimer();
        statusEl.textContent = 'Game in progress — match all pairs!';
      }

      const cardEl = gridEl.children[idx];
      card.flipped = true;
      cardEl.classList.add('is-flipped');
      flippedIndices.push(idx);
      Audio.click();

      if (flippedIndices.length < 2) return;

      moves += 1;
      isLocked = true;
      const [firstIdx, secondIdx] = flippedIndices;
      const firstCard = cards[firstIdx];
      const secondCard = cards[secondIdx];

      if (firstCard.emoji === secondCard.emoji) {
        firstCard.matched = true;
        secondCard.matched = true;
        gridEl.children[firstIdx].classList.add('is-matched');
        gridEl.children[secondIdx].classList.add('is-matched');
        matchedCount += 1;
        flippedIndices = [];
        isLocked = false;
        Audio.match();
        updateHud();

        if (matchedCount === totalPairs) {
          handleWin();
        }
      } else {
        updateHud();
        Audio.mismatch();
        flipTimeout = setTimeout(() => {
          flipTimeout = null;
          firstCard.flipped = false;
          secondCard.flipped = false;
          if (gridEl.children[firstIdx]) gridEl.children[firstIdx].classList.remove('is-flipped');
          if (gridEl.children[secondIdx]) gridEl.children[secondIdx].classList.remove('is-flipped');
          flippedIndices = [];
          isLocked = false;
        }, 720);
      }
    }

    function togglePause() {
      if (!isRunning || isCompleted) return;
      isPaused = !isPaused;
      if (isPaused) {
        pauseOverlay.classList.add('is-visible');
        pauseBtn.textContent = '▶ Resume';
        statusEl.textContent = 'Game Paused';
      } else {
        pauseOverlay.classList.remove('is-visible');
        pauseBtn.textContent = '⏸ Pause';
        statusEl.textContent = 'Game Resumed';
      }
    }

    startBtn.addEventListener('click', () => {
      Audio.click();
      setupBoard(true);
    });

    restartBtn.addEventListener('click', () => {
      Audio.click();
      setupBoard(false);
    });

    pauseBtn.addEventListener('click', () => {
      Audio.click();
      togglePause();
    });

    resumeOverlayBtn.addEventListener('click', () => {
      Audio.click();
      togglePause();
    });

    diffSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('memory', diffSelect.value);
      setupBoard(false);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && isRunning && !isPaused && !isCompleted) {
        togglePause();
      }
    });

    global.addEventListener('pagehide', clearTimers);

    setupBoard(false);
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.MemoryLogic = { fisherYatesShuffle };
})(window);
