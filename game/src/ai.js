import { DIFFICULTIES, PITCH, TEAMS, clamp, distance, normalize } from './config.js';
import { ballOwner, teamPlayers } from './world.js';

function shiftedHome(state, player) {
  const ballPullX = (state.ball.x - PITCH.centerX) * (player.role === 'GK' ? 0.025 : 0.16);
  const ballPullY = (state.ball.y - PITCH.centerY) * (player.role === 'GK' ? 0.08 : 0.13);
  return {
    x: clamp(player.home.x + ballPullX, PITCH.left + 24, PITCH.right - 24),
    y: clamp(player.home.y + ballPullY, PITCH.top + 28, PITCH.bottom - 28),
  };
}

function nearestOutfield(state, teamId, point, excludeId = null) {
  return teamPlayers(state, teamId)
    .filter((player) => player.role !== 'GK' && player.id !== excludeId)
    .sort((a, b) => distance(a, point) - distance(b, point))[0];
}

function goalkeeperTarget(state, player) {
  const direction = TEAMS[player.team].attackDirection;
  const lineX = direction > 0 ? PITCH.left + 40 : PITCH.right - 40;
  const tracking = state.ball.shotTeam && state.ball.shotTeam !== player.team ? 0.12 : 0.3;
  const ballSide = clamp((state.ball.y - PITCH.centerY) * tracking, -52, 52);
  const advance = clamp((direction > 0 ? PITCH.centerX - state.ball.x : state.ball.x - PITCH.centerX) / 28, 0, 18);
  return {
    x: lineX + direction * advance,
    y: clamp(PITCH.centerY + ballSide, PITCH.goalTop + 18, PITCH.goalBottom - 18),
  };
}

function supportTarget(state, player) {
  const home = shiftedHome(state, player);
  const direction = TEAMS[player.team].attackDirection;
  const lane = player.role === 'FW' ? 0.2 : player.role === 'MF' ? 0.12 : 0.04;
  return {
    x: clamp(home.x + direction * 90 * lane + (state.ball.x - PITCH.centerX) * 0.08, PITCH.left + 28, PITCH.right - 28),
    y: clamp(home.y + (player.home.y < PITCH.centerY ? -24 : 24) * lane, PITCH.top + 34, PITCH.bottom - 34),
  };
}

function markingTarget(state, player) {
  const opponents = teamPlayers(state, player.team === 'ember' ? 'tide' : 'ember')
    .filter((opponent) => opponent.role !== 'GK')
    .sort((a, b) => distance(a, player.home) - distance(b, player.home));
  const mark = opponents[0];
  if (!mark) return shiftedHome(state, player);
  const ownGoalX = TEAMS[player.team].attackDirection > 0 ? PITCH.left : PITCH.right;
  return {
    x: mark.x + (ownGoalX - mark.x) * 0.16,
    y: mark.y + (PITCH.centerY - mark.y) * 0.08,
  };
}

export function desiredVelocity(state, player) {
  const owner = ballOwner(state);
  const difficulty = DIFFICULTIES[state.difficulty] || DIFFICULTIES[2];
  const teamHasBall = owner?.team === player.team;
  const opponentHasBall = owner && owner.team !== player.team;
  let target = shiftedHome(state, player);
  let urgency = 0.72;

  if (player.role === 'GK') {
    target = goalkeeperTarget(state, player);
    urgency = state.ball.shotTeam && state.ball.shotTeam !== player.team
      ? (state.ball.shotAge < 0.14 ? 0.14 : 0.45)
      : 0.86;
  } else if (owner?.id === player.id) {
    const direction = TEAMS[player.team].attackDirection;
    target = {
      x: direction > 0 ? PITCH.right - 54 : PITCH.left + 54,
      y: PITCH.centerY + Math.sin(state.elapsed * 1.7 + player.runPhase) * 72,
    };
    urgency = 0.94;
  } else if (teamHasBall) {
    target = supportTarget(state, player);
    urgency = 0.78;
  } else if (opponentHasBall) {
    const presser = nearestOutfield(state, player.team, owner);
    const second = nearestOutfield(state, player.team, owner, presser?.id);
    if (player.id === presser?.id) {
      target = { x: owner.x + owner.vx * 0.16, y: owner.y + owner.vy * 0.16 };
      urgency = player.team === 'tide' ? difficulty.reaction : 1.02;
    } else if (player.id === second?.id) {
      const ownGoalX = TEAMS[player.team].attackDirection > 0 ? PITCH.left : PITCH.right;
      target = {
        x: owner.x + (ownGoalX - owner.x) * 0.22,
        y: owner.y + (PITCH.centerY - owner.y) * 0.18,
      };
      urgency = 0.88;
    } else {
      target = markingTarget(state, player);
      urgency = 0.74;
    }
  } else {
    const chaser = nearestOutfield(state, player.team, state.ball);
    if (player.id === chaser?.id && state.ball.intendedReceiverId !== player.id) {
      target = {
        x: state.ball.x + state.ball.vx * 0.12,
        y: state.ball.y + state.ball.vy * 0.12,
      };
      urgency = 1;
    } else if (state.ball.intendedReceiverId === player.id) {
      target = { x: state.ball.x + state.ball.vx * 0.18, y: state.ball.y + state.ball.vy * 0.18 };
      urgency = 0.96;
    } else {
      target = shiftedHome(state, player);
    }
  }

  const delta = normalize(target.x - player.x, target.y - player.y);
  const baseSpeed = player.role === 'GK' ? 218 : player.role === 'FW' ? 252 : 238;
  const teamScale = player.team === 'tide' ? difficulty.speed : 1;
  const staminaScale = 0.72 + player.stamina * 0.28;
  const arriveScale = clamp(delta.length / 74, 0.18, 1);
  const speed = baseSpeed * urgency * teamScale * staminaScale * arriveScale;
  return {
    vx: delta.x * speed,
    vy: delta.y * speed,
    target,
    urgency,
    sprinting: urgency > 0.96 && delta.length > 90,
  };
}

export function choosePassTarget(state, passer, aim = null, through = false) {
  const direction = TEAMS[passer.team].attackDirection;
  const candidates = teamPlayers(state, passer.team).filter((player) => player.id !== passer.id);
  let best = null;
  let bestScore = -Infinity;
  for (const candidate of candidates) {
    const forward = (candidate.x - passer.x) * direction;
    const separation = distance(candidate, passer);
    const openness = Math.min(
      ...teamPlayers(state, passer.team === 'ember' ? 'tide' : 'ember').map((opponent) => distance(candidate, opponent)),
    );
    let score = forward * 0.55 + openness * 0.42 - Math.abs(separation - 250) * 0.12;
    if (candidate.role === 'GK') score -= 180;
    if (aim) score -= distance(candidate, aim) * 0.9;
    if (through) score += forward * 0.45 + (candidate.role === 'FW' ? 90 : 0);
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}
