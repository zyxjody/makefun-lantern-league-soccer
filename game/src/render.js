import { DIFFICULTIES, PITCH, TEAMS, VIEW, clamp, formatClock } from './config.js';
import { ballOwner, playerById } from './world.js';

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function hashNoise(index) {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function drawCrowd(ctx, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, 118);
  sky.addColorStop(0, '#071827');
  sky.addColorStop(1, '#12324a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, 118);

  for (let row = 0; row < 4; row += 1) {
    for (let i = 0; i < 118; i += 1) {
      const seed = row * 1000 + i;
      const x = 12 + i * 10.7 + hashNoise(seed) * 4;
      const wave = Math.sin(state.elapsed * (2.2 + state.crowdEnergy * 4) + i * 0.34 + row) * state.crowdEnergy * 3.2;
      const y = 25 + row * 17 + hashNoise(seed + 9) * 5 + wave;
      const palette = ['#f4c95d', '#e76f51', '#2a9d8f', '#e9f5ec', '#7fb3d5', '#f2a7bb'];
      ctx.fillStyle = palette[Math.floor(hashNoise(seed + 20) * palette.length)];
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(x, y, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.5;
      ctx.fillRect(x - 3, y + 3, 6, 5);
      ctx.globalAlpha = 1;
    }
  }

  ctx.save();
  ctx.font = '800 19px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 227, 163, 0.94)';
  ctx.fillText('EMBER HARBOUR', 178, 104);
  ctx.fillStyle = 'rgba(216, 251, 255, 0.94)';
  ctx.fillText('TIDE END', 1102, 104);
  ctx.restore();

  ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
  ctx.lineWidth = 1.4;
  for (const sag of [8, 18]) {
    ctx.beginPath();
    ctx.moveTo(0, sag);
    ctx.quadraticCurveTo(VIEW.width / 2, sag + 34, VIEW.width, sag);
    ctx.stroke();
    for (let i = 0; i <= 24; i += 1) {
      const t = i / 24;
      const x = t * VIEW.width;
      const y = (1 - t) * (1 - t) * sag + 2 * (1 - t) * t * (sag + 34) + t * t * sag;
      const glow = ctx.createRadialGradient(x, y + 8, 1, x, y + 8, 17);
      glow.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
      glow.addColorStop(0.35, 'rgba(255, 154, 72, 0.42)');
      glow.addColorStop(1, 'rgba(255, 154, 72, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y + 8, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i % 2 ? '#ffb45e' : '#ffe0a3';
      roundedRect(ctx, x - 4, y + 3, 8, 11, 4);
      ctx.fill();
    }
  }
}

function drawPitch(ctx) {
  ctx.fillStyle = '#08251f';
  ctx.fillRect(0, 104, VIEW.width, 548);
  const stripeWidth = (PITCH.right - PITCH.left) / 12;
  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle = i % 2 ? '#16704f' : '#1b7f58';
    ctx.fillRect(PITCH.left + i * stripeWidth, PITCH.top, stripeWidth + 1, PITCH.bottom - PITCH.top);
  }
  const sheen = ctx.createLinearGradient(PITCH.left, PITCH.top, PITCH.right, PITCH.bottom);
  sheen.addColorStop(0, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(0.48, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.13)');
  ctx.fillStyle = sheen;
  ctx.fillRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  ctx.beginPath();
  ctx.moveTo(PITCH.centerX, PITCH.top);
  ctx.lineTo(PITCH.centerX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 5, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [-1, 1]) {
    const lineX = side < 0 ? PITCH.left : PITCH.right;
    const boxX = side < 0 ? lineX : lineX - 164;
    const smallBoxX = side < 0 ? lineX : lineX - 68;
    ctx.strokeRect(boxX, PITCH.centerY - 132, 164, 264);
    ctx.strokeRect(smallBoxX, PITCH.centerY - 72, 68, 144);
    const spotX = lineX - side * 112;
    ctx.beginPath();
    ctx.arc(spotX, PITCH.centerY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, PITCH.centerY, 58, side < 0 ? -0.93 : Math.PI - 0.93, side < 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }

  for (const corner of [
    [PITCH.left, PITCH.top, 0],
    [PITCH.right, PITCH.top, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI],
    [PITCH.left, PITCH.bottom, Math.PI * 1.5],
  ]) {
    ctx.beginPath();
    ctx.arc(corner[0], corner[1], 18, corner[2], corner[2] + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const mouthX = side < 0 ? PITCH.left : PITCH.right;
  const backX = mouthX + side * PITCH.goalDepth;
  const x = Math.min(mouthX, backX);
  ctx.save();
  ctx.fillStyle = 'rgba(226, 246, 255, 0.16)';
  ctx.fillRect(x, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
  ctx.strokeStyle = 'rgba(226, 246, 255, 0.38)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 5; i += 1) {
    const gx = x + (PITCH.goalDepth / 5) * i;
    ctx.beginPath();
    ctx.moveTo(gx, PITCH.goalTop);
    ctx.lineTo(gx, PITCH.goalBottom);
    ctx.stroke();
  }
  for (let i = 0; i <= 8; i += 1) {
    const gy = PITCH.goalTop + ((PITCH.goalBottom - PITCH.goalTop) / 8) * i;
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + PITCH.goalDepth, gy);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(mouthX, PITCH.goalTop);
  ctx.lineTo(backX, PITCH.goalTop);
  ctx.lineTo(backX, PITCH.goalBottom);
  ctx.lineTo(mouthX, PITCH.goalBottom);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (const y of [PITCH.goalTop, PITCH.goalBottom]) {
    ctx.beginPath();
    ctx.arc(mouthX, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAim(ctx, state, input) {
  const owner = ballOwner(state);
  if (!owner || owner.team !== 'ember' || state.mode !== 'playing') return;
  const aim = input?.mouse.inside ? input.mouse : state.aimPoint;
  if (!aim) return;
  ctx.save();
  ctx.strokeStyle = state.chargingShot ? 'rgba(255, 209, 102, 0.92)' : 'rgba(255,255,255,0.58)';
  ctx.lineWidth = state.chargingShot ? 3 : 2;
  ctx.setLineDash([7, 8]);
  ctx.beginPath();
  ctx.moveTo(state.ball.x, state.ball.y);
  ctx.lineTo(aim.x, aim.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(aim.x, aim.y, state.chargingShot ? 15 + state.shotCharge * 10 : 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(aim.x - 18, aim.y);
  ctx.lineTo(aim.x - 6, aim.y);
  ctx.moveTo(aim.x + 6, aim.y);
  ctx.lineTo(aim.x + 18, aim.y);
  ctx.moveTo(aim.x, aim.y - 18);
  ctx.lineTo(aim.x, aim.y - 6);
  ctx.moveTo(aim.x, aim.y + 6);
  ctx.lineTo(aim.x, aim.y + 18);
  ctx.stroke();
  ctx.restore();
}

function drawTrail(ctx, state) {
  for (const mark of state.trail) {
    ctx.save();
    ctx.globalAlpha = clamp(mark.life * 1.15, 0, 0.42);
    ctx.fillStyle = '#fff7d6';
    ctx.beginPath();
    ctx.arc(mark.x, mark.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPlayer(ctx, state, player) {
  const team = TEAMS[player.team];
  const speed = Math.hypot(player.vx, player.vy);
  const bob = Math.sin(player.runPhase * 2) * clamp(speed / 180, 0, 1) * 2.2;
  const celebrateLift = player.celebrate > 0 ? Math.abs(Math.sin(state.elapsed * 7 + player.runPhase)) * 7 * player.celebrate : 0;
  const diveOffset = player.dive * 24;
  const x = player.x + (player.role === 'GK' ? team.attackDirection * diveOffset * 0.35 : 0);
  const y = player.y + player.diveDirection * diveOffset - celebrateLift;
  const angle = Math.atan2(player.facingY, player.facingX);

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 22, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  if (player.id === state.activeId && player.team === 'ember') {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 20, 27, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(player.x - 8, player.y - 48 + bob);
    ctx.lineTo(player.x + 8, player.y - 48 + bob);
    ctx.lineTo(player.x, player.y - 37 + bob);
    ctx.closePath();
    ctx.fill();
  }

  ctx.translate(x, y + bob);
  ctx.rotate(player.dive > 0 ? player.diveDirection * player.dive * 0.72 : clamp(player.facingY * 0.08, -0.08, 0.08));

  const legSwing = Math.sin(player.runPhase * 2) * clamp(speed / 28, 0, 9);
  ctx.strokeStyle = player.skin;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, 13);
  ctx.lineTo(-8 - legSwing * 0.45, 27);
  ctx.moveTo(6, 13);
  ctx.lineTo(8 + legSwing * 0.45, 27);
  ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.ellipse(-9 - legSwing * 0.45, 29, 6, 3.5, -0.25, 0, Math.PI * 2);
  ctx.ellipse(9 + legSwing * 0.45, 29, 6, 3.5, 0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = team.shorts;
  roundedRect(ctx, -13, 5, 26, 15, 5);
  ctx.fill();

  const kit = player.role === 'GK' ? team.goalkeeper : team.kit;
  ctx.fillStyle = kit;
  roundedRect(ctx, -16, -17, 32, 27, 9);
  ctx.fill();
  ctx.save();
  roundedRect(ctx, -16, -17, 32, 27, 9);
  ctx.clip();
  ctx.fillStyle = team.trim;
  if (player.team === 'ember') {
    ctx.rotate(-0.62);
    ctx.fillRect(-24, -5, 48, 7);
  } else {
    ctx.fillRect(-17, -5, 34, 6);
    ctx.fillRect(-17, 4, 34, 4);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1.4;
  roundedRect(ctx, -16, -17, 32, 27, 9);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 13px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 3;
  ctx.fillText(String(player.number), 0, -3);
  ctx.shadowBlur = 0;

  const armLift = player.celebrate > 0 ? -18 : 7 + Math.sin(player.runPhase * 2) * 3;
  ctx.strokeStyle = player.skin;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(-14, -10);
  ctx.lineTo(-23, armLift);
  ctx.moveTo(14, -10);
  ctx.lineTo(23, player.celebrate > 0 ? -18 : 7 - Math.sin(player.runPhase * 2) * 3);
  ctx.stroke();

  ctx.fillStyle = player.skin;
  ctx.beginPath();
  ctx.arc(0, -25, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = player.hair;
  ctx.beginPath();
  ctx.arc(0, -29, 10.5, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(0, -36, -10.5, -29);
  ctx.fill();
  ctx.fillStyle = 'rgba(17,24,39,0.82)';
  ctx.beginPath();
  ctx.arc(Math.cos(angle) * 3.4 - 3, -24 + Math.sin(angle) * 1.4, 1.25, 0, Math.PI * 2);
  ctx.arc(Math.cos(angle) * 3.4 + 3, -24 + Math.sin(angle) * 1.4, 1.25, 0, Math.PI * 2);
  ctx.fill();

  if (player.stun > 0) {
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 15px Inter, system-ui, sans-serif';
    ctx.fillText('✦', -13, -42);
    ctx.fillText('✦', 13, -45);
  }
  ctx.restore();
}

function drawBall(ctx, state) {
  const ball = state.ball;
  const scale = 1 + ball.z / 115;
  const radius = 10.5 * scale;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(ball.x + ball.z * 0.16, ball.y + 11, radius * 0.95, radius * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(ball.x, ball.y - ball.z * 0.52);
  ctx.rotate(ball.spin);
  const gradient = ctx.createRadialGradient(-radius * 0.35, -radius * 0.4, 1, 0, 0, radius);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(0.72, '#f1f5f9');
  gradient.addColorStop(1, '#b6c2cf');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.42)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#172033';
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * radius * 0.58, Math.sin(angle) * radius * 0.58, radius * 0.19, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawConfetti(ctx, state) {
  for (const particle of state.confetti) {
    ctx.save();
    ctx.translate(particle.x, particle.y);
    ctx.rotate(particle.rotation);
    ctx.globalAlpha = clamp(particle.life, 0, 1);
    ctx.fillStyle = particle.color;
    ctx.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
    ctx.restore();
  }
}

function drawScoreboard(ctx, state) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.42)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 5;
  roundedRect(ctx, 386, 16, 508, 70, 18);
  ctx.fillStyle = 'rgba(5, 18, 29, 0.92)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,209,102,0.72)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffb199';
  ctx.font = '900 25px Inter, system-ui, sans-serif';
  ctx.fillText('EMBER', 478, 43);
  ctx.fillStyle = '#a5f3fc';
  ctx.fillText('TIDE', 802, 43);
  ctx.fillStyle = '#ffffff';
  ctx.font = '950 42px Inter, system-ui, sans-serif';
  ctx.fillText(`${state.score.ember} – ${state.score.tide}`, 640, 43);
  ctx.font = '800 13px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`LANTERN CUP  •  ${formatClock(state.timeLeft)}`, 640, 72);
  ctx.restore();
}

function drawHud(ctx, state) {
  drawScoreboard(ctx, state);
  const active = playerById(state, state.activeId);
  ctx.save();
  ctx.fillStyle = 'rgba(4, 17, 27, 0.94)';
  ctx.fillRect(0, 650, VIEW.width, 70);
  ctx.fillStyle = 'rgba(255,209,102,0.75)';
  ctx.fillRect(0, 650, VIEW.width, 2);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 17px Inter, system-ui, sans-serif';
  ctx.fillText(active ? `${active.name}  #${active.number}` : 'EMBER', 28, 675);
  ctx.font = '700 12px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#b8c7d4';
  ctx.fillText('STAMINA', 28, 698);
  roundedRect(ctx, 104, 691, 154, 12, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  roundedRect(ctx, 104, 691, 154 * clamp(active?.stamina ?? 1, 0, 1), 12, 6);
  ctx.fillStyle = (active?.stamina ?? 1) < 0.25 ? '#fb7185' : '#4ade80';
  ctx.fill();

  ctx.fillStyle = '#ffd166';
  ctx.font = '900 15px Inter, system-ui, sans-serif';
  const glowText = state.glow >= 1 ? 'LANTERN GLOW READY' : `PASS CHAIN ×${state.passCombo}`;
  ctx.fillText(glowText, 292, 675);
  roundedRect(ctx, 292, 691, 168, 12, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  roundedRect(ctx, 292, 691, 168 * clamp(state.glow, 0, 1), 12, 6);
  ctx.fillStyle = '#ffb45e';
  ctx.fill();

  if (state.chargingShot) {
    ctx.fillStyle = '#ffffff';
    ctx.fillText('SHOT POWER', 492, 675);
    roundedRect(ctx, 492, 691, 132, 12, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fill();
    roundedRect(ctx, 492, 691, 132 * clamp(state.shotCharge, 0, 1), 12, 6);
    ctx.fillStyle = state.shotCharge > 0.82 ? '#fb7185' : '#ffd166';
    ctx.fill();
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '750 14px Inter, system-ui, sans-serif';
  ctx.fillText('WASD move  •  Shift sprint  •  Click / Space pass', 1252, 672);
  ctx.fillStyle = '#9fb3c4';
  ctx.font = '700 13px Inter, system-ui, sans-serif';
  ctx.fillText('J through ball  •  Hold K / right-click shoot  •  Q switch  •  P pause', 1252, 696);
  ctx.restore();

  if (state.messageTimer > 0 && state.mode !== 'ready' && state.mode !== 'ended') {
    ctx.save();
    ctx.globalAlpha = clamp(state.messageTimer, 0, 1);
    ctx.font = '900 25px Inter, system-ui, sans-serif';
    const width = Math.min(760, ctx.measureText(state.message).width + 54);
    roundedRect(ctx, (VIEW.width - width) / 2, 96, width, 44, 22);
    ctx.fillStyle = state.mode === 'goal' ? 'rgba(146, 64, 14, 0.92)' : 'rgba(5, 18, 29, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.72)';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.message, VIEW.width / 2, 119);
    ctx.restore();
  }
}

function drawReadyOverlay(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(3, 12, 20, 0.48)';
  ctx.fillRect(0, 104, VIEW.width, 548);
  roundedRect(ctx, 330, 190, 620, 330, 28);
  ctx.fillStyle = 'rgba(5, 20, 32, 0.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.82)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '950 54px Inter, system-ui, sans-serif';
  ctx.fillText('LANTERN LEAGUE', 640, 262);
  ctx.fillStyle = '#ffffff';
  ctx.font = '850 25px Inter, system-ui, sans-serif';
  ctx.fillText('Ember vs Tide — five-a-side under the harbour lights', 640, 306);
  ctx.fillStyle = '#c7d7e4';
  ctx.font = '700 19px Inter, system-ui, sans-serif';
  ctx.fillText('Pass in chains to charge Lantern Glow. Press, sprint, and shoot before 0:00.', 640, 348);
  ctx.fillText('Mouse aims. Click passes. Hold right-click or K to strike.', 640, 380);
  ctx.fillStyle = '#ffb45e';
  ctx.font = '900 23px Inter, system-ui, sans-serif';
  ctx.fillText('PRESS SPACE OR CLICK TO KICK OFF', 640, 438);
  ctx.fillStyle = '#8fa9bc';
  ctx.font = '750 15px Inter, system-ui, sans-serif';
  ctx.fillText(`Difficulty: ${DIFFICULTIES[state.difficulty].label}  •  Keys 1 / 2 / 3  •  M sound`, 640, 478);
  ctx.restore();
}

function drawEndedOverlay(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(3, 12, 20, 0.34)';
  ctx.fillRect(0, 104, VIEW.width, 548);
  roundedRect(ctx, 386, 226, 508, 272, 28);
  ctx.fillStyle = 'rgba(5, 20, 32, 0.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.86)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '950 42px Inter, system-ui, sans-serif';
  ctx.fillText('FULL TIME', 640, 282);
  ctx.fillStyle = '#ffffff';
  ctx.font = '950 50px Inter, system-ui, sans-serif';
  ctx.fillText(`EMBER ${state.score.ember} – ${state.score.tide} TIDE`, 640, 348);
  ctx.font = '800 21px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#dbeafe';
  ctx.fillText(state.message.replace('Full time — ', ''), 640, 390);
  ctx.font = '750 17px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#a9bfd1';
  ctx.fillText(
    `Shots ${state.stats.ember.shots}–${state.stats.tide.shots}   •   Passes ${state.stats.ember.passes}–${state.stats.tide.passes}   •   Tackles ${state.stats.ember.tackles}–${state.stats.tide.tackles}`,
    640,
    434,
  );
  ctx.fillStyle = '#ffb45e';
  ctx.font = '900 20px Inter, system-ui, sans-serif';
  ctx.fillText('PRESS R FOR A REMATCH', 640, 476);
  ctx.restore();
}

function drawPausedOverlay(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(3,12,20,0.58)';
  ctx.fillRect(0, 104, VIEW.width, 548);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '950 54px Inter, system-ui, sans-serif';
  ctx.fillText('PAUSED', 640, 372);
  ctx.font = '800 20px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('Press P to resume', 640, 416);
  ctx.restore();
}

export function drawGame(ctx, state, input) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx, state);
  drawPitch(ctx);
  drawGoal(ctx, -1);
  drawGoal(ctx, 1);
  drawAim(ctx, state, input);
  drawTrail(ctx, state);
  const sortedPlayers = [...state.players].sort((a, b) => a.y - b.y);
  for (const player of sortedPlayers) drawPlayer(ctx, state, player);
  drawBall(ctx, state);
  drawConfetti(ctx, state);
  drawHud(ctx, state);
  if (state.mode === 'ready') drawReadyOverlay(ctx, state);
  if (state.mode === 'ended') drawEndedOverlay(ctx, state);
  if (state.paused) drawPausedOverlay(ctx);
}
