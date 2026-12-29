// Heightfield-derived seamless PBR CanvasTextures: albedo, tangent-space normal, roughness & AO!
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
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Converts a seamless Float32 heightfield [0..1] into a wrapping tangent-space normal map canvas
function heightToNormalCanvas(h, w, hh, strength = 2.6) {
  const c = makeCanvas(w, hh);
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(w, hh);
  const d = img.data;
  const at = (x, y) => h[((y + hh) % hh) * w + ((x + w) % w)];
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      // Sobel filter for crisp, artifact-free bevel normals
      const tl = at(x - 1, y - 1), tc = at(x, y - 1), tr = at(x + 1, y - 1);
      const ml = at(x - 1, y),                        mr = at(x + 1, y);
      const bl = at(x - 1, y + 1), bc = at(x, y + 1), br = at(x + 1, y + 1);
      const dx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * strength;
      const dy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * strength;
      const nx = -dx;
      const ny = dy; // OpenGL tangent-space convention with flipY=true
      const nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      const idx = (y * w + x) * 4;
      d[idx]     = Math.round((nx * inv * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// Smooth seamless periodic value noise helper
function tileNoise2D(size, grid, rng) {
  const g = new Float32Array(grid * grid);
  for (let i = 0; i < g.length; i++) g[i] = rng();
  const out = new Float32Array(size * size);
  const sample = (gx, gy) => g[((gy % grid) + grid) % grid * grid + ((gx % grid) + grid) % grid];
  const smooth = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * grid;
    const iy = Math.floor(fy);
    const ty = smooth(fy - iy);
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * grid;
      const ix = Math.floor(fx);
      const tx = smooth(fx - ix);
      const a = sample(ix, iy) * (1 - tx) + sample(ix + 1, iy) * tx;
      const b = sample(ix, iy + 1) * (1 - tx) + sample(ix + 1, iy + 1) * tx;
      out[y * size + x] = a * (1 - ty) + b * ty;
    }
  }
  return out;
}

function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function byte(v) { return Math.round(clamp01(v) * 255); }

export function createTextures(maxAniso = 8) {
  const rng = createRng(9001);

  // -------------------------------------------------------------------------
  // 1. REALISTIC CRUSHED BALLAST & LOAM RAILBED (512x512 seamless PBR set)
  // -------------------------------------------------------------------------
  const RS = 256; // crisp 256 with multi-octave micro-detail + repeat(1,2) for zero memory bloat
  const rMacro = tileNoise2D(RS, 6, rng);
  const rMed = tileNoise2D(RS, 18, rng);
  const rFine = tileNoise2D(RS, 48, rng);
  const rH = new Float32Array(RS * RS);

  const rc = makeCanvas(RS, RS);
  const rr = makeCanvas(RS, RS);
  const rao = makeCanvas(RS, RS);
  const rctx = rc.getContext("2d");
  const rrctx = rr.getContext("2d");
  const raoctx = rao.getContext("2d");

  const rImg = rctx.createImageData(RS, RS);
  const rrImg = rrctx.createImageData(RS, RS);
  const raoImg = raoctx.createImageData(RS, RS);

  for (let y = 0; y < RS; y++) {
    for (let x = 0; x < RS; x++) {
      const i = y * RS + x;
      const u = x / RS;
      // Subtle compacted soil & track darkening under 3 lane centers
      const laneDist = Math.min(Math.abs(u - 0.165), Math.abs(u - 0.5), Math.abs(u - 0.835));
      const trackWear = Math.exp(-(laneDist * laneDist) / 0.0085);
      // Outer edge lush moss creep
      const edgeMoss = clamp01(Math.pow(Math.abs(u - 0.5) * 2.05, 3.0) * (0.55 + rMacro[i] * 0.85));
      // Crushed angular ballast stone heightfield
      const gravel = Math.abs(rFine[i] * 2 - 1) * 0.42 + rMed[i] * 0.38 + rMacro[i] * 0.20;
      const hVal = clamp01(gravel - trackWear * 0.16);
      rH[i] = hVal;

      // Natural warm granite/basalt earth colors (physically grounded ~0.16–0.44 sRGB range)
      const rockVar = (rMed[i] - 0.5) * 24 + (rFine[i] - 0.5) * 32;
      let red   = 104 + rockVar - trackWear * 26;
      let green = 92  + rockVar * 0.92 - trackWear * 22;
      let blue  = 78  + rockVar * 0.84 - trackWear * 20;

      // Patchy mossy crevices along outer shoulders & damp pockets
      const mossMask = clamp01(edgeMoss * 0.78 + (rMacro[i] > 0.68 ? (rMacro[i] - 0.68) * 1.6 : 0) * (1 - trackWear * 0.85));
      red   = red   * (1 - mossMask) + (46 + rFine[i] * 24) * mossMask;
      green = green * (1 - mossMask) + (98 + rFine[i] * 38) * mossMask;
      blue  = blue  * (1 - mossMask) + (42 + rFine[i] * 18) * mossMask;

      // Crevice AO & damp roughness
      const ao = clamp01(0.55 + hVal * 0.48 - trackWear * 0.08);
      const rough = clamp01(0.88 - trackWear * 0.26 - (rMacro[i] > 0.62 ? 0.12 : 0) + (rFine[i] - 0.5) * 0.12);

      const p = i * 4;
      rImg.data[p] = byte(red / 255); rImg.data[p + 1] = byte(green / 255); rImg.data[p + 2] = byte(blue / 255); rImg.data[p + 3] = 255;
      const rv = byte(rough);
      rrImg.data[p] = rv; rrImg.data[p + 1] = rv; rrImg.data[p + 2] = rv; rrImg.data[p + 3] = 255;
      const av = byte(ao);
      raoImg.data[p] = av; raoImg.data[p + 1] = av; raoImg.data[p + 2] = av; raoImg.data[p + 3] = 255;
    }
  }
  rctx.putImageData(rImg, 0, 0);
  rrctx.putImageData(rrImg, 0, 0);
  raoctx.putImageData(raoImg, 0, 0);

  // Sprinkle crisp individual angular ballast stones (seamless wrapped)
  for (let i = 0; i < 650; i++) {
    const px = rng() * RS;
    const py = rng() * RS;
    const sw = 1.6 + rng() * 3.8;
    const sh = 1.4 + rng() * 3.2;
    const v = rng();
    const shade = v > 0.68 ? 132 : v > 0.35 ? 96 : 64;
    const warm = Math.floor((rng() - 0.5) * 14);
    rctx.fillStyle = `rgb(${shade + warm},${shade - 4},${shade - 10})`;
    const ix = Math.floor(px) % RS;
    const iy = Math.floor(py) % RS;
    rctx.fillRect(px, py, sw, sh);
    rH[iy * RS + ix] = clamp01(rH[iy * RS + ix] + 0.18 + v * 0.22);
  }
  const rn = heightToNormalCanvas(rH, RS, RS, 3.0);

  // -------------------------------------------------------------------------
  // 2. WEATHERED MAYAN ASHLAR LIMESTONE (256x256 seamless PBR set)
  // -------------------------------------------------------------------------
  const SS = 256;
  const sMacro = tileNoise2D(SS, 5, rng);
  const sGrain = tileNoise2D(SS, 28, rng);
  const sStreak = tileNoise2D(SS, 14, rng);
  const sH = new Float32Array(SS * SS);

  const sc = makeCanvas(SS, SS);
  const sr = makeCanvas(SS, SS);
  const sctx = sc.getContext("2d");
  const srctx = sr.getContext("2d");
  const sImg = sctx.createImageData(SS, SS);
  const srImg = srctx.createImageData(SS, SS);

  const rows = 8;
  const cols = 4;
  const rowH = SS / rows;
  const colW = SS / cols;
  const blockTone = Array.from({ length: rows * cols }, () => (rng() - 0.5) * 30);
  const blockMoss = Array.from({ length: rows * cols }, () => rng() < 0.42 ? 0.35 + rng() * 0.55 : 0);

  for (let y = 0; y < SS; y++) {
    const r = Math.floor(y / rowH);
    const ry = y % rowH;
    const offX = (r % 2) * (colW * 0.5);
    for (let x = 0; x < SS; x++) {
      const i = y * SS + x;
      const sx = (x + offX) % SS;
      const c = Math.floor(sx / colW);
      const rx = sx % colW;
      const bIdx = r * cols + c;

      // Softly beveled mortar gap between carved blocks
      const mEdge = Math.min(rx, colW - rx, ry, rowH - ry);
      const bevel = clamp01((mEdge - 1.2) / 3.4);
      const grain = (sGrain[i] - 0.5) * 0.16;
      const hVal = clamp01(0.18 + bevel * 0.72 + grain);
      sH[i] = hVal;

      const rainMask = clamp01((Math.sin(x * 0.18 + sStreak[i] * 5.0) * 0.5 + 0.5) * (sMacro[i] * 0.65));
      const grimeBottom = clamp01((y / SS - 0.62) * 2.2) * 0.42;
      const mortarDark = 0.52 + bevel * 0.48;
      const tone = 112 + blockTone[bIdx] + (sGrain[i] - 0.5) * 22;

      let red   = (tone * 0.96 - rainMask * 16 - grimeBottom * 45) * mortarDark;
      let green = (tone * 1.00 - rainMask * 12 - grimeBottom * 34) * mortarDark;
      let blue  = (tone * 0.90 - rainMask * 18 - grimeBottom * 40) * mortarDark;

      // Lush moss settling into mortar joints & upper block lips
      const mossLip = clamp01((1 - bevel) * 0.68 + (ry < 7 ? blockMoss[bIdx] * (1 - ry / 7) : 0));
      const moss = clamp01(mossLip * (0.45 + sMacro[i] * 0.7));
      red   = red   * (1 - moss) + 46 * moss;
      green = green * (1 - moss) + 108 * moss;
      blue  = blue  * (1 - moss) + 48 * moss;

      const rough = clamp01(0.90 - (bevel < 0.2 ? 0.12 : 0) + (sGrain[i] - 0.5) * 0.10 - rainMask * 0.14);
      const p = i * 4;
      sImg.data[p] = byte(red / 255); sImg.data[p + 1] = byte(green / 255); sImg.data[p + 2] = byte(blue / 255); sImg.data[p + 3] = 255;
      const rv = byte(rough);
      srImg.data[p] = rv; srImg.data[p + 1] = rv; srImg.data[p + 2] = rv; srImg.data[p + 3] = 255;
    }
  }
  sctx.putImageData(sImg, 0, 0);
  srctx.putImageData(srImg, 0, 0);
  const sn = heightToNormalCanvas(sH, SS, SS, 3.8);

  // -------------------------------------------------------------------------
  // 3. PAINTED CORRUGATED TRAIN METAL (256x256 white-neutral for livery tint!)
  // -------------------------------------------------------------------------
  const MS = 256;
  const mNoise = tileNoise2D(MS, 18, rng);
  const mH = new Float32Array(MS * MS);
  const mc = makeCanvas(MS, MS);
  const mr = makeCanvas(MS, MS);
  const mctx = mc.getContext("2d");
  const mrctx = mr.getContext("2d");
  const mImg = mctx.createImageData(MS, MS);
  const mrImg = mrctx.createImageData(MS, MS);
  for (let y = 0; y < MS; y++) {
    const seamY = y % 64 < 2 || y % 64 > 62 ? 0.25 : 1.0;
    const rib = Math.sin((y / MS) * Math.PI * 2 * 16) * 0.5 + 0.5;
    const dirt = clamp01((y / MS - 0.65) * 2.5) * 0.22;
    for (let x = 0; x < MS; x++) {
      const i = y * MS + x;
      const seamX = x % 64 < 2 ? 0.25 : 1.0;
      const seam = Math.min(seamX, seamY);
      const rivet = ((x % 16 === 5 || x % 16 === 11) && (y % 64 === 6 || y % 64 === 58)) ? 0.35 : 0;
      const h = clamp01(0.45 + rib * 0.14 * (y < 140 ? 0.3 : 1) + rivet - (1 - seam) * 0.38);
      mH[i] = h;
      const base = clamp01(0.92 - (1 - seam) * 0.32 - dirt + (mNoise[i] - 0.5) * 0.08 + rivet * 0.1);
      const rough = clamp01(0.32 + dirt * 0.45 + (1 - seam) * 0.35 + (mNoise[i] - 0.5) * 0.12);
      const p = i * 4;
      const bv = byte(base);
      mImg.data[p] = bv; mImg.data[p + 1] = bv; mImg.data[p + 2] = bv; mImg.data[p + 3] = 255;
      const rv = byte(rough);
      mrImg.data[p] = rv; mrImg.data[p + 1] = rv; mrImg.data[p + 2] = rv; mrImg.data[p + 3] = 255;
    }
  }
  mctx.putImageData(mImg, 0, 0);
  mrctx.putImageData(mrImg, 0, 0);
  const mn = heightToNormalCanvas(mH, MS, MS, 2.4);

  // -------------------------------------------------------------------------
  // 4. WEATHED HAZARD STEEL PLATE (256x128)
  // -------------------------------------------------------------------------
  const hc = makeCanvas(256, 128);
  const hctx = hc.getContext("2d");
  hctx.fillStyle = "#efe9d8";
  hctx.fillRect(0, 0, 256, 128);
  hctx.fillStyle = "#cf2c24";
  for (let x = -128; x < 384; x += 48) {
    hctx.beginPath();
    hctx.moveTo(x, 128); hctx.lineTo(x + 24, 128); hctx.lineTo(x + 88, 0); hctx.lineTo(x + 64, 0);
    hctx.closePath();
    hctx.fill();
  }
  // Scuffed edge wear & rivets
  for (let i = 0; i < 240; i++) {
    hctx.fillStyle = rng() > 0.5 ? "rgba(65,52,44,0.22)" : "rgba(255,250,235,0.20)";
    hctx.fillRect(rng() * 256, rng() * 128, 3 + rng() * 10, 1 + rng() * 3);
  }
  hctx.fillStyle = "rgba(40,40,40,0.65)";
  for (const [rx, ry] of [[12, 12], [244, 12], [12, 116], [244, 116], [128, 12], [128, 116]]) {
    hctx.beginPath(); hctx.arc(rx, ry, 4, 0, Math.PI * 2); hctx.fill();
  }

  // -------------------------------------------------------------------------
  // 5. TIMBER & GRIP-TAPE RAMP DECK (256x512)
  // -------------------------------------------------------------------------
  const rmc = makeCanvas(256, 512);
  const rmctx = rmc.getContext("2d");
  rmctx.fillStyle = "#7a4e26";
  rmctx.fillRect(0, 0, 256, 512);
  const rmH = new Float32Array(256 * 256);
  for (let y = 0; y < 512; y += 32) {
    const shade = y % 64 === 0 ? "#855228" : "#9c6230";
    rmctx.fillStyle = shade;
    rmctx.fillRect(18, y + 1, 220, 29);
    // Plank wood grain
    for (let g = 0; g < 10; g++) {
      rmctx.fillStyle = rng() > 0.5 ? "rgba(255,215,165,0.10)" : "rgba(35,18,6,0.18)";
      rmctx.fillRect(18, y + 2 + g * 2.8, 220, 1.5);
    }
    // Steel hex bolts on sides
    rmctx.fillStyle = "#333940";
    rmctx.fillRect(26, y + 12, 6, 6);
    rmctx.fillRect(224, y + 12, 6, 6);
    rmctx.fillStyle = "rgba(0,0,0,0.45)";
    rmctx.fillRect(18, y + 30, 220, 2);
  }
  // Brushed safety steel curb trim + emerald grip strips
  rmctx.fillStyle = "#2b3d35";
  rmctx.fillRect(0, 0, 18, 512);
  rmctx.fillRect(238, 0, 18, 512);
  rmctx.fillStyle = "#34d399";
  rmctx.fillRect(4, 0, 8, 512);
  rmctx.fillRect(244, 0, 8, 512);
  // Crisp amber grip chevrons pointing straight UP the ramp
  rmctx.fillStyle = "#ffcf38";
  for (let y = 68; y < 480; y += 116) {
    rmctx.beginPath();
    rmctx.moveTo(128, y - 40); rmctx.lineTo(196, y + 18); rmctx.lineTo(166, y + 18);
    rmctx.lineTo(128, y - 14); rmctx.lineTo(90, y + 18); rmctx.lineTo(60, y + 18);
    rmctx.closePath();
    rmctx.fill();
    rmctx.strokeStyle = "#5c3408";
    rmctx.lineWidth = 3;
    rmctx.stroke();
  }
  for (let y = 0; y < 256; y++) {
    const seam = y % 16 === 0 ? 0.2 : 0.72;
    for (let x = 0; x < 256; x++) {
      rmH[y * 256 + x] = seam + (rng() - 0.5) * 0.14;
    }
  }
  const rmn = heightToNormalCanvas(rmH, 256, 256, 2.2);

  // -------------------------------------------------------------------------
  // 6. LUSH FOREST TURF & CLOVER (256x256 PBR pair)
  // -------------------------------------------------------------------------
  const GS = 256;
  const gNoise = tileNoise2D(GS, 12, rng);
  const gFine = tileNoise2D(GS, 38, rng);
  const gH = new Float32Array(GS * GS);
  const grc = makeCanvas(GS, GS);
  const grctx = grc.getContext("2d");
  const gImg = grctx.createImageData(GS, GS);
  for (let i = 0; i < GS * GS; i++) {
    const h = clamp01(gFine[i] * 0.6 + gNoise[i] * 0.4);
    gH[i] = h;
    const p = i * 4;
    gImg.data[p]     = byte((44 + gFine[i] * 38 + gNoise[i] * 20) / 255);
    gImg.data[p + 1] = byte((106 + gFine[i] * 58 + gNoise[i] * 26) / 255);
    gImg.data[p + 2] = byte((40 + gFine[i] * 26) / 255);
    gImg.data[p + 3] = 255;
  }
  grctx.putImageData(gImg, 0, 0);
  // Subtle dry leaves & grass blades
  for (let i = 0; i < 480; i++) {
    grctx.fillStyle = rng() > 0.85 ? "rgba(138,104,54,0.48)" : rng() > 0.45 ? "rgba(108,186,74,0.40)" : "rgba(22,68,26,0.42)";
    grctx.fillRect(rng() * GS, rng() * GS, 2 + rng() * 5, 1.5 + rng() * 3.5);
  }
  const grn = heightToNormalCanvas(gH, GS, GS, 2.5);

  // -------------------------------------------------------------------------
  // 7. CREOSOTE RAILROAD SLEEPER WOOD (256x64 PBR pair)
  // -------------------------------------------------------------------------
  const wc = makeCanvas(256, 64);
  const wctx = wc.getContext("2d");
  wctx.fillStyle = "#4d331d";
  wctx.fillRect(0, 0, 256, 64);
  const wH = new Float32Array(256 * 64);
  for (let y = 0; y < 64; y++) {
    const wave = Math.sin(y * 0.55) * 0.5 + 0.5;
    wctx.fillStyle = wave > 0.5 ? "rgba(116,78,42,0.34)" : "rgba(32,18,8,0.36)";
    wctx.fillRect(0, y, 256, 2);
    for (let x = 0; x < 256; x++) wH[y * 256 + x] = 0.42 + wave * 0.25 + (rng() - 0.5) * 0.16;
  }
  // Wood cracks
  wctx.fillStyle = "rgba(18,10,4,0.55)";
  for (let i = 0; i < 14; i++) wctx.fillRect(rng() * 220, rng() * 60, 18 + rng() * 44, 1.5);
  const wn = heightToNormalCanvas(wH, 256, 64, 2.0);

  // -------------------------------------------------------------------------
  // 8. SOFT CONTACT SHADOW, SUN HALO & DRIFTING MIST SPRITES
  // -------------------------------------------------------------------------
  const shc = makeCanvas(128, 128);
  const shctx = shc.getContext("2d");
  const sgr = shctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  sgr.addColorStop(0, "rgba(8,14,10,0.72)");
  sgr.addColorStop(0.45, "rgba(8,14,10,0.38)");
  sgr.addColorStop(0.8, "rgba(8,14,10,0.10)");
  sgr.addColorStop(1, "rgba(8,14,10,0)");
  shctx.fillStyle = sgr;
  shctx.fillRect(0, 0, 128, 128);

  const glc = makeCanvas(128, 128);
  const glctx = glc.getContext("2d");
  const ggr = glctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  ggr.addColorStop(0, "rgba(255,255,250,1.0)");
  ggr.addColorStop(0.18, "rgba(255,244,200,0.72)");
  ggr.addColorStop(0.5, "rgba(255,232,168,0.18)");
  ggr.addColorStop(1, "rgba(255,232,168,0)");
  glctx.fillStyle = ggr;
  glctx.fillRect(0, 0, 128, 128);

  const msc = makeCanvas(256, 128);
  const msctx = msc.getContext("2d");
  for (let i = 0; i < 6; i++) {
    const cx = 64 + rng() * 128;
    const cy = 54 + rng() * 24;
    const rx = 56 + rng() * 44;
    const mgr = msctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    mgr.addColorStop(0, "rgba(255,255,255,0.22)");
    mgr.addColorStop(0.55, "rgba(255,255,255,0.08)");
    mgr.addColorStop(1, "rgba(255,255,255,0)");
    msctx.fillStyle = mgr;
    msctx.beginPath();
    msctx.ellipse(cx, cy, rx, 38, 0, 0, Math.PI * 2);
    msctx.fill();
  }

  return {
    roadMap: configureTex(rc, 1, 2, true, maxAniso),
    roadNormal: configureTex(rn, 1, 2, false, maxAniso),
    roadRough: configureTex(rr, 1, 2, false, maxAniso),
    roadAo: configureTex(rao, 1, 2, false, maxAniso),
    stoneMap: configureTex(sc, 1, 2, true, maxAniso),
    stoneNormal: configureTex(sn, 1, 2, false, maxAniso),
    stoneRough: configureTex(sr, 1, 2, false, maxAniso),
    trainMetalMap: configureTex(mc, 1, 1, true, maxAniso),
    trainMetalNormal: configureTex(mn, 1, 1, false, maxAniso),
    trainMetalRough: configureTex(mr, 1, 1, false, maxAniso),
    hazardMap: configureTex(hc, 1, 1, true, maxAniso),
    rampMap: configureTex(rmc, 1, 1, true, maxAniso),
    rampNormal: configureTex(rmn, 1, 1, false, maxAniso),
    grassMap: configureTex(grc, 1, 3, true, maxAniso),
    grassNormal: configureTex(grn, 1, 3, false, maxAniso),
    woodMap: configureTex(wc, 1, 1, true, maxAniso),
    woodNormal: configureTex(wn, 1, 1, false, maxAniso),
    shadowTex: new THREE.CanvasTexture(shc),
    glowTex: new THREE.CanvasTexture(glc),
    mistTex: new THREE.CanvasTexture(msc),
  };
}
