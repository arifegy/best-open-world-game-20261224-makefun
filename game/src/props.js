// Solmere Vale - world props merged into a few static buffers:
// village houses, lighthouse, windmill, port, shrine, trees, roads, clouds.

import { ROUTES } from "./config.js";
import { heightAt, fbm } from "./terrain.js";
import { Geo, shade, mixColor } from "./renderer.js";

// Deterministic RNG so every load grows the same vale.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WOOD = [0.48, 0.32, 0.18];
const WOOD_DARK = [0.36, 0.23, 0.13];
const STONE = [0.58, 0.56, 0.54];
const CREAM = [0.97, 0.92, 0.80];
const WINDOW_GLOW = [1.55, 1.15, 0.45]; // >1 so windows read as lit

function distToRoutes(x, z) {
  let best = 1e9;
  for (const route of ROUTES) {
    const pts = route.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const vx = bx - ax, vz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
      best = Math.min(best, Math.hypot(x - (ax + vx * t), z - (az + vz * t)));
    }
  }
  return best;
}

// ---------- vegetation ----------
function addPine(geo, shadow, x, z, s, rng) {
  const y = heightAt(x, z);
  const green = mixColor([0.08, 0.36, 0.22], [0.18, 0.52, 0.28], rng());
  geo.cylinder(x, y + 1.1 * s, z, 0.22 * s, 0.16 * s, 2.2 * s, 6, WOOD_DARK);
  geo.cone(x, y + 1.6 * s, z, 1.9 * s, 3.4 * s, 8, green, rng() * 3);
  geo.cone(x, y + 3.4 * s, z, 1.45 * s, 3.0 * s, 8, shade(green, 1.1), rng() * 3);
  geo.cone(x, y + 5.0 * s, z, 0.95 * s, 2.6 * s, 8, shade(green, 1.22), rng() * 3);
  shadow.disc(x, y + 0.07, z, 2.1 * s, [0.05, 0.12, 0.05, 0.30], 10);
}
function addBroadleaf(geo, shadow, x, z, s, rng) {
  const y = heightAt(x, z);
  const greens = [[0.24, 0.62, 0.24], [0.38, 0.72, 0.26], [0.55, 0.72, 0.24], [0.85, 0.55, 0.22]];
  const leaf = greens[Math.floor(rng() * greens.length)];
  geo.cylinder(x, y + 1.3 * s, z, 0.26 * s, 0.18 * s, 2.6 * s, 6, WOOD);
  geo.sphere(x, y + 3.6 * s, z, 2.0 * s, 1.7 * s, 2.0 * s, leaf, 8, 5, rng() * 3);
  geo.sphere(x + 1.1 * s, y + 2.9 * s, z + 0.5 * s, 1.3 * s, 1.1 * s, 1.3 * s, shade(leaf, 1.12), 7, 5);
  geo.sphere(x - 1.0 * s, y + 3.1 * s, z - 0.6 * s, 1.15 * s, 1.0 * s, 1.15 * s, shade(leaf, 0.92), 7, 5);
  shadow.disc(x, y + 0.07, z, 2.3 * s, [0.05, 0.12, 0.05, 0.28], 10);
}
function addPalm(geo, shadow, x, z, s, rng) {
  const y = heightAt(x, z);
  const lean = (rng() - 0.5) * 0.5, leanDir = rng() * Math.PI * 2;
  let px = x, pz = z, py = y;
  for (let i = 0; i < 4; i++) {
    const nx = px + Math.sin(leanDir) * lean * s, nz = pz + Math.cos(leanDir) * lean * s;
    geo.beam([px, py, pz], [nx, py + 1.15 * s, nz], 0.34 * s, [0.62, 0.48, 0.32]);
    px = nx; pz = nz; py += 1.15 * s;
  }
  const frond = [0.20, 0.68, 0.32];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rng() * 0.4;
    const tip = [px + Math.sin(a) * 2.6 * s, py + 0.35 * s, pz + Math.cos(a) * 2.6 * s];
    const mid = [px + Math.sin(a) * 1.4 * s, py + 0.95 * s, pz + Math.cos(a) * 1.4 * s];
    geo.beam([px, py, pz], mid, 0.30 * s, shade(frond, 1.1));
    geo.beam(mid, tip, 0.20 * s, frond);
  }
  geo.sphere(px, py - 0.25 * s, pz, 0.42 * s, 0.42 * s, 0.42 * s, [0.55, 0.38, 0.20], 7, 5);
  shadow.disc(x, y + 0.07, z, 1.8 * s, [0.10, 0.10, 0.04, 0.26], 10);
}
function addBirch(geo, shadow, x, z, s, rng) {
  const y = heightAt(x, z);
  geo.cylinder(x, y + 1.8 * s, z, 0.16 * s, 0.11 * s, 3.6 * s, 6, [0.94, 0.92, 0.88]);
  const leaf = mixColor([0.55, 0.78, 0.55], [0.72, 0.62, 0.92], rng() * 0.6);
  geo.sphere(x, y + 4.3 * s, z, 1.5 * s, 1.9 * s, 1.5 * s, leaf, 8, 5, rng() * 3);
  shadow.disc(x, y + 0.07, z, 1.6 * s, [0.08, 0.08, 0.14, 0.26], 10);
}

