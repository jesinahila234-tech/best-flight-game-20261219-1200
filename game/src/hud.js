// Lit instruments and screens: compass tape, speed/altitude tapes, attitude
// ball, throttle & fuel gauges, minimap, mission banner, title and debrief.

import { VIEW, FT, DEG, clamp, wrapDeg, angDiff } from './config.js';
import { ISLANDS, RUNWAY } from './world.js';
import { nextObjectiveInfo } from './physics.js';
import { MISSIONS } from './missions.js';

const FONT = 'Georgia, serif';
function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(13,17,40,.78)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,.45)'; ctx.lineWidth = 1.4; ctx.stroke();
}
function text(ctx, str, x, y, size, colour = '#ffe9c4', align = 'center', bold = true) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  ctx.textAlign = align; ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, s, proj) {
  const { w, h } = VIEW, p = s.plane;
  drawCompass(ctx, s, w);
  drawTape(ctx, 26, h * 0.30, 86, 300, p.speedKt, 'SPD', 'kt', 10, 52, '#39d0c4');
  drawTape(ctx, w - 112, h * 0.30, 86, 300, p.alt * FT, 'ALT', 'ft', 200, null, '#ffb84d');
  // Vertical speed readout under the altitude tape.
  panel(ctx, w - 112, h * 0.30 + 310, 86, 44);
  text(ctx, 'V/S', w - 69, h * 0.30 + 330, 12, '#ffd98a');
  text(ctx, `${p.vsFpm >= 0 ? '+' : ''}${Math.round(p.vsFpm)}`, w - 69, h * 0.30 + 350, 17,
    Math.abs(p.vsFpm) > 1400 ? '#ff9e7a' : '#fff6e0');

  drawAttitude(ctx, s, 96, h - 120, 62);
  drawBars(ctx, s, 178, h - 158);
  drawMinimap(ctx, s, w - 118, h - 112, 92);
  drawBanner(ctx, s, w);
  drawTargetMarker(ctx, s, proj, w, h);

  // Warnings, centre screen, impossible to miss.
  const warn = [];
  if (p.stalled) warn.push(['⚠ STALL — nose down, add power', '#ff5252']);
  else if (p.speedKt < 66 && !p.onGround) warn.push(['LOW SPEED', '#ffb84d']);
  if (p.fuel <= 0) warn.push(['ENGINE STARVED — glide to the field', '#ff5252']);
  else if (p.fuel < 16) warn.push(['LOW FUEL', '#ffb84d']);
  if (p.hull < 40) warn.push(['HULL CRITICAL', '#ff5252']);
  if (s.message && s.time < s.messageUntil) warn.push([s.message, '#ffe9c4']);
  warn.slice(0, 2).forEach(([msg, col], i) => {
    if ((s.time * 2 + i) % 1 < 0.25 && col === '#ff5252') return;
    const y = h * 0.30 + i * 40;
    ctx.font = `bold 25px ${FONT}`;
    const tw = ctx.measureText(msg).width;
    panel(ctx, w / 2 - tw / 2 - 18, y - 30, tw + 36, 42);
    text(ctx, msg, w / 2, y, 25, col);
  });

  // Flight-path marker + G / gear / flaps state, bottom centre.
  ctx.strokeStyle = 'rgba(123,228,149,.9)'; ctx.lineWidth = 2.4;
  const fx = w / 2, fy = h * 0.46 + clamp(p.vsFpm / 90, -46, 46);
  ctx.beginPath(); ctx.arc(fx, fy, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fx - 30, fy); ctx.lineTo(fx - 15, fy);
  ctx.moveTo(fx + 15, fy); ctx.lineTo(fx + 30, fy);
  ctx.moveTo(fx, fy - 24); ctx.lineTo(fx, fy - 15); ctx.stroke();
  panel(ctx, w / 2 - 158, h - 52, 316, 38);
  text(ctx, `${p.g.toFixed(1)}G   ${p.gear ? 'GEAR ▼' : 'GEAR ▲'}   ${p.flaps ? 'FLAPS' : 'CLEAN'}   THR ${Math.round(p.throttle * 100)}%`,
    w / 2, h - 27, 16, '#fff6e0');
}

