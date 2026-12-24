// Solmere Vale - dynamic character meshes rebuilt each frame:
// the player traveller, the sail-driven windcart, and village NPCs.

import { Geo, shade } from "./renderer.js";

const SKIN = [0.96, 0.76, 0.58];
const HAIR = [0.30, 0.18, 0.10];

// Local frame helper: forward is +Z rotated by yaw, right is +X rotated.
function frame(x, y, z, yaw) {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  return {
    point(lx, ly, lz) {
      return [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
    },
    yaw,
  };
}

// Player traveller with swinging limbs. pose: {speed, phase, airborne, swimming, lanternOn}
export function buildCharacterMesh(x, y, z, yaw, pose) {
  const geo = new Geo();
  const f = frame(x, y, z, yaw);
  const swing = Math.sin(pose.phase) * Math.min(1, pose.speed / 6) * 0.75;
  const bob = Math.abs(Math.sin(pose.phase)) * 0.09 * Math.min(1, pose.speed / 6);
  const sink = pose.swimming ? -0.85 : 0;
  const base = bob + sink;

  const tunic = [0.10, 0.55, 0.58];
  const trousers = [0.32, 0.26, 0.38];
  const boots = [0.36, 0.22, 0.12];

  // Legs swing from the hip; knees stay simple boxes for a chunky low-poly look.
  for (const sideSign of [-1, 1]) {
    const legSwing = pose.airborne ? 0.55 * sideSign : swing * sideSign;
    const hip = f.point(sideSign * 0.17, 0.92 + base, 0);
    const foot = f.point(sideSign * 0.17, 0.10 + base + Math.max(0, legSwing) * 0.25,
      Math.sin(legSwing) * 0.62);
    geo.beam(hip, foot, 0.27, trousers);
    const toe = f.point(sideSign * 0.17, 0.08 + base + Math.max(0, legSwing) * 0.25,
      Math.sin(legSwing) * 0.62 + 0.24);
    geo.beam(foot, toe, 0.24, boots);
  }
  // Torso, belt and satchel strap.
  const torsoC = f.point(0, 1.32 + base, 0);
  geo.box(torsoC[0], torsoC[1], torsoC[2], 0.72, 0.86, 0.44, yaw, tunic);
  const beltC = f.point(0, 0.98 + base, 0);
  geo.box(beltC[0], beltC[1], beltC[2], 0.76, 0.18, 0.48, yaw, [0.45, 0.28, 0.14]);
  const buckle = f.point(0, 0.98 + base, 0.26);
  geo.box(buckle[0], buckle[1], buckle[2], 0.20, 0.16, 0.06, yaw, [1.35, 1.05, 0.35]);
  // Backpack with a rolled bedroll on top.
  const pack = f.point(0, 1.38 + base, -0.42);
  geo.box(pack[0], pack[1], pack[2], 0.62, 0.78, 0.34, yaw, [0.72, 0.42, 0.20]);
  const roll = f.point(0, 1.88 + base, -0.42);
  geo.wheel(roll[0], roll[1], roll[2], 0.17, 0.66, 8, [0.85, 0.35, 0.30], yaw, 0);
  // Orange scarf ring and tail.
  const scarf = f.point(0, 1.80 + base, 0);
  geo.cylinder(scarf[0], scarf[1], scarf[2], 0.30, 0.34, 0.24, 9, [0.95, 0.52, 0.16]);
  const scarfTail = f.point(0.22, 1.52 + base, -0.30);
  geo.box(scarfTail[0], scarfTail[1], scarfTail[2], 0.24, 0.55, 0.08, yaw, [0.92, 0.46, 0.14], 0.25);

  // Arms swing opposite the legs; right hand carries the lantern.
  for (const sideSign of [-1, 1]) {
    const armSwing = pose.airborne ? -0.9 : -swing * sideSign * 0.85;
    const shoulder = f.point(sideSign * 0.46, 1.66 + base, 0);
    const hand = f.point(sideSign * 0.54, 0.98 + base + Math.max(0, -armSwing) * 0.18,
      Math.sin(armSwing) * 0.55 + (sideSign > 0 ? 0.16 : 0));
    geo.beam(shoulder, hand, 0.24, shade(tunic, 0.92));
    geo.sphere(hand[0], hand[1], hand[2], 0.14, 0.14, 0.14, SKIN, 7, 5);
    if (sideSign > 0) {
      const lamp = [hand[0], hand[1] - 0.34, hand[2]];
      geo.beam(hand, [lamp[0], lamp[1] + 0.22, lamp[2]], 0.06, [0.25, 0.25, 0.28]);
      geo.box(lamp[0], lamp[1], lamp[2], 0.30, 0.38, 0.30, yaw,
        pose.lanternOn ? [1.75, 1.30, 0.50] : [0.55, 0.50, 0.42]);
      geo.cone(lamp[0], lamp[1] + 0.19, lamp[2], 0.27, 0.22, 4, [0.25, 0.25, 0.28], yaw + Math.PI / 4);
    }
  }
  // Head, hair, wide-brim traveller hat with a feather.
  const head = f.point(0, 2.06 + base, 0);
  geo.sphere(head[0], head[1], head[2], 0.31, 0.34, 0.31, SKIN, 9, 6);
  const hair = f.point(0, 2.16 + base, -0.07);
  geo.sphere(hair[0], hair[1], hair[2], 0.33, 0.30, 0.33, HAIR, 9, 5);
  const brim = f.point(0, 2.30 + base, 0);
  geo.cylinder(brim[0], brim[1], brim[2], 0.56, 0.56, 0.07, 12, [0.78, 0.58, 0.30]);
  const crown = f.point(0, 2.47 + base, 0);
  geo.cylinder(crown[0], crown[1], crown[2], 0.34, 0.28, 0.34, 10, [0.85, 0.65, 0.34]);
  const band = f.point(0, 2.34 + base, 0);
  geo.cylinder(band[0], band[1], band[2], 0.36, 0.36, 0.12, 10, [0.10, 0.55, 0.58]);
  const featherBase = f.point(0.34, 2.42 + base, -0.05);
  const featherTip = f.point(0.62, 2.95 + base, -0.28);
  geo.beam(featherBase, featherTip, 0.09, [0.25, 0.85, 0.75]);
  return geo.build();
}

// Sail-driven windcart: wooden hull on four spoked wheels with a cream sail.
// steer: -1..1 front wheel angle, spin: wheel rotation, sailBillow: 0..1
export function buildWindcartMesh(x, y, z, yaw, steer, spin, sailBillow, pitch = 0) {
  const geo = new Geo();
  const f = frame(x, y, z, yaw);
  const hull = [0.62, 0.38, 0.20];
  const trim = [0.10, 0.55, 0.58];

  // Hull: tapered bed, side rails, pointed prow, bench seat.
  const bed = f.point(0, 0.78, -0.1);
  geo.box(bed[0], bed[1], bed[2], 1.9, 0.42, 3.6, yaw, hull, pitch);
  for (const sideSign of [-1, 1]) {
    const rail = f.point(sideSign * 0.92, 1.22, -0.1);
    geo.box(rail[0], rail[1], rail[2], 0.16, 0.55, 3.6, yaw, trim, pitch);
  }
  const prowBase = f.point(0, 0.95, 1.7);
  const prowTip = f.point(0, 1.35, 2.75);
  geo.beam(prowBase, prowTip, 0.55, shade(hull, 1.08));
  const prowLamp = f.point(0, 1.55, 2.62);
  geo.box(prowLamp[0], prowLamp[1], prowLamp[2], 0.34, 0.42, 0.34, yaw, [1.65, 1.25, 0.50]);
  const bench = f.point(0, 1.18, -1.05);
  geo.box(bench[0], bench[1], bench[2], 1.6, 0.18, 0.7, yaw, [0.78, 0.55, 0.32]);
  const benchBack = f.point(0, 1.55, -1.42);
  geo.box(benchBack[0], benchBack[1], benchBack[2], 1.6, 0.75, 0.16, yaw, [0.78, 0.55, 0.32], -0.15);
  // Cargo crates and a grain sack behind the bench.
  const crate = f.point(-0.45, 1.35, -1.75);
  geo.box(crate[0], crate[1], crate[2], 0.8, 0.8, 0.8, yaw + 0.2, [0.75, 0.58, 0.36]);
  const sack = f.point(0.48, 1.30, -1.78);
  geo.sphere(sack[0], sack[1], sack[2], 0.42, 0.5, 0.42, [0.92, 0.80, 0.52], 8, 6);

  // Wheels with visible spokes so spin reads in motion and screenshots.
  const wheelSpots = [
    { lx: -1.02, lz: 1.25, r: 0.52, front: true }, { lx: 1.02, lz: 1.25, r: 0.52, front: true },
    { lx: -1.05, lz: -1.30, r: 0.66, front: false }, { lx: 1.05, lz: -1.30, r: 0.66, front: false },
  ];
  for (const spot of wheelSpots) {
    const c = f.point(spot.lx, spot.r, spot.lz);
    const wheelYaw = yaw + (spot.front ? steer * 0.5 : 0);
    geo.wheel(c[0], c[1], c[2], spot.r, 0.22, 12, [0.30, 0.20, 0.12], wheelYaw, spin);
    geo.wheel(c[0], c[1], c[2], spot.r * 0.38, 0.30, 8, [0.85, 0.62, 0.30], wheelYaw, spin);
    // Spokes in the wheel plane.
    const wf = frame(c[0], c[1], c[2], wheelYaw);
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const a = spin + (sIdx * Math.PI) / 3;
      const p1 = wf.point(0, Math.sin(a) * spot.r * 0.92, Math.cos(a) * spot.r * 0.92);
      const p2 = wf.point(0, -Math.sin(a) * spot.r * 0.92, -Math.cos(a) * spot.r * 0.92);
      geo.beam(p1, p2, 0.09, [0.80, 0.60, 0.34]);
    }
    // Axle strut to the hull.
    const inner = f.point(spot.lx * 0.55, 0.72, spot.lz);
    geo.beam(inner, c, 0.14, [0.36, 0.24, 0.14]);
  }

  // Mast, boom and billowing sail with a teal stripe and sun emblem.
  const mastBase = f.point(0, 0.95, 0.55);
  const mastTop = f.point(0, 5.1, 0.55);
  geo.beam(mastBase, mastTop, 0.17, [0.42, 0.28, 0.15]);
  const boomEnd = f.point(0, 1.75, -1.85);
  geo.beam(f.point(0, 1.62, 0.55), boomEnd, 0.13, [0.42, 0.28, 0.15]);
  const billow = 0.25 + sailBillow * 0.55;
  const sailTop = f.point(0, 4.92, 0.55);
  const sailFoot = f.point(0, 1.78, 0.55);
  const sailClew = f.point(billow * 0.4, 1.92, -1.78);
  const sailMid = f.point(billow, 3.3, -0.62);
  const sailColor = [0.99, 0.95, 0.85];
  geo.tri(sailTop, sailFoot, sailMid, sailColor);
  geo.tri(sailTop, sailMid, sailClew, shade(sailColor, 0.96));
  geo.tri(sailFoot, sailClew, sailMid, shade(sailColor, 0.92));
  geo.tri(sailFoot, sailTop, sailMid, shade(sailColor, 0.88)); // back face
  geo.tri(sailMid, sailTop, sailClew, shade(sailColor, 0.85));
  // Teal stripe across the sail.
  const stripeA = f.point(billow * 0.55, 2.45, -0.05);
  const stripeB = f.point(billow * 0.30, 2.55, -1.45);
  const stripeC = f.point(billow * 0.42, 3.05, -1.15);
  const stripeD = f.point(billow * 0.72, 2.95, -0.28);
  geo.quad(stripeA, stripeB, stripeC, stripeD, [0.10, 0.62, 0.65]);
  // Pennant flag at the masthead.
  const flagTip = f.point(0.85, 4.95, 0.30);
  geo.tri(mastTop, f.point(0, 4.62, 0.55), flagTip, [0.92, 0.42, 0.20]);
  geo.tri(f.point(0, 4.62, 0.55), mastTop, flagTip, [0.85, 0.36, 0.17]);
  // Steering tiller in front of the bench.
  geo.beam(f.point(0, 1.05, -0.45), f.point(0, 1.62, -0.95), 0.11, [0.42, 0.28, 0.15]);
  geo.wheel(...(() => { const p = f.point(0, 1.70, -0.98); return [p[0], p[1], p[2]]; })(),
    0.34, 0.09, 10, [0.55, 0.36, 0.20], yaw + Math.PI / 2, steer * 2.2);
  return geo.build();
}

