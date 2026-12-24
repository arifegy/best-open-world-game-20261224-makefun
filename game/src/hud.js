// Solmere Vale - 2D canvas HUD: quest tracker, compass, minimap, bars,
// toasts, full-screen map overlay and quest log. Big outlined text so the
// interface stays readable in screenshots.

import { LANDMARKS, ROUTES, SKY_SHARDS, CONTROLS_HINT } from "./config.js";
import { colorAt, heightAt } from "./terrain.js";
import { activeQuest, questTarget, questLogLines } from "./quests.js";

const INK = "rgba(8, 26, 34, 0.78)";
const INK_SOFT = "rgba(8, 26, 34, 0.62)";
const GOLD = "#ffd54f";
const CREAM = "#fff7e0";
const TEAL = "#4dd0c4";

function panel(ctx, x, y, w, h, r = 14) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255, 213, 79, 0.55)";
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = CREAM, align = "left", weight = 700) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(3, size / 5);
  ctx.strokeStyle = "rgba(4, 18, 24, 0.85)";
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, maxWidth, size, weight = 600) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
  const words = str.split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

// Pre-rendered top-down terrain painting shared by minimap and full map.
let terrainImage = null;
function getTerrainImage() {
  if (terrainImage) return terrainImage;
  const size = 220;
  const canvas = document.createElement("canvas");
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(size, size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = (i / (size - 1)) * 840 - 420;
      const z = (j / (size - 1)) * 840 - 420;
      const h = heightAt(x, z);
      let c;
      if (h < -0.5) {
        const depth = Math.min(1, -h / 8);
        c = [0.25 - depth * 0.16, 0.72 - depth * 0.30, 0.80 - depth * 0.18];
      } else {
        c = colorAt(x, z, h);
      }
      const k = (j * size + i) * 4;
      img.data[k] = Math.min(255, c[0] * 255);
      img.data[k + 1] = Math.min(255, c[1] * 255);
      img.data[k + 2] = Math.min(255, c[2] * 255);
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  terrainImage = canvas;
  return canvas;
}

function worldToMap(x, z, cx, cy, scale) {
  return [cx + x * scale, cy + z * scale];
}

function drawRoutes(ctx, cx, cy, scale, width) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const route of ROUTES) {
    ctx.beginPath();
    route.points.forEach(([x, z], i) => {
      const [mx, my] = worldToMap(x, z, cx, cy, scale);
      if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
    });
    ctx.lineWidth = width + 2.5;
    ctx.strokeStyle = "rgba(90, 58, 28, 0.85)";
    ctx.stroke();
    ctx.lineWidth = width;
    ctx.strokeStyle = "#e8c98a";
    ctx.stroke();
  }
}

