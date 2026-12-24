// Solmere Vale - main loop: input, movement, windcart driving, NPCs,
// day cycle, camera, and deterministic screenshot poses via ?shot=.

import { WORLD, VILLAGERS, landmarkById } from "./config.js";
import { heightAt, biomeAt, buildTerrainMesh, buildWaterMesh } from "./terrain.js";
import { createRenderer, Geo, mixColor } from "./renderer.js";
import {
  buildProps, buildClouds, buildVolcanoSmoke, buildBirds,
  buildWindmillBlades, buildSailboat,
} from "./props.js";
import {
  buildCharacterMesh, buildWindcartMesh, buildDriverMesh,
  buildVillagerMesh, buildElderMesh,
} from "./character.js";
import {
  createQuestState, updateQuests, buildQuestBeam, buildSkyShards,
  addToast, showBanner, gainXp,
} from "./quests.js";
import { drawHud } from "./hud.js";
import {
  startAudio, playChime, playDiscover, playClick, playStep, playSplash,
  setMuted, isMuted,
} from "./audio.js";

const glCanvas = document.getElementById("gl");
const hudCanvas = document.getElementById("hud");
const hudCtx = hudCanvas.getContext("2d");
const fallback = document.getElementById("fallback");

let renderer;
try {
  renderer = createRenderer(glCanvas);
} catch (err) {
  fallback.textContent = "Solmere Vale needs WebGL. " + err.message;
  fallback.style.display = "flex";
  throw err;
}
fallback.style.display = "none";

// Static world geometry, built once.
const terrainMesh = buildTerrainMesh();
const waterMesh = buildWaterMesh();
const props = buildProps();

// ---------- game state ----------
const player = {
  x: WORLD.startPosition[0], z: WORLD.startPosition[1],
  y: 0, vy: 0, yaw: WORLD.startYaw, speed: 0, phase: 0,
  grounded: true, swimming: false,
};
player.y = heightAt(player.x, player.z);

const cart = {
  x: -18, z: 40, yaw: Math.atan2(-0.6, -0.8), speed: 0,
  steer: 0, spin: 0, pitch: 0,
};
const state = {
  quests: createQuestState(),
  camYaw: player.yaw, camPitch: 0.34, camDist: 13,
  health: 100, stamina: 100, riding: false,
  lanternOn: false, mapOpen: false, questLogOpen: false,
  biome: "Emberwick Village", prompt: null, speedKmh: 0,
  time: 0, dayTime: 0.36, // 0 dawn .. 0.5 noon .. 1 dusk, slow cycle
  stepTimer: 0, talkedTo: new Set(),
};

// NPC runtime positions derived from their patrol mode each frame.
function villagerPose(villager, time) {
  if (villager.mode === "elder") {
    return { x: villager.x, z: villager.z, yaw: Math.atan2(player.x - villager.x, player.z - villager.z), walking: false };
  }
  if (villager.mode === "villageLoop") {
    const a = time * 0.055 + villager.phase;
    const x = -40 + Math.sin(a) * 19, z = 30 + Math.cos(a) * 19;
    return { x, z, yaw: a + Math.PI / 2, walking: true };
  }
  if (villager.mode === "portRoad") {
    const t = (Math.sin(time * 0.045 + villager.phase) + 1) / 2;
    const x = -70 + (-176 + 70) * t, z = 48 + (90 - 48) * t;
    const dirSign = Math.cos(time * 0.045 + villager.phase) > 0 ? 1 : -1;
    return { x, z, yaw: Math.atan2(-106 * dirSign, 42 * dirSign), walking: true };
  }
  // windmill: small loop around the mill
  const a = time * 0.09 + villager.phase;
  return { x: 70 + Math.sin(a) * 13, z: -35 + Math.cos(a) * 13, yaw: a + Math.PI / 2, walking: true };
}

