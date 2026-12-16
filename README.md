# GameZone — Play, Enjoy & Repeat (15-in-1 Gaming Website)

**GameZone** is a responsive, offline-ready **15-in-1 HTML5 gaming platform** built with pure **HTML5, CSS3, Vanilla JavaScript (ES6+), HTML5 Canvas, LocalStorage, Web Audio API, and SVG graphics** — requiring zero backend, zero databases, and zero external dependencies.

---

## Included Games (Organized by Category)

### Puzzle
1. **Tic Tac Toe (`games/tic-tac-toe.html`)** — 3×3 strategy game with PvC (Easy, Medium, Hard Minimax AI) & PvP, animated SVG winning line, and match scoreboard.
2. **Memory Card Matching (`games/memory.html`)** — 3D emoji card flips with Fisher-Yates shuffle, Easy (`4×3`), Medium (`4×4`), and Hard (`6×6`) grids, and per-difficulty best time & moves.
3. **2048 Puzzle (`games/2048.html`)** — Number-merging puzzle supporting `5×5`, `4×4`, and `3×3` grids, Undo stack, automatic saving per mode, and continue-after-2048 mode.
4. **Tetris (`games/tetris.html`)** — Classic `10×20` falling-block puzzle with 7-bag piece generator, ghost block preview, Hold slot (`C`), wall-kick rotation, level speedups every 10 lines, and mobile buttons.
5. **Candy Match (`games/candy-match.html`)** — `8×8` match-three puzzle with 6 candy types, Striped, Wrapped, and Color Bomb special candies, gravity cascades, Hint, auto-reshuffle, and Relax/Challenge/Time/Level modes.

### Arcade
6. **Snake Game (`games/snake.html`)** — Smooth 60 FPS Canvas Snake with 3-second countdown, progressive speed, 3 difficulties, Arrow/WASD/D-pad/swipe controls, and board-clear victory detection.
7. **Brick Breaker (`games/brick-breaker.html`)** — Multi-level brick smasher with multi-hit armored bricks, 3 lives, 5 power-ups (Extra Life, Wide Paddle, Slow Ball, Multi-Ball, Power Ball), and anti-stuck physics.
8. **Bubble Shooter (`games/bubble-shooter.html`)** — Staggered hexagonal grid shooter with full collision-aware trajectory preview, Next-bubble swap, BFS cluster popping & floating-drop detection, and Rainbow / Bomb / Color-Changer bubbles.
9. **Dinosaur Run (`games/dinosaur-run.html`)** — Endless runner with animated jumping/ducking Dino, Day & Night cycle, cactus & flying obstacles, virtual coins, and unlockable Dino Skin Locker.

### Casual
10. **Rock Paper Scissors (`games/rock-paper-scissors.html`)** — Animated hand duels with Single Round, Best of 3, Best of 5, and Unlimited modes, keyboard shortcuts (`R`, `P`, `S`), and round history.

### Reaction
11. **Whack-a-Mole (`games/whack-a-mole.html`)** — 3×3 animated mole grid with 30-second countdown, 3 speed modes, hit/miss tracking, and division-safe accuracy percentage.
12. **Flappy Bird (`games/flappy-bird.html`)** — Original Canvas bird flight with delta-time gravity physics, Day/Night themes, 4 bird skins, 3 difficulty levels, countdown, and Bronze/Silver/Gold/Platinum medals.
13. **Fruit Slice (`games/fruit-slice.html`)** — Swipe across 10 juicy fruits with juice splash particles & combo bonuses across Classic (3 lives + bombs), Zen (60s, no bombs), and Arcade (60s, specials + bomb penalty) modes.

### Racing
14. **Car Racing (`games/car-racing.html`)** — 3-lane endless highway racer with Day/Night environments, reachable escape-corridor traffic waves, virtual coin rewards, and an unlockable Car Garage.

### Sports
15. **Basketball Shoot (`games/basketball-shoot.html`)** — Interactive drag-and-release & keyboard basketball shooter with trajectory preview, backboard/rim physics, moving hoops, ball skins, court themes, and Practice/Time Attack/Challenge modes.

---

## Platform Features

- **Dark & Light Theme**: Neon blue & purple dark gaming theme plus clean light mode, persisted in `localStorage`.
- **Web Audio API Synthesizer**: Offline arcade sound effects across all 15 games with global mute and master volume control.
- **Centralized LocalStorage + Migration & Fallback**: Preserves existing saved game statistics while safely handling missing or corrupted storage.
- **Scoreboard & 28 Achievements**: Tracks total games, wins, losses, draws, virtual coins, per-game high scores, recent match history, and 28 unlockable badges.
- **Performance & Accessibility**: Delta-time `requestAnimationFrame` loops, auto-pause when tabs are hidden, Fullscreen API with pseudo-fullscreen fallback, keyboard accessibility, and Reduced Motion support.

---

## Step-by-Step Installation & Running Locally

### Option 1: Open Directly in Browser
1. Download or clone the `GameZone` folder.
2. Open `index.html` in Chrome, Edge, Firefox, or Safari.

### Option 2: Run via Local Static Server
Using **Python 3**:
```bash
cd GameZone
python -m http.server 8080
```
Then open `http://localhost:8080`.

Using **Node.js**:
```bash
cd GameZone
npx serve .
```

---

## Free Deployment Instructions

### GitHub Pages
1. Push the `GameZone` contents to a GitHub repository.
2. Go to **Settings → Pages**, select **Deploy from a branch** (`main`, `/ (root)`), and save.

### Netlify
1. Log in to [Netlify](https://www.netlify.com/) and choose **Add new site → Deploy manually**.
2. Drag and drop the `GameZone` folder (or link your repo with no build command and publish directory `.`).

### Vercel
1. Install Vercel CLI (`npm i -g vercel`) or import the repo on [Vercel](https://vercel.com/).
2. Run `vercel` inside `GameZone` with Framework Preset **Other** and no build step.
