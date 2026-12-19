// Pseudo-3D canvas renderer: a real projected world (islands, town, runway,
// rings, clouds) drawn painter-style far-to-near, golden-hour graded.

import { VIEW, DEG, clamp, lerp, mulberry, wrapDeg } from './config.js';
import { ISLANDS, TREES, HOUSES, BOATS, CLOUDS, BIRDS, RUNWAY, LIGHTHOUSE, terrainHeight, isWater } from './world.js';
import { drawPlane, drawCockpit } from './aircraft.js';

const SKIES = {
  golden: { top: '#2c3a7d', mid: '#7a5aa8', low: '#ff9e64', glow: '#ffd98a', seaTop: '#6a5f92', seaBot: '#14304e', haze: 'rgba(255,180,120,', sun: 298, sunEl: 9, dark: 0 },
  dusk:   { top: '#141c4a', mid: '#4a3a7d', low: '#e06a7a', glow: '#ffb0a0', seaTop: '#5e4a7d', seaBot: '#12294d', haze: 'rgba(220,140,160,', sun: 285, sunEl: 3, dark: 0.35 },
  storm:  { top: '#1a2238', mid: '#33415e', low: '#5e7186', glow: '#a8bdd0', seaTop: '#4a6274', seaBot: '#16283a', haze: 'rgba(150,170,190,', sun: 250, sunEl: 14, dark: 0.55 },
};

const rng = mulberry(777);
const GLITTER = Array.from({ length: 700 }, () => {
  const x = (rng() - 0.5) * 7600, z = rng() * 7200 - 1800;
  return { x, z, seed: rng() * 10, water: isWater(x, z) };
});
const STARS = Array.from({ length: 160 }, () => ({ a: rng() * 360, y: rng() * 0.55, s: rng() * 1.8 + 0.4, tw: rng() * 9 }));
const RIDGES = [0, 1, 2].map((layer) => {
  const r = mulberry(400 + layer * 37), pts = [];
  let v = 0.5;
  for (let i = 0; i < 180; i++) { v = clamp(v + (r() - 0.5) * 0.34, 0.08, 1); pts.push(v); }
  return pts;
});
const islandShape = ISLANDS.map((_, i) => {
  const r = mulberry(9000 + i * 131);
  return Array.from({ length: 28 }, () => 0.82 + r() * 0.34);
});

export function makeProjector(s) {
  const p = s.plane;
  const sinH = Math.sin(p.heading * DEG), cosH = Math.cos(p.heading * DEG);
  const camPitch = p.pitch * 0.42 * DEG;
  const sinP = Math.sin(camPitch), cosP = Math.cos(camPitch);
  const cx = VIEW.w / 2, cy = VIEW.h * 0.46, focal = 800;
  const rollVis = -p.roll * 0.42 * DEG;
  const cosR = Math.cos(rollVis), sinR = Math.sin(rollVis);
  const camY = p.alt + 14;
  function cam(x, y, z) {
    const dx = x - p.x, dz = z - p.z, up = y - camY;
    const fwd = dx * sinH + dz * cosH;
    const right = dx * cosH - dz * sinH;
    return { right, f: fwd * cosP + up * sinP, u: -fwd * sinP + up * cosP, dist: Math.hypot(dx, dz, up) };
  }
  function screen(c) {
    const ox = (c.right / c.f) * focal, oy = -(c.u / c.f) * focal;
    return { x: cx + ox * cosR - oy * sinR, y: cy + ox * sinR + oy * cosR, dist: c.dist, scale: focal / c.f };
  }
  return {
    cx, cy, focal, horizonY: cy + focal * Math.tan(camPitch), rollVis,
    point(x, y, z) { const c = cam(x, y, z); return c.f < 6 ? null : screen(c); },
    // Project a 3D polygon, clipping against the near plane in camera space.
    poly(pts) {
      let poly = pts.map(([x, y, z]) => cam(x, y, z));
      const clipped = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        if (a.f >= 10) clipped.push(a);
        if ((a.f >= 10) !== (b.f >= 10)) {
          const t = (10 - a.f) / (b.f - a.f);
          clipped.push({ right: lerp(a.right, b.right, t), u: lerp(a.u, b.u, t), f: 10, dist: a.dist });
        }
      }
      poly = clipped;
      return poly.length < 3 ? null : poly.map(screen);
    },
  };
}