// Seated driver pose used while riding the windcart.
export function buildDriverMesh(x, y, z, yaw, steer) {
  const geo = new Geo();
  const f = frame(x, y, z, yaw);
  const tunic = [0.10, 0.55, 0.58];
  for (const sideSign of [-1, 1]) {
    const hip = f.point(sideSign * 0.18, 0.25, 0.05);
    const knee = f.point(sideSign * 0.22, 0.22, 0.62);
    const foot = f.point(sideSign * 0.22, -0.55, 0.70);
    geo.beam(hip, knee, 0.27, [0.32, 0.26, 0.38]);
    geo.beam(knee, foot, 0.24, [0.36, 0.22, 0.12]);
    const shoulder = f.point(sideSign * 0.44, 1.02, 0);
    const hand = f.point(sideSign * 0.30, 0.72, 0.55 + steer * sideSign * 0.12);
    geo.beam(shoulder, hand, 0.24, shade(tunic, 0.92));
    geo.sphere(hand[0], hand[1], hand[2], 0.13, 0.13, 0.13, SKIN, 7, 5);
  }
  const torso = f.point(0, 0.68, 0);
  geo.box(torso[0], torso[1], torso[2], 0.72, 0.86, 0.44, yaw, tunic, -0.08);
  const scarf = f.point(0, 1.16, 0.02);
  geo.cylinder(scarf[0], scarf[1], scarf[2], 0.30, 0.34, 0.24, 9, [0.95, 0.52, 0.16]);
  const head = f.point(0, 1.44, 0.03);
  geo.sphere(head[0], head[1], head[2], 0.31, 0.34, 0.31, SKIN, 9, 6);
  const brim = f.point(0, 1.68, 0.03);
  geo.cylinder(brim[0], brim[1], brim[2], 0.56, 0.56, 0.07, 12, [0.78, 0.58, 0.30]);
  const crown = f.point(0, 1.85, 0.03);
  geo.cylinder(crown[0], crown[1], crown[2], 0.34, 0.28, 0.34, 10, [0.85, 0.65, 0.34]);
  const featherBase = f.point(0.34, 1.80, -0.02);
  const featherTip = f.point(0.62, 2.32, -0.25);
  geo.beam(featherBase, featherTip, 0.09, [0.25, 0.85, 0.75]);
  return geo.build();
}

