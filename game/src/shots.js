// Deterministic screenshot staging: each shot places the real plane in a
// real mission state (no overlays, no fake HUD) so renders show true play.

export const SHOTS = {
  // Golden-hour chase over the bay: ring ahead, Port Lantern beyond.
  cover(s, startMission) {
    startMission(0);
    Object.assign(s.plane, { x: -190, z: -60, alt: 302, heading: 22, pitch: 6, roll: -12, speedKt: 124, throttle: 0.74, fuel: 88, hull: 100, gear: false, vsFpm: 420, g: 1.1 });
    s.score = 1250; s.elapsed = 64; s.objIndex = 0; s.time = 12.4;
  },
  // Low over the harbour, threading the second ring with the town lit below.
  harbour(s, startMission) {
    startMission(0);
    Object.assign(s.plane, { x: 30, z: 400, alt: 292, heading: 27, pitch: 4, roll: 16, speedKt: 116, throttle: 0.68, fuel: 76, hull: 96, gear: false, vsFpm: -260, g: 1.1 });
    s.score = 2100; s.elapsed = 118; s.objIndex = 1; s.time = 21.7;
  },
  // Storm return at dusk: lighthouse ahead, rain, low fuel, hull hurt.
  storm(s, startMission) {
    startMission(2);
    Object.assign(s.plane, { x: 1320, z: 420, alt: 400, heading: 317, pitch: 4, roll: -18, speedKt: 131, throttle: 0.86, fuel: 14, hull: 58, gear: false, vsFpm: 180, g: 1.2 });
    s.score = 900; s.elapsed = 96; s.objIndex = 0; s.time = 8.2;
  },
  // Final approach to RWY 01: gear and flaps down, PAPI and threshold ahead.
  landing(s, startMission) {
    startMission(0);
    s.objIndex = 6;
    Object.assign(s.plane, { x: -525, z: 1780, alt: 196, heading: 14, pitch: -3, roll: 6, speedKt: 82, throttle: 0.34, fuel: 41, hull: 92, gear: true, flaps: true, vsFpm: -540, g: 1.0 });
    s.score = 4850; s.elapsed = 264; s.time = 33.5;
  },
};
