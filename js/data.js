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
    skyTop: 0x1d7ed8,
    skyMid: 0x6dc7f5,
    skyBot: 0xdff5ff,
    fog: 0x9cd6eb,
    fogDens: 0.0068,
    sunCol: 0xfff3c4,
    sunInt: 2.55,
    sunOff: [16, 26, 14],
    rimCol: 0x9ae6ff,
    hemiSky: 0x94d9ff,
    hemiGround: 0x4b6e3a,
    hemiInt: 1.0,
    exposure: 1.04,
    groundTint: 0xe8d9be,
    grassTint: 0x4a9e48,
    rain: false,
    fireflies: true,
    fireflyCol: 0xfff2a8,
    cloudCol: 0xfffaf0,
    nightEyes: false,
  },
  {
    name: "Sunset Dock",
    skyTop: 0x3b336b,
    skyMid: 0xd46a64,
    skyBot: 0xffc68f,
    fog: 0xd99b84,
    fogDens: 0.0076,
    sunCol: 0xffb36b,
    sunInt: 2.35,
    sunOff: [22, 13, -6],
    rimCol: 0xffc49c,
    hemiSky: 0xe59fb2,
    hemiGround: 0x473930,
    hemiInt: 0.92,
    exposure: 1.12,
    groundTint: 0xd6b59d,
    grassTint: 0x36754a,
    rain: true,
    fireflies: true,
    fireflyCol: 0xffd166,
    cloudCol: 0xffc79e,
    nightEyes: false,
  },
  {
    name: "Sky City",
    skyTop: 0x1c5eb5,
    skyMid: 0x62aae0,
    skyBot: 0xe2f4ff,
    fog: 0xb2d8f0,
    fogDens: 0.0064,
    sunCol: 0xfffbe8,
    sunInt: 2.45,
    sunOff: [-14, 30, 12],
    rimCol: 0xbce6ff,
    hemiSky: 0xb0e2ff,
    hemiGround: 0x4a6950,
    hemiInt: 1.05,
    exposure: 1.06,
    groundTint: 0xe0d6c2,
    grassTint: 0x429c58,
    rain: false,
    fireflies: true,
    fireflyCol: 0xa5f3fc,
    cloudCol: 0xffffff,
    nightEyes: false,
  },
  {
    name: "Emerald Dusk",
    skyTop: 0x071f1c,
    skyMid: 0x164a3b,
    skyBot: 0x3b856b,
    fog: 0x205946,
    fogDens: 0.0088,
    sunCol: 0xb8f2dd,
    sunInt: 1.55,
    sunOff: [-18, 22, 8],
    rimCol: 0x5eead4,
    hemiSky: 0x4ca880,
    hemiGround: 0x12261e,
    hemiInt: 0.92,
    exposure: 1.22,
    groundTint: 0x97bba0,
    grassTint: 0x1e5c3a,
    rain: true,
    fireflies: true,
    fireflyCol: 0x5eead4,
    cloudCol: 0x4e8c78,
    nightEyes: true,
  },
];

export const TRAIN_PALETTE = [
  { body: 0xc23e32, stripe: 0xf4c44e, roof: 0x42332a, trim: 0x541b16 }, // Heritage Crimson
  { body: 0x178073, stripe: 0xf0c948, roof: 0x3c342b, trim: 0x0d3d37 }, // Forest Teal Metro
  { body: 0xddd8cc, stripe: 0xb8382c, roof: 0x595550, trim: 0x2a343d }, // Vintage Cream Line
  { body: 0xc97b1e, stripe: 0xfae6a0, roof: 0x422d1d, trim: 0x592d10 }, // Copper Freight
  { body: 0x51428a, stripe: 0x5cd6c6, roof: 0x2d2642, trim: 0x1d1633 }, // Royal Express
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