function scatterVegetation(geo, shadow, rng) {
  let trees = 0, attempts = 0;
  while (trees < 640 && attempts < 9000) {
    attempts++;
    const x = (rng() * 2 - 1) * 385, z = (rng() * 2 - 1) * 372;
    const h = heightAt(x, z);
    if (h < 1.6 || h > 46) continue;
    if (distToRoutes(x, z) < 7) continue;
    if (Math.hypot(x + 40, z - 30) < 40) continue;   // village green
    if (Math.hypot(x + 190, z - 95) < 34) continue;  // port yard
    if (Math.hypot(x - 178, z + 228) < 20) continue; // shrine
    const forest = fbm(x * 0.012 + 71, z * 0.012 + 3, 3);
    const desert = x > 150 && z > 10;
    const oasisNear = Math.hypot(x - 245, z - 115) < 42;
    const groveNear = Math.hypot(x - 235, z + 95) < 62;
    const s = 0.85 + rng() * 0.75;
    if (desert && !oasisNear) {
      if (rng() > 0.06) continue;                    // rare lone palm in dunes
      addPalm(geo, shadow, x, z, s, rng);
    } else if (oasisNear || (h < 3.2 && rng() < 0.5)) {
      addPalm(geo, shadow, x, z, s, rng);
    } else if (groveNear) {
      addBirch(geo, shadow, x, z, s, rng);
    } else if (h > 20 || z < -90 || forest > 0.56) {
      if (forest < 0.42 && rng() > 0.35) continue;   // keep meadows open
      addPine(geo, shadow, x, z, s, rng);
    } else {
      if (forest < 0.40 && rng() > 0.30) continue;
      addBroadleaf(geo, shadow, x, z, s, rng);
    }
    trees++;
  }
  // Rocks everywhere, bigger on the mountains.
  for (let i = 0; i < 240; i++) {
    const x = (rng() * 2 - 1) * 390, z = (rng() * 2 - 1) * 378;
    const h = heightAt(x, z);
    if (h < -1.5) continue;
    if (distToRoutes(x, z) < 5.5) continue;
    const s = 0.5 + rng() * (h > 25 ? 2.6 : 1.3);
    const grey = mixColor([0.45, 0.44, 0.46], [0.66, 0.63, 0.60], rng());
    geo.sphere(x, h + s * 0.25, z, s, s * 0.72, s * (0.7 + rng() * 0.5), grey, 7, 5, rng() * 3);
  }
  // Flower dots and grass tufts for ground texture in screenshots.
  const flowerColors = [[1.0, 0.45, 0.55], [1.0, 0.85, 0.30], [0.95, 0.95, 1.0], [0.75, 0.50, 1.0], [1.0, 0.60, 0.25]];
  let placed = 0;
  for (let i = 0; i < 5200 && placed < 1500; i++) {
    const x = (rng() * 2 - 1) * 360, z = (rng() * 2 - 1) * 350;
    const h = heightAt(x, z);
    if (h < 1.8 || h > 34) continue;
    if (x > 150 && z > 10 && Math.hypot(x - 245, z - 115) > 40) continue;
    if (rng() < 0.55) {
      const c = flowerColors[Math.floor(rng() * flowerColors.length)];
      geo.cone(x, h, z, 0.22, 0.55, 5, shade(c, 1.25));
      geo.cylinder(x, h + 0.18, z, 0.05, 0.05, 0.36, 4, [0.25, 0.55, 0.25]);
    } else {
      geo.cone(x, h, z, 0.34, 0.8, 5, mixColor([0.30, 0.68, 0.26], [0.55, 0.82, 0.32], rng()));
    }
    placed++;
  }
  // Crystal clusters in the grove and around the shrine.
  const crystalSpots = [[235, -95, 55, 46], [178, -228, 26, 22], [120, -180, 30, 10]];
  for (const [cx, cz, radius, count] of crystalSpots) {
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * radius;
      const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
      const h = heightAt(x, z);
      const violet = mixColor([0.62, 0.42, 1.25], [0.40, 0.90, 1.30], rng());
      geo.crystal(x, h + 0.8, z, 0.35 + rng() * 0.55, 2.2 + rng() * 3.4, violet, rng() * 3, (rng() - 0.5) * 0.35);
    }
  }
}

// ---------- buildings ----------
function addHouse(geo, shadow, x, z, yaw, scale, wallColor, roofColor) {
  const y = heightAt(x, z);
  const w = 6.4 * scale, d = 5.2 * scale, wallH = 3.4 * scale;
  geo.box(x, y + 0.35 * scale, z, w + 0.5, 0.7 * scale, d + 0.5, yaw, STONE); // foundation
  geo.box(x, y + wallH / 2 + 0.5 * scale, z, w, wallH, d, yaw, wallColor);
  // Timber corner posts.
  for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const lx = ox * (w / 2 - 0.12), lz = oz * (d / 2 - 0.12);
    const wx = x + lx * Math.cos(yaw) + lz * Math.sin(yaw);
    const wz = z - lx * Math.sin(yaw) + lz * Math.cos(yaw);
    geo.box(wx, y + wallH / 2 + 0.5 * scale, wz, 0.34 * scale, wallH, 0.34 * scale, yaw, WOOD_DARK);
  }
  geo.prismRoof(x, y + wallH + 0.5 * scale, z, w + 1.1 * scale, 2.5 * scale, d + 1.2 * scale, yaw, roofColor);
  // Door and glowing windows on the front (+Z local) face.
  const front = (lx, ly, wdt, hgt, color) => {
    const lz = d / 2 + 0.06;
    const wx = x + lx * Math.cos(yaw) + lz * Math.sin(yaw);
    const wz = z - lx * Math.sin(yaw) + lz * Math.cos(yaw);
    geo.box(wx, y + ly, wz, wdt, hgt, 0.12, yaw, color);
  };
  front(0, 1.55 * scale, 1.15 * scale, 2.3 * scale, WOOD_DARK);
  front(-w * 0.30, 2.25 * scale, 1.0 * scale, 1.05 * scale, WINDOW_GLOW);
  front(w * 0.30, 2.25 * scale, 1.0 * scale, 1.05 * scale, WINDOW_GLOW);
  // Chimney with a pale cap.
  const chx = x + (w * 0.28) * Math.cos(yaw), chz = z - (w * 0.28) * Math.sin(yaw);
  geo.box(chx, y + wallH + 2.2 * scale, chz, 0.7 * scale, 1.9 * scale, 0.7 * scale, yaw, [0.62, 0.40, 0.34]);
  shadow.disc(x, y + 0.06, z, Math.max(w, d) * 0.72, [0.05, 0.10, 0.05, 0.22], 12);
}