// ---------- screenshot poses ----------
// Deterministic framing so each capture shows map, character, route,
// landmark and quest at a glance.
function applyShotPose(shot) {
  const quests = state.quests;
  if (shot === "cover") {
    // Hill south-east of Emberwick looking north-west: village and roads in
    // the mid-ground, Gullspire Light left, smoking Ashveil on the horizon.
    player.x = 26; player.z = 102;
    player.yaw = Math.atan2(-0.66, -0.75);
    player.y = heightAt(player.x, player.z);
    cart.x = 31; cart.z = 97; cart.yaw = Math.atan2(-0.55, -0.84);
    state.camYaw = player.yaw; state.camPitch = 0.30; state.camDist = 15;
    state.dayTime = 0.34; state.lanternOn = true;
    quests.index = 1; // "Light the Gullspire" - gold beam on the lighthouse
    quests.completed = ["welcome"];
    quests.discovered = new Set(["emberwick", "goldcrest", "mirrorlake"]);
    quests.level = 3; quests.xp = 55; quests.xpForNext = 210;
    showBanner(quests, "Quest: Light the Gullspire",
      "Follow the Coastal Road west to the lighthouse", 0, 9999);
  } else if (shot === "map") {
    // Mid-route on the Coastal Road so the dashed quest route reads clearly
    // and the player arrow does not sit on top of the village label.
    player.x = -98; player.z = 60;
    player.yaw = Math.atan2(-0.85, 0.35);
    player.y = heightAt(player.x, player.z);
    cart.x = -90; cart.z = 54; cart.yaw = Math.atan2(-0.85, 0.35);
    state.camYaw = player.yaw; state.camPitch = 0.34; state.camDist = 14;
    state.dayTime = 0.36;
    state.mapOpen = true;
    quests.index = 1;
    quests.completed = ["welcome"];
    quests.discovered = new Set(["emberwick", "goldcrest", "saltwharf", "mirrorlake"]);
    quests.level = 3; quests.xp = 80; quests.xpForNext = 210;
  } else if (shot === "vehicle") {
    // Riding the windcart down the Coastal Road into Saltwharf Port:
    // pier, boats and crane ahead, Gullspire beyond the bay.
    state.riding = true;
    // On the Coastal Road just east of the port, heading due west: pier and
    // moored boats to the left, open sea ahead, Gullspire Light far right.
    cart.x = -184; cart.z = 92;
    cart.yaw = Math.atan2(-0.88, 0.38);
    cart.speed = 13; cart.steer = 0.25;
    player.x = cart.x; player.z = cart.z; player.yaw = cart.yaw;
    player.y = heightAt(cart.x, cart.z);
    // Cart in three-quarter view heading for the pier; camera looks west
    // so bay, boats and pier fill the left and Gullspire Light the right.
    state.camYaw = Math.atan2(-0.96, -0.10); state.camPitch = 0.20; state.camDist = 17;
    state.dayTime = 0.40; state.lanternOn = true;
    // Quest beam on the distant lighthouse, not a giant column at the port.
    quests.index = 1; // "Light the Gullspire", riding there by windcart
    quests.completed = ["welcome"];
    quests.discovered = new Set(["emberwick", "gullspire", "goldcrest", "saltwharf"]);
    quests.level = 4; quests.xp = 40; quests.xpForNext = 300;
    state.speedKmh = 47;
    state.prompt = "[E] Hop off the windcart";
  } else if (shot === "summit") {
    // Frostmere Shrine shoulder looking south-west across the whole vale:
    // crystal altar and gate beside the player, village and lake far below.
    // North-west of the altar looking south-east over the gate: crystal
    // altar and player in the foreground, snow shoulder falling away to
    // pine forest, Crystal Grove, dunes and the southern sea far below.
    player.x = 173; player.z = -232;
    player.yaw = Math.atan2(0.25, 0.97);
    player.y = heightAt(player.x, player.z);
    cart.x = 166; cart.z = -238; cart.yaw = Math.atan2(0.3, 0.95);
    // High drone-like angle so the vale beyond the shoulder plateau
    // (forest, grove, dunes, southern sea) enters the top of the frame.
    state.camYaw = player.yaw; state.camPitch = 0.48; state.camDist = 25;
    state.dayTime = 0.30; state.lanternOn = true;
    // Shrine just completed; the gold beam now marks distant Ashveil
    // instead of a giant column through the altar.
    quests.index = 7; // "Heart of Ashveil"
    quests.completed = ["welcome", "lighthouse", "delivery", "grain", "oasis", "crystals", "summit"];
    quests.discovered = new Set(["emberwick", "saltwharf", "gullspire", "goldcrest", "mirrorlake", "saffron", "crystalgrove", "frostmere"]);
    quests.shardsCollected = new Set(["shard-village", "shard-lake"]);
    quests.level = 7; quests.xp = 120; quests.xpForNext = 640;
    showBanner(quests, "Discovered: Frostmere Shrine",
      "The whole vale spreads out below the crystal altar", 0, 9999);
  }
}
const shotParam = new URLSearchParams(location.search).get("shot");
if (shotParam) applyShotPose(shotParam);
else {
  addToast(state.quests, "Welcome to Solmere Vale! Speak with Elder Maren.", 0, 7);
  addToast(state.quests, "Press M for the map, E to ride the windcart.", 0, 9);
}