function drawCompass(ctx, s, w) {
  const p = s.plane, cx = w / 2, y = 18, halfW = 236;
  panel(ctx, cx - halfW, y, halfW * 2, 52);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(cx - halfW + 4, y + 4, halfW * 2 - 8, 44, 9); ctx.clip();
  for (let d = -60; d <= 60; d += 5) {
    const heading = wrapDeg(Math.round((p.heading + d) / 5) * 5);
    const x = cx + angDiff(heading, p.heading) * 9.2;
    if (x < cx - halfW + 14 || x > cx + halfW - 14) continue;
    const major = heading % 30 === 0;
    ctx.strokeStyle = 'rgba(255,233,196,.85)'; ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(x, y + (major ? 30 : 38)); ctx.lineTo(x, y + 48); ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[heading] || String(heading / 10).padStart(2, '0');
      text(ctx, label, x, y + 26, 17, heading % 90 === 0 ? '#ffb84d' : '#ffe9c4');
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ff7a59';
  ctx.beginPath(); ctx.moveTo(cx - 9, y + 2); ctx.lineTo(cx + 9, y + 2); ctx.lineTo(cx, y + 15); ctx.closePath(); ctx.fill();
  panel(ctx, cx + halfW + 12, y, 104, 52);
  text(ctx, 'HDG', cx + halfW + 64, y + 21, 12, '#ffd98a');
  text(ctx, `${String(Math.round(p.heading)).padStart(3, '0')}°`, cx + halfW + 64, y + 45, 24, '#fff6e0');
}

function drawTape(ctx, x, y, w, h, value, label, unit, step, redBelow, colour) {
  panel(ctx, x, y, w, h);
  text(ctx, label, x + w / 2, y + 22, 14, '#ffd98a');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 28, w - 6, h - 74, 8); ctx.clip();
  const pxPer = label === 'SPD' ? 2.1 : 0.11;
  const first = Math.floor((value - (h / 2) / pxPer) / step) * step;
  for (let v = first; v < value + (h / 2) / pxPer + step; v += step) {
    if (v < 0) continue;
    const ty = y + h / 2 - (v - value) * pxPer;
    if (ty < y + 30 || ty > y + h - 48) continue;
    const major = label === 'SPD' ? v % 20 === 0 : v % 1000 === 0;
    ctx.strokeStyle = redBelow && v < redBelow ? '#ff5252' : 'rgba(255,233,196,.8)';
    ctx.lineWidth = major ? 2.2 : 1.1;
    ctx.beginPath(); ctx.moveTo(x + w - (major ? 26 : 16), ty); ctx.lineTo(x + w - 6, ty); ctx.stroke();
    if (major) text(ctx, String(v), x + 30, ty + 5, 14, redBelow && v < redBelow ? '#ff9e7a' : '#ffe9c4');
  }
  ctx.restore();
  // Current value box.
  ctx.beginPath(); ctx.roundRect(x + 6, y + h / 2 - 19, w - 12, 38, 8);
  ctx.fillStyle = 'rgba(255,184,77,.92)'; ctx.fill();
  text(ctx, String(Math.round(value)), x + w / 2, y + h / 2 + 8, 23, '#241a10');
  text(ctx, unit, x + w / 2, y + h - 12, 13, colour);
}

function drawAttitude(ctx, s, cx, cy, r) {
  const p = s.plane;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-p.roll * DEG);
  const pitchPx = clamp(p.pitch * 2.2, -r, r);
  const sky = ctx.createLinearGradient(0, -r, 0, r);
  sky.addColorStop(0, '#3d6ea5'); sky.addColorStop(0.5, '#7ab5d9');
  ctx.fillStyle = sky; ctx.fillRect(-r * 1.6, -r * 1.6, r * 3.2, r * 1.6 + pitchPx);
  ctx.fillStyle = '#8a5a34'; ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchPx); ctx.lineTo(r * 1.6, pitchPx); ctx.stroke();
  ctx.lineWidth = 1.4;
  for (const d of [-20, -10, 10, 20]) {
    const yy = pitchPx - d * 2.2, len = d % 20 === 0 ? 26 : 16;
    ctx.beginPath(); ctx.moveTo(-len, yy); ctx.lineTo(len, yy); ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,214,150,.75)'; ctx.lineWidth = 3; ctx.stroke();
  // Fixed aircraft symbol + bank pointer.
  ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 12, cy); ctx.lineTo(cx - 12, cy + 9);
  ctx.moveTo(cx + 34, cy); ctx.lineTo(cx + 12, cy); ctx.lineTo(cx + 12, cy + 9);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2); ctx.fillStyle = '#ffb84d'; ctx.fill();
  const ba = (-90 - p.roll) * DEG;
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(ba) * (r - 4), cy + Math.sin(ba) * (r - 4));
  ctx.lineTo(cx + Math.cos(ba - 0.14) * (r - 16), cy + Math.sin(ba - 0.14) * (r - 16));
  ctx.lineTo(cx + Math.cos(ba + 0.14) * (r - 16), cy + Math.sin(ba + 0.14) * (r - 16));
  ctx.closePath(); ctx.fill();
  text(ctx, 'ATTITUDE', cx, cy + r + 17, 11, '#ffd98a');
}

