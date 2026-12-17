/**
 * GameZone — Centralized LocalStorage Manager & 15-Game Catalog
 * Safely manages persistence with validation, migration, and in-memory fallback.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'gamezone_platform_data_v1';
  const DATA_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
  const NEW_USER_MS = 6 * 60 * 60 * 1000;
  const ONLINE_STALE_MS = 90 * 1000;
  // Firebase Realtime Database URL for live cross-device player & score sync
  const CLOUD_DB_URL = 'https://gamezone-4333f-default-rtdb.firebaseio.com';

  const AVATARS_CATALOG = [
    { id: 'boy-1', label: 'Boy 1 · Cyber Ace', group: 'boy', emoji: '👦🏻', bg: 'linear-gradient(135deg, #00d4ff, #2563eb)' },
    { id: 'boy-2', label: 'Boy 2 · Tech Pro', group: 'boy', emoji: '🧑🏻‍💻', bg: 'linear-gradient(135deg, #6366f1, #8b5cf6)' },
    { id: 'boy-3', label: 'Boy 3 · Cool Racer', group: 'boy', emoji: '😎', bg: 'linear-gradient(135deg, #f59e0b, #ea580c)' },
    { id: 'boy-4', label: 'Boy 4 · Ninja', group: 'boy', emoji: '🥷', bg: 'linear-gradient(135deg, #10b981, #0f766e)' },
    { id: 'boy-5', label: 'Boy 5 · King', group: 'boy', emoji: '🤴🏻', bg: 'linear-gradient(135deg, #38bdf8, #4f46e5)' },
    { id: 'girl-1', label: 'Girl 1 · Nova Star', group: 'girl', emoji: '👧🏻', bg: 'linear-gradient(135deg, #ec4899, #a855f7)' },
    { id: 'girl-2', label: 'Girl 2 · Rockstar', group: 'girl', emoji: '👩🏻‍🎤', bg: 'linear-gradient(135deg, #f43f5e, #fb7185)' }
  ];

  function sanitizeAvatarId(id) {
    const found = AVATARS_CATALOG.find((a) => a.id === id);
    return found ? found.id : AVATARS_CATALOG[0].id;
  }

  function getAvatarMeta(id) {
    return AVATARS_CATALOG.find((a) => a.id === id) || AVATARS_CATALOG[0];
  }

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
      description: 'Guide the glowing neon snake through wrap-around walls to collect energy orbs without hitting your own tail.',
      instructions: [
        'Use Arrow keys, W/A/S/D, swipe gestures, or on-screen D-pad to steer.',
        'Collect glowing orbs (+10 points each) to grow longer and faster.',
        'Walls wrap around to the opposite side — only avoid crashing into your own body.',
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
    },
    {
      id: 'air-hockey',
      title: 'Air Hockey',
      category: 'Sports',
      difficultyTier: 'medium',
      difficultyBadge: 'Easy - Hard',
      description: 'Fast-paced 2D arcade puck battle with smart AI, 2-player mode, Time Attack, and crisp collision physics.',
      instructions: [
        'Move your striker using mouse, touch drag, or W/A/S/D / Arrow keys (in 2-Player mode, P2 uses Arrows).',
        'Strike the glowing puck into the opponent goal to score points.',
        'Keep your mallet on your half of the rink and defend your goal!',
        'First to 7 goals wins Standard matches, or race the clock in Time Attack.'
      ],
      thumb: 'assets/images/thumb-air-hockey.svg',
      icon: 'assets/icons/air-hockey.svg',
      url: 'games/air-hockey.html'
    },
    {
      id: 'minesweeper',
      title: 'Minesweeper',
      category: 'Puzzle',
      difficultyTier: 'hard',
      difficultyBadge: '4 Modes',
      description: 'Classic logic mine-clearing puzzle with safe first clicks, flag mode, hints, chord reveal, and custom grids.',
      instructions: [
        'Left click or tap to reveal safe cells; first click is always guaranteed safe.',
        'Right click, long press, or enable Flag Mode on mobile to mark suspected mines.',
        'Click/Space on a satisfied numbered tile to chord-reveal remaining safe neighbors.',
        'Reveal every non-mine tile cleanly to win and set a new fastest time!'
      ],
      thumb: 'assets/images/thumb-minesweeper.svg',
      icon: 'assets/icons/minesweeper.svg',
      url: 'games/minesweeper.html'
    },
    {
      id: 'archery-master',
      title: 'Archery Master',
      category: 'Sports',
      difficultyTier: 'medium',
      difficultyBadge: '5 Modes',
      description: 'Draw your bow, read wind speed, and land 10-point bullseyes across moving targets and multiple arenas.',
      instructions: [
        'Drag back on the court or use Arrow keys + Spacebar to set your launch angle and draw power.',
        'Compensate for gravity drop and wind gusts shown on the HUD before releasing.',
        'Score up to 10 points for dead-center bullseyes; build streaks for bonus points.',
        'Play Practice, 10-Arrow Classic, Time Attack, Moving Target, or Level progression.'
      ],
      thumb: 'assets/images/thumb-archery-master.svg',
      icon: 'assets/icons/archery-master.svg',
      url: 'games/archery-master.html'
    },
    {
      id: 'stack-tower',
      title: 'Stack Tower',
      category: 'Arcade',
      difficultyTier: 'easy',
      difficultyBadge: '4 Modes',
      description: 'Drop sliding isometric blocks with pinpoint timing, chain perfect combos, and build sky-high towers.',
      instructions: [
        'Tap the screen, click, or press Spacebar when the moving block aligns with the stack below.',
        'Overhanging edges are sliced away, shrinking your landing platform.',
        'Land directly centered for a Perfect Drop combo that preserves full block width!',
        'Climb as high as possible across Classic, Time Attack, Precision, or Relax mode.'
      ],
      thumb: 'assets/images/thumb-stack-tower.svg',
      icon: 'assets/icons/stack-tower.svg',
      url: 'games/stack-tower.html'
    },
    {
      id: 'ludo',
      title: 'Ludo',
      category: 'Board Games',
      difficultyTier: 'medium',
      difficultyBadge: 'AI + Local',
      description: 'Classic 4-color board battle with smart AI opponents, safe zones, captures, ranking, and automatic match saving.',
      instructions: [
        'Roll the 6-sided dice; roll a 6 to bring a token out of your colored base.',
        'Roll 6, capture an opponent on a non-safe square, or reach Home to earn an extra turn (3 consecutive 6s forfeit turn).',
        'Land on star safe squares to shield tokens from capture; exact dice roll is required to enter final Home.',
        'Choose 1v1 AI, 1v3 AI, or 2-4 player local pass-and-play — matches auto-save automatically.'
      ],
      thumb: 'assets/images/thumb-ludo.svg',
      icon: 'assets/icons/ludo.svg',
      url: 'games/ludo.html'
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
        'candy-match': { relax: 0, challenge: 0, time: 0, level: 0, maxLevel: 0 },
        'air-hockey': { wins: 0, easy: 0, medium: 0, hard: 0, bestGoalDiff: 0 },
        minesweeper: { wins: 0, easyBest: null, mediumBest: null, hardBest: null, customWins: 0 },
        'archery-master': { practice: 0, classic: 0, time: 0, moving: 0, level: 0, maxLevel: 0, bestStreak: 0 },
        'stack-tower': { classic: 0, time: 0, precision: 0, relax: 0, bestHeight: 0 },
        ludo: { wins: 0, completed: 0, captures: 0 }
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
          'candy-match': 0,
          'air-hockey': 0,
          minesweeper: 0,
          'archery-master': 0,
          'stack-tower': 0,
          ludo: 0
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
          candyLevelsCleared: 0,
          airHockeyCleanSheets: 0,
          minesweeperWins: 0,
          archeryBullseyes: 0,
          towerMaxHeight: 0,
          ludoCaptures: 0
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
      archeryGarage: {
        unlockedSkins: ['classic-bow'],
        selectedSkin: 'classic-bow'
      },
      savedLudo: null,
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
        'candy-match': 'level',
        'air-hockey': 'medium',
        minesweeper: 'easy',
        'archery-master': 'classic',
        'stack-tower': 'classic',
        ludo: 'medium'
      },
      activePlayer: null,
      playersRegistry: {},
      feedbackReports: []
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

  function sanitizeMobile(mobile) {
    const raw = String(mobile || '').trim();
    return /^\d{10}$/.test(raw) ? raw : '';
  }

  function cloneJson(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function mergeWorkspaceFields(target, parsed) {
    if (!parsed || typeof parsed !== 'object') return target;
    if (parsed.settings && typeof parsed.settings === 'object') {
      target.settings.playerName = sanitizeName(parsed.settings.playerName);
      target.settings.theme = parsed.settings.theme === 'light' ? 'light' : 'dark';
      target.settings.soundEnabled = typeof parsed.settings.soundEnabled === 'boolean' ? parsed.settings.soundEnabled : true;
      const vol = Number(parsed.settings.volume);
      target.settings.volume = Number.isFinite(vol) ? Math.min(1, Math.max(0, vol)) : 0.7;
      target.settings.defaultDifficulty = ['easy', 'medium', 'hard'].includes(parsed.settings.defaultDifficulty)
        ? parsed.settings.defaultDifficulty
        : 'medium';
      target.settings.reducedMotion = Boolean(parsed.settings.reducedMotion);
    }

    if (parsed.highScores && typeof parsed.highScores === 'object') {
      const hs = parsed.highScores;
      if (hs['tic-tac-toe']) {
        target.highScores['tic-tac-toe'].wins = Math.max(0, Number(hs['tic-tac-toe'].wins) || 0);
      }
      mergeDiffScores(target.highScores.snake, hs.snake, ['easy', 'medium', 'hard']);
      if (hs.memory) {
        ['easy', 'medium', 'hard'].forEach((d) => {
          const src = hs.memory[d];
          if (src && typeof src === 'object') {
            target.highScores.memory[d].bestTime =
              typeof src.bestTime === 'number' && src.bestTime > 0 ? src.bestTime : null;
            target.highScores.memory[d].minMoves =
              typeof src.minMoves === 'number' && src.minMoves > 0 ? src.minMoves : null;
          }
        });
      }
      if (hs['rock-paper-scissors']) {
        target.highScores['rock-paper-scissors'].wins = Math.max(0, Number(hs['rock-paper-scissors'].wins) || 0);
        target.highScores['rock-paper-scissors'].bestStreak = Math.max(0, Number(hs['rock-paper-scissors'].bestStreak) || 0);
      }
      mergeDiffScores(target.highScores['whack-a-mole'], hs['whack-a-mole'], ['easy', 'medium', 'hard']);
      mergeDiffScores(target.highScores['brick-breaker'], hs['brick-breaker'], ['easy', 'medium', 'hard', 'maxLevel']);
      mergeDiffScores(target.highScores['flappy-bird'], hs['flappy-bird'], ['easy', 'medium', 'hard']);
      mergeDiffScores(target.highScores['2048'], hs['2048'], ['easy', 'classic', 'hard']);
      mergeDiffScores(target.highScores['car-racing'], hs['car-racing'], ['easy', 'medium', 'hard', 'bestDistance']);
      mergeDiffScores(target.highScores['bubble-shooter'], hs['bubble-shooter'], ['easy', 'medium', 'hard', 'maxLevel']);
      mergeDiffScores(target.highScores.tetris, hs.tetris, ['easy', 'medium', 'hard', 'bestLines']);
      mergeDiffScores(target.highScores['dinosaur-run'], hs['dinosaur-run'], ['easy', 'medium', 'hard', 'bestDistance']);
      mergeDiffScores(target.highScores['fruit-slice'], hs['fruit-slice'], ['classic', 'zen', 'arcade']);
      mergeDiffScores(target.highScores['basketball-shoot'], hs['basketball-shoot'], ['practice', 'time', 'challenge']);
      mergeDiffScores(target.highScores['candy-match'], hs['candy-match'], ['relax', 'challenge', 'time', 'level', 'maxLevel']);
      mergeDiffScores(target.highScores['air-hockey'], hs['air-hockey'], ['wins', 'easy', 'medium', 'hard', 'bestGoalDiff']);
      if (hs.minesweeper && typeof hs.minesweeper === 'object') {
        target.highScores.minesweeper.wins = Math.max(0, Number(hs.minesweeper.wins) || 0);
        target.highScores.minesweeper.customWins = Math.max(0, Number(hs.minesweeper.customWins) || 0);
        ['easyBest', 'mediumBest', 'hardBest'].forEach((k) => {
          target.highScores.minesweeper[k] =
            typeof hs.minesweeper[k] === 'number' && hs.minesweeper[k] > 0 ? hs.minesweeper[k] : null;
        });
      }
      mergeDiffScores(target.highScores['archery-master'], hs['archery-master'], ['practice', 'classic', 'time', 'moving', 'level', 'maxLevel', 'bestStreak']);
      mergeDiffScores(target.highScores['stack-tower'], hs['stack-tower'], ['classic', 'time', 'precision', 'relax', 'bestHeight']);
      mergeDiffScores(target.highScores.ludo, hs.ludo, ['wins', 'completed', 'captures']);
    }

    if (parsed.stats && typeof parsed.stats === 'object') {
      target.stats.totalPlayed = Math.max(0, Number(parsed.stats.totalPlayed) || 0);
      target.stats.totalWins = Math.max(0, Number(parsed.stats.totalWins) || 0);
      target.stats.totalLosses = Math.max(0, Number(parsed.stats.totalLosses) || 0);
      target.stats.totalDraws = Math.max(0, Number(parsed.stats.totalDraws) || 0);
      target.stats.bestMemoryTime =
        typeof parsed.stats.bestMemoryTime === 'number' && parsed.stats.bestMemoryTime > 0
          ? parsed.stats.bestMemoryTime
          : null;
      if (parsed.stats.gamesPlayedByGame && typeof parsed.stats.gamesPlayedByGame === 'object') {
        Object.keys(target.stats.gamesPlayedByGame).forEach((g) => {
          target.stats.gamesPlayedByGame[g] = Math.max(0, Number(parsed.stats.gamesPlayedByGame[g]) || 0);
        });
      }
      if (parsed.stats.cumulative && typeof parsed.stats.cumulative === 'object') {
        Object.keys(target.stats.cumulative).forEach((k) => {
          target.stats.cumulative[k] = Math.max(0, Number(parsed.stats.cumulative[k]) || 0);
        });
      }
    }

    if (parsed.garage && typeof parsed.garage === 'object') {
      if (Array.isArray(parsed.garage.unlockedCars)) {
        target.garage.unlockedCars = [...new Set(['neon-gt', ...parsed.garage.unlockedCars.filter((c) => typeof c === 'string')])];
      }
      if (typeof parsed.garage.selectedCar === 'string' && target.garage.unlockedCars.includes(parsed.garage.selectedCar)) {
        target.garage.selectedCar = parsed.garage.selectedCar;
      }
    }

    if (parsed.dinoGarage && typeof parsed.dinoGarage === 'object') {
      if (Array.isArray(parsed.dinoGarage.unlockedSkins)) {
        target.dinoGarage.unlockedSkins = [...new Set(['cyber-rex', ...parsed.dinoGarage.unlockedSkins.filter((c) => typeof c === 'string')])];
      }
      if (typeof parsed.dinoGarage.selectedSkin === 'string' && target.dinoGarage.unlockedSkins.includes(parsed.dinoGarage.selectedSkin)) {
        target.dinoGarage.selectedSkin = parsed.dinoGarage.selectedSkin;
      }
    }

    if (parsed.saved2048 && typeof parsed.saved2048 === 'object') {
      ['easy', 'classic', 'hard'].forEach((m) => {
        if (parsed.saved2048[m] && Array.isArray(parsed.saved2048[m].grid)) {
          target.saved2048[m] = cloneJson(parsed.saved2048[m]);
        }
      });
    }

    if (parsed.archeryGarage && typeof parsed.archeryGarage === 'object') {
      if (Array.isArray(parsed.archeryGarage.unlockedSkins)) {
        target.archeryGarage.unlockedSkins = [...new Set(['classic-bow', ...parsed.archeryGarage.unlockedSkins.filter((s) => typeof s === 'string')])];
      }
      if (typeof parsed.archeryGarage.selectedSkin === 'string' && target.archeryGarage.unlockedSkins.includes(parsed.archeryGarage.selectedSkin)) {
        target.archeryGarage.selectedSkin = parsed.archeryGarage.selectedSkin;
      }
    }

    if (parsed.savedLudo && typeof parsed.savedLudo === 'object' && Array.isArray(parsed.savedLudo.players)) {
      target.savedLudo = cloneJson(parsed.savedLudo);
    }

    if (Array.isArray(parsed.history)) {
      target.history = cloneJson(parsed.history.filter((item) => item && typeof item.gameId === 'string').slice(0, 100));
    }

    const validIds = new Set(GAMES_CATALOG.map((g) => g.id));
    if (Array.isArray(parsed.favorites)) {
      target.favorites = [...new Set(parsed.favorites.filter((id) => validIds.has(id)))];
    }

    if (Array.isArray(parsed.recentlyPlayed)) {
      target.recentlyPlayed = cloneJson(
        parsed.recentlyPlayed.filter((item) => item && validIds.has(item.gameId)).slice(0, 8)
      );
    }

    if (Array.isArray(parsed.achievements)) {
      target.achievements = [...new Set(parsed.achievements.filter((a) => typeof a === 'string'))];
    }

    if (parsed.difficultyPrefs && typeof parsed.difficultyPrefs === 'object') {
      Object.keys(target.difficultyPrefs).forEach((g) => {
        if (typeof parsed.difficultyPrefs[g] === 'string') {
          target.difficultyPrefs[g] = parsed.difficultyPrefs[g];
        }
      });
    }
    return target;
  }

  function extractWorkspaceSnapshot(data) {
    return cloneJson({
      settings: data.settings,
      highScores: data.highScores,
      stats: data.stats,
      garage: data.garage,
      dinoGarage: data.dinoGarage,
      saved2048: data.saved2048,
      archeryGarage: data.archeryGarage,
      savedLudo: data.savedLudo,
      history: data.history,
      favorites: data.favorites,
      recentlyPlayed: data.recentlyPlayed,
      achievements: data.achievements,
      difficultyPrefs: data.difficultyPrefs
    });
  }

  function applyWorkspaceSnapshot(data, snapshot, keepUiPrefs) {
    const fresh = createDefaultData();
    const preservedTheme = keepUiPrefs && data.settings ? data.settings.theme : fresh.settings.theme;
    const preservedSound = keepUiPrefs && data.settings ? data.settings.soundEnabled : fresh.settings.soundEnabled;
    const preservedVol = keepUiPrefs && data.settings ? data.settings.volume : fresh.settings.volume;
    const preservedMotion = keepUiPrefs && data.settings ? data.settings.reducedMotion : fresh.settings.reducedMotion;

    if (snapshot && typeof snapshot === 'object') {
      mergeWorkspaceFields(fresh, snapshot);
    }
    data.settings = fresh.settings;
    if (keepUiPrefs) {
      data.settings.theme = preservedTheme;
      data.settings.soundEnabled = preservedSound;
      data.settings.volume = preservedVol;
      data.settings.reducedMotion = preservedMotion;
    }
    data.highScores = fresh.highScores;
    data.stats = fresh.stats;
    data.garage = fresh.garage;
    data.dinoGarage = fresh.dinoGarage;
    data.saved2048 = fresh.saved2048;
    data.archeryGarage = fresh.archeryGarage;
    data.savedLudo = fresh.savedLudo;
    data.history = fresh.history;
    data.favorites = fresh.favorites;
    data.recentlyPlayed = fresh.recentlyPlayed;
    data.achievements = fresh.achievements;
    data.difficultyPrefs = fresh.difficultyPrefs;
  }

  function resetWorkspaceToFresh(data, playerName) {
    applyWorkspaceSnapshot(data, null, true);
    data.settings.playerName = sanitizeName(playerName || 'Player 1');
  }

  function createPlayerRecord(name, mobile, now, avatarId) {
    const ts = now || Date.now();
    return {
      id: mobile,
      name: sanitizeName(name),
      mobile,
      avatarId: sanitizeAvatarId(avatarId),
      totalPlayed: 0,
      totalWins: 0,
      totalLosses: 0,
      totalDraws: 0,
      totalScore: 0,
      gameBestScores: {},
      gameScores: {},
      recentGames: [],
      blocked: false,
      blockedAt: null,
      blockUpdatedAt: 0,
      isOnline: false,
      lastHeartbeatAt: ts,
      cycleStartedAt: ts,
      registeredAt: ts,
      lastActiveAt: ts,
      profileData: null
    };
  }

  function isNewUserRecord(rec, now) {
    if (!rec || typeof rec !== 'object') return false;
    const ts = now || Date.now();
    const regTs = Number(rec.registeredAt) || 0;
    return regTs > 0 && (ts - regTs) < NEW_USER_MS;
  }

  function isOnlinePlayerRecord(rec, now) {
    if (!rec || typeof rec !== 'object' || rec.blocked) return false;
    const ts = now || Date.now();
    const hb = Number(rec.lastHeartbeatAt) || 0;
    return Boolean(rec.isOnline) && hb > 0 && (ts - hb) < ONLINE_STALE_MS;
  }

  function compareAdminPlayers(a, b, now) {
    const ts = now || Date.now();
    const aNew = isNewUserRecord(a, ts);
    const bNew = isNewUserRecord(b, ts);
    const aOn = isOnlinePlayerRecord(a, ts);
    const bOn = isOnlinePlayerRecord(b, ts);

    // Online users ALWAYS stay at the top; within offline, New Users (<6h) come before Regular
    if (aOn !== bOn) return (bOn ? 1 : 0) - (aOn ? 1 : 0);
    if (aOn && bOn) {
      if (aNew !== bNew) return (bNew ? 1 : 0) - (aNew ? 1 : 0);
      return (Number(b.lastHeartbeatAt) || 0) - (Number(a.lastHeartbeatAt) || 0);
    }
    if (aNew !== bNew) return (bNew ? 1 : 0) - (aNew ? 1 : 0);
    if (aNew && bNew) return (Number(b.registeredAt) || 0) - (Number(a.registeredAt) || 0);
    return (Number(b.lastActiveAt) || 0) - (Number(a.lastActiveAt) || 0);
  }

  function normalizeRecentGamesList(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((item) => item && typeof item.gameId === 'string')
      .map((item) => ({
        gameId: item.gameId.slice(0, 40),
        title: typeof item.title === 'string' ? item.title.slice(0, 40) : item.gameId,
        difficulty: typeof item.difficulty === 'string' ? item.difficulty.slice(0, 20) : 'medium',
        outcome: typeof item.outcome === 'string' ? item.outcome.slice(0, 20) : 'played',
        scoreLabel: typeof item.scoreLabel === 'string' ? item.scoreLabel.slice(0, 40) : `${Math.max(0, Number(item.score) || 0)} pts`,
        score: Math.max(0, Number(item.score) || 0),
        timestamp: Number(item.timestamp) || 0
      }))
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      .slice(0, 5);
  }

  function normalizeFeedbackReport(src, fallbackId) {
    if (!src || typeof src !== 'object') return null;
    const msg = typeof src.message === 'string' ? src.message.replace(/[<>]/g, '').trim().slice(0, 1500) : '';
    if (!msg) return null;
    const ts = Number(src.timestamp) || Date.now();
    const rawId = typeof src.id === 'string' ? src.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) : '';
    const id = rawId || fallbackId || `${ts}-${Math.random().toString(36).slice(2, 7)}`;
    const kind = src.kind === 'bug' ? 'bug' : 'feedback';
    const ratingNum = kind === 'feedback' ? Math.min(5, Math.max(1, Number(src.rating) || 5)) : null;
    return {
      id,
      kind,
      name: typeof src.name === 'string' ? (src.name.replace(/[<>]/g, '').trim().slice(0, 40) || 'Player') : 'Player',
      mobile: sanitizeMobile(src.mobile) || '',
      email: typeof src.email === 'string' ? src.email.replace(/[<>]/g, '').trim().slice(0, 80) : '',
      rating: ratingNum,
      message: msg,
      status: typeof src.status === 'string' ? src.status.slice(0, 32) : 'Submitted',
      timestamp: ts
    };
  }

  function isFeedbackExpired(item, now) {
    if (!item || typeof item !== 'object') return true;
    const ts = Number(item.timestamp) || 0;
    return !ts || (now - ts) >= DATA_RETENTION_MS;
  }

  function mergeRecentGamesLists(listA, listB) {
    const combined = [...(Array.isArray(listA) ? listA : []), ...(Array.isArray(listB) ? listB : [])];
    const seen = new Set();
    const out = [];
    combined
      .sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0))
      .forEach((g) => {
        if (!g || !g.gameId) return;
        const key = `${g.timestamp || 0}|${g.gameId}|${g.scoreLabel || ''}`;
        if (seen.has(key)) return;
        seen.add(key);
        out.push(g);
      });
    return out.slice(0, 5);
  }

  function normalizePlayerRecord(id, src) {
    if (!src || typeof src !== 'object') return null;
    const cleanMobile = sanitizeMobile(src.mobile || id);
    if (!cleanMobile) return null;
    const regTs = Number(src.registeredAt) || Date.now();
    const rec = createPlayerRecord(src.name, cleanMobile, regTs);
    rec.cycleStartedAt = Number(src.cycleStartedAt) || regTs;
    rec.totalPlayed = Math.max(0, Number(src.totalPlayed) || 0);
    rec.totalWins = Math.max(0, Number(src.totalWins) || 0);
    rec.totalLosses = Math.max(0, Number(src.totalLosses) || 0);
    rec.totalDraws = Math.max(0, Number(src.totalDraws) || 0);
    rec.totalScore = Math.max(0, Number(src.totalScore) || 0);
    rec.lastActiveAt = Math.max(rec.registeredAt, Number(src.lastActiveAt) || rec.registeredAt);
    if (src.gameBestScores && typeof src.gameBestScores === 'object') {
      Object.keys(src.gameBestScores).forEach((gid) => {
        rec.gameBestScores[gid] = Math.max(0, Number(src.gameBestScores[gid]) || 0);
      });
    }
    if (src.gameScores && typeof src.gameScores === 'object') {
      Object.keys(src.gameScores).forEach((gid) => {
        const gs = src.gameScores[gid];
        if (gs && typeof gs === 'object') {
          const playedVal = Math.max(0, Number(gs.played) || 0);
          const bestVal = Math.max(0, Number(gs.bestScore) || 0);
          let winsVal = gs.wins !== undefined ? Math.max(0, Number(gs.wins) || 0) : 0;
          if (gs.wins === undefined && src.profileData && src.profileData.highScores && src.profileData.highScores[gid]) {
            winsVal = Math.max(0, Number(src.profileData.highScores[gid].wins) || 0);
          }
          const totalPtsVal = gs.totalPoints !== undefined ? Math.max(0, Number(gs.totalPoints) || 0) : bestVal;
          rec.gameScores[gid] = {
            title: typeof gs.title === 'string' ? gs.title.slice(0, 40) : gid,
            played: playedVal,
            wins: winsVal,
            totalPoints: totalPtsVal,
            bestScore: bestVal,
            bestLabel: typeof gs.bestLabel === 'string' ? gs.bestLabel.slice(0, 40) : `${bestVal} pts`
          };
        }
      });
    }
    rec.recentGames = normalizeRecentGamesList(src.recentGames);
    rec.avatarId = sanitizeAvatarId(src.avatarId);
    rec.blocked = Boolean(src.blocked);
    rec.blockedAt = src.blockedAt ? Number(src.blockedAt) : null;
    rec.blockUpdatedAt = Math.max(0, Number(src.blockUpdatedAt) || (rec.blockedAt || 0));
    rec.isOnline = Boolean(src.isOnline);
    rec.lastHeartbeatAt = Math.max(0, Number(src.lastHeartbeatAt) || Number(src.lastActiveAt) || 0);
    if (src.profileData && typeof src.profileData === 'object') {
      const normalizedWorkspace = createDefaultData();
      mergeWorkspaceFields(normalizedWorkspace, src.profileData);
      rec.profileData = extractWorkspaceSnapshot(normalizedWorkspace);
    }
    return rec;
  }

  function deleteCloudPlayer(pid) {
    if (!CLOUD_DB_URL || !CLOUD_DB_URL.trim() || !pid || typeof global.fetch !== 'function') {
      return Promise.resolve(false);
    }
    try {
      const base = CLOUD_DB_URL.trim().replace(/\/+$/, '');
      return global.fetch(`${base}/players/${encodeURIComponent(pid)}.json`, {
        method: 'DELETE'
      })
        .then((res) => Boolean(res && res.ok))
        .catch(() => false);
    } catch (_err) {
      return Promise.resolve(false);
    }
  }

  function isRecordExpired(rec, now) {
    if (!rec || typeof rec !== 'object') return true;
    const startTs = Number(rec.cycleStartedAt) || Number(rec.registeredAt) || 0;
    return !startTs || (now - startTs) >= DATA_RETENTION_MS;
  }

  function resetPlayerCycleRecord(rec, now) {
    const ts = now || Date.now();
    rec.totalPlayed = 0;
    rec.totalWins = 0;
    rec.totalLosses = 0;
    rec.totalDraws = 0;
    rec.totalScore = 0;
    rec.gameBestScores = {};
    rec.gameScores = {};
    rec.recentGames = [];
    rec.cycleStartedAt = ts;
    const fresh = createDefaultData();
    fresh.settings.playerName = rec.name || 'Player 1';
    if (rec.profileData && rec.profileData.settings) {
      fresh.settings.theme = rec.profileData.settings.theme === 'light' ? 'light' : 'dark';
      fresh.settings.soundEnabled = typeof rec.profileData.settings.soundEnabled === 'boolean' ? rec.profileData.settings.soundEnabled : true;
      const vol = Number(rec.profileData.settings.volume);
      fresh.settings.volume = Number.isFinite(vol) ? Math.min(1, Math.max(0, vol)) : 0.7;
      fresh.settings.reducedMotion = Boolean(rec.profileData.settings.reducedMotion);
    }
    rec.profileData = extractWorkspaceSnapshot(fresh);
    return rec;
  }

  function pruneExpiredPlayers(data, now) {
    const ts = now || Date.now();
    let changed = false;
    if (data.playersRegistry && typeof data.playersRegistry === 'object') {
      Object.keys(data.playersRegistry).forEach((pid) => {
        const rec = data.playersRegistry[pid];
        if (isRecordExpired(rec, ts)) {
          resetPlayerCycleRecord(rec, ts);
          syncPlayerToCloud(rec);
          changed = true;
          if (data.activePlayer && data.activePlayer.id === pid) {
            data.activePlayer.cycleStartedAt = ts;
            resetWorkspaceToFresh(data, data.activePlayer.name);
          }
        }
      });
    }
    if (data.activePlayer) {
      const ap = data.activePlayer;
      const regRec = data.playersRegistry && data.playersRegistry[ap.id];
      const apStart = Number(ap.cycleStartedAt) || Number(ap.registeredAt) || 0;
      if ((regRec && regRec.blocked) || !apStart || (ts - apStart) >= DATA_RETENTION_MS) {
        if (regRec && regRec.blocked) {
          data.activePlayer = null;
          resetWorkspaceToFresh(data, 'Player 1');
        } else {
          ap.cycleStartedAt = ts;
          resetWorkspaceToFresh(data, ap.name);
        }
        changed = true;
      }
    }
    return changed;
  }

  function syncFeedbackToCloud(report) {
    if (!CLOUD_DB_URL || !CLOUD_DB_URL.trim() || !report || typeof global.fetch !== 'function') {
      return Promise.resolve(false);
    }
    try {
      const base = CLOUD_DB_URL.trim().replace(/\/+$/, '');
      const body = JSON.stringify(report);
      const opts = {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body
      };
      if (body.length < 60000) opts.keepalive = true;
      return global.fetch(`${base}/feedbacks/${encodeURIComponent(report.id)}.json`, opts)
        .then((res) => Boolean(res && res.ok))
        .catch(() => false);
    } catch (_err) {
      return Promise.resolve(false);
    }
  }

  function fetchCloudFeedbacks() {
    if (!CLOUD_DB_URL || !CLOUD_DB_URL.trim() || typeof global.fetch !== 'function') {
      return Promise.resolve(null);
    }
    try {
      const base = CLOUD_DB_URL.trim().replace(/\/+$/, '');
      return global.fetch(`${base}/feedbacks.json`)
        .then((res) => (res && res.ok ? res.json() : null))
        .catch(() => null);
    } catch (_err) {
      return Promise.resolve(null);
    }
  }

  function deleteCloudFeedback(fid) {
    if (!CLOUD_DB_URL || !CLOUD_DB_URL.trim() || !fid || typeof global.fetch !== 'function') {
      return Promise.resolve(false);
    }
    try {
      const base = CLOUD_DB_URL.trim().replace(/\/+$/, '');
      return global.fetch(`${base}/feedbacks/${encodeURIComponent(fid)}.json`, {
        method: 'DELETE'
      })
        .then((res) => Boolean(res && res.ok))
        .catch(() => false);
    } catch (_err) {
      return Promise.resolve(false);
    }
  }

  function pruneExpiredFeedback(data, now) {
    const ts = now || Date.now();
    if (!Array.isArray(data.feedbackReports)) {
      data.feedbackReports = [];
      return false;
    }
    const kept = [];
    let changed = false;
    data.feedbackReports.forEach((item) => {
      if (isFeedbackExpired(item, ts)) {
        if (item && item.id) deleteCloudFeedback(item.id);
        changed = true;
      } else {
        kept.push(item);
      }
    });
    if (changed) data.feedbackReports = kept;
    return changed;
  }

  function syncPresenceToCloud(payload) {
    if (!CLOUD_DB_URL || !CLOUD_DB_URL.trim() || !payload || !payload.id || typeof global.fetch !== 'function') {
      return Promise.resolve(false);
    }
    try {
      const base = CLOUD_DB_URL.trim().replace(/\/+$/, '');
      return global.fetch(`${base}/players/${encodeURIComponent(payload.id)}.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true
      })
        .then((res) => Boolean(res && res.ok))
        .catch(() => false);
    } catch (_err) {
      return Promise.resolve(false);
    }
  }

  function syncPlayerToCloud(playerRecord) {
    if (!CLOUD_DB_URL || !CLOUD_DB_URL.trim() || !playerRecord || typeof global.fetch !== 'function') {
      return Promise.resolve(false);
    }
    try {
      const base = CLOUD_DB_URL.trim().replace(/\/+$/, '');
      const body = JSON.stringify(playerRecord);
      const opts = {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body
      };
      if (body.length < 60000) {
        opts.keepalive = true;
      }
      return global.fetch(`${base}/players/${encodeURIComponent(playerRecord.id)}.json`, opts)
        .then((res) => Boolean(res && res.ok))
        .catch(() => false);
    } catch (_err) {
      return Promise.resolve(false);
    }
  }

  function fetchCloudPlayerWithStatus(mobile) {
    if (!CLOUD_DB_URL || !CLOUD_DB_URL.trim() || !mobile || typeof global.fetch !== 'function') {
      return Promise.resolve({ ok: false, record: null });
    }
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    let tid = null;
    try {
      const base = CLOUD_DB_URL.trim().replace(/\/+$/, '');
      const fetchP = global.fetch(`${base}/players/${encodeURIComponent(mobile)}.json`, {
        signal: controller ? controller.signal : undefined
      })
        .then(async (res) => {
          if (!res || !res.ok) return { ok: false, record: null };
          const json = await res.json();
          return {
            ok: true,
            record: json && typeof json === 'object' ? normalizePlayerRecord(mobile, json) : null
          };
        })
        .catch(() => ({ ok: false, record: null }));
      const timeoutP = typeof global.setTimeout === 'function'
        ? new Promise((resolve) => {
          tid = global.setTimeout(() => {
            if (controller) controller.abort();
            resolve({ ok: false, record: null });
          }, 2500);
        })
        : fetchP;
      return Promise.race([fetchP, timeoutP]).finally(() => {
        if (tid !== null && typeof global.clearTimeout === 'function') global.clearTimeout(tid);
      });
    } catch (_err) {
      if (tid !== null) clearTimeout(tid);
      return Promise.resolve({ ok: false, record: null });
    }
  }

  function fetchCloudPlayer(mobile) {
    return fetchCloudPlayerWithStatus(mobile).then((res) => res.record);
  }

  function fetchCloudPlayers() {
    if (!CLOUD_DB_URL || !CLOUD_DB_URL.trim() || typeof global.fetch !== 'function') {
      return Promise.resolve(null);
    }
    try {
      const base = CLOUD_DB_URL.trim().replace(/\/+$/, '');
      return global.fetch(`${base}/players.json`)
        .then((res) => (res && res.ok ? res.json() : null))
        .catch(() => null);
    } catch (_err) {
      return Promise.resolve(null);
    }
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

    mergeWorkspaceFields(def, parsed);

    if (parsed.playersRegistry && typeof parsed.playersRegistry === 'object') {
      Object.keys(parsed.playersRegistry).forEach((pid) => {
        const rec = normalizePlayerRecord(pid, parsed.playersRegistry[pid]);
        if (rec) {
          def.playersRegistry[rec.id] = rec;
        }
      });
    }

    if (Array.isArray(parsed.feedbackReports)) {
      def.feedbackReports = parsed.feedbackReports
        .map((f) => normalizeFeedbackReport(f))
        .filter(Boolean)
        .slice(0, 100);
    }

    if (parsed.activePlayer && typeof parsed.activePlayer === 'object') {
      const cleanMobile = sanitizeMobile(parsed.activePlayer.mobile || parsed.activePlayer.id);
      const rawName = typeof parsed.activePlayer.name === 'string'
        ? parsed.activePlayer.name.replace(/[<>]/g, '').trim().slice(0, 24)
        : '';
      if (cleanMobile && rawName) {
        const regTs = Number(parsed.activePlayer.registeredAt) || Date.now();
        const cycleTs = Number(parsed.activePlayer.cycleStartedAt) || regTs;
        def.activePlayer = {
          id: cleanMobile,
          name: rawName,
          mobile: cleanMobile,
          avatarId: sanitizeAvatarId(parsed.activePlayer.avatarId),
          cycleStartedAt: cycleTs,
          registeredAt: regTs,
          lastActiveAt: Number(parsed.activePlayer.lastActiveAt) || Date.now()
        };
        if (!def.playersRegistry[cleanMobile]) {
          def.playersRegistry[cleanMobile] = createPlayerRecord(rawName, cleanMobile, regTs, def.activePlayer.avatarId);
          def.playersRegistry[cleanMobile].cycleStartedAt = cycleTs;
          def.playersRegistry[cleanMobile].profileData = extractWorkspaceSnapshot(def);
        }
      }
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
        const merged = deepMergeDefaults(JSON.parse(raw));
        const now = Date.now();
        const pExpired = pruneExpiredPlayers(merged, now);
        const fExpired = pruneExpiredFeedback(merged, now);
        if (pExpired || fExpired) {
          saveData(merged);
        }
        return merged;
      } catch (_err) {
        const fallback = createDefaultData();
        saveData(fallback);
        return fallback;
      }
    }
    if (!memoryFallback) {
      memoryFallback = createDefaultData();
    } else {
      const now = Date.now();
      if (pruneExpiredPlayers(memoryFallback, now) || pruneExpiredFeedback(memoryFallback, now)) {
        saveData(memoryFallback);
      }
    }
    return memoryFallback;
  }

  function saveData(data) {
    if (data && data.activePlayer && data.activePlayer.id && data.playersRegistry) {
      const pid = data.activePlayer.id;
      if (data.playersRegistry[pid]) {
        data.playersRegistry[pid].profileData = extractWorkspaceSnapshot(data);
      }
    }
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
    AVATARS: AVATARS_CATALOG,
    getAvatarMeta,
    isNewUser: isNewUserRecord,
    isPlayerOnline: isOnlinePlayerRecord,
    compareAdminPlayers,
    DATA_RETENTION_MS,
    NEW_USER_MS,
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
      if (data.activePlayer && data.playersRegistry && data.playersRegistry[data.activePlayer.id]) {
        data.activePlayer.name = next.playerName;
        data.playersRegistry[data.activePlayer.id].name = next.playerName;
        data.playersRegistry[data.activePlayer.id].lastActiveAt = Date.now();
      }
      saveData(data);
      if (data.activePlayer && data.playersRegistry[data.activePlayer.id]) {
        syncPlayerToCloud(data.playersRegistry[data.activePlayer.id]);
      }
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
    unlockArcherySkin(skinId, cost) {
      const data = loadData();
      if (!data.archeryGarage) data.archeryGarage = { unlockedSkins: ['classic-bow'], selectedSkin: 'classic-bow' };
      if (data.archeryGarage.unlockedSkins.includes(skinId)) {
        data.archeryGarage.selectedSkin = skinId;
        saveData(data);
        return { ok: true, coins: data.stats.cumulative.virtualCoins };
      }
      if (data.stats.cumulative.virtualCoins < cost) {
        return { ok: false, coins: data.stats.cumulative.virtualCoins };
      }
      data.stats.cumulative.virtualCoins -= cost;
      data.archeryGarage.unlockedSkins.push(skinId);
      data.archeryGarage.selectedSkin = skinId;
      saveData(data);
      return { ok: true, coins: data.stats.cumulative.virtualCoins };
    },
    selectArcherySkin(skinId) {
      const data = loadData();
      if (data.archeryGarage && data.archeryGarage.unlockedSkins.includes(skinId)) {
        data.archeryGarage.selectedSkin = skinId;
        saveData(data);
        return true;
      }
      return false;
    },
    getSavedLudo() {
      const data = loadData();
      return data.savedLudo || null;
    },
    saveLudoState(state) {
      const data = loadData();
      data.savedLudo = state ? cloneJson(state) : null;
      saveData(data);
    },
    clearSavedLudo() {
      const data = loadData();
      data.savedLudo = null;
      saveData(data);
    },
    isWinBasedGame(gameId) {
      return ['tic-tac-toe', 'rock-paper-scissors', 'memory', 'air-hockey', 'minesweeper', 'ludo'].includes(gameId);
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
        case 'air-hockey':
          return `Wins: ${hs['air-hockey'].wins} | High: ${Math.max(hs['air-hockey'].easy, hs['air-hockey'].medium, hs['air-hockey'].hard)}`;
        case 'minesweeper': {
          const times = ['easyBest', 'mediumBest', 'hardBest']
            .map((k) => hs.minesweeper[k])
            .filter((t) => typeof t === 'number');
          return times.length ? `Wins: ${hs.minesweeper.wins} (${Math.min(...times)}s)` : `Wins: ${hs.minesweeper.wins}`;
        }
        case 'archery-master':
          return `Best: ${Math.max(hs['archery-master'].practice, hs['archery-master'].classic, hs['archery-master'].time, hs['archery-master'].moving, hs['archery-master'].level)}`;
        case 'stack-tower':
          return `Best: ${Math.max(hs['stack-tower'].classic, hs['stack-tower'].time, hs['stack-tower'].precision, hs['stack-tower'].relax)} (${hs['stack-tower'].bestHeight} blks)`;
        case 'ludo':
          return `Wins: ${hs.ludo.wins} (${hs.ludo.captures} captures)`;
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

      if (data.activePlayer && data.activePlayer.id && data.playersRegistry && data.playersRegistry[data.activePlayer.id]?.blocked) {
        data.activePlayer = null;
        resetWorkspaceToFresh(data, 'Player 1');
        saveData(data);
        return { data, newlyUnlocked: [], blocked: true };
      }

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
      } else if (entry.gameId === 'air-hockey') {
        const diffKey = ['easy', 'medium', 'hard'].includes(diff) ? diff : 'medium';
        if (entry.outcome === 'win') data.highScores['air-hockey'].wins += 1;
        if (s > (data.highScores['air-hockey'][diffKey] || 0)) data.highScores['air-hockey'][diffKey] = s;
        const goalDiff = Math.max(0, Number(entry.goalDiff) || 0);
        if (goalDiff > data.highScores['air-hockey'].bestGoalDiff) data.highScores['air-hockey'].bestGoalDiff = goalDiff;
        if (entry.cleanSheet) data.stats.cumulative.airHockeyCleanSheets += 1;
      } else if (entry.gameId === 'minesweeper') {
        if (entry.outcome === 'win') {
          data.highScores.minesweeper.wins += 1;
          data.stats.cumulative.minesweeperWins += 1;
          const t = Math.max(1, Number(entry.durationSec) || 0);
          if (diff === 'easy' && (data.highScores.minesweeper.easyBest === null || t < data.highScores.minesweeper.easyBest)) {
            data.highScores.minesweeper.easyBest = t;
          } else if (diff === 'medium' && (data.highScores.minesweeper.mediumBest === null || t < data.highScores.minesweeper.mediumBest)) {
            data.highScores.minesweeper.mediumBest = t;
          } else if (diff === 'hard' && (data.highScores.minesweeper.hardBest === null || t < data.highScores.minesweeper.hardBest)) {
            data.highScores.minesweeper.hardBest = t;
          } else if (diff === 'custom') {
            data.highScores.minesweeper.customWins += 1;
          }
        }
      } else if (entry.gameId === 'archery-master') {
        const mode = ['practice', 'classic', 'time', 'moving', 'level'].includes(entry.mode || diff) ? (entry.mode || diff) : 'classic';
        if (s > (data.highScores['archery-master'][mode] || 0)) data.highScores['archery-master'][mode] = s;
        const lv = Math.max(0, Number(entry.levelReached) || 0);
        if (lv > data.highScores['archery-master'].maxLevel) data.highScores['archery-master'].maxLevel = lv;
        const streak = Math.max(0, Number(entry.bestBullseyeStreak) || 0);
        if (streak > data.highScores['archery-master'].bestStreak) data.highScores['archery-master'].bestStreak = streak;
        data.stats.cumulative.archeryBullseyes += Math.max(0, Number(entry.bullseyes) || 0);
      } else if (entry.gameId === 'stack-tower') {
        const mode = ['classic', 'time', 'precision', 'relax'].includes(entry.mode || diff) ? (entry.mode || diff) : 'classic';
        if (s > (data.highScores['stack-tower'][mode] || 0)) data.highScores['stack-tower'][mode] = s;
        const h = Math.max(0, Number(entry.height) || 0);
        if (h > data.highScores['stack-tower'].bestHeight) data.highScores['stack-tower'].bestHeight = h;
        if (h > (data.stats.cumulative.towerMaxHeight || 0)) data.stats.cumulative.towerMaxHeight = h;
      } else if (entry.gameId === 'ludo') {
        if (entry.outcome === 'win') data.highScores.ludo.wins += 1;
        data.highScores.ludo.completed += 1;
        const caps = Math.max(0, Number(entry.captures) || 0);
        data.highScores.ludo.captures += caps;
        data.stats.cumulative.ludoCaptures += caps;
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

      if (data.activePlayer && data.activePlayer.id) {
        const pid = data.activePlayer.id;
        let rec = data.playersRegistry[pid];
        if (!rec) {
          rec = createPlayerRecord(data.activePlayer.name, pid, data.activePlayer.registeredAt || now);
          data.playersRegistry[pid] = rec;
        }
        rec.name = data.activePlayer.name || rec.name;
        rec.lastActiveAt = now;
        rec.isOnline = true;
        rec.lastHeartbeatAt = now;
        data.activePlayer.lastActiveAt = now;
        rec.totalPlayed = (rec.totalPlayed || 0) + 1;
        if (entry.outcome === 'win') rec.totalWins = (rec.totalWins || 0) + 1;
        else if (entry.outcome === 'loss') rec.totalLosses = (rec.totalLosses || 0) + 1;
        else if (entry.outcome === 'draw') rec.totalDraws = (rec.totalDraws || 0) + 1;

        const numericScore = Math.max(0, Number(entry.score) || 0);
        if (numericScore > 0) {
          rec.totalScore = (rec.totalScore || 0) + numericScore;
          rec.gameBestScores[entry.gameId] = Math.max(rec.gameBestScores[entry.gameId] || 0, numericScore);
        } else if (entry.outcome === 'win') {
          rec.totalScore = (rec.totalScore || 0) + 10;
        }

        const existingGs = rec.gameScores[entry.gameId] || {
          title: gameTitle,
          played: 0,
          wins: 0,
          totalPoints: 0,
          bestScore: 0,
          bestLabel: '--'
        };
        existingGs.title = gameTitle;
        existingGs.played = (existingGs.played || 0) + 1;
        existingGs.wins = (existingGs.wins || 0) + (entry.outcome === 'win' ? 1 : 0);
        existingGs.totalPoints = (existingGs.totalPoints || 0) + numericScore;
        if (numericScore >= (existingGs.bestScore || 0)) {
          existingGs.bestScore = Math.max(existingGs.bestScore || 0, numericScore);
          existingGs.bestLabel = entry.scoreLabel || (numericScore > 0 ? `${numericScore} pts` : (entry.outcome === 'win' ? `${existingGs.wins} Wins` : existingGs.bestLabel));
        } else if (existingGs.bestLabel === '--' && entry.scoreLabel) {
          existingGs.bestLabel = entry.scoreLabel;
        }
        rec.gameScores[entry.gameId] = existingGs;

        const sessionLabel = entry.scoreLabel || (numericScore > 0 ? `${numericScore} pts` : (entry.outcome === 'win' ? 'Won' : 'Completed'));
        rec.recentGames = [
          {
            gameId: entry.gameId,
            title: gameTitle,
            difficulty: diff,
            outcome: entry.outcome || 'played',
            scoreLabel: sessionLabel,
            score: numericScore,
            timestamp: now
          },
          ...(Array.isArray(rec.recentGames) ? rec.recentGames : [])
        ].slice(0, 5);
      }

      saveData(data);

      if (data.activePlayer && data.playersRegistry && data.playersRegistry[data.activePlayer.id]) {
        syncPlayerToCloud(data.playersRegistry[data.activePlayer.id]);
      }

      let newlyUnlocked = [];
      if (global.GameZone && global.GameZone.Achievements) {
        newlyUnlocked = global.GameZone.Achievements.evaluate(data, entry);
      }

      return { data, newlyUnlocked };
    },
    isCloudConfigured() {
      return Boolean(CLOUD_DB_URL && CLOUD_DB_URL.trim());
    },
    getActivePlayer() {
      return loadData().activePlayer;
    },
    registerPlayer(name, mobile, remoteHintRecord) {
      const cleanName = typeof name === 'string' ? name.replace(/[<>]/g, '').trim().slice(0, 24) : '';
      if (cleanName.length < 2) {
        return { ok: false, error: 'Please enter a valid player name (at least 2 characters).' };
      }
      const cleanMobile = sanitizeMobile(mobile);
      if (!cleanMobile) {
        return { ok: false, error: 'Please enter a valid 10-digit mobile number (digits only).' };
      }
      const data = loadData();
      const now = Date.now();
      pruneExpiredPlayers(data, now);

      if (data.activePlayer && data.activePlayer.id && data.playersRegistry[data.activePlayer.id]) {
        data.playersRegistry[data.activePlayer.id].profileData = extractWorkspaceSnapshot(data);
      }

      const localRec = data.playersRegistry[cleanMobile] || null;
      const remoteRec = remoteHintRecord ? normalizePlayerRecord(cleanMobile, remoteHintRecord) : null;
      let record = null;

      if (localRec && remoteRec) {
        const useRemoteBlock = (remoteRec.blockUpdatedAt || 0) >= (localRec.blockUpdatedAt || 0);
        const keepRemoteState = (remoteRec.lastActiveAt || 0) >= (localRec.lastActiveAt || 0) || (remoteRec.totalPlayed || 0) > (localRec.totalPlayed || 0);
        record = keepRemoteState ? remoteRec : localRec;
        record.blocked = useRemoteBlock ? Boolean(remoteRec.blocked) : Boolean(localRec.blocked);
        record.blockedAt = useRemoteBlock ? remoteRec.blockedAt : localRec.blockedAt;
        record.blockUpdatedAt = Math.max(localRec.blockUpdatedAt || 0, remoteRec.blockUpdatedAt || 0);
      } else {
        record = remoteRec || localRec;
      }

      if (record && record.blocked) {
        record.isOnline = false;
        record.lastHeartbeatAt = now;
        data.playersRegistry[cleanMobile] = record;
        if (data.activePlayer && data.activePlayer.id === cleanMobile) {
          data.activePlayer = null;
          resetWorkspaceToFresh(data, 'Player 1');
        }
        saveData(data);
        return {
          ok: false,
          blocked: true,
          error: 'This mobile number is blocked by Admin. Please enter another mobile number.'
        };
      }

      let restored = false;
      let canonicalName = cleanName;
      if (!record) {
        resetWorkspaceToFresh(data, cleanName);
        record = createPlayerRecord(cleanName, cleanMobile, now);
        record.profileData = extractWorkspaceSnapshot(data);
      } else if (isRecordExpired(record, now)) {
        canonicalName = sanitizeName(record.name || cleanName);
        resetPlayerCycleRecord(record, now);
        resetWorkspaceToFresh(data, canonicalName);
        record.name = canonicalName;
        record.lastActiveAt = now;
        data.settings.playerName = canonicalName;
        record.profileData = extractWorkspaceSnapshot(data);
      } else {
        restored = true;
        canonicalName = sanitizeName(record.name || cleanName);
        if (record.profileData) {
          applyWorkspaceSnapshot(data, record.profileData, true);
        }
        record.name = canonicalName;
        record.lastActiveAt = now;
        data.settings.playerName = canonicalName;
        record.profileData = extractWorkspaceSnapshot(data);
      }

      record.isOnline = true;
      record.lastHeartbeatAt = now;
      data.playersRegistry[cleanMobile] = record;
      data.activePlayer = {
        id: cleanMobile,
        name: canonicalName,
        mobile: cleanMobile,
        avatarId: sanitizeAvatarId(record.avatarId),
        cycleStartedAt: record.cycleStartedAt,
        registeredAt: record.registeredAt,
        lastActiveAt: now
      };
      saveData(data);
      syncPlayerToCloud(record);
      return { ok: true, restored, player: data.activePlayer, record };
    },
    updatePlayerProfile(updates, remoteConflictRecord) {
      const data = loadData();
      const ap = data.activePlayer;
      if (!ap || !ap.id) {
        return { ok: false, error: 'No active player logged in.' };
      }
      const cleanName = typeof updates?.name === 'string'
        ? updates.name.replace(/[<>]/g, '').trim().slice(0, 24)
        : ap.name;
      if (cleanName.length < 2) {
        return { ok: false, error: 'Please enter a valid player name (at least 2 characters).' };
      }
      const cleanMobile = sanitizeMobile(updates?.mobile !== undefined ? updates.mobile : ap.mobile);
      if (!cleanMobile) {
        return { ok: false, error: 'Please enter a valid 10-digit mobile number (digits only).' };
      }
      const cleanAvatar = sanitizeAvatarId(updates?.avatarId || ap.avatarId);
      const now = Date.now();
      const oldMobile = ap.id;
      let rec = data.playersRegistry[oldMobile] || createPlayerRecord(ap.name, oldMobile, ap.registeredAt || now, ap.avatarId);
      rec.profileData = extractWorkspaceSnapshot(data);

      if (cleanMobile !== oldMobile) {
        const existingLocal = data.playersRegistry[cleanMobile];
        const existingRemote = remoteConflictRecord ? normalizePlayerRecord(cleanMobile, remoteConflictRecord) : null;
        const targetRec = existingRemote || existingLocal;
        if (targetRec && targetRec.blocked) {
          return { ok: false, error: 'That mobile number is blocked by Admin.' };
        }
        if (targetRec) {
          return { ok: false, error: 'That mobile number already belongs to another player.' };
        }
        delete data.playersRegistry[oldMobile];
        deleteCloudPlayer(oldMobile);
      }

      rec.id = cleanMobile;
      rec.mobile = cleanMobile;
      rec.name = cleanName;
      rec.avatarId = cleanAvatar;
      rec.lastActiveAt = now;
      rec.isOnline = true;
      rec.lastHeartbeatAt = now;
      data.settings.playerName = cleanName;
      rec.profileData = extractWorkspaceSnapshot(data);

      data.playersRegistry[cleanMobile] = rec;
      data.activePlayer = {
        id: cleanMobile,
        name: cleanName,
        mobile: cleanMobile,
        avatarId: cleanAvatar,
        cycleStartedAt: rec.cycleStartedAt,
        registeredAt: rec.registeredAt,
        lastActiveAt: now
      };
      saveData(data);
      syncPlayerToCloud(rec);
      return { ok: true, player: data.activePlayer, record: rec };
    },
    async updatePlayerProfileAsync(updates) {
      const data = loadData();
      const ap = data.activePlayer;
      if (!ap || !ap.id) {
        return { ok: false, error: 'No active player logged in.' };
      }
      const cleanMobile = sanitizeMobile(updates?.mobile !== undefined ? updates.mobile : ap.mobile);
      let conflictRec = null;
      if (cleanMobile && cleanMobile !== ap.id && this.isCloudConfigured() && typeof global.fetch === 'function') {
        conflictRec = await fetchCloudPlayer(cleanMobile);
      }
      return this.updatePlayerProfile(updates, conflictRec);
    },
    async registerPlayerAsync(name, mobile) {
      const cleanMobile = sanitizeMobile(mobile);
      let remoteRec = null;
      let cloudMissing = false;
      if (cleanMobile && this.isCloudConfigured() && typeof global.fetch === 'function') {
        const res = await fetchCloudPlayerWithStatus(cleanMobile);
        if (res.ok) {
          remoteRec = res.record;
          if (!remoteRec) cloudMissing = true;
        }
      }
      if (cloudMissing && cleanMobile) {
        // Cloud confirmed missing (new or deleted by Admin): clear any stale local record first
        const data = loadData();
        if (data.playersRegistry && data.playersRegistry[cleanMobile]) {
          delete data.playersRegistry[cleanMobile];
          if (data.activePlayer && data.activePlayer.id === cleanMobile) {
            data.activePlayer = null;
            resetWorkspaceToFresh(data, 'Player 1');
          }
          saveData(data);
        }
      }
      const regRes = this.registerPlayer(name, mobile, remoteRec);
      if (regRes && regRes.ok && regRes.record && this.isCloudConfigured() && typeof global.fetch === 'function') {
        await Promise.race([
          syncPlayerToCloud(regRes.record),
          new Promise((resolve) => setTimeout(() => resolve(false), 1500))
        ]);
      }
      return regRes;
    },
    async checkActivePlayerStatus() {
      const data = loadData();
      const ap = data.activePlayer;
      if (!ap || !ap.id) return { ok: true, active: null };
      const localRec = data.playersRegistry && data.playersRegistry[ap.id];
      if (localRec && localRec.blocked) {
        data.activePlayer = null;
        resetWorkspaceToFresh(data, 'Player 1');
        saveData(data);
        return { ok: false, blocked: true };
      }
      if (!this.isCloudConfigured() || typeof global.fetch !== 'function') {
        return { ok: true, active: ap };
      }
      const cloudRes = await fetchCloudPlayerWithStatus(ap.id);
      if (cloudRes.ok && !cloudRes.record) {
        // Admin deleted this account from cloud: wipe local data so next login starts clean
        if (data.playersRegistry && data.playersRegistry[ap.id]) {
          delete data.playersRegistry[ap.id];
        }
        data.activePlayer = null;
        resetWorkspaceToFresh(data, 'Player 1');
        saveData(data);
        return { ok: false, deleted: true };
      }
      const remote = cloudRes.record;
      if (remote) {
        const localBlockTime = localRec ? (localRec.blockUpdatedAt || 0) : 0;
        const remoteBlockTime = remote.blockUpdatedAt || 0;
        const isBlocked = remoteBlockTime >= localBlockTime ? Boolean(remote.blocked) : Boolean(localRec && localRec.blocked);
        if (isBlocked) {
          if (!data.playersRegistry) data.playersRegistry = {};
          data.playersRegistry[ap.id] = remote;
          data.activePlayer = null;
          resetWorkspaceToFresh(data, 'Player 1');
          saveData(data);
          return { ok: false, blocked: true };
        }
        if ((remote.lastActiveAt || 0) > (ap.lastActiveAt || 0) || remote.name !== ap.name || remote.avatarId !== ap.avatarId) {
          ap.name = sanitizeName(remote.name || ap.name);
          ap.avatarId = sanitizeAvatarId(remote.avatarId || ap.avatarId);
          ap.lastActiveAt = Math.max(ap.lastActiveAt || 0, remote.lastActiveAt || 0);
          data.settings.playerName = ap.name;
          if (!data.playersRegistry) data.playersRegistry = {};
          data.playersRegistry[ap.id] = remote;
          saveData(data);
        }
      }
      return { ok: true, active: loadData().activePlayer };
    },
    async setPlayerBlocked(mobile, shouldBlock, fallbackSnapshot) {
      const cleanMobile = sanitizeMobile(mobile);
      if (!cleanMobile) return { ok: false, error: 'Invalid mobile number' };
      const data = loadData();
      const now = Date.now();
      let rec = data.playersRegistry[cleanMobile];
      if (!rec && fallbackSnapshot) {
        rec = normalizePlayerRecord(cleanMobile, fallbackSnapshot);
      }
      if (!rec) return { ok: false, error: 'Player not found' };
      rec.blocked = Boolean(shouldBlock);
      rec.blockedAt = rec.blocked ? now : null;
      rec.blockUpdatedAt = now;
      data.playersRegistry[cleanMobile] = rec;
      if (rec.blocked && data.activePlayer && data.activePlayer.id === cleanMobile) {
        data.activePlayer = null;
        resetWorkspaceToFresh(data, 'Player 1');
      }
      saveData(data);
      const synced = await syncPlayerToCloud(rec);
      return { ok: true, blocked: rec.blocked, synced, record: rec };
    },
    async deletePlayer(mobile) {
      const cleanMobile = sanitizeMobile(mobile);
      if (!cleanMobile) return { ok: false, error: 'Invalid mobile number' };
      const data = loadData();
      if (data.playersRegistry && data.playersRegistry[cleanMobile]) {
        delete data.playersRegistry[cleanMobile];
      }
      if (data.activePlayer && data.activePlayer.id === cleanMobile) {
        data.activePlayer = null;
        resetWorkspaceToFresh(data, 'Player 1');
      }
      saveData(data);
      const deletedCloud = await deleteCloudPlayer(cleanMobile);
      return { ok: true, mobile: cleanMobile, deletedCloud };
    },
    setPlayerPresence(online) {
      const data = loadData();
      const ap = data.activePlayer;
      if (!ap || !ap.id) return Promise.resolve(false);
      const now = Date.now();
      const rec = data.playersRegistry && data.playersRegistry[ap.id];
      const nextOnline = Boolean(online) && !(rec && rec.blocked);
      if (rec) {
        rec.isOnline = nextOnline;
        rec.lastHeartbeatAt = now;
        saveData(data);
      }
      return syncPresenceToCloud({
        id: ap.id,
        name: ap.name,
        mobile: ap.mobile,
        isOnline: nextOnline,
        lastHeartbeatAt: now
      });
    },
    switchPlayer() {
      const data = loadData();
      const prevAp = data.activePlayer;
      const now = Date.now();
      if (prevAp && prevAp.id && data.playersRegistry[prevAp.id]) {
        data.playersRegistry[prevAp.id].profileData = extractWorkspaceSnapshot(data);
        data.playersRegistry[prevAp.id].lastActiveAt = now;
        data.playersRegistry[prevAp.id].isOnline = false;
        data.playersRegistry[prevAp.id].lastHeartbeatAt = now;
        syncPresenceToCloud({
          id: prevAp.id,
          name: data.playersRegistry[prevAp.id].name,
          mobile: prevAp.mobile,
          isOnline: false,
          lastHeartbeatAt: now
        });
      }
      data.activePlayer = null;
      resetWorkspaceToFresh(data, 'Player 1');
      saveData(data);
      return true;
    },
    async switchPlayerAsync() {
      const data = loadData();
      const prevAp = data.activePlayer;
      const now = Date.now();
      let syncPromise = Promise.resolve(false);
      if (prevAp && prevAp.id && data.playersRegistry[prevAp.id]) {
        data.playersRegistry[prevAp.id].profileData = extractWorkspaceSnapshot(data);
        data.playersRegistry[prevAp.id].lastActiveAt = now;
        data.playersRegistry[prevAp.id].isOnline = false;
        data.playersRegistry[prevAp.id].lastHeartbeatAt = now;
        syncPromise = syncPresenceToCloud({
          id: prevAp.id,
          name: data.playersRegistry[prevAp.id].name,
          mobile: prevAp.mobile,
          isOnline: false,
          lastHeartbeatAt: now
        });
      }
      data.activePlayer = null;
      resetWorkspaceToFresh(data, 'Player 1');
      saveData(data);
      await Promise.race([
        syncPromise,
        new Promise((resolve) => setTimeout(() => resolve(false), 1500))
      ]);
      return true;
    },
    getAllPlayers() {
      const data = loadData();
      const now = Date.now();
      let changed = false;
      const list = Object.values(data.playersRegistry || {}).map((rec) => {
        if (isRecordExpired(rec, now)) {
          resetPlayerCycleRecord(rec, now);
          syncPlayerToCloud(rec);
          changed = true;
        }
        return rec;
      });
      if (changed) saveData(data);
      return list.sort((a, b) => compareAdminPlayers(a, b, now));
    },
    async fetchAllPlayersWithCloud() {
      const now = Date.now();
      const localList = this.getAllPlayers();
      if (!this.isCloudConfigured()) {
        return { players: localList, source: 'local' };
      }
      const cloudMap = await fetchCloudPlayers();
      if (!cloudMap || typeof cloudMap !== 'object') {
        return { players: localList, source: 'local' };
      }
      const merged = {};
      localList.forEach((p) => {
        merged[p.id] = p;
      });
      Object.keys(cloudMap).forEach((pid) => {
        const remote = normalizePlayerRecord(pid, cloudMap[pid]);
        if (!remote) return;
        if (isRecordExpired(remote, now)) {
          resetPlayerCycleRecord(remote, now);
          syncPlayerToCloud(remote);
        }
        const local = merged[remote.id];
        if (!local) {
          merged[remote.id] = remote;
        } else {
          const keepRemoteMeta = (remote.lastActiveAt || 0) >= (local.lastActiveAt || 0);
          const useRemoteBlock = (remote.blockUpdatedAt || 0) >= (local.blockUpdatedAt || 0);
          const mergedBest = Object.assign({}, local.gameBestScores);
          Object.keys(remote.gameBestScores || {}).forEach((gid) => {
            mergedBest[gid] = Math.max(mergedBest[gid] || 0, remote.gameBestScores[gid] || 0);
          });
          const mergedGameScores = Object.assign({}, local.gameScores);
          Object.keys(remote.gameScores || {}).forEach((gid) => {
            const rGs = remote.gameScores[gid];
            const lGs = mergedGameScores[gid];
            if (!lGs) {
              mergedGameScores[gid] = rGs;
            } else {
              const useRemoteLabel = (rGs.bestScore || 0) >= (lGs.bestScore || 0);
              mergedGameScores[gid] = {
                title: rGs.title || lGs.title || gid,
                played: Math.max(lGs.played || 0, rGs.played || 0),
                wins: Math.max(lGs.wins || 0, rGs.wins || 0),
                totalPoints: Math.max(lGs.totalPoints || 0, rGs.totalPoints || 0),
                bestScore: Math.max(lGs.bestScore || 0, rGs.bestScore || 0),
                bestLabel: useRemoteLabel ? (rGs.bestLabel || lGs.bestLabel) : (lGs.bestLabel || rGs.bestLabel)
              };
            }
          });
          const useRemoteHb = (Number(remote.lastHeartbeatAt) || 0) >= (Number(local.lastHeartbeatAt) || 0);
          merged[remote.id] = {
            id: remote.id,
            name: keepRemoteMeta ? remote.name : local.name,
            mobile: remote.mobile,
            avatarId: sanitizeAvatarId(keepRemoteMeta ? remote.avatarId : local.avatarId),
            blocked: useRemoteBlock ? Boolean(remote.blocked) : Boolean(local.blocked),
            blockedAt: useRemoteBlock ? remote.blockedAt : local.blockedAt,
            blockUpdatedAt: Math.max(local.blockUpdatedAt || 0, remote.blockUpdatedAt || 0),
            isOnline: useRemoteHb ? Boolean(remote.isOnline) : Boolean(local.isOnline),
            lastHeartbeatAt: Math.max(Number(local.lastHeartbeatAt) || 0, Number(remote.lastHeartbeatAt) || 0),
            totalPlayed: Math.max(local.totalPlayed || 0, remote.totalPlayed || 0),
            totalWins: Math.max(local.totalWins || 0, remote.totalWins || 0),
            totalLosses: Math.max(local.totalLosses || 0, remote.totalLosses || 0),
            totalDraws: Math.max(local.totalDraws || 0, remote.totalDraws || 0),
            totalScore: Math.max(local.totalScore || 0, remote.totalScore || 0),
            gameBestScores: mergedBest,
            gameScores: mergedGameScores,
            recentGames: mergeRecentGamesLists(local.recentGames, remote.recentGames),
            cycleStartedAt: Math.max(local.cycleStartedAt || local.registeredAt, remote.cycleStartedAt || remote.registeredAt),
            registeredAt: Math.min(local.registeredAt || remote.registeredAt, remote.registeredAt || local.registeredAt),
            lastActiveAt: Math.max(local.lastActiveAt || 0, remote.lastActiveAt || 0)
          };
        }
      });
      return {
        players: Object.values(merged).sort((a, b) => compareAdminPlayers(a, b, now)),
        source: 'cloud'
      };
    },
    getGameLeaderboard(gameId, playersInput) {
      const players = Array.isArray(playersInput) ? playersInput : this.getAllPlayers();
      const isWinMode = this.isWinBasedGame(gameId);
      const rows = [];

      players.forEach((p) => {
        if (!p || p.blocked || !p.gameScores || !p.gameScores[gameId]) return;
        const gs = p.gameScores[gameId];
        const played = Math.max(0, Number(gs.played) || 0);
        const wins = Math.max(0, Number(gs.wins) || 0);
        const totalPoints = Math.max(0, Number(gs.totalPoints) || 0);
        const bestScore = Math.max(0, Number(gs.bestScore) || 0);
        if (played === 0 && wins === 0 && totalPoints === 0 && bestScore === 0) return;

        const primaryScore = isWinMode ? wins : totalPoints;
        rows.push({
          id: p.id,
          name: p.name || 'Player',
          avatarId: sanitizeAvatarId(p.avatarId),
          gameId,
          isWinMode,
          played,
          wins,
          totalPoints,
          bestScore,
          primaryScore,
          scoreDisplay: isWinMode ? `${wins} Win${wins === 1 ? '' : 's'}` : `${totalPoints} pts`,
          lastActiveAt: Number(p.lastActiveAt) || 0
        });
      });

      rows.sort((a, b) => {
        if (b.primaryScore !== a.primaryScore) return b.primaryScore - a.primaryScore;
        if (b.wins !== a.wins) return b.wins - a.wins;
        if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
        if (b.played !== a.played) return b.played - a.played;
        return (a.lastActiveAt || 0) - (b.lastActiveAt || 0);
      });

      return rows.slice(0, 10);
    },
    syncFeedbackNow(entry) {
      return syncFeedbackToCloud(entry);
    },
    recordSupportReport(report) {
      const data = loadData();
      const now = Date.now();
      pruneExpiredFeedback(data, now);
      const ap = data.activePlayer;
      const entry = normalizeFeedbackReport({
        id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
        kind: report && report.kind === 'bug' ? 'bug' : 'feedback',
        name: (report && report.name) || (ap && ap.name) || (data.settings && data.settings.playerName) || 'Player',
        mobile: (report && report.mobile) || (ap && ap.mobile) || '',
        email: (report && report.email) || '',
        rating: report && report.rating,
        message: report && report.message,
        status: (report && report.status) || 'Submitted',
        timestamp: now
      });
      if (!entry) return null;
      data.feedbackReports = [entry, ...(Array.isArray(data.feedbackReports) ? data.feedbackReports : [])].slice(0, 100);
      saveData(data);
      syncFeedbackToCloud(entry);
      return entry;
    },
    getFeedbackReports() {
      const data = loadData();
      const now = Date.now();
      return (data.feedbackReports || [])
        .filter((item) => !isFeedbackExpired(item, now))
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    },
    async fetchAllFeedbackWithCloud() {
      const now = Date.now();
      const localList = this.getFeedbackReports();
      if (!this.isCloudConfigured()) {
        return { items: localList, source: 'local' };
      }
      const cloudMap = await fetchCloudFeedbacks();
      if (!cloudMap || typeof cloudMap !== 'object') {
        return { items: localList, source: 'local' };
      }
      const merged = {};
      localList.forEach((item) => {
        merged[item.id] = item;
      });
      Object.keys(cloudMap).forEach((fid) => {
        const normalized = normalizeFeedbackReport(cloudMap[fid], fid);
        if (!normalized) return;
        if (isFeedbackExpired(normalized, now)) {
          deleteCloudFeedback(normalized.id);
          return;
        }
        merged[normalized.id] = normalized;
      });
      return {
        items: Object.values(merged).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)),
        source: 'cloud'
      };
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
