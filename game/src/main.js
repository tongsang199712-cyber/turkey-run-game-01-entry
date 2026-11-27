// Turkey Run — boot. Scales the 1280x800 canvas to the window and starts the loop.
import { Game } from './game.js';

const canvas = document.getElementById('game');

function fit() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
  canvas.style.width = Math.floor(1280 * scale) + 'px';
  canvas.style.height = Math.floor(800 * scale) + 'px';
}

window.addEventListener('resize', fit);
fit();

const game = new Game(canvas);
game.run();

// Small test hook used by the maker's own play-test driver: read-only state
// plus the same actions a keyboard can do. Not part of the game itself.
window.__turkeyGame = {
  game,
  state: () => game.state,
  score: () => Math.floor(game.score),
  snapshot: () => ({
    state: game.state,
    score: Math.floor(game.score),
    distanceM: Math.floor(game.distM),
    lives: game.lives,
    stage: game.world.stage.id,
    stageProgress: game.world.stageProgress,
    farmerGap: Math.round(game.farmer.gap),
    turkeyY: Math.round(game.turkey.y),
    obstacles: game.world.obstacles.slice(0, 3).map((o) => ({ kind: o.kind, x: Math.round(o.x) })),
  }),
};

window.addEventListener('error', (e) => {
  window.__turkeyError = String(e.message || e.error);
});
