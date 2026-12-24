// Solmere Vale - analytic island terrain: height, biome colour, meshes.
// heightAt(x,z) is deterministic and cheap, so physics, props and maps agree.

import { WORLD } from "./config.js";
import { Geo, mixColor } from "./renderer.js";

function hash2(ix, iz) {
  let n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function valueNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

export function fbm(x, z, octaves = 4) {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, z * freq);
    norm += amp; amp *= 0.5; freq *= 2.03;
  }
  return sum / norm; // 0..1
}

function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function smoothstep(a, b, v) {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function lerp(a, b, t) { return a + (b - a) * t; }
function gauss(x, z, cx, cz, sigma) {
  const dx = x - cx, dz = z - cz;
  return Math.exp(-(dx * dx + dz * dz) / (2 * sigma * sigma));
}
function distToSegment(x, z, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az;
  const t = clamp01(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz));
  const dx = x - (ax + vx * t), dz = z - (az + vz * t);
  return Math.sqrt(dx * dx + dz * dz);
}

// Flattened pads where buildings and viewpoints sit.
const PADS = [
  { x: -40, z: 30, r: 74, h: 6.5 },    // Emberwick Village
  { x: -190, z: 95, r: 52, h: 3.2 },   // Saltwharf Port
  { x: -292, z: -42, r: 34, h: 9.0 },  // Gullspire cape
  { x: 70, z: -35, r: 30, h: 16.5 },   // Goldcrest windmill hill
  { x: 245, z: 115, r: 38, h: 4.2 },   // oasis
  { x: 245, z: 115, r: 16, h: 3.3 },   // oasis pond basin
  { x: 58, z: 178, r: 48, h: -1.9 },   // Mirrorlake bed below its surface
  { x: 168, z: -222, r: 78, h: 50.0 }, // Frostmere shoulder (wide, gentle)
  { x: 178, z: -228, r: 34, h: 44.0 }, // Frostmere shrine platform
  { x: 235, z: -95, r: 48, h: 10.0 },  // Crystal Grove
  { x: -168, z: -206, r: 30, h: 20.0 },// Ashveil lookout
];

export function heightAt(x, z) {
  // Island mask: elliptical falloff into the sea.
  const d = Math.sqrt((x / 395) ** 2 + (z / 372) ** 2);
  const land = smoothstep(1.08, 0.70, d);
  const hills = fbm(x * 0.008 + 13.7, z * 0.008 + 4.2, 4);
  const detail = fbm(x * 0.035 + 40.0, z * 0.035 + 9.0, 3);
  let h = -8 + land * (11 + hills * 15 + detail * 2.4);

  // Named mountains and hills.
  h += 92 * gauss(x, z, -235, -275, 98);   // Mount Ashveil volcano
  h += 86 * gauss(x, z, 205, -265, 92);    // Frostmere Peak
  h += 15 * gauss(x, z, 70, -35, 58);      // Goldcrest hill
  h += 10 * gauss(x, z, 34, 108, 62);      // viewpoint hill south-east of village
  h += 13 * gauss(x, z, -298, -44, 58);    // lighthouse cape reaching into the sea
  h += 12 * gauss(x, z, 58, 128, 46);      // waterfall cliff north of Mirrorlake
  h -= 15 * gauss(x, z, -235, -275, 24);   // volcano crater dip

  // Saffron Dunes: rippled sand ridges in the south-east.
  const duneMask = smoothstep(120, 210, x) * smoothstep(-30, 70, z) * land;
  h += duneMask * (4.5 + 3.2 * Math.sin(x * 0.055 + z * 0.028 + fbm(x * 0.02, z * 0.02, 2) * 5));

  // Mirrorlake basin and its outlet stream running south to the sea.
  h -= 13 * gauss(x, z, 58, 178, 56);
  const stream = Math.min(
    distToSegment(x, z, 58, 205, 86, 272),
    distToSegment(x, z, 86, 272, 66, 356));
  h = lerp(h, -2.2, smoothstep(16, 5, stream) * 0.97);

  // Saltwharf bay: carve an inlet west of the port so the pier, moored
  // boats and sailboat actually sit in water instead of inside the hill.
  // The port pad below re-flattens the quay and houses above the shore.
  h -= 16 * gauss(x, z, -252, 128, 58);
  h -= 7 * gauss(x, z, -222, 110, 40);

  // Flatten building pads.
  for (const pad of PADS) {
    const dist = Math.hypot(x - pad.x, z - pad.z);
    if (dist < pad.r) h = lerp(h, pad.h, smoothstep(pad.r, pad.r * 0.42, dist) * 0.94);
  }
  return h;
}

export function normalAt(x, z) {
  const e = 1.6;
  const hx = heightAt(x + e, z) - heightAt(x - e, z);
  const hz = heightAt(x, z + e) - heightAt(x, z - e);
  const inv = 1 / Math.hypot(hx, 2 * e, hz);
  return [-hx * inv, 2 * e * inv, -hz * inv];
}

export function isWater(x, z) { return heightAt(x, z) < WORLD.waterLevel - 0.4; }

