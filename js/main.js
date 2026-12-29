// Rail Rush WebGL entry point: main loop, input (keyboard + touch/swipe/tap), resize & debug handle
import { loadSave, persistSave } from "./data.js";
import { SoundEngine } from "./audio.js";
import { RailRushEngine, Showcase3D } from "./world.js";
import { GameUI } from "./ui.js";

const save = loadSave();
const sound = new SoundEngine();
sound.setMusic(save.musicOn);
sound.setSfx(save.sfxOn);

const gameCanvas = document.getElementById("game-canvas");
const showcaseCanvas = document.getElementById("showcase-canvas");

let ui = null;
const saveNow = () => persistSave(save);

const engine = new RailRushEngine(gameCanvas, save, sound, (evt, payload) => {
  if (evt === "save") saveNow();
  if (!ui) return;
  if (evt === "mode") ui.onModeChange(payload);
  else if (evt === "hud") {
    if (engine.mode === "play") ui.updateHud();
    else if (engine.mode === "revive") ui.updateRevive();
  } else if (evt === "highscore") {
    ui.showHighScore(payload);
  }
});

const showcase = new Showcase3D(showcaseCanvas);
ui = new GameUI(engine, showcase, save, sound, saveNow);

// --- Resize & tab visibility hygiene ---
const onResize = () => {
  engine.resize();
  showcase.resize();
};
window.addEventListener("resize", onResize);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (engine.mode === "play") engine.pause();
    sound.stopMusic();
  }
});

// --- Drag-to-spin inside the 3D Store Showcase ---
let scDrag = false;
let scLastX = 0;
showcaseCanvas.addEventListener("pointerdown", (e) => {
  scDrag = true;
  scLastX = e.clientX;
  showcaseCanvas.setPointerCapture?.(e.pointerId);
});
showcaseCanvas.addEventListener("pointermove", (e) => {
  if (!scDrag) return;
  showcase.addDragYaw((e.clientX - scLastX) * 0.015);
  scLastX = e.clientX;
});
const endScDrag = () => { scDrag = false; };
showcaseCanvas.addEventListener("pointerup", endScDrag);
showcaseCanvas.addEventListener("pointercancel", endScDrag);

// --- Keyboard Controls ---
window.addEventListener("keydown", (e) => {
  const code = e.code;
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(code)) {
    e.preventDefault();
  }
  if (e.repeat) return;

  if (code === "KeyM") {
    save.musicOn = !save.musicOn;
    sound.setMusic(save.musicOn);
    if (save.musicOn && engine.mode === "play") sound.startMusic();
    saveNow();
    if (engine.mode === "paused") ui.refreshPause();
    return;
  }

  if (code === "KeyP" || code === "Escape") {
    if (engine.mode === "play") engine.pause();
    else if (engine.mode === "paused") engine.resume();
    return;
  }

  if (engine.mode === "title") {
    if (code === "Space" || code === "Enter") engine.startRun();
    return;
  }
  if (engine.mode === "paused") {
    if (code === "Space" || code === "Enter") engine.resume();
    return;
  }
  if (engine.mode === "highscore") {
    if (code === "Space" || code === "Enter") engine.goHome();
    return;
  }
  if (engine.mode === "revive") {
    if (code === "Enter") engine.revive();
    return;
  }
  if (engine.mode !== "play") return;

  if (code === "ArrowLeft" || code === "KeyA") engine.inputLane(-1);
  else if (code === "ArrowRight" || code === "KeyD") engine.inputLane(1);
  else if (code === "ArrowUp" || code === "KeyW") engine.inputJump();
  else if (code === "ArrowDown" || code === "KeyS") engine.inputRoll();
  else if (code === "Space") engine.activateBoard();
});

// --- Touch / Pointer Controls on Game Canvas (Swipe or Tap + Double-Tap Board) ---
let pActive = false;
let pStartX = 0;
let pStartY = 0;
let pSwiped = false;
let lastTapAt = 0;

gameCanvas.addEventListener("pointerdown", (e) => {
  if (engine.mode !== "play") return;
  sound.unlock();
  pActive = true;
  pStartX = e.clientX;
  pStartY = e.clientY;
  pSwiped = false;
});

gameCanvas.addEventListener("pointermove", (e) => {
  if (!pActive || pSwiped || engine.mode !== "play" || save.ctrlMode !== "swipe") return;
  const dx = e.clientX - pStartX;
  const dy = e.clientY - pStartY;
  if (Math.hypot(dx, dy) < 26) return;
  pSwiped = true;
  if (Math.abs(dx) > Math.abs(dy)) engine.inputLane(dx > 0 ? 1 : -1);
  else if (dy < 0) engine.inputJump();
  else engine.inputRoll();
});

const handlePointerEnd = (e) => {
  if (!pActive) return;
  pActive = false;
  if (pSwiped || engine.mode !== "play") return;

  const now = performance.now();
  if (now - lastTapAt < 290) {
    lastTapAt = 0;
    engine.activateBoard();
    return;
  }
  lastTapAt = now;

  if (save.ctrlMode === "tap") {
    const rx = e.clientX / Math.max(1, window.innerWidth);
    const ry = e.clientY / Math.max(1, window.innerHeight);
    if (rx < 0.30) engine.inputLane(-1);
    else if (rx > 0.70) engine.inputLane(1);
    else if (ry > 0.68) engine.inputRoll();
    else engine.inputJump();
  }
};
gameCanvas.addEventListener("pointerup", handlePointerEnd);
gameCanvas.addEventListener("pointercancel", () => { pActive = false; });

// --- Main Animation Loop ---
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  engine.step(dt);
  showcase.tick(dt);
  ui.tickVisuals(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Lightweight debug / inspection handle
window.__RAIL_RUSH__ = {
  engine,
  showcase,
  ui,
  save,
  getState: () => ({
    mode: engine.mode,
    score: engine.getScore(),
    dist: Math.round(engine.distRun),
    coins: engine.runCoins,
    speed: Number(engine.speed.toFixed(1)),
    biome: engine.curBiome?.name,
    tiles: engine.tileMap.size,
    obs: engine.obs.length,
    drawCalls: engine.renderer.info.render.calls,
    triangles: engine.renderer.info.render.triangles,
  }),
};
