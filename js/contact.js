/**
 * GameZone — Dedicated Bug/Issue/Lag/Suggestion Form + Separate Feedback Form
 * Supports screenshot photo attachment, exact bug location, star rating,
 * printed confirmation receipt, FormData real-time relay (with file:// safe fallback),
 * and local ticket history.
 */
(function (global) {
  'use strict';

  const DEV_EMAIL = 'princegoti13@gmail.com';
  const FORMSUBMIT_AJAX = `https://formsubmit.co/ajax/${DEV_EMAIL}`;
  const TICKETS_STORAGE_KEY = 'gamezone_feedback_history_v1';
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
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
    if (!p.location || p.location.length < 2) return 'Please specify the exact place/screen where the bug or suggestion applies.';
    if (!p.name) return 'Please enter your name.';
    if (!isValidEmail(p.email)) return 'Please enter a valid email address so we can reply.';
    if (!p.subject || p.subject.length < 3) return 'Please enter a brief subject (at least 3 characters).';
    if (!p.message || p.message.length < 6) return 'Please enter a description (at least 6 characters).';
    return null;
  }

  function validateFeedbackPayload(p) {
    if (!p.name) return 'Please enter your name.';
    if (!isValidEmail(p.email)) return 'Please enter a valid email address.';
    if (!p.message || p.message.length < 4) return 'Please share your feedback message.';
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

  function buildMailtoHref({ type, game, location, priority, name, email, subject, message, diagnostics }) {
    const fullSub = `[GameZone ${type}${priority ? ` - ${priority}` : ''}] ${subject || game}`;
    const bodyLines = [
      `Type: ${type}`,
      `Game / Page: ${game}`,
      location ? `Exact Location: ${location}` : null,
      priority ? `Priority: ${priority}` : null,
      `From: ${name} (${email})`,
      '',
      message
    ].filter((l) => l !== null);
    if (diagnostics) {
      bodyLines.push('', '--- Diagnostics ---', diagnostics);
    }
    return `mailto:${DEV_EMAIL}?subject=${encodeURIComponent(fullSub)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const bugForm = document.getElementById('bug-report-form');
    const feedbackForm = document.getElementById('feedback-form');
    if (!bugForm || !feedbackForm) return;

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    // Tabs
    const tabBugBtn = document.getElementById('tab-bug-btn');
    const tabFeedbackBtn = document.getElementById('tab-feedback-btn');
    const panelBug = document.getElementById('panel-bug');
    const panelFeedback = document.getElementById('panel-feedback');

    // Alert & Printed Receipt
    const alertBox = document.getElementById('support-alert');
    const receiptBox = document.getElementById('submitted-receipt');
    const receiptTitle = document.getElementById('receipt-title');
    const receiptBadge = document.getElementById('receipt-badge');
    const receiptDetails = document.getElementById('receipt-details');
    const receiptPhoto = document.getElementById('receipt-photo');

    // Bug form controls
    const bugType = document.getElementById('bug-type');
    const bugGame = document.getElementById('bug-game');
    const bugLocation = document.getElementById('bug-location');
    const bugPriority = document.getElementById('bug-priority');
    const bugName = document.getElementById('bug-name');
    const bugEmail = document.getElementById('bug-email');
    const bugSubject = document.getElementById('bug-subject');
    const bugPhoto = document.getElementById('bug-photo');
    const bugPhotoWrap = document.getElementById('bug-photo-preview-wrap');
    const bugPhotoPreview = document.getElementById('bug-photo-preview');
    const bugPhotoName = document.getElementById('bug-photo-name');
    const bugPhotoSize = document.getElementById('bug-photo-size');
    const bugPhotoRemove = document.getElementById('bug-photo-remove');
    const bugMessage = document.getElementById('bug-message');
    const bugCharCount = document.getElementById('bug-char-count');
    const bugIncludeDiag = document.getElementById('bug-include-diag');
    const bugHiddenSubject = document.getElementById('bug-hidden-subject');
    const bugHiddenDiag = document.getElementById('bug-hidden-diag');
    const bugSubmitBtn = document.getElementById('bug-submit-btn');
    const bugMailtoBtn = document.getElementById('bug-mailto-btn');
    const bugCopyBtn = document.getElementById('bug-copy-btn');

    // Feedback form controls
    const starBtns = Array.from(document.querySelectorAll('#fb-star-group .star-btn'));
    const fbRatingInput = document.getElementById('fb-rating-input');
    const fbRatingLabel = document.getElementById('fb-rating-label');
    const fbFavGame = document.getElementById('fb-fav-game');
    const fbName = document.getElementById('fb-name');
    const fbEmail = document.getElementById('fb-email');
    const fbMessage = document.getElementById('fb-message');
    const fbCharCount = document.getElementById('fb-char-count');
    const fbHiddenSubject = document.getElementById('fb-hidden-subject');
    const fbSubmitBtn = document.getElementById('fb-submit-btn');
    const fbMailtoBtn = document.getElementById('fb-mailto-btn');

    const ticketListEl = document.getElementById('fb-ticket-list');
    const clearBtn = document.getElementById('fb-clear-tickets');

    let selectedPhotoDataUrl = '';
    let selectedRating = 5;

    // Populate all 15 games into both selects
    Storage.CATALOG.forEach((g) => {
      const optBug = document.createElement('option');
      optBug.value = g.title;
      optBug.textContent = `${g.title} (${g.category})`;
      bugGame.appendChild(optBug);

      const optFb = document.createElement('option');
      optFb.value = g.title;
      optFb.textContent = `${g.title} (${g.category})`;
      fbFavGame.appendChild(optFb);
    });
    if (UI && typeof UI.syncSelects === 'function') UI.syncSelects();

    // Pre-fill player name
    const settings = Storage.getSettings();
    if (settings.playerName && settings.playerName !== 'Player 1') {
      bugName.value = settings.playerName;
      fbName.value = settings.playerName;
    }

    function showAlert(msg, isError = false) {
      alertBox.textContent = msg;
      alertBox.className = `form-alert is-visible ${isError ? 'form-alert--error' : 'form-alert--success'}`;
    }

    function hideAlert() {
      alertBox.className = 'form-alert';
      alertBox.textContent = '';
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

    // Star rating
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

    // Photo Attachment Handling + Preview
    function clearPhoto() {
      selectedPhotoDataUrl = '';
      bugPhoto.value = '';
      bugPhotoPreview.removeAttribute('src');
      bugPhotoName.textContent = '';
      bugPhotoSize.textContent = '';
      bugPhotoWrap.classList.remove('is-visible');
    }

    bugPhoto.addEventListener('change', () => {
      const file = bugPhoto.files && bugPhoto.files[0];
      if (!file) {
        clearPhoto();
        return;
      }
      if (!file.type.startsWith('image/')) {
        showAlert('Please select a valid image file (PNG, JPG, WebP, or GIF).', true);
        clearPhoto();
        return;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        showAlert('Image size must be 5 MB or smaller.', true);
        clearPhoto();
        return;
      }
      hideAlert();
      bugPhotoName.textContent = file.name;
      bugPhotoSize.textContent = `${(file.size / 1024).toFixed(1)} KB`;
      bugPhotoWrap.classList.add('is-visible');

      if (typeof global.FileReader === 'function') {
        const reader = new global.FileReader();
        reader.onload = () => {
          selectedPhotoDataUrl = String(reader.result || '');
          bugPhotoPreview.src = selectedPhotoDataUrl;
        };
        reader.readAsDataURL(file);
      }
    });

    bugPhotoRemove.addEventListener('click', () => {
      clearPhoto();
      if (Audio) Audio.click();
    });

    bugMessage.addEventListener('input', () => {
      bugCharCount.textContent = `${bugMessage.value.length} / 1500`;
    });

    fbMessage.addEventListener('input', () => {
      fbCharCount.textContent = `${fbMessage.value.length} / 1200`;
    });

    function printSubmittedReceipt(summary) {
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

      if (summary.photoDataUrl) {
        receiptPhoto.src = summary.photoDataUrl;
        receiptPhoto.hidden = false;
      } else {
        receiptPhoto.removeAttribute('src');
        receiptPhoto.hidden = true;
      }

      receiptBox.classList.add('is-visible');
      if (receiptBox.scrollIntoView) {
        receiptBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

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
        subj.textContent = t.subject;
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = t.status;
        top.appendChild(subj);
        top.appendChild(badge);

        const meta = document.createElement('div');
        meta.className = 'ticket-item__meta';
        meta.textContent = `${t.type} • ${t.game}${t.photoName ? ' • 📷 ' + t.photoName : ''} • ${new Date(t.timestamp).toLocaleString()}`;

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

    function collectBugData() {
      return {
        type: bugType.value,
        game: bugGame.value,
        location: String(bugLocation.value || '').replace(/[<>]/g, '').trim(),
        priority: bugPriority.value,
        name: String(bugName.value || '').replace(/[<>]/g, '').trim(),
        email: String(bugEmail.value || '').trim(),
        subject: String(bugSubject.value || '').replace(/[<>]/g, '').trim(),
        message: String(bugMessage.value || '').trim(),
        diagnostics: bugIncludeDiag.checked ? buildDiagnostics() : '',
        photoFile: bugPhoto.files && bugPhoto.files[0] ? bugPhoto.files[0] : null,
        photoDataUrl: selectedPhotoDataUrl
      };
    }

    function collectFeedbackData() {
      return {
        rating: selectedRating,
        game: fbFavGame.value,
        name: String(fbName.value || '').replace(/[<>]/g, '').trim(),
        email: String(fbEmail.value || '').trim(),
        message: String(fbMessage.value || '').trim()
      };
    }

    async function sendViaFormDataOrNative(formEl, formData) {
      const protocol = global.location && global.location.protocol;
      // On file:// browsers block external fetch CORS; native form POST sends multipart + photo without CORS error
      if (protocol === 'file:' || typeof global.fetch !== 'function' || typeof global.FormData !== 'function') {
        if (typeof formEl.submit === 'function') {
          formEl.submit();
        }
        return { mode: 'native', activationNeeded: false };
      }

      const res = await global.fetch(FORMSUBMIT_AJAX, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: formData
      });
      const result = await res.json().catch(() => ({}));
      const msgLower = String(result.message || '').toLowerCase();
      if (msgLower.includes('activat')) {
        return { mode: 'activation', activationNeeded: true };
      }
      if (!res.ok || result.success === 'false' || result.success === false) {
        // Fallback to native multipart POST so photo attachments always go through
        if (typeof formEl.submit === 'function') {
          formEl.submit();
          return { mode: 'native', activationNeeded: false };
        }
        throw new Error(result.message || 'Relay unavailable');
      }
      return { mode: 'ajax', activationNeeded: false };
    }

    // Bug / Issue / Lag / Suggestion Submit
    bugForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert();

      const p = collectBugData();
      const err = validateBugPayload(p);
      if (err) {
        if (Audio) Audio.miss();
        showAlert(err, true);
        return;
      }

      bugHiddenSubject.value = `[GameZone ${p.type} - ${p.priority}] ${p.subject}`;
      bugHiddenDiag.value = p.diagnostics || 'Not attached';

      bugSubmitBtn.disabled = true;
      bugSubmitBtn.textContent = '⏳ Submitting...';

      try {
        let sendResult = { mode: 'saved', activationNeeded: false };
        if (typeof global.FormData === 'function') {
          const fd = new global.FormData(bugForm);
          fd.set('_replyto', p.email);
          sendResult = await sendViaFormDataOrNative(bugForm, fd);
        } else if (typeof bugForm.submit === 'function') {
          bugForm.submit();
          sendResult = { mode: 'native', activationNeeded: false };
        }

        if (Audio) Audio.win();
        const statusText = sendResult.activationNeeded
          ? 'Activation Sent'
          : sendResult.mode === 'ajax'
            ? 'Sent Live'
            : 'Submitted';

        recordTicket({
          type: p.type,
          game: p.game,
          subject: p.subject,
          photoName: p.photoFile ? p.photoFile.name : '',
          status: statusText
        });

        printSubmittedReceipt({
          kind: p.type,
          status: statusText,
          photoDataUrl: p.photoDataUrl,
          fields: [
            ['Submitted By', `${p.name} (${p.email})`],
            ['Game / Page', p.game],
            ['Exact Location', p.location],
            ['Priority', p.priority],
            ['Subject', p.subject],
            ['Description', p.message],
            ['Attachment', p.photoFile ? `${p.photoFile.name} (${(p.photoFile.size / 1024).toFixed(1)} KB)` : 'None']
          ]
        });

        if (sendResult.activationNeeded) {
          showAlert(
            `One-time FormSubmit activation link sent to ${DEV_EMAIL}. Click "Activate Form" in your Gmail once, then future reports deliver automatically!`,
            false
          );
        } else {
          showAlert(`Your ${p.type} has been submitted! Receipt printed below.`, false);
        }

        if (UI && UI.showToast) UI.showToast('Report Submitted!', 'Your report was recorded and printed on screen.', '✅');
        bugLocation.value = '';
        bugSubject.value = '';
        bugMessage.value = '';
        bugCharCount.textContent = '0 / 1500';
        clearPhoto();
      } catch (_err) {
        recordTicket({
          type: p.type,
          game: p.game,
          subject: p.subject,
          photoName: p.photoFile ? p.photoFile.name : '',
          status: 'Saved Locally'
        });
        printSubmittedReceipt({
          kind: p.type,
          status: 'Saved Locally (Offline)',
          photoDataUrl: p.photoDataUrl,
          fields: [
            ['Submitted By', `${p.name} (${p.email})`],
            ['Game / Page', p.game],
            ['Exact Location', p.location],
            ['Subject', p.subject],
            ['Description', p.message]
          ]
        });
        showAlert(`Saved locally! You appear offline — click "Open Email App" to send manually to ${DEV_EMAIL}.`, false);
      } finally {
        bugSubmitBtn.disabled = false;
        bugSubmitBtn.textContent = '🚀 Submit Bug / Issue';
      }
    });

    // Dedicated Feedback Submit
    feedbackForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert();

      const p = collectFeedbackData();
      const err = validateFeedbackPayload(p);
      if (err) {
        if (Audio) Audio.miss();
        showAlert(err, true);
        return;
      }

      fbHiddenSubject.value = `[GameZone Feedback - ${p.rating}/5 Stars] ${p.game}`;
      fbSubmitBtn.disabled = true;
      fbSubmitBtn.textContent = '⏳ Submitting...';

      try {
        let sendResult = { mode: 'saved', activationNeeded: false };
        if (typeof global.FormData === 'function') {
          const fd = new global.FormData(feedbackForm);
          fd.set('_replyto', p.email);
          sendResult = await sendViaFormDataOrNative(feedbackForm, fd);
        } else if (typeof feedbackForm.submit === 'function') {
          feedbackForm.submit();
          sendResult = { mode: 'native', activationNeeded: false };
        }

        if (Audio) Audio.win();
        const statusText = sendResult.activationNeeded
          ? 'Activation Sent'
          : sendResult.mode === 'ajax'
            ? 'Sent Live'
            : 'Submitted';

        recordTicket({
          type: `Feedback (${p.rating}⭐)`,
          game: p.game,
          subject: `${p.rating}/5 Stars — ${p.game}`,
          status: statusText
        });

        printSubmittedReceipt({
          kind: 'User Feedback',
          status: statusText,
          fields: [
            ['Submitted By', `${p.name} (${p.email})`],
            ['Rating', `${'⭐'.repeat(p.rating)} (${p.rating}/5)`],
            ['Game Reviewed', p.game],
            ['Feedback Message', p.message]
          ]
        });

        showAlert('Thank you! Your feedback has been submitted and printed below.', false);
        if (UI && UI.showToast) UI.showToast('Feedback Submitted!', 'Thank you for rating GameZone!', '💬');
        fbMessage.value = '';
        fbCharCount.textContent = '0 / 1200';
      } catch (_err) {
        recordTicket({
          type: `Feedback (${p.rating}⭐)`,
          game: p.game,
          subject: `${p.rating}/5 Stars — ${p.game}`,
          status: 'Saved Locally'
        });
        printSubmittedReceipt({
          kind: 'User Feedback',
          status: 'Saved Locally (Offline)',
          fields: [
            ['Submitted By', `${p.name} (${p.email})`],
            ['Rating', `${p.rating}/5`],
            ['Game Reviewed', p.game],
            ['Feedback Message', p.message]
          ]
        });
        showAlert('Feedback saved locally! Click "Open Email App" if offline.', false);
      } finally {
        fbSubmitBtn.disabled = false;
        fbSubmitBtn.textContent = '💬 Submit Feedback';
      }
    });

    bugMailtoBtn.addEventListener('click', () => {
      const p = collectBugData();
      if (Audio) Audio.click();
      global.location.href = buildMailtoHref(p);
    });

    fbMailtoBtn.addEventListener('click', () => {
      const p = collectFeedbackData();
      if (Audio) Audio.click();
      global.location.href = buildMailtoHref({
        type: `Feedback (${p.rating}/5 Stars)`,
        game: p.game,
        name: p.name,
        email: p.email,
        subject: `${p.rating}/5 Stars Review`,
        message: p.message
      });
    });

    bugCopyBtn.addEventListener('click', async () => {
      const p = collectBugData();
      const text = [
        `To: ${DEV_EMAIL}`,
        `Type: ${p.type} | Game: ${p.game} | Priority: ${p.priority}`,
        `Bug Location: ${p.location}`,
        `From: ${p.name} <${p.email}>`,
        `Subject: ${p.subject}`,
        '',
        p.message,
        p.diagnostics ? `\n${p.diagnostics}` : ''
      ].join('\n');

      try {
        if (global.navigator && global.navigator.clipboard) {
          await global.navigator.clipboard.writeText(text);
          if (Audio) Audio.click();
          showAlert('Bug report copied to clipboard!', false);
          return;
        }
      } catch (_err) {
        // Fallback below
      }
      showAlert('Clipboard access unavailable — use "Open Email App" instead.', true);
    });

    clearBtn.addEventListener('click', () => {
      if (Audio) Audio.click();
      saveTickets([]);
      renderTickets();
    });

    renderTickets();
  });

  global.GameZone = global.GameZone || {};
  global.GameZone.ContactLogic = {
    isValidEmail,
    validateBugPayload,
    validateFeedbackPayload,
    buildMailtoHref
  };
})(window);
