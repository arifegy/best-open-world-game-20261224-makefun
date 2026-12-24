// Solmere Vale - world configuration: landmarks, quests, routes, biomes.
// One shared source of truth used by terrain, props, quests, HUD and main.

export const WORLD = {
  name: "Solmere Vale",
  halfSize: 420,          // playable island spans -420..420 on x and z
  waterLevel: 0,
  startPosition: [-26, 48],
  startYaw: Math.atan2(-0.35, -0.94), // facing the village green
};

export const PALETTE = {
  skyTop: [0.16, 0.45, 0.92],
  skyHorizon: [0.98, 0.90, 0.72],
  fog: [0.78, 0.86, 0.95],
  sun: [1.0, 0.93, 0.78],
  seaShallow: [0.20, 0.78, 0.78],
  seaDeep: [0.05, 0.42, 0.66],
  sand: [0.96, 0.85, 0.58],
  grassLight: [0.42, 0.78, 0.30],
  grassDeep: [0.20, 0.58, 0.26],
  pine: [0.10, 0.42, 0.28],
  terracotta: [0.85, 0.38, 0.22],
  gold: [1.0, 0.78, 0.25],
  crystal: [0.45, 0.90, 1.0],
};

// Eight named landmarks. x/z are world coordinates; north is -z.
export const LANDMARKS = [
  { id: "emberwick", name: "Emberwick Village", x: -40, z: 30, icon: "⌂", color: "#ffb347",
    blurb: "A lantern-lit farming village around the old well." },
  { id: "saltwharf", name: "Saltwharf Port", x: -190, z: 95, icon: "⚓", color: "#4dd0e1",
    blurb: "Fishing boats, crates and a creaking wooden pier." },
  { id: "gullspire", name: "Gullspire Light", x: -292, z: -42, icon: "✦", color: "#ff6b5e",
    blurb: "A red-and-white lighthouse guarding the western cape." },
  { id: "goldcrest", name: "Goldcrest Windmill", x: 70, z: -35, icon: "✿", color: "#ffd54f",
    blurb: "The mill sails turn over fields of golden wheat." },
  { id: "mirrorlake", name: "Mirrorlake Falls", x: 58, z: 172, icon: "≈", color: "#64b5f6",
    blurb: "A still lake fed by a waterfall under pine cliffs." },
  { id: "saffron", name: "Saffron Dunes Oasis", x: 245, z: 115, icon: "☀", color: "#ffb74d",
    blurb: "Palms and cool water hidden among orange dunes." },
  { id: "crystalgrove", name: "Crystal Grove", x: 235, z: -95, icon: "◆", color: "#ba8cff",
    blurb: "Violet crystals hum between white birch trees." },
  { id: "ashveil", name: "Mount Ashveil", x: -235, z: -275, icon: "▲", color: "#ff7043",
    blurb: "A smoking volcano with a river of glowing lava." },
  { id: "frostmere", name: "Frostmere Shrine", x: 178, z: -228, icon: "❄", color: "#b3e5fc",
    blurb: "A crystal shrine on the snowy shoulder of Frostmere Peak." },
];

export function landmarkById(id) {
  return LANDMARKS.find((l) => l.id === id) || LANDMARKS[0];
}

// Dirt roads drawn on the terrain and on both maps. Follow them to travel.
export const ROUTES = [
  { name: "Coastal Road", points: [[-40, 30], [-92, 56], [-142, 80], [-190, 95], [-236, 56], [-270, 4], [-292, -42]] },
  { name: "Goldcrest Road", points: [[-40, 30], [8, 4], [70, -35], [142, 28], [200, 80], [245, 115]] },
  { name: "Frostmere Path", points: [[-40, 30], [-12, -62], [44, -122], [110, -176], [178, -228]] },
  { name: "Ashveil Trail", points: [[-40, 30], [-82, -52], [-124, -132], [-168, -206]] },
  { name: "Mirrorlake Road", points: [[-40, 30], [-2, 104], [52, 166], [88, 238], [162, 206], [245, 115]] },
  { name: "Crystal Path", points: [[70, -35], [150, -66], [235, -95]] },
];

