/**
 * GameZone — Simplified Bug Form (Name, Email, Message) & Feedback Form (5-Star Rating, Message)
 * Sends live via FormSubmit AJAX on http/https (localhost or GitHub Pages) with zero new tabs,
 * falls back cleanly to mailto on file://, and auto-hides all messages after 5 seconds.
 */
(function (global) {
  'use strict';

  const DEV_EMAIL = 'princegoti13@gmail.com';
  const FORMSUBMIT_AJAX = `https://formsubmit.co/ajax/${DEV_EMAIL}`;
  const TICKETS_STORAGE_KEY = 'gamezone_feedback_history_v1';
  const AUTO_HIDE_MS = 5000;

  const RATING_LABELS = {
    1: '1 / 5 • Poor',
    2: '2 / 5 • Fair',
    3: '3 / 5 • Good',
    4: '4 / 5 • Great',
    5: '5 / 5 • Awesome!'
  };

  let memoryTickets = [];

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
  }

  function validateBugPayload(p) {
    if (!p.name) return 'Please enter your name.';
    if (!isValidEmail(p.email)) return 'Please enter a valid email address.';
    if (!p.message || p.message.length < 4) return 'Please enter your bug or issue message.';
    return null;
  }

  function validateFeedbackPayload(p) {
    if (!p.message || p.message.length < 3) return 'Please write a short feedback message.';
    return null;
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
      // Fallback to memoryTickets
    }
  }

  function buildMailtoHref({ subject, body }) {
    return `mailto:${DEV_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const bugForm = document.getElementById('bug-report-form');
    const feedbackForm = document.getElementById('feedback-form');
    if (!bugForm || !feedbackForm) return;

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const tabBugBtn = document.getElementById('tab-bug-btn');
    const tabFeedbackBtn = document.getElementById('tab-feedback-btn');
    const panelBug = document.getElementById('panel-bug');
    const panelFeedback = document.getElementById('panel-feedback');

    const alertBox = document.getElementById('support-alert');
    const receiptBox = document.getElementById('submitted-receipt');
    const receiptTitle = document.getElementById('receipt-title');
    const receiptBadge = document.getElementById('receipt-badge');
    const receiptDetails = document.getElementById('receipt-details');

    const bugName = document.getElementById('bug-name');
    const bugEmail = document.getElementById('bug-email');
    const bugMessage = document.getElementById('bug-message');
    const bugCharCount = document.getElementById('bug-char-count');
    const bugHiddenSubject = document.getElementById('bug-hidden-subject');
    const bugSubmitBtn = document.getElementById('bug-submit-btn');
    const bugMailtoBtn = document.getElementById('bug-mailto-btn');

    const starBtns = Array.from(document.querySelectorAll('#fb-star-group .star-btn'));
    const fbRatingInput = document.getElementById('fb-rating-input');
    const fbRatingLabel = document.getElementById('fb-rating-label');
    const fbMessage = document.getElementById('fb-message');
    const fbCharCount = document.getElementById('fb-char-count');
    const fbHiddenSubject = document.getElementById('fb-hidden-subject');
    const fbSubmitBtn = document.getElementById('fb-submit-btn');
    const fbMailtoBtn = document.getElementById('fb-mailto-btn');

    const ticketListEl = document.getElementById('fb-ticket-list');
    const clearBtn = document.getElementById('fb-clear-tickets');

    let selectedRating = 5;
    let alertHideTimer = null;
    let receiptHideTimer = null;

    const settings = Storage.getSettings();
    if (settings.playerName && settings.playerName !== 'Player 1') {
      bugName.value = settings.playerName;
    }

    function hideAlert() {
      if (alertHideTimer !== null) {
        clearTimeout(alertHideTimer);
        alertHideTimer = null;
      }
      alertBox.className = 'form-alert';
      alertBox.textContent = '';
    }

    function showAlert(msg, isError = false) {
      if (alertHideTimer !== null) clearTimeout(alertHideTimer);
      alertBox.textContent = msg;
      alertBox.className = `form-alert is-visible ${isError ? 'form-alert--error' : 'form-alert--success'}`;
      alertHideTimer = setTimeout(hideAlert, AUTO_HIDE_MS);
    }

    function hideReceipt() {
      if (receiptHideTimer !== null) {
        clearTimeout(receiptHideTimer);
        receiptHideTimer = null;
      }
      receiptBox.classList.remove('is-visible');
    }

    function printSubmittedReceipt(summary) {
      if (receiptHideTimer !== null) clearTimeout(receiptHideTimer);
      receiptTitle.textContent = `✅ ${summary.kind} Submitted!`;
      receiptBadge.textContent = summary.status;
      receiptDetails.innerHTML = '';

      summary.fields.forEach(([k, v]) => {
        if (!v) return;
        const row = document.createElement('div');
        const strong = document.createElement('strong');
        strong.textContent = `${k}: `;
        const span = document.createElement('span');
        span.textContent = v;
        row.appendChild(strong);
        row.appendChild(span);
        receiptDetails.appendChild(row);
      });

      receiptBox.classList.add('is-visible');
      receiptHideTimer = setTimeout(hideReceipt, AUTO_HIDE_MS);
    }

    function switchTab(target) {
      const isBug = target === 'bug';
      tabBugBtn.classList.toggle('is-active', isBug);
      tabFeedbackBtn.classList.toggle('is-active', !isBug);
      tabBugBtn.setAttribute('aria-selected', String(isBug));
      tabFeedbackBtn.setAttribute('aria-selected', String(!isBug));
      panelBug.hidden = !isBug;
      panelFeedback.hidden = isBug;
      hideAlert();
      if (Audio) Audio.click();
    }

    tabBugBtn.addEventListener('click', () => switchTab('bug'));
    tabFeedbackBtn.addEventListener('click', () => switchTab('feedback'));

    function setRating(stars) {
      selectedRating = stars;
      fbRatingInput.value = String(stars);
      fbRatingLabel.textContent = RATING_LABELS[stars] || `${stars} / 5`;
      starBtns.forEach((b) => {
        const val = Number(b.getAttribute('data-star'));
        b.classList.toggle('is-active', val <= stars);
      });
    }

    starBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        setRating(Number(btn.getAttribute('data-star')));
        if (Audio) Audio.click();
      });
    });

    bugMessage.addEventListener('input', () => {
      bugCharCount.textContent = `${bugMessage.value.length} / 1500`;
    });

    fbMessage.addEventListener('input', () => {
      fbCharCount.textContent = `${fbMessage.value.length} / 1200`;
    });

    function renderTickets() {
      const list = loadTickets();
      ticketListEl.innerHTML = '';
      if (!list.length) {
        const empty = document.createElement('p');
        empty.style.color = 'var(--text-secondary)';
        empty.style.fontSize = '0.86rem';
        empty.textContent = 'No reports or feedback submitted from this device yet.';
        ticketListEl.appendChild(empty);
        return;
      }

      list.forEach((t) => {
        const item = document.createElement('div');
        item.className = 'ticket-item';
        const top = document.createElement('div');
        top.className = 'ticket-item__top';
        const subj = document.createElement('span');
        subj.textContent = t.summary;
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = t.status;
        top.appendChild(subj);
        top.appendChild(badge);

        const meta = document.createElement('div');
        meta.className = 'ticket-item__meta';
        meta.textContent = `${t.type} • ${new Date(t.timestamp).toLocaleString()}`;

        item.appendChild(top);
        item.appendChild(meta);
        ticketListEl.appendChild(item);
      });
    }

    function recordTicket(entry) {
      const list = loadTickets();
      list.unshift({ ...entry, timestamp: Date.now() });
      saveTickets(list);
      renderTickets();
    }

    async function sendFormPayload(jsonBody, mailtoFallback) {
      const protocol = global.location && global.location.protocol;
      // FormSubmit blocks file:// HTML files; trigger clean mailto + local receipt instead of broken tab
      if (protocol === 'file:' || typeof global.fetch !== 'function') {
        if (protocol === 'file:' && mailtoFallback) {
          global.location.href = mailtoFallback;
        }
        return { mode: 'mailto', activationNeeded: false };
      }

      const res = await global.fetch(FORMSUBMIT_AJAX, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(jsonBody)
      });
      const result = await res.json().catch(() => ({}));
      const msgLower = String(result.message || '').toLowerCase();
      if (msgLower.includes('activat')) {
        return { mode: 'activation', activationNeeded: true };
      }
      if (!res.ok || result.success === 'false' || result.success === false) {
        throw new Error(result.message || 'Could not deliver via FormSubmit');
      }
      return { mode: 'ajax', activationNeeded: false };
    }

    // Bug / Issue Submit (Name, Email, Message)
    bugForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert();

      const p = {
        name: String(bugName.value || '').replace(/[<>]/g, '').trim(),
        email: String(bugEmail.value || '').trim(),
        message: String(bugMessage.value || '').trim()
      };
      const err = validateBugPayload(p);
      if (err) {
        if (Audio) Audio.miss();
        showAlert(err, true);
        return;
      }

      bugHiddenSubject.value = `[GameZone Bug / Issue] From ${p.name}`;
      const mailtoUrl = buildMailtoHref({
        subject: bugHiddenSubject.value,
        body: `Name: ${p.name}\nEmail: ${p.email}\n\n${p.message}`
      });

      bugSubmitBtn.disabled = true;
      bugSubmitBtn.textContent = '⏳ Submitting...';

      try {
        const sendRes = await sendFormPayload(
          {
            _subject: bugHiddenSubject.value,
            _replyto: p.email,
            _template: 'table',
            _captcha: 'false',
            name: p.name,
            email: p.email,
            message: p.message
          },
          mailtoUrl
        );

        if (Audio) Audio.win();
        const statusText = sendRes.activationNeeded
          ? 'Activation Sent'
          : sendRes.mode === 'ajax'
            ? 'Sent Live'
            : 'Email App Opened';

        recordTicket({
          type: 'Bug / Issue',
          summary: p.message.slice(0, 48),
          status: statusText
        });
        if (typeof Storage.recordSupportReport === 'function') {
          Storage.recordSupportReport({
            kind: 'bug',
            name: p.name,
            email: p.email,
            message: p.message,
            status: statusText
          });
        }

        printSubmittedReceipt({
          kind: 'Bug / Issue Report',
          status: statusText,
          fields: [
            ['Name', p.name],
            ['Email', p.email],
            ['Message', p.message]
          ]
        });

        if (sendRes.activationNeeded) {
          showAlert(`One-time FormSubmit activation sent to ${DEV_EMAIL}. Open Gmail & click "Activate Form" once!`, false);
        } else if (sendRes.mode === 'mailto') {
          showAlert('Opened your Email App! (Tip: run play-local.bat or open on GitHub Pages for 1-click direct mail without Email App.)', false);
        } else {
          showAlert(`Bug / Issue sent directly to ${DEV_EMAIL}!`, false);
        }

        if (UI && UI.showToast) UI.showToast('Submitted!', 'Bug / Issue report processed.', '✅');
        bugMessage.value = '';
        bugCharCount.textContent = '0 / 1500';
      } catch (_err) {
        recordTicket({
          type: 'Bug / Issue',
          summary: p.message.slice(0, 48),
          status: 'Email Fallback'
        });
        if (typeof Storage.recordSupportReport === 'function') {
          Storage.recordSupportReport({
            kind: 'bug',
            name: p.name,
            email: p.email,
            message: p.message,
            status: 'Saved'
          });
        }
        printSubmittedReceipt({
          kind: 'Bug / Issue Report',
          status: 'Saved Locally',
          fields: [
            ['Name', p.name],
            ['Email', p.email],
            ['Message', p.message]
          ]
        });
        showAlert('Network unavailable — click "Open Email App" to send to Prince Goti.', true);
      } finally {
        bugSubmitBtn.disabled = false;
        bugSubmitBtn.textContent = '🚀 Submit Bug / Issue';
      }
    });

    // Feedback Submit (5-Star Rating + Message)
    feedbackForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert();

      const p = {
        rating: selectedRating,
        message: String(fbMessage.value || '').trim()
      };
      const err = validateFeedbackPayload(p);
      if (err) {
        if (Audio) Audio.miss();
        showAlert(err, true);
        return;
      }

      fbHiddenSubject.value = `[GameZone Feedback] ${p.rating}/5 Stars`;
      const mailtoUrl = buildMailtoHref({
        subject: fbHiddenSubject.value,
        body: `Rating: ${p.rating}/5 Stars\n\n${p.message}`
      });

      fbSubmitBtn.disabled = true;
      fbSubmitBtn.textContent = '⏳ Submitting...';

      try {
        const sendRes = await sendFormPayload(
          {
            _subject: fbHiddenSubject.value,
            _template: 'table',
            _captcha: 'false',
            email: DEV_EMAIL,
            rating: `${p.rating} / 5 Stars`,
            message: p.message
          },
          mailtoUrl
        );

        if (Audio) Audio.win();
        const statusText = sendRes.activationNeeded
          ? 'Activation Sent'
          : sendRes.mode === 'ajax'
            ? 'Sent Live'
            : 'Email App Opened';

        recordTicket({
          type: `Feedback (${p.rating}⭐)`,
          summary: p.message.slice(0, 48),
          status: statusText
        });
        if (typeof Storage.recordSupportReport === 'function') {
          const ap = typeof Storage.getActivePlayer === 'function' ? Storage.getActivePlayer() : null;
          Storage.recordSupportReport({
            kind: 'feedback',
            name: (ap && ap.name) || settings.playerName || 'Player',
            mobile: (ap && ap.mobile) || '',
            rating: p.rating,
            message: p.message,
            status: statusText
          });
        }

        printSubmittedReceipt({
          kind: 'Feedback',
          status: statusText,
          fields: [
            ['Rating', `${'⭐'.repeat(p.rating)} (${p.rating}/5)`],
            ['Message', p.message]
          ]
        });

        if (sendRes.activationNeeded) {
          showAlert(`One-time FormSubmit activation sent to ${DEV_EMAIL}. Confirm once in Gmail!`, false);
        } else if (sendRes.mode === 'mailto') {
          showAlert('Opened your Email App! (Run play-local.bat or open on GitHub Pages for direct auto-mail.)', false);
        } else {
          showAlert(`Thank you! Feedback sent directly to ${DEV_EMAIL}!`, false);
        }

        if (UI && UI.showToast) UI.showToast('Submitted!', 'Thank you for your feedback!', '⭐');
        fbMessage.value = '';
        fbCharCount.textContent = '0 / 1200';
      } catch (_err) {
        recordTicket({
          type: `Feedback (${p.rating}⭐)`,
          summary: p.message.slice(0, 48),
          status: 'Saved Locally'
        });
        if (typeof Storage.recordSupportReport === 'function') {
          const ap = typeof Storage.getActivePlayer === 'function' ? Storage.getActivePlayer() : null;
          Storage.recordSupportReport({
            kind: 'feedback',
            name: (ap && ap.name) || settings.playerName || 'Player',
            mobile: (ap && ap.mobile) || '',
            rating: p.rating,
            message: p.message,
            status: 'Saved'
          });
        }
        printSubmittedReceipt({
          kind: 'Feedback',
          status: 'Saved Locally',
          fields: [
            ['Rating', `${p.rating}/5`],
            ['Message', p.message]
          ]
        });
        showAlert('Network unavailable — click "Open Email App" to send feedback.', true);
      } finally {
        fbSubmitBtn.disabled = false;
        fbSubmitBtn.textContent = '⭐ Submit Feedback';
      }
    });

    bugMailtoBtn.addEventListener('click', () => {
      if (Audio) Audio.click();
      global.location.href = buildMailtoHref({
        subject: `[GameZone Bug / Issue] From ${bugName.value.trim() || 'Player'}`,
        body: `Name: ${bugName.value.trim()}\nEmail: ${bugEmail.value.trim()}\n\n${bugMessage.value.trim()}`
      });
    });

    fbMailtoBtn.addEventListener('click', () => {
      if (Audio) Audio.click();
      global.location.href = buildMailtoHref({
        subject: `[GameZone Feedback] ${selectedRating}/5 Stars`,
        body: `Rating: ${selectedRating}/5 Stars\n\n${fbMessage.value.trim()}`
      });
    });

    clearBtn.addEventListener('click', () => {
      if (Audio) Audio.click();
      saveTickets([]);
      renderTickets();
    });

    global.addEventListener('pagehide', () => {
      if (alertHideTimer !== null) clearTimeout(alertHideTimer);
      if (receiptHideTimer !== null) clearTimeout(receiptHideTimer);
    });

    renderTickets();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.ContactLogic = {
    isValidEmail,
    validateBugPayload,
    validateFeedbackPayload,
    buildMailtoHref,
    AUTO_HIDE_MS
  };
})(window);