// Villager NPC: dress cone or tunic, head, hat or bun, swinging arms.
export function buildVillagerMesh(x, y, z, yaw, color, phase, walking) {
  const geo = new Geo();
  const f = frame(x, y, z, yaw);
  const swing = walking ? Math.sin(phase) * 0.5 : Math.sin(phase * 0.4) * 0.06;
  const bob = walking ? Math.abs(Math.sin(phase)) * 0.06 : 0;
  // Long dress cone gives NPCs a silhouette distinct from the player.
  const dress = f.point(0, 0.72 + bob, 0);
  geo.cylinder(dress[0], dress[1], dress[2], 0.52, 0.30, 1.45, 10, color);
  const apron = f.point(0, 0.95 + bob, 0.34);
  geo.box(apron[0], apron[1], apron[2], 0.55, 0.85, 0.10, yaw, [0.97, 0.94, 0.86]);
  const chest = f.point(0, 1.52 + bob, 0);
  geo.box(chest[0], chest[1], chest[2], 0.60, 0.55, 0.40, yaw, shade(color, 1.08));
  for (const sideSign of [-1, 1]) {
    const shoulder = f.point(sideSign * 0.38, 1.70 + bob, 0);
    const hand = f.point(sideSign * 0.46, 1.05 + bob, Math.sin(swing * sideSign) * 0.4);
    geo.beam(shoulder, hand, 0.20, shade(color, 0.95));
    geo.sphere(hand[0], hand[1], hand[2], 0.12, 0.12, 0.12, SKIN, 7, 5);
    const foot = f.point(sideSign * 0.18, 0.08, Math.sin(-swing * sideSign) * 0.35);
    geo.box(foot[0], foot[1], foot[2], 0.20, 0.14, 0.34, yaw, [0.36, 0.22, 0.12]);
  }
  const head = f.point(0, 2.02 + bob, 0);
  geo.sphere(head[0], head[1], head[2], 0.29, 0.32, 0.29, SKIN, 9, 6);
  const hair = f.point(0, 2.14 + bob, -0.06);
  geo.sphere(hair[0], hair[1], hair[2], 0.31, 0.27, 0.31, HAIR, 9, 5);
  const bun = f.point(0, 2.34 + bob, -0.18);
  geo.sphere(bun[0], bun[1], bun[2], 0.16, 0.16, 0.16, HAIR, 7, 5);
  return geo.build();
}

