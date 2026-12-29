// Seamless procedural PBR CanvasTextures (albedo + bump + roughness from shared heightfields!)
import * as THREE from "../vendor/three.module.min.js";
import { createRng } from "./data.js";

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function configureTex(canvas, repeatX = 1, repeatY = 1, srgb = true, maxAniso = 8) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTextures(maxAniso = 8) {
  const rng = createRng(9001);

  // 1. Sunlit earthy loam & moss railbed (albedo + bump + roughness from shared gravel/moss field)
  const rc = makeCanvas(256, 256);
  const rb = makeCanvas(256, 256);
  const rr = makeCanvas(256, 256);
  const rctx = rc.getContext("2d");
  const bctx = rb.getContext("2d");
  const gctx = rr.getContext("2d");

  rctx.fillStyle = "#5c432e";
  rctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, 256, 256);
  gctx.fillStyle = "#dedede";
  gctx.fillRect(0, 0, 256, 256);

  // Soft mossy patches & sunlit dirt lanes
  for (let i = 0; i < 42; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const rad = 18 + rng() * 38;
    const isMoss = i % 3 === 0;
    const col = isMoss ? "rgba(56,112,56,0.34)" : "rgba(112,82,52,0.32)";
    for (const ox of [-256, 0, 256]) {
      for (const oy of [-256, 0, 256]) {
        const gr = rctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
        gr.addColorStop(0, col);
        gr.addColorStop(1, "rgba(0,0,0,0)");
        rctx.fillStyle = gr;
        rctx.beginPath();
        rctx.arc(x + ox, y + oy, rad, 0, Math.PI * 2);
        rctx.fill();
      }
    }
  }
  // Fine ballast pebbles shared across albedo, bump, roughness
  for (let i = 0; i < 900; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const s = 1.5 + rng() * 3.5;
    const v = rng();
    const shade = v > 0.65 ? "#7a5f46" : v > 0.3 ? "#4b3625" : "#3a5a32";
    rctx.fillStyle = shade;
    rctx.fillRect(x, y, s, s * 0.8);
    const bv = Math.floor(90 + v * 120);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, s, s * 0.8);
    const rv = Math.floor(185 + (1 - v) * 60);
    gctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    gctx.fillRect(x, y, s, s * 0.8);
  }
  // Subtle damp streaks running vertically along track centers
  for (const lx of [42, 128, 214]) {
    const gr = rctx.createLinearGradient(lx - 22, 0, lx + 22, 0);
    gr.addColorStop(0, "rgba(0,0,0,0)");
    gr.addColorStop(0.5, "rgba(28,18,12,0.22)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    rctx.fillStyle = gr;
    rctx.fillRect(lx - 22, 0, 44, 256);
    gctx.fillStyle = "rgba(130,130,130,0.4)";
    gctx.fillRect(lx - 14, 0, 28, 256);
  }

  // 2. Temple stone wall blocks (Mayan ashlar masonry + moss joints)
  const sc = makeCanvas(256, 256);
  const sb = makeCanvas(256, 256);
  const sctx = sc.getContext("2d");
  const sbctx = sb.getContext("2d");
  sctx.fillStyle = "#526356";
  sctx.fillRect(0, 0, 256, 256);
  sbctx.fillStyle = "#404040";
  sbctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 32;
    for (let c = -1; c < 5; c++) {
      const bx = c * 64 + off + 2;
      const by = r * rh + 2;
      const bw = 60;
      const bh = rh - 4;
      const tone = 82 + Math.floor(rng() * 34);
      const green = 92 + Math.floor(rng() * 28);
      const blue = 78 + Math.floor(rng() * 22);
      sctx.fillStyle = `rgb(${tone},${green},${blue})`;
      sctx.fillRect(bx, by, bw, bh);
      // Top bevel highlight
      sctx.fillStyle = "rgba(255,250,220,0.12)";
      sctx.fillRect(bx, by, bw, 3);
      // Moss drip near top row edges
      if (rng() < 0.35) {
        sctx.fillStyle = "rgba(52,130,58,0.42)";
        sctx.fillRect(bx + rng() * 36, by, 14 + rng() * 14, 6 + rng() * 8);
      }
      sbctx.fillStyle = `rgb(${165 + Math.floor(rng() * 45)},${165 + Math.floor(rng() * 45)},${165 + Math.floor(rng() * 45)})`;
      sbctx.fillRect(bx, by, bw, bh);
    }
  }
  // Subtle grime gradient near base
  const grime = sctx.createLinearGradient(0, 180, 0, 256);
  grime.addColorStop(0, "rgba(0,0,0,0)");
  grime.addColorStop(1, "rgba(20,40,22,0.45)");
  sctx.fillStyle = grime;
  sctx.fillRect(0, 180, 256, 76);

  // 3. Red / white hazard chevron stripes (barriers & train front bumpers)
  const hc = makeCanvas(128, 64);
  const hctx = hc.getContext("2d");
  hctx.fillStyle = "#f8f4e8";
  hctx.fillRect(0, 0, 128, 64);
  hctx.fillStyle = "#e03131";
  for (let x = -64; x < 192; x += 32) {
    hctx.beginPath();
    hctx.moveTo(x, 64);
    hctx.lineTo(x + 16, 64);
    hctx.lineTo(x + 48, 0);
    hctx.lineTo(x + 32, 0);
    hctx.closePath();
    hctx.fill();
  }

  // 4. Ramp climb chevrons (warm wood + emerald side rails + gold arrows)
  const rmc = makeCanvas(128, 256);
  const rmctx = rmc.getContext("2d");
  rmctx.fillStyle = "#c9853b";
  rmctx.fillRect(0, 0, 128, 256);
  // Horizontal dark plank bands
  for (let y = 0; y < 256; y += 32) {
    rmctx.fillStyle = y % 64 === 0 ? "#8a5220" : "#b8742f";
    rmctx.fillRect(10, y, 108, 30);
    rmctx.fillStyle = "rgba(0,0,0,0.22)";
    rmctx.fillRect(10, y + 29, 108, 3);
  }
  // Glowing emerald climb strips along both edges
  rmctx.fillStyle = "#34d399";
  rmctx.fillRect(0, 0, 10, 256);
  rmctx.fillRect(118, 0, 10, 256);
  // Big golden upward arrows
  rmctx.fillStyle = "#ffe066";
  for (let y = 40; y < 240; y += 76) {
    rmctx.beginPath();
    rmctx.moveTo(64, y - 22);
    rmctx.lineTo(96, y + 12);
    rmctx.lineTo(80, y + 12);
    rmctx.lineTo(64, y - 4);
    rmctx.lineTo(48, y + 12);
    rmctx.lineTo(32, y + 12);
    rmctx.closePath();
    rmctx.fill();
  }

  // 5. Lush grass verge texture (platform tops)
  const grc = makeCanvas(128, 128);
  const grctx = grc.getContext("2d");
  grctx.fillStyle = "#3b9445";
  grctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 360; i++) {
    grctx.fillStyle = rng() > 0.5 ? "rgba(92,200,76,0.34)" : "rgba(26,90,34,0.32)";
    grctx.fillRect(rng() * 128, rng() * 128, 4 + rng() * 8, 2 + rng() * 4);
  }

  // 6. Soft radial contact shadow & additive glow sprites
  const shc = makeCanvas(128, 128);
  const shctx = shc.getContext("2d");
  const sgr = shctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  sgr.addColorStop(0, "rgba(10,18,12,0.58)");
  sgr.addColorStop(0.55, "rgba(10,18,12,0.28)");
  sgr.addColorStop(1, "rgba(10,18,12,0)");
  shctx.fillStyle = sgr;
  shctx.fillRect(0, 0, 128, 128);

  const glc = makeCanvas(128, 128);
  const glctx = glc.getContext("2d");
  const ggr = glctx.createRadialGradient(64, 64, 2, 64, 64, 60);
  ggr.addColorStop(0, "rgba(255,255,255,0.95)");
  ggr.addColorStop(0.35, "rgba(255,245,200,0.42)");
  ggr.addColorStop(1, "rgba(255,245,200,0)");
  glctx.fillStyle = ggr;
  glctx.fillRect(0, 0, 128, 128);

  // 7. Wood sleeper plank texture
  const wc = makeCanvas(128, 32);
  const wctx = wc.getContext("2d");
  wctx.fillStyle = "#6e4727";
  wctx.fillRect(0, 0, 128, 32);
  for (let y = 0; y < 32; y += 3) {
    wctx.fillStyle = rng() > 0.5 ? "rgba(145,98,54,0.32)" : "rgba(48,28,14,0.30)";
    wctx.fillRect(0, y, 128, 2);
  }
  wctx.fillStyle = "rgba(40,40,40,0.45)";
  wctx.fillRect(10, 8, 6, 6);
  wctx.fillRect(112, 8, 6, 6);

  return {
    roadMap: configureTex(rc, 1, 2, true, maxAniso),
    roadBump: configureTex(rb, 1, 2, false, maxAniso),
    roadRough: configureTex(rr, 1, 2, false, maxAniso),
    stoneMap: configureTex(sc, 1, 2, true, maxAniso),
    stoneBump: configureTex(sb, 1, 2, false, maxAniso),
    hazardMap: configureTex(hc, 2, 1, true, maxAniso),
    rampMap: configureTex(rmc, 1, 1, true, maxAniso),
    grassMap: configureTex(grc, 1, 3, true, maxAniso),
    woodMap: configureTex(wc, 1, 1, true, maxAniso),
    shadowTex: new THREE.CanvasTexture(shc),
    glowTex: new THREE.CanvasTexture(glc),
  };
}