function addLampPost(geo, glow, x, z) {
  const y = heightAt(x, z);
  geo.cylinder(x, y + 1.7, z, 0.11, 0.09, 3.4, 6, [0.22, 0.24, 0.28]);
  geo.box(x, y + 3.62, z, 0.55, 0.62, 0.55, 0.4, [1.6, 1.2, 0.5]);
  geo.cone(x, y + 3.95, z, 0.52, 0.45, 4, [0.20, 0.22, 0.26], Math.PI / 4);
  glow.sphere(x, y + 3.62, z, 1.05, 1.05, 1.05, [1.0, 0.80, 0.40, 0.16], 8, 5);
  glow.disc(x, y + 0.09, z, 2.6, [1.0, 0.82, 0.45, 0.14], 14);
}

function buildVillage(geo, shadow, glow, rng) {
  const wallColors = [CREAM, [0.98, 0.88, 0.72], [0.94, 0.82, 0.68], [0.90, 0.86, 0.78], [0.96, 0.80, 0.70]];
  const roofColors = [[0.85, 0.38, 0.22], [0.78, 0.30, 0.20], [0.42, 0.52, 0.62], [0.55, 0.36, 0.24], [0.88, 0.48, 0.24]];
  const spots = [
    [-58, 12], [-24, 10], [-62, 44], [-18, 46], [-44, -2],
    [-70, 28], [-12, 28], [-52, 58], [-28, 62], [-66, -8],
  ];
  spots.forEach(([x, z], i) => {
    const yaw = Math.atan2(-40 - x, 30 - z); // face the green
    addHouse(geo, shadow, x, z, yaw, 0.92 + rng() * 0.3,
      wallColors[i % wallColors.length], roofColors[i % roofColors.length]);
  });
  // The old well at the heart of Emberwick.
  const wy = heightAt(-40, 30);
  geo.cylinder(-40, wy + 0.55, 30, 1.7, 1.55, 1.1, 10, STONE);
  geo.cylinder(-40, wy + 1.02, 30, 1.35, 1.35, 0.16, 10, [0.15, 0.45, 0.65]);
  geo.box(-41.6, wy + 2.0, 30, 0.28, 2.9, 0.28, 0, WOOD_DARK);
  geo.box(-38.4, wy + 2.0, 30, 0.28, 2.9, 0.28, 0, WOOD_DARK);
  geo.prismRoof(-40, wy + 3.35, 30, 4.4, 1.3, 3.4, 0, [0.85, 0.38, 0.22]);
  // Market stalls with striped canopies.
  for (const [x, z, yaw, c] of [[-30, 20, 0.5, [0.90, 0.35, 0.30]], [-50, 40, -0.4, [0.25, 0.60, 0.70]], [-34, 44, 2.8, [0.95, 0.70, 0.25]]]) {
    const y = heightAt(x, z);
    geo.box(x, y + 0.85, z, 3.6, 1.1, 1.8, yaw, WOOD);
    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const off = -1.35 + sIdx * 0.9;
      const wx = x + off * Math.cos(yaw), wz = z - off * Math.sin(yaw);
      geo.box(wx, y + 2.75, wz, 0.92, 0.14, 2.6, yaw, sIdx % 2 ? CREAM : c, 0.18);
    }
    geo.box(x, y + 1.55, z, 3.2, 0.35, 1.4, yaw, [0.95, 0.55, 0.25]); // produce pile
  }
  // Fences, hay bales, lamp posts around the green.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    if (Math.abs(Math.sin(a)) < 0.25) continue;
    const x = -40 + Math.sin(a) * 26, z = 30 + Math.cos(a) * 26;
    const y = heightAt(x, z);
    geo.box(x, y + 0.55, z, 3.4, 0.16, 0.14, a + Math.PI / 2, WOOD);
    geo.box(x, y + 0.95, z, 3.4, 0.16, 0.14, a + Math.PI / 2, WOOD);
    geo.box(x, y + 0.6, z, 0.2, 1.2, 0.2, a, WOOD_DARK);
  }
  for (const [x, z] of [[-16, 66], [-4, 58], [88, 2], [100, -14], [58, -62]]) {
    const y = heightAt(x, z);
    geo.wheel(x, y + 0.85, z, 0.85, 1.1, 10, [0.92, 0.76, 0.34], rng() * 3, 0);
  }
  for (const [x, z] of [[-40, 16], [-54, 30], [-26, 30], [-40, 46], [-84, 52], [-134, 76], [-182, 90]]) {
    addLampPost(geo, glow, x, z);
  }
}

