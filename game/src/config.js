// Shared constants and small math helpers for Aurora Postal.
// World units are metres. Heading 0 = north (+Z), 90 = east (+X).
// Altitude is metres internally; the HUD converts to feet and knots.

export const VIEW = { w: 1280, h: 800, focal: 900 };
export const FT = 3.28084;
export const DEG = Math.PI / 180;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapDeg = (d) => ((d % 360) + 360) % 360;
export const angDiff = (a, b) => ((a - b + 540) % 360) - 180; // signed a-b
export const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

// Deterministic RNG so the archipelago (and the screenshots) never change.
export function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PLANE = {
  stallKt: 52,        // below this the wing gives up
  maxKt: 168,
  cruiseKt: 118,
  turnRate: 26,       // deg/s of heading at full bank, scaled by speed
  maxBank: 58,
  maxPitch: 32,
  fuelBurn: 0.16,     // %/s at full throttle
};

export const PALETTE = {
  ink: '#101736', paper: '#ffe9c4', amber: '#ffb84d', coral: '#ff7a59',
  teal: '#39d0c4', cream: '#fff6e0', red: '#ff5252', green: '#7be495',
};
