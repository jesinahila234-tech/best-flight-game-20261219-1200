// Three sorties for the Aurora Postal service. Each is a list of objectives
// the physics loop checks in order: rings to thread, beacons to skim,
// and a runway to come home to.

export const MISSIONS = [
  {
    id: 'rings', num: 'SORTIE 1', title: 'The Lantern Run',
    brief: 'Thread six festival lantern rings over the bay before the light goes. Bank gently, mind your speed — a stall over the harbour helps nobody.',
    sky: 'golden', wind: 0, fuel: 100, timeLimit: 300,
    start: { x: -120, z: -420, alt: 330, heading: 8, speedKt: 118, throttle: 0.72 },
    objectives: [
      { kind: 'ring', x: -60,  z: 260,  alt: 320, r: 62, label: 'Ring 1 · Brine Gate' },
      { kind: 'ring', x: 260,  z: 820,  alt: 300, r: 60, label: 'Ring 2 · Harbour Light' },
      { kind: 'ring', x: 60,   z: 1420, alt: 350, r: 60, label: 'Ring 3 · Over Port Lantern' },
      { kind: 'ring', x: -520, z: 1960, alt: 390, r: 58, label: 'Ring 4 · Gullspire Turn' },
      { kind: 'ring', x: -180, z: 2620, alt: 360, r: 58, label: 'Ring 5 · Kestrel Approach' },
      { kind: 'ring', x: 420,  z: 3180, alt: 420, r: 64, label: 'Ring 6 · Northwatch Crown' },
      { kind: 'land', label: 'Land at Kestrel Field, RWY 01' },
    ],
  },
  {
    id: 'mail', num: 'SORTIE 2', title: 'Mail for Three Islands',
    brief: 'Drop the post sacks low over three island beacons — stay inside the marked altitude window. Fuel is tight: cruise lean, climb once.',
    sky: 'dusk', wind: 6, fuel: 62, timeLimit: 360,
    start: { x: -350, z: 1750, alt: 300, heading: 95, speedKt: 112, throttle: 0.66 },
    objectives: [
      { kind: 'beacon', x: 900,  z: 350,  alt: 150, window: 90,  label: 'Drop · Brine Cay beacon' },
      { kind: 'beacon', x: 2100, z: 3300, alt: 260, window: 100, label: 'Drop · Saffron Isle beacon' },
      { kind: 'beacon', x: -950, z: -350, alt: 210, window: 90,  label: 'Drop · Moth Island beacon' },
      { kind: 'land', label: 'Land at Kestrel Field, RWY 01' },
    ],
  },
  {
    id: 'storm', num: 'SORTIE 3', title: 'Storm Return',
    brief: 'A squall is crossing the isles and the mail must still get home. Ride the gusts, follow the lighthouse beam, and put her down on RWY 01.',
    sky: 'storm', wind: 22, fuel: 78, timeLimit: 300,
    start: { x: 1500, z: 300, alt: 520, heading: 315, speedKt: 124, throttle: 0.78 },
    objectives: [
      { kind: 'ring', x: 700,  z: 1150, alt: 430, r: 70, label: 'Storm gate · Lighthouse' },
      { kind: 'ring', x: -80,  z: 1900, alt: 380, r: 66, label: 'Storm gate · Port Lantern' },
      { kind: 'land', label: 'Land at Kestrel Field, RWY 01 — gear down (G)' },
    ],
  },
];

export function objectivePoint(obj) {
  if (obj.kind === 'land') return { x: -350, z: 2780, alt: 62 };
  return { x: obj.x, z: obj.z, alt: obj.alt };
}