// ---------- input ----------
const keys = new Set();
let dragging = false, lastMouseX = 0, lastMouseY = 0;

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  startAudio();
  if (keys.has(key)) return;
  keys.add(key);
  if (key === "m") { state.mapOpen = !state.mapOpen; state.questLogOpen = false; playClick(); }
  if (key === "q") { state.questLogOpen = !state.questLogOpen; state.mapOpen = false; playClick(); }
  if (key === "escape") { state.mapOpen = false; state.questLogOpen = false; }
  if (key === "f") {
    state.lanternOn = !state.lanternOn;
    addToast(state.quests, state.lanternOn ? "Lantern lit." : "Lantern doused.", state.time, 2.2);
    playClick();
  }
  if (key === "n") {
    addToast(state.quests, setMuted(!isMuted()) ? "Sound muted." : "Sound on.", state.time, 2.2);
  }
  if (key === "e") interact();
  if (key === " " && !state.riding && player.grounded) {
    player.vy = 7.6;
    player.grounded = false;
  }
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());

glCanvas.addEventListener("mousedown", (event) => {
  dragging = true; lastMouseX = event.clientX; lastMouseY = event.clientY;
  startAudio();
});
window.addEventListener("mouseup", () => { dragging = false; });
window.addEventListener("mousemove", (event) => {
  if (!dragging) return;
  const dx = event.clientX - lastMouseX, dy = event.clientY - lastMouseY;
  lastMouseX = event.clientX; lastMouseY = event.clientY;
  state.camYaw -= dx * 0.0052;
  state.camPitch = Math.max(0.04, Math.min(1.15, state.camPitch + dy * 0.0042));
});
window.addEventListener("wheel", (event) => {
  state.camDist = Math.max(6, Math.min(30, state.camDist + Math.sign(event.deltaY) * 1.6));
}, { passive: true });

function nearestVillager() {
  let best = null, bestDist = 6;
  for (const villager of VILLAGERS) {
    const pose = villagerPose(villager, state.time);
    const dist = Math.hypot(player.x - pose.x, player.z - pose.z);
    if (dist < bestDist) { bestDist = dist; best = { villager, pose }; }
  }
  return best;
}