function fillPoly(ctx, pts, fill, stroke) {
  if (!pts) return;
  ctx.beginPath();
  pts.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.2; ctx.stroke(); }
}

const rgbOf = (c) => c.startsWith('#')
  ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
  : c.match(/\d+/g).map(Number);
const mix = (a, b, t) => {
  const pa = rgbOf(a), pb = rgbOf(b);
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(',')})`;
};

export function renderScene(ctx, s) {
  const { w, h } = VIEW;
  const sky = SKIES[s.mission.sky] || SKIES.golden;
  const proj = makeProjector(s);
  const p = s.plane;

  // --- Sky, sun, stars -----------------------------------------------------
  const skyGrad = ctx.createLinearGradient(0, 0, 0, Math.max(240, proj.horizonY + 30));
  skyGrad.addColorStop(0, sky.top); skyGrad.addColorStop(0.52, sky.mid);
  skyGrad.addColorStop(0.8, sky.low); skyGrad.addColorStop(1, sky.glow);
  ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, w, h);
  if (sky.dark > 0.1) {
    for (const st of STARS) {
      const rel = ((st.a - p.heading + 540) % 360) - 180;
      if (Math.abs(rel) > 75) continue;
      const x = w / 2 + rel * 11, y = st.y * h * 0.62;
      ctx.globalAlpha = sky.dark * (0.5 + 0.5 * Math.sin(s.time * 2 + st.tw));
      ctx.fillStyle = '#fff6e0'; ctx.fillRect(x, y, st.s, st.s);
    }
    ctx.globalAlpha = 1;
  }
  { // Sun disc + glow, projected from its bearing.
    const rel = ((sky.sun - p.heading + 540) % 360) - 180;
    const sx = w / 2 + Math.tan(rel * DEG) * proj.focal;
    const sy = proj.horizonY - Math.tan((sky.sunEl + p.pitch * 0.42) * DEG) * proj.focal;
    if (Math.abs(rel) < 80) {
      const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 340);
      glow.addColorStop(0, sky.glow + 'ee'); glow.addColorStop(0.18, sky.low + '88'); glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow; ctx.fillRect(sx - 340, sy - 340, 680, 680);
      ctx.beginPath(); ctx.arc(sx, sy, sky.dark > 0.4 ? 30 : 42, 0, Math.PI * 2);
      ctx.fillStyle = sky.dark > 0.4 ? '#d8e2ec' : '#fff3c4'; ctx.fill();
    }
  }

  ctx.save();
  ctx.translate(proj.cx, proj.cy); ctx.rotate(proj.rollVis); ctx.translate(-proj.cx, -proj.cy);

  // --- Distant ridge silhouettes (parallax by heading) ---------------------
  const ridgeCols = [mix(sky.low, '#5a4a7d', 0.55), mix(sky.mid, '#3a4470', 0.45), mix(sky.top, '#232c52', 0.45)];
  RIDGES.forEach((ridge, layer) => {
    const baseY = proj.horizonY + 6 - layer * 4;
    const amp = 104 - layer * 26;
    ctx.beginPath(); ctx.moveTo(-500, baseY);
    for (let sx = -500; sx <= w + 500; sx += 26) {
      const bearing = wrapDeg(p.heading + (sx - w / 2) / 11);
      const idx = Math.floor(bearing / 2) % 180;
      const v = ridge[idx] * 0.6 + ridge[(idx + 1) % 180] * 0.4;
      ctx.lineTo(sx, baseY - 14 - v * amp - layer * 26);
    }
    ctx.lineTo(w + 500, baseY); ctx.closePath();
    ctx.fillStyle = ridgeCols[layer]; ctx.globalAlpha = 0.34 + layer * 0.17; ctx.fill(); ctx.globalAlpha = 1;
  });

  // --- Sea ------------------------------------------------------------------
  const seaGrad = ctx.createLinearGradient(0, proj.horizonY, 0, h + 300);
  seaGrad.addColorStop(0, sky.seaTop); seaGrad.addColorStop(0.25, mix(sky.seaTop, sky.seaBot, 0.55));
  seaGrad.addColorStop(1, sky.seaBot);
  ctx.fillStyle = seaGrad;
  ctx.fillRect(-600, proj.horizonY, w + 1200, h + 700);
  ctx.restore();

  // Sun glitter on the water.
  for (const g of GLITTER) {
    if (!g.water) continue;
    const d = Math.hypot(g.x - p.x, g.z - p.z);
    if (d > 3400 || d < 60) continue;
    const pt = proj.point(g.x, 0, g.z);
    if (!pt || pt.x < -20 || pt.x > w + 20 || pt.y < 0 || pt.y > h) continue;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(s.time * 1.6 + g.seed * 7));
    ctx.globalAlpha = tw * clamp(1 - d / 3400, 0, 1) * (sky.dark > 0.4 ? 0.4 : 0.95);
    ctx.fillStyle = sky.glow;
    const len = clamp(1500 / d, 2.5, 22);
    ctx.fillRect(pt.x - len / 2, pt.y, len, 1.8);
  }
  ctx.globalAlpha = 1;

  // --- Islands, far to near --------------------------------------------------
  const islands = ISLANDS.map((isl, i) => ({ isl, i, d: Math.hypot(isl.x - p.x, isl.z - p.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { isl, i, d } of islands) {
    if (d > 6500) continue;
    const shape = islandShape[i];
    const ring = (rf, y) => Array.from({ length: 28 }, (_, k) => {
      const a = (k / 28) * Math.PI * 2, r = isl.r * rf * shape[k];
      return [isl.x + Math.sin(a) * r, y, isl.z + Math.cos(a) * r];
    });
    const hazeT = clamp(d / 5200, 0, 0.75);
    const beach = mix('#e8c88f', sky.low, hazeT * 0.7);
    const low = mix('#4d7a52', sky.mid, hazeT * 0.75);
    const high = mix('#6d8a5a', sky.mid, hazeT * 0.75);
    const rock = mix('#7d7468', sky.mid, hazeT * 0.7);
    // Each contour ring gets a sunlit-top to shaded-base gradient so the
    // island reads as a dome, not a flat sticker.
    const dome = (rf, y, top, bottom) => {
      const pts = proj.poly(ring(rf, y));
      if (!pts) return;
      const ys = pts.map((pt) => pt.y);
      const grad = ctx.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
      grad.addColorStop(0, top); grad.addColorStop(1, bottom);
      fillPoly(ctx, pts, grad, 'rgba(30,40,40,.14)');
    };
    dome(1.04, 1.5, beach, mix('#c9a06a', sky.low, hazeT * 0.6));
    dome(0.94, isl.h * 0.10, mix(low, '#7fae6d', 0.45), low);
    dome(0.72, isl.h * 0.42, mix(low, high, 0.85), mix(low, '#33513c', 0.4));
    dome(0.48, isl.h * 0.74, mix(high, '#a8c47e', 0.5), high);
    if (isl.peak) {
      dome(0.30, isl.h * 0.94, mix(rock, '#b8a894', 0.5), rock);
      dome(0.17, isl.h * 1.02, '#ffffff', mix('#fdf6ec', sky.low, hazeT * 0.5));
    } else {
      dome(0.30, isl.h * 0.97, mix(high, '#b5d18a', 0.6), mix(high, '#8fae6d', 0.5));
    }
  }

  drawRunway(ctx, s, proj);
  drawObjects(ctx, s, proj, sky);
  drawObjectives(ctx, s, proj);

  // Plane shadow on ground/sea.
  {
    const gy = Math.max(0, terrainHeight(p.x, p.z));
    const pt = proj.point(p.x, gy + 1, p.z);
    const agl = p.alt - gy;
    if (pt && agl < 700) {
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, clamp(2600 / (agl + 60), 8, 46), clamp(900 / (agl + 60), 3, 15), 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(10,16,40,${clamp(0.4 - agl / 1600, 0.05, 0.4)})`; ctx.fill();
    }
  }

  // Particles (ring bursts, drops, crash debris).
  for (const pt of s.particles) {
    const sp = proj.point(pt.x, pt.y, pt.z);
    if (!sp) continue;
    ctx.globalAlpha = clamp(pt.life, 0, 1);
    ctx.fillStyle = pt.colour;
    ctx.beginPath(); ctx.arc(sp.x, sp.y, Math.max(1.5, pt.size * sp.scale * 0.4), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // --- The aircraft ----------------------------------------------------------
  const shakeX = p.shake ? (Math.random() - 0.5) * 7 * p.shake : 0;
  const shakeY = p.shake ? (Math.random() - 0.5) * 7 * p.shake : 0;
  if (s.camera === 'cockpit') drawCockpit(ctx, s, w, h);
  else drawPlane(ctx, s, w / 2 + shakeX, h * 0.665 + shakeY - p.pitch * 1.1, 1.06);

  // Storm rain streaks + cloud whiteout + grade/vignette.
  if (s.mission.sky === 'storm' && s.mode !== 'title') {
    ctx.strokeStyle = 'rgba(200,220,240,.4)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = ((i * 173 + s.time * 900) % (w + 200)) - 100;
      const y = ((i * 291 + s.time * 1500) % (h + 100)) - 50;
      ctx.moveTo(x, y); ctx.lineTo(x - 14, y + 30);
    }
    ctx.stroke();
  }
  const inCloud = CLOUDS.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < c.s * 0.8 && Math.abs(c.y - p.alt) < 90);
  if (inCloud) { ctx.fillStyle = 'rgba(240,240,248,.55)'; ctx.fillRect(0, 0, w, h); }
  const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(8,8,28,.42)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, w, h);
  return proj;
}

