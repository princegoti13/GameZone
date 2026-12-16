/**
 * GameZone — Centralized LocalStorage Manager & 15-Game Catalog
 * Safely manages persistence with validation, migration, and in-memory fallback.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'gamezone_platform_data_v1';

  const GAMES_CATALOG = [
    {
      id: 'tic-tac-toe',
      title: 'Tic Tac Toe',
      category: 'Puzzle',
      difficultyTier: 'easy',
      difficultyBadge: 'Easy - Hard',
      description: 'Classic 3x3 strategy battle against a smart Minimax AI or a friend on the same device.',
      instructions: [
        'Choose Player vs Computer or Player vs Player mode.',
        'Select Easy, Medium, or Hard AI difficulty.',
        'Take turns placing X and O on empty cells.',
        'Align 3 matching symbols horizontally, vertically, or diagonally to win.'
      ],
      thumb: 'assets/images/thumb-tic-tac-toe.svg',
      icon: 'assets/icons/tic-tac-toe.svg',
      url: 'games/tic-tac-toe.html'
    },
    {
      id: 'snake',
      title: 'Snake Game',
      category: 'Arcade',
      difficultyTier: 'medium',
      difficultyBadge: 'Easy - Hard',
      description: 'Guide the glowing neon snake to collect energy orbs while dodging walls and your own tail.',
      instructions: [
        'Use Arrow keys, W/A/S/D, swipe gestures, or on-screen D-pad to steer.',
        'Collect glowing orbs (+10 points each) to grow longer and faster.',
        'Avoid crashing into walls or your own body.',
        'Press Space or P anytime to pause or resume.'
      ],
      thumb: 'assets/images/thumb-snake.svg',
      icon: 'assets/icons/snake.svg',
      url: 'games/snake.html'
    },
    {
      id: 'memory',
      title: 'Memory Card Matching',
      category: 'Puzzle',
      difficultyTier: 'medium',
      difficultyBadge: 'Easy - Hard',
      description: 'Flip colorful 3D emoji cards, train your memory, and beat your fastest completion time.',
      instructions: [
        'Pick grid size: Easy (4x3), Medium (4x4), or Hard (6x6).',
        'Click or tap two cards to reveal their emojis.',
        'Matching pairs stay face up; unmatched cards flip back.',
        'Match all pairs in the fewest moves and shortest time.'
      ],
      thumb: 'assets/images/thumb-memory.svg',
      icon: 'assets/icons/memory.svg',
      url: 'games/memory.html'
    },
    {
      id: 'rock-paper-scissors',
      title: 'Rock Paper Scissors',
      category: 'Casual',
      difficultyTier: 'easy',
      difficultyBadge: 'All Ages',
      description: 'Fast-paced animated hand duels against the computer with Single, Best of 3, 5, or Unlimited modes.',
      instructions: [
        'Select a match mode: Single Round, Best of 3, Best of 5, or Unlimited.',
        'Pick Rock, Paper, or Scissors (or press R, P, or S).',
        'Rock beats Scissors, Scissors beats Paper, Paper beats Rock.',
        'Draws do not count toward match win targets.'
      ],
      thumb: 'assets/images/thumb-rps.svg',
      icon: 'assets/icons/rock-paper-scissors.svg',
      url: 'games/rock-paper-scissors.html'
    },
    {
      id: 'whack-a-mole',
      title: 'Whack-a-Mole',
      category: 'Reaction',
      difficultyTier: 'easy',
      difficultyBadge: 'Easy - Hard',
      description: 'Test your reflexes in a 30-second arcade frenzy! Whack popping moles while keeping accuracy high.',
      instructions: [
        'Choose Easy, Medium, or Hard speed before starting.',
        'Click or tap moles as soon as they pop out (+10 points per hit).',
        'Clicking empty holes lowers your accuracy percentage.',
        'Score as high as possible before the 30-second timer runs out.'
      ],
      thumb: 'assets/images/thumb-whack-a-mole.svg',
      icon: 'assets/icons/whack-a-mole.svg',
      url: 'games/whack-a-mole.html'
    },
    {
      id: 'brick-breaker',
      title: 'Brick Breaker',
      category: 'Arcade',
      difficultyTier: 'medium',
      difficultyBadge: 'Easy - Hard',
      description: 'Smash colorful neon brick formations with paddle bounces, multi-ball, and fireball power-ups.',
      instructions: [
        'Move the paddle with Left/Right arrows, A/D, mouse, or touch drag.',
        'Bounce the ball to smash all breakable bricks across multiple levels.',
        'Catch falling power-ups: Extra Life, Wide Paddle, Slow Ball, Multi-Ball, and Power Ball.',
        'Keep at least one ball in play — losing all 3 lives ends the run.'
      ],
      thumb: 'assets/images/thumb-brick-breaker.svg',
      icon: 'assets/icons/brick-breaker.svg',
      url: 'games/brick-breaker.html'
    },
    {
      id: 'flappy-bird',
      title: 'Flappy Bird',
      category: 'Reaction',
      difficultyTier: 'hard',
      difficultyBadge: 'Easy - Hard',
      description: 'Tap to soar through glowing pipes in Day or Night skies with custom bird skins and medals.',
      instructions: [
        'Press Space, click, or tap the screen to flap upward.',
        'Fly cleanly through gaps between moving pipes (+1 point per pipe).',
        'Avoid hitting pipes, the ground, or the upper boundary.',
        'Earn Bronze, Silver, Gold, and Platinum medals based on your score.'
      ],
      thumb: 'assets/images/thumb-flappy-bird.svg',
      icon: 'assets/icons/flappy-bird.svg',
      url: 'games/flappy-bird.html'
    },
    {
      id: '2048',
      title: '2048 Puzzle',
      category: 'Puzzle',
      difficultyTier: 'medium',
      difficultyBadge: '3x3 - 5x5',
      description: 'Slide and merge matching numbered tiles to reach 2048 with Undo support and auto-save.',
      instructions: [
        'Use Arrow keys, W/A/S/D, swipe gestures, or directional buttons to slide all tiles.',
        'Identical adjacent tiles merge into their sum (+value to score).',
        'Use Undo to revert your previous move or resume saved progress automatically.',
        'Reach the 2048 tile to win, then keep playing for higher scores!'
      ],
      thumb: 'assets/images/thumb-2048.svg',
      icon: 'assets/icons/2048.svg',
      url: 'games/2048.html'
    },
    {
      id: 'car-racing',
      title: 'Car Racing',
      category: 'Racing',
      difficultyTier: 'hard',
      difficultyBadge: 'Easy - Hard',
      description: 'Dodge high-speed 3-lane traffic, collect virtual coins, and unlock custom rides in the Garage.',
      instructions: [
        'Steer across 3 lanes using Left/Right arrows, A/D, swipe, or mobile buttons.',
        'Avoid oncoming traffic cars and road barriers.',
        'Collect gold coins to unlock custom cars in the Garage.',
        'Travel farther to rack up distance meters and beat your high score.'
      ],
      thumb: 'assets/images/thumb-car-racing.svg',
      icon: 'assets/icons/car-racing.svg',
      url: 'games/car-racing.html'
    },
    {
      id: 'bubble-shooter',
      title: 'Bubble Shooter',
      category: 'Arcade',
      difficultyTier: 'hard',
      difficultyBadge: 'Easy - Hard',
      description: 'Aim bank shots on a hexagonal grid, trigger chain-reaction drops, and fire Rainbow & Bomb bubbles.',
      instructions: [
        'Aim with mouse, touch drag, or Left/Right keys and shoot with click, release, or Space.',
        'Click/tap the Next bubble (or press S) to swap bubbles.',
        'Connect 3 or more bubbles of the same color to pop them.',
        'Clear the grid before bubbles reach the bottom danger line.'
      ],
      thumb: 'assets/images/thumb-bubble-shooter.svg',
      icon: 'assets/icons/bubble-shooter.svg',
      url: 'games/bubble-shooter.html'
    },
    {
      id: 'tetris',
      title: 'Tetris',
      category: 'Puzzle',
      difficultyTier: 'medium',
      difficultyBadge: 'Easy - Hard',
      description: 'Classic 10x20 falling-block puzzle with 7-bag pieces, ghost preview, Hold slot, and wall-kick rotation.',
      instructions: [
        'Move with Left/Right arrows, Soft Drop with Down, Rotate with Up, Hard Drop with Space.',
        'Press C to Hold a piece once per drop.',
        'Clear horizontal lines to score points and level up every 10 lines.',
        'Keep the stack below the top spawn line!'
      ],
      thumb: 'assets/images/thumb-tetris.svg',
      icon: 'assets/icons/tetris.svg',
      url: 'games/tetris.html'
    },
    {
      id: 'dinosaur-run',
      title: 'Dinosaur Run',
      category: 'Arcade',
      difficultyTier: 'easy',
      difficultyBadge: 'Easy - Hard',
      description: 'Dash across an endless day/night desert, jump cactuses, duck flying obstacles, and unlock Dino skins.',
      instructions: [
        'Press Space, Up Arrow, or tap the screen to jump over cactuses.',
        'Hold Down Arrow or Duck button to crouch under flying obstacles.',
        'Collect virtual coins to unlock new Dinosaur skins.',
        'Survive as speed increases across Day & Night cycles.'
      ],
      thumb: 'assets/images/thumb-dinosaur-run.svg',
      icon: 'assets/icons/dinosaur-run.svg',
      url: 'games/dinosaur-run.html'
    },
    {
      id: 'fruit-slice',
      title: 'Fruit Slice',
      category: 'Reaction',
      difficultyTier: 'easy',
      difficultyBadge: '3 Modes',
      description: 'Swipe across 10 juicy flying fruits for combo bonuses in Classic, Zen, and Arcade modes.',
      instructions: [
        'Click-and-drag with your mouse or swipe with your finger to slice flying fruits.',
        'Slice 3+ fruits in a single swipe for combo bonus points.',
        'Avoid Bombs in Classic (instant game over) and Arcade (score penalty); Zen has no bombs.',
        'In Classic mode, missing unsliced fruits costs lives.'
      ],
      thumb: 'assets/images/thumb-fruit-slice.svg',
      icon: 'assets/icons/fruit-slice.svg',
      url: 'games/fruit-slice.html'
    },
    {
      id: 'basketball-shoot',
      title: 'Basketball Shoot',
      category: 'Sports',
      difficultyTier: 'medium',
      difficultyBadge: '3 Modes',
      description: 'Dial in shooting angle and power to sink swishes off the backboard and moving hoops.',
      instructions: [
        'Drag-and-release from the court or use Arrow/WASD keys + Space to aim and shoot.',
        'Adjust angle and power to pass the ball downward through the hoop.',
        'Score +2 points per basket plus consecutive streak bonuses.',
        'Compete in Practice, 60s Time Attack, or 10-Ball Challenge modes.'
      ],
      thumb: 'assets/images/thumb-basketball-shoot.svg',
      icon: 'assets/icons/basketball-shoot.svg',
      url: 'games/basketball-shoot.html'
    },
    {
      id: 'candy-match',
      title: 'Candy Match',
      category: 'Puzzle',
      difficultyTier: 'hard',
      difficultyBadge: '4 Modes',
      description: 'Swap glossy candies on an 8x8 board, trigger cascading combos, and forge Striped, Wrapped & Color Bomb candies.',
      instructions: [
        'Swap two adjacent candies by clicking, dragging, swiping, or using Arrow keys + Enter.',
        'Match 3+ identical candies to crush them and trigger gravity cascades.',
        'Match 4 for Striped, L/T for Wrapped, or 5 in a line for a Color Bomb!',
        'Use Hint or Shuffle anytime; play Relax, Challenge, Time Attack, or Level mode.'
      ],
      thumb: 'assets/images/thumb-candy-match.svg',
      icon: 'assets/icons/candy-match.svg',
      url: 'games/candy-match.html'
    }
  ];

  function createDefaultData() {
    return {
      settings: {
        playerName: 'Player 1',
        theme: 'dark',
        soundEnabled: true,
        volume: 0.7,
        defaultDifficulty: 'medium',
        reducedMotion: false
      },
      highScores: {
        'tic-tac-toe': { wins: 0 },
        snake: { easy: 0, medium: 0, hard: 0 },
        memory: {
          easy: { bestTime: null, minMoves: null },
          medium: { bestTime: null, minMoves: null },
          hard: { bestTime: null, minMoves: null }
        },
        'rock-paper-scissors': { wins: 0, bestStreak: 0 },
        'whack-a-mole': { easy: 0, medium: 0, hard: 0 },
        'brick-breaker': { easy: 0, medium: 0, hard: 0, maxLevel: 0 },
        'flappy-bird': { easy: 0, medium: 0, hard: 0 },
        '2048': { easy: 0, classic: 0, hard: 0 },
        'car-racing': { easy: 0, medium: 0, hard: 0, bestDistance: 0 },
        'bubble-shooter': { easy: 0, medium: 0, hard: 0, maxLevel: 0 },
        tetris: { easy: 0, medium: 0, hard: 0, bestLines: 0 },
        'dinosaur-run': { easy: 0, medium: 0, hard: 0, bestDistance: 0 },
        'fruit-slice': { classic: 0, zen: 0, arcade: 0 },
        'basketball-shoot': { practice: 0, time: 0, challenge: 0 },
        'candy-match': { relax: 0, challenge: 0, time: 0, level: 0, maxLevel: 0 }
      },
      stats: {
        totalPlayed: 0,
        totalWins: 0,
        totalLosses: 0,
        totalDraws: 0,
        bestMemoryTime: null,
        gamesPlayedByGame: {
          'tic-tac-toe': 0,
          snake: 0,
          memory: 0,
          'rock-paper-scissors': 0,
          'whack-a-mole': 0,
          'brick-breaker': 0,
          'flappy-bird': 0,
          '2048': 0,
          'car-racing': 0,
          'bubble-shooter': 0,
          tetris: 0,
          'dinosaur-run': 0,
          'fruit-slice': 0,
          'basketball-shoot': 0,
          'candy-match': 0
        },
        cumulative: {
          brickLevelsCleared: 0,
          flappyPipesPassed: 0,
          carTotalDistance: 0,
          bubblesPopped: 0,
          virtualCoins: 0,
          totalCoinsEarned: 0,
          tetrisLinesCleared: 0,
          dinoTotalDistance: 0,
          fruitsSliced: 0,
          basketsScored: 0,
          candyLevelsCleared: 0
        }
      },
      garage: {
        unlockedCars: ['neon-gt'],
        selectedCar: 'neon-gt'
      },
      dinoGarage: {
        unlockedSkins: ['cyber-rex'],
        selectedSkin: 'cyber-rex'
      },
      saved2048: {
        easy: null,
        classic: null,
        hard: null
      },
      history: [],
      favorites: [],
      recentlyPlayed: [],
      achievements: [],
      difficultyPrefs: {
        'tic-tac-toe': 'medium',
        snake: 'medium',
        memory: 'medium',
        'rock-paper-scissors': 'bo3',
        'whack-a-mole': 'medium',
        'brick-breaker': 'medium',
        'flappy-bird': 'medium',
        '2048': 'classic',
        'car-racing': 'medium',
        'bubble-shooter': 'medium',
        tetris: 'medium',
        'dinosaur-run': 'medium',
        'fruit-slice': 'classic',
        'basketball-shoot': 'practice',
        'candy-match': 'level'
      }
    };
  }

  let memoryFallback = null;
  let lastHistorySignature = '';
  let lastHistoryTimestamp = 0;

  function isStorageAvailable() {
    try {
      const testKey = '__gz_test__';
      global.localStorage.setItem(testKey, '1');
      global.localStorage.removeItem(testKey);
      return true;
    } catch (_err) {
      return false;
    }
  }

  function sanitizeName(name) {
    if (typeof name !== 'string') return 'Player 1';
    const cleaned = name.replace(/[<>]/g, '').trim().slice(0, 24);
    return cleaned || 'Player 1';
  }

  function mergeDiffScores(target, src, keys) {
    if (!src || typeof src !== 'object') return;
    keys.forEach((k) => {
      target[k] = Math.max(0, Number(src[k]) || 0);
    });
  }

  function deepMergeDefaults(parsed) {
    const def = createDefaultData();
    if (!parsed || typeof parsed !== 'object') return def;

    if (parsed.settings && typeof parsed.settings === 'object') {
      def.settings.playerName = sanitizeName(parsed.settings.playerName);
      def.settings.theme = parsed.settings.theme === 'light' ? 'light' : 'dark';
      def.settings.soundEnabled = typeof parsed.settings.soundEnabled === 'boolean' ? parsed.settings.soundEnabled : true;
      const vol = Number(parsed.settings.volume);
      def.settings.volume = Number.isFinite(vol) ? Math.min(1, Math.max(0, vol)) : 0.7;
      def.settings.defaultDifficulty = ['easy', 'medium', 'hard'].includes(parsed.settings.defaultDifficulty)
        ? parsed.settings.defaultDifficulty
        : 'medium';
      def.settings.reducedMotion = Boolean(parsed.settings.reducedMotion);
    }

    if (parsed.highScores && typeof parsed.highScores === 'object') {
      const hs = parsed.highScores;
      if (hs['tic-tac-toe']) {
        def.highScores['tic-tac-toe'].wins = Math.max(0, Number(hs['tic-tac-toe'].wins) || 0);
      }
      mergeDiffScores(def.highScores.snake, hs.snake, ['easy', 'medium', 'hard']);
      if (hs.memory) {
        ['easy', 'medium', 'hard'].forEach((d) => {
          const src = hs.memory[d];
          if (src && typeof src === 'object') {
            def.highScores.memory[d].bestTime =
              typeof src.bestTime === 'number' && src.bestTime > 0 ? src.bestTime : null;
            def.highScores.memory[d].minMoves =
              typeof src.minMoves === 'number' && src.minMoves > 0 ? src.minMoves : null;
          }
        });
      }
      if (hs['rock-paper-scissors']) {
        def.highScores['rock-paper-scissors'].wins = Math.max(0, Number(hs['rock-paper-scissors'].wins) || 0);
        def.highScores['rock-paper-scissors'].bestStreak = Math.max(0, Number(hs['rock-paper-scissors'].bestStreak) || 0);
      }
      mergeDiffScores(def.highScores['whack-a-mole'], hs['whack-a-mole'], ['easy', 'medium', 'hard']);
      mergeDiffScores(def.highScores['brick-breaker'], hs['brick-breaker'], ['easy', 'medium', 'hard', 'maxLevel']);
      mergeDiffScores(def.highScores['flappy-bird'], hs['flappy-bird'], ['easy', 'medium', 'hard']);
      mergeDiffScores(def.highScores['2048'], hs['2048'], ['easy', 'classic', 'hard']);
      mergeDiffScores(def.highScores['car-racing'], hs['car-racing'], ['easy', 'medium', 'hard', 'bestDistance']);
      mergeDiffScores(def.highScores['bubble-shooter'], hs['bubble-shooter'], ['easy', 'medium', 'hard', 'maxLevel']);
      mergeDiffScores(def.highScores.tetris, hs.tetris, ['easy', 'medium', 'hard', 'bestLines']);
      mergeDiffScores(def.highScores['dinosaur-run'], hs['dinosaur-run'], ['easy', 'medium', 'hard', 'bestDistance']);
      mergeDiffScores(def.highScores['fruit-slice'], hs['fruit-slice'], ['classic', 'zen', 'arcade']);
      mergeDiffScores(def.highScores['basketball-shoot'], hs['basketball-shoot'], ['practice', 'time', 'challenge']);
      mergeDiffScores(def.highScores['candy-match'], hs['candy-match'], ['relax', 'challenge', 'time', 'level', 'maxLevel']);
    }

    if (parsed.stats && typeof parsed.stats === 'object') {
      def.stats.totalPlayed = Math.max(0, Number(parsed.stats.totalPlayed) || 0);
      def.stats.totalWins = Math.max(0, Number(parsed.stats.totalWins) || 0);
      def.stats.totalLosses = Math.max(0, Number(parsed.stats.totalLosses) || 0);
      def.stats.totalDraws = Math.max(0, Number(parsed.stats.totalDraws) || 0);
      def.stats.bestMemoryTime =
        typeof parsed.stats.bestMemoryTime === 'number' && parsed.stats.bestMemoryTime > 0
          ? parsed.stats.bestMemoryTime
          : null;
      if (parsed.stats.gamesPlayedByGame && typeof parsed.stats.gamesPlayedByGame === 'object') {
        Object.keys(def.stats.gamesPlayedByGame).forEach((g) => {
          def.stats.gamesPlayedByGame[g] = Math.max(0, Number(parsed.stats.gamesPlayedByGame[g]) || 0);
        });
      }
      if (parsed.stats.cumulative && typeof parsed.stats.cumulative === 'object') {
        Object.keys(def.stats.cumulative).forEach((k) => {
          def.stats.cumulative[k] = Math.max(0, Number(parsed.stats.cumulative[k]) || 0);
        });
      }
    }

    if (parsed.garage && typeof parsed.garage === 'object') {
      if (Array.isArray(parsed.garage.unlockedCars)) {
        def.garage.unlockedCars = [...new Set(['neon-gt', ...parsed.garage.unlockedCars.filter((c) => typeof c === 'string')])];
      }
      if (typeof parsed.garage.selectedCar === 'string' && def.garage.unlockedCars.includes(parsed.garage.selectedCar)) {
        def.garage.selectedCar = parsed.garage.selectedCar;
      }
    }

    if (parsed.dinoGarage && typeof parsed.dinoGarage === 'object') {
      if (Array.isArray(parsed.dinoGarage.unlockedSkins)) {
        def.dinoGarage.unlockedSkins = [...new Set(['cyber-rex', ...parsed.dinoGarage.unlockedSkins.filter((c) => typeof c === 'string')])];
      }
      if (typeof parsed.dinoGarage.selectedSkin === 'string' && def.dinoGarage.unlockedSkins.includes(parsed.dinoGarage.selectedSkin)) {
        def.dinoGarage.selectedSkin = parsed.dinoGarage.selectedSkin;
      }
    }

    if (parsed.saved2048 && typeof parsed.saved2048 === 'object') {
      ['easy', 'classic', 'hard'].forEach((m) => {
        if (parsed.saved2048[m] && Array.isArray(parsed.saved2048[m].grid)) {
          def.saved2048[m] = parsed.saved2048[m];
        }
      });
    }

    if (Array.isArray(parsed.history)) {
      def.history = parsed.history.filter((item) => item && typeof item.gameId === 'string').slice(0, 100);
    }

    const validIds = new Set(GAMES_CATALOG.map((g) => g.id));
    if (Array.isArray(parsed.favorites)) {
      def.favorites = [...new Set(parsed.favorites.filter((id) => validIds.has(id)))];
    }

    if (Array.isArray(parsed.recentlyPlayed)) {
      def.recentlyPlayed = parsed.recentlyPlayed
        .filter((item) => item && validIds.has(item.gameId))
        .slice(0, 8);
    }

    if (Array.isArray(parsed.achievements)) {
      def.achievements = [...new Set(parsed.achievements.filter((a) => typeof a === 'string'))];
    }

    if (parsed.difficultyPrefs && typeof parsed.difficultyPrefs === 'object') {
      Object.keys(def.difficultyPrefs).forEach((g) => {
        if (typeof parsed.difficultyPrefs[g] === 'string') {
          def.difficultyPrefs[g] = parsed.difficultyPrefs[g];
        }
      });
    }

    return def;
  }

  function loadData() {
    if (isStorageAvailable()) {
      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          const initial = createDefaultData();
          saveData(initial);
          return initial;
        }
        return deepMergeDefaults(JSON.parse(raw));
      } catch (_err) {
        const fallback = createDefaultData();
        saveData(fallback);
        return fallback;
      }
    }
    if (!memoryFallback) {
      memoryFallback = createDefaultData();
    }
    return memoryFallback;
  }

  function saveData(data) {
    memoryFallback = data;
    if (isStorageAvailable()) {
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (_err) {
        // Ignore quota errors and rely on in-memory fallback
      }
    }
    return data;
  }

  const Storage = {
    CATALOG: GAMES_CATALOG,
    getAll() {
      return loadData();
    },
    getSettings() {
      return loadData().settings;
    },
    updateSettings(partial) {
      const data = loadData();
      const next = Object.assign({}, data.settings, partial);
      next.playerName = sanitizeName(next.playerName);
      next.theme = next.theme === 'light' ? 'light' : 'dark';
      next.soundEnabled = Boolean(next.soundEnabled);
      next.volume = Math.min(1, Math.max(0, Number(next.volume) || 0));
      next.reducedMotion = Boolean(next.reducedMotion);
      if (!['easy', 'medium', 'hard'].includes(next.defaultDifficulty)) {
        next.defaultDifficulty = 'medium';
      }
      data.settings = next;
      saveData(data);
      return next;
    },
    restoreDefaultSettings() {
      const data = loadData();
      data.settings = createDefaultData().settings;
      saveData(data);
      return data.settings;
    },
    resetStatistics() {
      const data = loadData();
      const fresh = createDefaultData();
      data.highScores = fresh.highScores;
      data.stats = fresh.stats;
      data.garage = fresh.garage;
      data.dinoGarage = fresh.dinoGarage;
      data.saved2048 = fresh.saved2048;
      data.history = [];
      data.recentlyPlayed = [];
      data.achievements = [];
      saveData(data);
      return data;
    },
    clearHistory() {
      const data = loadData();
      data.history = [];
      saveData(data);
      return data;
    },
    getGameDifficulty(gameId) {
      const data = loadData();
      return data.difficultyPrefs[gameId] || data.settings.defaultDifficulty || 'medium';
    },
    setGameDifficulty(gameId, difficulty) {
      const data = loadData();
      data.difficultyPrefs[gameId] = difficulty;
      saveData(data);
    },
    toggleFavorite(gameId) {
      const data = loadData();
      const idx = data.favorites.indexOf(gameId);
      let isFav = false;
      if (idx >= 0) {
        data.favorites.splice(idx, 1);
      } else {
        data.favorites.push(gameId);
        isFav = true;
      }
      saveData(data);
      return isFav;
    },
    isFavorite(gameId) {
      return loadData().favorites.includes(gameId);
    },
    getGarage() {
      const data = loadData();
      return {
        coins: data.stats.cumulative.virtualCoins,
        totalCoinsEarned: data.stats.cumulative.totalCoinsEarned,
        unlockedCars: data.garage.unlockedCars,
        selectedCar: data.garage.selectedCar
      };
    },
    getDinoGarage() {
      const data = loadData();
      return {
        coins: data.stats.cumulative.virtualCoins,
        unlockedSkins: data.dinoGarage.unlockedSkins,
        selectedSkin: data.dinoGarage.selectedSkin
      };
    },
    addVirtualCoins(amount) {
      const add = Math.max(0, Math.floor(Number(amount) || 0));
      if (add <= 0) return loadData().stats.cumulative.virtualCoins;
      const data = loadData();
      data.stats.cumulative.virtualCoins += add;
      data.stats.cumulative.totalCoinsEarned += add;
      saveData(data);
      if (global.GameZone && global.GameZone.Achievements) {
        global.GameZone.Achievements.evaluate(data, { gameId: 'coins', coinsCollected: add });
      }
      return data.stats.cumulative.virtualCoins;
    },
    unlockCar(carId, cost) {
      const data = loadData();
      if (data.garage.unlockedCars.includes(carId)) {
        data.garage.selectedCar = carId;
        saveData(data);
        return { ok: true, coins: data.stats.cumulative.virtualCoins };
      }
      if (data.stats.cumulative.virtualCoins < cost) {
        return { ok: false, coins: data.stats.cumulative.virtualCoins };
      }
      data.stats.cumulative.virtualCoins -= cost;
      data.garage.unlockedCars.push(carId);
      data.garage.selectedCar = carId;
      saveData(data);
      return { ok: true, coins: data.stats.cumulative.virtualCoins };
    },
    selectCar(carId) {
      const data = loadData();
      if (data.garage.unlockedCars.includes(carId)) {
        data.garage.selectedCar = carId;
        saveData(data);
        return true;
      }
      return false;
    },
    unlockDinoSkin(skinId, cost) {
      const data = loadData();
      if (data.dinoGarage.unlockedSkins.includes(skinId)) {
        data.dinoGarage.selectedSkin = skinId;
        saveData(data);
        return { ok: true, coins: data.stats.cumulative.virtualCoins };
      }
      if (data.stats.cumulative.virtualCoins < cost) {
        return { ok: false, coins: data.stats.cumulative.virtualCoins };
      }
      data.stats.cumulative.virtualCoins -= cost;
      data.dinoGarage.unlockedSkins.push(skinId);
      data.dinoGarage.selectedSkin = skinId;
      saveData(data);
      return { ok: true, coins: data.stats.cumulative.virtualCoins };
    },
    selectDinoSkin(skinId) {
      const data = loadData();
      if (data.dinoGarage.unlockedSkins.includes(skinId)) {
        data.dinoGarage.selectedSkin = skinId;
        saveData(data);
        return true;
      }
      return false;
    },
    getSaved2048(mode) {
      const data = loadData();
      return data.saved2048[mode] || null;
    },
    save2048(mode, state) {
      const data = loadData();
      data.saved2048[mode] = state;
      if (state && typeof state.score === 'number' && ['easy', 'classic', 'hard'].includes(mode)) {
        if (state.score > (data.highScores['2048'][mode] || 0)) {
          data.highScores['2048'][mode] = state.score;
        }
      }
      saveData(data);
    },
    clearSaved2048(mode) {
      const data = loadData();
      data.saved2048[mode] = null;
      saveData(data);
    },
    getPersonalBestSummary(gameId) {
      const data = loadData();
      const hs = data.highScores;
      switch (gameId) {
        case 'tic-tac-toe':
          return `Wins: ${hs['tic-tac-toe'].wins}`;
        case 'snake':
          return `Best Score: ${Math.max(hs.snake.easy, hs.snake.medium, hs.snake.hard)}`;
        case 'memory': {
          const times = ['easy', 'medium', 'hard']
            .map((d) => hs.memory[d].bestTime)
            .filter((t) => typeof t === 'number');
          return times.length ? `Best Time: ${Math.min(...times)}s` : 'Best Time: --';
        }
        case 'rock-paper-scissors':
          return `Wins: ${hs['rock-paper-scissors'].wins}`;
        case 'whack-a-mole':
          return `High Score: ${Math.max(hs['whack-a-mole'].easy, hs['whack-a-mole'].medium, hs['whack-a-mole'].hard)}`;
        case 'brick-breaker':
          return `Best: ${Math.max(hs['brick-breaker'].easy, hs['brick-breaker'].medium, hs['brick-breaker'].hard)} (Lv ${hs['brick-breaker'].maxLevel})`;
        case 'flappy-bird':
          return `Best Pipes: ${Math.max(hs['flappy-bird'].easy, hs['flappy-bird'].medium, hs['flappy-bird'].hard)}`;
        case '2048':
          return `Best Score: ${Math.max(hs['2048'].easy, hs['2048'].classic, hs['2048'].hard)}`;
        case 'car-racing':
          return `Best: ${Math.max(hs['car-racing'].easy, hs['car-racing'].medium, hs['car-racing'].hard)} (${hs['car-racing'].bestDistance}m)`;
        case 'bubble-shooter':
          return `Best: ${Math.max(hs['bubble-shooter'].easy, hs['bubble-shooter'].medium, hs['bubble-shooter'].hard)} (Lv ${hs['bubble-shooter'].maxLevel})`;
        case 'tetris':
          return `Best: ${Math.max(hs.tetris.easy, hs.tetris.medium, hs.tetris.hard)} (${hs.tetris.bestLines} lines)`;
        case 'dinosaur-run':
          return `Best: ${Math.max(hs['dinosaur-run'].easy, hs['dinosaur-run'].medium, hs['dinosaur-run'].hard)} (${hs['dinosaur-run'].bestDistance}m)`;
        case 'fruit-slice':
          return `Best: ${Math.max(hs['fruit-slice'].classic, hs['fruit-slice'].zen, hs['fruit-slice'].arcade)}`;
        case 'basketball-shoot':
          return `Best: ${Math.max(hs['basketball-shoot'].practice, hs['basketball-shoot'].time, hs['basketball-shoot'].challenge)}`;
        case 'candy-match':
          return `Best: ${Math.max(hs['candy-match'].relax, hs['candy-match'].challenge, hs['candy-match'].time, hs['candy-match'].level)} (Lv ${hs['candy-match'].maxLevel})`;
        default:
          return 'Best: --';
      }
    },
    recordGameResult(entry) {
      const data = loadData();
      const gameMeta = GAMES_CATALOG.find((g) => g.id === entry.gameId);
      const gameTitle = gameMeta ? gameMeta.title : entry.gameId;
      const now = Date.now();
      const sig = `${entry.gameId}|${entry.outcome}|${entry.score ?? ''}|${entry.difficulty ?? ''}|${entry.durationSec ?? ''}`;

      if (sig === lastHistorySignature && now - lastHistoryTimestamp < 400 && !entry.allowRapid) {
        return { data, newlyUnlocked: [] };
      }
      lastHistorySignature = sig;
      lastHistoryTimestamp = now;

      data.stats.totalPlayed += 1;
      if (data.stats.gamesPlayedByGame[entry.gameId] !== undefined) {
        data.stats.gamesPlayedByGame[entry.gameId] += 1;
      }

      if (entry.outcome === 'win') data.stats.totalWins += 1;
      else if (entry.outcome === 'loss') data.stats.totalLosses += 1;
      else if (entry.outcome === 'draw') data.stats.totalDraws += 1;

      const diff = entry.difficulty || 'medium';
      const s = Number(entry.score) || 0;

      if (entry.gameId === 'tic-tac-toe' && entry.outcome === 'win') {
        data.highScores['tic-tac-toe'].wins += 1;
      } else if (entry.gameId === 'snake') {
        if (s > (data.highScores.snake[diff] || 0)) data.highScores.snake[diff] = s;
      } else if (entry.gameId === 'memory' && entry.outcome === 'win') {
        const memSlot = data.highScores.memory[diff] || data.highScores.memory.medium;
        const t = Number(entry.durationSec) || 0;
        const m = Number(entry.moves) || 0;
        if (t > 0 && (memSlot.bestTime === null || t < memSlot.bestTime)) memSlot.bestTime = t;
        if (m > 0 && (memSlot.minMoves === null || m < memSlot.minMoves)) memSlot.minMoves = m;
        if (t > 0 && (data.stats.bestMemoryTime === null || t < data.stats.bestMemoryTime)) data.stats.bestMemoryTime = t;
      } else if (entry.gameId === 'rock-paper-scissors') {
        if (entry.outcome === 'win') data.highScores['rock-paper-scissors'].wins += 1;
        if (Number(entry.streak) > data.highScores['rock-paper-scissors'].bestStreak) {
          data.highScores['rock-paper-scissors'].bestStreak = Number(entry.streak);
        }
      } else if (entry.gameId === 'whack-a-mole') {
        if (s > (data.highScores['whack-a-mole'][diff] || 0)) data.highScores['whack-a-mole'][diff] = s;
      } else if (entry.gameId === 'brick-breaker') {
        if (s > (data.highScores['brick-breaker'][diff] || 0)) data.highScores['brick-breaker'][diff] = s;
        const lv = Number(entry.levelReached) || 0;
        if (lv > data.highScores['brick-breaker'].maxLevel) data.highScores['brick-breaker'].maxLevel = lv;
        data.stats.cumulative.brickLevelsCleared += Math.max(0, Number(entry.levelsCleared) || 0);
      } else if (entry.gameId === 'flappy-bird') {
        if (s > (data.highScores['flappy-bird'][diff] || 0)) data.highScores['flappy-bird'][diff] = s;
        data.stats.cumulative.flappyPipesPassed += Math.max(0, s);
      } else if (entry.gameId === '2048') {
        const mode = ['easy', 'classic', 'hard'].includes(diff) ? diff : 'classic';
        if (s > (data.highScores['2048'][mode] || 0)) data.highScores['2048'][mode] = s;
      } else if (entry.gameId === 'car-racing') {
        if (s > (data.highScores['car-racing'][diff] || 0)) data.highScores['car-racing'][diff] = s;
        const dist = Math.max(0, Number(entry.distance) || 0);
        if (dist > data.highScores['car-racing'].bestDistance) data.highScores['car-racing'].bestDistance = dist;
        data.stats.cumulative.carTotalDistance += dist;
      } else if (entry.gameId === 'bubble-shooter') {
        if (s > (data.highScores['bubble-shooter'][diff] || 0)) data.highScores['bubble-shooter'][diff] = s;
        const lv = Number(entry.levelReached) || 0;
        if (lv > data.highScores['bubble-shooter'].maxLevel) data.highScores['bubble-shooter'].maxLevel = lv;
        data.stats.cumulative.bubblesPopped += Math.max(0, Number(entry.bubblesPopped) || 0);
      } else if (entry.gameId === 'tetris') {
        if (s > (data.highScores.tetris[diff] || 0)) data.highScores.tetris[diff] = s;
        const lines = Math.max(0, Number(entry.lines) || 0);
        if (lines > data.highScores.tetris.bestLines) data.highScores.tetris.bestLines = lines;
        data.stats.cumulative.tetrisLinesCleared += lines;
      } else if (entry.gameId === 'dinosaur-run') {
        if (s > (data.highScores['dinosaur-run'][diff] || 0)) data.highScores['dinosaur-run'][diff] = s;
        const dist = Math.max(0, Number(entry.distance) || 0);
        if (dist > data.highScores['dinosaur-run'].bestDistance) data.highScores['dinosaur-run'].bestDistance = dist;
        data.stats.cumulative.dinoTotalDistance += dist;
      } else if (entry.gameId === 'fruit-slice') {
        const mode = ['classic', 'zen', 'arcade'].includes(entry.mode || diff) ? (entry.mode || diff) : 'classic';
        if (s > (data.highScores['fruit-slice'][mode] || 0)) data.highScores['fruit-slice'][mode] = s;
        data.stats.cumulative.fruitsSliced += Math.max(0, Number(entry.fruitsSliced) || 0);
      } else if (entry.gameId === 'basketball-shoot') {
        const mode = ['practice', 'time', 'challenge'].includes(entry.mode || diff) ? (entry.mode || diff) : 'practice';
        if (s > (data.highScores['basketball-shoot'][mode] || 0)) data.highScores['basketball-shoot'][mode] = s;
        data.stats.cumulative.basketsScored += Math.max(0, Number(entry.baskets) || 0);
      } else if (entry.gameId === 'candy-match') {
        const mode = ['relax', 'challenge', 'time', 'level'].includes(entry.mode || diff) ? (entry.mode || diff) : 'level';
        if (s > (data.highScores['candy-match'][mode] || 0)) data.highScores['candy-match'][mode] = s;
        const lv = Math.max(0, Number(entry.levelReached) || 0);
        if (lv > data.highScores['candy-match'].maxLevel) data.highScores['candy-match'].maxLevel = lv;
        data.stats.cumulative.candyLevelsCleared += Math.max(0, Number(entry.levelsCleared) || 0);
      }

      const historyItem = {
        id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
        gameId: entry.gameId,
        gameTitle,
        difficulty: diff,
        outcome: entry.outcome,
        scoreLabel: entry.scoreLabel || (entry.score !== undefined ? `${entry.score} pts` : '--'),
        timestamp: now
      };
      data.history.unshift(historyItem);
      if (data.history.length > 80) data.history = data.history.slice(0, 80);

      data.recentlyPlayed = [
        { gameId: entry.gameId, difficulty: diff, timestamp: now },
        ...data.recentlyPlayed.filter((r) => r.gameId !== entry.gameId)
      ].slice(0, 6);

      saveData(data);

      let newlyUnlocked = [];
      if (global.GameZone && global.GameZone.Achievements) {
        newlyUnlocked = global.GameZone.Achievements.evaluate(data, entry);
      }

      return { data, newlyUnlocked };
    },
    unlockAchievement(id) {
      const data = loadData();
      if (!data.achievements.includes(id)) {
        data.achievements.push(id);
        saveData(data);
        return true;
      }
      return false;
    }
  };

  global.GameZone = global.GameZone || {};
  global.GameZone.Storage = Storage;
  global.GameZone.sanitizeName = sanitizeName;
})(window);