function buildLighthouse(geo, shadow, glow) {
  const x = -292, z = -42, y = heightAt(x, z);
  geo.cylinder(x, y + 1.2, z, 5.2, 4.6, 2.4, 12, STONE);
  const stripes = [[1.0, 0.97, 0.92], [0.88, 0.26, 0.20], [1.0, 0.97, 0.92], [0.88, 0.26, 0.20], [1.0, 0.97, 0.92]];
  let cy = y + 2.4;
  stripes.forEach((c, i) => {
    const r0 = 3.3 - i * 0.28, r1 = 3.3 - (i + 1) * 0.28;
    geo.cylinder(x, cy + 2.6, z, r0, r1, 5.2, 14, c);
    cy += 5.2;
  });
  geo.cylinder(x, cy + 0.35, z, 2.7, 2.7, 0.7, 14, [0.25, 0.27, 0.32]); // gallery
  geo.cylinder(x, cy + 1.9, z, 1.55, 1.55, 2.4, 10, [1.7, 1.35, 0.55]); // lamp room
  geo.cone(x, cy + 3.1, z, 2.2, 2.4, 12, [0.80, 0.24, 0.18]);
  geo.box(x, y + 3.6, z + 3.35, 1.3, 2.6, 0.3, 0, WOOD_DARK); // door
  glow.sphere(x, cy + 1.9, z, 4.6, 4.6, 4.6, [1.0, 0.85, 0.45, 0.20], 10, 6);
  // Keeper's cottage beside the tower.
  addHouse(geo, shadow, x + 11, z + 7, 2.4, 0.85, CREAM, [0.88, 0.26, 0.20]);
  shadow.disc(x, y + 0.06, z, 6.5, [0.05, 0.08, 0.05, 0.25], 14);
}

export const WINDMILL = { x: 70, z: -35 };
function buildWindmill(geo, shadow, glow) {
  const { x, z } = WINDMILL;
  const y = heightAt(x, z);
  geo.cylinder(x, y + 5.5, z, 4.4, 3.0, 11, 12, [0.97, 0.90, 0.76]);
  geo.cylinder(x, y + 3.2, z, 4.05, 3.85, 0.7, 12, [0.85, 0.38, 0.22]); // trim band
  geo.cone(x, y + 11, z, 3.9, 3.6, 12, [0.55, 0.36, 0.24]);
  geo.box(x, y + 1.7, z + 4.25, 1.5, 3.0, 0.3, 0, WOOD_DARK);
  geo.box(x - 2.6, y + 6.4, z + 2.9, 1.0, 1.1, 0.25, -0.7, WINDOW_GLOW);
  geo.box(x + 2.6, y + 8.2, z + 2.2, 1.0, 1.1, 0.25, 0.7, WINDOW_GLOW);
  addLampPost(geo, glow, x + 6, z + 8);
  shadow.disc(x, y + 0.06, z, 6.0, [0.05, 0.10, 0.05, 0.24], 14);
}
// Rotating sails, rebuilt per frame; hub faces south-west toward the village.
export function buildWindmillBlades(time) {
  const geo = new Geo();
  const { x, z } = WINDMILL;
  const y = heightAt(x, z) + 10.6;
  const facing = Math.atan2(-0.75, 0.66); // toward Emberwick
  const hub = [x + Math.sin(facing) * 3.6, y, z + Math.cos(facing) * 3.6];
  const right = [Math.cos(facing), 0, -Math.sin(facing)];
  geo.sphere(hub[0], hub[1], hub[2], 0.75, 0.75, 0.75, [0.45, 0.30, 0.16], 8, 6);
  for (let i = 0; i < 4; i++) {
    const a = time * 0.55 + (i * Math.PI) / 2;
    const dir = [
      right[0] * Math.cos(a), Math.sin(a), right[2] * Math.cos(a),
    ];
    const tip = [hub[0] + dir[0] * 8.6, hub[1] + dir[1] * 8.6, hub[2] + dir[2] * 8.6];
    geo.beam(hub, tip, 0.34, WOOD_DARK);
    // Lattice sail offset to one side of the spar.
    const side = [-dir[1] * right[0], Math.cos(a), -dir[1] * right[2]];
    const p = (along, out) => [
      hub[0] + dir[0] * along + side[0] * out,
      hub[1] + dir[1] * along + side[1] * out,
      hub[2] + dir[2] * along + side[2] * out,
    ];
    geo.quad(p(2.2, 0.25), p(8.4, 0.25), p(8.4, 2.5), p(2.2, 2.5), [0.99, 0.95, 0.86]);
    geo.quad(p(8.4, 0.25), p(2.2, 0.25), p(2.2, 2.5), p(8.4, 2.5), [0.92, 0.86, 0.74]);
  }
  return geo.build();
}