function drawRunway(ctx, s, proj) {
  const p = s.plane;
  if (Math.hypot(RUNWAY.x - p.x, RUNWAY.z - p.z) > 5200) return;
  const sinH = Math.sin(RUNWAY.heading * DEG), cosH = Math.cos(RUNWAY.heading * DEG);
  const at = (along, across, y = RUNWAY.alt + 2) => [
    RUNWAY.x + sinH * along + cosH * across, y,
    RUNWAY.z + cosH * along - sinH * across,
  ];
  fillPoly(ctx, proj.poly([at(-30, -52), at(RUNWAY.length + 30, -52), at(RUNWAY.length + 30, 52), at(-30, 52)]), '#5d6b52'); // apron grass
  fillPoly(ctx, proj.poly([at(0, -RUNWAY.width / 2), at(RUNWAY.length, -RUNWAY.width / 2), at(RUNWAY.length, RUNWAY.width / 2), at(0, RUNWAY.width / 2)]), '#333a4d');
  // Threshold piano keys + centreline dashes + touchdown zone.
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    fillPoly(ctx, proj.poly([at(14, i * 8 - 2.4), at(64, i * 8 - 2.4), at(64, i * 8 + 2.4), at(14, i * 8 + 2.4)]), '#f4ecd8');
  }
  for (let a = 110; a < RUNWAY.length - 60; a += 90) {
    fillPoly(ctx, proj.poly([at(a, -2), at(a + 46, -2), at(a + 46, 2), at(a, 2)]), '#ffe9c4');
  }
  for (const side of [-1, 1]) {
    fillPoly(ctx, proj.poly([at(150, side * 14 - 3), at(230, side * 14 - 3), at(230, side * 14 + 3), at(150, side * 14 + 3)]), '#f4ecd8');
  }
  // Edge lights, approach lights, PAPI.
  const light = (along, across, colour, r = 3) => {
    const [x, y, z] = at(along, across, RUNWAY.alt + 5);
    const pt = proj.point(x, y, z);
    if (!pt) return;
    const rad = clamp(r * pt.scale * 0.8, 1.4, 7);
    const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, rad * 3);
    g.addColorStop(0, colour); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pt.x, pt.y, rad * 3, 0, Math.PI * 2); ctx.fill();
  };
  for (let a = 0; a <= RUNWAY.length; a += 76) { light(a, -RUNWAY.width / 2 - 4, '#ffd98a'); light(a, RUNWAY.width / 2 + 4, '#ffd98a'); }
  for (let a = -260; a < 0; a += 52) light(a, 0, '#bfe9ff', 3.6);
  light(0, -RUNWAY.width / 2, '#7be495', 4); light(0, RUNWAY.width / 2, '#7be495', 4);
  // PAPI: white/red by glidepath angle to the touchdown point.
  const [tx, , tz] = at(190, 0);
  const distT = Math.hypot(p.x - tx, p.z - tz);
  const glide = Math.atan2(Math.max(0, p.alt - RUNWAY.alt), Math.max(1, distT)) / DEG;
  for (let i = 0; i < 4; i++) light(190, -RUNWAY.width / 2 - 16 - i * 9, glide > 2.2 + i * 0.55 ? '#ffffff' : '#ff5252', 3.4);
  // Hangars + windsock beside the strip.
  for (const [along, across, col] of [[420, -155, '#8a5a6e'], [540, -165, '#5e7a8a'], [640, 150, '#7a6a4a']]) {
    const [x, , z] = at(along, across);
    drawHouse(ctx, proj, { x, z, y: terrainHeight(x, z), w: 42, h: 20, rot: RUNWAY.heading * DEG, lit: 0.7 }, col, s.time);
  }
  const [wx, , wz] = at(120, 78);
  const wp = proj.point(wx, RUNWAY.alt + 26, wz), wb = proj.point(wx, RUNWAY.alt + 2, wz);
  if (wp && wb) {
    ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(wb.x, wb.y); ctx.lineTo(wp.x, wp.y); ctx.stroke();
    const sock = 18 * clamp(wp.scale, 0.4, 2.2);
    ctx.fillStyle = '#ff7a59';
    ctx.beginPath(); ctx.moveTo(wp.x, wp.y - 4); ctx.lineTo(wp.x + sock, wp.y + 2 + Math.sin(s.time * 3) * 2); ctx.lineTo(wp.x, wp.y + 6); ctx.closePath(); ctx.fill();
  }
}