function drawBars(ctx, s, x, y) {
  const p = s.plane;
  const bar = (yy, label, frac, colour, value) => {
    text(ctx, label, x, yy + 5, 13, '#ffd98a', 'left');
    ctx.beginPath(); ctx.roundRect(x + 58, yy - 9, 150, 15, 7);
    ctx.fillStyle = 'rgba(13,17,40,.65)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,150,.4)'; ctx.lineWidth = 1.2; ctx.stroke();
    if (frac > 0.01) {
      ctx.beginPath(); ctx.roundRect(x + 60, yy - 7, 146 * clamp(frac, 0, 1), 11, 5);
      ctx.fillStyle = colour; ctx.fill();
    }
    text(ctx, value, x + 216, yy + 5, 14, '#fff6e0', 'left');
  };
  panel(ctx, x - 12, y - 24, 292, 104);
  bar(y, 'THR', p.throttle, '#ff7a59', `${Math.round(p.throttle * 100)}%`);
  bar(y + 28, 'FUEL', p.fuel / 100, p.fuel < 16 ? '#ff5252' : '#7be495', `${Math.round(p.fuel)}%`);
  bar(y + 56, 'HULL', p.hull / 100, p.hull < 40 ? '#ff5252' : '#39d0c4', `${Math.round(p.hull)}%`);
}

function drawMinimap(ctx, s, cx, cy, r) {
  const p = s.plane, scale = r / 3300;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(18,52,84,.88)'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  for (const isl of ISLANDS) {
    const x = cx + (isl.x - p.x) * scale, y = cy - (isl.z - p.z) * scale;
    ctx.beginPath(); ctx.arc(x, y, Math.max(2, isl.r * scale), 0, Math.PI * 2);
    ctx.fillStyle = isl.peak ? '#8a7a68' : '#5d8a5e'; ctx.fill();
  }
  // Runway tick.
  const rx = cx + (RUNWAY.x - p.x) * scale, ry = cy - (RUNWAY.z + 380 - p.z) * scale;
  ctx.save(); ctx.translate(rx, ry); ctx.rotate(-RUNWAY.heading * DEG);
  ctx.fillStyle = '#fff6e0'; ctx.fillRect(-2, -13, 4, 26); ctx.restore();
  // Objectives.
  s.mission.objectives.forEach((obj, i) => {
    if (i < s.objIndex || obj.kind === 'land') return;
    const x = cx + (obj.x - p.x) * scale, y = cy - (obj.z - p.z) * scale;
    ctx.beginPath(); ctx.arc(x, y, i === s.objIndex ? 7 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = i === s.objIndex ? '#ffb84d' : 'rgba(140,220,235,.8)'; ctx.fill();
    if (i === s.objIndex) {
      ctx.beginPath(); ctx.arc(x, y, 11 + Math.sin(s.time * 4) * 2.5, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 2; ctx.stroke();
    }
  });
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,214,150,.7)'; ctx.lineWidth = 2.5; ctx.stroke();
  // Own ship, pointing along heading (map is north-up).
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(p.heading * DEG);
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(8, 9); ctx.lineTo(0, 4); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, 'N', cx, cy - r + 17, 14, '#ffb84d');
  text(ctx, 'LANTERN ISLES', cx, cy + r - 9, 11, '#ffd98a');
}