export function biomeAt(x, z) {
  const h = heightAt(x, z);
  if (h < -0.5) return "Open Sea";
  const near = (cx, cz, r) => Math.hypot(x - cx, z - cz) < r;
  if (near(-40, 30, 62)) return "Emberwick Village";
  if (near(-190, 95, 46)) return "Saltwharf Port";
  if (near(-292, -42, 44)) return "Gullspire Cape";
  if (near(235, -95, 58)) return "Crystal Grove";
  if (near(58, 178, 62)) return "Mirrorlake";
  if (h > 30 && x > 60) return "Frostmere Heights";
  if (h > 24 && x < -90) return "Ashveil Slopes";
  if (x > 150 && z > 10) return "Saffron Dunes";
  if (h < 2.0) return "Sandy Coast";
  if (fbm(x * 0.012 + 71, z * 0.012 + 3, 3) > 0.56) return "Pinewood";
  return "Emerald Meadow";
}

// Vertex colour for a terrain point; also used to paint the minimap.
export function colorAt(x, z, h = heightAt(x, z)) {
  const n = fbm(x * 0.03 + 5, z * 0.03 + 21, 3);
  const nBig = fbm(x * 0.009 + 31, z * 0.009 + 8, 3);
  const slope = 1 - normalAt(x, z)[1];

  const sand = [0.96, 0.85, 0.57];
  const seaFloor = [0.36, 0.66, 0.60];
  let col;
  if (h < 0.4) {
    col = mixColor(seaFloor, sand, smoothstep(-6, 0.4, h));
  } else {
    const grass = mixColor([0.24, 0.62, 0.26], [0.50, 0.82, 0.30], n);
    const meadow = mixColor(grass, [0.72, 0.82, 0.34], smoothstep(0.55, 0.85, nBig) * 0.55);
    const forestFloor = [0.16, 0.44, 0.24];
    col = mixColor(meadow, forestFloor, smoothstep(0.56, 0.72, fbm(x * 0.012 + 71, z * 0.012 + 3, 3)) * 0.7);
    col = mixColor(sand, col, smoothstep(0.5, 2.6, h)); // beach band
  }

  // Desert blend in the south-east.
  const desert = smoothstep(125, 205, x) * smoothstep(-25, 65, z);
  if (desert > 0 && h > 0.4) {
    const dune = mixColor([0.95, 0.68, 0.34], [0.99, 0.80, 0.46], n);
    col = mixColor(col, dune, desert * smoothstep(0.6, 2.2, h));
  }
  // Oasis green ring.
  const oasis = gauss(x, z, 245, 115, 30);
  if (oasis > 0.25 && h > 0.4) col = mixColor(col, [0.30, 0.72, 0.34], (oasis - 0.25) * 1.1);
  // Crystal grove lavender tint.
  const grove = gauss(x, z, 235, -95, 52);
  if (grove > 0.2) col = mixColor(col, [0.55, 0.48, 0.78], (grove - 0.2) * 0.55);
  // Wheat-gold field patches near the windmill and village.
  const wheat = Math.max(gauss(x, z, 96, -8, 34), gauss(x, z, -6, 66, 30));
  if (wheat > 0.35 && h > 2) col = mixColor(col, [0.92, 0.76, 0.32], (wheat - 0.35) * 1.2);

  // Rock on steep slopes, ash on the volcano, snow on Frostmere.
  const rock = mixColor([0.48, 0.44, 0.42], [0.62, 0.58, 0.54], n);
  col = mixColor(col, rock, smoothstep(0.18, 0.42, slope) * 0.85);
  const ash = gauss(x, z, -235, -275, 105);
  if (ash > 0.18) col = mixColor(col, [0.30, 0.27, 0.28], smoothstep(0.18, 0.75, ash) * smoothstep(14, 34, h));
  const snowLine = 40 + n * 7;
  // Blue-tinted snow below pure white so sunlit slopes keep shape and do
  // not blow out to a featureless white sheet in screenshots.
  if (x > 40) col = mixColor(col, [0.78, 0.86, 0.97], smoothstep(snowLine, snowLine + 9, h));
  if (x <= 40 && h > 74) col = mixColor(col, [0.80, 0.84, 0.92], smoothstep(74, 86, h) * 0.7);
  return col;
}

export function buildTerrainMesh() {
  const geo = new Geo();
  const N = 176, half = WORLD.halfSize, step = (half * 2) / N;
  const heights = new Float32Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++)
      heights[j * (N + 1) + i] = heightAt(-half + i * step, -half + j * step);

  const vert = (i, j) => {
    const x = -half + i * step, z = -half + j * step;
    const h = heights[j * (N + 1) + i];
    return { p: [x, h, z], c: colorAt(x, z, h), n: normalAt(x, z) };
  };
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1);
      geo.triV(a, d, b);
      geo.triV(b, d, c);
    }
  }
  return geo.build();
}

export function buildWaterMesh() {
  const geo = new Geo();
  const N = 56, half = WORLD.halfSize, step = (half * 2) / N;
  const y = WORLD.waterLevel;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x0 = -half + i * step, z0 = -half + j * step;
      const corners = [[x0, z0], [x0 + step, z0], [x0 + step, z0 + step], [x0, z0 + step]];
      const cols = corners.map(([x, z]) => {
        const depth = clamp01(-heightAt(x, z) / 7);
        const c = mixColor([0.35, 0.88, 0.84], [0.06, 0.45, 0.72], depth);
        return [c[0], c[1], c[2], 0.78];
      });
      const v = corners.map(([x, z], k) => ({ p: [x, y, z], c: cols[k], n: [0, 1, 0] }));
      geo.triV(v[0], v[3], v[1]);
      geo.triV(v[1], v[3], v[2]);
    }
  }
  // Mirrorlake surface sits a touch above sea level inside its basin.
  const lake = new Geo();
  lake.disc(58, 0.55, 178, 34, [0.30, 0.80, 0.86, 0.82], 28);
  geo.append(lake);
  return geo.build();
}
