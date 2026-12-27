import { MarioEngine } from '../src/game/engine.js';
import { LEVELS } from '../src/game/levels.js';

const params = new URLSearchParams(location.search);
const levelIdx = Number(params.get('level') || 0);
const px = params.get('x') !== null ? Number(params.get('x')) : null;
const py = params.get('y') !== null ? Number(params.get('y')) : null;

document.title = 'loading';
const engine = new MarioEngine(document.getElementById('c'), {
  onHUDUpdate: () => {},
  onBulletsChange: () => {},
  onPopup: () => {}
});
window.__engine = engine;

const lvl = LEVELS[levelIdx];
engine.loadLevel(lvl, { keepBig: params.get('big') === '1' });
engine.setState('playing');

if (px !== null) {
  engine.player.x = px;
  if (py !== null) engine.player.y = py;
  engine.camBaseX = px + 3;
  engine.camera.position.x = px + 3;
}

// Optional helpers for screenshots
if (params.get('plants') === '1') {
  for (const ph of engine.piranhas) {
    ph.state = 'out';
    ph.emerge = 1;
    ph.timer = 999;
  }
}
if (params.get('star') === '1') {
  engine.player.starTimer = 8;
}
if (params.get('secret') === '1' && engine.secretRoom) {
  engine.player.inSecret = true;
  engine.player.x = engine.secretRoom.x + 4;
  engine.player.y = 0.2;
  engine.camBaseX = engine.player.x + 3;
  engine.camera.position.x = engine.camBaseX;
}
if (params.get('big') === '1') {
  engine.player.isBig = true;
  engine.player.height = 1.48;
}

// Freeze the clock once the scene has settled so the screenshot is stable
let frames = 0;
const tick = () => {
  frames++;
  if (frames === 6 && params.get('freeze') === '1') {
    engine.dispose();
  }
  if (frames < 200) requestAnimationFrame(tick);
};
requestAnimationFrame(tick);
document.title = `${lvl.id} ${lvl.season}/${lvl.timeOfDay}/${lvl.weather} flag=${lvl.flagX}`;
