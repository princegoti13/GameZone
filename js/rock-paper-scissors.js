/**
 * GameZone — Game 4: Rock Paper Scissors
 * Random independent CPU selection, countdown animation, Single/Bo3/Bo5/Unlimited modes.
 */
(function (global) {
  'use strict';

  const CHOICES = ['rock', 'paper', 'scissors'];
  const EMOJIS = { rock: '✊', paper: '✋', scissors: '✌️' };
  const TARGET_WINS = { single: 1, bo3: 2, bo5: 3, unlimited: Infinity };

  function resolveRound(playerChoice, cpuChoice) {
    if (playerChoice === cpuChoice) return 'draw';
    if (
      (playerChoice === 'rock' && cpuChoice === 'scissors') ||
      (playerChoice === 'paper' && cpuChoice === 'rock') ||
      (playerChoice === 'scissors' && cpuChoice === 'paper')
    ) {
      return 'win';
    }
    return 'loss';
  }

  function randomCpuChoice() {
    return CHOICES[Math.floor(Math.random() * CHOICES.length)];
  }

  document.addEventListener('DOMContentLoaded', () => {
    const choiceBtns = Array.from(document.querySelectorAll('.rps-choice-btn'));
    if (!choiceBtns.length) return;

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const modeSelect = document.getElementById('rps-mode');
    const startBtn = document.getElementById('rps-start-btn');
    const restartBtn = document.getElementById('rps-restart-btn');

    const playerLabelEl = document.getElementById('rps-player-label');
    const arenaPlayerEl = document.getElementById('rps-arena-player');
    const playerScoreEl = document.getElementById('rps-player-score');
    const drawScoreEl = document.getElementById('rps-draw-score');
    const cpuScoreEl = document.getElementById('rps-cpu-score');
    const careerWinsEl = document.getElementById('rps-career-wins');

    const statusEl = document.getElementById('rps-status');
    const playerHandEl = document.getElementById('rps-player-hand');
    const cpuHandEl = document.getElementById('rps-cpu-hand');
    const historyEl = document.getElementById('rps-history');

    const settings = Storage.getSettings();
    const playerName = settings.playerName || 'Player';
    playerLabelEl.textContent = playerName;
    arenaPlayerEl.textContent = playerName;

    const savedMode = Storage.getGameDifficulty('rock-paper-scissors');
    if (['single', 'bo3', 'bo5', 'unlimited'].includes(savedMode)) {
      modeSelect.value = savedMode;
    }

    let playerScore = 0;
    let cpuScore = 0;
    let draws = 0;
    let roundCount = 0;
    let currentStreak = 0;
    let isAnimating = false;
    let matchOver = false;
    let roundTimer = null;

    function clearAnimTimer() {
      if (roundTimer !== null) {
        clearInterval(roundTimer);
        roundTimer = null;
      }
    }

    function setButtonsEnabled(enabled) {
      choiceBtns.forEach((btn) => {
        btn.disabled = !enabled;
      });
    }

    function updateHud() {
      playerScoreEl.textContent = String(playerScore);
      cpuScoreEl.textContent = String(cpuScore);
      drawScoreEl.textContent = String(draws);
      careerWinsEl.textContent = String(Storage.getAll().highScores['rock-paper-scissors'].wins);
    }

    function appendHistory(roundNum, pChoice, cChoice, outcome) {
      const item = document.createElement('div');
      item.className = 'rps-history__item';
      const left = document.createElement('span');
      left.textContent = `Round ${roundNum}: ${EMOJIS[pChoice]} ${pChoice} vs ${EMOJIS[cChoice]} ${cChoice}`;
      const right = document.createElement('strong');
      right.textContent = outcome === 'win' ? 'Win' : outcome === 'loss' ? 'Loss' : 'Draw';
      right.style.color =
        outcome === 'win' ? '#34d399' : outcome === 'loss' ? '#fb7185' : '#fbbf24';
      item.appendChild(left);
      item.appendChild(right);
      historyEl.prepend(item);
    }

    function resetMatch() {
      clearAnimTimer();
      playerScore = 0;
      cpuScore = 0;
      draws = 0;
      roundCount = 0;
      currentStreak = 0;
      isAnimating = false;
      matchOver = false;

      playerHandEl.classList.remove('anim-hand-shake');
      cpuHandEl.classList.remove('anim-hand-shake');
      playerHandEl.textContent = '✊';
      cpuHandEl.textContent = '✊';
      historyEl.innerHTML = '';
      setButtonsEnabled(true);

      const target = TARGET_WINS[modeSelect.value];
      statusEl.textContent = Number.isFinite(target)
        ? `First to ${target} win${target > 1 ? 's' : ''}! Pick Rock, Paper, or Scissors.`
        : 'Unlimited Mode: Pick Rock, Paper, or Scissors!';
      updateHud();
    }

    function finishMatch(playerWon) {
      matchOver = true;
      setButtonsEnabled(false);

      if (playerWon) Audio.win();
      else Audio.lose();

      Storage.recordGameResult({
        gameId: 'rock-paper-scissors',
        outcome: playerWon ? 'win' : 'loss',
        difficulty: modeSelect.value,
        mode: modeSelect.value,
        streak: currentStreak,
        scoreLabel: `${playerScore} - ${cpuScore} (Draws: ${draws})`
      });
      updateHud();

      UI.showGameResultModal({
        icon: playerWon ? '🏆' : '🤖',
        title: playerWon ? `${playerName} Wins the Match!` : 'Computer Wins the Match!',
        message: `Final Score: ${playerScore} - ${cpuScore} (${draws} draws).`,
        isVictory: playerWon,
        onPlayAgain: resetMatch
      });
    }

    function playRound(playerChoice) {
      if (isAnimating || matchOver) return;
      isAnimating = true;
      setButtonsEnabled(false);

      playerHandEl.textContent = '✊';
      cpuHandEl.textContent = '✊';
      playerHandEl.classList.add('anim-hand-shake');
      cpuHandEl.classList.add('anim-hand-shake');

      const beats = ['Rock...', 'Paper...', 'Scissors!'];
      let step = 0;
      statusEl.textContent = beats[0];
      Audio.countdown(false);

      clearAnimTimer();
      roundTimer = setInterval(() => {
        step += 1;
        if (step < beats.length) {
          statusEl.textContent = beats[step];
          Audio.countdown(step === beats.length - 1);
          return;
        }

        clearAnimTimer();
        playerHandEl.classList.remove('anim-hand-shake');
        cpuHandEl.classList.remove('anim-hand-shake');

        const cpuChoice = randomCpuChoice();
        const outcome = resolveRound(playerChoice, cpuChoice);
        roundCount += 1;

        playerHandEl.textContent = EMOJIS[playerChoice];
        cpuHandEl.textContent = EMOJIS[cpuChoice];

        if (outcome === 'win') {
          playerScore += 1;
          currentStreak += 1;
          Audio.match();
          statusEl.textContent = `You Win Round ${roundCount}! ${playerChoice} beats ${cpuChoice}.`;
        } else if (outcome === 'loss') {
          cpuScore += 1;
          currentStreak = 0;
          Audio.mismatch();
          statusEl.textContent = `Computer Wins Round ${roundCount}! ${cpuChoice} beats ${playerChoice}.`;
        } else {
          draws += 1;
          Audio.draw();
          statusEl.textContent = `Round ${roundCount} is a Draw! Both chose ${playerChoice}.`;
        }

        appendHistory(roundCount, playerChoice, cpuChoice, outcome);
        updateHud();

        // In Unlimited mode, record each completed round directly so stats persist immediately
        if (modeSelect.value === 'unlimited') {
          Storage.recordGameResult({
            gameId: 'rock-paper-scissors',
            outcome,
            difficulty: 'unlimited',
            mode: 'unlimited',
            streak: currentStreak,
            allowRapid: true,
            scoreLabel: `${playerChoice} vs ${cpuChoice}`
          });
          updateHud();
        }

        isAnimating = false;
        const target = TARGET_WINS[modeSelect.value];
        if (playerScore >= target) {
          finishMatch(true);
        } else if (cpuScore >= target) {
          finishMatch(false);
        } else {
          setButtonsEnabled(true);
        }
      }, 240);
    }

    choiceBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        playRound(btn.getAttribute('data-choice'));
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === 'r') playRound('rock');
      else if (k === 'p') playRound('paper');
      else if (k === 's') playRound('scissors');
    });

    modeSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('rock-paper-scissors', modeSelect.value);
      resetMatch();
    });

    startBtn.addEventListener('click', () => {
      Audio.click();
      resetMatch();
    });

    restartBtn.addEventListener('click', () => {
      Audio.click();
      resetMatch();
    });

    global.addEventListener('pagehide', clearAnimTimer);

    resetMatch();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.RPSLogic = { resolveRound, randomCpuChoice };
})(window);