function interact() {
  if (state.riding) {
    state.riding = false;
    player.x = cart.x + Math.cos(cart.yaw) * 2.4;
    player.z = cart.z - Math.sin(cart.yaw) * 2.4;
    player.y = Math.max(heightAt(player.x, player.z), 0);
    player.yaw = cart.yaw;
    cart.speed = 0;
    addToast(state.quests, "You hop off the windcart.", state.time, 2.5);
    playClick();
    return;
  }
  const cartDist = Math.hypot(player.x - cart.x, player.z - cart.z);
  if (cartDist < 6.5) {
    state.riding = true;
    player.x = cart.x; player.z = cart.z;
    addToast(state.quests, "Aboard the windcart! W/S drive, A/D steer, E hop off.", state.time, 4);
    playClick();
    return;
  }
  const near = nearestVillager();
  if (near) {
    addToast(state.quests, near.villager.line, state.time, 5.5);
    if (!state.talkedTo.has(near.villager.name)) {
      state.talkedTo.add(near.villager.name);
      gainXp(state.quests, 10, state.time);
    }
    playClick();
  }
}

// ---------- movement ----------
function groundHeight(x, z) {
  return Math.max(heightAt(x, z), -0.9);
}

function updatePlayer(dt) {
  const forwardInput = (keys.has("w") || keys.has("arrowup") ? 1 : 0)
    - (keys.has("s") || keys.has("arrowdown") ? 1 : 0);
  const strafeInput = (keys.has("d") || keys.has("arrowright") ? 1 : 0)
    - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
  const sprinting = (keys.has("shift")) && state.stamina > 1 && forwardInput > 0;

  if (state.riding) {
    updateCart(dt, forwardInput, strafeInput, sprinting);
    return;
  }
  state.speedKmh = 0;

  const sin = Math.sin(state.camYaw), cos = Math.cos(state.camYaw);
  // Camera forward on the ground is (sin, cos); screen-right is (-cos, sin).
  let moveX = sin * forwardInput - cos * strafeInput;
  let moveZ = cos * forwardInput + sin * strafeInput;
  const moveLen = Math.hypot(moveX, moveZ);
  const inWater = heightAt(player.x, player.z) < -0.55;
  player.swimming = inWater && player.grounded;
  let targetSpeed = 0;
  if (moveLen > 0) {
    moveX /= moveLen; moveZ /= moveLen;
    targetSpeed = player.swimming ? 3.4 : sprinting ? 11.5 : 6.4;
    const targetYaw = Math.atan2(moveX, moveZ);
    let yawDiff = targetYaw - player.yaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    player.yaw += yawDiff * Math.min(1, dt * 11);
  }
  player.speed += (targetSpeed - player.speed) * Math.min(1, dt * 8);
  if (player.speed > 0.15 && moveLen > 0) {
    player.x += moveX * player.speed * dt;
    player.z += moveZ * player.speed * dt;
    player.phase += dt * player.speed * 1.55;
    state.speedKmh = player.speed * 3.6;
    state.stepTimer -= dt * player.speed;
    if (state.stepTimer <= 0 && player.grounded) {
      state.stepTimer = 3.1;
      if (player.swimming) playSplash(); else playStep(sprinting);
    }
  }
  if (sprinting && player.speed > 7) state.stamina = Math.max(0, state.stamina - dt * 17);
  else state.stamina = Math.min(100, state.stamina + dt * 13);

  // Gravity, jumping, terrain following; swim at the surface in deep water.
  const ground = groundHeight(player.x, player.z);
  if (!player.grounded) {
    player.vy -= 21 * dt;
    player.y += player.vy * dt;
    if (player.y <= ground) {
      player.y = ground; player.vy = 0; player.grounded = true;
      if (heightAt(player.x, player.z) < -0.55) playSplash();
    }
  } else {
    const swimY = -0.55;
    player.y = heightAt(player.x, player.z) < -0.55 ? swimY : ground;
  }
  clampToWorld(player);
}

