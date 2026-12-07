import {
  FORMATION,
  MATCH_SECONDS,
  PITCH,
  TEAMS,
  TIDE_NAMES,
  clamp,
  pitchPoint,
  seededRandom,
} from './config.js';

function makePlayer(teamId, slot, index) {
  const team = TEAMS[teamId];
  const mirroredX = team.attackDirection > 0 ? slot.x : 1 - slot.x;
  const home = pitchPoint(mirroredX, slot.y);
  return {
    id: `${teamId}-${index}`,
    team: teamId,
    role: slot.role,
    number: slot.number,
    name: teamId === 'ember' ? slot.name : TIDE_NAMES[index],
    home,
    x: home.x,
    y: home.y,
    vx: 0,
    vy: 0,
    facingX: team.attackDirection,
    facingY: 0,
    stamina: 1,
    cooldown: 0,
    stun: 0,
    decision: 0,
    dive: 0,
    diveDirection: 0,
    celebrate: 0,
    runPhase: index * 1.37 + (teamId === 'tide' ? 0.6 : 0),
    skin: ['#f2c29b', '#b97855', '#7c4a32', '#e8b58d', '#5d3828'][(index + (teamId === 'tide' ? 2 : 0)) % 5],
    hair: ['#211712', '#5a341f', '#111827', '#8a5a2b', '#2f2118'][(index * 2 + (teamId === 'tide' ? 1 : 0)) % 5],
  };
}

export function createMatch({ seed = 20261208, difficulty = 2 } = {}) {
  const players = [
    ...FORMATION.map((slot, index) => makePlayer('ember', slot, index)),
    ...FORMATION.map((slot, index) => makePlayer('tide', slot, index)),
  ];
  const state = {
    mode: 'ready',
    paused: false,
    difficulty,
    seed,
    random: seededRandom(seed),
    players,
    ball: {
      x: PITCH.centerX,
      y: PITCH.centerY,
      vx: 0,
      vy: 0,
      z: 0,
      vz: 0,
      ownerId: null,
      lastTouchTeam: 'ember',
      lastTouchId: null,
      intendedReceiverId: null,
      passFromTeam: null,
      passAge: 0,
      shotTeam: null,
      shotAge: 0,
      pickupDelay: 0,
      spin: 0,
    },
    activeId: 'ember-4',
    score: { ember: 0, tide: 0 },
    timeLeft: MATCH_SECONDS,
    elapsed: 0,
    modeTimer: 0,
    kickoffTeam: 'ember',
    pendingKickoffTeam: 'tide',
    passCombo: 0,
    glow: 0,
    shotCharge: 0,
    chargingShot: false,
    aimPoint: null,
    message: 'Shape the move. Light the lantern.',
    messageTimer: 4,
    crowdEnergy: 0.28,
    confetti: [],
    trail: [],
    stats: {
      ember: { shots: 0, passes: 0, tackles: 0, possession: 0 },
      tide: { shots: 0, passes: 0, tackles: 0, possession: 0 },
    },
    lastEvent: 'ready',
  };
  resetKickoff(state, 'ember', false);
  return state;
}

export function playerById(state, id) {
  return state.players.find((player) => player.id === id) || null;
}

export function teamPlayers(state, teamId) {
  return state.players.filter((player) => player.team === teamId);
}

export function ballOwner(state) {
  return state.ball.ownerId ? playerById(state, state.ball.ownerId) : null;
}

export function resetKickoff(state, possessionTeam = 'ember', keepClock = true) {
  for (const player of state.players) {
    player.x = player.home.x;
    player.y = player.home.y;
    player.vx = 0;
    player.vy = 0;
    player.cooldown = 0.65;
    player.stun = 0;
    player.dive = 0;
    player.celebrate = 0;
    player.facingX = TEAMS[player.team].attackDirection;
    player.facingY = 0;
  }

  const kickoffPlayer = teamPlayers(state, possessionTeam).find((player) => player.role === 'FW');
  kickoffPlayer.x = PITCH.centerX - TEAMS[possessionTeam].attackDirection * 28;
  kickoffPlayer.y = PITCH.centerY;
  kickoffPlayer.decision = 0.75;
  const support = teamPlayers(state, possessionTeam).find((player) => player.role === 'MF');
  support.x = PITCH.centerX - TEAMS[possessionTeam].attackDirection * 118;
  support.y = PITCH.centerY + (possessionTeam === 'ember' ? 62 : -62);

  Object.assign(state.ball, {
    x: PITCH.centerX,
    y: PITCH.centerY,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    ownerId: kickoffPlayer.id,
    lastTouchTeam: possessionTeam,
    lastTouchId: kickoffPlayer.id,
    intendedReceiverId: null,
    passFromTeam: null,
    passAge: 0,
    shotTeam: null,
    pickupDelay: 0,
  });
  state.activeId = possessionTeam === 'ember' ? kickoffPlayer.id : 'ember-3';
  state.kickoffTeam = possessionTeam;
  state.passCombo = 0;
  state.shotCharge = 0;
  state.chargingShot = false;
  state.aimPoint = null;
  state.trail.length = 0;
  if (!keepClock) {
    state.timeLeft = MATCH_SECONDS;
    state.elapsed = 0;
  }
}