function addBoat(geo, x, z, yaw, hullColor, sailColor, bob = 0) {
  const y = 0.25 + bob;
  const local = (lx, ly, lz) => [
    x + lx * Math.cos(yaw) + lz * Math.sin(yaw),
    y + ly,
    z - lx * Math.sin(yaw) + lz * Math.cos(yaw),
  ];
  // Hull from tapered boxes plus a pointed bow.
  const hull = new Geo();
  hull.box(0, 0.55, 0, 2.4, 1.1, 6.4, 0, hullColor);
  hull.box(0, 1.15, 0, 2.7, 0.28, 6.8, 0, WOOD);
  hull.tri([-1.2, 0.1, 3.2], [1.2, 0.1, 3.2], [0, 1.25, 5.0], shade(hullColor, 0.95));
  hull.tri([-1.2, 1.1, 3.2], [0, 1.25, 5.0], [1.2, 1.1, 3.2], shade(hullColor, 1.05));
  hull.beam([0, 1.1, 0.4], [0, 6.4, 0.4], 0.22, WOOD_DARK); // mast
  hull.beam([0, 1.5, 0.4], [0, 1.7, -2.9], 0.16, WOOD_DARK); // boom
  hull.tri([0.06, 6.2, 0.4], [0.06, 1.8, 0.4], [0.06, 1.8, -2.8], sailColor);
  hull.tri([-0.06, 6.2, 0.4], [-0.06, 1.8, -2.8], [-0.06, 1.8, 0.4], shade(sailColor, 0.88));
  hull.tri([0, 6.4, 0.4], [0, 5.7, 0.4], [0.9, 6.05, 0.4], [0.90, 0.30, 0.25]); // pennant
  // Re-emit transformed: rebuild via vertex walk of the temp geometry.
  const built = hull.build();
  const out = new Geo();
  for (let i = 0; i < built.count; i++) {
    const lx = built.positions[i * 3], ly = built.positions[i * 3 + 1], lz = built.positions[i * 3 + 2];
    const w = local(lx, ly, lz);
    out.pos.push(w[0], w[1], w[2]);
    out.col.push(built.colors[i * 4], built.colors[i * 4 + 1], built.colors[i * 4 + 2], built.colors[i * 4 + 3]);
    const nx = built.normals[i * 3], nz = built.normals[i * 3 + 2];
    out.nor.push(nx * Math.cos(yaw) + nz * Math.sin(yaw), built.normals[i * 3 + 1],
      -nx * Math.sin(yaw) + nz * Math.cos(yaw));
  }
  geo.append(out);
}
export function buildSailboat(time) {
  const geo = new Geo();
  const x = -238 + Math.sin(time * 0.05) * 14, z = 138 + Math.cos(time * 0.04) * 10;
  addBoat(geo, x, z, 0.8 + Math.sin(time * 0.05) * 0.3, [0.25, 0.55, 0.75], [0.99, 0.97, 0.92],
    Math.sin(time * 1.3) * 0.16);
  return geo.build();
}

function buildPort(geo, shadow, glow, rng) {
  // Warehouses and cottages.
  addHouse(geo, shadow, -176, 78, 0.7, 1.25, [0.92, 0.84, 0.70], [0.42, 0.52, 0.62]);
  addHouse(geo, shadow, -202, 76, -0.4, 1.05, CREAM, [0.85, 0.38, 0.22]);
  addHouse(geo, shadow, -168, 104, 1.8, 0.95, [0.94, 0.86, 0.72], [0.55, 0.36, 0.24]);
  addHouse(geo, shadow, -206, 112, 2.6, 0.9, CREAM, [0.78, 0.30, 0.20]);
  // Wooden pier reaching into the bay, with posts and lamps.
  const pierYaw = Math.atan2(-0.82, 0.57);
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const x = -198 - t * 44, z = 104 + t * 30;
    geo.box(x, 1.55, z, 5.2, 0.35, 3.4, pierYaw + Math.PI / 2, i % 2 ? WOOD : shade(WOOD, 1.12));
    if (i % 2 === 0) {
      for (const sideSign of [-1, 1]) {
        const px = x + Math.cos(pierYaw) * sideSign * 2.3;
        const pz = z - Math.sin(pierYaw) * sideSign * 2.3;
        geo.cylinder(px, 0.4, pz, 0.28, 0.28, 3.4, 6, WOOD_DARK);
      }
    }
  }
  addLampPost(geo, glow, -212, 116);
  addLampPost(geo, glow, -238, 132);
  // Moored boats.
  addBoat(geo, -224, 108, 2.2, [0.85, 0.38, 0.22], [0.99, 0.94, 0.82]);
  addBoat(geo, -232, 126, 2.5, [0.25, 0.62, 0.55], [0.97, 0.97, 0.95]);
  addBoat(geo, -214, 92, 1.6, [0.90, 0.70, 0.25], [0.99, 0.90, 0.75]);
  // Crates and barrels stacked on the quay.
  for (let i = 0; i < 26; i++) {
    const x = -196 + rng() * 34, z = 88 + rng() * 26;
    const y = heightAt(x, z);
    if (rng() < 0.55) {
      geo.box(x, y + 0.6, z, 1.2, 1.2, 1.2, rng() * 3, mixColor(WOOD, [0.75, 0.58, 0.36], rng()));
      if (rng() < 0.4) geo.box(x, y + 1.8, z, 1.0, 1.0, 1.0, rng() * 3, WOOD);
    } else {
      geo.cylinder(x, y + 0.65, z, 0.55, 0.48, 1.3, 9, mixColor([0.55, 0.38, 0.22], [0.70, 0.50, 0.30], rng()));
    }
  }
  // Crane over the quay.
  const cy = heightAt(-206, 100);
  geo.beam([-206, cy, 100], [-206, cy + 11, 100], 0.55, WOOD_DARK);
  geo.beam([-206, cy + 10.6, 100], [-218, cy + 13.4, 108], 0.42, WOOD_DARK);
  geo.beam([-218, cy + 13.4, 108], [-218, cy + 7.5, 108], 0.10, [0.25, 0.25, 0.28]);
  geo.box(-218, cy + 6.6, 108, 1.7, 1.7, 1.7, 0.4, WOOD);
}

