/**
 * GameZone — Main UI Controller, Navigation, Modals, Confetti & 10-Game Catalog Views
 */
(function (global) {
  'use strict';

  function getBasePath() {
    const meta = document.querySelector('meta[name="gz-base"]');
    return meta ? meta.getAttribute('content') : '';
  }

  function resolveUrl(relPath) {
    return `${getBasePath()}${relPath}`;
  }

  function animateCounter(el, target, suffix = '') {
    if (!el) return;
    const settings = global.GameZone.Storage.getSettings();
    const numericTarget = Math.max(0, Number(target) || 0);
    if (settings.reducedMotion || typeof global.requestAnimationFrame !== 'function' || numericTarget === 0) {
      el.textContent = `${numericTarget}${suffix}`;
      return;
    }
    const duration = 420;
    const start = performance.now();
    function step(now) {
      const progress = Math.min(1, (now - start) / duration);
      const val = Math.round(numericTarget * progress);
      el.textContent = `${val}${suffix}`;
      if (progress < 1) global.requestAnimationFrame(step);
    }
    global.requestAnimationFrame(step);
  }

  function applyPreferences() {
    const settings = global.GameZone.Storage.getSettings();
    document.documentElement.setAttribute('data-theme', settings.theme);
    document.documentElement.classList.toggle('reduced-motion', Boolean(settings.reducedMotion));

    const themeBtn = document.getElementById('nav-theme-toggle');
    if (themeBtn) {
      themeBtn.textContent = settings.theme === 'light' ? '🌙' : '☀️';
      themeBtn.setAttribute(
        'aria-label',
        settings.theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'
      );
      themeBtn.title = settings.theme === 'light' ? 'Dark Mode' : 'Light Mode';
    }

    const soundBtn = document.getElementById('nav-sound-toggle');
    if (soundBtn) {
      soundBtn.textContent = settings.soundEnabled ? '🔊' : '🔇';
      soundBtn.setAttribute('aria-label', settings.soundEnabled ? 'Mute sound' : 'Enable sound');
      soundBtn.title = settings.soundEnabled ? 'Sound ON' : 'Sound OFF';
    }

    const gameSoundBtn = document.getElementById('game-sound-btn');
    if (gameSoundBtn) {
      gameSoundBtn.textContent = settings.soundEnabled ? '🔊 Sound ON' : '🔇 Sound OFF';
    }
  }

  function hideLoader() {
    const loader = document.getElementById('page-loader');
    if (loader) {
      loader.classList.add('is-hidden');
    }
  }

  function initNavbar() {
    const toggle = document.getElementById('nav-toggle');
    const links = document.getElementById('nav-links');
    if (toggle && links) {
      toggle.addEventListener('click', () => {
        const isOpen = links.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', String(isOpen));
      });
    }

    const themeBtn = document.getElementById('nav-theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const current = global.GameZone.Storage.getSettings().theme;
        global.GameZone.Storage.updateSettings({ theme: current === 'dark' ? 'light' : 'dark' });
        applyPreferences();
        global.GameZone.Audio.click();
      });
    }

    const soundBtn = document.getElementById('nav-sound-toggle');
    if (soundBtn) {
      soundBtn.addEventListener('click', () => {
        const current = global.GameZone.Storage.getSettings().soundEnabled;
        global.GameZone.Storage.updateSettings({ soundEnabled: !current });
        applyPreferences();
        if (!current) global.GameZone.Audio.click();
      });
    }

    const gameSoundBtn = document.getElementById('game-sound-btn');
    if (gameSoundBtn) {
      gameSoundBtn.addEventListener('click', () => {
        const current = global.GameZone.Storage.getSettings().soundEnabled;
        global.GameZone.Storage.updateSettings({ soundEnabled: !current });
        applyPreferences();
        if (!current) global.GameZone.Audio.click();
      });
    }
  }

  function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function initFullscreenButton() {
    const fsBtn = document.getElementById('game-fullscreen-btn');
    const shell = document.getElementById('game-shell');
    const stage = (shell && typeof shell.querySelector === 'function' ? shell.querySelector('.game-stage') : null) ||
      document.querySelector('.game-stage') ||
      shell;
    if (shell && document.body) {
      document.body.classList.add('is-game-page');
    }
    if (!fsBtn || !stage) return;

    let exitFsBtn = stage.querySelector ? stage.querySelector('#stage-exit-fs-btn') : null;
    if (!exitFsBtn && typeof document.createElement === 'function') {
      exitFsBtn = document.createElement('button');
      exitFsBtn.id = 'stage-exit-fs-btn';
      exitFsBtn.type = 'button';
      exitFsBtn.className = 'stage-exit-fs-btn';
      exitFsBtn.textContent = '✕ Exit Fullscreen';
      exitFsBtn.hidden = true;
      stage.appendChild(exitFsBtn);
    }

    function updateState(active) {
      stage.classList.toggle('is-fullscreen', Boolean(active));
      if (document.body) {
        document.body.classList.toggle('has-game-fullscreen', Boolean(active));
      }
      fsBtn.textContent = active ? '⛶ Exit Fullscreen' : '⛶ Fullscreen';
      if (exitFsBtn) exitFsBtn.hidden = !active;
    }

    async function exitFullscreenMode() {
      const doc = document;
      const fsEl = getFullscreenElement();
      if (fsEl) {
        try {
          if (doc.exitFullscreen) {
            await doc.exitFullscreen();
          } else if (doc.webkitExitFullscreen) {
            doc.webkitExitFullscreen();
          }
        } catch (_err) {
          stage.classList.remove('is-pseudo-fullscreen');
        }
      }
      stage.classList.remove('is-pseudo-fullscreen');
      updateState(false);
    }

    if (exitFsBtn) {
      exitFsBtn.addEventListener('click', () => {
        if (global.GameZone && global.GameZone.Audio) global.GameZone.Audio.click();
        exitFullscreenMode();
      });
    }

    fsBtn.addEventListener('click', async () => {
      global.GameZone.Audio.click();
      if (getFullscreenElement() || stage.classList.contains('is-pseudo-fullscreen')) {
        await exitFullscreenMode();
        return;
      }

      const reqFn = stage.requestFullscreen || stage.webkitRequestFullscreen;
      if (reqFn) {
        try {
          await reqFn.call(stage);
          updateState(true);
          return;
        } catch (_err) {
          // Fall back to CSS pseudo-fullscreen if blocked/unsupported
        }
      }
      stage.classList.add('is-pseudo-fullscreen');
      updateState(true);
    });

    const onFsChange = () => {
      const active = Boolean(getFullscreenElement()) || stage.classList.contains('is-pseudo-fullscreen');
      if (!getFullscreenElement()) {
        stage.classList.remove('is-pseudo-fullscreen');
      }
      updateState(active);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
  }

  function showToast(title, message, icon = '✨') {
    const fsHost = getFullscreenElement() || document.body;
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      fsHost.appendChild(container);
    } else if (fsHost && typeof fsHost.contains === 'function' && !fsHost.contains(container)) {
      fsHost.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = 'toast';

    const iconEl = document.createElement('div');
    iconEl.className = 'toast__icon';
    iconEl.textContent = icon;

    const textWrap = document.createElement('div');
    const titleEl = document.createElement('div');
    titleEl.className = 'toast__title';
    titleEl.textContent = title;
    const msgEl = document.createElement('div');
    msgEl.className = 'toast__msg';
    msgEl.textContent = message;

    textWrap.appendChild(titleEl);
    textWrap.appendChild(msgEl);
    toast.appendChild(iconEl);
    toast.appendChild(textWrap);
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, 5000);
  }

  function launchConfetti() {
    const settings = global.GameZone.Storage.getSettings();
    const prefersReduced =
      settings.reducedMotion ||
      (global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (prefersReduced) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'confetti-canvas';
    canvas.width = global.innerWidth;
    canvas.height = global.innerHeight;
    (getFullscreenElement() || document.body).appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      canvas.remove();
      return;
    }

    const colors = ['#00d4ff', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899'];
    const particles = Array.from({ length: 85 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.35,
      w: 6 + Math.random() * 6,
      h: 8 + Math.random() * 8,
      vx: (Math.random() - 0.5) * 4,
      vy: 3 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.16,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));

    const start = performance.now();
    function frame(now) {
      const elapsed = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.08;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });

      if (elapsed < 2600) {
        global.requestAnimationFrame(frame);
      } else {
        canvas.remove();
      }
    }
    global.requestAnimationFrame(frame);
  }

  function openModal(modalId) {
    const el = document.getElementById(modalId);
    if (!el) return;
    const fsEl = getFullscreenElement();
    if (fsEl && typeof fsEl.contains === 'function' && !fsEl.contains(el)) {
      fsEl.appendChild(el);
    }
    el.classList.add('is-open');
  }

  function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.remove('is-open');
  }

  function initStandardGameModals() {
    const howBtn = document.getElementById('how-to-play-btn');
    const closeHow = document.getElementById('close-how-modal');
    const howBackdrop = document.getElementById('how-modal');

    if (howBtn) {
      howBtn.addEventListener('click', () => {
        global.GameZone.Audio.click();
        openModal('how-modal');
      });
    }
    if (closeHow) {
      closeHow.addEventListener('click', () => closeModal('how-modal'));
    }
    if (howBackdrop) {
      howBackdrop.addEventListener('click', (e) => {
        if (e.target === howBackdrop) closeModal('how-modal');
      });
    }

    const resultBackdrop = document.getElementById('result-modal');
    const closeResultBtn = document.getElementById('result-close-btn');
    if (closeResultBtn) {
      closeResultBtn.addEventListener('click', () => closeModal('result-modal'));
    }
    if (resultBackdrop) {
      resultBackdrop.addEventListener('click', (e) => {
        if (e.target === resultBackdrop) closeModal('result-modal');
      });
    }
  }

  function showGameResultModal({ icon, title, message, isVictory, onPlayAgain }) {
    const iconEl = document.getElementById('result-modal-icon');
    const titleEl = document.getElementById('result-modal-title');
    const msgEl = document.getElementById('result-modal-body');
    const playAgainBtn = document.getElementById('result-play-again-btn');

    if (iconEl) iconEl.textContent = icon || '🎮';
    if (titleEl) titleEl.textContent = title || 'Game Finished';
    if (msgEl) msgEl.textContent = message || '';

    if (playAgainBtn) {
      const freshBtn = playAgainBtn.cloneNode(true);
      playAgainBtn.parentNode.replaceChild(freshBtn, playAgainBtn);
      freshBtn.addEventListener('click', () => {
        global.GameZone.Audio.click();
        closeModal('result-modal');
        if (typeof onPlayAgain === 'function') onPlayAgain();
      });
    }

    if (isVictory) {
      launchConfetti();
    }
    openModal('result-modal');
  }

  function ensureConfirmModal() {
    let modal = document.getElementById('confirm-modal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'confirm-modal';
    modal.className = 'modal-backdrop';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'confirm-modal-title');

    const box = document.createElement('div');
    box.className = 'glass-card modal anim-pop';

    const icon = document.createElement('div');
    icon.className = 'modal__icon';
    icon.textContent = '⚠️';

    const heading = document.createElement('h2');
    heading.id = 'confirm-modal-title';
    heading.className = 'modal__title';
    heading.textContent = 'Confirm Action';

    const body = document.createElement('p');
    body.id = 'confirm-modal-body';
    body.className = 'modal__body';

    const actions = document.createElement('div');
    actions.className = 'modal__actions';

    const noBtn = document.createElement('button');
    noBtn.id = 'confirm-no-btn';
    noBtn.type = 'button';
    noBtn.className = 'btn btn--secondary';
    noBtn.textContent = 'Cancel';

    const yesBtn = document.createElement('button');
    yesBtn.id = 'confirm-yes-btn';
    yesBtn.type = 'button';
    yesBtn.className = 'btn btn--danger';
    yesBtn.textContent = 'Confirm';

    actions.appendChild(noBtn);
    actions.appendChild(yesBtn);
    box.appendChild(icon);
    box.appendChild(heading);
    box.appendChild(body);
    box.appendChild(actions);
    modal.appendChild(box);
    document.body.appendChild(modal);
    return modal;
  }

  function showConfirmModal({ title, message, confirmLabel, onConfirm }) {
    const modal = ensureConfirmModal();
    if (!modal) return;
    document.getElementById('confirm-modal-title').textContent = title;
    document.getElementById('confirm-modal-body').textContent = message;

    const yesBtn = document.getElementById('confirm-yes-btn');
    const noBtn = document.getElementById('confirm-no-btn');
    const freshYes = yesBtn.cloneNode(true);
    freshYes.textContent = confirmLabel || 'Confirm';
    yesBtn.parentNode.replaceChild(freshYes, yesBtn);

    freshYes.addEventListener('click', () => {
      closeModal('confirm-modal');
      if (typeof onConfirm === 'function') onConfirm();
    });
    noBtn.onclick = () => closeModal('confirm-modal');
    modal.onclick = (e) => {
      if (e.target === modal) closeModal('confirm-modal');
    };
    openModal('confirm-modal');
  }

  function buildGameCard(game, options = {}) {
    const Storage = global.GameZone.Storage;
    const isFav = Storage.isFavorite(game.id);
    const savedDiff = Storage.getGameDifficulty(game.id);

    const card = document.createElement('article');
    card.className = 'glass-card glass-card--interactive game-card';

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'game-card__thumb';

    const img = document.createElement('img');
    img.src = resolveUrl(game.thumb);
    img.alt = `${game.title} thumbnail`;
    img.loading = 'lazy';
    thumbWrap.appendChild(img);

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = `game-card__fav ${isFav ? 'is-favorite' : ''}`;
    favBtn.textContent = isFav ? '♥' : '♡';
    favBtn.setAttribute('aria-label', `Favorite ${game.title}`);
    favBtn.addEventListener('click', () => {
      const nextFav = Storage.toggleFavorite(game.id);
      favBtn.classList.toggle('is-favorite', nextFav);
      favBtn.textContent = nextFav ? '♥' : '♡';
      global.GameZone.Audio.click();
      if (typeof options.onFavoriteChanged === 'function') {
        options.onFavoriteChanged();
      }
    });
    thumbWrap.appendChild(favBtn);

    const meta = document.createElement('div');
    meta.className = 'game-card__meta';
    const catBadge = document.createElement('span');
    catBadge.className = 'badge';
    catBadge.textContent = game.category;
    const diffBadge = document.createElement('span');
    const tierClass =
      game.difficultyTier === 'easy'
        ? 'badge--easy'
        : game.difficultyTier === 'hard'
          ? 'badge--hard'
          : 'badge--medium';
    diffBadge.className = `badge ${tierClass}`;
    diffBadge.textContent = game.difficultyBadge;
    meta.appendChild(catBadge);
    meta.appendChild(diffBadge);

    const title = document.createElement('h3');
    title.className = 'game-card__title';
    title.textContent = game.title;

    const desc = document.createElement('p');
    desc.className = 'game-card__desc';
    desc.textContent = game.description;

    const best = document.createElement('div');
    best.className = 'game-card__best';
    const bestLabel = document.createElement('span');
    bestLabel.textContent = 'Personal Best';
    const bestVal = document.createElement('strong');
    bestVal.textContent = Storage.getPersonalBestSummary(game.id);
    best.appendChild(bestLabel);
    best.appendChild(bestVal);

    const controls = document.createElement('div');
    controls.className = 'game-card__controls';

    let diffSelect = null;
    if (options.showDifficultySelect && !['rock-paper-scissors', 'fruit-slice', 'basketball-shoot', 'candy-match'].includes(game.id)) {
      diffSelect = document.createElement('select');
      diffSelect.className = 'form-control';
      diffSelect.setAttribute('aria-label', `${game.title} difficulty`);
      const choices = game.id === '2048' ? ['easy', 'classic', 'hard'] : ['easy', 'medium', 'hard'];
      choices.forEach((d) => {
        const opt = document.createElement('option');
        opt.value = d;
        opt.textContent = `Difficulty: ${d.charAt(0).toUpperCase() + d.slice(1)}`;
        if (savedDiff === d) opt.selected = true;
        diffSelect.appendChild(opt);
      });
      diffSelect.addEventListener('change', () => {
        Storage.setGameDifficulty(game.id, diffSelect.value);
      });
      controls.appendChild(diffSelect);
    }

    const actions = document.createElement('div');
    actions.className = 'game-card__actions';

    const playLink = document.createElement('a');
    playLink.className = 'btn btn--primary';
    playLink.textContent = options.playLabel || 'Play Game';
    playLink.href = resolveUrl(game.url);
    playLink.addEventListener('click', () => {
      if (diffSelect) {
        Storage.setGameDifficulty(game.id, diffSelect.value);
      }
    });
    actions.appendChild(playLink);

    if (options.showInstructionsButton) {
      const infoBtn = document.createElement('button');
      infoBtn.type = 'button';
      infoBtn.className = 'btn btn--secondary';
      infoBtn.textContent = 'Rules';
      infoBtn.addEventListener('click', () => {
        global.GameZone.Audio.click();
        const titleEl = document.getElementById('catalog-info-title');
        const listEl = document.getElementById('catalog-info-list');
        if (titleEl && listEl) {
          titleEl.textContent = `${game.title} — How to Play`;
          listEl.innerHTML = '';
          game.instructions.forEach((step) => {
            const li = document.createElement('li');
            li.textContent = step;
            listEl.appendChild(li);
          });
          openModal('catalog-info-modal');
        }
      });
      actions.appendChild(infoBtn);
    }

    controls.appendChild(actions);

    card.appendChild(thumbWrap);
    card.appendChild(meta);
    card.appendChild(title);
    card.appendChild(desc);
    card.appendChild(best);
    card.appendChild(controls);

    if (diffSelect) {
      enhanceSelectElement(diffSelect);
    }

    return card;
  }

  function initHomePage() {
    const grid = document.getElementById('home-games-grid');
    if (!grid) return;

    const Storage = global.GameZone.Storage;
    const data = Storage.getAll();

    const totalEl = document.getElementById('home-total-played');
    const winsEl = document.getElementById('home-total-wins');
    const achEl = document.getElementById('home-total-achievements');
    const gamesCountEl = document.getElementById('home-total-games-count');

    animateCounter(totalEl, data.stats.totalPlayed);
    animateCounter(winsEl, data.stats.totalWins);
    if (achEl) achEl.textContent = `${data.achievements.length}/${global.GameZone.Achievements.LIST.length}`;
    if (gamesCountEl) gamesCountEl.textContent = String(Storage.CATALOG.length);

    grid.innerHTML = '';
    Storage.CATALOG.forEach((game) => {
      grid.appendChild(buildGameCard(game, { playLabel: 'Play Game' }));
    });

    const recentWrap = document.getElementById('home-recent-games');
    if (recentWrap) {
      recentWrap.innerHTML = '';
      if (!data.recentlyPlayed.length) {
        const empty = document.createElement('div');
        empty.className = 'glass-card empty-state';
        empty.textContent = 'No games played yet. Pick any of the 19 games above to start your streak!';
        recentWrap.appendChild(empty);
      } else {
        const list = document.createElement('div');
        list.className = 'recent-grid';
        data.recentlyPlayed.forEach((item) => {
          const meta = Storage.CATALOG.find((g) => g.id === item.gameId);
          if (!meta) return;
          const card = document.createElement('a');
          card.href = resolveUrl(meta.url);
          card.className = 'glass-card glass-card--interactive recent-item';

          const icon = document.createElement('img');
          icon.src = resolveUrl(meta.icon);
          icon.alt = meta.title;
          icon.className = 'recent-item__icon';

          const info = document.createElement('div');
          const name = document.createElement('div');
          name.className = 'recent-item__title';
          name.textContent = meta.title;
          const time = document.createElement('div');
          time.className = 'recent-item__meta';
          time.textContent = `Mode: ${item.difficulty} • ${new Date(item.timestamp).toLocaleDateString()}`;

          info.appendChild(name);
          info.appendChild(time);
          card.appendChild(icon);
          card.appendChild(info);
          list.appendChild(card);
        });
        recentWrap.appendChild(list);
      }
    }
  }

  function initGamesPage() {
    const grid = document.getElementById('selection-games-grid');
    if (!grid) return;

    const Storage = global.GameZone.Storage;
    const searchInput = document.getElementById('games-search-input');
    const diffFilter = document.getElementById('games-difficulty-filter');
    const chips = document.querySelectorAll('[data-category]');
    const countLabel = document.getElementById('games-visible-count');
    let activeCategory = 'All';

    const closeCatalogModal = document.getElementById('close-catalog-info');
    const catalogModal = document.getElementById('catalog-info-modal');
    if (closeCatalogModal) {
      closeCatalogModal.addEventListener('click', () => closeModal('catalog-info-modal'));
    }
    if (catalogModal) {
      catalogModal.addEventListener('click', (e) => {
        if (e.target === catalogModal) closeModal('catalog-info-modal');
      });
    }

    function render() {
      const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
      const diffVal = diffFilter ? diffFilter.value : 'all';
      const favs = Storage.getAll().favorites;

      const filtered = Storage.CATALOG.filter((g) => {
        const matchesCat =
          activeCategory === 'All' ||
          (activeCategory === 'Favorites' ? favs.includes(g.id) : g.category === activeCategory);
        const matchesDiff = diffVal === 'all' || g.difficultyTier === diffVal;
        const matchesQuery =
          !q ||
          g.title.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q) ||
          g.category.toLowerCase().includes(q);
        return matchesCat && matchesDiff && matchesQuery;
      });

      if (countLabel) {
        countLabel.textContent = `Showing ${filtered.length} of ${Storage.CATALOG.length} games`;
      }

      grid.innerHTML = '';
      if (!filtered.length) {
        const empty = document.createElement('div');
        empty.className = 'glass-card empty-state';
        empty.style.gridColumn = '1 / -1';
        empty.textContent = 'No games match your filter. Try clearing the search or choosing "All".';
        grid.appendChild(empty);
        return;
      }

      filtered.forEach((game) => {
        grid.appendChild(
          buildGameCard(game, {
            playLabel: 'Play Now',
            showDifficultySelect: true,
            showInstructionsButton: true,
            onFavoriteChanged: () => {
              if (activeCategory === 'Favorites') render();
            }
          })
        );
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', render);
    }
    if (diffFilter) {
      diffFilter.addEventListener('change', render);
    }

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        global.GameZone.Audio.click();
        chips.forEach((c) => c.classList.remove('is-active'));
        chip.classList.add('is-active');
        activeCategory = chip.getAttribute('data-category');
        render();
      });
    });

    render();
  }

  const enhancedSelectSyncers = [];

  function closeAllCustomDropdowns(exceptWrap = null) {
    document.querySelectorAll('.gz-dropdown.is-open').forEach((dd) => {
      if (dd === exceptWrap) return;
      dd.classList.remove('is-open');
      const card = typeof dd.closest === 'function' ? dd.closest('.glass-card') : null;
      if (card) card.classList.remove('has-open-dropdown');
    });
  }

  function enhanceSelectElement(select) {
    if (!select || !select.parentNode) return;
    if (select.getAttribute && select.getAttribute('data-gz-enhanced') === '1') return;

    const optionNodes = Array.from(select.options || select.children || []);
    if (!optionNodes.length) return;

    if (select.setAttribute) select.setAttribute('data-gz-enhanced', '1');
    select.classList.add('gz-native-select-hidden');

    const wrap = document.createElement('div');
    wrap.className = 'gz-dropdown';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'gz-dropdown__trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');

    const labelSpan = document.createElement('span');
    labelSpan.className = 'gz-dropdown__label';

    const arrowSpan = document.createElement('span');
    arrowSpan.className = 'gz-dropdown__arrow';
    arrowSpan.textContent = '▾';
    arrowSpan.setAttribute('aria-hidden', 'true');

    trigger.appendChild(labelSpan);
    trigger.appendChild(arrowSpan);

    const menu = document.createElement('div');
    menu.className = 'gz-dropdown__menu';
    menu.setAttribute('role', 'listbox');

    let searchInput = null;
    if (optionNodes.length >= 3) {
      searchInput = document.createElement('input');
      searchInput.type = 'search';
      searchInput.className = 'gz-dropdown__search';
      searchInput.placeholder = 'Filter options...';
      searchInput.setAttribute('aria-label', 'Filter dropdown options');
      menu.appendChild(searchInput);
    }

    const listEl = document.createElement('div');
    listEl.className = 'gz-dropdown__list';
    menu.appendChild(listEl);

    function getCurrentOptions() {
      return Array.from(select.options || select.children || []);
    }

    function syncFromSelect() {
      const opts = getCurrentOptions();
      const selectedOpt = opts.find((o) => (o.value || o.textContent) === select.value) || opts[0];
      labelSpan.textContent = selectedOpt ? selectedOpt.textContent : '';
      trigger.disabled = Boolean(select.disabled);
      renderOptions(searchInput ? searchInput.value : '');
    }

    function renderOptions(filterQuery = '') {
      const q = String(filterQuery || '').trim().toLowerCase();
      const opts = getCurrentOptions();
      listEl.innerHTML = '';

      const matches = opts.filter((o) => !q || o.textContent.toLowerCase().includes(q));
      if (!matches.length) {
        const empty = document.createElement('div');
        empty.className = 'gz-dropdown__empty';
        empty.textContent = 'No matching options';
        listEl.appendChild(empty);
        return;
      }

      matches.forEach((opt) => {
        const val = opt.value !== undefined ? opt.value : opt.textContent;
        const isSel = val === select.value;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `gz-dropdown__option ${isSel ? 'is-selected' : ''}`;
        btn.setAttribute('role', 'option');
        btn.setAttribute('aria-selected', String(isSel));

        const txt = document.createElement('span');
        txt.textContent = opt.textContent;
        btn.appendChild(txt);

        if (isSel) {
          const chk = document.createElement('span');
          chk.textContent = '✓';
          btn.appendChild(chk);
        }

        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          select.value = val;
          try {
            select.dispatchEvent(new Event('change', { bubbles: true }));
          } catch (_err) {
            if (typeof select.dispatchEvent === 'function') select.dispatchEvent('change');
          }
          syncFromSelect();
          wrap.classList.remove('is-open');
          trigger.setAttribute('aria-expanded', 'false');
          const card = typeof wrap.closest === 'function' ? wrap.closest('.glass-card') : null;
          if (card) card.classList.remove('has-open-dropdown');
          if (global.GameZone && global.GameZone.Audio) global.GameZone.Audio.click();
        });

        listEl.appendChild(btn);
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', () => renderOptions(searchInput.value));
      searchInput.addEventListener('click', (e) => e.stopPropagation());
    }

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      if (trigger.disabled) return;
      const willOpen = !wrap.classList.contains('is-open');
      closeAllCustomDropdowns(wrap);
      wrap.classList.toggle('is-open', willOpen);
      trigger.setAttribute('aria-expanded', String(willOpen));
      const card = typeof wrap.closest === 'function' ? wrap.closest('.glass-card') : null;
      if (card) card.classList.toggle('has-open-dropdown', willOpen);

      if (willOpen) {
        if (searchInput) {
          searchInput.value = '';
          renderOptions('');
          setTimeout(() => searchInput.focus && searchInput.focus(), 20);
        } else {
          renderOptions('');
        }
      }
    });

    select.addEventListener('change', syncFromSelect);

    if (typeof global.MutationObserver === 'function') {
      const obs = new global.MutationObserver(syncFromSelect);
      obs.observe(select, { attributes: true, attributeFilter: ['disabled'] });
    }

    wrap.appendChild(trigger);
    wrap.appendChild(menu);

    if (select.nextSibling) {
      select.parentNode.insertBefore(wrap, select.nextSibling);
    } else {
      select.parentNode.appendChild(wrap);
    }

    syncFromSelect();
    enhancedSelectSyncers.push(syncFromSelect);
  }

  function enhanceSelects(root = document) {
    if (!root || typeof root.querySelectorAll !== 'function') return;
    const selects = root.querySelectorAll('select.form-control');
    selects.forEach((sel) => enhanceSelectElement(sel));
  }

  function initGlobalSearch() {
    const navInner = document.querySelector('.navbar__inner');
    const navActions = document.querySelector('.nav-actions');
    if (!navInner || !navActions || document.getElementById('gz-nav-search')) return;

    const Storage = global.GameZone.Storage;
    const wrap = document.createElement('div');
    wrap.id = 'gz-nav-search';
    wrap.className = 'nav-search';

    const inputWrap = document.createElement('div');
    inputWrap.className = 'nav-search__input-wrap';

    const icon = document.createElement('span');
    icon.className = 'nav-search__icon';
    icon.textContent = '🔍';
    icon.setAttribute('aria-hidden', 'true');

    const input = document.createElement('input');
    input.id = 'gz-nav-search-input';
    input.type = 'search';
    input.className = 'nav-search__input';
    input.placeholder = 'Search 19 games...';
    input.setAttribute('aria-label', 'Live search games');
    input.setAttribute('autocomplete', 'off');

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'nav-search__clear';
    clearBtn.textContent = '✕';
    clearBtn.setAttribute('aria-label', 'Clear search');

    const dropdown = document.createElement('div');
    dropdown.id = 'gz-nav-search-dropdown';
    dropdown.className = 'nav-search__dropdown';
    dropdown.setAttribute('role', 'listbox');

    inputWrap.appendChild(icon);
    inputWrap.appendChild(input);
    inputWrap.appendChild(clearBtn);
    wrap.appendChild(inputWrap);
    wrap.appendChild(dropdown);

    if (typeof navInner.insertBefore === 'function') {
      navInner.insertBefore(wrap, navActions);
    } else {
      navInner.appendChild(wrap);
    }

    let highlightIdx = -1;
    let currentMatches = [];

    function renderResults() {
      const q = input.value.trim().toLowerCase();
      clearBtn.classList.toggle('is-visible', q.length > 0);
      currentMatches = Storage.CATALOG.filter((g) => {
        if (!q) return true;
        return (
          g.title.toLowerCase().includes(q) ||
          g.category.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q)
        );
      });

      dropdown.innerHTML = '';
      highlightIdx = -1;

      if (!currentMatches.length) {
        const empty = document.createElement('div');
        empty.className = 'nav-search__empty';
        empty.textContent = `No games found for "${input.value.trim()}"`;
        dropdown.appendChild(empty);
      } else {
        currentMatches.slice(0, 8).forEach((g) => {
          const item = document.createElement('a');
          item.href = resolveUrl(g.url);
          item.className = 'nav-search__item';

          const img = document.createElement('img');
          img.src = resolveUrl(g.icon);
          img.alt = g.title;

          const info = document.createElement('div');
          info.className = 'nav-search__item-info';
          const title = document.createElement('div');
          title.className = 'nav-search__item-title';
          title.textContent = g.title;
          const meta = document.createElement('div');
          meta.className = 'nav-search__item-meta';
          meta.textContent = `${g.category} • ${g.difficultyBadge}`;
          info.appendChild(title);
          info.appendChild(meta);

          item.appendChild(img);
          item.appendChild(info);
          dropdown.appendChild(item);
        });
      }

      const footerLink = document.createElement('a');
      footerLink.href = resolveUrl('games.html');
      footerLink.className = 'nav-search__footer';
      footerLink.textContent = `Browse All ${Storage.CATALOG.length} Games →`;
      dropdown.appendChild(footerLink);
    }

    function openSearchDropdown() {
      closeAllCustomDropdowns();
      renderResults();
      dropdown.classList.add('is-open');
    }

    function closeSearchDropdown() {
      dropdown.classList.remove('is-open');
    }

    input.addEventListener('focus', openSearchDropdown);
    input.addEventListener('input', openSearchDropdown);

    input.addEventListener('keydown', (e) => {
      const items = dropdown.querySelectorAll('.nav-search__item');
      if (e.key === 'Escape') {
        closeSearchDropdown();
        if (input.blur) input.blur();
        return;
      }
      if (!items.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        highlightIdx = (highlightIdx + 1) % items.length;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        highlightIdx = (highlightIdx - 1 + items.length) % items.length;
      } else if (e.key === 'Enter') {
        const target = items[highlightIdx >= 0 ? highlightIdx : 0];
        if (target && target.href) {
          global.location.href = target.href;
        }
        return;
      } else {
        return;
      }
      items.forEach((el, idx) => el.classList.toggle('is-highlighted', idx === highlightIdx));
    });

    clearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      input.value = '';
      openSearchDropdown();
      if (input.focus) input.focus();
    });

    wrap.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('click', closeSearchDropdown);
  }

  document.addEventListener('click', () => closeAllCustomDropdowns());
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllCustomDropdowns();
  });

  function initDeveloperContact() {
    const DEV_INFO = {
      name: 'Prince Goti',
      email: 'princegoti13@gmail.com',
      phone: '+91 90232 32766',
      phoneHref: 'tel:+919023232766',
      github: 'https://github.com/princegoti13/GameZone'
    };

    // Ensure every page footer has a "Contact Developer" button
    const footerLinks = document.querySelector('.footer__links');
    if (footerLinks && !document.getElementById('open-contact-dev-btn')) {
      const btn = document.createElement('button');
      btn.id = 'open-contact-dev-btn';
      btn.type = 'button';
      btn.className = 'footer__contact-btn';
      btn.textContent = 'Contact Developer';
      footerLinks.appendChild(btn);
    }

    // Build reusable Contact Developer modal if not already present
    let modal = document.getElementById('contact-dev-modal');
    if (!modal && document.body && typeof document.body.appendChild === 'function') {
      modal = document.createElement('div');
      modal.id = 'contact-dev-modal';
      modal.className = 'modal-backdrop';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'contact-dev-title');

      const box = document.createElement('div');
      box.className = 'glass-card modal anim-pop';

      const icon = document.createElement('div');
      icon.className = 'modal__icon';
      icon.textContent = '👨‍💻';

      const title = document.createElement('h2');
      title.id = 'contact-dev-title';
      title.className = 'modal__title';
      title.textContent = 'Contact Developer';

      const sub = document.createElement('p');
      sub.className = 'modal__body';
      sub.style.marginBottom = '8px';
      sub.textContent = 'Have feedback, bug reports, or collaboration ideas for GameZone? Reach out directly!';

      const list = document.createElement('div');
      list.className = 'contact-modal-list';

      function makeRow(label, text, href) {
        const row = document.createElement('div');
        row.className = 'contact-modal-row';
        const left = document.createElement('div');
        const lbl = document.createElement('div');
        lbl.className = 'contact-card__label';
        lbl.textContent = label;
        const val = document.createElement('div');
        if (href) {
          const a = document.createElement('a');
          a.href = href;
          a.textContent = text;
          if (href.startsWith('http')) {
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
          }
          val.appendChild(a);
        } else {
          val.textContent = text;
        }
        left.appendChild(lbl);
        left.appendChild(val);
        row.appendChild(left);
        return row;
      }

      list.appendChild(makeRow('Developer Name', DEV_INFO.name, null));
      list.appendChild(makeRow('Mobile Number', DEV_INFO.phone, DEV_INFO.phoneHref));
      list.appendChild(makeRow('Email Address', DEV_INFO.email, `mailto:${DEV_INFO.email}`));
      list.appendChild(makeRow('GitHub Repository', 'princegoti13/GameZone', DEV_INFO.github));

      const actions = document.createElement('div');
      actions.className = 'modal__actions';
      const emailBtn = document.createElement('a');
      emailBtn.className = 'btn btn--primary';
      emailBtn.href = `mailto:${DEV_INFO.email}`;
      emailBtn.textContent = '✉️ Send Email';

      const callBtn = document.createElement('a');
      callBtn.className = 'btn btn--secondary';
      callBtn.href = DEV_INFO.phoneHref;
      callBtn.textContent = '📞 Call';

      const closeBtn = document.createElement('button');
      closeBtn.id = 'close-contact-dev-btn';
      closeBtn.type = 'button';
      closeBtn.className = 'btn btn--secondary';
      closeBtn.textContent = 'Close';

      const reportPageBtn = document.createElement('a');
      reportPageBtn.className = 'btn btn--primary';
      reportPageBtn.href = resolveUrl('contact.html');
      reportPageBtn.textContent = '🐞 Report Bug / Feedback';

      actions.appendChild(reportPageBtn);
      actions.appendChild(emailBtn);
      actions.appendChild(callBtn);
      actions.appendChild(closeBtn);

      box.appendChild(icon);
      box.appendChild(title);
      box.appendChild(sub);
      box.appendChild(list);
      box.appendChild(actions);
      modal.appendChild(box);
      document.body.appendChild(modal);

      closeBtn.addEventListener('click', () => closeModal('contact-dev-modal'));
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal('contact-dev-modal');
      });
    }

    const triggers = document.querySelectorAll('#open-contact-dev-btn, .js-open-contact-dev');
    triggers.forEach((t) => {
      t.addEventListener('click', () => {
        if (global.GameZone && global.GameZone.Audio) global.GameZone.Audio.click();
        openModal('contact-dev-modal');
      });
    });
  }

  function initPlayerGate(forceShow = false, initialNotice = '') {
    if (document.getElementById('modelok-page')) return;
    if (!global.GameZone || !global.GameZone.Storage) return;

    const Storage = global.GameZone.Storage;
    const currentPlayer = Storage.getActivePlayer();
    if (currentPlayer && !forceShow) {
      if (typeof Storage.checkActivePlayerStatus === 'function' && typeof global.fetch === 'function') {
        Storage.checkActivePlayerStatus().then((statusRes) => {
          if (statusRes && statusRes.blocked) {
            handleForcedSignOut('Your mobile number was blocked by Admin. Please enter another mobile number.');
          } else if (statusRes && statusRes.deleted) {
            handleForcedSignOut('Your account was deleted by Admin. Login again to start fresh.');
          } else if (statusRes && statusRes.active) {
            initCornerProfileButton();
          }
        }).catch(() => {});
      }
      return;
    }

    const existing = document.getElementById('gz-player-gate');
    if (existing) existing.remove();

    const gate = document.createElement('div');
    gate.id = 'gz-player-gate';
    gate.className = 'player-gate-backdrop';
    gate.setAttribute('role', 'dialog');
    gate.setAttribute('aria-modal', 'true');
    gate.setAttribute('aria-labelledby', 'gz-gate-title');

    const card = document.createElement('div');
    card.className = 'glass-card player-gate-card anim-pop';

    const badge = document.createElement('div');
    badge.className = 'player-gate-badge';
    badge.textContent = '🎮';

    const title = document.createElement('h2');
    title.id = 'gz-gate-title';
    title.className = 'player-gate-title';
    title.textContent = 'Welcome to GameZone';

    const subtitle = document.createElement('p');
    subtitle.className = 'player-gate-subtitle';
    subtitle.textContent = 'Enter your Player Name and Mobile Number to open GameZone and save your scores.';

    const form = document.createElement('form');
    form.id = 'gz-player-gate-form';
    form.className = 'player-gate-form';
    form.noValidate = true;

    const nameGroup = document.createElement('div');
    nameGroup.className = 'contact-field';
    const nameLabel = document.createElement('label');
    nameLabel.setAttribute('for', 'gate-player-name');
    nameLabel.textContent = 'Player Name';
    const nameInput = document.createElement('input');
    nameInput.id = 'gate-player-name';
    nameInput.type = 'text';
    nameInput.className = 'form-control';
    nameInput.placeholder = 'Enter your name';
    nameInput.maxLength = 24;
    nameInput.required = true;
    nameInput.autocomplete = 'name';
    nameGroup.appendChild(nameLabel);
    nameGroup.appendChild(nameInput);

    const mobileGroup = document.createElement('div');
    mobileGroup.className = 'contact-field';
    const mobileLabel = document.createElement('label');
    mobileLabel.setAttribute('for', 'gate-player-mobile');
    mobileLabel.textContent = 'Mobile Number';
    const mobileInput = document.createElement('input');
    mobileInput.id = 'gate-player-mobile';
    mobileInput.type = 'tel';
    mobileInput.className = 'form-control';
    mobileInput.placeholder = 'Enter 10-digit mobile number';
    mobileInput.maxLength = 10;
    mobileInput.required = true;
    mobileInput.setAttribute('pattern', '\\d{10}');
    mobileInput.setAttribute('inputmode', 'numeric');
    mobileInput.autocomplete = 'tel';
    mobileGroup.appendChild(mobileLabel);
    mobileGroup.appendChild(mobileInput);

    const errBox = document.createElement('div');
    errBox.id = 'gate-error-msg';
    errBox.className = 'player-gate-error';
    errBox.setAttribute('role', 'alert');

    const submitBtn = document.createElement('button');
    submitBtn.id = 'gate-submit-btn';
    submitBtn.type = 'submit';
    submitBtn.className = 'btn btn--primary';
    submitBtn.textContent = 'Enter GameZone 🚀';

    const note = document.createElement('p');
    note.className = 'player-gate-note';
    note.textContent = 'Play. Enjoy. Repeat. All 15 HTML5 games unlocked after entry.';

    form.appendChild(nameGroup);
    form.appendChild(mobileGroup);
    form.appendChild(errBox);
    form.appendChild(submitBtn);

    card.appendChild(badge);
    card.appendChild(title);
    card.appendChild(subtitle);
    card.appendChild(form);
    card.appendChild(note);
    gate.appendChild(card);

    document.body.classList.add('gate-locked');
    document.body.appendChild(gate);

    let errTimer = null;
    function showGateError(msg) {
      errBox.textContent = msg;
      errBox.classList.add('is-visible');
      if (errTimer) clearTimeout(errTimer);
      errTimer = setTimeout(() => {
        errBox.classList.remove('is-visible');
      }, 5000);
    }

    if (initialNotice) {
      showGateError(initialNotice);
    }

    nameInput.addEventListener('input', () => errBox.classList.remove('is-visible'));
    mobileInput.addEventListener('input', () => {
      const digitsOnly = mobileInput.value.replace(/\D/g, '').slice(0, 10);
      if (mobileInput.value !== digitsOnly) {
        mobileInput.value = digitsOnly;
      }
      errBox.classList.remove('is-visible');
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const useAsync = typeof Storage.registerPlayerAsync === 'function' &&
        typeof Storage.isCloudConfigured === 'function' &&
        Storage.isCloudConfigured() &&
        typeof global.fetch === 'function';

      let result;
      if (useAsync) {
        submitBtn.disabled = true;
        submitBtn.textContent = '⏳ Checking...';
        try {
          result = await Storage.registerPlayerAsync(nameInput.value, mobileInput.value);
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Enter GameZone 🚀';
        }
      } else {
        result = Storage.registerPlayer(nameInput.value, mobileInput.value);
      }

      if (!result.ok) {
        if (global.GameZone && global.GameZone.Audio) global.GameZone.Audio.lose();
        showGateError(result.error);
        return;
      }
      if (global.GameZone && global.GameZone.Audio) global.GameZone.Audio.win();
      document.body.classList.remove('gate-locked');
      gate.remove();

      const pathname = (global.location && global.location.pathname) ? global.location.pathname : '';
      const isSubpage = getBasePath() !== '' || /\/(games|scoreboard|settings|contact|leaderboard)\.html$/i.test(pathname);
      if (isSubpage) {
        if (global.location) global.location.href = resolveUrl('index.html');
        return;
      }

      initHomePage();
      initGamesPage();
      initCornerProfileButton();
      initPresenceTracking();
      const welcomeText = result.restored
        ? `Welcome back, ${result.player.name}! Previous scores restored.`
        : `Playing as ${result.player.name} (${result.player.mobile})`;
      showToast('Welcome to GameZone!', welcomeText, '🎮');
    });
  }

  let presenceInitialized = false;
  let presenceTimer = null;
  let internalNavActive = false;
  let internalNavResetTimer = null;

  function markInternalNavigation() {
    internalNavActive = true;
    if (internalNavResetTimer) clearTimeout(internalNavResetTimer);
    internalNavResetTimer = setTimeout(() => {
      internalNavActive = false;
    }, 3000);
  }

  async function performPlayerLogout() {
    if (!global.GameZone || !global.GameZone.Storage) return;
    const Storage = global.GameZone.Storage;
    if (presenceTimer) {
      clearInterval(presenceTimer);
      presenceTimer = null;
    }
    const pBtn = document.getElementById('nav-profile-btn');
    const lBtn = document.getElementById('nav-logout-btn');
    if (lBtn) {
      lBtn.disabled = true;
      lBtn.textContent = '⏳ Logging out...';
    }
    if (
      typeof Storage.switchPlayerAsync === 'function' &&
      typeof Storage.isCloudConfigured === 'function' &&
      Storage.isCloudConfigured() &&
      typeof global.fetch === 'function'
    ) {
      await Storage.switchPlayerAsync();
    } else {
      Storage.switchPlayer();
    }
    if (pBtn) pBtn.hidden = true;
    if (lBtn) {
      lBtn.disabled = false;
      lBtn.textContent = '🚪 Logout';
      lBtn.hidden = true;
    }

    const pathname = (global.location && global.location.pathname) ? global.location.pathname : '';
    const isSubpage = getBasePath() !== '' || /\/(games|scoreboard|settings|contact|leaderboard)\.html$/i.test(pathname);
    if (isSubpage) {
      markInternalNavigation();
      if (global.location) global.location.href = resolveUrl('index.html');
      return;
    }
    initHomePage();
    initGamesPage();
    initPlayerGate(true);
  }

  function handleForcedSignOut(notice) {
    if (presenceTimer) {
      clearInterval(presenceTimer);
      presenceTimer = null;
    }
    const pBtn = document.getElementById('nav-profile-btn');
    const lBtn = document.getElementById('nav-logout-btn');
    if (pBtn) pBtn.hidden = true;
    if (lBtn) lBtn.hidden = true;
    initHomePage();
    initGamesPage();
    initPlayerGate(true, notice || '');
  }

  async function syncHeartbeatOrSignOut() {
    if (!global.GameZone || !global.GameZone.Storage) return;
    const Storage = global.GameZone.Storage;
    if (!Storage.getActivePlayer()) return;
    if (typeof Storage.checkActivePlayerStatus === 'function' && typeof global.fetch === 'function') {
      const statusRes = await Storage.checkActivePlayerStatus().catch(() => null);
      if (statusRes && statusRes.blocked) {
        handleForcedSignOut('Your mobile number was blocked by Admin. Please enter another mobile number.');
        return;
      }
      if (statusRes && statusRes.deleted) {
        handleForcedSignOut('Your account was deleted by Admin. Login again to start fresh.');
        return;
      }
    }
    if (Storage.getActivePlayer() && typeof Storage.setPlayerPresence === 'function') {
      Storage.setPlayerPresence(true);
    }
  }

  function initPresenceTracking() {
    if (document.getElementById('modelok-page')) return;
    if (!global.GameZone || !global.GameZone.Storage) return;
    const Storage = global.GameZone.Storage;
    if (!Storage.getActivePlayer() || typeof Storage.setPlayerPresence !== 'function') return;

    // Website open = Online regardless of whether playing a game or viewing another tab
    Storage.setPlayerPresence(true);
    if (presenceInitialized) return;
    presenceInitialized = true;

    presenceTimer = setInterval(() => {
      if (Storage.getActivePlayer()) {
        syncHeartbeatOrSignOut();
      }
    }, 20000);

    document.addEventListener('click', (e) => {
      const target = e && e.target;
      const anchor = target && typeof target.closest === 'function' ? target.closest('a[href]') : null;
      if (!anchor) return;
      const href = anchor.getAttribute('href') || '';
      const targetAttr = anchor.getAttribute('target') || '';
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || targetAttr === '_blank') return;
      if (href.startsWith('http') && global.location && !href.startsWith(global.location.origin)) return;
      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
        markInternalNavigation();
      }
    }, true);

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Storage.getActivePlayer()) {
        syncHeartbeatOrSignOut();
      }
    });

    if (typeof global.addEventListener === 'function') {
      const markOffline = () => {
        if (presenceTimer) {
          clearInterval(presenceTimer);
          presenceTimer = null;
        }
        // Only mark offline when closing/leaving the website, not during internal page navigation
        if (!internalNavActive && Storage.getActivePlayer()) {
          Storage.setPlayerPresence(false);
        }
      };
      global.addEventListener('pagehide', markOffline);
      global.addEventListener('beforeunload', markOffline);
    }
  }

  function formatExpiryDateTime(ts) {
    if (!ts) return '--';
    try {
      return new Date(ts).toLocaleString();
    } catch (_err) {
      return '--';
    }
  }

  function initCornerProfileButton() {
    if (document.getElementById('modelok-page')) return;
    if (!global.GameZone || !global.GameZone.Storage) return;

    const Storage = global.GameZone.Storage;
    const navActions = document.querySelector('.nav-actions');
    if (!navActions) return;

    const active = Storage.getActivePlayer();
    let profileBtn = document.getElementById('nav-profile-btn');
    let logoutBtn = document.getElementById('nav-logout-btn');
    if (!active) {
      if (profileBtn) profileBtn.hidden = true;
      if (logoutBtn) logoutBtn.hidden = true;
      return;
    }

    if (!logoutBtn) {
      logoutBtn = document.createElement('button');
      logoutBtn.id = 'nav-logout-btn';
      logoutBtn.type = 'button';
      logoutBtn.className = 'logout-corner-btn';
      logoutBtn.setAttribute('aria-label', 'Logout');
      logoutBtn.title = 'Logout';
      logoutBtn.textContent = '🚪 Logout';
      navActions.prepend(logoutBtn);

      logoutBtn.addEventListener('click', () => {
        if (global.GameZone.Audio) global.GameZone.Audio.click();
        performPlayerLogout();
      });
    }

    if (!profileBtn) {
      profileBtn = document.createElement('button');
      profileBtn.id = 'nav-profile-btn';
      profileBtn.type = 'button';
      profileBtn.className = 'profile-corner-btn';
      profileBtn.setAttribute('aria-label', 'Open Player Profile');
      profileBtn.title = 'Edit Player Profile';

      const avatarSpan = document.createElement('span');
      avatarSpan.id = 'nav-profile-avatar';
      avatarSpan.className = 'profile-corner-btn__avatar';

      const nameSpan = document.createElement('span');
      nameSpan.id = 'nav-profile-name';
      nameSpan.className = 'profile-corner-btn__name';

      profileBtn.appendChild(avatarSpan);
      profileBtn.appendChild(nameSpan);
      navActions.prepend(profileBtn);

      profileBtn.addEventListener('click', () => {
        if (global.GameZone.Audio) global.GameZone.Audio.click();
        openProfileModal();
      });
    }

    function syncCornerButton() {
      const ap = Storage.getActivePlayer();
      if (!ap) {
        profileBtn.hidden = true;
        if (logoutBtn) logoutBtn.hidden = true;
        return;
      }
      profileBtn.hidden = false;
      if (logoutBtn) logoutBtn.hidden = false;
      const meta = Storage.getAvatarMeta(ap.avatarId);
      const avatarSpan = document.getElementById('nav-profile-avatar');
      const nameSpan = document.getElementById('nav-profile-name');
      if (avatarSpan) {
        avatarSpan.textContent = meta.emoji;
        avatarSpan.style.background = meta.bg;
      }
      if (nameSpan) {
        nameSpan.textContent = ap.name || 'Player';
      }
    }

    function ensureProfileModal() {
      let modal = document.getElementById('profile-modal');
      if (modal) return modal;

      modal = document.createElement('div');
      modal.id = 'profile-modal';
      modal.className = 'modal-backdrop';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'profile-modal-title');

      const box = document.createElement('div');
      box.className = 'glass-card modal profile-modal-card anim-pop';

      const header = document.createElement('div');
      header.className = 'profile-modal__head';
      const previewAvatar = document.createElement('div');
      previewAvatar.id = 'profile-preview-avatar';
      previewAvatar.className = 'profile-preview-avatar';
      const headText = document.createElement('div');
      const title = document.createElement('h2');
      title.id = 'profile-modal-title';
      title.className = 'modal__title';
      title.textContent = 'Player Profile';
      const expirySub = document.createElement('p');
      expirySub.id = 'profile-expiry-text';
      expirySub.className = 'profile-expiry-text';
      headText.appendChild(title);
      headText.appendChild(expirySub);
      header.appendChild(previewAvatar);
      header.appendChild(headText);

      const form = document.createElement('form');
      form.id = 'profile-update-form';
      form.className = 'player-gate-form';
      form.noValidate = true;

      const avatarLabel = document.createElement('div');
      avatarLabel.className = 'profile-section-label';
      avatarLabel.textContent = 'Choose Avatar (5 Boys · 2 Girls)';

      const avatarGrid = document.createElement('div');
      avatarGrid.id = 'profile-avatar-grid';
      avatarGrid.className = 'profile-avatar-grid';

      const nameField = document.createElement('div');
      nameField.className = 'contact-field';
      const nLbl = document.createElement('label');
      nLbl.setAttribute('for', 'profile-name-input');
      nLbl.textContent = 'Player Name';
      const nInp = document.createElement('input');
      nInp.id = 'profile-name-input';
      nInp.type = 'text';
      nInp.className = 'form-control';
      nInp.maxLength = 24;
      nInp.required = true;
      nameField.appendChild(nLbl);
      nameField.appendChild(nInp);

      const mobField = document.createElement('div');
      mobField.className = 'contact-field';
      const mLbl = document.createElement('label');
      mLbl.setAttribute('for', 'profile-mobile-input');
      mLbl.textContent = 'Mobile Number (10 digits)';
      const mInp = document.createElement('input');
      mInp.id = 'profile-mobile-input';
      mInp.type = 'tel';
      mInp.className = 'form-control';
      mInp.maxLength = 10;
      mInp.setAttribute('inputmode', 'numeric');
      mInp.required = true;
      mobField.appendChild(mLbl);
      mobField.appendChild(mInp);

      const errEl = document.createElement('div');
      errEl.id = 'profile-alert';
      errEl.className = 'player-gate-error';
      errEl.setAttribute('role', 'alert');

      const actions = document.createElement('div');
      actions.className = 'modal__actions';
      const saveBtn = document.createElement('button');
      saveBtn.id = 'profile-save-btn';
      saveBtn.type = 'submit';
      saveBtn.className = 'btn btn--primary';
      saveBtn.textContent = '💾 Save Profile';

      const switchBtn = document.createElement('button');
      switchBtn.id = 'profile-switch-btn';
      switchBtn.type = 'button';
      switchBtn.className = 'btn btn--danger';
      switchBtn.textContent = '🚪 Logout';

      const closeBtn = document.createElement('button');
      closeBtn.id = 'profile-close-btn';
      closeBtn.type = 'button';
      closeBtn.className = 'btn btn--secondary';
      closeBtn.textContent = 'Close';

      actions.appendChild(saveBtn);
      actions.appendChild(switchBtn);
      actions.appendChild(closeBtn);

      form.appendChild(avatarLabel);
      form.appendChild(avatarGrid);
      form.appendChild(nameField);
      form.appendChild(mobField);
      form.appendChild(errEl);
      form.appendChild(actions);

      box.appendChild(header);
      box.appendChild(form);
      modal.appendChild(box);
      document.body.appendChild(modal);

      let selectedAvatar = 'boy-1';
      let errTimer = null;

      function showProfileErr(msg) {
        errEl.textContent = msg;
        errEl.classList.add('is-visible');
        if (errTimer) clearTimeout(errTimer);
        errTimer = setTimeout(() => errEl.classList.remove('is-visible'), 5000);
      }

      function renderAvatars(activeAvId) {
        selectedAvatar = activeAvId;
        const meta = Storage.getAvatarMeta(activeAvId);
        previewAvatar.textContent = meta.emoji;
        previewAvatar.style.background = meta.bg;

        avatarGrid.innerHTML = '';
        (Storage.AVATARS || []).forEach((av) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `profile-avatar-choice ${av.id === selectedAvatar ? 'is-selected' : ''}`;
          btn.setAttribute('data-avatar-id', av.id);
          btn.title = av.label;

          const circle = document.createElement('span');
          circle.className = 'profile-avatar-choice__circle';
          circle.textContent = av.emoji;
          circle.style.background = av.bg;

          const lbl = document.createElement('span');
          lbl.className = 'profile-avatar-choice__lbl';
          lbl.textContent = av.group === 'girl' ? `Girl ${av.id.slice(-1)}` : `Boy ${av.id.slice(-1)}`;

          btn.appendChild(circle);
          btn.appendChild(lbl);
          btn.addEventListener('click', () => {
            if (global.GameZone.Audio) global.GameZone.Audio.click();
            renderAvatars(av.id);
          });
          avatarGrid.appendChild(btn);
        });
      }

      modal._syncFromStorage = () => {
        const ap = Storage.getActivePlayer();
        if (!ap) return;
        nInp.value = ap.name || '';
        mInp.value = ap.mobile || '';
        const retention = Storage.DATA_RETENTION_MS || 7 * 24 * 60 * 60 * 1000;
        const cycleStart = Number(ap.cycleStartedAt) || Number(ap.registeredAt) || Date.now();
        expirySub.textContent = `Resets: ${formatExpiryDateTime(cycleStart + retention)}`;
        errEl.classList.remove('is-visible');
        renderAvatars(ap.avatarId || 'boy-1');
      };

      mInp.addEventListener('input', () => {
        const cleaned = mInp.value.replace(/\D/g, '').slice(0, 10);
        if (mInp.value !== cleaned) mInp.value = cleaned;
        errEl.classList.remove('is-visible');
      });
      nInp.addEventListener('input', () => errEl.classList.remove('is-visible'));

      closeBtn.addEventListener('click', () => closeModal('profile-modal'));
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal('profile-modal');
      });

      switchBtn.addEventListener('click', () => {
        if (global.GameZone.Audio) global.GameZone.Audio.click();
        closeModal('profile-modal');
        performPlayerLogout();
      });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        errEl.classList.remove('is-visible');
        const payload = {
          name: nInp.value,
          mobile: mInp.value,
          avatarId: selectedAvatar
        };
        const useAsync = typeof Storage.updatePlayerProfileAsync === 'function' &&
          typeof Storage.isCloudConfigured === 'function' &&
          Storage.isCloudConfigured() &&
          typeof global.fetch === 'function';

        let res;
        if (useAsync) {
          saveBtn.disabled = true;
          saveBtn.textContent = '⏳ Saving...';
          try {
            res = await Storage.updatePlayerProfileAsync(payload);
          } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = '💾 Save Profile';
          }
        } else {
          res = Storage.updatePlayerProfile(payload);
        }

        if (!res.ok) {
          if (global.GameZone.Audio) global.GameZone.Audio.lose();
          showProfileErr(res.error);
          return;
        }
        if (global.GameZone.Audio) global.GameZone.Audio.win();
        syncCornerButton();
        const settingNameInput = document.getElementById('setting-player-name');
        if (settingNameInput) settingNameInput.value = res.player.name;
        closeModal('profile-modal');
        showToast('Profile Updated!', `Saved as ${res.player.name} (${res.player.mobile})`, Storage.getAvatarMeta(res.player.avatarId).emoji);
      });

      return modal;
    }

    function openProfileModal() {
      const modal = ensureProfileModal();
      modal._syncFromStorage();
      openModal('profile-modal');
    }

    syncCornerButton();
  }

  function syncSelects() {
    enhancedSelectSyncers.forEach((fn) => fn());
  }

  document.addEventListener('DOMContentLoaded', () => {
    applyPreferences();
    initNavbar();
    initGlobalSearch();
    initFullscreenButton();
    initStandardGameModals();
    initHomePage();
    initGamesPage();
    initDeveloperContact();
    initPlayerGate();
    initCornerProfileButton();
    initPresenceTracking();
    enhanceSelects(document);
    setTimeout(syncSelects, 0);
    hideLoader();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.UI = {
    applyPreferences,
    animateCounter,
    enhanceSelects,
    syncSelects,
    showToast,
    launchConfetti,
    openModal,
    closeModal,
    showGameResultModal,
    showConfirmModal
  };
})(window);
