import { SoundBank } from './audio.js';
import { InputController } from './input.js';
import { drawGame } from './render.js';
import {
  attemptTackle,
  passBall,
  shootBall,
  startMatch,
  switchActivePlayer,
  updateMatch,
} from './simulation.js';
import { applyShotScene, ballOwner, createMatch, playerById, restartMatch } from './world.js';

const canvas = document.querySelector('#game');
const status = document.querySelector('#status');
const context = canvas.getContext('2d');
const input = new InputController(canvas);
const sound = new SoundBank();
const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '20261208', 10);
const state = createMatch({ seed: Number.isFinite(seed) ? seed : 20261208, difficulty: 2 });
const shotScene = params.get('shot');
if (shotScene) applyShotScene(state, shotScene);

let lastTimestamp = performance.now();
let announcedMode = state.mode;

function announce(text) {
  status.textContent = text;
}

function handleEvent(type, detail = {}) {
  if (type === 'pass') sound.pass();
  else if (type === 'shot') sound.kick(0.45 + (detail.charge || 0) * 0.5);
  else if (type === 'tackle' || type === 'tackle-miss' || type === 'block') sound.tackle();
  else if (type === 'post') sound.post();
  else if (type === 'save') sound.crowdSwell(false);
  else if (type === 'goal') sound.goal();
  else if (type === 'whistle') sound.whistle(false);
  else if (type === 'full-time') {
    sound.whistle(true);
    sound.crowdSwell(true);
  }
  if (state.message) announce(state.message);
}

function activePlayer() {
  return playerById(state, state.activeId);
}

function beginShotCharge() {
  const owner = ballOwner(state);
  if (owner?.team === 'ember' && owner.id === state.activeId && state.mode === 'playing') {
    state.chargingShot = true;
    state.shotCharge = Math.max(state.shotCharge, 0.08);
    return true;
  }
  return false;
}

function releaseShot() {
  if (!state.chargingShot) return false;
  const shooter = activePlayer();
  const charge = state.shotCharge;
  state.chargingShot = false;
  state.shotCharge = 0;
  return shootBall(state, shooter, input.mouse.inside ? input.mouse : null, charge, handleEvent);
}

function handleActions() {
  if (input.wasPressed('KeyM')) {
    sound.ensure();
    const muted = sound.toggleMute();
    state.message = muted ? 'Sound off' : 'Sound on';
    state.messageTimer = 1.4;
  }
  for (const difficulty of [1, 2, 3]) {
    if (input.wasPressed(`Digit${difficulty}`)) {
      state.difficulty = difficulty;
      state.message = `Difficulty: ${['', 'Harbour', 'League', 'Storm'][difficulty]}`;
      state.messageTimer = 1.6;
      sound.ui();
    }
  }
  if (input.wasPressed('KeyP') && state.mode === 'playing') {
    state.paused = !state.paused;
    sound.ui();
  }
  if (input.wasPressed('KeyR')) {
    sound.ensure();
    restartMatch(state);
    sound.whistle(false);
    announce(state.message);
    return;
  }
  if (state.paused) return;

  if (state.mode === 'ready') {
    if (input.wasPressed('Space') || input.mouseWasPressed(0)) {
      sound.ensure();
      startMatch(state, handleEvent);
    }
    return;
  }
  if (state.mode !== 'playing') return;

  const owner = ballOwner(state);
  const active = activePlayer();
  if (input.wasPressed('KeyQ') || input.wasPressed('Tab')) switchActivePlayer(state, input.wasPressed('KeyQ') ? 1 : 0);
  if (input.wasPressed('KeyE')) switchActivePlayer(state, -1);

  if (input.mouseWasPressed(0)) {
    sound.ensure();
    if (owner?.team === 'ember' && owner.id === state.activeId) {
      passBall(state, active, input.mouse, false, handleEvent);
    } else {
      switchActivePlayer(state, 0);
    }
  }
  if (input.wasPressed('Space')) {
    sound.ensure();
    if (owner?.team === 'ember' && owner.id === state.activeId) {
      passBall(state, active, input.mouse.inside ? input.mouse : null, false, handleEvent);
    } else if (owner?.team === 'tide') {
      attemptTackle(state, active, false, handleEvent);
    } else {
      switchActivePlayer(state, 0);
    }
  }
  if (input.wasPressed('KeyJ')) {
    sound.ensure();
    if (owner?.team === 'ember' && owner.id === state.activeId) {
      passBall(state, active, input.mouse.inside ? input.mouse : null, true, handleEvent);
    }
  }
  if (input.wasPressed('KeyK') || input.mouseWasPressed(2)) {
    sound.ensure();
    if (!beginShotCharge() && owner?.team === 'tide') {
      attemptTackle(state, active, true, handleEvent);
    }
  }
  if (input.wasReleased('KeyK') || input.mouseWasReleased(2)) releaseShot();
}

function frame(timestamp) {
  const dt = Math.min(1 / 30, Math.max(0, (timestamp - lastTimestamp) / 1000));
  lastTimestamp = timestamp;
  handleActions();
  if (state.chargingShot) state.shotCharge = Math.min(1, state.shotCharge + dt / 0.78);
  updateMatch(
    state,
    {
      axis: input.axis(),
      sprinting: input.sprinting,
      aim: input.mouse.inside ? input.mouse : null,
    },
    dt,
    handleEvent,
  );
  if (state.mode !== announcedMode) {
    announcedMode = state.mode;
    announce(state.message);
  }
  drawGame(context, state, input);
  input.endFrame();
  window.requestAnimationFrame(frame);
}

drawGame(context, state, input);
announce(state.message);
window.requestAnimationFrame(frame);

window.__lanternLeague = {
  state,
  start: () => startMatch(state, handleEvent),
  restart: () => restartMatch(state),
  setScene: (scene) => applyShotScene(state, scene),
  step: (seconds = 1) => {
    const steps = Math.max(1, Math.round(seconds * 60));
    for (let i = 0; i < steps; i += 1) {
      updateMatch(state, { axis: { x: 0, y: 0, active: false }, sprinting: false, aim: null }, 1 / 60, handleEvent);
    }
    drawGame(context, state, input);
    return state;
  },
};