function drawBanner(ctx, s, w) {
  const info = nextObjectiveInfo(s);
  panel(ctx, 22, 18, 332, 86);
  text(ctx, `${s.mission.num} · ${s.mission.title.toUpperCase()}`, 40, 44, 15, '#ffb84d', 'left');
  if (info) {
    text(ctx, info.obj.label, 40, 70, 18, '#fff6e0', 'left');
    const km = (info.dist / 1000).toFixed(1);
    const rel = angDiff(info.bearing, s.plane.heading);
    const arrow = Math.abs(rel) < 12 ? '▲' : rel > 0 ? '▶' : '◀';
    text(ctx, `${arrow} ${km} km · brg ${String(Math.round(info.bearing)).padStart(3, '0')}°`, 40, 94, 15, '#9fe8de', 'left');
  } else {
    text(ctx, 'All objectives complete', 40, 70, 18, '#7be495', 'left');
  }
  // Score + clock, top right.
  panel(ctx, w - 222, 84, 200, 64);
  text(ctx, 'SCORE', w - 204, 108, 12, '#ffd98a', 'left');
  text(ctx, String(s.score).padStart(6, '0'), w - 40, 112, 26, '#fff6e0', 'right');
  const left = Math.max(0, s.mission.timeLimit - s.elapsed);
  const mm = Math.floor(left / 60), ss = String(Math.floor(left % 60)).padStart(2, '0');
  text(ctx, `⏱ ${mm}:${ss}`, w - 40, 138, 16, left < 45 ? '#ff9e7a' : '#9fe8de', 'right');
}

function drawTargetMarker(ctx, s, proj, w, h) {
  const info = nextObjectiveInfo(s);
  if (!info) return;
  const pt = proj.point(info.point.x, info.point.alt, info.point.z);
  const rel = angDiff(info.bearing, s.plane.heading);
  let x, y, offscreen = false;
  if (pt && Math.abs(rel) < 62 && pt.x > 130 && pt.x < w - 130 && pt.y > 110 && pt.y < h - 190) {
    x = pt.x; y = pt.y - 64;
  } else {
    offscreen = true;
    x = clamp(w / 2 + rel * 8.5, 170, w - 170);
    y = 132;
  }
  ctx.save(); ctx.translate(x, y);
  ctx.rotate(offscreen ? clamp(rel, -80, 80) * DEG : Math.PI);
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(10, 8); ctx.lineTo(0, 3); ctx.lineTo(-10, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  
}

// --- Screens ---------------------------------------------------------------
export function drawTitle(ctx, s) {
  const { w, h } = VIEW;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(10,13,36,.30)'); grad.addColorStop(0.62, 'rgba(10,13,36,.08)');
  grad.addColorStop(1, 'rgba(10,13,36,.66)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  text(ctx, '✉  A U R O R A   P O S T A L  ✉', w / 2, 108, 54, '#fff6e0');
  text(ctx, 'Sky Courier of the Lantern Isles', w / 2, 148, 25, '#ffd98a', 'center', false);
  text(ctx, 'Thread the festival rings, drop the island mail, and bring her home through the storm.', w / 2, 182, 17, '#e8ecff', 'center', false);

  MISSIONS.forEach((m, i) => {
    const x = w / 2 - 470 + i * 322, y = h - 238;
    const selected = s.missionIndex === i;
    ctx.beginPath(); ctx.roundRect(x, y, 296, 132, 14);
    ctx.fillStyle = selected ? 'rgba(90,48,28,.88)' : 'rgba(13,17,40,.78)'; ctx.fill();
    ctx.strokeStyle = selected ? '#ffb84d' : 'rgba(255,214,150,.4)';
    ctx.lineWidth = selected ? 3 : 1.5; ctx.stroke();
    text(ctx, m.num, x + 20, y + 34, 14, '#ffb84d', 'left');
    text(ctx, m.title, x + 20, y + 64, 22, '#fff6e0', 'left');
    text(ctx, `${m.objectives.length} objectives · fuel ${m.fuel}%`, x + 20, y + 92, 15, '#9fe8de', 'left', false);
    text(ctx, `Press ${i + 1}`, x + 20, y + 116, 14, '#ffd98a', 'left', false);
  });
  panel(ctx, w / 2 - 330, h - 88, 660, 56);
  text(ctx, 'ENTER — take off      H — how to fly      C — cockpit / chase', w / 2, h - 52, 19, '#fff6e0');
}

export function drawBriefing(ctx, s) {
  const { w, h } = VIEW, m = s.mission;
  ctx.fillStyle = 'rgba(8,10,30,.55)'; ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 400, 150, 800, 430);
  text(ctx, m.num, w / 2, 212, 17, '#ffb84d');
  text(ctx, m.title, w / 2, 258, 40, '#fff6e0');
  wrapText(ctx, m.brief, w / 2, 308, 680, 21, '#e8ecff');
  m.objectives.forEach((obj, i) => {
    text(ctx, `${i + 1}.  ${obj.label}`, w / 2 - 300, 392 + i * 30, 18, i === 0 ? '#ffd98a' : '#c9d2f2', 'left', false);
  });
  text(ctx, 'ENTER — roll for takeoff', w / 2, 548, 21, '#7be495');
}

export function drawHelp(ctx, s) {
  const { w, h } = VIEW;
  ctx.fillStyle = 'rgba(8,10,30,.68)'; ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 430, 96, 860, 600);
  text(ctx, 'HOW TO FLY', w / 2, 152, 34, '#fff6e0');
  const rows = [
    ['← →  or  A / D', 'Bank left / right — banking is how she turns'],
    ['↓ / ↑  (pull / push)', 'Climb / descend, like a real stick'],
    ['W / S  or  Shift / Ctrl', 'Throttle up / down — watch fuel and speed'],
    ['Q / E', 'Rudder — fine heading trim, crosswind landings'],
    ['F', 'Flaps — slower stall, more drag, for landing'],
    ['G', 'Landing gear — down before touchdown!'],
    ['SPACE', 'Air brake / wheel brake'],
    ['C', 'Chase ↔ cockpit camera'],
    ['Mouse hold + move', 'Steer with the mouse'],
    ['P / M / R', 'Pause · mute · restart sortie'],
  ];
  rows.forEach(([key, what], i) => {
    text(ctx, key, w / 2 - 390, 208 + i * 38, 18, '#ffb84d', 'left');
    text(ctx, what, w / 2 - 60, 208 + i * 38, 18, '#e8ecff', 'left', false);
  });
  text(ctx, 'Fly slower than 52 kt and the wing stalls: nose down, power up. Land on RWY 01, gear down, gentle sink.', w / 2, 616, 17, '#9fe8de', 'center', false);
  text(ctx, 'H or ENTER — back', w / 2, 656, 18, '#7be495');
}