function buildShrine(geo, shadow, glow) {
  const x = 178, z = -228, y = heightAt(x, z);
  // Stone platform and steps.
  geo.cylinder(x, y + 0.4, z, 9.5, 10.5, 0.8, 18, [0.72, 0.74, 0.78]);
  geo.cylinder(x, y + 1.0, z, 6.5, 7.2, 0.55, 18, [0.80, 0.82, 0.86]);
  // Great stone gate (torii-like) framing the valley view to the south-west.
  const yaw = Math.atan2(-0.55, 0.83);
  const right = [Math.cos(yaw), -Math.sin(yaw)];
  for (const s of [-1, 1]) {
    const px = x + right[0] * s * 4.6, pz = z + right[1] * s * 4.6;
    geo.cylinder(px, y + 4.6, pz, 0.85, 0.65, 9.2, 10, [0.62, 0.64, 0.70]);
    geo.box(px, y + 0.5, pz, 2.0, 1.0, 2.0, yaw, STONE);
  }
  const lintelY = y + 9.6;
  geo.box(x, lintelY, z, 13.5, 1.0, 1.5, yaw + Math.PI / 2, [0.78, 0.30, 0.24]);
  geo.box(x, lintelY + 1.15, z, 11.5, 0.55, 1.1, yaw + Math.PI / 2, [0.62, 0.24, 0.20]);
  geo.box(x, y + 7.6, z, 8.6, 0.6, 0.9, yaw + Math.PI / 2, [0.78, 0.30, 0.24]);
  // Central crystal altar with a floating shard cradle.
  geo.cylinder(x, y + 1.9, z, 1.9, 1.3, 1.6, 10, STONE);
  geo.crystal(x, y + 4.6, z, 1.15, 5.2, [0.45, 0.95, 1.45], 0.4, 0.06);
  glow.sphere(x, y + 5.2, z, 4.2, 4.2, 4.2, [0.45, 0.85, 1.0, 0.18], 10, 6);
  // Prayer banners on poles.
  const bannerColors = [[0.90, 0.40, 0.30], [0.30, 0.65, 0.85], [0.95, 0.75, 0.30], [0.45, 0.80, 0.45]];
  bannerColors.forEach((c, i) => {
    const a = yaw + (i - 1.5) * 0.55;
    const px = x + Math.sin(a) * 11, pz = z + Math.cos(a) * 11;
    const py = heightAt(px, pz);
    geo.cylinder(px, py + 2.6, pz, 0.09, 0.09, 5.2, 5, WOOD_DARK);
    geo.quad([px, py + 5.1, pz], [px + Math.cos(a) * 1.7, py + 4.9, pz - Math.sin(a) * 1.7],
      [px + Math.cos(a) * 1.7, py + 3.4, pz - Math.sin(a) * 1.7], [px, py + 3.6, pz], c);
  });
  shadow.disc(x, y + 0.85, z, 8.5, [0.10, 0.12, 0.20, 0.20], 16);
}

function buildOasisAndLake(geo, shadow, glow, rng) {
  // Oasis pond, palms already scattered; add rocks, tent and campfire.
  geo.disc(245, 3.72, 115, 10.5, [0.30, 0.82, 0.85], 22);
  geo.disc(245, 3.78, 115, 6.5, [0.45, 0.90, 0.92], 18);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng() * 0.4;
    addPalm(geo, shadow, 245 + Math.sin(a) * (14 + rng() * 6), 115 + Math.cos(a) * (14 + rng() * 6),
      1.0 + rng() * 0.4, rng);
  }
  const tx = 228, tz = 98, ty = heightAt(tx, tz);
  geo.prismRoof(tx, ty + 0.1, tz, 5.5, 3.0, 5.0, 0.7, [0.92, 0.72, 0.45]);
  geo.box(tx, ty + 1.0, tz, 4.4, 1.6, 4.0, 0.7, [0.85, 0.62, 0.38]);
  const fx = 234, fz = 106, fy = heightAt(fx, fz);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    geo.sphere(fx + Math.sin(a) * 1.1, fy + 0.25, fz + Math.cos(a) * 1.1, 0.38, 0.3, 0.38, STONE, 6, 4);
  }
  geo.cone(fx, fy + 0.2, fz, 0.65, 1.5, 7, [1.7, 0.85, 0.25]);
  geo.cone(fx, fy + 0.5, fz, 0.38, 1.1, 7, [1.8, 1.35, 0.45]);
  glow.sphere(fx, fy + 1.0, fz, 2.2, 2.2, 2.2, [1.0, 0.65, 0.30, 0.20], 8, 5);

  // Outlet stream ribbon from Mirrorlake south to the sea, under the bridge.
  const streamPath = [[58, 196], [70, 232], [86, 272], [76, 314], [66, 356], [62, 392]];
  for (let i = 0; i < streamPath.length - 1; i++) {
    const [ax, az] = streamPath[i], [bx, bz] = streamPath[i + 1];
    const steps = 10;
    for (let s = 0; s < steps; s++) {
      const x0 = ax + (bx - ax) * (s / steps), z0 = az + (bz - az) * (s / steps);
      const x1 = ax + (bx - ax) * ((s + 1) / steps), z1 = az + (bz - az) * ((s + 1) / steps);
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len, w = 3.6;
      const y0 = Math.max(heightAt(x0, z0), -0.4) + 0.32;
      const y1 = Math.max(heightAt(x1, z1), -0.4) + 0.32;
      geo.quad([x0 + nx * w, y0, z0 + nz * w], [x0 - nx * w, y0, z0 - nz * w],
        [x1 - nx * w, y1, z1 - nz * w], [x1 + nx * w, y1, z1 + nz * w],
        s % 2 ? [0.28, 0.78, 0.86] : [0.36, 0.84, 0.90]);
    }
  }
  // Mirrorlake waterfall: cliff rocks + translucent cascade + foam.
  const wx = 58, wz = 140;
  for (let i = 0; i < 8; i++) {
    const rx = wx - 14 + i * 4 + rng() * 2, rz = wz - 3 + rng() * 5;
    const s = 2.6 + rng() * 2.6;
    geo.sphere(rx, heightAt(rx, rz) + s * 0.2, rz, s, s * 0.95, s * 0.8,
      mixColor([0.48, 0.50, 0.54], [0.66, 0.66, 0.64], rng()), 7, 5, rng() * 3);
  }
  const topY = heightAt(wx, wz - 8) + 1.5;
  const cascade = new Geo();
  for (let sIdx = 0; sIdx < 5; sIdx++) {
    const off = -3.2 + sIdx * 1.6;
    cascade.quad(
      [wx + off - 0.7, topY, wz - 6], [wx + off + 0.7, topY, wz - 6],
      [wx + off + 0.95, 0.6, wz + 7], [wx + off - 0.95, 0.6, wz + 7],
      [0.82, 0.95, 1.05, 0.55]);
  }
  cascade.disc(wx, 0.72, wz + 9, 6.5, [0.95, 1.0, 1.0, 0.5], 16);
  glow.append(cascade);
  // Wooden bridge over the lake outlet stream on the Mirrorlake Road.
  const bx = 88, bz = 238, byaw = Math.atan2(0.75, 0.66);
  for (let i = 0; i < 9; i++) {
    const t = (i / 8 - 0.5) * 17;
    const px = bx + Math.sin(byaw) * t, pz = bz + Math.cos(byaw) * t;
    const arch = 2.6 - Math.abs(t) * 0.16;
    geo.box(px, Math.max(heightAt(px, pz), 0.4) + arch, pz, 4.6, 0.32, 2.0, byaw, i % 2 ? WOOD : shade(WOOD, 1.14));
    for (const s of [-1, 1]) {
      const rx = px + Math.cos(byaw) * s * 2.1, rz = pz - Math.sin(byaw) * s * 2.1;
      geo.box(rx, Math.max(heightAt(px, pz), 0.4) + arch + 0.85, rz, 0.18, 1.1, 0.18, byaw, WOOD_DARK);
    }
  }
  for (const s of [-1, 1]) {
    const a = [bx + Math.sin(byaw) * -8 + Math.cos(byaw) * s * 2.1, 0, bz + Math.cos(byaw) * -8 - Math.sin(byaw) * s * 2.1];
    const b = [bx + Math.sin(byaw) * 8 + Math.cos(byaw) * s * 2.1, 0, bz + Math.cos(byaw) * 8 - Math.sin(byaw) * s * 2.1];
    a[1] = Math.max(heightAt(bx, bz), 0.4) + 2.9; b[1] = a[1];
    geo.beam(a, b, 0.2, WOOD_DARK);
  }
}