export function restartMatch(state) {
  const fresh = createMatch({ seed: state.seed + 1, difficulty: state.difficulty });
  Object.assign(state, fresh);
  state.mode = 'playing';
  state.message = 'Kick-off — Ember to move';
  state.messageTimer = 2.2;
  state.lastEvent = 'kickoff';
  return state;
}

function placePlayer(state, id, x, y, facingX = 1, facingY = 0) {
  const player = playerById(state, id);
  player.x = x;
  player.y = y;
  player.vx = 0;
  player.vy = 0;
  player.facingX = facingX;
  player.facingY = facingY;
  return player;
}

function setBall(state, x, y, ownerId = null) {
  Object.assign(state.ball, {
    x,
    y,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    ownerId,
    intendedReceiverId: null,
    passFromTeam: null,
    shotTeam: null,
    pickupDelay: 0,
  });
  if (ownerId) {
    const owner = playerById(state, ownerId);
    state.ball.lastTouchTeam = owner.team;
    state.ball.lastTouchId = owner.id;
  }
}

function addConfetti(state, count = 90) {
  const colors = ['#ffd166', '#ff6547', '#2dd4bf', '#f8fafc', '#f472b6'];
  for (let i = 0; i < count; i += 1) {
    state.confetti.push({
      x: 180 + state.random() * 920,
      y: 70 + state.random() * 90,
      vx: -35 + state.random() * 70,
      vy: 35 + state.random() * 95,
      size: 4 + state.random() * 6,
      rotation: state.random() * Math.PI,
      spin: -4 + state.random() * 8,
      color: colors[i % colors.length],
      life: 2.4 + state.random() * 1.4,
    });
  }
}

