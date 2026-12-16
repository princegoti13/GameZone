/**
 * GameZone — Hidden Admin Dashboard (pgadmin.html)
 * Renders registered player data and per-game scores card-wise safely using textContent.
 */
(function (global) {
  'use strict';

  function formatDate(ts) {
    if (!ts) return '--';
    try {
      return new Date(ts).toLocaleString();
    } catch (_err) {
      return '--';
    }
  }

  function getInitials(name) {
    const parts = String(name || 'P').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'P';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  function buildPlayerCard(player) {
    const card = document.createElement('article');
    card.className = 'glass-card player-admin-card';

    const head = document.createElement('div');
    head.className = 'player-admin-card__head';

    const identity = document.createElement('div');
    identity.className = 'player-admin-card__identity';

    const avatar = document.createElement('div');
    avatar.className = 'player-admin-card__avatar';
    avatar.textContent = getInitials(player.name);

    const meta = document.createElement('div');
    const nameEl = document.createElement('h2');
    nameEl.className = 'player-admin-card__name';
    nameEl.textContent = player.name || 'Player';

    const mobileEl = document.createElement('div');
    mobileEl.className = 'player-admin-card__mobile';
    mobileEl.textContent = `📱 ${player.mobile || '--'}`;

    meta.appendChild(nameEl);
    meta.appendChild(mobileEl);
    identity.appendChild(avatar);
    identity.appendChild(meta);
    head.appendChild(identity);

    const metrics = document.createElement('div');
    metrics.className = 'player-admin-metrics';

    const metricDefs = [
      { label: 'Games', value: String(player.totalPlayed || 0) },
      { label: 'Wins', value: String(player.totalWins || 0) },
      { label: 'Total Score', value: String(player.totalScore || 0) }
    ];
    metricDefs.forEach((m) => {
      const box = document.createElement('div');
      box.className = 'player-admin-metric';
      const lbl = document.createElement('span');
      lbl.className = 'player-admin-metric__label';
      lbl.textContent = m.label;
      const val = document.createElement('span');
      val.className = 'player-admin-metric__val';
      val.textContent = m.value;
      box.appendChild(lbl);
      box.appendChild(val);
      metrics.appendChild(box);
    });

    const scoresBox = document.createElement('div');
    scoresBox.className = 'player-admin-scores';

    const scoresTitle = document.createElement('div');
    scoresTitle.className = 'player-admin-scores__title';
    scoresTitle.textContent = 'Game Scores';
    scoresBox.appendChild(scoresTitle);

    const gameEntries = Object.entries(player.gameScores || {});
    if (gameEntries.length === 0) {
      const emptyRow = document.createElement('div');
      emptyRow.className = 'player-admin-score-row';
      const label = document.createElement('span');
      label.className = 'player-admin-score-row__game';
      label.textContent = 'No games played yet';
      const val = document.createElement('span');
      val.className = 'player-admin-score-row__val';
      val.textContent = '--';
      emptyRow.appendChild(label);
      emptyRow.appendChild(val);
      scoresBox.appendChild(emptyRow);
    } else {
      gameEntries
        .sort((a, b) => (b[1].bestScore || 0) - (a[1].bestScore || 0))
        .forEach(([gid, info]) => {
          const row = document.createElement('div');
          row.className = 'player-admin-score-row';

          const gameSpan = document.createElement('span');
          gameSpan.className = 'player-admin-score-row__game';
          gameSpan.textContent = `${info.title || gid} (${info.played || 0}x)`;

          const valSpan = document.createElement('span');
          valSpan.className = 'player-admin-score-row__val';
          valSpan.textContent = info.bestLabel || `${info.bestScore || 0} pts`;

          row.appendChild(gameSpan);
          row.appendChild(valSpan);
          scoresBox.appendChild(row);
        });
    }

    const foot = document.createElement('div');
    foot.className = 'player-admin-card__foot';
    const regSpan = document.createElement('span');
    regSpan.textContent = `Joined: ${formatDate(player.registeredAt)}`;
    const activeSpan = document.createElement('span');
    activeSpan.textContent = `Last: ${formatDate(player.lastActiveAt)}`;
    foot.appendChild(regSpan);
    foot.appendChild(activeSpan);

    card.appendChild(head);
    card.appendChild(metrics);
    card.appendChild(scoresBox);
    card.appendChild(foot);
    return card;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const pageRoot = document.getElementById('pgadmin-page');
    if (!pageRoot || !global.GameZone || !global.GameZone.Storage) return;

    const Storage = global.GameZone.Storage;
    const grid = document.getElementById('admin-players-grid');
    const searchInput = document.getElementById('admin-player-search');
    const refreshBtn = document.getElementById('admin-refresh-btn');
    const totalPlayersEl = document.getElementById('admin-total-players');
    const totalSessionsEl = document.getElementById('admin-total-sessions');
    const syncBadge = document.getElementById('admin-sync-badge');

    let allPlayers = [];

    function renderCards() {
      const q = searchInput ? searchInput.value.trim().toLowerCase() : '';
      const filtered = allPlayers.filter((p) => {
        if (!q) return true;
        return String(p.name || '').toLowerCase().includes(q) || String(p.mobile || '').includes(q);
      });

      if (totalPlayersEl) totalPlayersEl.textContent = String(allPlayers.length);
      if (totalSessionsEl) {
        const sum = allPlayers.reduce((acc, p) => acc + (Number(p.totalPlayed) || 0), 0);
        totalSessionsEl.textContent = String(sum);
      }

      grid.innerHTML = '';
      if (filtered.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'glass-card empty-state';
        empty.style.gridColumn = '1 / -1';
        empty.textContent = allPlayers.length === 0
          ? 'No registered players found yet on this storage.'
          : 'No players match your search.';
        grid.appendChild(empty);
        return;
      }

      filtered.forEach((p) => {
        grid.appendChild(buildPlayerCard(p));
      });
    }

    async function loadAndRender() {
      allPlayers = Storage.getAllPlayers();
      renderCards();
      if (typeof Storage.fetchAllPlayersWithCloud === 'function') {
        const res = await Storage.fetchAllPlayersWithCloud();
        if (res && Array.isArray(res.players)) {
          allPlayers = res.players;
          if (syncBadge) {
            syncBadge.textContent = res.source === 'cloud' ? '☁️ Cloud + Local Sync' : '💾 Local Storage';
          }
          renderCards();
        }
      }
    }

    if (searchInput) {
      searchInput.addEventListener('input', renderCards);
    }

    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        if (global.GameZone.Audio) global.GameZone.Audio.click();
        loadAndRender();
      });
    }

    loadAndRender();
  });
})(window);
