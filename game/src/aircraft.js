// The courier plane herself: a hand-drawn canvas aircraft, chase and cockpit.
// Cream-and-coral livery, spinning prop blur, blinking nav lights, exhaust.

import { DEG, clamp } from './config.js';

function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

export function drawPlane(ctx, s, cx, cy, scale) {
  const p = s.plane, t = s.time;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(t * 2.1) * 3);
  ctx.rotate(p.roll * DEG * 0.92);
  ctx.scale(scale, scale);
  const flapDrop = p.flaps ? 7 : 0;

  // Soft shadow blob is drawn by the renderer on the ground; here: exhaust.
  for (let i = 0; i < 5; i++) {
    const k = ((t * 2.4 + i / 5) % 1);
    ctx.beginPath();
    ctx.arc(6 + k * 20, 16 + k * 26, 2 + k * 6, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(240,235,225,${0.13 * (1 - k) * (0.4 + p.throttle)})`;
    ctx.fill();
  }

  // Tailplane + fin (behind fuselage).
  poly(ctx, [[-58, 26], [-8, 18], [8, 18], [58, 26], [52, 36], [-52, 36]], '#e85d3f');
  poly(ctx, [[-6, 20], [2, -34], [14, -30], [12, 22]], '#ff7a59');
  poly(ctx, [[2, -34], [14, -30], [13, -14], [4, -16]], '#ffe9c4');

  // Main wing, swept slightly, coral tips and aileron lines.
  const wingGrad = ctx.createLinearGradient(-190, 0, 190, 0);
  wingGrad.addColorStop(0, '#d94f33'); wingGrad.addColorStop(0.18, '#ffb84d');
  wingGrad.addColorStop(0.5, '#ffd98a'); wingGrad.addColorStop(0.82, '#ffb84d');
  wingGrad.addColorStop(1, '#d94f33');
  poly(ctx, [[-196, -24], [-40, -26], [40, -26], [196, -24], [188, -9 + flapDrop], [44, 2], [-44, 2], [-188, -9 + flapDrop]], wingGrad);
  ctx.strokeStyle = 'rgba(120,40,20,.45)'; ctx.lineWidth = 2;
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sx * 70, -18); ctx.lineTo(sx * 168, -2 + flapDrop * 0.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx * 120, -13); ctx.lineTo(sx * 122, 4 + flapDrop * 0.7); ctx.stroke();
  }
  // Roundels.
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.arc(sx * 138, -17, 13, 0, Math.PI * 2); ctx.fillStyle = '#27407c'; ctx.fill();
    ctx.beginPath(); ctx.arc(sx * 138, -17, 8, 0, Math.PI * 2); ctx.fillStyle = '#ffe9c4'; ctx.fill();
    ctx.beginPath(); ctx.arc(sx * 138, -17, 4, 0, Math.PI * 2); ctx.fillStyle = '#ff7a59'; ctx.fill();
  }

  // Fuselage: tapered body with a warm top-light gradient.
  const body = ctx.createLinearGradient(0, -70, 0, 42);
  body.addColorStop(0, '#fff3d6'); body.addColorStop(0.55, '#f4c87e'); body.addColorStop(1, '#c97a45');
  ctx.beginPath();
  ctx.moveTo(0, -78);
  ctx.bezierCurveTo(24, -72, 30, -34, 27, 2);
  ctx.bezierCurveTo(25, 26, 14, 40, 0, 44);
  ctx.bezierCurveTo(-14, 40, -25, 26, -27, 2);
  ctx.bezierCurveTo(-30, -34, -24, -72, 0, -78);
  ctx.fillStyle = body; ctx.fill();
  // Coral cheatline + mail satchel.
  poly(ctx, [[-27, -2], [27, -2], [25, 8], [-25, 8]], '#e85d3f');
  ctx.fillStyle = '#7a4a2b';
  ctx.beginPath(); ctx.roundRect(-15, 14, 30, 20, 4); ctx.fill();
  ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 11px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('✉', 0, 29);

  // Canopy with sky glint and the pilot's silhouette.
  const glass = ctx.createLinearGradient(-16, -64, 16, -28);
  glass.addColorStop(0, '#bfe9ff'); glass.addColorStop(0.45, '#3d6ea5'); glass.addColorStop(1, '#1d3358');
  ctx.beginPath();
  ctx.moveTo(-17, -26);
  ctx.bezierCurveTo(-19, -56, -9, -68, 0, -68);
  ctx.bezierCurveTo(9, -68, 19, -56, 17, -26);
  ctx.bezierCurveTo(8, -20, -8, -20, -17, -26);
  ctx.fillStyle = glass; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -42, 8.5, 0, Math.PI * 2); ctx.fillStyle = 'rgba(20,24,48,.85)'; ctx.fill(); // helmet
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-11, -60); ctx.quadraticCurveTo(-4, -66, 5, -63); ctx.stroke();
  ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(0, -68); ctx.lineTo(0, -24); ctx.stroke();

  // Nose + spinning propeller blur (ellipse disc + two blade ghosts).
  poly(ctx, [[-13, -74], [13, -74], [9, -92], [-9, -92]], '#e85d3f');
  const spin = t * (14 + p.throttle * 46);
  ctx.save(); ctx.translate(0, -94);
  ctx.beginPath(); ctx.ellipse(0, 0, 74, 13, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(30,26,40,${0.14 + p.throttle * 0.16})`; ctx.fill();
  for (let i = 0; i < 2; i++) {
    ctx.save(); ctx.rotate(spin + i * Math.PI);
    poly(ctx, [[-3.5, 0], [3.5, 0], [6, -56], [0, -62], [-6, -56]], 'rgba(40,32,28,.18)');
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fillStyle = '#ffd98a'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fillStyle = '#8a5a34'; ctx.fill();
  ctx.restore();

  // Landing gear.
  if (p.gear) {
    ctx.strokeStyle = '#3a3f52'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(sx * 34, 4); ctx.lineTo(sx * 46, 34); ctx.stroke();
      ctx.beginPath(); ctx.arc(sx * 48, 42, 11, 0, Math.PI * 2); ctx.fillStyle = '#22263a'; ctx.fill();
      ctx.beginPath(); ctx.arc(sx * 48, 42, 5, 0, Math.PI * 2); ctx.fillStyle = '#cfd6e8'; ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(0, 34); ctx.lineTo(0, 48); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 52, 7, 0, Math.PI * 2); ctx.fillStyle = '#22263a'; ctx.fill();
  }

  // Nav lights: red left, green right, white tail strobe.
  const blink = (t % 1.2) < 0.12;
  const light = (x, y, c, r) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
    g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, Math.PI * 2); ctx.fill();
  };
  light(-196, -20, 'rgba(255,70,70,.95)', 5);
  light(196, -20, 'rgba(90,255,150,.95)', 5);
  if (blink) light(0, 44, 'rgba(255,255,255,1)', 6);
  ctx.restore();
}

