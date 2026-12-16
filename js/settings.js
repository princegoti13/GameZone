/**
 * GameZone — Settings Page Controller
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('settings-panel');
    if (!form) return;

    const Storage = global.GameZone.Storage;
    const UI = global.GameZone.UI;
    const Audio = global.GameZone.Audio;

    const nameInput = document.getElementById('setting-player-name');
    const themeToggle = document.getElementById('setting-theme-toggle');
    const soundToggle = document.getElementById('setting-sound-toggle');
    const volumeRange = document.getElementById('setting-volume-range');
    const volumeValue = document.getElementById('setting-volume-value');
    const diffSelect = document.getElementById('setting-default-difficulty');
    const motionToggle = document.getElementById('setting-reduced-motion');
    const testSoundBtn = document.getElementById('setting-test-sound');
    const switchPlayerBtn = document.getElementById('setting-switch-player');
    const resetStatsBtn = document.getElementById('setting-reset-stats');
    const restoreDefaultsBtn = document.getElementById('setting-restore-defaults');

    function syncInputs() {
      const s = Storage.getSettings();
      nameInput.value = s.playerName;
      themeToggle.checked = s.theme === 'light';
      soundToggle.checked = s.soundEnabled;
      const pct = Math.round(s.volume * 100);
      volumeRange.value = String(pct);
      volumeValue.textContent = `${pct}%`;
      diffSelect.value = s.defaultDifficulty;
      motionToggle.checked = s.reducedMotion;
      if (UI && typeof UI.syncSelects === 'function') UI.syncSelects();
    }

    syncInputs();

    nameInput.addEventListener('change', () => {
      const updated = Storage.updateSettings({ playerName: nameInput.value });
      nameInput.value = updated.playerName;
      UI.showToast('Profile Saved', `Player name set to ${updated.playerName}`, '👤');
    });

    themeToggle.addEventListener('change', () => {
      Storage.updateSettings({ theme: themeToggle.checked ? 'light' : 'dark' });
      UI.applyPreferences();
      Audio.click();
    });

    soundToggle.addEventListener('change', () => {
      Storage.updateSettings({ soundEnabled: soundToggle.checked });
      UI.applyPreferences();
      if (soundToggle.checked) Audio.click();
    });

    volumeRange.addEventListener('input', () => {
      const pct = Number(volumeRange.value);
      volumeValue.textContent = `${pct}%`;
      Storage.updateSettings({ volume: pct / 100 });
    });

    testSoundBtn.addEventListener('click', () => {
      Audio.win();
    });

    diffSelect.addEventListener('change', () => {
      Storage.updateSettings({ defaultDifficulty: diffSelect.value });
      Audio.click();
      UI.showToast('Difficulty Updated', `Default difficulty set to ${diffSelect.value}`, '🎯');
    });

    motionToggle.addEventListener('change', () => {
      Storage.updateSettings({ reducedMotion: motionToggle.checked });
      UI.applyPreferences();
      Audio.click();
    });

    if (switchPlayerBtn) {
      switchPlayerBtn.addEventListener('click', async () => {
        Audio.click();
        switchPlayerBtn.disabled = true;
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
        global.location.href = 'index.html';
      });
    }

    resetStatsBtn.addEventListener('click', () => {
      Audio.click();
      UI.showConfirmModal({
        title: 'Reset All Game Statistics?',
        message: 'This will permanently erase high scores, match history, and unlocked achievements.',
        confirmLabel: 'Reset Statistics',
        onConfirm: () => {
          Storage.resetStatistics();
          UI.showToast('Statistics Reset', 'All scores, history, and badges have been cleared.', '🗑️');
        }
      });
    });

    restoreDefaultsBtn.addEventListener('click', () => {
      Audio.click();
      UI.showConfirmModal({
        title: 'Restore Default Settings?',
        message: 'Theme, volume, default difficulty, and player name will revert to defaults.',
        confirmLabel: 'Restore Defaults',
        onConfirm: () => {
          Storage.restoreDefaultSettings();
          syncInputs();
          UI.applyPreferences();
          UI.showToast('Defaults Restored', 'All preferences restored to default values.', '⚙️');
        }
      });
    });
  });
})(window);