function drawHouse(ctx, proj, house, wallColour, time) {
  const base = proj.point(house.x, house.y, house.z);
  if (!base || base.dist > 4200) return;
  const u = clamp(base.scale * 0.9, 0.12, 2.4); // px per metre
  const wpx = house.w * u, hpx = house.h * u;
  if (wpx < 2) return;
  const wall = wallColour || ['#e8d9b8', '#d9a08a', '#a8bfd0', '#e5c4c4', '#c9d6a8'][Math.floor(house.rot * 10) % 5];
  ctx.fillStyle = wall;
  ctx.fillRect(base.x - wpx / 2, base.y - hpx, wpx, hpx);
  ctx.fillStyle = 'rgba(90,50,60,.92)';
  ctx.beginPath();
  ctx.moveTo(base.x - wpx * 0.62, base.y - hpx);
  ctx.lineTo(base.x, base.y - hpx * 1.55);
  ctx.lineTo(base.x + wpx * 0.62, base.y - hpx);
  ctx.closePath(); ctx.fill();
  if (wpx > 9) { // lit windows
    ctx.fillStyle = `rgba(255,205,110,${0.55 + house.lit * 0.45})`;
    const cols = Math.max(1, Math.floor(wpx / 11)), rows = Math.max(1, Math.floor(hpx / 13));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      if ((i * 7 + j * 13 + Math.floor(house.x)) % 3 === 0) continue;
      ctx.fillRect(base.x - wpx / 2 + 4 + i * 11, base.y - hpx + 5 + j * 13, 5, 7);
    }
  }
}

