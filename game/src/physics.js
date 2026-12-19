// Flight model: banked turns, throttle discipline, stall, fuel and damage.
// Deliberately forgiving arcade physics with honest consequences.

import { PLANE, DEG, clamp, wrapDeg, angDiff, dist2d } from './config.js';
import { terrainHeight, RUNWAY } from './world.js';
import { objectivePoint } from './missions.js';

export function freshPlane(start, fuel) {
  return {
    x: start.x, z: start.z, alt: start.alt, heading: start.heading,
    pitch: 0, roll: 0, speedKt: start.speedKt, throttle: start.throttle,
    fuel, hull: 100, gear: false, flaps: false, vsFpm: 0, g: 1,
    stalled: false, onGround: false, shake: 0,
  };
}

// input: {pitch -1..1 (pull +), roll -1..1, rudder, throttleDelta, brake}
export function stepFlight(s, input, dt, env) {
  const p = s.plane;
  if (p.onGround) return stepGround(s, input, dt);

  p.throttle = clamp(p.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (p.fuel <= 0) p.throttle = 0;
  p.fuel = Math.max(0, p.fuel - PLANE.fuelBurn * (0.25 + p.throttle) * dt);

  // Attitude: controls move pitch/roll, stability eases them back.
  const authority = clamp(p.speedKt / 95, 0.35, 1.25);
  p.roll += (input.roll * PLANE.maxBank - p.roll) * Math.min(1, dt * 3.2);
  p.pitch += (input.pitch * PLANE.maxPitch * authority - p.pitch) * Math.min(1, dt * 2.4);
  if (p.stalled) p.pitch += (-16 - p.pitch) * Math.min(1, dt * 1.8); // nose drops

  // Banked turn + rudder; gusts push the nose around in a storm.
  const gust = env.wind ? Math.sin(s.time * 1.7) * env.wind * 0.35 + Math.sin(s.time * 4.3) * env.wind * 0.18 : 0;
  p.heading = wrapDeg(p.heading + (Math.sin(p.roll * DEG) * PLANE.turnRate * clamp(110 / Math.max(p.speedKt, 60), 0.6, 1.5)
    + input.rudder * 7 + gust * 0.12) * dt);

  // Energy: thrust, drag (worse banked / flaps / gear / brake), gravity trade.
  const drag = 0.16 + Math.abs(Math.sin(p.roll * DEG)) * 0.22 + (p.flaps ? 0.16 : 0) + (p.gear ? 0.07 : 0) + (input.brake ? 0.5 : 0);
  const accel = p.throttle * 26 - drag * p.speedKt * 0.16 - Math.sin(p.pitch * DEG) * 34;
  p.speedKt = clamp(p.speedKt + accel * dt, 28, PLANE.maxKt + 30);
  p.stalled = p.speedKt < PLANE.stallKt - (p.flaps ? 8 : 0);
  p.shake = p.stalled ? 1 : Math.max(0, p.shake - dt * 2);

  const speedMs = p.speedKt * 0.514;
  const climbMs = Math.sin(p.pitch * DEG) * speedMs - (p.stalled ? 9 : 0) - (p.speedKt < 70 ? (70 - p.speedKt) * 0.06 : 0);
  p.vsFpm = climbMs * 196.85;
  p.g = 1 / Math.max(0.45, Math.cos(p.roll * DEG)) + Math.max(0, input.pitch) * 0.4;

  const drift = env.wind ? env.wind * 0.514 : 0; // wind from the west
  p.x += (Math.sin(p.heading * DEG) * speedMs + drift) * dt;
  p.z += Math.cos(p.heading * DEG) * speedMs * dt;
  p.alt += climbMs * dt;
  p.alt = Math.min(p.alt, 2400);

  checkGround(s, climbMs);
  checkObjective(s);
}

function stepGround(s, input, dt) {
  const p = s.plane;
  p.throttle = clamp(p.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  p.speedKt = Math.max(0, p.speedKt + (p.throttle * 22 - p.speedKt * 0.14 - (input.brake ? 26 : 0)) * dt);
  p.heading = wrapDeg(p.heading + input.rudder * 14 * dt * clamp(p.speedKt / 40, 0, 1));
  p.roll *= 0.9; p.pitch *= 0.9; p.vsFpm = 0;
  const speedMs = p.speedKt * 0.514;
  p.x += Math.sin(p.heading * DEG) * speedMs * dt;
  p.z += Math.cos(p.heading * DEG) * speedMs * dt;
  p.alt = terrainHeight(p.x, p.z) + 3;
  if (p.speedKt > 68 && input.pitch > 0.4) { p.onGround = false; p.pitch = 9; s.events.push({ type: 'takeoff' }); }
  if (p.speedKt < 6 && s.landed) s.events.push({ type: 'stopped' });
}

function checkGround(s, climbMs) {
  const p = s.plane;
  const ground = terrainHeight(p.x, p.z);
  if (p.alt > ground + 3) return;
  const onRunway = runwayLocal(p.x, p.z);
  const aligned = Math.abs(angDiff(p.heading, RUNWAY.heading)) < 22 || Math.abs(angDiff(p.heading, RUNWAY.heading + 180)) < 22;
  const gentle = climbMs > -5.2 && p.speedKt < 108 && Math.abs(p.roll) < 18;
  if (onRunway && p.gear && aligned && gentle) {
    p.alt = ground + 3; p.onGround = true; p.pitch = 0; p.roll = 0;
    s.landed = true;
    s.score += Math.round(600 + Math.max(0, 300 - Math.abs(climbMs) * 70) + p.hull * 2);
    s.events.push({ type: 'landed', soft: climbMs > -2 });
  } else if (onRunway && !p.gear && gentle) {
    p.hull -= 34; p.alt = ground + 26; p.pitch = 8; p.speedKt *= 0.82;
    s.events.push({ type: 'belly', msg: 'BELLY SCRAPE — gear up! Press G' });
  } else {
    const hard = climbMs < -7 || p.speedKt > 130 || ground < 3;
    p.hull -= hard ? 100 : 40;
    if (p.hull <= 0) { s.events.push({ type: 'crash', water: ground < 3 }); }
    else { p.alt = ground + 60; p.pitch = 10; p.speedKt = Math.max(p.speedKt * 0.7, 78); s.events.push({ type: 'bounce', msg: 'HARD IMPACT — hull damaged' }); }
  }
}

// Position in runway frame, or null when off the strip.
export function runwayLocal(x, z) {
  const dx = x - RUNWAY.x, dz = z - RUNWAY.z;
  const along = dx * Math.sin(RUNWAY.heading * DEG) + dz * Math.cos(RUNWAY.heading * DEG);
  const across = dx * Math.cos(RUNWAY.heading * DEG) - dz * Math.sin(RUNWAY.heading * DEG);
  if (along < -40 || along > RUNWAY.length + 40 || Math.abs(across) > RUNWAY.width / 2 + 14) return null;
  return { along, across };
}

function checkObjective(s) {
  const obj = s.mission.objectives[s.objIndex];
  if (!obj || obj.kind === 'land') return;
  const p = s.plane;
  const d3 = Math.hypot(p.x - obj.x, p.z - obj.z, (p.alt - obj.alt) * 1.15);
  if (obj.kind === 'ring' && d3 < obj.r) {
    const centred = 1 - d3 / obj.r;
    s.score += Math.round(400 + centred * 400);
    s.events.push({ type: 'ring', centred });
    s.objIndex++;
  } else if (obj.kind === 'beacon') {
    const dh = dist2d(p.x, p.z, obj.x, obj.z);
    const agl = p.alt - terrainHeight(obj.x, obj.z);
    if (dh < 200 && Math.abs(agl - obj.window) < 55) {
      s.score += 650;
      s.events.push({ type: 'drop' });
      s.objIndex++;
    } else if (dh < 200 && s.time - (s.lastHint || 0) > 4) {
      s.lastHint = s.time;
      s.events.push({ type: 'hint', msg: agl > obj.window ? 'TOO HIGH FOR THE DROP — descend' : 'TOO LOW — climb for the drop' });
    }
  }
}

export function nextObjectiveInfo(s) {
  const obj = s.mission.objectives[s.objIndex];
  if (!obj) return null;
  const pt = objectivePoint(obj);
  const p = s.plane;
  return {
    obj, point: pt,
    dist: Math.hypot(p.x - pt.x, p.z - pt.z),
    bearing: wrapDeg(Math.atan2(pt.x - p.x, pt.z - p.z) / DEG),
  };
}
