// Rail Rush WebGL — Game data, constants, biomes, outfits, boards & save store

export const LANE_W = 2.6;
export const CAR_H = 2.65;
export const JET_Y = 10.6;
export const GRAV = 56;
export const SEED = 1337;
export const SAVE_KEY = "rail_rush_webgl_v1";

// Deterministic seeded PRNG (Mulberry32)
export function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash3(seed, x, y) {
  let h = (seed * 374761393 + x * 668265263 + y * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const BIOMES = [
  {
    name: "Sunlit Park",
    skyTop: 0x269eff,
    skyMid: 0x72d6ff,
    skyBot: 0xd8f8ff,
    fog: 0x9ce1f5,
    sunCol: 0xfff5c9,
    sunInt: 2.3,
    hemiSky: 0x9ae6ff,
    hemiGround: 0x4f7841,
    hemiInt: 1.05,
    groundTint: 0xefe0c0,
    grassTint: 0x3ea84b,
    rain: false,
    fireflies: true,
    fireflyCol: 0xfff2a8,
    nightEyes: false,
  },
  {
    name: "Sunset Dock",
    skyTop: 0x5d4c8f,
    skyMid: 0xe37c78,
    skyBot: 0xffd09c,
    fog: 0xedae91,
    sunCol: 0xffcc88,
    sunInt: 2.0,
    hemiSky: 0xf4b6c2,
    hemiGround: 0x52453b,
    hemiInt: 0.9,
    groundTint: 0xf0c9ad,
    grassTint: 0x2f7d4c,
    rain: true,
    fireflies: true,
    fireflyCol: 0xffd166,
    nightEyes: false,
  },
  {
    name: "Sky City",
    skyTop: 0x2675c9,
    skyMid: 0x6cb8eb,
    skyBot: 0xdaf2ff,
    fog: 0xaad6f2,
    sunCol: 0xfffbe6,
    sunInt: 2.25,
    hemiSky: 0xb3e5ff,
    hemiGround: 0x4f6d52,
    hemiInt: 1.05,
    groundTint: 0xe8dcc8,
    grassTint: 0x3c9d58,
    rain: false,
    fireflies: true,
    fireflyCol: 0xa5f3fc,
    nightEyes: false,
  },
  {
    name: "Emerald Dusk",
    skyTop: 0x0b2924,
    skyMid: 0x1b5946,
    skyBot: 0x469676,
    fog: 0x2a6953,
    sunCol: 0xbff5e1,
    sunInt: 1.35,
    hemiSky: 0x52b788,
    hemiGround: 0x142b21,
    hemiInt: 0.85,
    groundTint: 0xa7c9ad,
    grassTint: 0x1e5c3a,
    rain: true,
    fireflies: true,
    fireflyCol: 0x5eead4,
    nightEyes: true,
  },
];

export const TRAIN_PALETTE = [
  { body: 0xe64b3c, stripe: 0xffd166, roof: 0x5e3a29, trim: 0x7a1c17 }, // Coral Express
  { body: 0x1db5a0, stripe: 0xfde047, roof: 0x4a3b2c, trim: 0x0c594f }, // Mint Metro
  { body: 0xf3f0e8, stripe: 0xe64b3c, roof: 0x78716c, trim: 0x334155 }, // Cream Cruiser
  { body: 0xf29f29, stripe: 0xfff3b0, roof: 0x5a351c, trim: 0x78350f }, // Sunburst Cargo
  { body: 0x7357b8, stripe: 0x5eead4, roof: 0x37285e, trim: 0x261a42 }, // Royal Line
];

export const OUTFITS = [
  { id: 0, name: "Hiker",   role: "Jungle Scout",   cost: 0,   cur: "coin",  hoodie: "#5e8c6a", pack: "#c9774a", cap: "#e8d5b2", pants: "#c9a27a", skin: "#f8cfb2", hair: "#e2b566", shoe: "#8c5a3c" },
  { id: 1, name: "Crimson", role: "Ruby Raider",    cost: 400, cur: "coin",  hoodie: "#c83b2b", pack: "#5c2b1e", cap: "#f5d0c5", pants: "#a1806a", skin: "#f8cfb2", hair: "#4a2a1a", shoe: "#6b241d" },
  { id: 2, name: "Lagoon",  role: "Sapphire Nomad", cost: 650, cur: "coin",  hoodie: "#2563eb", pack: "#0f766e", cap: "#dbeafe", pants: "#8ea8c3", skin: "#f8cfb2", hair: "#1e293b", shoe: "#1e3a8a" },
  { id: 3, name: "Sunfire", role: "Golden Idol",    cost: 3,   cur: "stone", hoodie: "#e08108", pack: "#78350f", cap: "#fef08a", pants: "#d6b984", skin: "#f8cfb2", hair: "#b45309", shoe: "#713f12" },
  { id: 4, name: "Phantom", role: "Shadow Runner",  cost: 6,   cur: "stone", hoodie: "#334155", pack: "#0f172a", cap: "#94a3b8", pants: "#475569", skin: "#f8cfb2", hair: "#1e1b2e", shoe: "#1e293b" },
];

export const BOARDS = [
  { id: 0, name: "Timber",     short: "Timber", desc: "Carved oak shield plank", perk: "SHIELD PRO",  perkDesc: "+3s extra ride time per board",        perkCol: "#10b981", match: "dur",   cost: 0,   cur: "coin",  main: "#c88743", trim: "#4f2a12", rune: "#34d399" },
  { id: 1, name: "Jade Relic", short: "Jade",   desc: "Twin-tip gold leaf deck", perk: "COIN VORTEX", perkDesc: "Built-in coin magnet while surfing",   perkCol: "#0d9488", match: "mag",   cost: 350, cur: "coin",  main: "#10b981", trim: "#064e3b", rune: "#fde047" },
  { id: 2, name: "Amber Oak",  short: "Amber",  desc: "Wide winged sun-glider",  perk: "SKY LEAP",    perkDesc: "Super jump onto trains + soft glide",  perkCol: "#d97706", match: "jump",  cost: 550, cur: "coin",  main: "#f59e0b", trim: "#78350f", rune: "#fef08a" },
  { id: 3, name: "Void Cedar", short: "Void",   desc: "Split-tail crystal jet",  perk: "HYPER SURGE", perkDesc: "2× coins + massive 30m crash blast",   perkCol: "#9333ea", match: "blast", cost: 4,   cur: "stone", main: "#a855f7", trim: "#3b0764", rune: "#22e6f5" },
];

export const DEFAULT_SAVE = {
  bestScore: 0,
  totalCoins: 500,
  stones: 3,
  boards: 3,
  relicCrates: 1,
  outfit: 0,
  unlockedSuits: [0],
  boardStyle: 0,
  unlockedBoards: [0],
  upgJet: 0,
  upgMag: 0,
  upgShoe: 0,
  upgMult: 0,
  upgBoardDur: 0,
  upgBoardJump: 0,
  upgBoardMag: 0,
  upgBoardBlast: 0,
  missionsDone: 0,
  mCoinProg: 0,
  mNearProg: 0,
  mDuckProg: 0,
  mCoinLv: 0,
  mNearLv: 0,
  mDuckLv: 0,
  lastDailyDay: 0,
  dailyStreak: 0,
  topRuns: [],
  musicOn: true,
  sfxOn: true,
  hapticsOn: true,
  quality: "max", // "smooth" | "standard" | "max"
  ctrlMode: "swipe", // "swipe" | "tap"
  curveOn: true,
};

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      unlockedSuits: Array.isArray(parsed.unlockedSuits) && parsed.unlockedSuits.length ? parsed.unlockedSuits : [0],
      unlockedBoards: Array.isArray(parsed.unlockedBoards) && parsed.unlockedBoards.length ? parsed.unlockedBoards : [0],
      topRuns: Array.isArray(parsed.topRuns) ? parsed.topRuns.slice(0, 5) : [],
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function persistSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // storage full or private mode
  }
}

export function fmtNum(n) {
  return Math.floor(n || 0).toLocaleString("en-US");
}

export function fmtCompact(n) {
  const v = Math.floor(n || 0);
  if (v >= 100000) return `${Math.round(v / 1000)}K`;
  if (v >= 10000) return `${(v / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return v.toLocaleString("en-US");
}

export function todayDayIndex() {
  return Math.floor(Date.now() / 86400000);
}

export function getPermMult(save) {
  return Math.min(8, 1 + Math.floor(save.missionsDone / 3));
}

export function getBoardDurMax(save) {
  return (save.boardStyle === 0 ? 15.0 : 12.0) + save.upgBoardDur * 2.0;
}

export function getMissionTargets(save) {
  return [
    { id: "coins", title: "Gather Coins",  goal: 60 + save.mCoinLv * 25, prog: save.mCoinProg, col: "#fbbf24" },
    { id: "near",  title: "Near Misses",   goal: 4 + save.mNearLv * 2,   prog: save.mNearProg, col: "#38bdf8" },
    { id: "duck",  title: "Duck Barriers", goal: 5 + save.mDuckLv * 2,   prog: save.mDuckProg, col: "#4ade80" },
  ];
}
