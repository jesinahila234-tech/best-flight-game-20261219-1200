// Aurora Postal — game state machine and main loop.
// Title → briefing → flying → debrief, with pause/help overlays and
// deterministic ?shot= staging for screenshots.

import { VIEW, clamp } from './config.js';
import { MISSIONS } from './missions.js';
import { freshPlane, stepFlight } from './physics.js';
import { renderScene } from './render.js';
import { drawHud, drawTitle, drawBriefing, drawHelp, drawDebrief, drawPaused } from './hud.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { SHOTS } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.classList.add('ready');
const input = new Input(canvas);
const sound = new Sound();

const s = {
  mode: 'title', // title | briefing | flying | paused | help | debrief
  returnMode: 'title',
  missionIndex: 0, mission: MISSIONS[0],
  plane: freshPlane(MISSIONS[0].start, MISSIONS[0].fuel),
  objIndex: 0, score: 0, elapsed: 0, time: 0,
  camera: 'chase', particles: [], events: [],
  message: '', messageUntil: 0, landed: false,
  failReason: '', stars: 0, warnTimer: 0, lastHint: 0,
};

function startMission(index, mode = 'flying') {
  s.missionIndex = index;
  s.mission = MISSIONS[index];
  s.plane = freshPlane(s.mission.start, s.mission.fuel);
  s.objIndex = 0; s.score = 0; s.elapsed = 0;
  s.particles = []; s.events = []; s.landed = false;
  s.message = ''; s.failReason = ''; s.stars = 0;
  s.mode = mode;
}

function burst(x, y, z, colour, n = 26, speed = 26) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, b = (Math.random() - 0.5) * Math.PI;
    s.particles.push({
      x, y, z, colour, life: 1, size: 5 + Math.random() * 6,
      vx: Math.cos(a) * Math.cos(b) * speed, vy: Math.sin(b) * speed + 8, vz: Math.sin(a) * Math.cos(b) * speed,
    });
  }
}

function say(msg, seconds = 3.2) { s.message = msg; s.messageUntil = s.time + seconds; }

function finish(won, reason = '') {
  s.mode = 'debrief';
  s.failReason = reason;
  if (won) {
    s.score += Math.round(s.plane.fuel * 8 + s.plane.hull * 6
      + Math.max(0, s.mission.timeLimit - s.elapsed) * 4);
    s.stars = s.score > 5200 ? 3 : s.score > 3400 ? 2 : 1;
    sound.fanfare();
  } else sound.thud();
}

function handleEvents() {
  for (const ev of s.events) {
    const p = s.plane;
    if (ev.type === 'ring') {
      burst(p.x, p.alt, p.z, ev.centred > 0.6 ? '#ffd98a' : '#ffb84d');
      say(ev.centred > 0.6 ? '✦ PERFECT THREADING ✦' : 'Ring threaded!');
      sound.ring();
    } else if (ev.type === 'drop') {
      burst(p.x, p.alt - 14, p.z, '#7be495');
      say('✉ Post away — sack on the beacon!');
      sound.drop();
    } else if (ev.type === 'hint' || ev.type === 'belly' || ev.type === 'bounce') {
      say(ev.msg); sound.thud();
      if (ev.type !== 'hint') burst(p.x, p.alt, p.z, '#ff9e7a', 16, 18);
    } else if (ev.type === 'landed') {
      say(ev.soft ? 'Butter-smooth touchdown. Brake to a stop.' : 'Down safely. Brake to a stop.', 4.5);
      sound.thud();
      if (s.objIndex >= s.mission.objectives.length - 1) s.objIndex = s.mission.objectives.length;
    } else if (ev.type === 'stopped') {
      if (s.objIndex >= s.mission.objectives.length) finish(true);
      else say('Stopped — throttle up and pull to take off again.', 4);
    } else if (ev.type === 'takeoff') {
      say('Airborne again.');
      s.landed = false;
    } else if (ev.type === 'crash') {
      burst(p.x, p.alt, p.z, '#ff7a59', 60, 40);
      finish(false, ev.water ? 'Ditched in the Lantern Sea. The mail is soggy.' : 'She came down hard among the isles.');
    }
  }
  s.events = [];
}

