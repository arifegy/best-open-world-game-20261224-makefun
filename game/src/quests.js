// Solmere Vale - quest chain, landmark discovery, Sky Shards, XP and levels.

import { QUESTS, LANDMARKS, SKY_SHARDS, landmarkById } from "./config.js";
import { heightAt } from "./terrain.js";
import { Geo } from "./renderer.js";

export function createQuestState() {
  return {
    index: 0,                 // active quest in QUESTS; == length when finished
    completed: [],            // quest ids finished, in order
    discovered: new Set(),    // landmark ids visited
    shardsCollected: new Set(),
    xp: 0,
    level: 1,
    xpForNext: 100,
    banner: null,             // {title, text, until} big centre announcement
    toasts: [],               // {text, until} small stacked messages
  };
}

export function activeQuest(state) {
  return state.index < QUESTS.length ? QUESTS[state.index] : null;
}

export function questTarget(state) {
  const quest = activeQuest(state);
  if (!quest) return null;
  const spot = landmarkById(quest.target);
  return { x: spot.x, z: spot.z, name: spot.name, quest };
}

export function addToast(state, text, now, seconds = 4.5) {
  state.toasts.push({ text, until: now + seconds });
  if (state.toasts.length > 4) state.toasts.shift();
}

export function showBanner(state, title, text, now, seconds = 4.2) {
  state.banner = { title, text, until: now + seconds };
}

export function gainXp(state, amount, now) {
  state.xp += amount;
  let leveled = false;
  while (state.xp >= state.xpForNext) {
    state.xp -= state.xpForNext;
    state.level += 1;
    state.xpForNext = Math.round(state.xpForNext * 1.45);
    leveled = true;
  }
  if (leveled) addToast(state, `Level up! You are now level ${state.level}.`, now, 5);
  return leveled;
}

// Advance quests/discovery/shards from the player position.
// events: callbacks {onQuestDone(quest), onDiscover(landmark), onShard(shard)}
export function updateQuests(state, player, now, events = {}) {
  // Landmark discovery: first close approach grants XP and a toast.
  for (const landmark of LANDMARKS) {
    if (state.discovered.has(landmark.id)) continue;
    const dist = Math.hypot(player.x - landmark.x, player.z - landmark.z);
    if (dist < 42) {
      state.discovered.add(landmark.id);
      gainXp(state, 25, now);
      addToast(state, `Discovered: ${landmark.name}  (+25 XP)`, now, 5);
      if (events.onDiscover) events.onDiscover(landmark);
    }
  }
  // Sky Shards float above scenic spots; walk or drive through to collect.
  for (const shard of SKY_SHARDS) {
    if (state.shardsCollected.has(shard.id)) continue;
    const shardY = Math.max(heightAt(shard.x, shard.z), 0) + shard.lift;
    const dist = Math.hypot(player.x - shard.x, player.z - shard.z);
    if (dist < 5.5 && Math.abs(player.y + 1.4 - shardY) < 6.5) {
      state.shardsCollected.add(shard.id);
      gainXp(state, 60, now);
      showBanner(state, "Sky Shard Found!",
        `${state.shardsCollected.size} of ${SKY_SHARDS.length} shards  ·  +60 XP`, now);
      if (events.onShard) events.onShard(shard);
    }
  }
  // Active quest completion by reaching its landmark.
  const quest = activeQuest(state);
  if (quest) {
    const spot = landmarkById(quest.target);
    const dist = Math.hypot(player.x - spot.x, player.z - spot.z);
    if (dist <= quest.radius) {
      state.completed.push(quest.id);
      state.index += 1;
      gainXp(state, quest.reward, now);
      const next = activeQuest(state);
      showBanner(state, `Quest Complete: ${quest.title}`,
        next ? `${quest.doneText}  ·  +${quest.reward} XP` : `${quest.doneText}  ·  +${quest.reward} XP`, now, 5.2);
      if (next) addToast(state, `New quest: ${next.title}`, now, 5.5);
      else addToast(state, "All quests complete - the vale is yours to explore!", now, 7);
      if (events.onQuestDone) events.onQuestDone(quest);
    }
  }
  state.toasts = state.toasts.filter((t) => t.until > now);
  if (state.banner && state.banner.until <= now) state.banner = null;
}

// Gold light beam + pulsing ring at the active quest target, visible valley-wide.
export function buildQuestBeam(state, time) {
  const target = questTarget(state);
  const geo = new Geo();
  if (!target) return geo.build();
  const groundY = Math.max(heightAt(target.x, target.z), 0);
  const pulse = 0.75 + Math.sin(time * 2.4) * 0.25;
  // Vertical translucent cylinder.
  geo.cylinder(target.x, groundY + 30, target.z, 2.6, 1.7, 60, 14,
    [1.0, 0.80, 0.30, 0.20 * pulse + 0.08], time * 0.4, false);
  geo.cylinder(target.x, groundY + 30, target.z, 1.15, 0.8, 60, 10,
    [1.0, 0.88, 0.45, 0.30 * pulse + 0.10], -time * 0.6, false);
  // Expanding ground ring.
  const ringR = 6 + (time * 3.2) % 7;
  const ringAlpha = 0.55 * (1 - ((time * 3.2) % 7) / 7);
  geo.disc(target.x, groundY + 0.35, target.z, ringR, [1.0, 0.82, 0.32, ringAlpha], 26);
  geo.disc(target.x, groundY + 0.30, target.z, 4.6, [1.0, 0.85, 0.38, 0.35], 22);
  // Floating diamond marker above the target.
  geo.crystal(target.x, groundY + 9.5 + Math.sin(time * 2.0) * 0.7, target.z,
    1.15, 3.6, [1.7, 1.30, 0.35], time * 1.6, 0);
  return geo.build();
}

// Remaining Sky Shards: spinning cyan crystals with a soft glow shell.
export function buildSkyShards(state, time) {
  const solid = new Geo();
  const glow = new Geo();
  for (const shard of SKY_SHARDS) {
    if (state.shardsCollected.has(shard.id)) continue;
    const y = Math.max(heightAt(shard.x, shard.z), 0) + shard.lift
      + Math.sin(time * 1.7 + shard.x) * 0.45;
    solid.crystal(shard.x, y, shard.z, 0.85, 3.1, [0.40, 1.05, 1.45], time * 1.9, 0.08);
    glow.sphere(shard.x, y, shard.z, 2.1, 2.1, 2.1, [0.40, 0.90, 1.0, 0.18], 9, 6);
    glow.cylinder(shard.x, y - shard.lift / 2, shard.z, 0.5, 0.9, shard.lift, 8,
      [0.45, 0.90, 1.0, 0.13], 0, false);
  }
  return { solid: solid.build(), glow: glow.build() };
}

export function questLogLines(state) {
  return QUESTS.map((quest, i) => ({
    title: quest.title,
    objective: quest.objective,
    reward: quest.reward,
    status: i < state.index ? "done" : i === state.index ? "active" : "locked",
  }));
}