function buildVolcanoDetails(geo, glow) {
  // Glowing lava river down the south-east face, facing the village.
  const path = [[-235, -275], [-222, -258], [-208, -240], [-194, -224], [-182, -210]];
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1];
    const steps = 7;
    for (let s = 0; s < steps; s++) {
      const t0 = s / steps, t1 = (s + 1) / steps;
      const x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0;
      const x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len, w = 3.4 - t0 * 1.2;
      const y0 = heightAt(x0, z0) + 0.35, y1 = heightAt(x1, z1) + 0.35;
      geo.quad([x0 + nx * w, y0, z0 + nz * w], [x0 - nx * w, y0, z0 - nz * w],
        [x1 - nx * w, y1, z1 - nz * w], [x1 + nx * w, y1, z1 + nz * w],
        [1.75, 0.62, 0.14]);
      geo.quad([x0 + nx * w * 0.45, y0 + 0.08, z0 + nz * w * 0.45],
        [x0 - nx * w * 0.45, y0 + 0.08, z0 - nz * w * 0.45],
        [x1 - nx * w * 0.45, y1 + 0.08, z1 - nz * w * 0.45],
        [x1 + nx * w * 0.45, y1 + 0.08, z1 + nz * w * 0.45],
        [1.9, 1.15, 0.30]);
    }
  }
  const craterY = heightAt(-235, -275);
  geo.disc(-235, craterY + 0.6, -275, 13, [1.85, 0.70, 0.16], 18);
  geo.disc(-235, craterY + 0.75, -275, 7.5, [1.95, 1.25, 0.35], 16);
  glow.sphere(-235, craterY + 4, -275, 16, 7, 16, [1.0, 0.55, 0.22, 0.13], 10, 6);
}

// Dirt road ribbons following every route polyline, draped over terrain.
function buildRoads(geo) {
  for (const route of ROUTES) {
    const pts = route.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const length = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(2, Math.round(length / 4.5));
      const dx = (bx - ax) / length, dz = (bz - az) / length;
      const nx = -dz, nz = dx;
      for (let s = 0; s < steps; s++) {
        const t0 = s / steps, t1 = (s + 1) / steps;
        const x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0;
        const x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
        if (heightAt(x0, z0) < 0.3 || heightAt(x1, z1) < 0.3) continue; // pier/bridge spans water
        const w = 2.9;
        const dirt = (s % 2) ? [0.80, 0.64, 0.42] : [0.76, 0.60, 0.39];
        const corner = (x, z, side) => [x + nx * w * side, heightAt(x + nx * w * side, z + nz * w * side) + 0.14, z + nz * w * side];
        geo.quad(corner(x0, z0, 1), corner(x0, z0, -1), corner(x1, z1, -1), corner(x1, z1, 1), dirt);
        // Pale centre line dashes so the route reads from far away.
        if (s % 2 === 0) {
          const cw = 0.32;
          const cc = (x, z, side) => [x + nx * cw * side, heightAt(x, z) + 0.22, z + nz * cw * side];
          geo.quad(cc(x0, z0, 1), cc(x0, z0, -1), cc(x1, z1, -1), cc(x1, z1, 1), [0.97, 0.90, 0.70]);
        }
      }
    }
  }
  // Signposts at the village crossroads pointing to each landmark.
  const sx = -34, sz = 38, sy = heightAt(sx, sz);
  const post = new Geo();
  post.cylinder(sx, sy + 2.0, sz, 0.16, 0.14, 4.0, 6, WOOD_DARK);
  const signs = [
    [Math.atan2(-0.85, 0.5), [0.25, 0.62, 0.70]],
    [Math.atan2(-0.9, -0.35), [0.88, 0.30, 0.24]],
    [Math.atan2(0.85, -0.45), [0.95, 0.75, 0.30]],
    [Math.atan2(0.75, -0.7), [0.55, 0.70, 0.95]],
  ];
  signs.forEach(([yaw, c], i) => {
    const y = sy + 3.6 - i * 0.62;
    post.box(sx + Math.sin(yaw) * 1.15, y, sz + Math.cos(yaw) * 1.15, 0.16, 0.5, 2.5, yaw, c);
  });
  geo.append(post);
}