function handleActions() {
  for (const code of input.takeActions()) {
    sound.start();
    if (code === 'KeyM') { sound.muted = !sound.muted; say(sound.muted ? 'Sound off' : 'Sound on', 1.6); continue; }
    if (code === 'KeyC' && s.mode !== 'title') {
      s.camera = s.camera === 'chase' ? 'cockpit' : 'chase';
      continue;
    }
    if (s.mode === 'title') {
      if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
        s.missionIndex = Number(code.slice(-1)) - 1;
        s.mission = MISSIONS[s.missionIndex];
        s.plane = freshPlane(s.mission.start, s.mission.fuel);
      } else if (code === 'Enter') startMission(s.missionIndex, 'briefing');
      else if (code === 'KeyH') { s.returnMode = 'title'; s.mode = 'help'; }
    } else if (s.mode === 'briefing') {
      if (code === 'Enter') { s.mode = 'flying'; say(s.mission.objectives[0].label, 4); }
      else if (code === 'Escape') s.mode = 'title';
    } else if (s.mode === 'flying') {
      if (code === 'KeyP' || code === 'Escape') s.mode = 'paused';
      else if (code === 'KeyH') { s.returnMode = 'flying'; s.mode = 'help'; }
      else if (code === 'KeyR') startMission(s.missionIndex);
      else if (code === 'KeyG') { s.plane.gear = !s.plane.gear; say(s.plane.gear ? 'Gear down ▼' : 'Gear up ▲', 1.8); }
      else if (code === 'KeyF') { s.plane.flaps = !s.plane.flaps; say(s.plane.flaps ? 'Flaps down' : 'Flaps up', 1.8); }
    } else if (s.mode === 'paused') {
      if (code === 'KeyP' || code === 'Escape' || code === 'Enter') s.mode = 'flying';
      else if (code === 'KeyR') startMission(s.missionIndex);
      else if (code === 'KeyH') { s.returnMode = 'paused'; s.mode = 'help'; }
    } else if (s.mode === 'help') {
      if (code === 'KeyH' || code === 'Enter' || code === 'Escape') s.mode = s.returnMode;
    } else if (s.mode === 'debrief') {
      if (code === 'KeyR') startMission(s.missionIndex);
      else if (code === 'Enter') {
        if (s.stars > 0 && s.missionIndex < MISSIONS.length - 1) startMission(s.missionIndex + 1, 'briefing');
        else { s.mode = 'title'; startMission(s.missionIndex, 'title'); }
      }
    }
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  if (shotName) { // frozen staged state for screenshots
    const proj = renderScene(ctx, s);
    drawHud(ctx, s, proj);
    window.__shotReady = true;
    return;
  }
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  handleActions();

  if (s.mode === 'flying') {
    s.time += dt; s.elapsed += dt;
    stepFlight(s, input.flight(), dt, { wind: s.mission.wind });
    handleEvents();
    if (s.elapsed > s.mission.timeLimit && s.mode === 'flying') {
      finish(false, 'Dusk fell before the last delivery.');
    }
    if (s.plane.stalled) {
      s.warnTimer -= dt;
      if (s.warnTimer <= 0) { sound.warn(); s.warnTimer = 0.55; }
    }
  } else if (s.mode === 'title' || s.mode === 'debrief') {
    s.time += dt;
    // Gentle attract flight behind the title: the real plane, real world.
    const p = s.plane;
    p.heading = (p.heading + dt * 2.2) % 360;
    p.roll = Math.sin(s.time * 0.35) * 13;
    p.pitch = Math.sin(s.time * 0.5) * 3;
    const sp = p.speedKt * 0.514;
    p.x += Math.sin(p.heading * Math.PI / 180) * sp * dt * 0.35;
    p.z += Math.cos(p.heading * Math.PI / 180) * sp * dt * 0.35;
    if (Math.hypot(p.x, p.z - 1400) > 2600) { p.x *= 0.4; p.z = 1400 + (p.z - 1400) * 0.4; }
  }
  for (const pt of s.particles) {
    pt.life -= dt * 0.8;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
    pt.vy -= 22 * dt;
  }
  s.particles = s.particles.filter((pt) => pt.life > 0);
  sound.update(s.plane, s.mode === 'flying');

  const proj = renderScene(ctx, s);
  if (s.mode === 'title') drawTitle(ctx, s);
  else {
    drawHud(ctx, s, proj);
    if (s.mode === 'briefing') drawBriefing(ctx, s);
    else if (s.mode === 'paused') drawPaused(ctx);
    else if (s.mode === 'help') drawHelp(ctx, s);
    else if (s.mode === 'debrief') drawDebrief(ctx, s, s.stars > 0);
  }
  if (shotName) window.__shotReady = true;
}

// Screenshot staging: ?shot=cover|harbour|storm|landing
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName && SHOTS[shotName]) {
  SHOTS[shotName](s, (i) => startMission(i, 'flying'));
  sound.muted = true;
  // Render twice so gradients/lights settle exactly as staged.
  const proj = renderScene(ctx, s);
  drawHud(ctx, s, proj);
  window.__shotReady = true;
}
requestAnimationFrame(frame);