function drawQuestRoute(ctx, state, player, cx, cy, scale) {
  const target = questTarget(state);
  if (!target) return;
  const [px, py] = worldToMap(player.x, player.z, cx, cy, scale);
  const [tx, ty] = worldToMap(target.x, target.z, cx, cy, scale);
  ctx.save();
  ctx.setLineDash([7, 6]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.restore();
  // Pulsing gold ring on the target.
  const pulse = 8 + Math.sin(state.now * 3.2) * 2.5;
  ctx.beginPath();
  ctx.arc(tx, ty, pulse, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  text(ctx, "◆", tx, ty - 1, 15, GOLD, "center", 900);
}

function drawMinimap(ctx, state, player, w, h) {
  const radius = Math.min(112, w * 0.14);
  const cx = w - radius - 22, cy = h - radius - 34;
  const scale = radius / 430;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(getTerrainImage(), cx - radius, cy - radius, radius * 2, radius * 2);
  drawRoutes(ctx, cx, cy, scale, 2.2);
  drawQuestRoute(ctx, state.quests, player, cx, cy, scale);
  // Landmark dots with icons.
  for (const landmark of LANDMARKS) {
    const [mx, my] = worldToMap(landmark.x, landmark.z, cx, cy, scale);
    ctx.beginPath();
    ctx.arc(mx, my, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(8,26,34,0.82)";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = landmark.color;
    ctx.stroke();
    text(ctx, landmark.icon, mx, my + 0.5, 11, landmark.color, "center", 900);
  }
  // Uncollected Sky Shards as cyan sparkles.
  for (const shard of SKY_SHARDS) {
    if (state.quests.shardsCollected.has(shard.id)) continue;
    const [mx, my] = worldToMap(shard.x, shard.z, cx, cy, scale);
    text(ctx, "✦", mx, my, 12, "#7deeff", "center", 900);
  }
  // Player arrow rotated to facing.
  const [px, py] = worldToMap(player.x, player.z, cx, cy, scale);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.PI - player.yaw);
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(7.5, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-7.5, 8);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = "#0b3b46";
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  // Rim and north marker.
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "rgba(255, 213, 79, 0.8)";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy - radius, 13, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, "N", cx, cy - radius + 0.5, 14, GOLD, "center", 900);
  text(ctx, state.biome, cx, cy + radius + 17, 16, CREAM, "center", 800);
}

function drawQuestTracker(ctx, state, player, w) {
  const quest = activeQuest(state.quests);
  const x = 18, y = 16, panelW = Math.min(372, w * 0.42);
  const panelH = quest ? 138 : 104;
  panel(ctx, x, y, panelW, panelH);
  text(ctx, "S O L M E R E   V A L E", x + 18, y + 24, 21, GOLD, "left", 900);
  text(ctx, `Lv ${state.quests.level}`, x + panelW - 18, y + 24, 19, TEAL, "right", 900);
  if (!quest) {
    text(ctx, "All quests complete!", x + 18, y + 58, 19, CREAM);
    text(ctx, "Explore freely - press M for the map.", x + 18, y + 84, 15, "#cfe8dd", "left", 600);
    return;
  }
  const target = questTarget(state.quests);
  const dist = Math.round(Math.hypot(player.x - target.x, player.z - target.z));
  // Direction arrow relative to the camera heading.
  const bearing = Math.atan2(target.x - player.x, target.z - player.z);
  let rel = bearing - state.camYaw;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  ctx.save();
  ctx.translate(x + 30, y + 66);
  ctx.rotate(-rel);
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(9, 10);
  ctx.lineTo(0, 5);
  ctx.lineTo(-9, 10);
  ctx.closePath();
  ctx.fillStyle = GOLD;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(4,18,24,0.8)";
  ctx.stroke();
  ctx.restore();

  text(ctx, quest.title, x + 56, y + 60, 21, "#ffffff", "left", 900);
  const lines = wrapText(ctx, quest.objective, panelW - 64, 15);
  lines.slice(0, 2).forEach((line, i) => {
    text(ctx, line, x + 56, y + 86 + i * 20, 15, "#dcefe4", "left", 600);
  });
  text(ctx, `${target.name} · ${dist} m`, x + 18, y + panelH - 18, 15, GOLD, "left", 800);
  text(ctx, `+${quest.reward} XP · ◆ ${state.quests.shardsCollected.size}/${SKY_SHARDS.length}`,
    x + panelW - 18, y + panelH - 18, 14.5, TEAL, "right", 700);
}

function drawCompass(ctx, state, player, w) {
  const cw = Math.min(460, w * 0.44), x = w / 2 - cw / 2, y = 14;
  panel(ctx, x, y, cw, 42, 21);
  const heading = state.camYaw; // 0 = south(+z), PI = north(-z)
  const pxPerRad = cw / 2.4;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 8, y + 4, cw - 16, 34);
  ctx.clip();
  const cardinals = [
    { label: "S", angle: 0 }, { label: "SE", angle: Math.PI * 0.25 },
    { label: "E", angle: Math.PI * 0.5 }, { label: "NE", angle: Math.PI * 0.75 },
    { label: "N", angle: Math.PI }, { label: "NW", angle: -Math.PI * 0.75 },
    { label: "W", angle: -Math.PI * 0.5 }, { label: "SW", angle: -Math.PI * 0.25 },
  ];
  for (const card of cardinals) {
    let rel = card.angle - heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const mx = w / 2 - rel * pxPerRad;
    if (mx < x + 14 || mx > x + cw - 14) continue;
    const major = card.label.length === 1;
    text(ctx, card.label, mx, y + 21, major ? 19 : 14,
      card.label === "N" ? "#ff8a75" : CREAM, "center", 900);
  }
  // Landmark markers on the compass strip.
  for (const landmark of LANDMARKS) {
    const bearing = Math.atan2(landmark.x - player.x, landmark.z - player.z);
    let rel = bearing - heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const mx = w / 2 - rel * pxPerRad;
    if (mx < x + 16 || mx > x + cw - 16) continue;
    text(ctx, landmark.icon, mx, y + 33, 13, landmark.color, "center", 900);
  }
  const target = questTarget(state.quests);
  if (target) {
    const bearing = Math.atan2(target.x - player.x, target.z - player.z);
    let rel = bearing - heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const mx = Math.max(x + 16, Math.min(x + cw - 16, w / 2 - rel * pxPerRad));
    text(ctx, "◆", mx, y + 12, 15, GOLD, "center", 900);
  }
  ctx.restore();
  // Centre needle.
  ctx.beginPath();
  ctx.moveTo(w / 2 - 7, y + 2);
  ctx.lineTo(w / 2 + 7, y + 2);
  ctx.lineTo(w / 2, y + 13);
  ctx.closePath();
  ctx.fillStyle = GOLD;
  ctx.fill();
}