function updateCart(dt, throttle, steerInput, boost) {
  const maxSpeed = boost ? 30 : 21;
  if (throttle > 0) cart.speed += dt * (boost ? 13 : 9.5);
  else if (throttle < 0) cart.speed -= dt * (cart.speed > 0.5 ? 17 : 6);
  else cart.speed -= cart.speed * dt * 0.55; // sail drag / rolling friction
  // Uphill slows the cart, downhill lets it run.
  const aheadH = heightAt(cart.x + Math.sin(cart.yaw) * 4, cart.z + Math.cos(cart.yaw) * 4);
  const hereH = heightAt(cart.x, cart.z);
  cart.speed -= (aheadH - hereH) * dt * 1.15;
  cart.speed = Math.max(-7, Math.min(maxSpeed, cart.speed));
  if (Math.abs(cart.speed) < 0.04 && throttle === 0) cart.speed = 0;

  cart.steer += ((steerInput * -1) - cart.steer) * Math.min(1, dt * 7);
  const turnRate = cart.steer * 1.05 * Math.min(1, Math.abs(cart.speed) / 9)
    * Math.sign(cart.speed || 1);
  cart.yaw += turnRate * dt;
  cart.x += Math.sin(cart.yaw) * cart.speed * dt;
  cart.z += Math.cos(cart.yaw) * cart.speed * dt;
  cart.spin -= (cart.speed * dt) / 0.6;
  const frontH = heightAt(cart.x + Math.sin(cart.yaw) * 1.6, cart.z + Math.cos(cart.yaw) * 1.6);
  const backH = heightAt(cart.x - Math.sin(cart.yaw) * 1.6, cart.z - Math.cos(cart.yaw) * 1.6);
  cart.pitch = Math.atan2(backH - frontH, 3.2) * 0.8;

  player.x = cart.x; player.z = cart.z; player.yaw = cart.yaw;
  player.y = groundHeight(cart.x, cart.z);
  player.speed = Math.abs(cart.speed);
  state.speedKmh = Math.abs(cart.speed) * 3.6;
  state.stamina = Math.min(100, state.stamina + dt * 10);
  clampToWorld(cart);
  player.x = cart.x; player.z = cart.z;
}

function clampToWorld(body) {
  const limit = 408;
  body.x = Math.max(-limit, Math.min(limit, body.x));
  body.z = Math.max(-limit, Math.min(limit, body.z));
}

// ---------- dynamic scenery helpers ----------
function blobShadow(x, y, z, radius, alpha = 0.34) {
  const geo = new Geo();
  geo.disc(x, y + 0.09, z, radius, [0.04, 0.10, 0.05, alpha], 16);
  return geo.build();
}

function lanternGlow(x, y, z, time) {
  const geo = new Geo();
  const flicker = 1 + Math.sin(time * 11) * 0.07 + Math.sin(time * 23) * 0.04;
  geo.sphere(x, y, z, 1.5 * flicker, 1.5 * flicker, 1.5 * flicker,
    [1.0, 0.78, 0.38, 0.22], 9, 6);
  geo.disc(x, Math.max(heightAt(x, z), 0) + 0.16, z, 4.2 * flicker,
    [1.0, 0.80, 0.42, 0.15], 18);
  return geo.build();
}

function skyForDayTime(dayTime) {
  // Keyframes: dawn, morning, noon, golden afternoon, dusk.
  const stops = [
    { t: 0.0, top: [0.30, 0.42, 0.78], horizon: [1.0, 0.72, 0.48], fog: [0.92, 0.76, 0.66], ambient: 0.36 },
    { t: 0.30, top: [0.14, 0.44, 0.93], horizon: [0.72, 0.85, 0.97], fog: [0.70, 0.82, 0.94], ambient: 0.44 },
    { t: 0.52, top: [0.12, 0.42, 0.96], horizon: [0.80, 0.90, 0.99], fog: [0.74, 0.85, 0.96], ambient: 0.47 },
    { t: 0.78, top: [0.22, 0.42, 0.88], horizon: [1.0, 0.80, 0.52], fog: [0.90, 0.80, 0.68], ambient: 0.42 },
    { t: 1.0, top: [0.16, 0.24, 0.55], horizon: [0.98, 0.58, 0.38], fog: [0.72, 0.58, 0.58], ambient: 0.30 },
  ];
  let a = stops[0], b = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (dayTime >= stops[i].t && dayTime <= stops[i + 1].t) { a = stops[i]; b = stops[i + 1]; break; }
  }
  const k = (dayTime - a.t) / Math.max(0.0001, b.t - a.t);
  return {
    top: mixColor(a.top, b.top, k),
    horizon: mixColor(a.horizon, b.horizon, k),
    fog: mixColor(a.fog, b.fog, k),
    ambient: a.ambient + (b.ambient - a.ambient) * k,
  };
}

