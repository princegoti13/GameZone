/**
 * GameZone — Real-Time Support, Bug Report & Feedback Controller
 * Submits directly to princegoti13@gmail.com via FormSubmit AJAX API with mailto/copy fallback
 * and stores local report history safely in LocalStorage.
 */
(function (global) {
  'use strict';

  const DEV_EMAIL = 'princegoti13@gmail.com';
  const FORMSUBMIT_ENDPOINT = `https://formsubmit.co/ajax/${DEV_EMAIL}`;
  const TICKETS_STORAGE_KEY = 'gamezone_feedback_history_v1';

  let memoryTickets = [];

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
  }

  function loadTickets() {
    try {
      const raw = global.localStorage.getItem(TICKETS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
    } catch (_err) {
      return memoryTickets;
    }
  }

  function saveTickets(list) {
    memoryTickets = list.slice(0, 20);
    try {
      global.localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(memoryTickets));
    } catch (_err) {
      // Fall back to memoryTickets
    }
  }

  function buildDiagnostics() {
    const Storage = global.GameZone && global.GameZone.Storage;
    const data = Storage ? Storage.getAll() : null;
    const width = global.innerWidth || 0;
    const height = global.innerHeight || 0;
    const ua = (global.navigator && global.navigator.userAgent) || 'Unknown';
    const theme = data ? data.settings.theme : 'dark';
    const totalPlayed = data ? data.stats.totalPlayed : 0;
    return `Viewport: ${width}x${height} | Theme: ${theme} | Games Played: ${totalPlayed} | UA: ${ua}`;
  }

  function buildMailtoHref({ type, game, priority, name, email, subject, message, diagnostics }) {
    const fullSub = `[GameZone ${type} - ${priority}] ${subject || game}`;
    const bodyLines = [
      `Type: ${type}`,
      `Game / Area: ${game}`,
      `Priority: ${priority}`,
      `From: ${name} (${email})`,
      '',
      message
    ];
    if (diagnostics) {
      bodyLines.push('', `--- Diagnostics ---`, diagnostics);
    }
    return `mailto:${DEV_EMAIL}?subject=${encodeURIComponent(fullSub)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('support-form');
    if (!form) return;

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const typeSelect = document.getElementById('fb-type');
    const gameSelect = document.getElementById('fb-game');
    const prioritySelect = document.getElementById('fb-priority');
    const nameInput = document.getElementById('fb-name');
    const emailInput = document.getElementById('fb-email');
    const subjectInput = document.getElementById('fb-subject');
    const messageInput = document.getElementById('fb-message');
    const diagCheck = document.getElementById('fb-include-diag');
    const charCount = document.getElementById('fb-char-count');
    const alertBox = document.getElementById('support-alert');
    const submitBtn = document.getElementById('fb-submit-btn');
    const mailtoBtn = document.getElementById('fb-mailto-btn');
    const copyBtn = document.getElementById('fb-copy-btn');
    const ticketListEl = document.getElementById('fb-ticket-list');
    const clearBtn = document.getElementById('fb-clear-tickets');

    // Populate all 15 games into the game dropdown
    Storage.CATALOG.forEach((g) => {
      const opt = document.createElement('option');
      opt.value = g.title;
      opt.textContent = `${g.title} (${g.category})`;
      gameSelect.appendChild(opt);
    });
    if (UI && typeof UI.syncSelects === 'function') UI.syncSelects();

    // Pre-fill player name from Settings
    const settings = Storage.getSettings();
    if (settings.playerName && settings.playerName !== 'Player 1') {
      nameInput.value = settings.playerName;
    }

    function showAlert(msg, isError = false) {
      alertBox.textContent = msg;
      alertBox.className = `form-alert is-visible ${isError ? 'form-alert--error' : 'form-alert--success'}`;
    }

    function renderTickets() {
      const list = loadTickets();
      ticketListEl.innerHTML = '';
      if (!list.length) {
        const empty = document.createElement('p');
        empty.style.color = 'var(--text-secondary)';
        empty.style.fontSize = '0.86rem';
        empty.textContent = 'No reports submitted from this device yet.';
        ticketListEl.appendChild(empty);
        return;
      }

      list.forEach((t) => {
        const item = document.createElement('div');
        item.className = 'ticket-item';
        const top = document.createElement('div');
        top.className = 'ticket-item__top';
        const subj = document.createElement('span');
        subj.textContent = t.subject;
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = t.status;
        top.appendChild(subj);
        top.appendChild(badge);

        const meta = document.createElement('div');
        meta.className = 'ticket-item__meta';
        meta.textContent = `${t.type} • ${t.game} • ${new Date(t.timestamp).toLocaleString()}`;

        item.appendChild(top);
        item.appendChild(meta);
        ticketListEl.appendChild(item);
      });
    }

    function collectFormData() {
      const name = String(nameInput.value || '').replace(/[<>]/g, '').trim();
      const email = String(emailInput.value || '').trim();
      const subject = String(subjectInput.value || '').replace(/[<>]/g, '').trim();
      const message = String(messageInput.value || '').trim();
      const type = typeSelect.value;
      const game = gameSelect.value;
      const priority = prioritySelect.value;
      const diagnostics = diagCheck.checked ? buildDiagnostics() : '';
      return { name, email, subject, message, type, game, priority, diagnostics };
    }

    function validatePayload(p) {
      if (!p.name) return 'Please enter your name.';
      if (!isValidEmail(p.email)) return 'Please enter a valid email address so we can reply.';
      if (!p.subject || p.subject.length < 3) return 'Please enter a brief subject (at least 3 characters).';
      if (!p.message || p.message.length < 8) return 'Please describe your issue or feedback (at least 8 characters).';
      return null;
    }

    messageInput.addEventListener('input', () => {
      charCount.textContent = `${messageInput.value.length} / 1500`;
    });

    mailtoBtn.addEventListener('click', () => {
      const p = collectFormData();
      Audio.click();
      global.location.href = buildMailtoHref(p);
    });

    copyBtn.addEventListener('click', async () => {
      const p = collectFormData();
      const text = [
        `To: ${DEV_EMAIL}`,
        `Type: ${p.type} | Game: ${p.game} | Priority: ${p.priority}`,
        `From: ${p.name} <${p.email}>`,
        `Subject: ${p.subject}`,
        '',
        p.message,
        p.diagnostics ? `\n${p.diagnostics}` : ''
      ].join('\n');

      try {
        if (global.navigator && global.navigator.clipboard) {
          await global.navigator.clipboard.writeText(text);
          Audio.click();
          showAlert('Report copied to clipboard! You can paste it in any email or chat.', false);
          return;
        }
      } catch (_err) {
        // Fallback below
      }
      showAlert('Clipboard access unavailable — use "Open Email App" instead.', true);
    });

    clearBtn.addEventListener('click', () => {
      Audio.click();
      saveTickets([]);
      renderTickets();
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = collectFormData();
      const err = validatePayload(payload);
      if (err) {
        Audio.miss();
        showAlert(err, true);
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = '⏳ Sending...';

      const recordTicket = (statusLabel) => {
        const list = loadTickets();
        list.unshift({
          type: payload.type,
          game: payload.game,
          subject: payload.subject,
          status: statusLabel,
          timestamp: Date.now()
        });
        saveTickets(list);
        renderTickets();
      };

      try {
        if (typeof global.fetch !== 'function') {
          throw new Error('Fetch unavailable');
        }
        const res = await global.fetch(FORMSUBMIT_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          body: JSON.stringify({
            _subject: `[GameZone ${payload.type} - ${payload.priority}] ${payload.subject}`,
            _replyto: payload.email,
            _template: 'table',
            type: payload.type,
            game: payload.game,
            priority: payload.priority,
            name: payload.name,
            email: payload.email,
            message: payload.message,
            diagnostics: payload.diagnostics || 'Not attached'
          })
        });

        const result = await res.json().catch(() => ({}));
        if (!res.ok || result.success === 'false' || result.success === false) {
          throw new Error(result.message || 'Could not send via real-time relay');
        }

        Audio.win();
        recordTicket('Sent');
        showAlert(
          `Message sent in real time to ${DEV_EMAIL}! Thank you for helping improve GameZone.`,
          false
        );
        if (UI && UI.showToast) {
          UI.showToast('Feedback Sent!', 'Prince Goti will receive your email shortly.', '✉️');
        }
        subjectInput.value = '';
        messageInput.value = '';
        charCount.textContent = '0 / 1500';
      } catch (_err) {
        Audio.click();
        recordTicket('Email App Draft');
        showAlert(
          `Real-time relay unavailable right now (offline or awaiting first-time FormSubmit activation). Click "Open Email App" to send directly to ${DEV_EMAIL}.`,
          true
        );
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '🚀 Send Real-Time Mail';
      }
    });

    renderTickets();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.ContactLogic = { isValidEmail, buildMailtoHref };
})(window);
