import { DIFFICULTIES, PITCH, TEAMS, clamp, distance, normalize } from './config.js';
import { choosePassTarget, desiredVelocity } from './ai.js';
import { addConfetti, ballOwner, playerById, resetKickoff, teamPlayers } from './world.js';

const PLAYER_RADIUS = 17;
const BALL_RADIUS = 10;

function emit(event, type, detail = {}) {
  if (typeof event === 'function') event(type, detail);
}

function setMessage(state, text, seconds = 2.4) {
  state.message = text;
  state.messageTimer = seconds;
}

export function startMatch(state, event) {
  if (state.mode === 'ended') return false;
  if (state.mode === 'ready') {
    state.mode = 'playing';
    setMessage(state, 'Kick-off — shape the move', 2.2);
    state.lastEvent = 'kickoff';
    emit(event, 'whistle');
    return true;
  }
  return false;
}

export function switchActivePlayer(state, cycle = 0) {
  const candidates = teamPlayers(state, 'ember')
    .filter((player) => player.role !== 'GK')
    .sort((a, b) => distance(a, state.ball) - distance(b, state.ball));
  if (!candidates.length) return null;
  if (!cycle) {
    state.activeId = candidates[0].id;
  } else {
    const index = candidates.findIndex((player) => player.id === state.activeId);
    const next = candidates[(index + cycle + candidates.length) % candidates.length];
    state.activeId = next.id;
  }
  return playerById(state, state.activeId);
}

export function passBall(state, passer, aim = null, through = false, event) {
  if (!passer || state.ball.ownerId !== passer.id || state.mode !== 'playing') return false;
  const receiver = choosePassTarget(state, passer, aim, through);
  if (!receiver) return false;
  const direction = TEAMS[passer.team].attackDirection;
  const travelGuess = clamp(distance(passer, receiver) / 520, 0.18, 0.85);
  const target = {
    x: receiver.x + receiver.vx * travelGuess + (through ? direction * 104 : 0),
    y: receiver.y + receiver.vy * travelGuess + (through ? (receiver.y < PITCH.centerY ? -18 : 18) : 0),
  };
  if (aim && passer.team === 'ember' && distance(receiver, aim) > 150) {
    target.x = clamp(aim.x, PITCH.left + 18, PITCH.right - 18);
    target.y = clamp(aim.y, PITCH.top + 18, PITCH.bottom - 18);
  }
  const delta = normalize(target.x - state.ball.x, target.y - state.ball.y);
  const speed = clamp(340 + delta.length * 0.92, 390, 790);
  state.ball.vx = delta.x * speed;
  state.ball.vy = delta.y * speed;
  state.ball.vz = delta.length > 330 ? 92 : 18;
  state.ball.ownerId = null;
  state.ball.intendedReceiverId = receiver.id;
  state.ball.passFromTeam = passer.team;
  state.ball.passAge = 0;
  state.ball.shotTeam = null;
  state.ball.lastTouchTeam = passer.team;
  state.ball.lastTouchId = passer.id;
  state.ball.pickupDelay = 0.22;
  passer.facingX = delta.x;
  passer.facingY = delta.y;
  state.stats[passer.team].passes += 1;
  state.lastEvent = through ? 'through-pass' : 'pass';
  emit(event, 'pass', { team: passer.team, through });
  return true;
}

export function shootBall(state, shooter, aim = null, charge = 0.55, event) {
  if (!shooter || state.ball.ownerId !== shooter.id || state.mode !== 'playing') return false;
  const direction = TEAMS[shooter.team].attackDirection;
  const goalX = direction > 0 ? PITCH.right + 24 : PITCH.left - 24;
  const opposingKeeper = teamPlayers(state, shooter.team === 'ember' ? 'tide' : 'ember')
    .find((player) => player.role === 'GK');
  const cornerY = opposingKeeper && opposingKeeper.y > PITCH.centerY ? PITCH.goalTop + 24 : PITCH.goalBottom - 24;
  const target = aim && shooter.team === 'ember'
    ? { x: aim.x, y: aim.y }
    : { x: goalX, y: cornerY + (state.random() - 0.5) * 34 };
  const delta = normalize(target.x - state.ball.x, target.y - state.ball.y);
  const glowBoost = shooter.team === 'ember' && state.glow >= 1 ? 1.16 : 1;
  const speed = (620 + clamp(charge, 0, 1) * 520) * glowBoost;
  state.ball.vx = delta.x * speed;
  state.ball.vy = delta.y * speed;
  state.ball.vz = 105 + clamp(charge, 0, 1) * 285;
  state.ball.ownerId = null;
  state.ball.intendedReceiverId = null;
  state.ball.passFromTeam = null;
  state.ball.shotTeam = shooter.team;
  state.ball.shotAge = 0;
  state.ball.lastTouchTeam = shooter.team;
  state.ball.lastTouchId = shooter.id;
  state.ball.pickupDelay = 0.16;
  shooter.facingX = delta.x;
  shooter.facingY = delta.y;
  state.stats[shooter.team].shots += 1;
  state.crowdEnergy = Math.min(1, state.crowdEnergy + 0.22);
  if (glowBoost > 1) {
    state.glow = 0;
    state.passCombo = 0;
    setMessage(state, 'Lantern Glow unleashed', 1.8);
  }
  state.lastEvent = 'shot';
  emit(event, 'shot', { team: shooter.team, charge });
  return true;
}