export function drawDebrief(ctx, s, won) {
  const { w, h } = VIEW;
  ctx.fillStyle = won ? 'rgba(10,26,20,.45)' : 'rgba(30,10,14,.55)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 360, 150, 720, 440);
  text(ctx, won ? '✉  MAIL DELIVERED  ✉' : 'THE POST IS LATE…', w / 2, 224, 38, won ? '#7be495' : '#ff9e7a');
  text(ctx, won ? `${s.mission.title} — complete` : s.failReason || 'The sortie ended early.', w / 2, 264, 20, '#e8ecff', 'center', false);
  if (won) {
    const stars = s.stars || 1;
    text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), w / 2, 332, 52, '#ffb84d');
  }
  const lines = [
    ['Objectives', `${Math.min(s.objIndex, s.mission.objectives.length)} / ${s.mission.objectives.length}`],
    ['Score', String(s.score)],
    ['Fuel remaining', `${Math.round(s.plane.fuel)}%`],
    ['Hull', `${Math.round(s.plane.hull)}%`],
    ['Time', `${Math.floor(s.elapsed / 60)}:${String(Math.floor(s.elapsed % 60)).padStart(2, '0')}`],
  ];
  lines.forEach(([k, v], i) => {
    text(ctx, k, w / 2 - 240, 392 + i * 34, 19, '#ffd98a', 'left', false);
    text(ctx, v, w / 2 + 240, 392 + i * 34, 19, '#fff6e0', 'right');
  });
  text(ctx, won && s.missionIndex < 2 ? 'ENTER — next sortie      R — fly it again' : 'ENTER — back to the roster      R — fly it again',
    w / 2, 566, 19, '#7be495');
}

export function drawPaused(ctx) {
  const { w, h } = VIEW;
  ctx.fillStyle = 'rgba(8,10,30,.5)'; ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 220, h / 2 - 90, 440, 180);
  text(ctx, 'PAUSED', w / 2, h / 2 - 24, 38, '#fff6e0');
  text(ctx, 'P — resume      R — restart      H — help', w / 2, h / 2 + 28, 18, '#ffd98a', 'center', false);
}

function wrapText(ctx, str, cx, y, maxW, size, colour) {
  ctx.font = `${size}px ${FONT}`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      text(ctx, line, cx, yy, size, colour, 'center', false);
      line = word; yy += size + 8;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) text(ctx, line, cx, yy, size, colour, 'center', false);
}