// Main quest chain. Each target is a landmark; the gold beam marks it in-world.
export const QUESTS = [
  { id: "welcome", title: "Welcome to Emberwick", target: "emberwick", reward: 40, radius: 16,
    objective: "Speak with Elder Maren at the village well",
    doneText: "Elder Maren: \"The vale is yours to wander, traveller.\"" },
  { id: "lighthouse", title: "Light the Gullspire", target: "gullspire", reward: 90, radius: 18,
    objective: "Follow the Coastal Road to Gullspire Light",
    doneText: "The Gullspire lamp flares to life over the cape." },
  { id: "delivery", title: "Windcart Delivery", target: "saltwharf", reward: 80, radius: 20,
    objective: "Take the windcart (E) and deliver grain to Saltwharf Port",
    doneText: "The harbormaster signs for the grain with a grin." },
  { id: "grain", title: "Golden Grain", target: "goldcrest", reward: 80, radius: 18,
    objective: "Climb Goldcrest hill to the windmill",
    doneText: "Miller Bram: \"Best harvest in ten summers!\"" },
  { id: "oasis", title: "Water in the Dunes", target: "saffron", reward: 110, radius: 22,
    objective: "Cross the Saffron Dunes to the hidden oasis",
    doneText: "Cool oasis water sparkles under the palms." },
  { id: "crystals", title: "Song of the Grove", target: "crystalgrove", reward: 120, radius: 22,
    objective: "Find the Crystal Grove beyond the birchwood",
    doneText: "The crystals chime a soft, bright chord." },
  { id: "summit", title: "Shrine of Frostmere", target: "frostmere", reward: 160, radius: 8,
    objective: "Ascend the Frostmere Path to the crystal shrine",
    doneText: "From the shrine, all of Solmere Vale lies below you." },
  { id: "ashveil", title: "Heart of Ashveil", target: "ashveil", reward: 200, radius: 55,
    objective: "Reach the Ashveil lookout beneath the volcano",
    doneText: "Ashveil rumbles its approval. You are a Vale legend." },
];

// Five floating collectibles, one above a scenic spot each.
export const SKY_SHARDS = [
  { id: "shard-village", x: -40, z: 18, lift: 7 },
  { id: "shard-lighthouse", x: -284, z: -34, lift: 6 },
  { id: "shard-lake", x: 58, z: 150, lift: 5 },
  { id: "shard-oasis", x: 245, z: 108, lift: 5 },
  { id: "shard-shrine", x: 178, z: -228, lift: 6 },
];

export const VILLAGERS = [
  { name: "Elder Maren", color: [0.55, 0.30, 0.70], mode: "elder", x: -36, z: 34,
    line: "Elder Maren: \"Follow the gold beam, and mind the roads.\"" },
  { name: "Pip the Baker", color: [0.90, 0.55, 0.25], mode: "villageLoop", phase: 0.0,
    line: "Pip: \"Fresh ember-buns at dawn, every dawn!\"" },
  { name: "Sella", color: [0.25, 0.65, 0.55], mode: "villageLoop", phase: 2.2,
    line: "Sella: \"The windcart is faster than any horse here.\"" },
  { name: "Old Tam", color: [0.45, 0.55, 0.75], mode: "villageLoop", phase: 4.1,
    line: "Old Tam: \"Gullspire light saved my boat more than once.\"" },
  { name: "Fisher Nia", color: [0.85, 0.35, 0.40], mode: "portRoad", phase: 0.4,
    line: "Nia: \"Saltwharf fish, caught before sunrise!\"" },
  { name: "Miller Bram", color: [0.75, 0.65, 0.30], mode: "windmill", phase: 1.0,
    line: "Bram: \"Mind the sails, they turn day and night.\"" },
];

export const BIOMES = [
  "Open Sea", "Sandy Coast", "Emberwick Village", "Saltwharf Port",
  "Emerald Meadow", "Pinewood", "Saffron Dunes", "Crystal Grove",
  "Mirrorlake", "Ashveil Slopes", "Frostmere Heights", "Gullspire Cape",
];

export const CONTROLS_HINT =
  "WASD move · Shift sprint · Space jump · E interact / windcart · F lantern · M map · Q quests · Drag mouse: camera · Wheel: zoom";