// ---------- dynamic scenery ----------
const CLOUD_SPOTS = [];
{
  const rng = mulberry32(4242);
  for (let i = 0; i < 18; i++) {
    CLOUD_SPOTS.push({
      x: (rng() * 2 - 1) * 420, z: (rng() * 2 - 1) * 400,
      y: 96 + rng() * 42, s: 13 + rng() * 17, speed: 1.1 + rng() * 1.4, seed: rng() * 10,
    });
  }
}
export function buildClouds(time) {
  const geo = new Geo();
  for (const cloud of CLOUD_SPOTS) {
    let x = cloud.x + time * cloud.speed;
    x = ((x + 470) % 940) - 470;
    const y = cloud.y + Math.sin(time * 0.11 + cloud.seed) * 1.6;
    // Overbright vertex colour: cloud undersides get little hemisphere
    // light, so plain white would render as dull grey against the sky.
    const white = [1.38, 1.36, 1.33, 0.92];
    geo.sphere(x, y, cloud.z, cloud.s, cloud.s * 0.34, cloud.s * 0.62, white, 9, 5);
    geo.sphere(x + cloud.s * 0.55, y + cloud.s * 0.12, cloud.z + cloud.s * 0.18,
      cloud.s * 0.62, cloud.s * 0.30, cloud.s * 0.48, white, 8, 5);
    geo.sphere(x - cloud.s * 0.58, y + cloud.s * 0.06, cloud.z - cloud.s * 0.14,
      cloud.s * 0.55, cloud.s * 0.27, cloud.s * 0.44, shade(white, 0.96), 8, 5);
  }
  return geo.build();
}

export function buildVolcanoSmoke(time) {
  const geo = new Geo();
  const craterY = heightAt(-235, -275);
  for (let i = 0; i < 26; i++) {
    const phase = ((time * 0.055 + i / 26) % 1);
    const y = craterY + 3 + phase * 58;
    const drift = phase * phase * 46;
    const x = -235 + drift + Math.sin(i * 7.3 + time * 0.4) * (2 + phase * 7);
    const z = -275 + phase * 12 + Math.cos(i * 5.1) * (2 + phase * 6);
    const r = 3.5 + phase * 13;
    const grey = 0.62 + phase * 0.30;
    geo.sphere(x, y, z, r, r * 0.62, r, [grey, grey, grey + 0.03, 0.42 * (1 - phase * 0.75)], 8, 5);
  }
  return geo.build();
}

export function buildBirds(time) {
  const geo = new Geo();
  const flocks = [
    { cx: -270, cz: -30, r: 55, y: 46, speed: 0.11, n: 7 },
    { cx: -40, cz: 10, r: 70, y: 54, speed: -0.08, n: 6 },
    { cx: 60, cz: 165, r: 48, y: 40, speed: 0.13, n: 5 },
  ];
  for (const flock of flocks) {
    for (let i = 0; i < flock.n; i++) {
      const a = time * flock.speed + (i / flock.n) * Math.PI * 2;
      const x = flock.cx + Math.sin(a) * flock.r;
      const z = flock.cz + Math.cos(a) * flock.r;
      const y = flock.y + Math.sin(time * 0.9 + i * 1.7) * 2.2;
      const heading = a + (flock.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
      const fx = Math.sin(heading), fz = Math.cos(heading);
      const rx = Math.cos(heading), rz = -Math.sin(heading);
      const flap = Math.sin(time * 9 + i * 2.1) * 0.55;
      const nose = [x + fx * 0.9, y, z + fz * 0.9];
      const tail = [x - fx * 0.9, y + 0.08, z - fz * 0.9];
      const wingL = [x + rx * 1.7, y + flap, z + rz * 1.7];
      const wingR = [x - rx * 1.7, y + flap, z - rz * 1.7];
      const birdColor = [0.16, 0.18, 0.24];
      geo.tri(nose, tail, wingL, birdColor);
      geo.tri(tail, nose, wingR, birdColor);
    }
  }
  return geo.build();
}

// Build all static prop buffers once: solid, blob shadows, glows/waterfalls.
export function buildProps() {
  const rng = mulberry32(20261224);
  const solid = new Geo();
  const shadow = new Geo();
  const glow = new Geo();
  buildRoads(solid);
  scatterVegetation(solid, shadow, rng);
  buildVillage(solid, shadow, glow, rng);
  buildLighthouse(solid, shadow, glow);
  buildWindmill(solid, shadow, glow);
  buildPort(solid, shadow, glow, rng);
  buildShrine(solid, shadow, glow);
  buildOasisAndLake(solid, shadow, glow, rng);
  buildVolcanoDetails(solid, glow);
  return { solid: solid.build(), shadow: shadow.build(), glow: glow.build() };
}