export function attemptTackle(state, defender, slide = false, event) {
  const owner = ballOwner(state);
  if (!defender || !owner || owner.team === defender.team || state.mode !== 'playing') return false;
  if (defender.cooldown > 0 || defender.stun > 0) return false;
  const range = slide ? 62 : 46;
  defender.cooldown = slide ? 0.95 : 0.62;
  defender.stamina = clamp(defender.stamina - (slide ? 0.09 : 0.045), 0, 1);
  if (distance(defender, owner) > range) {
    if (slide) {
      const delta = normalize(owner.x - defender.x, owner.y - defender.y);
      defender.vx += delta.x * 210;
      defender.vy += delta.y * 210;
      defender.stun = Math.max(defender.stun, 0.28);
    }
    return false;
  }
  const difficulty = DIFFICULTIES[state.difficulty] || DIFFICULTIES[2];
  const base = defender.team === 'tide' ? difficulty.tackle - 0.08 : 0.46;
  const ownerSpeed = Math.hypot(owner.vx, owner.vy);
  const evasion = ownerSpeed > 285 ? 0.2 : ownerSpeed > 220 ? 0.09 : 0;
  const shielding = owner.team === 'ember' && state.chargingShot ? 0.16 : 0;
  const chance = clamp(
    base + (slide ? 0.13 : 0) + (defender.stamina - owner.stamina) * 0.16 - evasion - shielding,
    0.08,
    0.82,
  );
  if (state.random() > chance) {
    defender.stun = Math.max(defender.stun, slide ? 0.55 : 0.3);
    emit(event, 'tackle-miss', { team: defender.team });
    return false;
  }
  owner.stun = Math.max(owner.stun, 0.48);
  if (owner.team === 'ember') {
    state.chargingShot = false;
    state.shotCharge = 0;
  }
  state.ball.ownerId = defender.id;
  state.ball.lastTouchTeam = defender.team;
  state.ball.lastTouchId = defender.id;
  state.ball.intendedReceiverId = null;
  state.ball.passFromTeam = null;
  state.ball.shotTeam = null;
  state.stats[defender.team].tackles += 1;
  if (defender.team === 'ember') {
    state.activeId = defender.id;
    setMessage(state, `${defender.name} wins it back`, 1.7);
  } else {
    state.passCombo = 0;
    state.glow = Math.max(0, state.glow - 0.35);
    setMessage(state, 'Tide press steals possession', 1.7);
  }
  state.lastEvent = 'tackle';
  emit(event, 'tackle', { team: defender.team });
  return true;
}

function movePlayer(state, player, desired, dt, sprinting = false) {
  if (player.stun > 0) {
    player.vx *= Math.pow(0.02, dt);
    player.vy *= Math.pow(0.02, dt);
  } else {
    const responsiveness = player.id === state.activeId && player.team === 'ember' ? 10.5 : 6.8;
    const blend = 1 - Math.exp(-responsiveness * dt);
    player.vx += (desired.vx - player.vx) * blend;
    player.vy += (desired.vy - player.vy) * blend;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = clamp(player.x, PITCH.left - 28, PITCH.right + 28);
  player.y = clamp(player.y, PITCH.top + 18, PITCH.bottom - 18);
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 24) {
    player.facingX = player.vx / speed;
    player.facingY = player.vy / speed;
    player.runPhase += dt * (5 + speed / 34);
  }
  if (sprinting && speed > 190) {
    player.stamina = clamp(player.stamina - dt * 0.16, 0, 1);
  } else {
    player.stamina = clamp(player.stamina + dt * (speed < 70 ? 0.075 : 0.032), 0, 1);
  }
}