export function applyShotScene(state, scene) {
  resetKickoff(state, 'ember', false);
  state.paused = false;
  state.confetti.length = 0;
  state.crowdEnergy = 0.45;

  if (scene === 'cover') {
    state.mode = 'playing';
    state.score = { ember: 2, tide: 1 };
    state.timeLeft = 37;
    state.elapsed = MATCH_SECONDS - state.timeLeft;
    state.passCombo = 2;
    state.glow = 0.72;
    state.message = 'Juno shapes the shot';
    state.chargingShot = true;
    state.shotCharge = 0.68;
    state.aimPoint = { x: PITCH.right + 18, y: PITCH.goalTop + 30 };
    state.messageTimer = 3;
    placePlayer(state, 'ember-0', 158, 380, 1);
    placePlayer(state, 'ember-1', 382, 238, 1, 0.15);
    placePlayer(state, 'ember-2', 405, 548, 1, -0.1);
    placePlayer(state, 'ember-3', 690, 492, 1, -0.25);
    placePlayer(state, 'ember-4', 884, 392, 1, -0.08);
    placePlayer(state, 'tide-0', 1128, 374, -1);
    placePlayer(state, 'tide-1', 962, 286, -1, 0.2);
    placePlayer(state, 'tide-2', 978, 512, -1, -0.2);
    placePlayer(state, 'tide-3', 792, 300, -1, 0.25);
    placePlayer(state, 'tide-4', 650, 226, -1, 0.1);
    setBall(state, 916, 388, 'ember-4');
    state.activeId = 'ember-4';
    state.ball.z = 3;
  } else if (scene === 'buildup') {
    state.mode = 'playing';
    state.score = { ember: 1, tide: 1 };
    state.timeLeft = 72;
    state.elapsed = MATCH_SECONDS - state.timeLeft;
    state.passCombo = 3;
    state.glow = 1;
    state.message = 'Three passes — Lantern Glow ready';
    state.messageTimer = 3;
    placePlayer(state, 'ember-0', 150, 380, 1);
    placePlayer(state, 'ember-1', 330, 226, 1, 0.2);
    placePlayer(state, 'ember-2', 356, 548, 1, -0.15);
    placePlayer(state, 'ember-3', 596, 452, 1, -0.35);
    placePlayer(state, 'ember-4', 820, 276, 1, 0.1);
    placePlayer(state, 'tide-0', 1132, 386, -1);
    placePlayer(state, 'tide-1', 942, 302, -1, 0.15);
    placePlayer(state, 'tide-2', 958, 506, -1, -0.15);
    placePlayer(state, 'tide-3', 690, 338, -1, 0.35);
    placePlayer(state, 'tide-4', 536, 218, -1, 0.2);
    setBall(state, 738, 348, null);
    state.ball.vx = 330;
    state.ball.vy = -128;
    state.ball.z = 7;
    state.ball.intendedReceiverId = 'ember-4';
    state.ball.passFromTeam = 'ember';
    state.ball.lastTouchTeam = 'ember';
    state.ball.lastTouchId = 'ember-3';
    state.activeId = 'ember-3';
    state.trail = [
      { x: 632, y: 414, life: 0.28 },
      { x: 674, y: 390, life: 0.36 },
      { x: 710, y: 366, life: 0.44 },
    ];
  } else if (scene === 'goal') {
    state.mode = 'goal';
    state.modeTimer = 2.2;
    state.score = { ember: 3, tide: 1 };
    state.timeLeft = 18;
    state.elapsed = MATCH_SECONDS - state.timeLeft;
    state.passCombo = 4;
    state.glow = 0.25;
    state.crowdEnergy = 1;
    state.message = 'GOAL — Ember light the harbour';
    state.messageTimer = 3;
    placePlayer(state, 'ember-0', 154, 380, 1);
    placePlayer(state, 'ember-1', 420, 250, 1, 0.1);
    placePlayer(state, 'ember-2', 438, 532, 1, -0.1);
    placePlayer(state, 'ember-3', 756, 486, 1, -0.3);
    placePlayer(state, 'ember-4', 1018, 354, 1, -0.1);
    placePlayer(state, 'tide-0', 1106, 452, -1, -0.4);
    placePlayer(state, 'tide-1', 968, 292, -1, 0.2);
    placePlayer(state, 'tide-2', 982, 518, -1, -0.2);
    placePlayer(state, 'tide-3', 822, 316, -1, 0.2);
    placePlayer(state, 'tide-4', 684, 238, -1, 0.1);
    for (const player of teamPlayers(state, 'ember')) player.celebrate = 1;
    playerById(state, 'tide-0').dive = 1;
    playerById(state, 'tide-0').diveDirection = 1;
    setBall(state, 1206, 356, null);
    state.ball.z = 18;
    state.ball.lastTouchTeam = 'ember';
    state.ball.lastTouchId = 'ember-4';
    state.activeId = 'ember-4';
    addConfetti(state, 130);
  } else if (scene === 'fulltime') {
    state.mode = 'ended';
    state.score = { ember: 3, tide: 2 };
    state.timeLeft = 0;
    state.elapsed = MATCH_SECONDS;
    state.crowdEnergy = 0.82;
    state.message = 'Full time — Ember win the Lantern Cup';
    state.messageTimer = 5;
    state.stats.ember = { shots: 7, passes: 18, tackles: 5, possession: 49 };
    state.stats.tide = { shots: 5, passes: 14, tackles: 4, possession: 41 };
    placePlayer(state, 'ember-0', 168, 380, 1);
    placePlayer(state, 'ember-1', 292, 238, 1, 0.1);
    placePlayer(state, 'ember-2', 300, 540, 1, -0.1);
    placePlayer(state, 'ember-3', 982, 528, 1, -0.2);
    placePlayer(state, 'ember-4', 946, 356, 1, -0.05);
    placePlayer(state, 'tide-0', 1118, 380, -1);
    placePlayer(state, 'tide-1', 1018, 248, -1, 0.15);
    placePlayer(state, 'tide-2', 1036, 548, -1, -0.15);
    placePlayer(state, 'tide-3', 292, 356, -1, 0.2);
    placePlayer(state, 'tide-4', 250, 468, -1, 0.1);
    for (const player of teamPlayers(state, 'ember')) player.celebrate = 0.75;
    setBall(state, 974, 350, 'ember-4');
    state.activeId = 'ember-4';
    addConfetti(state, 80);
  } else {
    state.mode = 'ready';
  }

  state.timeLeft = clamp(state.timeLeft, 0, MATCH_SECONDS);
  return state;
}

export { addConfetti };
