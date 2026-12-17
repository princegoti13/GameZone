/**
 * GameZone — Scoreboard & Achievements Page Controller (20 Games + 41 Badges)
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const root = document.getElementById('scoreboard-page');
    if (!root) return;

    const Storage = global.GameZone.Storage;
    const UI = global.GameZone.UI;
    const Audio = global.GameZone.Audio;
    const Achievements = global.GameZone.Achievements;

    function renderScoreboard() {
      const data = Storage.getAll();
      const s = data.stats;
      const hs = data.highScores;
      const cum = s.cumulative || {};

      UI.animateCounter(document.getElementById('sb-total-played'), s.totalPlayed);
      UI.animateCounter(document.getElementById('sb-total-wins'), s.totalWins);
      UI.animateCounter(document.getElementById('sb-total-losses'), s.totalLosses);
      UI.animateCounter(document.getElementById('sb-total-draws'), s.totalDraws);
      document.getElementById('sb-best-time').textContent =
        s.bestMemoryTime !== null ? `${s.bestMemoryTime}s` : '--';

      const coinsEl = document.getElementById('sb-virtual-coins');
      if (coinsEl) UI.animateCounter(coinsEl, cum.virtualCoins || 0);

      // High Scores Table for all 10 games
      const hsBody = document.getElementById('sb-highscores-body');
      hsBody.innerHTML = '';

      const rows = [
        {
          game: 'Tic Tac Toe',
          detail: `Total Victories: ${hs['tic-tac-toe'].wins}`,
          played: s.gamesPlayedByGame['tic-tac-toe'] || 0
        },
        {
          game: 'Snake Game',
          detail: `Easy: ${hs.snake.easy} | Medium: ${hs.snake.medium} | Hard: ${hs.snake.hard}`,
          played: s.gamesPlayedByGame.snake || 0
        },
        {
          game: 'Memory Card Matching',
          detail: ['easy', 'medium', 'hard']
            .map((d) => {
              const slot = hs.memory[d];
              const label = d.charAt(0).toUpperCase() + d.slice(1);
              return slot.bestTime !== null
                ? `${label}: ${slot.bestTime}s (${slot.minMoves} moves)`
                : `${label}: --`;
            })
            .join(' | '),
          played: s.gamesPlayedByGame.memory || 0
        },
        {
          game: 'Rock Paper Scissors',
          detail: `Match Wins: ${hs['rock-paper-scissors'].wins} | Best Streak: ${hs['rock-paper-scissors'].bestStreak}`,
          played: s.gamesPlayedByGame['rock-paper-scissors'] || 0
        },
        {
          game: 'Whack-a-Mole',
          detail: `Easy: ${hs['whack-a-mole'].easy} | Medium: ${hs['whack-a-mole'].medium} | Hard: ${hs['whack-a-mole'].hard}`,
          played: s.gamesPlayedByGame['whack-a-mole'] || 0
        },
        {
          game: 'Brick Breaker',
          detail: `Easy: ${hs['brick-breaker'].easy} | Medium: ${hs['brick-breaker'].medium} | Hard: ${hs['brick-breaker'].hard} | Max Lv: ${hs['brick-breaker'].maxLevel}`,
          played: s.gamesPlayedByGame['brick-breaker'] || 0
        },
        {
          game: 'Flappy Bird',
          detail: `Easy: ${hs['flappy-bird'].easy} | Medium: ${hs['flappy-bird'].medium} | Hard: ${hs['flappy-bird'].hard} | Pipes: ${cum.flappyPipesPassed || 0}`,
          played: s.gamesPlayedByGame['flappy-bird'] || 0
        },
        {
          game: '2048 Puzzle',
          detail: `Easy (5x5): ${hs['2048'].easy} | Classic (4x4): ${hs['2048'].classic} | Hard (3x3): ${hs['2048'].hard}`,
          played: s.gamesPlayedByGame['2048'] || 0
        },
        {
          game: 'Car Racing',
          detail: `Easy: ${hs['car-racing'].easy} | Medium: ${hs['car-racing'].medium} | Hard: ${hs['car-racing'].hard} | Best Dist: ${hs['car-racing'].bestDistance}m`,
          played: s.gamesPlayedByGame['car-racing'] || 0
        },
        {
          game: 'Bubble Shooter',
          detail: `Easy: ${hs['bubble-shooter'].easy} | Medium: ${hs['bubble-shooter'].medium} | Hard: ${hs['bubble-shooter'].hard} | Max Lv: ${hs['bubble-shooter'].maxLevel}`,
          played: s.gamesPlayedByGame['bubble-shooter'] || 0
        },
        {
          game: 'Tetris',
          detail: `Easy: ${hs.tetris.easy} | Medium: ${hs.tetris.medium} | Hard: ${hs.tetris.hard} | Best Lines: ${hs.tetris.bestLines}`,
          played: s.gamesPlayedByGame.tetris || 0
        },
        {
          game: 'Dinosaur Run',
          detail: `Easy: ${hs['dinosaur-run'].easy} | Medium: ${hs['dinosaur-run'].medium} | Hard: ${hs['dinosaur-run'].hard} | Best Dist: ${hs['dinosaur-run'].bestDistance}m`,
          played: s.gamesPlayedByGame['dinosaur-run'] || 0
        },
        {
          game: 'Fruit Slice',
          detail: `Classic: ${hs['fruit-slice'].classic} | Zen: ${hs['fruit-slice'].zen} | Arcade: ${hs['fruit-slice'].arcade} | Sliced: ${cum.fruitsSliced || 0}`,
          played: s.gamesPlayedByGame['fruit-slice'] || 0
        },
        {
          game: 'Basketball Shoot',
          detail: `Practice: ${hs['basketball-shoot'].practice} | Time: ${hs['basketball-shoot'].time} | Challenge: ${hs['basketball-shoot'].challenge} | Baskets: ${cum.basketsScored || 0}`,
          played: s.gamesPlayedByGame['basketball-shoot'] || 0
        },
        {
          game: 'Candy Match',
          detail: `Relax: ${hs['candy-match'].relax} | Challenge: ${hs['candy-match'].challenge} | Time: ${hs['candy-match'].time} | Max Lv: ${hs['candy-match'].maxLevel}`,
          played: s.gamesPlayedByGame['candy-match'] || 0
        },
        {
          game: 'Air Hockey',
          detail: `Wins: ${hs['air-hockey'].wins} | High: Easy ${hs['air-hockey'].easy} / Med ${hs['air-hockey'].medium} / Hard ${hs['air-hockey'].hard}`,
          played: s.gamesPlayedByGame['air-hockey'] || 0
        },
        {
          game: 'Minesweeper',
          detail: [
            { label: 'Easy', key: 'easyBest' },
            { label: 'Medium', key: 'mediumBest' },
            { label: 'Hard', key: 'hardBest' }
          ]
            .map((d) => `${d.label}: ${hs.minesweeper[d.key] !== null ? `${hs.minesweeper[d.key]}s` : '--'}`)
            .join(' | ') + ` | Wins: ${hs.minesweeper.wins}`,
          played: s.gamesPlayedByGame.minesweeper || 0
        },
        {
          game: 'Archery Master',
          detail: `Best Classic: ${hs['archery-master'].classic} | Time: ${hs['archery-master'].time} | Max Lv: ${hs['archery-master'].maxLevel} | Bullseyes: ${cum.archeryBullseyes || 0}`,
          played: s.gamesPlayedByGame['archery-master'] || 0
        },
        {
          game: 'Stack Tower',
          detail: `Classic: ${hs['stack-tower'].classic} | Time: ${hs['stack-tower'].time} | Precision: ${hs['stack-tower'].precision} | Max Height: ${hs['stack-tower'].bestHeight}`,
          played: s.gamesPlayedByGame['stack-tower'] || 0
        },
        {
          game: 'Ludo',
          detail: `Match Wins: ${hs.ludo.wins} | Completed: ${hs.ludo.completed} | Captures: ${hs.ludo.captures}`,
          played: s.gamesPlayedByGame.ludo || 0
        }
      ];

      rows.forEach((r) => {
        const tr = document.createElement('tr');
        const tdGame = document.createElement('td');
        tdGame.textContent = r.game;
        const tdDetail = document.createElement('td');
        tdDetail.textContent = r.detail;
        const tdPlayed = document.createElement('td');
        tdPlayed.textContent = String(r.played);
        tr.appendChild(tdGame);
        tr.appendChild(tdDetail);
        tr.appendChild(tdPlayed);
        hsBody.appendChild(tr);
      });

      // Achievements Gallery
      const achGrid = document.getElementById('sb-achievements-grid');
      achGrid.innerHTML = '';
      Achievements.LIST.forEach((ach) => {
        const unlocked = data.achievements.includes(ach.id);
        const card = document.createElement('div');
        card.className = `glass-card achievement-card ${unlocked ? 'is-unlocked' : ''}`;

        const badge = document.createElement('div');
        badge.className = 'achievement-card__badge';
        badge.textContent = unlocked ? ach.icon : '🔒';

        const info = document.createElement('div');
        const title = document.createElement('h3');
        title.style.fontSize = '0.98rem';
        title.textContent = ach.title;
        const desc = document.createElement('p');
        desc.style.fontSize = '0.84rem';
        desc.style.color = 'var(--text-secondary)';
        desc.textContent = ach.description;
        const state = document.createElement('span');
        state.className = `badge ${unlocked ? 'badge--easy' : ''}`;
        state.style.marginTop = '8px';
        state.textContent = unlocked ? 'Unlocked' : 'Locked';

        info.appendChild(title);
        info.appendChild(desc);
        info.appendChild(state);
        card.appendChild(badge);
        card.appendChild(info);
        achGrid.appendChild(card);
      });

      // Recent History Table
      const histBody = document.getElementById('sb-history-body');
      histBody.innerHTML = '';
      if (!data.history.length) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 5;
        td.style.textContent = 'No match history recorded yet. Play any game to see your history here!';
        td.style.color = 'var(--text-secondary)';
        tr.appendChild(td);
        histBody.appendChild(tr);
      } else {
        data.history.forEach((item) => {
          const tr = document.createElement('tr');
          const tdGame = document.createElement('td');
          tdGame.textContent = item.gameTitle;
          const tdDiff = document.createElement('td');
          tdDiff.textContent = item.difficulty;
          const tdOut = document.createElement('td');
          tdOut.textContent = item.outcome.toUpperCase();
          const tdScore = document.createElement('td');
          tdScore.textContent = item.scoreLabel;
          const tdDate = document.createElement('td');
          tdDate.textContent = new Date(item.timestamp).toLocaleString();

          tr.appendChild(tdGame);
          tr.appendChild(tdDiff);
          tr.appendChild(tdOut);
          tr.appendChild(tdScore);
          tr.appendChild(tdDate);
          histBody.appendChild(tr);
        });
      }
    }

    const clearBtn = document.getElementById('sb-clear-history');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        Audio.click();
        UI.showConfirmModal({
          title: 'Clear Recent History?',
          message: 'This will remove your recent match log while keeping high scores and badges.',
          confirmLabel: 'Clear History',
          onConfirm: () => {
            Storage.clearHistory();
            renderScoreboard();
            UI.showToast('History Cleared', 'Your recent game history has been cleared.', '🧹');
          }
        });
      });
    }

    renderScoreboard();
  });
})(window);
