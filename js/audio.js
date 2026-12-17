/**
 * GameZone — Global Web Audio API Sound Synthesizer
 * Generates clean arcade sound effects offline with zero external audio dependencies.
 */
(function (global) {
  'use strict';

  let audioCtx = null;

  function getContext() {
    const AudioContextClass = global.AudioContext || global.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) {
      try {
        audioCtx = new AudioContextClass();
      } catch (_err) {
        return null;
      }
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function getAudioConfig() {
    const Storage = global.GameZone && global.GameZone.Storage;
    if (!Storage) return { enabled: true, volume: 0.7 };
    const s = Storage.getSettings();
    return {
      enabled: Boolean(s.soundEnabled),
      volume: Math.min(1, Math.max(0, Number(s.volume) ?? 0.7))
    };
  }

  function playTone(freq, duration, type = 'sine', delay = 0, gainScale = 1) {
    const cfg = getAudioConfig();
    if (!cfg.enabled || cfg.volume <= 0) return;
    const ctx = getContext();
    if (!ctx) return;

    try {
      const startTime = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);

      const peak = Math.max(0.001, 0.22 * cfg.volume * gainScale);
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(peak, startTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    } catch (_err) {
      // Ignore browser audio errors gracefully
    }
  }

  const AudioManager = {
    click() {
      playTone(620, 0.055, 'triangle', 0, 0.55);
    },
    move() {
      playTone(460, 0.07, 'sine', 0, 0.65);
    },
    eat() {
      playTone(523.25, 0.07, 'triangle', 0, 0.8);
      playTone(783.99, 0.09, 'triangle', 0.055, 0.85);
    },
    match() {
      playTone(587.33, 0.09, 'sine', 0, 0.75);
      playTone(880, 0.14, 'sine', 0.08, 0.85);
    },
    mismatch() {
      playTone(250, 0.1, 'sawtooth', 0, 0.45);
      playTone(195, 0.14, 'sawtooth', 0.08, 0.45);
    },
    whack() {
      playTone(320, 0.05, 'square', 0, 0.65);
      playTone(640, 0.08, 'triangle', 0.03, 0.75);
    },
    miss() {
      playTone(170, 0.12, 'sawtooth', 0, 0.45);
    },
    countdown(isFinal = false) {
      playTone(isFinal ? 880 : 440, isFinal ? 0.18 : 0.09, 'triangle', 0, 0.75);
    },
    bounce() {
      playTone(500, 0.045, 'triangle', 0, 0.55);
    },
    brickBreak() {
      playTone(680, 0.055, 'square', 0, 0.5);
      playTone(920, 0.06, 'triangle', 0.03, 0.55);
    },
    powerup() {
      playTone(587.33, 0.07, 'sine', 0, 0.75);
      playTone(783.99, 0.07, 'sine', 0.06, 0.75);
      playTone(1046.5, 0.12, 'triangle', 0.12, 0.85);
    },
    flap() {
      playTone(360, 0.06, 'sine', 0, 0.6);
      playTone(520, 0.06, 'sine', 0.03, 0.55);
    },
    merge() {
      playTone(440, 0.06, 'triangle', 0, 0.6);
      playTone(660, 0.08, 'triangle', 0.04, 0.7);
    },
    shoot() {
      playTone(480, 0.06, 'triangle', 0, 0.6);
    },
    pop() {
      playTone(740, 0.05, 'sine', 0, 0.7);
      playTone(980, 0.06, 'sine', 0.03, 0.65);
    },
    crash() {
      playTone(160, 0.14, 'sawtooth', 0, 0.7);
      playTone(110, 0.22, 'sawtooth', 0.08, 0.65);
    },
    engine() {
      playTone(140, 0.11, 'sawtooth', 0, 0.35);
      playTone(210, 0.14, 'triangle', 0.08, 0.4);
    },
    slice() {
      playTone(880, 0.04, 'sine', 0, 0.65);
      playTone(1240, 0.06, 'triangle', 0.025, 0.65);
    },
    swish() {
      playTone(540, 0.07, 'sine', 0, 0.7);
      playTone(810, 0.11, 'triangle', 0.05, 0.8);
    },
    lineClear(count = 1) {
      const base = 440 + count * 80;
      playTone(base, 0.08, 'triangle', 0, 0.75);
      playTone(base * 1.25, 0.12, 'triangle', 0.07, 0.85);
    },
    win() {
      playTone(523.25, 0.1, 'triangle', 0, 0.85);
      playTone(659.25, 0.1, 'triangle', 0.09, 0.85);
      playTone(783.99, 0.12, 'triangle', 0.18, 0.9);
      playTone(1046.5, 0.24, 'triangle', 0.28, 0.95);
    },
    lose() {
      playTone(392, 0.14, 'sawtooth', 0, 0.55);
      playTone(311.13, 0.16, 'sawtooth', 0.13, 0.55);
      playTone(261.63, 0.25, 'sawtooth', 0.28, 0.55);
    },
    draw() {
      playTone(440, 0.1, 'sine', 0, 0.65);
      playTone(440, 0.14, 'sine', 0.12, 0.65);
    },
    achievement() {
      playTone(659.25, 0.09, 'sine', 0, 0.8);
      playTone(880, 0.09, 'sine', 0.08, 0.85);
      playTone(1174.66, 0.22, 'triangle', 0.16, 0.9);
    },
    hockeyHit() {
      playTone(520, 0.045, 'triangle', 0, 0.7);
    },
    goal() {
      playTone(440, 0.09, 'triangle', 0, 0.8);
      playTone(659.25, 0.11, 'triangle', 0.08, 0.85);
      playTone(880, 0.2, 'triangle', 0.17, 0.9);
    },
    mineFlag() {
      playTone(720, 0.05, 'sine', 0, 0.55);
    },
    mineReveal() {
      playTone(420, 0.04, 'triangle', 0, 0.45);
    },
    mineBoom() {
      playTone(140, 0.18, 'sawtooth', 0, 0.8);
      playTone(88, 0.28, 'sawtooth', 0.08, 0.75);
    },
    bowDraw() {
      playTone(300, 0.05, 'sine', 0, 0.45);
    },
    arrowHit(points = 5) {
      const freq = 420 + Math.max(0, Number(points) || 0) * 55;
      playTone(freq, 0.09, 'triangle', 0, 0.75);
      if (points >= 10) playTone(1046.5, 0.14, 'sine', 0.06, 0.85);
    },
    stackPlace(combo = 0) {
      const base = Math.min(1100, 380 + Math.max(0, combo) * 45);
      playTone(base, 0.07, combo > 0 ? 'sine' : 'triangle', 0, 0.75);
    },
    diceRoll() {
      playTone(480, 0.04, 'square', 0, 0.4);
      playTone(620, 0.04, 'triangle', 0.05, 0.45);
    },
    tokenStep() {
      playTone(580, 0.035, 'sine', 0, 0.5);
    },
    tokenCapture() {
      playTone(330, 0.07, 'triangle', 0, 0.7);
      playTone(740, 0.12, 'triangle', 0.06, 0.8);
    }
  };

  global.GameZone = global.GameZone || {};
  global.GameZone.Audio = AudioManager;
})(window);
