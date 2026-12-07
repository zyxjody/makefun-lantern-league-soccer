import assert from 'node:assert/strict';
import test from 'node:test';
import { PITCH } from '../game/src/config.js';
import { passBall, shootBall, startMatch, updateMatch } from '../game/src/simulation.js';
import { applyShotScene, ballOwner, createMatch, playerById } from '../game/src/world.js';

const idle = { axis: { x: 0, y: 0, active: false }, sprinting: false, aim: null };

function step(state, seconds, controls = idle) {
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i += 1) updateMatch(state, controls, 1 / 60);
}

test('kick-off starts a 90 second match with Ember in possession', () => {
  const state = createMatch({ seed: 7 });
  assert.equal(state.mode, 'ready');
  assert.equal(state.timeLeft, 90);
  assert.equal(ballOwner(state).team, 'ember');
  assert.equal(startMatch(state), true);
  step(state, 1);
  assert.equal(state.mode, 'playing');
  assert.ok(state.timeLeft < 89.1);
});

test('a pass travels to a teammate and builds the pass chain', () => {
  const state = createMatch({ seed: 11 });
  startMatch(state);
  const passer = ballOwner(state);
  assert.equal(passBall(state, passer, { x: 560, y: 442 }, false), true);
  assert.equal(state.ball.ownerId, null);
  step(state, 1.4);
  assert.equal(ballOwner(state)?.team, 'ember');
  assert.equal(state.passCombo, 1);
  assert.ok(state.glow > 0);
});

test('a shot can cross the line, celebrate, and restart at kick-off', () => {
  const state = createMatch({ seed: 13 });
  startMatch(state);
  const shooter = playerById(state, 'ember-4');
  shooter.x = PITCH.right - 150;
  shooter.y = PITCH.centerY;
  state.ball.ownerId = shooter.id;
  state.ball.x = shooter.x + 24;
  state.ball.y = shooter.y;
  state.activeId = shooter.id;
  assert.equal(shootBall(state, shooter, { x: PITCH.right + 30, y: PITCH.goalTop + 34 }, 0.72), true);
  step(state, 0.7);
  assert.equal(state.score.ember, 1);
  assert.equal(state.mode, 'goal');
  step(state, 2);
  assert.equal(state.mode, 'playing');
  assert.equal(state.kickoffTeam, 'tide');
  assert.equal(ballOwner(state)?.team, 'tide');
});

test('the clock ends the match and shot scenes expose complete states', () => {
  const state = createMatch({ seed: 17 });
  startMatch(state);
  state.timeLeft = 0.05;
  step(state, 0.2);
  assert.equal(state.mode, 'ended');
  assert.equal(state.timeLeft, 0);

  for (const scene of ['cover', 'buildup', 'goal', 'fulltime']) {
    applyShotScene(state, scene);
    assert.equal(state.players.length, 10);
    assert.ok(state.ball.x > 0);
    assert.ok(state.score.ember >= 1);
  }
  assert.equal(state.mode, 'ended');
});