function drawObjects(ctx, s, proj, sky) {
  const p = s.plane;
  const items = [];
  const add = (x, z, draw) => {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < 4600) items.push({ d, draw });
  };
  for (const t of TREES) add(t.x, t.z, () => {
    const pt = proj.point(t.x, t.y, t.z);
    if (!pt) return;
    const hpx = clamp(23 * t.s * pt.scale, 2, 82);
    if (hpx < 3) return;
    ctx.fillStyle = t.hue > 0.8 ? '#8a6a3a' : mix('#2e5d3e', '#4d7a52', t.hue);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y - hpx);
    ctx.lineTo(pt.x - hpx * 0.34, pt.y);
    ctx.lineTo(pt.x + hpx * 0.34, pt.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,200,130,.35)';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y - hpx);
    ctx.lineTo(pt.x + hpx * 0.34, pt.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.closePath(); ctx.fill();
  });
  for (const house of HOUSES) add(house.x, house.z, () => drawHouse(ctx, proj, house, null, s.time));
  for (const b of BOATS) add(b.x, b.z, () => {
    const pt = proj.point(b.x, 0, b.z);
    if (!pt) return;
    const u = clamp(pt.scale * 0.9, 0.15, 2.4), wpx = 30 * u;
    if (wpx < 3) return;
    ctx.fillStyle = '#5e4632';
    ctx.beginPath();
    ctx.moveTo(pt.x - wpx / 2, pt.y); ctx.lineTo(pt.x + wpx / 2, pt.y);
    ctx.lineTo(pt.x + wpx * 0.32, pt.y + 6 * u); ctx.lineTo(pt.x - wpx * 0.32, pt.y + 6 * u);
    ctx.closePath(); ctx.fill();
    if (b.sail) {
      ctx.fillStyle = '#fff6e0';
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y - 34 * u); ctx.lineTo(pt.x, pt.y); ctx.lineTo(pt.x + 20 * u, pt.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff9e7a';
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y - 34 * u); ctx.lineTo(pt.x, pt.y); ctx.lineTo(pt.x - 15 * u, pt.y);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,240,210,.5)';
    ctx.fillRect(pt.x - wpx * 0.7, pt.y + 7 * u, wpx * 1.4, 1.6);
  });
  // Lighthouse with rotating beam.
  add(LIGHTHOUSE.x, LIGHTHOUSE.z, () => {
    const base = proj.point(LIGHTHOUSE.x, LIGHTHOUSE.baseAlt, LIGHTHOUSE.z);
    const top = proj.point(LIGHTHOUSE.x, LIGHTHOUSE.baseAlt + LIGHTHOUSE.height, LIGHTHOUSE.z);
    if (!base || !top) return;
    const u = clamp(base.scale * 0.9, 0.2, 2.6), wpx = 42 * u;
    const beamA = s.time * 0.55;
    const beamDir = Math.sin(beamA) > 0 ? 1 : -1;
    const beamLen = 420 * u;
    const grad = ctx.createLinearGradient(top.x, top.y, top.x + beamDir * beamLen, top.y + 40 * u);
    grad.addColorStop(0, 'rgba(255,240,190,.55)'); grad.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(top.x + beamDir * beamLen, top.y - 26 * u);
    ctx.lineTo(top.x + beamDir * beamLen, top.y + 78 * u);
    ctx.closePath(); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const y0 = lerp(base.y, top.y, i / 5), y1 = lerp(base.y, top.y, (i + 1) / 5);
      const ww = wpx * (1 - i * 0.09);
      ctx.fillStyle = i % 2 ? '#e85d3f' : '#fff6e0';
      ctx.fillRect(top.x - ww / 2, y1, ww, y0 - y1);
    }
    ctx.fillStyle = '#2a2f47';
    ctx.fillRect(top.x - wpx * 0.42, top.y - 16 * u, wpx * 0.84, 16 * u);
    const lampGlow = ctx.createRadialGradient(top.x, top.y - 8 * u, 0, top.x, top.y - 8 * u, 44 * u);
    lampGlow.addColorStop(0, 'rgba(255,246,200,.95)'); lampGlow.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = lampGlow;
    ctx.beginPath(); ctx.arc(top.x, top.y - 8 * u, 44 * u, 0, Math.PI * 2); ctx.fill();
  });
  for (const c of CLOUDS) add(c.x, c.z, () => {
    const pt = proj.point(c.x, c.y, c.z);
    if (!pt) return;
    const u = clamp(pt.scale, 0.1, 2), wpx = Math.min(c.s * u, 330);
    if (wpx < 14) return;
    const base = sky.dark > 0.4 ? '105,118,140' : sky.dark > 0.1 ? '232,190,200' : '255,232,214';
    for (let i = 0; i < c.puffs; i++) {
      const ox = Math.sin(c.seed + i * 2.4) * wpx * 0.42;
      const oy = Math.cos(c.seed * 2 + i * 1.7) * wpx * 0.10;
      const r = wpx * (0.30 - i * 0.028);
      const g = ctx.createRadialGradient(pt.x + ox, pt.y + oy - r * 0.3, 0, pt.x + ox, pt.y + oy, r);
      g.addColorStop(0, `rgba(${base},.78)`);
      g.addColorStop(0.7, `rgba(${base},.42)`);
      g.addColorStop(1, `rgba(${base},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(pt.x + ox, pt.y + oy, r, r * 0.52, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Warm underlight.
    ctx.fillStyle = sky.dark > 0.4 ? 'rgba(70,84,104,.35)' : 'rgba(255,158,100,.30)';
    ctx.beginPath(); ctx.ellipse(pt.x, pt.y + wpx * 0.10, wpx * 0.52, wpx * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  });
  for (const flock of BIRDS) {
    const bx = flock.cx + Math.sin(s.time * 0.11 + flock.phase) * flock.r;
    const bz = flock.cz + Math.cos(s.time * 0.11 + flock.phase) * flock.r;
    add(bx, bz, () => {
      for (let i = 0; i < flock.n; i++) {
        const pt = proj.point(bx + (i % 3 - 1) * 26, flock.y + Math.sin(s.time * 2 + i) * 4, bz + Math.floor(i / 3) * 24);
        if (!pt) continue;
        const sz = clamp(pt.scale * 0.35, 2, 13), flap = Math.sin(s.time * 9 + i * 1.3) * sz * 0.55;
        ctx.strokeStyle = 'rgba(24,28,52,.85)'; ctx.lineWidth = Math.max(1.2, sz * 0.14);
        ctx.beginPath();
        ctx.moveTo(pt.x - sz, pt.y - flap);
        ctx.quadraticCurveTo(pt.x, pt.y + sz * 0.25, pt.x + sz, pt.y - flap);
        ctx.stroke();
      }
    });
  }
  items.sort((a, b) => b.d - a.d).forEach((it) => it.draw());
}

function drawObjectives(ctx, s, proj) {
  s.mission.objectives.forEach((obj, i) => {
    if (i !== s.objIndex) return;
    const active = i === s.objIndex;
    if (obj.kind === 'ring') {
      const pt = proj.point(obj.x, obj.alt, obj.z);
      if (!pt) return;
      const r = clamp(obj.r * pt.scale, 6, 330);
      const pulse = 1 + Math.sin(s.time * 3.2) * 0.035;
      ctx.save(); ctx.translate(pt.x, pt.y);
      const glow = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 1.45);
      glow.addColorStop(0, 'rgba(0,0,0,0)');
      glow.addColorStop(0.75, active ? 'rgba(255,184,77,.35)' : 'rgba(120,200,220,.16)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.45 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, r * pulse, r * 0.94 * pulse, 0, 0, Math.PI * 2);
      ctx.strokeStyle = active ? '#ffb84d' : 'rgba(140,220,235,.4)';
      ctx.lineWidth = clamp(r * 0.085, 2.5, 15); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.88 * pulse, r * 0.83 * pulse, 0, 0, Math.PI * 2);
      ctx.strokeStyle = active ? '#fff0c8' : 'rgba(220,245,255,.6)';
      ctx.lineWidth = clamp(r * 0.03, 1.2, 5); ctx.stroke();
      // Lanterns strung around the ring.
      const n = active ? 14 : 0;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + s.time * 0.25;
        const lx = Math.cos(a) * r * pulse, ly = Math.sin(a) * r * 0.94 * pulse;
        const lr = clamp(r * 0.055, 1.6, 9);
        const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr * 2.6);
        lg.addColorStop(0, k % 2 ? '#ffdf9e' : '#ff9e7a'); lg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(lx, ly, lr * 2.6, 0, Math.PI * 2); ctx.fill();
      }
      if (active && r > 26) {
        ctx.fillStyle = '#fff6e0'; ctx.font = `bold ${clamp(r * 0.24, 13, 30)}px Georgia`;
        ctx.textAlign = 'center'; ctx.fillText(String(i + 1), 0, -r - 12);
      }
      ctx.restore();
    } else if (obj.kind === 'beacon') {
      const ground = terrainHeight(obj.x, obj.z);
      const base = proj.point(obj.x, ground, obj.z);
      const top = proj.point(obj.x, ground + obj.window + 60, obj.z);
      const band = proj.point(obj.x, ground + obj.window, obj.z);
      if (!base || !top || !band) return;
      const grad = ctx.createLinearGradient(0, top.y, 0, base.y);
      grad.addColorStop(0, active ? 'rgba(57,208,196,.5)' : 'rgba(57,208,196,.18)');
      grad.addColorStop(1, 'rgba(57,208,196,0)');
      ctx.fillStyle = grad;
      const wpx = clamp(110 * base.scale, 8, 150);
      ctx.fillRect(base.x - wpx / 2, top.y, wpx, base.y - top.y);
      ctx.beginPath(); ctx.ellipse(band.x, band.y, wpx * 0.95, wpx * 0.3, 0, 0, Math.PI * 2);
      ctx.strokeStyle = active ? '#39d0c4' : 'rgba(57,208,196,.5)';
      ctx.lineWidth = 3.5; ctx.stroke();
      ctx.fillStyle = '#dffcf6'; ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'center';
      if (active) ctx.fillText('✉ DROP ZONE', band.x, band.y - wpx * 0.42);
    }
  });
}
