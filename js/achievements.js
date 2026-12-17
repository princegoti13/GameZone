/**
 * GameZone — Achievement Badges Definitions & Evaluation Engine (41 Badges)
 */
(function (global) {
  'use strict';

  const ACHIEVEMENTS_LIST = [
    { id: 'first_game', title: 'First Game', icon: '🎮', description: 'Play your very first game on GameZone.' },
    { id: 'first_victory', title: 'First Victory', icon: '🏆', description: 'Win your first match or round in any game.' },
    { id: 'snake_master', title: 'Snake Master', icon: '🐍', description: 'Score 100 or more points in a single Snake game.' },
    { id: 'memory_champion', title: 'Memory Champion', icon: '🧠', description: 'Complete Memory Card Matching on Medium or Hard difficulty.' },
    { id: 'fast_fingers', title: 'Fast Fingers', icon: '⚡', description: 'Hit 15+ moles with at least 75% accuracy in Whack-a-Mole.' },
    { id: 'ttt_champion', title: 'Tic Tac Toe Champion', icon: '❌', description: 'Defeat the Computer on Medium or Hard difficulty.' },
    { id: 'rps_champion', title: 'RPS Strategist', icon: '✊', description: 'Win a Best of 3 or Best of 5 match in Rock Paper Scissors.' },
    { id: 'play_50_games', title: 'Play 50 Games', icon: '🔥', description: 'Reach 50 total games played across GameZone.' },
    { id: 'complete_all_five', title: 'Complete All Five Games', icon: '🌟', description: 'Play all five classic launch games in GameZone.' },
    { id: 'brick_master', title: 'Brick Master', icon: '🧱', description: 'Complete five Brick Breaker levels.' },
    { id: 'flying_champion', title: 'Flying Champion', icon: '🐦', description: 'Pass 50 pipes in Flappy Bird.' },
    { id: 'number_master', title: 'Number Master', icon: '🔢', description: 'Reach the 2048 tile in 2048 Puzzle.' },
    { id: 'speed_racer', title: 'Speed Racer', icon: '🏎️', description: 'Travel 5,000 in-game meters in Car Racing.' },
    { id: 'bubble_master', title: 'Bubble Master', icon: '🫧', description: 'Pop 500 bubbles in Bubble Shooter.' },
    { id: 'arcade_legend', title: 'Arcade Legend', icon: '👑', description: 'Play all ten launch+expansion games.' },
    { id: 'gaming_champion', title: 'Gaming Champion', icon: '💎', description: 'Complete 100 game sessions across GameZone.' },
    { id: 'coin_collector', title: 'Coin Collector', icon: '🪙', description: 'Collect 1,000 virtual coins.' },
    // 11 New Achievements for 15-in-1 Expansion
    { id: 'block_master', title: 'Block Master', icon: '🟦', description: 'Clear 100 Tetris lines.' },
    { id: 'tetris_champion', title: 'Tetris Champion', icon: '✨', description: 'Clear four lines simultaneously in Tetris.' },
    { id: 'dino_runner', title: 'Dino Runner', icon: '🦖', description: 'Travel 5,000 in-game meters in Dinosaur Run.' },
    { id: 'fruit_ninja', title: 'Fruit Ninja', icon: '🍉', description: 'Slice 500 fruits in Fruit Slice.' },
    { id: 'combo_king', title: 'Combo King', icon: '⚔️', description: 'Slice five fruits in one swipe.' },
    { id: 'basketball_champion', title: 'Basketball Champion', icon: '🏀', description: 'Score 50 baskets in Basketball Shoot.' },
    { id: 'perfect_shooter', title: 'Perfect Shooter', icon: '🎯', description: 'Score ten consecutive baskets.' },
    { id: 'candy_master', title: 'Candy Master', icon: '🍬', description: 'Complete ten Candy Match levels.' },
    { id: 'sweet_combo', title: 'Sweet Combo', icon: '🍭', description: 'Complete a five-stage candy cascade.' },
    { id: 'ultimate_gamer', title: 'Ultimate Gamer', icon: '🚀', description: 'Play all fifteen games on GameZone.' },
    { id: 'gaming_legend', title: 'Gaming Legend', icon: '🏅', description: 'Complete 500 game sessions across GameZone.' },
    // 13 New Achievements for 20-in-1 Expansion
    { id: 'hockey_champion', title: 'Hockey Champion', icon: '🏒', description: 'Win ten Air Hockey matches.' },
    { id: 'perfect_defense', title: 'Perfect Defense', icon: '🛡️', description: 'Win an Air Hockey match without conceding a goal.' },
    { id: 'mine_expert', title: 'Mine Expert', icon: '💣', description: 'Complete Hard Minesweeper.' },
    { id: 'puzzle_genius', title: 'Puzzle Genius', icon: '🧩', description: 'Complete ten Minesweeper games.' },
    { id: 'archery_champion', title: 'Archery Champion', icon: '🏹', description: 'Hit 100 bullseyes in Archery Master.' },
    { id: 'perfect_aim', title: 'Perfect Aim', icon: '🎪', description: 'Score ten consecutive bullseyes in Archery Master.' },
    { id: 'tower_builder', title: 'Tower Builder', icon: '🏗️', description: 'Stack 50 blocks in Stack Tower.' },
    { id: 'sky_tower', title: 'Sky Tower', icon: '🗼', description: 'Stack 100 blocks in Stack Tower.' },
    { id: 'perfect_stack', title: 'Perfect Stack', icon: '💎', description: 'Place ten consecutive perfect blocks in Stack Tower.' },
    { id: 'ludo_king', title: 'Ludo King', icon: '🎲', description: 'Win ten Ludo matches.' },
    { id: 'token_master', title: 'Token Master', icon: '♟️', description: 'Capture 100 Ludo tokens.' },
    { id: 'ultimate_game_master', title: 'Ultimate Game Master', icon: '🏆', description: 'Play all twenty games on GameZone.' },
    { id: 'gamezone_legend', title: 'GameZone Legend', icon: '⚡', description: 'Complete 1,000 game sessions across GameZone.' }
  ];

  const CLASSIC_FIVE_IDS = ['tic-tac-toe', 'snake', 'memory', 'rock-paper-scissors', 'whack-a-mole'];
  const TEN_SET_IDS = [
    ...CLASSIC_FIVE_IDS,
    'brick-breaker',
    'flappy-bird',
    '2048',
    'car-racing',
    'bubble-shooter'
  ];
  const FIFTEEN_SET_IDS = [
    ...TEN_SET_IDS,
    'tetris',
    'dinosaur-run',
    'fruit-slice',
    'basketball-shoot',
    'candy-match'
  ];

  const Achievements = {
    LIST: ACHIEVEMENTS_LIST,

    evaluate(data, entry = {}) {
      const Storage = global.GameZone.Storage;
      const unlockedNow = [];

      function grant(id) {
        if (Storage.unlockAchievement(id)) {
          const meta = ACHIEVEMENTS_LIST.find((a) => a.id === id);
          if (meta) unlockedNow.push(meta);
        }
      }

      const cum = (data.stats && data.stats.cumulative) || {};

      if (data.stats.totalPlayed >= 1) grant('first_game');
      if (data.stats.totalWins >= 1 || entry.outcome === 'win') grant('first_victory');

      if (entry.gameId === 'snake' && Number(entry.score) >= 100) grant('snake_master');

      if (
        entry.gameId === 'memory' &&
        entry.outcome === 'win' &&
        ['medium', 'hard'].includes(entry.difficulty)
      ) {
        grant('memory_champion');
      }

      if (
        entry.gameId === 'whack-a-mole' &&
        Number(entry.hits) >= 15 &&
        Number(entry.accuracy) >= 75
      ) {
        grant('fast_fingers');
      }

      if (
        entry.gameId === 'tic-tac-toe' &&
        entry.outcome === 'win' &&
        entry.mode === 'pvc' &&
        ['medium', 'hard'].includes(entry.difficulty)
      ) {
        grant('ttt_champion');
      }

      if (
        entry.gameId === 'rock-paper-scissors' &&
        entry.outcome === 'win' &&
        ['bo3', 'bo5'].includes(entry.mode)
      ) {
        grant('rps_champion');
      }

      if (data.stats.totalPlayed >= 50) grant('play_50_games');
      if (data.stats.totalPlayed >= 100) grant('gaming_champion');
      if (data.stats.totalPlayed >= 500) grant('gaming_legend');
      if (data.stats.totalPlayed >= 1000) grant('gamezone_legend');

      const playedMap = data.stats.gamesPlayedByGame || {};
      if (CLASSIC_FIVE_IDS.every((id) => (playedMap[id] || 0) >= 1)) {
        grant('complete_all_five');
      }
      if (TEN_SET_IDS.every((id) => (playedMap[id] || 0) >= 1)) {
        grant('arcade_legend');
      }
      if (FIFTEEN_SET_IDS.every((id) => (playedMap[id] || 0) >= 1)) {
        grant('ultimate_gamer');
      }
      if (Storage.CATALOG.every((g) => (playedMap[g.id] || 0) >= 1)) {
        grant('ultimate_game_master');
      }

      if (
        (cum.brickLevelsCleared || 0) >= 5 ||
        (data.highScores['brick-breaker'] && data.highScores['brick-breaker'].maxLevel >= 5)
      ) {
        grant('brick_master');
      }
      if ((cum.flappyPipesPassed || 0) >= 50 || (entry.gameId === 'flappy-bird' && Number(entry.score) >= 50)) {
        grant('flying_champion');
      }
      if (entry.gameId === '2048' && (entry.reached2048 || Number(entry.maxTile) >= 2048)) {
        grant('number_master');
      }
      if ((cum.carTotalDistance || 0) >= 5000 || (entry.gameId === 'car-racing' && Number(entry.distance) >= 5000)) {
        grant('speed_racer');
      }
      if ((cum.bubblesPopped || 0) >= 500) {
        grant('bubble_master');
      }
      if ((cum.totalCoinsEarned || 0) >= 1000) {
        grant('coin_collector');
      }

      // 15-in-1 expansion checks
      if ((cum.tetrisLinesCleared || 0) >= 100) {
        grant('block_master');
      }
      if (entry.gameId === 'tetris' && (entry.tetrisFourLines || Number(entry.maxLinesAtOnce) >= 4)) {
        grant('tetris_champion');
      }
      if ((cum.dinoTotalDistance || 0) >= 5000 || (entry.gameId === 'dinosaur-run' && Number(entry.distance) >= 5000)) {
        grant('dino_runner');
      }
      if ((cum.fruitsSliced || 0) >= 500) {
        grant('fruit_ninja');
      }
      if (entry.gameId === 'fruit-slice' && Number(entry.maxSwipeCombo) >= 5) {
        grant('combo_king');
      }
      if ((cum.basketsScored || 0) >= 50) {
        grant('basketball_champion');
      }
      if (entry.gameId === 'basketball-shoot' && Number(entry.bestStreak) >= 10) {
        grant('perfect_shooter');
      }
      if (
        (cum.candyLevelsCleared || 0) >= 10 ||
        (data.highScores['candy-match'] && data.highScores['candy-match'].maxLevel >= 10)
      ) {
        grant('candy_master');
      }
      if (entry.gameId === 'candy-match' && Number(entry.maxCascade) >= 5) {
        grant('sweet_combo');
      }

      // 20-in-1 expansion checks
      const hockeyWins = (data.highScores['air-hockey'] && data.highScores['air-hockey'].wins) || 0;
      if (hockeyWins >= 10) grant('hockey_champion');
      if (entry.gameId === 'air-hockey' && entry.outcome === 'win' && Boolean(entry.cleanSheet)) {
        grant('perfect_defense');
      }

      if (entry.gameId === 'minesweeper' && entry.outcome === 'win' && entry.difficulty === 'hard') {
        grant('mine_expert');
      }
      const msWins = cum.minesweeperWins || (data.highScores.minesweeper && data.highScores.minesweeper.wins) || 0;
      if (msWins >= 10) grant('puzzle_genius');

      if ((cum.archeryBullseyes || 0) >= 100) grant('archery_champion');
      if (entry.gameId === 'archery-master' && Number(entry.bestBullseyeStreak) >= 10) {
        grant('perfect_aim');
      }

      const towerH = Math.max(
        Number(cum.towerMaxHeight) || 0,
        (data.highScores['stack-tower'] && data.highScores['stack-tower'].bestHeight) || 0,
        entry.gameId === 'stack-tower' ? Number(entry.height) || 0 : 0
      );
      if (towerH >= 50) grant('tower_builder');
      if (towerH >= 100) grant('sky_tower');
      if (entry.gameId === 'stack-tower' && Number(entry.bestPerfectStreak) >= 10) {
        grant('perfect_stack');
      }

      const ludoWins = (data.highScores.ludo && data.highScores.ludo.wins) || 0;
      if (ludoWins >= 10) grant('ludo_king');
      const ludoCaps = Math.max(
        Number(cum.ludoCaptures) || 0,
        (data.highScores.ludo && data.highScores.ludo.captures) || 0
      );
      if (ludoCaps >= 100) grant('token_master');

      if (unlockedNow.length && global.GameZone.UI) {
        unlockedNow.forEach((ach) => {
          global.GameZone.UI.showToast(
            `Achievement Unlocked: ${ach.title}`,
            ach.description,
            ach.icon
          );
        });
        if (global.GameZone.Audio) {
          global.GameZone.Audio.achievement();
        }
      }

      return unlockedNow;
    }
  };

  global.GameZone = global.GameZone || {};
  global.GameZone.Achievements = Achievements;
})(window);