// ---------- resize ----------
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  const w = window.innerWidth, h = window.innerHeight;
  glCanvas.width = Math.round(w * dpr);
  glCanvas.height = Math.round(h * dpr);
  glCanvas.style.width = w + "px";
  glCanvas.style.height = h + "px";
  hudCanvas.width = Math.round(w * dpr);
  hudCanvas.height = Math.round(h * dpr);
  hudCanvas.style.width = w + "px";
  hudCanvas.style.height = h + "px";
  hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize);
resize();

// ---------- main loop ----------
let lastTimestamp = performance.now();
let paused = false;
document.addEventListener("visibilitychange", () => { paused = document.hidden; });

function frame(timestamp) {
  requestAnimationFrame(frame);
  const rawDt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  if (paused) return;
  const dt = rawDt;
  state.time += dt;
  if (!shotParam) state.dayTime = (state.dayTime + dt / 540) % 1; // 9-minute day
  const time = state.time;

  // Screenshot poses stay frozen; ambient animation (water, sails, smoke,
  // shards, villagers) keeps moving so captures still feel alive.
  if (!state.mapOpen && !state.questLogOpen && !shotParam) updatePlayer(dt);
  state.biome = biomeAt(player.x, player.z);
  updateQuests(state.quests, player, time, {
    onQuestDone: () => playChime(),
    onDiscover: () => playDiscover(),
    onShard: () => playChime(),
  });

  // Context prompt.
  if (!shotParam || shotParam !== "vehicle") {
    if (state.riding) state.prompt = "[E] Hop off the windcart";
    else if (Math.hypot(player.x - cart.x, player.z - cart.z) < 6.5) {
      state.prompt = "[E] Ride the windcart - sail-powered and fast!";
    } else {
      const near = nearestVillager();
      state.prompt = near ? `[E] Talk to ${near.villager.name}` : null;
    }
  }

  // Camera: orbit behind the player, never below the terrain.
  const focusY = player.y + 2.1;
  const camBackX = Math.sin(state.camYaw) * Math.cos(state.camPitch) * state.camDist;
  const camBackZ = Math.cos(state.camYaw) * Math.cos(state.camPitch) * state.camDist;
  const camPos = [
    player.x - camBackX,
    focusY + Math.sin(state.camPitch) * state.camDist,
    player.z - camBackZ,
  ];
  const camGround = heightAt(camPos[0], camPos[2]) + 1.6;
  if (camPos[1] < camGround) camPos[1] = camGround;
  const camTarget = [
    player.x + Math.sin(state.camYaw) * 4.5,
    focusY + 0.6,
    player.z + Math.cos(state.camYaw) * 4.5,
  ];

  // Sun sweeps east to west with the day cycle.
  const sunAngle = Math.PI * (0.12 + state.dayTime * 0.76);
  const sunDir = [
    Math.cos(sunAngle) * 0.82,
    Math.max(0.18, Math.sin(sunAngle)),
    0.42,
  ];
  const sky = skyForDayTime(state.dayTime);

  // Assemble draw items.
  const items = [
    { mesh: terrainMesh },
    { mesh: props.solid },
    { mesh: waterMesh, blend: "alpha", wave: 0.14 },
    { mesh: props.shadow, blend: "alpha" },
    { mesh: props.glow, blend: "additive" },
    { mesh: buildWindmillBlades(time), dynamic: true },
    { mesh: buildSailboat(time), dynamic: true },
    { mesh: buildClouds(time), blend: "alpha", dynamic: true },
    { mesh: buildVolcanoSmoke(time), blend: "alpha", dynamic: true },
    { mesh: buildBirds(time), dynamic: true },
    { mesh: buildQuestBeam(state.quests, time), blend: "additive", dynamic: true },
  ];
  const shards = buildSkyShards(state.quests, time);
  items.push({ mesh: shards.solid, dynamic: true });
  items.push({ mesh: shards.glow, blend: "additive", dynamic: true });

  // Windcart always present in the world; driver seated while riding.
  const cartGroundY = groundHeight(cart.x, cart.z);
  items.push({
    mesh: buildWindcartMesh(cart.x, cartGroundY, cart.z, cart.yaw,
      cart.steer, cart.spin, Math.min(1, Math.abs(cart.speed) / 18), cart.pitch),
    dynamic: true,
  });
  items.push({ mesh: blobShadow(cart.x, cartGroundY, cart.z, 2.5, 0.36), blend: "alpha", dynamic: true });
  if (state.riding) {
    const seat = {
      x: cart.x - Math.sin(cart.yaw) * 1.05,
      z: cart.z - Math.cos(cart.yaw) * 1.05,
    };
    items.push({
      mesh: buildDriverMesh(seat.x, cartGroundY + 1.28, seat.z, cart.yaw, cart.steer),
      dynamic: true,
    });
  } else {
    items.push({
      mesh: buildCharacterMesh(player.x, player.y, player.z, player.yaw, {
        speed: player.speed, phase: player.phase,
        airborne: !player.grounded, swimming: player.swimming,
        lanternOn: state.lanternOn,
      }),
      dynamic: true,
    });
    items.push({
      mesh: blobShadow(player.x, groundHeight(player.x, player.z), player.z, 0.95),
      blend: "alpha", dynamic: true,
    });
    if (state.lanternOn) {
      const handX = player.x + Math.cos(player.yaw) * 0.54 + Math.sin(player.yaw) * 0.16;
      const handZ = player.z - Math.sin(player.yaw) * 0.54 + Math.cos(player.yaw) * 0.16;
      items.push({ mesh: lanternGlow(handX, player.y + 0.72, handZ, time), blend: "additive", dynamic: true });
    }
  }
  if (state.riding && state.lanternOn) {
    const lampX = cart.x + Math.sin(cart.yaw) * 2.62;
    const lampZ = cart.z + Math.cos(cart.yaw) * 2.62;
    items.push({ mesh: lanternGlow(lampX, cartGroundY + 1.55, lampZ, time), blend: "additive", dynamic: true });
  }

  // Villagers going about their day.
  for (const villager of VILLAGERS) {
    const pose = villagerPose(villager, time);
    const groundY = groundHeight(pose.x, pose.z);
    const phase = time * 6.2 + (villager.phase || 0) * 3;
    const mesh = villager.mode === "elder"
      ? buildElderMesh(pose.x, groundY, pose.z, pose.yaw, time, state.quests.index === 0)
      : buildVillagerMesh(pose.x, groundY, pose.z, pose.yaw, villager.color, phase, pose.walking);
    items.push({ mesh, dynamic: true });
    items.push({ mesh: blobShadow(pose.x, groundY, pose.z, 0.8, 0.30), blend: "alpha", dynamic: true });
  }

  renderer.render({
    camera: { pos: camPos, target: camTarget, fov: 1.05 },
    sunDir,
    skyTop: sky.top, skyHorizon: sky.horizon, fogColor: sky.fog,
    fogNear: 210, fogFar: 780, ambient: sky.ambient, time,
    items,
  });

  drawHud(hudCtx, {
    quests: state.quests, camYaw: state.camYaw, biome: state.biome,
    health: state.health, stamina: state.stamina, riding: state.riding,
    speedKmh: state.speedKmh, prompt: state.prompt,
    mapOpen: state.mapOpen, questLogOpen: state.questLogOpen, now: time,
  }, player, window.innerWidth, window.innerHeight);
}
requestAnimationFrame(frame);

// Exposed for debugging in the browser console; harmless in play.
window.SolmereVale = { player, cart, state, landmarkById };