// Cockpit view: glareshield, lit dials, nose and prop arc over the scene.
export function drawCockpit(ctx, s, w, h) {
  const p = s.plane, t = s.time;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(p.roll * DEG * 0.35);
  ctx.translate(-w / 2, -h / 2);
  // Prop arc.
  ctx.beginPath(); ctx.ellipse(w / 2, h * 0.62, 330, 56, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(25,22,36,${0.08 + p.throttle * 0.1})`; ctx.fill();
  // Nose cowl.
  const cowl = ctx.createLinearGradient(0, h * 0.55, 0, h);
  cowl.addColorStop(0, '#ffb84d'); cowl.addColorStop(1, '#c95f35');
  poly(ctx, [[w / 2 - 150, h], [w / 2 - 62, h * 0.60], [w / 2 + 62, h * 0.60], [w / 2 + 150, h]], cowl);
  ctx.fillStyle = '#e85d3f';
  ctx.beginPath(); ctx.ellipse(w / 2, h * 0.615, 58, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Instrument panel.
  const py = h - 168;
  const panel = ctx.createLinearGradient(0, py, 0, h);
  panel.addColorStop(0, '#2a2f47'); panel.addColorStop(1, '#141830');
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(120, h); ctx.lineTo(210, py + 26);
  ctx.quadraticCurveTo(w / 2, py - 34, w - 210, py + 26);
  ctx.lineTo(w - 120, h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,.5)'; ctx.lineWidth = 2; ctx.stroke();
  const dial = (x, y, r, frac, label, colour) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#0d1128'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,233,196,.8)'; ctx.lineWidth = 2; ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 10;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7));
      ctx.lineTo(x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r - 2));
      ctx.strokeStyle = 'rgba(255,233,196,.65)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * (r - 10), y + Math.sin(a) * (r - 10));
    ctx.strokeStyle = colour; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.stroke();
    ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 11px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(label, x, y + r - 9);
  };
  dial(w / 2 - 260, py + 82, 52, p.speedKt / 180, 'KNOTS', '#39d0c4');
  dial(w / 2 - 130, py + 82, 52, (p.alt * 3.28 % 1000) / 1000, 'ALT ×1000', '#ffb84d');
  dial(w / 2, py + 82, 56, p.throttle, 'THROTTLE', '#ff7a59');
  dial(w / 2 + 130, py + 82, 52, p.fuel / 100, 'FUEL', p.fuel < 20 ? '#ff5252' : '#7be495');
  dial(w / 2 + 260, py + 82, 52, p.hull / 100, 'HULL', p.hull < 40 ? '#ff5252' : '#ffe9c4');
  // Warning lamps.
  const lamp = (x, label, on, colour) => {
    ctx.beginPath(); ctx.arc(x, py + 22, 8, 0, Math.PI * 2);
    ctx.fillStyle = on ? colour : 'rgba(255,255,255,.14)'; ctx.fill();
    ctx.fillStyle = on ? '#fff' : 'rgba(255,233,196,.5)';
    ctx.font = 'bold 11px Georgia'; ctx.textAlign = 'center'; ctx.fillText(label, x, py + 44);
  };
  lamp(w / 2 - 90, 'STALL', p.stalled && (t % 0.6) < 0.4, '#ff5252');
  lamp(w / 2, 'GEAR', p.gear, '#7be495');
  lamp(w / 2 + 90, 'FUEL', p.fuel < 20, '#ffb84d');
  // Windscreen frame + compass ball.
  ctx.strokeStyle = 'rgba(20,24,48,.85)'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(60, h); ctx.quadraticCurveTo(90, h * 0.32, 300, 40); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w - 60, h); ctx.quadraticCurveTo(w - 90, h * 0.32, w - 300, 40); ctx.stroke();
}
