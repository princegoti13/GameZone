/**
 * GameZone — Per-Game Top 10 Leaderboard Controller (leaderboard.html)
 * Highlights Ranks #1-#3, uses plain nameplates for #4-#10, and syncs live 7-day scores.
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const pageRoot = document.getElementById('leaderboard-page');
    if (!pageRoot || !global.GameZone || !global.GameZone.Storage) return;

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;

    const gameIcon = document.getElementById('lb-game-icon');
    const gameTitle = document.getElementById('lb-game-title');
    const playBtn = document.getElementById('lb-play-btn');
    const refreshBtn = document.getElementById('lb-refresh-btn');
    const chipsWrap = document.getElementById('lb-game-chips');
    const boardHeading = document.getElementById('lb-board-heading');
    const syncPill = document.getElementById('lb-sync-pill');
    const listEl = document.getElementById('lb-list');

    const catalog = Storage.CATALOG || [];
    const validIds = new Set(catalog.map((g) => g.id));

    const rawSearch = global.location && typeof global.location.search === 'string' ? global.location.search : '';
    const params = typeof URLSearchParams === 'function' ? new URLSearchParams(rawSearch) : null;
    const requestedGame = params ? params.get('game') : '';
    let activeGameId = validIds.has(requestedGame) ? requestedGame : (catalog[0] ? catalog[0].id : 'tic-tac-toe');
    let cachedPlayers = Storage.getAllPlayers();

    function getMeta(gid) {
      return catalog.find((g) => g.id === gid) || catalog[0];
    }

    function renderGameChips() {
      if (!chipsWrap) return;
      chipsWrap.innerHTML = '';
      catalog.forEach((g) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `chip ${g.id === activeGameId ? 'is-active' : ''}`;
        btn.setAttribute('data-lb-game', g.id);
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', String(g.id === activeGameId));
        btn.textContent = g.title;
        btn.addEventListener('click', () => {
          if (Audio) Audio.click();
          activeGameId = g.id;
          if (global.history && typeof global.history.replaceState === 'function') {
            try {
              global.history.replaceState(null, '', `leaderboard.html?game=${encodeURIComponent(activeGameId)}`);
            } catch (_err) {}
          }
          renderGameChips();
          renderLeaderboard();
        });
        chipsWrap.appendChild(btn);
      });
    }

    function buildRankBadge(rankIndex) {
      if (rankIndex === 0) return '🥇 #1';
      if (rankIndex === 1) return '🥈 #2';
      if (rankIndex === 2) return '🥉 #3';
      return `#${rankIndex + 1}`;
    }

    function getRowClass(rankIndex) {
      if (rankIndex === 0) return 'lb-row lb-row--rank1';
      if (rankIndex === 1) return 'lb-row lb-row--rank2';
      if (rankIndex === 2) return 'lb-row lb-row--rank3';
      return 'lb-row lb-row--plain';
    }

    function renderLeaderboard() {
      const meta = getMeta(activeGameId);
      if (meta) {
        if (gameIcon) {
          gameIcon.src = meta.icon;
          gameIcon.alt = meta.title;
        }
        if (gameTitle) gameTitle.textContent = `${meta.title} Leaderboard`;
        if (playBtn) {
          playBtn.href = meta.url;
          playBtn.textContent = `▶ Play ${meta.title}`;
        }
        if (boardHeading) {
          const isWinMode = typeof Storage.isWinBasedGame === 'function'
            ? Storage.isWinBasedGame(meta.id)
            : ['tic-tac-toe', 'rock-paper-scissors', 'memory', 'air-hockey', 'minesweeper', 'ludo'].includes(meta.id);
          boardHeading.textContent = isWinMode ? 'Top 10 Players (By Wins)' : 'Top 10 Players (By Score)';
        }
      }

      if (!listEl) return;
      const rows = Storage.getGameLeaderboard(activeGameId, cachedPlayers);
      const activePlayer = Storage.getActivePlayer();
      const activeId = activePlayer ? activePlayer.id : '';

      listEl.innerHTML = '';
      if (rows.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.textContent = `No scores recorded yet for ${meta ? meta.title : activeGameId} in this 7-day cycle. Play a match to claim Rank #1!`;
        listEl.appendChild(empty);
        return;
      }

      rows.forEach((row, idx) => {
        const el = document.createElement('div');
        el.className = getRowClass(idx);

        const left = document.createElement('div');
        left.className = 'lb-row__left';

        const rankEl = document.createElement('span');
        rankEl.className = 'lb-row__rank';
        rankEl.textContent = buildRankBadge(idx);

        const info = document.createElement('div');
        info.className = 'lb-row__info';

        const nameEl = document.createElement('div');
        nameEl.className = 'lb-row__name';
        const avMeta = typeof Storage.getAvatarMeta === 'function' ? Storage.getAvatarMeta(row.avatarId) : { emoji: '🎮' };
        nameEl.textContent = `${avMeta.emoji} ${row.id === activeId ? `${row.name} (You)` : row.name}`;

        const metaEl = document.createElement('div');
        metaEl.className = 'lb-row__meta';
        metaEl.textContent = row.isWinMode
          ? `${row.wins} Wins • ${row.played} Played`
          : `Best Single Run: ${row.bestScore} pts • ${row.played} Played`;

        info.appendChild(nameEl);
        info.appendChild(metaEl);
        left.appendChild(rankEl);
        left.appendChild(info);

        const scoreEl = document.createElement('div');
        scoreEl.className = 'lb-row__score';
        scoreEl.textContent = row.scoreDisplay;

        el.appendChild(left);
        el.appendChild(scoreEl);
        listEl.appendChild(el);
      });
    }

    async function loadCloudLeaderboard() {
      cachedPlayers = Storage.getAllPlayers();
      renderLeaderboard();
      if (typeof Storage.fetchAllPlayersWithCloud === 'function') {
        const res = await Storage.fetchAllPlayersWithCloud();
        if (res && Array.isArray(res.players)) {
          cachedPlayers = res.players;
          if (syncPill) {
            const ap = Storage.getActivePlayer();
            if (ap) {
              const startTs = Number(ap.cycleStartedAt) || Number(ap.registeredAt) || Date.now();
              const resetStr = new Date(startTs + 7 * 24 * 60 * 60 * 1000).toLocaleString();
              syncPill.textContent = res.source === 'cloud' ? `☁️ Live · Resets: ${resetStr}` : `⏱️ Resets: ${resetStr}`;
            } else {
              syncPill.textContent = res.source === 'cloud' ? '☁️ Live 7-Day Board' : '⏱️ 7-Day Local Board';
            }
          }
          renderLeaderboard();
        }
      }
    }

    if (refreshBtn) {
      refreshBtn.addEventListener('click', async () => {
        if (Audio) Audio.click();
        refreshBtn.disabled = true;
        refreshBtn.textContent = '⏳ Refreshing...';
        try {
          await loadCloudLeaderboard();
        } finally {
          refreshBtn.disabled = false;
          refreshBtn.textContent = '🔄 Refresh';
        }
      });
    }

    renderGameChips();
    loadCloudLeaderboard();
  });
})(window);