function separatePlayers(state) {
  for (let i = 0; i < state.players.length; i += 1) {
    for (let j = i + 1; j < state.players.length; j += 1) {
      const a = state.players[i];
      const b = state.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minimum = PLAYER_RADIUS * 1.55;
      if (dist > 0.01 && dist < minimum) {
        const push = (minimum - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

function updateControlledPlayer(state, controls, dt) {
  const player = playerById(state, state.activeId);
  if (!player) return;
  const axis = controls.axis || { x: 0, y: 0, active: false };
  const owner = ballOwner(state);
  const sprinting = Boolean(controls.sprinting && player.stamina > 0.04);
  const baseSpeed = player.role === 'GK' ? 238 : 258;
  const speed = baseSpeed * (sprinting ? 1.34 : 1) * (0.76 + player.stamina * 0.24);
  const desired = { vx: axis.x * speed, vy: axis.y * speed };
  movePlayer(state, player, desired, dt, sprinting);
  if (state.chargingShot && controls.aim) {
    const aim = normalize(controls.aim.x - player.x, controls.aim.y - player.y);
    if (aim.length > 8) {
      player.facingX = aim.x;
      player.facingY = aim.y;
    }
  } else if (!axis.active && owner?.id === player.id && controls.aim) {
    const aim = normalize(controls.aim.x - player.x, controls.aim.y - player.y);
    if (aim.length > 30) {
      player.facingX = aim.x;
      player.facingY = aim.y;
    }
  }
}

function updateAiPlayers(state, dt, event) {
  for (const player of state.players) {
    if (player.team === 'ember' && player.id === state.activeId && state.mode === 'playing') continue;
    const desired = desiredVelocity(state, player);
    movePlayer(state, player, desired, dt, desired.sprinting);
  }

  if (state.mode !== 'playing') return;
  const owner = ballOwner(state);
  if (owner && owner.team === 'tide') {
    owner.decision -= dt;
    const nearestEmber = Math.min(...teamPlayers(state, 'ember').map((player) => distance(player, owner)));
    const distanceToGoal = Math.abs(owner.x - PITCH.left);
    if (distanceToGoal < 330 && owner.decision <= 0) {
      shootBall(state, owner, null, 0.48 + state.random() * 0.34, event);
      owner.decision = 0.8;
    } else if ((nearestEmber < 74 || owner.decision <= -1.1) && state.random() < 0.58) {
      passBall(state, owner, null, state.random() < 0.28, event);
      owner.decision = 0.55 + state.random() * 0.45;
    }
  } else if (owner?.role === 'GK') {
    owner.decision -= dt;
    if (owner.decision <= 0) {
      passBall(state, owner, null, false, event);
      owner.decision = 0.8;
    }
  }

  if (owner) {
    const defenders = teamPlayers(state, owner.team === 'ember' ? 'tide' : 'ember')
      .filter((player) => player.role !== 'GK' && !(player.team === 'ember' && player.id === state.activeId))
      .sort((a, b) => distance(a, owner) - distance(b, owner));
    const presser = defenders[0];
    if (presser && distance(presser, owner) < 38 && presser.cooldown <= 0) {
      attemptTackle(state, presser, state.random() < 0.18, event);
    }
  }
}

function updateOwnedBall(state, dt) {
  const owner = ballOwner(state);
  if (!owner) return false;
  const speed = Math.hypot(owner.vx, owner.vy);
  const lead = 23 + clamp(speed / 18, 0, 13);
  const side = Math.sin(owner.runPhase * 1.7) * 3.5;
  const targetX = owner.x + owner.facingX * lead - owner.facingY * side;
  const targetY = owner.y + owner.facingY * lead + owner.facingX * side;
  const blend = 1 - Math.exp(-18 * dt);
  state.ball.x += (targetX - state.ball.x) * blend;
  state.ball.y += (targetY - state.ball.y) * blend;
  state.ball.vx = owner.vx;
  state.ball.vy = owner.vy;
  state.ball.z = Math.max(0, state.ball.z - dt * 90);
  state.ball.vz = 0;
  state.ball.spin += speed * dt * 0.035;
  state.stats[owner.team].possession += dt;
  return true;
}

function awardGoal(state, scoringTeam, event) {
  state.score[scoringTeam] += 1;
  state.mode = 'goal';
  state.modeTimer = 2.45;
  state.pendingKickoffTeam = scoringTeam === 'ember' ? 'tide' : 'ember';
  state.crowdEnergy = 1;
  state.ball.ownerId = null;
  state.ball.vx *= 0.18;
  state.ball.vy *= 0.18;
  state.ball.shotTeam = null;
  for (const player of teamPlayers(state, scoringTeam)) player.celebrate = 1;
  setMessage(
    state,
    scoringTeam === 'ember' ? 'GOAL — Ember light the harbour' : 'GOAL — Tide crash the lanterns',
    2.6,
  );
  state.lastEvent = 'goal';
  addConfetti(state, scoringTeam === 'ember' ? 125 : 72);
  emit(event, 'goal', { team: scoringTeam });
}

function restartFromOut(state, event) {
  const ball = state.ball;
  const lastTeam = ball.lastTouchTeam || 'ember';
  const otherTeam = lastTeam === 'ember' ? 'tide' : 'ember';
  let restartTeam = otherTeam;
  let spot = { x: clamp(ball.x, PITCH.left + 34, PITCH.right - 34), y: clamp(ball.y, PITCH.top + 28, PITCH.bottom - 28) };
  let label = 'Throw-in';

  if (ball.y < PITCH.top || ball.y > PITCH.bottom) {
    spot.y = ball.y < PITCH.top ? PITCH.top + 30 : PITCH.bottom - 30;
    label = `${TEAMS[restartTeam].name} throw-in`;
  } else if (ball.x < PITCH.left || ball.x > PITCH.right) {
    const attackedGoalTeam = ball.x > PITCH.right ? 'tide' : 'ember';
    if (lastTeam === attackedGoalTeam) {
      restartTeam = attackedGoalTeam === 'ember' ? 'tide' : 'ember';
      spot = {
        x: ball.x > PITCH.right ? PITCH.right - 58 : PITCH.left + 58,
        y: ball.y < PITCH.centerY ? PITCH.top + 58 : PITCH.bottom - 58,
      };
      label = `${TEAMS[restartTeam].name} corner`;
    } else {
      restartTeam = attackedGoalTeam;
      const keeper = teamPlayers(state, restartTeam).find((player) => player.role === 'GK');
      spot = { x: keeper.home.x + TEAMS[restartTeam].attackDirection * 42, y: PITCH.centerY };
      label = `${TEAMS[restartTeam].name} goal kick`;
    }
  }

  const taker = teamPlayers(state, restartTeam)
    .filter((player) => label.includes('goal kick') ? player.role === 'GK' : player.role !== 'GK')
    .sort((a, b) => distance(a, spot) - distance(b, spot))[0];
  taker.x = spot.x - TEAMS[restartTeam].attackDirection * 24;
  taker.y = spot.y;
  taker.vx = 0;
  taker.vy = 0;
  taker.decision = 0.75;
  Object.assign(ball, {
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    ownerId: taker.id,
    lastTouchTeam: restartTeam,
    lastTouchId: taker.id,
    intendedReceiverId: null,
    passFromTeam: null,
    shotTeam: null,
    pickupDelay: 0,
  });
  if (restartTeam === 'ember') state.activeId = taker.id;
  setMessage(state, label, 1.8);
  state.lastEvent = 'restart';
  emit(event, 'whistle');
}

function handlePosts(state, event) {
  const posts = [
    { x: PITCH.left, y: PITCH.goalTop },
    { x: PITCH.left, y: PITCH.goalBottom },
    { x: PITCH.right, y: PITCH.goalTop },
    { x: PITCH.right, y: PITCH.goalBottom },
  ];
  for (const post of posts) {
    const dx = state.ball.x - post.x;
    const dy = state.ball.y - post.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.01 && dist < BALL_RADIUS + 7 && state.ball.z < 62) {
      const nx = dx / dist;
      const ny = dy / dist;
      const dot = state.ball.vx * nx + state.ball.vy * ny;
      state.ball.x = post.x + nx * (BALL_RADIUS + 8);
      state.ball.y = post.y + ny * (BALL_RADIUS + 8);
      state.ball.vx = (state.ball.vx - 2 * dot * nx) * 0.72;
      state.ball.vy = (state.ball.vy - 2 * dot * ny) * 0.72;
      state.ball.shotTeam = null;
      state.crowdEnergy = Math.min(1, state.crowdEnergy + 0.28);
      setMessage(state, 'Off the post!', 1.6);
      state.lastEvent = 'post';
      emit(event, 'post');
    }
  }
}

function tryPickupOrSave(state, event) {
  const ball = state.ball;
  if (ball.ownerId || ball.pickupDelay > 0 || state.mode !== 'playing') return;
  const speed = Math.hypot(ball.vx, ball.vy);
  const candidates = [...state.players].sort((a, b) => distance(a, ball) - distance(b, ball));

  for (const player of candidates) {
    const dist = distance(player, ball);
    const isKeeper = player.role === 'GK';
    const isReceiver = ball.intendedReceiverId === player.id;
    const saveRange = isKeeper && ball.shotTeam && ball.shotTeam !== player.team
      ? clamp(50 - speed / 42, 26, 38)
      : 0;
    if (saveRange && dist < saveRange && ball.z < 76) {
      const direction = TEAMS[player.team].attackDirection;
      player.dive = 1;
      player.diveDirection = ball.y >= player.y ? 1 : -1;
      ball.vx = direction * (260 + state.random() * 180);
      ball.vy = (ball.y < PITCH.centerY ? -1 : 1) * (150 + state.random() * 170);
      ball.vz = 120;
      ball.shotTeam = null;
      ball.lastTouchTeam = player.team;
      ball.lastTouchId = player.id;
      ball.pickupDelay = 0.18;
      state.crowdEnergy = Math.min(1, state.crowdEnergy + 0.24);
      setMessage(state, `${player.name} tips it away`, 1.8);
      state.lastEvent = 'save';
      emit(event, 'save', { team: player.team });
      return;
    }

    const controlRange = isReceiver ? 34 : isKeeper ? 31 : 27;
    const maxControlSpeed = isReceiver ? 860 : isKeeper ? 720 : 650;
    if (dist < controlRange && ball.z < 34 && speed < maxControlSpeed) {
      const wasPass = Boolean(ball.passFromTeam);
      const passTeam = ball.passFromTeam;
      ball.ownerId = player.id;
      ball.vx = player.vx;
      ball.vy = player.vy;
      ball.z = 0;
      ball.vz = 0;
      ball.intendedReceiverId = null;
      ball.passFromTeam = null;
      ball.shotTeam = null;
      ball.lastTouchTeam = player.team;
      ball.lastTouchId = player.id;
      player.decision = player.role === 'GK' ? 0.85 : 0.75;
      for (const opponent of teamPlayers(state, player.team === 'ember' ? 'tide' : 'ember')) {
        if (opponent.role !== 'GK') opponent.cooldown = Math.max(opponent.cooldown, 0.55);
      }
      if (player.team === 'ember') {
        state.activeId = player.id;
        if (wasPass && passTeam === 'ember') {
          state.passCombo += 1;
          state.glow = clamp(state.passCombo / 3, 0, 1);
          if (state.passCombo >= 3) setMessage(state, 'Lantern Glow ready — shoot with power', 2);
        } else if (wasPass && passTeam === 'tide') {
          setMessage(state, `${player.name} intercepts`, 1.6);
        }
      } else if (wasPass && passTeam === 'ember') {
        state.passCombo = 0;
        state.glow = Math.max(0, state.glow - 0.3);
        setMessage(state, 'Pass cut out by Tide', 1.6);
      }
      state.lastEvent = 'possession';
      emit(event, 'possession', { team: player.team });
      return;
    }

    if (!isKeeper && ball.shotTeam && ball.shotTeam !== player.team && dist < 25 && ball.z < 42 && speed > 620) {
      ball.vx *= -0.28;
      ball.vy += (state.random() - 0.5) * 360;
      ball.vz = 90;
      ball.shotTeam = null;
      ball.lastTouchTeam = player.team;
      ball.lastTouchId = player.id;
      ball.pickupDelay = 0.16;
      setMessage(state, 'Blocked on the line', 1.6);
      emit(event, 'block', { team: player.team });
      return;
    }
  }
}

function updateLooseBall(state, dt, event) {
  const ball = state.ball;
  ball.passAge += dt;
  ball.shotAge += dt;
  ball.pickupDelay = Math.max(0, ball.pickupDelay - dt);
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= 640 * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = Math.abs(ball.vz) > 95 ? -ball.vz * 0.42 : 0;
  }
  const friction = Math.exp(-(ball.z > 2 ? 0.22 : 0.82) * dt);
  ball.vx *= friction;
  ball.vy *= friction;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.04;

  handlePosts(state, event);
  const inGoalMouth = ball.y > PITCH.goalTop + 8 && ball.y < PITCH.goalBottom - 8 && ball.z < 62;
  if (inGoalMouth && ball.x < PITCH.left - 10) {
    awardGoal(state, 'tide', event);
    return;
  }
  if (inGoalMouth && ball.x > PITCH.right + 10) {
    awardGoal(state, 'ember', event);
    return;
  }
  tryPickupOrSave(state, event);
  if (state.mode !== 'playing' || ball.ownerId) return;
  const beyondGoal = ball.x < PITCH.left - 34 || ball.x > PITCH.right + 34;
  const beyondSide = ball.y < PITCH.top - 18 || ball.y > PITCH.bottom + 18;
  const crossedLineOutsideGoal = (ball.x < PITCH.left - 8 || ball.x > PITCH.right + 8) && !inGoalMouth;
  if (beyondGoal || beyondSide || crossedLineOutsideGoal) restartFromOut(state, event);
}

function updateAmbient(state, dt) {
  state.messageTimer = Math.max(0, state.messageTimer - dt);
  state.crowdEnergy = clamp(state.crowdEnergy - dt * 0.055, 0.22, 1);
  for (const particle of state.confetti) {
    particle.life -= dt;
    particle.x += particle.vx * dt + Math.sin(state.elapsed * 3 + particle.rotation) * 18 * dt;
    particle.y += particle.vy * dt;
    particle.vy += 28 * dt;
    particle.rotation += particle.spin * dt;
  }
  state.confetti = state.confetti.filter((particle) => particle.life > 0 && particle.y < 690);
  for (const mark of state.trail) mark.life -= dt;
  state.trail = state.trail.filter((mark) => mark.life > 0);
  if (!state.ball.ownerId && Math.hypot(state.ball.vx, state.ball.vy) > 260) {
    state.trail.push({ x: state.ball.x, y: state.ball.y, life: 0.34 });
    if (state.trail.length > 18) state.trail.shift();
  }
  for (const player of state.players) {
    player.cooldown = Math.max(0, player.cooldown - dt);
    player.stun = Math.max(0, player.stun - dt);
    player.dive = Math.max(0, player.dive - dt * 1.8);
    player.celebrate = Math.max(0, player.celebrate - dt * 0.32);
  }
}

function finishMatch(state, event) {
  state.mode = 'ended';
  state.timeLeft = 0;
  state.chargingShot = false;
  state.shotCharge = 0;
  const winner = state.score.ember === state.score.tide
    ? 'Honours even under the lanterns'
    : state.score.ember > state.score.tide
      ? 'Full time — Ember win the Lantern Cup'
      : 'Full time — Tide take the Lantern Cup';
  setMessage(state, winner, 6);
  state.crowdEnergy = 0.9;
  if (state.score.ember > state.score.tide) {
    for (const player of teamPlayers(state, 'ember')) player.celebrate = 1;
    addConfetti(state, 90);
  }
  state.lastEvent = 'full-time';
  emit(event, 'full-time');
}

export function updateMatch(state, controls = {}, dt = 1 / 60, event) {
  const step = clamp(dt, 0, 1 / 30);
  if (state.paused) return state;
  updateAmbient(state, step);

  if (state.mode === 'ready' || state.mode === 'ended') {
    updateAiPlayers(state, step, event);
    separatePlayers(state);
    updateOwnedBall(state, step);
    return state;
  }

  if (state.mode === 'goal') {
    state.modeTimer -= step;
    updateAiPlayers(state, step, event);
    separatePlayers(state);
    state.ball.x += state.ball.vx * step;
    state.ball.y += state.ball.vy * step;
    state.ball.x = clamp(state.ball.x, PITCH.left - 25, PITCH.right + 25);
    state.ball.y = clamp(state.ball.y, PITCH.goalTop + 12, PITCH.goalBottom - 12);
    state.ball.vx *= Math.exp(-5 * step);
    state.ball.vy *= Math.exp(-5 * step);
    if (state.modeTimer <= 0) {
      if (state.timeLeft <= 0) finishMatch(state, event);
      else {
        resetKickoff(state, state.pendingKickoffTeam, true);
        state.mode = 'playing';
        setMessage(state, `${TEAMS[state.pendingKickoffTeam].name} kick off`, 1.8);
        emit(event, 'whistle');
      }
    }
    return state;
  }

  state.elapsed += step;
  state.timeLeft = Math.max(0, state.timeLeft - step);
  updateControlledPlayer(state, controls, step);
  updateAiPlayers(state, step, event);
  separatePlayers(state);
  if (!updateOwnedBall(state, step)) updateLooseBall(state, step, event);

  if (state.timeLeft <= 0 && state.mode === 'playing') finishMatch(state, event);
  return state;
}
