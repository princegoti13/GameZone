/**
 * GameZone — Game 1: Tic Tac Toe
 * Supports PvC (Easy/Medium/Hard Minimax) and PvP with winning line SVG animation.
 */
(function (global) {
  'use strict';

  const WIN_COMBOS = [
    { cells: [0, 1, 2], coords: [30, 50, 270, 50] },
    { cells: [3, 4, 5], coords: [30, 150, 270, 150] },
    { cells: [6, 7, 8], coords: [30, 250, 270, 250] },
    { cells: [0, 3, 6], coords: [50, 30, 50, 270] },
    { cells: [1, 4, 7], coords: [150, 30, 150, 270] },
    { cells: [2, 5, 8], coords: [250, 30, 250, 270] },
    { cells: [0, 4, 8], coords: [32, 32, 268, 268] },
    { cells: [2, 4, 6], coords: [268, 32, 32, 268] }
  ];

  function checkWinner(board) {
    for (let i = 0; i < WIN_COMBOS.length; i += 1) {
      const [a, b, c] = WIN_COMBOS[i].cells;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return { winner: board[a], combo: WIN_COMBOS[i] };
      }
    }
    if (board.every((cell) => cell !== null)) {
      return { winner: 'draw', combo: null };
    }
    return null;
  }

  function getAvailableIndices(board) {
    const res = [];
    for (let i = 0; i < board.length; i += 1) {
      if (board[i] === null) res.push(i);
    }
    return res;
  }

  function findWinningMove(board, symbol) {
    const empty = getAvailableIndices(board);
    for (let i = 0; i < empty.length; i += 1) {
      const idx = empty[i];
      board[idx] = symbol;
      const result = checkWinner(board);
      board[idx] = null;
      if (result && result.winner === symbol) return idx;
    }
    return -1;
  }

  function minimax(board, depth, isMaximizing, aiSymbol, humanSymbol) {
    const res = checkWinner(board);
    if (res) {
      if (res.winner === aiSymbol) return 10 - depth;
      if (res.winner === humanSymbol) return depth - 10;
      return 0;
    }

    const empty = getAvailableIndices(board);
    if (isMaximizing) {
      let best = -Infinity;
      for (let i = 0; i < empty.length; i += 1) {
        const idx = empty[i];
        board[idx] = aiSymbol;
        best = Math.max(best, minimax(board, depth + 1, false, aiSymbol, humanSymbol));
        board[idx] = null;
      }
      return best;
    }

    let best = Infinity;
    for (let i = 0; i < empty.length; i += 1) {
      const idx = empty[i];
      board[idx] = humanSymbol;
      best = Math.min(best, minimax(board, depth + 1, true, aiSymbol, humanSymbol));
      board[idx] = null;
    }
    return best;
  }

  function chooseBestMinimaxMove(board, aiSymbol, humanSymbol) {
    const empty = getAvailableIndices(board);
    // Slight optimization on completely empty board
    if (empty.length === 9) return 4;
    let bestScore = -Infinity;
    let bestMove = empty[0];

    for (let i = 0; i < empty.length; i += 1) {
      const idx = empty[i];
      board[idx] = aiSymbol;
      const score = minimax(board, 0, false, aiSymbol, humanSymbol);
      board[idx] = null;
      if (score > bestScore) {
        bestScore = score;
        bestMove = idx;
      }
    }
    return bestMove;
  }

  function chooseComputerMove(board, difficulty, aiSymbol, humanSymbol) {
    const empty = getAvailableIndices(board);
    if (!empty.length) return -1;

    if (difficulty === 'easy') {
      return empty[Math.floor(Math.random() * empty.length)];
    }

    if (difficulty === 'medium') {
      const winMove = findWinningMove(board, aiSymbol);
      if (winMove !== -1 && Math.random() < 0.85) return winMove;
      const blockMove = findWinningMove(board, humanSymbol);
      if (blockMove !== -1 && Math.random() < 0.75) return blockMove;
      if (board[4] === null && Math.random() < 0.5) return 4;
      return empty[Math.floor(Math.random() * empty.length)];
    }

    return chooseBestMinimaxMove(board, aiSymbol, humanSymbol);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const boardEl = document.getElementById('ttt-board');
    if (!boardEl) return;

    const Storage = global.GameZone.Storage;
    const Audio = global.GameZone.Audio;
    const UI = global.GameZone.UI;

    const cells = Array.from(boardEl.querySelectorAll('.ttt-cell'));
    const modeSelect = document.getElementById('ttt-mode');
    const diffSelect = document.getElementById('ttt-difficulty');
    const symbolSelect = document.getElementById('ttt-symbol');
    const p1NameInput = document.getElementById('ttt-p1-name');
    const p2NameInput = document.getElementById('ttt-p2-name');
    const p2Wrap = document.getElementById('ttt-p2-wrap');
    const statusEl = document.getElementById('ttt-status');
    const winLineSvg = document.getElementById('ttt-win-line');
    const winStroke = document.getElementById('ttt-win-stroke');

    const p1LabelEl = document.getElementById('ttt-p1-label');
    const p2LabelEl = document.getElementById('ttt-p2-label');
    const p1ScoreEl = document.getElementById('ttt-p1-score');
    const p2ScoreEl = document.getElementById('ttt-p2-score');
    const drawsScoreEl = document.getElementById('ttt-draws-score');
    const careerWinsEl = document.getElementById('ttt-career-wins');

    const startBtn = document.getElementById('ttt-start-btn');
    const restartRoundBtn = document.getElementById('ttt-restart-round-btn');
    const resetMatchBtn = document.getElementById('ttt-reset-match-btn');

    let board = Array(9).fill(null);
    let currentTurn = 'X';
    let gameOver = false;
    let isComputerTurn = false;
    let aiTimer = null;

    const matchScores = { p1: 0, p2: 0, draws: 0 };

    const settings = Storage.getSettings();
    p1NameInput.value = settings.playerName || 'Player 1';
    diffSelect.value = Storage.getGameDifficulty('tic-tac-toe');

    function getPlayerNames() {
      const p1 = global.GameZone.sanitizeName(p1NameInput.value) || 'Player 1';
      const p2 =
        modeSelect.value === 'pvc'
          ? 'Computer AI'
          : global.GameZone.sanitizeName(p2NameInput.value) || 'Player 2';
      return { p1, p2 };
    }

    function getSymbols() {
      const p1Sym = symbolSelect.value === 'O' ? 'O' : 'X';
      const p2Sym = p1Sym === 'X' ? 'O' : 'X';
      return { p1Sym, p2Sym };
    }

    function updateHud() {
      const { p1, p2 } = getPlayerNames();
      const { p1Sym, p2Sym } = getSymbols();
      p1LabelEl.textContent = `${p1} (${p1Sym})`;
      p2LabelEl.textContent = `${p2} (${p2Sym})`;
      p1ScoreEl.textContent = String(matchScores.p1);
      p2ScoreEl.textContent = String(matchScores.p2);
      drawsScoreEl.textContent = String(matchScores.draws);
      careerWinsEl.textContent = String(Storage.getAll().highScores['tic-tac-toe'].wins);
    }

    function updateStatus() {
      if (gameOver) return;
      const { p1, p2 } = getPlayerNames();
      const { p1Sym } = getSymbols();
      const turnOwner = currentTurn === p1Sym ? p1 : p2;
      statusEl.textContent =
        isComputerTurn
          ? `${p2} is thinking...`
          : `${turnOwner}'s Turn (${currentTurn})`;
    }

    function clearAiTimer() {
      if (aiTimer !== null) {
        clearTimeout(aiTimer);
        aiTimer = null;
      }
    }

    function renderWinLine(combo) {
      if (!combo) return;
      const [x1, y1, x2, y2] = combo.coords;
      winStroke.setAttribute('x1', String(x1));
      winStroke.setAttribute('y1', String(y1));
      winStroke.setAttribute('x2', String(x2));
      winStroke.setAttribute('y2', String(y2));
      winLineSvg.classList.add('is-shown');
      combo.cells.forEach((idx) => {
        cells[idx].classList.add('ttt-cell--win');
      });
    }

    function handleRoundEnd(result) {
      gameOver = true;
      isComputerTurn = false;
      clearAiTimer();

      const { p1, p2 } = getPlayerNames();
      const { p1Sym } = getSymbols();
      const mode = modeSelect.value;
      const difficulty = diffSelect.value;

      if (result.winner === 'draw') {
        matchScores.draws += 1;
        statusEl.textContent = "It's a Draw!";
        Audio.draw();
        Storage.recordGameResult({
          gameId: 'tic-tac-toe',
          outcome: 'draw',
          difficulty: mode === 'pvc' ? difficulty : 'pvp',
          mode,
          scoreLabel: 'Draw'
        });
        updateHud();
        UI.showGameResultModal({
          icon: '🤝',
          title: "It's a Draw!",
          message: 'Well played! Nobody could break the deadlock this round.',
          isVictory: false,
          onPlayAgain: startNewRound
        });
        return;
      }

      renderWinLine(result.combo);
      const p1Won = result.winner === p1Sym;
      if (p1Won) matchScores.p1 += 1;
      else matchScores.p2 += 1;

      const winnerName = p1Won ? p1 : p2;
      statusEl.textContent = `${winnerName} Wins!`;

      const outcomeForStats = p1Won ? 'win' : mode === 'pvc' ? 'loss' : 'win';
      if (p1Won || mode === 'pvp') {
        Audio.win();
      } else {
        Audio.lose();
      }

      Storage.recordGameResult({
        gameId: 'tic-tac-toe',
        outcome: outcomeForStats,
        difficulty: mode === 'pvc' ? difficulty : 'pvp',
        mode,
        scoreLabel: `${winnerName} (${result.winner})`
      });
      updateHud();

      UI.showGameResultModal({
        icon: p1Won || mode === 'pvp' ? '🏆' : '🤖',
        title: `${winnerName} Wins!`,
        message: `${winnerName} aligned three ${result.winner}s in a row.`,
        isVictory: p1Won || mode === 'pvp',
        onPlayAgain: startNewRound
      });
    }

    function placeMark(index, symbol) {
      if (gameOver || board[index] !== null) return false;
      board[index] = symbol;
      const cell = cells[index];
      cell.textContent = symbol;
      cell.classList.add(symbol === 'X' ? 'ttt-cell--x' : 'ttt-cell--o', 'anim-pop');
      cell.disabled = true;
      Audio.move();

      const result = checkWinner(board);
      if (result) {
        handleRoundEnd(result);
        return true;
      }

      currentTurn = currentTurn === 'X' ? 'O' : 'X';
      return false;
    }

    function triggerComputerIfNeeded() {
      if (gameOver || modeSelect.value !== 'pvc') return;
      const { p2Sym } = getSymbols();
      if (currentTurn !== p2Sym) return;

      isComputerTurn = true;
      updateStatus();

      clearAiTimer();
      aiTimer = setTimeout(() => {
        aiTimer = null;
        if (gameOver) return;
        const { p1Sym } = getSymbols();
        const moveIdx = chooseComputerMove(board.slice(), diffSelect.value, p2Sym, p1Sym);
        isComputerTurn = false;
        if (moveIdx !== -1) {
          const ended = placeMark(moveIdx, p2Sym);
          if (!ended) updateStatus();
        }
      }, 360);
    }

    function startNewRound() {
      clearAiTimer();
      board = Array(9).fill(null);
      currentTurn = 'X';
      gameOver = false;
      isComputerTurn = false;

      winLineSvg.classList.remove('is-shown');
      cells.forEach((cell) => {
        cell.textContent = '';
        cell.disabled = false;
        cell.classList.remove('ttt-cell--x', 'ttt-cell--o', 'ttt-cell--win', 'anim-pop');
      });

      updateHud();
      updateStatus();
      triggerComputerIfNeeded();
    }

    cells.forEach((cell) => {
      cell.addEventListener('click', () => {
        if (gameOver || isComputerTurn) return;
        const idx = Number(cell.getAttribute('data-index'));
        if (board[idx] !== null) return;
        const ended = placeMark(idx, currentTurn);
        if (!ended) {
          updateStatus();
          triggerComputerIfNeeded();
        }
      });
    });

    modeSelect.addEventListener('change', () => {
      const isPvP = modeSelect.value === 'pvp';
      p2Wrap.hidden = !isPvP;
      diffSelect.disabled = isPvP;
      matchScores.p1 = 0;
      matchScores.p2 = 0;
      matchScores.draws = 0;
      startNewRound();
    });

    diffSelect.addEventListener('change', () => {
      Storage.setGameDifficulty('tic-tac-toe', diffSelect.value);
      startNewRound();
    });

    symbolSelect.addEventListener('change', startNewRound);

    p1NameInput.addEventListener('input', () => {
      updateHud();
      updateStatus();
    });

    p2NameInput.addEventListener('input', () => {
      updateHud();
      updateStatus();
    });

    startBtn.addEventListener('click', () => {
      Audio.click();
      startNewRound();
    });

    restartRoundBtn.addEventListener('click', () => {
      Audio.click();
      startNewRound();
    });

    resetMatchBtn.addEventListener('click', () => {
      Audio.click();
      matchScores.p1 = 0;
      matchScores.p2 = 0;
      matchScores.draws = 0;
      startNewRound();
    });

    global.addEventListener('pagehide', clearAiTimer);

    startNewRound();
  });

  // Export pure helpers for unit verification
  global.GameZone = global.GameZone || {};
  global.GameZone.TicTacToeLogic = {
    checkWinner,
    chooseComputerMove
  };
})(window);