function drawBars(ctx, state, h) {
  const x = 18, wBar = 252;
  let y = h - 108;
  const bar = (label, frac, color, valueText) => {
    text(ctx, label, x, y + 9, 14, CREAM, "left", 900);
    panel(ctx, x + 44, y, wBar - 44, 18, 9);
    const innerW = (wBar - 44 - 6) * Math.max(0, Math.min(1, frac));
    if (innerW > 4) {
      ctx.beginPath();
      const bx = x + 47, by = y + 3;
      ctx.moveTo(bx + 6, by);
      ctx.arcTo(bx + innerW, by, bx + innerW, by + 12, 6);
      ctx.arcTo(bx + innerW, by + 12, bx, by + 12, 6);
      ctx.arcTo(bx, by + 12, bx, by, 6);
      ctx.arcTo(bx, by, bx + innerW, by, 6);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    text(ctx, valueText, x + wBar - 8, y + 9.5, 12.5, "#ffffff", "right", 800);
    y += 27;
  };
  bar("HP", state.health / 100, "#ef5350", `${Math.round(state.health)}`);
  bar("STA", state.stamina / 100, "#66bb6a", state.riding ? "WINDCART" : `${Math.round(state.stamina)}`);
  bar("XP", state.quests.xp / state.quests.xpForNext, "#ab7df8",
    `Lv ${state.quests.level} · ${state.quests.xp}/${state.quests.xpForNext}`);
  if (state.speedKmh > 1) {
    text(ctx, `${Math.round(state.speedKmh)} km/h`, x + 4, y + 8, 16, TEAL, "left", 900);
  }
}

function drawDiscoveryList(ctx, state, w) {
  const found = LANDMARKS.filter((l) => state.quests.discovered.has(l.id));
  const panelW = 218;
  const x = w - panelW - 18, y = 16;
  const panelH = 40 + Math.min(found.length, 5) * 21 + 24;
  panel(ctx, x, y, panelW, panelH);
  text(ctx, `Landmarks ${found.length}/${LANDMARKS.length}`, x + 14, y + 20, 16, GOLD, "left", 900);
  const recent = found.slice(-5);
  recent.forEach((landmark, i) => {
    text(ctx, `${landmark.icon} ${landmark.name}`, x + 14, y + 46 + i * 21, 14, "#e6f2ea", "left", 600);
  });
  if (found.length === 0) {
    text(ctx, "Explore to discover places", x + 14, y + 46, 13.5, "#b9d4c6", "left", 600);
  }
  text(ctx, `◆ Sky Shards ${state.quests.shardsCollected.size}/${SKY_SHARDS.length}`,
    x + 14, y + panelH - 14, 14, "#7deeff", "left", 800);
}

function drawToastsAndBanner(ctx, state, w, h) {
  const toasts = state.quests.toasts;
  toasts.forEach((toast, i) => {
    const tw = Math.min(560, 44 + toast.text.length * 8.6);
    const x = w / 2 - tw / 2, y = h * 0.285 + i * 44;
    panel(ctx, x, y, tw, 38, 19);
    text(ctx, toast.text, w / 2, y + 20, 17, "#ffffff", "center", 800);
  });
  const banner = state.quests.banner;
  if (banner) {
    // Compact and high so the horizon and landmarks stay visible behind it.
    const bw = Math.min(528, w * 0.58), bh = 82;
    const x = w / 2 - bw / 2, y = h * 0.145;
    panel(ctx, x, y, bw, bh, 18);
    text(ctx, "✦", x + 36, y + bh / 2, 28, GOLD, "center", 900);
    text(ctx, "✦", x + bw - 36, y + bh / 2, 28, GOLD, "center", 900);
    text(ctx, banner.title, w / 2, y + 28, 24, GOLD, "center", 900);
    const lines = wrapText(ctx, banner.text, bw - 120, 15.5);
    lines.slice(0, 2).forEach((line, i) => {
      text(ctx, line, w / 2, y + 57 + i * 20, 15.5, "#ffffff", "center", 600);
    });
  }
}

function drawPrompt(ctx, state, w, h) {
  if (!state.prompt) return;
  const tw = 60 + state.prompt.length * 9.2;
  const x = w / 2 - tw / 2, y = h - 118;
  panel(ctx, x, y, tw, 44, 22);
  text(ctx, state.prompt, w / 2, y + 23, 19, "#ffffff", "center", 800);
}

function drawFullMap(ctx, state, player, w, h) {
  ctx.fillStyle = "rgba(5, 18, 26, 0.55)";
  ctx.fillRect(0, 0, w, h);
  const size = Math.min(h * 0.76, w * 0.54);
  const cx = w * 0.395, cy = h / 2;
  const scale = (size / 2) / 430;
  panel(ctx, cx - size / 2 - 16, cy - size / 2 - 52, size + 32, size + 104, 20);
  text(ctx, "MAP OF SOLMERE VALE", cx, cy - size / 2 - 26, 26, GOLD, "center", 900);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - size / 2, cy - size / 2, size, size);
  ctx.clip();
  ctx.drawImage(getTerrainImage(), cx - size / 2, cy - size / 2, size, size);
  drawRoutes(ctx, cx, cy, scale, 3.4);
  drawQuestRoute(ctx, state.quests, player, cx, cy, scale);
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(255,213,79,0.8)";
  ctx.strokeRect(cx - size / 2, cy - size / 2, size, size);
  // Labelled landmarks.
  for (const landmark of LANDMARKS) {
    const [mx, my] = worldToMap(landmark.x, landmark.z, cx, cy, scale);
    ctx.beginPath();
    ctx.arc(mx, my, 11, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(8,26,34,0.88)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = landmark.color;
    ctx.stroke();
    text(ctx, landmark.icon, mx, my + 0.5, 14, landmark.color, "center", 900);
    const labelAlign = mx > cx + size * 0.28 ? "right" : "left";
    const labelX = labelAlign === "left" ? mx + 15 : mx - 15;
    text(ctx, landmark.name, labelX, my, 16.5, "#ffffff", labelAlign, 800);
  }
  for (const shard of SKY_SHARDS) {
    if (state.quests.shardsCollected.has(shard.id)) continue;
    const [mx, my] = worldToMap(shard.x, shard.z, cx, cy, scale);
    text(ctx, "✦", mx, my, 17, "#7deeff", "center", 900);
  }
  const [px, py] = worldToMap(player.x, player.z, cx, cy, scale);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.PI - player.yaw);
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(10, 11);
  ctx.lineTo(0, 6);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#0b3b46";
  ctx.stroke();
  ctx.restore();
  text(ctx, "You", px - 18, py - 13, 15, "#ffffff", "right", 900);
  text(ctx, "N ↑", cx + size / 2 - 30, cy - size / 2 + 24, 20, "#ffffff", "center", 900);

  // Legend + quest column on the right.
  const lx = cx + size / 2 + 44;
  const lw = Math.min(330, w - lx - 22);
  if (lw > 190) {
    panel(ctx, lx, cy - size / 2 - 52, lw, size + 104, 20);
    text(ctx, "LEGEND", lx + 20, cy - size / 2 - 24, 20, GOLD, "left", 900);
    const legend = [
      ["#e8c98a", "Dirt road - follow to travel"],
      [GOLD, "◆ Quest target & route"],
      ["#7deeff", "✦ Sky Shard (collect 5)"],
      ["#ffb347", "⌂ Village    ⚓ Port"],
      ["#ff6b5e", "✦ Lighthouse  ✿ Windmill"],
      ["#ba8cff", "◆ Crystal Grove"],
      ["#ff7043", "▲ Mount Ashveil (volcano)"],
      ["#b3e5fc", "❄ Frostmere Shrine"],
    ];
    legend.forEach(([color, label], i) => {
      const ly = cy - size / 2 + 16 + i * 34;
      ctx.beginPath();
      ctx.arc(lx + 24, ly, 7, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      text(ctx, label, lx + 42, ly, 15.5, "#eaf4ee", "left", 650);
    });
    const quest = activeQuest(state.quests);
    const qy = cy - size / 2 + 16 + legend.length * 34 + 26;
    text(ctx, "ACTIVE QUEST", lx + 20, qy, 18, GOLD, "left", 900);
    if (quest) {
      const target = questTarget(state.quests);
      const dist = Math.round(Math.hypot(player.x - target.x, player.z - target.z));
      text(ctx, quest.title, lx + 20, qy + 30, 18, "#ffffff", "left", 800);
      wrapText(ctx, quest.objective, lw - 40, 15).slice(0, 3).forEach((line, i) => {
        text(ctx, line, lx + 20, qy + 58 + i * 21, 15, "#dcefe4", "left", 600);
      });
      text(ctx, `${target.name} · ${dist} m · ${quest.reward} XP`, lx + 20, qy + 132, 15.5, GOLD, "left", 800);
    } else {
      text(ctx, "All quests complete!", lx + 20, qy + 30, 17, "#ffffff", "left", 800);
    }
    text(ctx, `Landmarks ${state.quests.discovered.size}/${LANDMARKS.length} · Shards ${state.quests.shardsCollected.size}/${SKY_SHARDS.length}`,
      lx + 20, cy + size / 2 + 28, 15.5, TEAL, "left", 800);
  }
  text(ctx, "Press M or Esc to close the map", cx, cy + size / 2 + 30, 16, CREAM, "center", 700);
}

function drawQuestLog(ctx, state, w, h) {
  ctx.fillStyle = "rgba(5, 18, 26, 0.55)";
  ctx.fillRect(0, 0, w, h);
  const lines = questLogLines(state.quests);
  const pw = Math.min(640, w * 0.86), ph = 120 + lines.length * 52;
  const x = w / 2 - pw / 2, y = h / 2 - ph / 2;
  panel(ctx, x, y, pw, ph, 20);
  text(ctx, "QUEST LOG", w / 2, y + 38, 28, GOLD, "center", 900);
  lines.forEach((line, i) => {
    const ly = y + 92 + i * 52;
    const mark = line.status === "done" ? "✓" : line.status === "active" ? "◆" : "·";
    const color = line.status === "done" ? "#8bc98b" : line.status === "active" ? GOLD : "#9db8ad";
    text(ctx, mark, x + 36, ly, 22, color, "center", 900);
    text(ctx, line.title, x + 62, ly - 11, 19, line.status === "locked" ? "#c4d6cc" : "#ffffff", "left", 800);
    text(ctx, line.objective, x + 62, ly + 13, 14.5, "#cfe3d8", "left", 600);
    text(ctx, `${line.reward} XP`, x + pw - 24, ly, 15, TEAL, "right", 800);
  });
  text(ctx, "Press Q or Esc to close", w / 2, y + ph - 26, 15.5, CREAM, "center", 700);
}

// state: {quests, camYaw, biome, health, stamina, riding, speedKmh, prompt,
//         mapOpen, questLogOpen, now}
export function drawHud(ctx, state, player, w, h) {
  ctx.clearRect(0, 0, w, h);
  // Full-screen overlays replace the regular HUD instead of stacking on it,
  // so panels never collide with the tracker, compass or minimap.
  if (state.mapOpen) { drawFullMap(ctx, state, player, w, h); return; }
  if (state.questLogOpen) { drawQuestLog(ctx, state, w, h); return; }
  drawQuestTracker(ctx, state, player, w);
  drawCompass(ctx, state, player, w);
  drawDiscoveryList(ctx, state, w);
  drawBars(ctx, state, h);
  drawMinimap(ctx, state, player, w, h);
  drawPrompt(ctx, state, w, h);
  drawToastsAndBanner(ctx, state, w, h);
  // Controls hint along the bottom centre.
  const hintW = Math.min(w - 560, 760);
  if (hintW > 380) {
    panel(ctx, w / 2 - hintW / 2, h - 42, hintW, 32, 16);
    text(ctx, CONTROLS_HINT, w / 2, h - 25, 13.5, "#e8f3ec", "center", 650);
  }
}
