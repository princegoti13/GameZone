/**
 * GameZone — Password-Protected Admin Portal (modelok.html)
 * Uses irreversible salted SHA-256 hash verification; no plaintext password is stored anywhere.
 * Renders player data and game scores card-wise safely using textContent only after unlock.
 */
(function (global) {
  'use strict';

  const AUTH_SALT = 'gz::mlk::2026::';
  const EXPECTED_DIGEST = '7446ce0713948258284eadcdc9ab2aafc0ba0c7752b45e9de51c57a8cf41b6f4';
  const ERROR_HIDE_MS = 5000;

  // Standard FIPS 180-4 SHA-256 (UTF-8) so verification works over https, http, and file://
  function sha256Hex(str) {
    const bytes = [];
    const text = String(str || '');
    for (let i = 0; i < text.length; i += 1) {
      let code = text.charCodeAt(i);
      if (code < 0x80) {
        bytes.push(code);
      } else if (code < 0x800) {
        bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
        const next = text.charCodeAt(i + 1);
        const cp = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        i += 1;
        bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      } else {
        bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      }
    }

    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];

    const H = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];

    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    const highBits = Math.floor(bitLen / 0x100000000);
    const lowBits = bitLen >>> 0;
    bytes.push((highBits >>> 24) & 0xff, (highBits >>> 16) & 0xff, (highBits >>> 8) & 0xff, highBits & 0xff);
    bytes.push((lowBits >>> 24) & 0xff, (lowBits >>> 16) & 0xff, (lowBits >>> 8) & 0xff, lowBits & 0xff);

    const rotr = (n, x) => (x >>> n) | (x << (32 - n));
    const W = new Array(64);

    for (let offset = 0; offset < bytes.length; offset += 64) {
      for (let i = 0; i < 16; i += 1) {
        const j = offset + i * 4;
        W[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
      }
      for (let i = 16; i < 64; i += 1) {
        const s0 = rotr(7, W[i - 15]) ^ rotr(18, W[i - 15]) ^ (W[i - 15] >>> 3);
        const s1 = rotr(17, W[i - 2]) ^ rotr(19, W[i - 2]) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }

      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i += 1) {
        const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
        const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }

      H[0] = (H[0] + a) >>> 0;
      H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0;
      H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0;
      H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0;
      H[7] = (H[7] + h) >>> 0;
    }

    return H.map((x) => x.toString(16).padStart(8, '0')).join('');
  }

  function verifyPassword(rawInput) {
    if (typeof rawInput !== 'string' || !rawInput) return false;
    return sha256Hex(`${AUTH_SALT}${rawInput}`) === EXPECTED_DIGEST;
  }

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

  function buildPlayerCard(player, onToggleBlock, onDeletePlayer) {
    const Storage = global.GameZone && global.GameZone.Storage;
    const now = Date.now();
    const isNew = Storage && typeof Storage.isNewUser === 'function' ? Storage.isNewUser(player, now) : false;
    const isOnline = Storage && typeof Storage.isPlayerOnline === 'function' ? Storage.isPlayerOnline(player, now) : false;

    const card = document.createElement('article');
    card.className = `glass-card player-admin-card ${player.blocked ? 'player-admin-card--blocked' : ''}`;

    const head = document.createElement('div');
    head.className = 'player-admin-card__head';

    const identity = document.createElement('div');
    identity.className = 'player-admin-card__identity';

    const avatarWrap = document.createElement('div');
    avatarWrap.className = 'player-admin-avatar-wrap';

    const avatar = document.createElement('div');
    avatar.className = 'player-admin-card__avatar';
    if (Storage && typeof Storage.getAvatarMeta === 'function' && player.avatarId) {
      const avMeta = Storage.getAvatarMeta(player.avatarId);
      avatar.textContent = avMeta.emoji;
      avatar.style.background = avMeta.bg;
    } else {
      avatar.textContent = getInitials(player.name);
    }

    const statusDot = document.createElement('span');
    statusDot.className = `player-status-dot ${isOnline ? 'player-status-dot--online' : 'player-status-dot--offline'}`;
    statusDot.title = isOnline ? 'Online (Playing Live)' : 'Offline (Website Closed)';
    statusDot.setAttribute('aria-label', isOnline ? 'Online' : 'Offline');

    avatarWrap.appendChild(avatar);
    avatarWrap.appendChild(statusDot);

    const meta = document.createElement('div');
    const nameRow = document.createElement('div');
    nameRow.className = 'player-admin-name-row';

    const nameEl = document.createElement('h2');
    nameEl.className = 'player-admin-card__name';
    nameEl.textContent = player.name || 'Player';
    nameRow.appendChild(nameEl);

    if (isNew) {
      const newBadge = document.createElement('span');
      newBadge.className = 'badge badge-new-user';
      newBadge.textContent = 'NEW USER';
      nameRow.appendChild(newBadge);
    }

    const mobileEl = document.createElement('div');
    mobileEl.className = 'player-admin-card__mobile';
    mobileEl.textContent = `📱 ${player.mobile || '--'} · ${isOnline ? 'Online' : 'Offline'}`;

    meta.appendChild(nameRow);
    meta.appendChild(mobileEl);
    identity.appendChild(avatarWrap);
    identity.appendChild(meta);
    head.appendChild(identity);

    if (player.blocked) {
      const blockedBadge = document.createElement('span');
      blockedBadge.className = 'badge badge--hard';
      blockedBadge.textContent = '🚫 Blocked';
      head.appendChild(blockedBadge);
    }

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
    scoresTitle.textContent = 'Last 5 Games Played';
    scoresBox.appendChild(scoresTitle);

    const recentList = Array.isArray(player.recentGames) ? player.recentGames.slice(0, 5) : [];
    if (recentList.length > 0) {
      recentList.forEach((g) => {
        const row = document.createElement('div');
        row.className = 'player-admin-score-row';

        const gameSpan = document.createElement('span');
        gameSpan.className = 'player-admin-score-row__game';
        gameSpan.textContent = `${g.title || g.gameId} (${g.difficulty || 'medium'})`;

        const valSpan = document.createElement('span');
        valSpan.className = 'player-admin-score-row__val';
        valSpan.textContent = g.scoreLabel || `${g.score || 0} pts`;

        row.appendChild(gameSpan);
        row.appendChild(valSpan);
        scoresBox.appendChild(row);
      });
    } else {
      const gameEntries = Object.entries(player.gameScores || {}).slice(0, 5);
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
        gameEntries.forEach(([gid, info]) => {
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
    }

    const foot = document.createElement('div');
    foot.className = 'player-admin-card__foot';
    const regSpan = document.createElement('span');
    regSpan.textContent = `Last: ${formatDate(player.lastActiveAt)}`;
    const cycleStart = Number(player.cycleStartedAt) || Number(player.registeredAt) || Date.now();
    const expiryDate = formatDate(cycleStart + 7 * 24 * 60 * 60 * 1000);
    const activeSpan = document.createElement('span');
    activeSpan.textContent = `Resets: ${expiryDate}`;
    foot.appendChild(regSpan);
    foot.appendChild(activeSpan);

    const actionBar = document.createElement('div');
    actionBar.className = 'player-admin-card__actions';
    const blockBtn = document.createElement('button');
    blockBtn.type = 'button';
    blockBtn.className = `btn btn--sm ${player.blocked ? 'btn--secondary' : 'btn--danger'} player-admin-block-btn`;
    blockBtn.textContent = player.blocked ? '✅ Unblock User' : '🚫 Block User';
    if (typeof onToggleBlock === 'function') {
      blockBtn.addEventListener('click', () => onToggleBlock(player, blockBtn));
    }
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn btn--sm btn--danger-outline player-admin-delete-btn';
    deleteBtn.textContent = '🗑️ Delete';
    if (typeof onDeletePlayer === 'function') {
      deleteBtn.addEventListener('click', () => onDeletePlayer(player, deleteBtn));
    }
    actionBar.appendChild(blockBtn);
    actionBar.appendChild(deleteBtn);

    card.appendChild(head);
    card.appendChild(metrics);
    card.appendChild(scoresBox);
    card.appendChild(foot);
    card.appendChild(actionBar);
    return card;
  }

  function buildFeedbackCard(item) {
    const card = document.createElement('article');
    card.className = 'glass-card player-admin-card feedback-admin-card';

    const head = document.createElement('div');
    head.className = 'player-admin-card__head';

    const identity = document.createElement('div');
    identity.className = 'player-admin-card__identity';

    const avatar = document.createElement('div');
    avatar.className = 'player-admin-card__avatar';
    avatar.textContent = item.kind === 'bug' ? '🐞' : '⭐';

    const meta = document.createElement('div');
    const nameEl = document.createElement('h2');
    nameEl.className = 'player-admin-card__name';
    nameEl.textContent = item.name || 'Player';

    const subEl = document.createElement('div');
    subEl.className = 'player-admin-card__mobile';
    const subParts = [];
    if (item.mobile) subParts.push(`📱 ${item.mobile}`);
    if (item.email) subParts.push(`✉️ ${item.email}`);
    subEl.textContent = subParts.length ? subParts.join(' · ') : (item.kind === 'bug' ? 'Bug Report' : 'Player Review');

    meta.appendChild(nameEl);
    meta.appendChild(subEl);
    identity.appendChild(avatar);
    identity.appendChild(meta);

    const badge = document.createElement('span');
    badge.className = `badge ${item.kind === 'bug' ? 'badge--hard' : 'badge--easy'}`;
    badge.textContent = item.kind === 'bug' ? 'Bug / Issue' : `${'⭐'.repeat(item.rating || 5)} (${item.rating || 5}/5)`;

    head.appendChild(identity);
    head.appendChild(badge);

    const msgBox = document.createElement('div');
    msgBox.className = 'feedback-admin-message';
    msgBox.textContent = item.message || '';

    const foot = document.createElement('div');
    foot.className = 'player-admin-card__foot';
    const dateSpan = document.createElement('span');
    dateSpan.textContent = formatDate(item.timestamp);

    const ts = Number(item.timestamp) || Date.now();
    const expDate = formatDate(ts + 7 * 24 * 60 * 60 * 1000);
    const expSpan = document.createElement('span');
    expSpan.textContent = `Expires: ${expDate} · ${item.status || 'Submitted'}`;

    foot.appendChild(dateSpan);
    foot.appendChild(expSpan);

    card.appendChild(head);
    card.appendChild(msgBox);
    card.appendChild(foot);
    return card;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const pageRoot = document.getElementById('modelok-page');
    if (!pageRoot || !global.GameZone || !global.GameZone.Storage) return;

    const Storage = global.GameZone.Storage;
    const lockScreen = document.getElementById('modelok-lock-screen');
    const dashboard = document.getElementById('modelok-dashboard');
    const authForm = document.getElementById('modelok-auth-form');
    const passwordInput = document.getElementById('modelok-password-input');
    const toggleVisBtn = document.getElementById('modelok-toggle-vis');
    const authError = document.getElementById('modelok-auth-error');
    const lockBtn = document.getElementById('modelok-lock-btn');

    const grid = document.getElementById('admin-players-grid');
    const feedbackGrid = document.getElementById('admin-feedback-grid');
    const searchInput = document.getElementById('admin-player-search');
    const feedbackSearchInput = document.getElementById('admin-feedback-search');
    const refreshBtn = document.getElementById('admin-refresh-btn');
    const totalPlayersEl = document.getElementById('admin-total-players');
    const totalOnlineEl = document.getElementById('admin-total-online');
    const totalSessionsEl = document.getElementById('admin-total-sessions');
    const totalFeedbackEl = document.getElementById('admin-total-feedback');
    const tabFeedbackCountEl = document.getElementById('admin-tab-feedback-count');
    const tabUsersBtn = document.getElementById('admin-tab-users');
    const tabFeedbackBtn = document.getElementById('admin-tab-feedback');
    const panelUsers = document.getElementById('admin-panel-users');
    const panelFeedback = document.getElementById('admin-panel-feedback');
    const fbFilterBtns = Array.from(document.querySelectorAll('[data-fb-filter]'));
    const syncBadge = document.getElementById('admin-sync-badge');
    const cloudBanner = document.getElementById('admin-cloud-banner');

    let isUnlocked = false;
    let allPlayers = [];
    let allFeedback = [];
    let fbKindFilter = 'all';
    let activeSection = 'users';
    let errTimer = null;

    function getPlayerSignature(player) {
      const now = Date.now();
      const isNew = typeof Storage.isNewUser === 'function' ? Storage.isNewUser(player, now) : false;
      const isOn = typeof Storage.isPlayerOnline === 'function' ? Storage.isPlayerOnline(player, now) : false;
      return JSON.stringify([
        player.name || '',
        player.mobile || '',
        player.avatarId || 'boy-1',
        isNew,
        isOn,
        Boolean(player.blocked),
        player.blockUpdatedAt || 0,
        player.totalPlayed || 0,
        player.totalWins || 0,
        player.totalScore || 0,
        player.lastActiveAt || 0,
        player.recentGames || []
      ]);
    }

    function getFeedbackSignature(item) {
      return JSON.stringify([
        item.kind || '',
        item.name || '',
        item.mobile || '',
        item.email || '',
        item.rating || 0,
        item.message || '',
        item.status || '',
        item.timestamp || 0
      ]);
    }

    function reconcileCards(container, items, getKey, getSig, buildFn, emptyMsg) {
      if (!container) return;
      if (items.length === 0) {
        const onlyEmpty = container.children.length === 1 &&
          container.children[0].classList.contains('empty-state') &&
          container.children[0].textContent === emptyMsg;
        if (onlyEmpty) return;
        container.innerHTML = '';
        const empty = document.createElement('div');
        empty.className = 'glass-card empty-state';
        empty.style.gridColumn = '1 / -1';
        empty.textContent = emptyMsg;
        container.appendChild(empty);
        return;
      }

      const existingMap = new Map();
      Array.from(container.children).forEach((el) => {
        if (el.classList.contains('empty-state')) {
          el.remove();
          return;
        }
        if (el._gzKey) {
          existingMap.set(el._gzKey, el);
        } else {
          el.remove();
        }
      });

      const keepKeys = new Set(items.map((item) => getKey(item)));
      existingMap.forEach((el, k) => {
        if (!keepKeys.has(k)) {
          el.remove();
          existingMap.delete(k);
        }
      });

      // Check if order or card count changed (e.g., user went online/offline or new user added)
      const currentOrder = Array.from(container.children).map((el) => el._gzKey);
      const nextOrder = items.map((item) => getKey(item));
      const orderChanged =
        currentOrder.length !== nextOrder.length ||
        nextOrder.some((k, idx) => currentOrder[idx] !== k);

      if (orderChanged) {
        // Re-sort cards smoothly preserving existing nodes whose data did not change
        const nodes = [];
        items.forEach((item) => {
          const key = getKey(item);
          const sig = getSig(item);
          const existing = existingMap.get(key);
          if (existing && existing._gzSig === sig) {
            nodes.push(existing);
          } else {
            const built = buildFn(item);
            built._gzKey = key;
            built._gzSig = sig;
            nodes.push(built);
          }
        });
        container.innerHTML = '';
        nodes.forEach((n) => container.appendChild(n));
        return;
      }

      items.forEach((item, idx) => {
        const key = getKey(item);
        const sig = getSig(item);
        const existing = existingMap.get(key);
        if (existing) {
          // Leave completely untouched when data has not changed
          if (existing._gzSig === sig) return;
          const updated = buildFn(item);
          updated._gzKey = key;
          updated._gzSig = sig;
          container.replaceChild(updated, existing);
          existingMap.set(key, updated);
        } else {
          const created = buildFn(item);
          created._gzKey = key;
          created._gzSig = sig;
          if (idx === 0 && container.children.length > 0 && typeof container.prepend === 'function') {
            container.prepend(created);
          } else {
            container.appendChild(created);
          }
          existingMap.set(key, created);
        }
      });
    }

    function showAuthError(msg) {
      if (!authError) return;
      authError.textContent = msg;
      authError.classList.add('is-visible');
      if (errTimer) clearTimeout(errTimer);
      errTimer = setTimeout(() => {
        authError.classList.remove('is-visible');
      }, ERROR_HIDE_MS);
    }

    function renderCards() {
      if (!isUnlocked || !grid) return;
      const q = searchInput ? searchInput.value.trim().toLowerCase() : '';
      const now = Date.now();
      const sorted = allPlayers.slice().sort((a, b) => {
        if (typeof Storage.compareAdminPlayers === 'function') {
          return Storage.compareAdminPlayers(a, b, now);
        }
        const aOn = typeof Storage.isPlayerOnline === 'function' ? Storage.isPlayerOnline(a, now) : false;
        const bOn = typeof Storage.isPlayerOnline === 'function' ? Storage.isPlayerOnline(b, now) : false;
        if (aOn !== bOn) return (bOn ? 1 : 0) - (aOn ? 1 : 0);
        const aNew = typeof Storage.isNewUser === 'function' ? Storage.isNewUser(a, now) : false;
        const bNew = typeof Storage.isNewUser === 'function' ? Storage.isNewUser(b, now) : false;
        if (aNew !== bNew) return (bNew ? 1 : 0) - (aNew ? 1 : 0);
        return (Number(b.lastActiveAt) || 0) - (Number(a.lastActiveAt) || 0);
      });
      const filtered = sorted.filter((p) => {
        if (!q) return true;
        return String(p.name || '').toLowerCase().includes(q) || String(p.mobile || '').includes(q);
      });

      if (totalPlayersEl) totalPlayersEl.textContent = String(allPlayers.length);
      if (totalOnlineEl) {
        const onlineCount = allPlayers.filter(
          (p) => typeof Storage.isPlayerOnline === 'function' && Storage.isPlayerOnline(p, now)
        ).length;
        totalOnlineEl.textContent = String(onlineCount);
      }
      if (totalSessionsEl) {
        const sum = allPlayers.reduce((acc, p) => acc + (Number(p.totalPlayed) || 0), 0);
        totalSessionsEl.textContent = String(sum);
      }

      const emptyMsg = allPlayers.length === 0
        ? 'No registered players found yet on this storage.'
        : 'No players match your search.';

      async function handleToggleBlock(player, btn) {
        if (!player || typeof Storage.setPlayerBlocked !== 'function') return;
        const nextBlocked = !Boolean(player.blocked);
        if (global.GameZone && global.GameZone.Audio) global.GameZone.Audio.click();
        if (btn) {
          btn.disabled = true;
          btn.textContent = nextBlocked ? '⏳ Blocking...' : '⏳ Unblocking...';
        }
        const res = await Storage.setPlayerBlocked(player.mobile, nextBlocked, player);
        if (res && res.ok) {
          allPlayers = allPlayers.map((p) => {
            if (p.id === player.mobile || p.mobile === player.mobile) {
              return Object.assign({}, p, {
                blocked: res.blocked,
                blockedAt: res.record.blockedAt,
                blockUpdatedAt: res.record.blockUpdatedAt
              });
            }
            return p;
          });
          renderCards();
        } else if (btn) {
          btn.disabled = false;
          btn.textContent = player.blocked ? '✅ Unblock User' : '🚫 Block User';
        }
      }

      async function performDeletePlayer(player, btn) {
        if (!player || typeof Storage.deletePlayer !== 'function') return;
        if (btn) {
          btn.disabled = true;
          btn.textContent = '⏳ Deleting...';
        }
        const res = await Storage.deletePlayer(player.mobile);
        if (res && res.ok) {
          allPlayers = allPlayers.filter((p) => p.id !== player.mobile && p.mobile !== player.mobile);
          renderCards();
          if (global.GameZone && global.GameZone.UI && typeof global.GameZone.UI.showToast === 'function') {
            global.GameZone.UI.showToast('User Deleted', `${player.name || player.mobile} deleted & reset cleanly.`, '🗑️');
          }
        } else if (btn) {
          btn.disabled = false;
          btn.textContent = '🗑️ Delete';
        }
      }

      function handleDeletePlayer(player, btn) {
        if (!player || typeof Storage.deletePlayer !== 'function') return;
        if (global.GameZone && global.GameZone.Audio) global.GameZone.Audio.click();
        const UI = global.GameZone && global.GameZone.UI;
        const msg = `Delete "${player.name || 'Player'}" (${player.mobile})? All scores, history & achievements will be erased so this number starts completely fresh on next login.`;
        if (UI && typeof UI.showConfirmModal === 'function') {
          UI.showConfirmModal({
            title: 'Delete Player Account?',
            message: msg,
            confirmLabel: 'Delete User',
            onConfirm: () => { performDeletePlayer(player, btn); }
          });
        } else if (typeof global.confirm !== 'function' || global.confirm(msg)) {
          performDeletePlayer(player, btn);
        }
      }

      reconcileCards(
        grid,
        filtered,
        (p) => String(p.id || p.mobile),
        getPlayerSignature,
        (p) => buildPlayerCard(p, handleToggleBlock, handleDeletePlayer),
        emptyMsg
      );
    }

    function renderFeedbackCards() {
      if (!isUnlocked || !feedbackGrid) return;
      const q = feedbackSearchInput ? feedbackSearchInput.value.trim().toLowerCase() : '';
      const filtered = allFeedback.filter((item) => {
        if (fbKindFilter !== 'all' && item.kind !== fbKindFilter) return false;
        if (!q) return true;
        return (
          String(item.name || '').toLowerCase().includes(q) ||
          String(item.email || '').toLowerCase().includes(q) ||
          String(item.mobile || '').includes(q) ||
          String(item.message || '').toLowerCase().includes(q)
        );
      });

      if (totalFeedbackEl) totalFeedbackEl.textContent = String(allFeedback.length);
      if (tabFeedbackCountEl) tabFeedbackCountEl.textContent = String(allFeedback.length);

      const emptyMsg = allFeedback.length === 0
        ? 'No bug reports or feedback messages yet.'
        : 'No messages match your filter.';

      reconcileCards(
        feedbackGrid,
        filtered,
        (item) => String(item.id),
        getFeedbackSignature,
        buildFeedbackCard,
        emptyMsg
      );
    }

    function switchSection(section) {
      activeSection = section === 'feedback' ? 'feedback' : 'users';
      const showUsers = activeSection === 'users';
      if (tabUsersBtn) {
        tabUsersBtn.classList.toggle('is-active', showUsers);
        tabUsersBtn.setAttribute('aria-selected', String(showUsers));
      }
      if (tabFeedbackBtn) {
        tabFeedbackBtn.classList.toggle('is-active', !showUsers);
        tabFeedbackBtn.setAttribute('aria-selected', String(!showUsers));
      }
      if (panelUsers) {
        panelUsers.hidden = !showUsers;
        panelUsers.style.display = showUsers ? 'block' : 'none';
      }
      if (panelFeedback) {
        panelFeedback.hidden = showUsers;
        panelFeedback.style.display = showUsers ? 'none' : 'block';
      }
    }

    async function loadAndRender() {
      if (!isUnlocked) return;
      if (cloudBanner) {
        cloudBanner.hidden = typeof Storage.isCloudConfigured === 'function' ? Storage.isCloudConfigured() : true;
      }
      allPlayers = Storage.getAllPlayers();
      allFeedback = typeof Storage.getFeedbackReports === 'function' ? Storage.getFeedbackReports() : [];
      renderCards();
      renderFeedbackCards();

      let playersSource = 'local';
      let feedbackSource = 'local';
      const tasks = [];
      if (typeof Storage.fetchAllPlayersWithCloud === 'function') {
        tasks.push(
          Storage.fetchAllPlayersWithCloud().then((res) => {
            if (isUnlocked && res && Array.isArray(res.players)) {
              allPlayers = res.players;
              playersSource = res.source || 'local';
              renderCards();
            }
          })
        );
      }
      if (typeof Storage.fetchAllFeedbackWithCloud === 'function') {
        tasks.push(
          Storage.fetchAllFeedbackWithCloud().then((res) => {
            if (isUnlocked && res && Array.isArray(res.items)) {
              allFeedback = res.items;
              feedbackSource = res.source || 'local';
              renderFeedbackCards();
            }
          })
        );
      }
      await Promise.all(tasks);
      if (isUnlocked) {
        const isCloud = playersSource === 'cloud' || feedbackSource === 'cloud';
        if (syncBadge) {
          syncBadge.textContent = isCloud ? '☁️ Cloud + Local Sync' : '💾 Local Storage';
        }
        if (cloudBanner && isCloud) {
          cloudBanner.hidden = true;
        }
      }
    }

    function lockDashboard() {
      isUnlocked = false;
      allPlayers = [];
      allFeedback = [];
      if (grid) grid.innerHTML = '';
      if (feedbackGrid) feedbackGrid.innerHTML = '';
      if (searchInput) searchInput.value = '';
      if (feedbackSearchInput) feedbackSearchInput.value = '';
      switchSection('users');
      if (passwordInput) {
        passwordInput.value = '';
        passwordInput.type = 'password';
      }
      if (toggleVisBtn) toggleVisBtn.textContent = '👁️';
      if (authError) authError.classList.remove('is-visible');
      if (dashboard) {
        dashboard.hidden = true;
        dashboard.style.display = 'none';
      }
      if (lockScreen) {
        lockScreen.hidden = false;
        lockScreen.style.display = 'flex';
      }
    }

    function unlockDashboard() {
      isUnlocked = true;
      if (authError) authError.classList.remove('is-visible');
      if (passwordInput) passwordInput.value = '';
      if (lockScreen) {
        lockScreen.hidden = true;
        lockScreen.style.display = 'none';
      }
      if (dashboard) {
        dashboard.hidden = false;
        dashboard.style.display = 'block';
      }
      loadAndRender();
    }

    if (toggleVisBtn && passwordInput) {
      toggleVisBtn.addEventListener('click', () => {
        const isMasked = passwordInput.type === 'password';
        passwordInput.type = isMasked ? 'text' : 'password';
        toggleVisBtn.textContent = isMasked ? '🙈' : '👁️';
      });
    }

    if (passwordInput && authError) {
      passwordInput.addEventListener('input', () => {
        authError.classList.remove('is-visible');
      });
    }

    if (authForm) {
      authForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const entered = passwordInput ? passwordInput.value : '';
        if (!entered) {
          if (global.GameZone.Audio) global.GameZone.Audio.lose();
          showAuthError('Please enter your access password.');
          return;
        }
        if (!verifyPassword(entered)) {
          if (global.GameZone.Audio) global.GameZone.Audio.lose();
          showAuthError('Incorrect password. Access denied.');
          if (passwordInput) passwordInput.value = '';
          return;
        }
        if (global.GameZone.Audio) global.GameZone.Audio.win();
        unlockDashboard();
      });
    }

    if (lockBtn) {
      lockBtn.addEventListener('click', () => {
        if (global.GameZone.Audio) global.GameZone.Audio.click();
        lockDashboard();
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', renderCards);
    }

    if (feedbackSearchInput) {
      feedbackSearchInput.addEventListener('input', renderFeedbackCards);
    }

    if (tabUsersBtn) {
      tabUsersBtn.addEventListener('click', () => {
        if (global.GameZone.Audio) global.GameZone.Audio.click();
        switchSection('users');
      });
    }

    if (tabFeedbackBtn) {
      tabFeedbackBtn.addEventListener('click', () => {
        if (global.GameZone.Audio) global.GameZone.Audio.click();
        switchSection('feedback');
      });
    }

    fbFilterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (global.GameZone.Audio) global.GameZone.Audio.click();
        fbFilterBtns.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        fbKindFilter = btn.getAttribute('data-fb-filter') || 'all';
        renderFeedbackCards();
      });
    });

    if (refreshBtn) {
      refreshBtn.addEventListener('click', async () => {
        if (global.GameZone.Audio) global.GameZone.Audio.click();
        refreshBtn.disabled = true;
        refreshBtn.textContent = '⏳ Refreshing...';
        try {
          await loadAndRender();
        } finally {
          refreshBtn.disabled = false;
          refreshBtn.textContent = '🔄 Refresh';
        }
      });
    }

    lockDashboard();
    if (typeof global.addEventListener === 'function') {
      global.addEventListener('pageshow', () => {
        lockDashboard();
      });
    }
  });
})(window);