// Elder with a staff and a floating gold quest marker.
export function buildElderMesh(x, y, z, yaw, time, showMarker) {
  const geo = new Geo();
  const base = buildVillagerMesh(x, y, z, yaw, [0.55, 0.30, 0.70], time * 0.8, false);
  // Merge the villager geometry, then add staff + marker.
  for (let i = 0; i < base.count; i++) {
    geo.pos.push(base.positions[i * 3], base.positions[i * 3 + 1], base.positions[i * 3 + 2]);
    geo.col.push(base.colors[i * 4], base.colors[i * 4 + 1], base.colors[i * 4 + 2], base.colors[i * 4 + 3]);
    geo.nor.push(base.normals[i * 3], base.normals[i * 3 + 1], base.normals[i * 3 + 2]);
  }
  const f = frame(x, y, z, yaw);
  const staffBottom = f.point(0.55, 0.05, 0.25);
  const staffTop = f.point(0.62, 2.55, 0.30);
  geo.beam(staffBottom, staffTop, 0.09, [0.42, 0.28, 0.15]);
  geo.crystal(staffTop[0], staffTop[1] + 0.28, staffTop[2], 0.17, 0.62, [0.45, 0.95, 1.4], time, 0);
  if (showMarker) {
    const my = y + 3.35 + Math.sin(time * 2.6) * 0.16;
    geo.crystal(x, my, z, 0.30, 1.05, [1.65, 1.25, 0.30], time * 1.8, 0);
  }
  return geo.build();
}
