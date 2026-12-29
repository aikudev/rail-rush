// Three.js WebGL Engine: Curved-world shader, dynamic biomes, shadows, pooling & full gameplay physics
import * as THREE from "../vendor/three.module.min.js";
import {
  BIOMES, CAR_H, GRAV, JET_Y, LANE_W, SEED, TRAIN_PALETTE,
  OUTFITS, BOARDS, hash3, getBoardDurMax, getPermMult, todayDayIndex,
} from "./data.js";
import { createTextures } from "./textures.js";
import {
  makeCurved, buildHero, buildBoard, buildTrain, buildRamp, buildBarrier,
  buildDrone, buildPickup, buildCorridorTile, buildFarPyramid, buildGhostFlag,
} from "./models.js";

function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function disposeGroup(obj) {
  obj.traverse((o) => {
    if (!o.isMesh) return;
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m && !m.userData?.shared) m.dispose();
      }
    }
  });
}

export class RailRushEngine {
  constructor(canvas, save, sound, onEvent) {
    this.canvas = canvas;
    this.save = save;
    this.sound = sound;
    this.onEvent = onEvent;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = BIOMES[0].exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(BIOMES[0].fog, BIOMES[0].fogDens);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(62, 1, 0.3, 250);
    this.tex = createTextures(Math.min(8, this.renderer.capabilities.getMaxAnisotropy()));

    // Pre-bake 4 tiny PMREM environment maps (one per biome) for real sky/sun reflections on rails, trains & gold!
    this.envMaps = this._buildBiomeEnvs();
    this.scene.environment = this.envMaps[0];
    this.scene.environmentIntensity = 0.85;
    this.curBiomeIdx = 0;
    this.lastAnnouncedBiome = 0;
    this.fxFlash = 0;
    this.fxFlashCol = "rgba(255,255,255,0)";

    // Shared curved-world uniforms
    this.uCurve = {
      x: { value: 0.00028 },
      y: { value: 0.0014 },
      z: { value: 0.0 },
    };

    // Atmospheric Sky Dome GLSL shader: Rayleigh gradient + Mie solar corona + drifting FBM clouds!
    this.skyUniforms = {
      top: { value: new THREE.Color(BIOMES[0].skyTop) },
      mid: { value: new THREE.Color(BIOMES[0].skyMid) },
      bot: { value: new THREE.Color(BIOMES[0].skyBot) },
      cloudCol: { value: new THREE.Color(BIOMES[0].cloudCol) },
      sunCol: { value: new THREE.Color(BIOMES[0].sunCol) },
      sunDir: { value: new THREE.Vector3(0.32, 0.38, -0.87).normalize() },
      time: { value: 0 },
    };
    const skyGeo = new THREE.SphereGeometry(205, 32, 18);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 top; uniform vec3 mid; uniform vec3 bot;
        uniform vec3 cloudCol; uniform vec3 sunCol; uniform vec3 sunDir;
        uniform float time;
        varying vec3 vDir;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise(vec2 p){
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float fbm(vec2 p){
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.04; a *= 0.5; }
          return v;
        }
        void main(){
          float h = clamp(vDir.y * 1.48 + 0.12, 0.0, 1.0);
          vec3 col = h < 0.36 ? mix(bot, mid, h / 0.36) : mix(mid, top, (h - 0.36) / 0.64);
          // Soft horizon Mie haze & solar corona
          float sunDot = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
          col += sunCol * (pow(sunDot, 10.0) * 0.24 + pow(sunDot, 180.0) * 0.95);
          // Volumetric-style drifting soft clouds above horizon
          if (vDir.y > 0.02) {
            vec2 uv = vDir.xz / (vDir.y + 0.22) * 1.15 + vec2(time * 0.018, time * 0.008);
            float c = smoothstep(0.46, 0.78, fbm(uv));
            float fade = smoothstep(0.02, 0.26, vDir.y) * smoothstep(0.95, 0.55, vDir.y);
            vec3 litCloud = mix(cloudCol * 0.88, sunCol, pow(sunDot, 3.0) * 0.35);
            col = mix(col, litCloud, c * fade * 0.55);
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);

    // Subtle atmospheric sun halo sprite
    this.sunSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.tex.glowTex, color: BIOMES[0].sunCol, transparent: true, opacity: 0.72, fog: false, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    this.sunSprite.scale.set(42, 42, 1);
    this.scene.add(this.sunSprite);

    // Three-point lighting: cool-sky/warm-earth hemi + directional sun key + subtle backlight rim!
    this.hemi = new THREE.HemisphereLight(BIOMES[0].hemiSky, BIOMES[0].hemiGround, BIOMES[0].hemiInt);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(BIOMES[0].sunCol, BIOMES[0].sunInt);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 75;
    this.sun.shadow.camera.left = -14;
    this.sun.shadow.camera.right = 14;
    this.sun.shadow.camera.top = 18;
    this.sun.shadow.camera.bottom = -18;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.035;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.rimLight = new THREE.DirectionalLight(BIOMES[0].rimCol, 0.55);
    this.rimLight.position.set(-10, 9, -18);
    this.scene.add(this.rimLight);

    // Shared corridor PBR materials (true tangent-space normal maps + roughness + AO!)
    this.matCache = {
      road: makeCurved(new THREE.MeshStandardMaterial({
        map: this.tex.roadMap, normalMap: this.tex.roadNormal, normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: this.tex.roadRough, aoMap: this.tex.roadAo, aoMapIntensity: 0.75,
        roughness: 0.92, envMapIntensity: 0.55, color: BIOMES[0].groundTint,
      }), this.uCurve),
      grass: makeCurved(new THREE.MeshStandardMaterial({
        map: this.tex.grassMap, normalMap: this.tex.grassNormal, normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.86, envMapIntensity: 0.45, color: BIOMES[0].grassTint,
      }), this.uCurve),
      stone: makeCurved(new THREE.MeshStandardMaterial({
        map: this.tex.stoneMap, normalMap: this.tex.stoneNormal, normalScale: new THREE.Vector2(1.25, 1.25),
        roughnessMap: this.tex.stoneRough, roughness: 0.88, envMapIntensity: 0.5, color: 0xffffff,
      }), this.uCurve),
      arch: makeCurved(new THREE.MeshStandardMaterial({
        color: 0x4b5c52, normalMap: this.tex.stoneNormal, normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.84, envMapIntensity: 0.55,
      }), this.uCurve),
      moss: makeCurved(new THREE.MeshStandardMaterial({ color: 0x388644, roughness: 0.82, envMapIntensity: 0.4 }), this.uCurve),
      trunk: makeCurved(new THREE.MeshStandardMaterial({ color: 0x5c3a21, normalMap: this.tex.woodNormal, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.90 }), this.uCurve),
      leafA: makeCurved(new THREE.MeshStandardMaterial({ color: 0x267536, roughness: 0.72, envMapIntensity: 0.48 }), this.uCurve),
      leafB: makeCurved(new THREE.MeshStandardMaterial({ color: 0x489e47, roughness: 0.68, envMapIntensity: 0.52 }), this.uCurve),
      rail: makeCurved(new THREE.MeshStandardMaterial({ color: 0xd0d8e0, roughness: 0.20, metalness: 0.94, envMapIntensity: 1.55 }), this.uCurve),
      railBase: makeCurved(new THREE.MeshStandardMaterial({ color: 0x3c2e28, roughness: 0.68, metalness: 0.62, envMapIntensity: 0.7 }), this.uCurve),
      sleeper: makeCurved(new THREE.MeshStandardMaterial({ map: this.tex.woodMap, normalMap: this.tex.woodNormal, normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.88 }), this.uCurve),
      winAmber: makeCurved(new THREE.MeshBasicMaterial({ color: 0xffc668 }), this.uCurve),
      winTeal: makeCurved(new THREE.MeshBasicMaterial({ color: 0x62ecd6 }), this.uCurve),
    };
    Object.values(this.matCache).forEach((m) => { m.userData.shared = true; });

    // World groups
    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.tileMap = new Map();
    this.obsMap = new Map();
    this.coinMap = new Map();
    this.pupMap = new Map();
    this.lobbyGroup = new THREE.Group();
    this.scene.add(this.lobbyGroup);

    // Far horizon Mayan pyramid (uncurved landmark so it sits proudly on the skyline!)
    this.pyramid = buildFarPyramid(null);
    this.scene.add(this.pyramid);

    // Best-distance ghost flag
    this.ghostFlag = buildGhostFlag(this.uCurve);
    this.ghostFlag.visible = false;
    this.scene.add(this.ghostFlag);

    // Hero + contact shadow + 4 hoverboard meshes
    this.hero = buildHero(OUTFITS[this.save.outfit % OUTFITS.length], this.uCurve);
    this.scene.add(this.hero.root);

    this.boardMeshes = [0, 1, 2, 3].map((i) => {
      const m = buildBoard(i, this.uCurve);
      m.visible = false;
      this.scene.add(m);
      return m;
    });

    this.heroShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.5),
      new THREE.MeshBasicMaterial({ map: this.tex.shadowTex, transparent: true, depthWrite: false, opacity: 0.72 })
    );
    this.heroShadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.heroShadow);

    // Chaser Drone
    this.drone = buildDrone(this.uCurve);
    this.scene.add(this.drone);

    // Instanced weather (angled rain streaks + drifting fireflies!)
    this._initWeather();
    // Low-lying atmospheric jungle mist sheets (subtle depth layers far down corridor!)
    this._initValleyMist();
    // Pooled 3D burst particles
    this._initParticles();
    // Static Lobby props
    this._buildLobbyProps();

    // Runtime state
    this.mode = "title"; // "title" | "play" | "paused" | "revive" | "highscore"
    this.gt = 0;
    this.idleT = 0;
    this.rngStep = 1;
    this.nextId = 1;
    this.nextChunkZ = 34;
    this.distRun = 0;
    this.speed = 14.5;
    this.runCoins = 0;
    this.bonusScore = 0;
    this.targetLane = 0;
    this.prevLane = 0;
    this.px = 0;
    this.prevPx = 0;
    this.py = 0;
    this.pvy = 0;
    this.groundH = 0;
    this.camX = 0;
    this.camY = 0;
    this.camRoll = 0;
    this.camFov = 64;
    this.crouchAmt = 0;
    this.landSquash = 0;
    this.laneVel = 0;
    this.lastGroundAt = -10;
    this.shakeUntil = -10;
    this.jumpReq = -10;
    this.rollReq = -10;
    this.rollPending = false;
    this.rollUntil = -10;
    this.rollStart = -10;
    this.stumbleUntil = -10;
    this.invulnUntil = -10;
    this.jetUntil = -10; this.jetMax = 6; this.jetNextZ = -40;
    this.magUntil = -10; this.magMax = 8;
    this.shoeUntil = -10; this.shoeMax = 8;
    this.multUntil = -10; this.multMax = 10;
    this.boardUntil = -10;
    this.reviveUsed = 0;
    this.reviveEnd = -10;
    this.runRelics = 0; this.runStones = 0; this.runNear = 0; this.runDucks = 0;
    this.lastNearId = -999; this.lastDuckId = -999;
    this.ghostPassed = false;
    this.banner = ""; this.bannerCol = "#fde047"; this.bannerAt = -10;
    this.obs = []; this.coins = []; this.pups = [];
    this.biomeColorCur = { ...BIOMES[0] };
    this._tmpCol = new THREE.Color();

    this.applyQuality(this.save.quality);
    this.resize();
    this._syncTiles(0, true);
    this._updateLobbyVisuals(0);
  }

  _initWeather() {
    // 180 instanced angled rain streaks
    const rainGeo = new THREE.BoxGeometry(0.035, 0.95, 0.035);
    const rainMat = new THREE.MeshBasicMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.42, depthWrite: false });
    this.rainCount = 180;
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, this.rainCount);
    this.rainMesh.frustumCulled = false;
    this.rainSeeds = [];
    this._dummy = new THREE.Object3D();
    for (let i = 0; i < this.rainCount; i++) {
      this.rainSeeds.push({
        x: (hash3(42, i, 1) - 0.5) * 18,
        y: hash3(42, i, 2) * 14,
        z: -hash3(42, i, 3) * 44,
        sp: 18 + hash3(42, i, 4) * 10,
      });
    }
    this.scene.add(this.rainMesh);

    // 45 floating golden jungle fireflies / sunlit pollen
    const ffGeo = new THREE.OctahedronGeometry(0.11, 0);
    this.ffMat = new THREE.MeshBasicMaterial({ color: 0xffe875, transparent: true, opacity: 0.85 });
    this.ffCount = 45;
    this.ffMesh = new THREE.InstancedMesh(ffGeo, this.ffMat, this.ffCount);
    this.ffMesh.frustumCulled = false;
    this.ffSeeds = [];
    for (let i = 0; i < this.ffCount; i++) {
      this.ffSeeds.push({
        x: (hash3(77, i, 1) - 0.5) * 15,
        y: 1.5 + hash3(77, i, 2) * 6.5,
        z: -hash3(77, i, 3) * 48,
        ph: hash3(77, i, 4) * Math.PI * 2,
      });
    }
    this.scene.add(this.ffMesh);
  }

  _initParticles() {
    const maxP = 120;
    const geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.pMesh = new THREE.InstancedMesh(geo, mat, maxP);
    this.pMesh.frustumCulled = false;
    this.pPool = Array.from({ length: maxP }, () => ({ active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, s: 1 }));
    this.pHead = 0;
    for (let i = 0; i < maxP; i++) {
      this._dummy.position.set(0, -100, 0);
      this._dummy.scale.setScalar(0.001);
      this._dummy.updateMatrix();
      this.pMesh.setMatrixAt(i, this._dummy.matrix);
      this.pMesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.scene.add(this.pMesh);
  }

  _spawnBurst(x, y, z, color, count = 6, spread = 4, up = 4.5, size = 0.75, life = 0.35) {
    const c = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const p = this.pPool[this.pHead];
      this.pHead = (this.pHead + 1) % this.pPool.length;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.35;
      p.y = y + (Math.random() - 0.5) * 0.25;
      p.z = z + (Math.random() - 0.5) * 0.35;
      p.vx = (Math.random() - 0.5) * spread;
      p.vy = up * (0.4 + Math.random() * 0.8);
      p.vz = (Math.random() - 0.5) * spread;
      p.life = life * (0.7 + Math.random() * 0.6);
      p.maxLife = p.life;
      p.s = size * (0.7 + Math.random() * 0.6);
      this.pMesh.setColorAt(this.pHead === 0 ? this.pPool.length - 1 : this.pHead - 1, c);
    }
    if (this.pMesh.instanceColor) this.pMesh.instanceColor.needsUpdate = true;
  }

  _buildLobbyProps() {
    const tL = buildTrain(1, 11, this.tex, this.uCurve, false);
    tL.position.set(-LANE_W, 0, -14);
    const rR = buildRamp(7, this.tex, this.uCurve);
    rR.position.set(LANE_W, 0, -11);
    const tR = buildTrain(0, 11, this.tex, this.uCurve, false);
    tR.position.set(LANE_W, 0, -20);
    this.lobbyGroup.add(tL, rR, tR);
  }

  _buildBiomeEnvs() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const envs = BIOMES.map((b) => {
      const s = new THREE.Scene();
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(12, 16, 10),
        new THREE.ShaderMaterial({
          side: THREE.BackSide,
          uniforms: {
            t: { value: new THREE.Color(b.skyTop) },
            m: { value: new THREE.Color(b.skyBot) },
            g: { value: new THREE.Color(b.hemiGround) },
            sc: { value: new THREE.Color(b.sunCol) },
          },
          vertexShader: `varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
          fragmentShader: `
            uniform vec3 t; uniform vec3 m; uniform vec3 g; uniform vec3 sc;
            varying vec3 d;
            void main(){
              vec3 sky = d.y > 0.0 ? mix(m, t, clamp(d.y * 1.4, 0.0, 1.0)) : mix(m * 0.55, g, clamp(-d.y * 2.0, 0.0, 1.0));
              float sun = pow(max(dot(normalize(d), normalize(vec3(0.4, 0.45, -0.8))), 0.0), 18.0);
              gl_FragColor = vec4(sky + sc * sun * 1.4, 1.0);
            }
          `,
        })
      );
      s.add(dome);
      const rt = pmrem.fromScene(s, 0.04);
      dome.geometry.dispose();
      dome.material.dispose();
      return rt.texture;
    });
    pmrem.dispose();
    return envs;
  }

  _initValleyMist() {
    this.mistPlanes = [];
    this.mistMat = new THREE.MeshBasicMaterial({
      map: this.tex.mistTex, color: BIOMES[0].fog, transparent: true, opacity: 0.24,
      depthWrite: false, fog: false,
    });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 9.5), this.mistMat);
      m.userData.baseZ = -(28 + i * 22);
      m.userData.phase = i * 1.7;
      m.position.set(0, 2.2 + (i % 2) * 1.1, m.userData.baseZ);
      this.scene.add(m);
      this.mistPlanes.push(m);
    }
  }

  applyQuality(q) {
    this.save.quality = q;
    const dpr = q === "smooth" ? 1.0 : q === "standard" ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2.0);
    this.renderer.setPixelRatio(dpr);
    const hasSh = q !== "smooth";
    this.sun.castShadow = hasSh;
    this.renderer.shadowMap.enabled = hasSh;
    const smSize = q === "max" ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== smSize) {
      this.sun.shadow.mapSize.set(smSize, smSize);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    this.rainMesh.visible = hasSh && (this.curBiome?.rain ?? false);
    this.ffMesh.visible = hasSh;
    if (this.mistPlanes) this.mistPlanes.forEach((m) => (m.visible = hasSh));
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = Math.max(0.35, w / Math.max(1, h));
    this.camera.updateProjectionMatrix();
  }

  syncOutfitAndBoard() {
    this.hero.setOutfit(OUTFITS[this.save.outfit % OUTFITS.length]);
    this.boardMeshes.forEach((m, i) => { m.visible = false; });
  }

  getScore() {
    const pm = getPermMult(this.save);
    return Math.floor(this.distRun * 1.5) * pm * (this.multUntil > this.gt ? 2 : 1) + this.bonusScore;
  }

  getMult() {
    const pm = getPermMult(this.save);
    return pm * (1 + (this.multUntil > this.gt ? 1 : 0)) * (1 + Math.floor(this.distRun / 300));
  }

  getReviveCost() {
    return this.reviveUsed === 0 ? 1 : this.reviveUsed === 1 ? 2 : this.reviveUsed === 2 ? 4 : 8;
  }

  showBanner(text, col = "#fde047") {
    this.banner = text;
    this.bannerCol = col;
    this.bannerAt = this.gt;
  }

  _haptic(kind = "light") {
    if (!this.save.hapticsOn || !navigator.vibrate) return;
    navigator.vibrate(kind === "strong" ? 35 : kind === "medium" ? 18 : 8);
  }

  _clearDynamicMeshes() {
    for (const m of this.obsMap.values()) { this.worldGroup.remove(m); disposeGroup(m); }
    for (const m of this.coinMap.values()) { this.worldGroup.remove(m); disposeGroup(m); }
    for (const m of this.pupMap.values()) { this.worldGroup.remove(m); disposeGroup(m); }
    this.obsMap.clear();
    this.coinMap.clear();
    this.pupMap.clear();
    this.obs = [];
    this.coins = [];
    this.pups = [];
  }

  startRun() {
    this.sound.unlock();
    this._clearDynamicMeshes();
    this.mode = "play";
    this.gt = 0;
    this.distRun = 0;
    this.speed = 14.5;
    this.runCoins = 0;
    this.bonusScore = 0;
    this.targetLane = 0; this.prevLane = 0;
    this.px = 0; this.prevPx = 0; this.py = 0; this.pvy = 0; this.groundH = 0;
    this.camX = 0; this.camY = 0; this.camRoll = 0; this.camFov = 64;
    this.crouchAmt = 0; this.landSquash = 0; this.laneVel = 0;
    this.lastGroundAt = -10; this.shakeUntil = -10;
    this.jumpReq = -10; this.rollReq = -10; this.rollPending = false; this.rollUntil = -10; this.rollStart = -10;
    this.stumbleUntil = -10; this.invulnUntil = -10;
    this.jetUntil = -10; this.magUntil = -10; this.shoeUntil = -10; this.multUntil = -10; this.boardUntil = -10;
    this.reviveUsed = 0; this.runRelics = 0; this.runStones = 0; this.runNear = 0; this.runDucks = 0;
    this.lastNearId = -999; this.lastDuckId = -999; this.ghostPassed = false;
    this.bannerAt = -10; this.nextChunkZ = 34; this.rngStep = 1;
    this.lobbyGroup.visible = false;
    this.hero.jetpack.visible = false;
    this.hero.heldMag.visible = false;
    this._syncTiles(0, false);
    this._haptic("medium");
    this.sound.startMusic();
    this.onEvent("mode", "play");
  }

  pause() {
    if (this.mode !== "play") return;
    this.mode = "paused";
    this.sound.stopMusic();
    this._haptic("light");
    this.onEvent("mode", "paused");
  }

  resume() {
    if (this.mode !== "paused") return;
    this.mode = "play";
    this.sound.startMusic();
    this._haptic("light");
    this.onEvent("mode", "play");
  }

  goHome() {
    this._clearDynamicMeshes();
    this.mode = "title";
    this.distRun = 0;
    this.py = 0; this.pvy = 0; this.px = 0; this.camX = 0; this.camY = 0; this.camRoll = 0;
    this.groundH = 0; this.stumbleUntil = -10; this.invulnUntil = -10;
    this.jetUntil = -10; this.magUntil = -10; this.shoeUntil = -10; this.multUntil = -10; this.boardUntil = -10;
    this.hero.jetpack.visible = false;
    this.hero.heldMag.visible = false;
    this.ghostFlag.visible = false;
    this.lobbyGroup.visible = true;
    this.sound.stopMusic();
    this._syncTiles(0, true);
    this.onEvent("mode", "title");
  }

  activateBoard() {
    if (this.mode !== "play") return;
    if (this.save.boards > 0 && this.boardUntil <= this.gt && this.jetUntil <= this.gt) {
      const bd = BOARDS[this.save.boardStyle % BOARDS.length];
      this.save.boards--;
      this.boardUntil = this.gt + getBoardDurMax(this.save);
      this.showBanner(`${bd.name.toUpperCase()} · ${bd.perk}!`, bd.perkCol);
      this._spawnBurst(this.px, this.py + 0.5, -this.distRun, bd.main, 14, 7, 5, 1.0, 0.45);
      this.sound.boardOn(this.save.boardStyle);
      this._haptic("medium");
      this.onEvent("save");
    }
  }

  inputLane(dir) {
    if (this.mode !== "play") return;
    const cur = clamp(Math.round(this.px / LANE_W), -1, 1);
    const next = clamp(this.targetLane + dir, -1, 1);
    if (next !== this.targetLane) {
      this.prevLane = cur;
      this.targetLane = next;
      this.sound.lane();
      this._haptic("light");
    }
  }

  inputJump() {
    if (this.mode !== "play" || this.jetUntil > this.gt) return;
    this.jumpReq = this.gt;
  }

  inputRoll() {
    if (this.mode !== "play" || this.jetUntil > this.gt) return;
    this.rollReq = this.gt;
  }

  revive() {
    if (this.mode !== "revive") return;
    const cost = this.getReviveCost();
    if (this.save.stones < cost) return;
    this.save.stones -= cost;
    this.reviveUsed++;
    this.invulnUntil = this.gt + 2.6;
    this.stumbleUntil = -10;
    const pz = -this.distRun;
    this.obs = this.obs.filter((o) => {
      const keep = o.z < pz - 28 || o.z > pz + 6;
      if (!keep) {
        const m = this.obsMap.get(o.id);
        if (m) { this.worldGroup.remove(m); disposeGroup(m); this.obsMap.delete(o.id); }
      }
      return keep;
    });
    this._spawnBurst(this.px, this.py + 1.0, pz - 1, 0xe879f9, 24, 12, 8, 1.3, 0.72);
    this.fxFlash = 0.55; this.fxFlashCol = "rgba(232,121,249,0.38)";
    this.showBanner("REVIVED!", "#e879f9");
    this.sound.revive();
    this.sound.startMusic();
    this._haptic("strong");
    this.mode = "play";
    this.onEvent("save");
    this.onEvent("mode", "play");
  }

  skipRevive() {
    if (this.mode !== "revive") return;
    const sc = this.getScore();
    const isBest = sc > this.save.bestScore && sc > 0;
    this.save.totalCoins += this.runCoins;
    this.save.bestScore = Math.max(this.save.bestScore, sc);
    this.save.topRuns = [
      ...this.save.topRuns,
      { score: sc, dist: Math.floor(this.distRun), coins: this.runCoins, outfit: this.save.outfit },
    ].sort((a, b) => b.score - a.score).slice(0, 5);
    this.onEvent("save");
    if (isBest) {
      this.mode = "highscore";
      this.sound.highScore();
      this.onEvent("highscore", { score: sc, dist: Math.floor(this.distRun) });
    } else {
      this.goHome();
    }
  }

  _makeTrackTile(tileIdx) {
    const g = new THREE.Group();
    // Sunlit crushed-ballast roadbed plane (8.2m x 12m, subdivided + UV2 for aoMap!)
    const roadGeo = new THREE.PlaneGeometry(8.2, 12.02, 2, 6);
    roadGeo.setAttribute("uv2", roadGeo.attributes.uv);
    const road = new THREE.Mesh(roadGeo, this.matCache.road);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    g.add(road);

    // Grass-topped flanking platforms
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.50, 12.02, 1, 1, 4), this.matCache.grass);
      curb.position.set(side * 5.05, 0.25, 0);
      curb.receiveShadow = true;
      g.add(curb);
    }

    // 6 realistic T-profile steel rails (oxidized wide base flange + shiny sky-reflecting railhead!)
    for (const rx of [-3.28, -1.92, -0.68, 0.68, 1.92, 3.28]) {
      const rBase = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 12.02, 1, 1, 4), this.matCache.railBase);
      rBase.position.set(rx, 0.042, 0);
      const rHead = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.08, 12.02, 1, 1, 4), this.matCache.rail);
      rHead.position.set(rx, 0.095, 0);
      rHead.receiveShadow = true;
      g.add(rBase, rHead);
    }
    // Creosote timber sleepers + iron tie-plates under each rail!
    for (let z = -5.2; z <= 5.2; z += 1.50) {
      for (const lx of [-LANE_W, 0, LANE_W]) {
        const sl = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.065, 0.34), this.matCache.sleeper);
        sl.position.set(lx, 0.025, z);
        sl.receiveShadow = true;
        g.add(sl);
        for (const ox of [-0.68, 0.68]) {
          const plate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.26), this.matCache.railBase);
          plate.position.set(lx + ox, 0.055, z);
          g.add(plate);
        }
      }
    }

    const corr = buildCorridorTile(tileIdx, this.tex, this.uCurve, this.matCache);
    g.add(corr);
    g.position.set(0, 0, -(tileIdx * 12 + 6));
    g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    return g;
  }

  _syncTiles(curTile, lobby = false) {
    const start = curTile - 1;
    const end = curTile + (lobby ? 11 : 12);
    for (const [idx, mesh] of this.tileMap.entries()) {
      if (idx < start || idx > end) {
        this.worldGroup.remove(mesh);
        disposeGroup(mesh);
        this.tileMap.delete(idx);
      }
    }
    for (let i = start; i <= end; i++) {
      if (!this.tileMap.has(i)) {
        const t = this._makeTrackTile(i);
        this.tileMap.set(i, t);
        this.worldGroup.add(t);
      }
    }
  }

  _spawnChunk() {
    const step = this.rngStep;
    const lanes = [-1, 0, 1];
    // Deterministic Fisher-Yates shuffle
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(hash3(SEED, step, 10 + i) * (i + 1));
      [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
    }
    const [lA, lB, lC] = lanes.map((l) => l * LANE_W);
    const maxPat = this.distRun < 140 ? 4 : this.distRun < 360 ? 6 : 7;
    const pat = Math.floor(hash3(SEED, step, 1) * maxPat);
    const colA = Math.floor(hash3(SEED, step, 2) * TRAIN_PALETTE.length);
    const colB = Math.floor(hash3(SEED, step, 3) * TRAIN_PALETTE.length);
    const cz = -this.nextChunkZ;

    const addObs = (k, x, z, len, col = 0) => {
      const id = this.nextId++;
      this.obs.push({ id, k, x, z, len, col });
      let m;
      if (k === "car" || k === "moving") m = buildTrain(col, len, this.tex, this.uCurve, k === "moving");
      else if (k === "ramp") m = buildRamp(len, this.tex, this.uCurve);
      else m = buildBarrier(k, this.tex, this.uCurve);
      m.position.set(x, 0, z);
      m.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
      this.obsMap.set(id, m);
      this.worldGroup.add(m);
    };
    const addCoin = (x, y, z) => {
      const id = this.nextId++;
      this.coins.push({ id, x, y, z });
      const m = buildPickup("coin", this.uCurve);
      m.position.set(x, y, z);
      this.coinMap.set(id, m);
      this.worldGroup.add(m);
    };
    const addPup = (k, x, y, z) => {
      const id = this.nextId++;
      this.pups.push({ id, k, x, y, z });
      const m = buildPickup(k, this.uCurve);
      m.position.set(x, y, z);
      this.pupMap.set(id, m);
      this.worldGroup.add(m);
    };

    const jetClear = this.jetUntil > this.gt && this.jetUntil - this.gt < 1.5;
    if (!jetClear) {
      if (pat === 0) {
        addObs("low", lA, cz - 8, 0.6);
        addObs("high", lB, cz - 14, 0.6);
        for (let i = 0; i < 5; i++) addCoin(lA, 0.72 + Math.sin((i / 4) * Math.PI) * 1.15, cz - 4 - i * 2.0);
        for (let i = 0; i < 5; i++) addCoin(lC, 0.72, cz - 6 - i * 2.6);
      } else if (pat === 1) {
        addObs("ramp", lA, cz - 4.5, 7, colA);
        addObs("car", lA, cz - 13.5, 11, colA);
        addObs("low", lB, cz - 10, 0.6);
        for (let i = 0; i < 4; i++) addCoin(lA, 1.25 + i * 0.58, cz - 1.5 - i * 1.6);
        for (let i = 0; i < 5; i++) addCoin(lA, CAR_H + 0.78, cz - 9 - i * 2.0);
        for (let i = 0; i < 4; i++) addCoin(lC, 0.72, cz - 6 - i * 2.5);
      } else if (pat === 2) {
        addObs("ramp", lA, cz - 4.5, 7, colA);
        addObs("car", lA, cz - 13.5, 11, colA);
        addObs("car", lB, cz - 13.5, 11, colB);
        addObs("high", lC, cz - 11, 0.6);
        for (let i = 0; i < 4; i++) addCoin(lA, 1.25 + i * 0.58, cz - 1.5 - i * 1.6);
        for (let i = 0; i < 4; i++) addCoin(lB, CAR_H + 0.78, cz - 10 - i * 2.0);
        for (let i = 0; i < 5; i++) addCoin(lC, 0.72, cz - 6 - i * 2.4);
      } else if (pat === 3) {
        addObs("tall", lA, cz - 10, 0.7);
        addObs("high", lB, cz - 10, 0.6);
        for (let i = 0; i < 5; i++) addCoin(lB, 0.72, cz - 5 - i * 2.4);
        for (let i = 0; i < 5; i++) addCoin(lC, 0.72, cz - 5 - i * 2.4);
      } else if (pat === 4) {
        addObs("moving", lA, cz - 28, 11, colA);
        addObs("ramp", lB, cz - 4.5, 7, colB);
        addObs("car", lB, cz - 13.5, 11, colB);
        for (let i = 0; i < 5; i++) addCoin(lB, CAR_H + 0.78, cz - 9 - i * 2.0);
        for (let i = 0; i < 5; i++) addCoin(lC, 0.72, cz - 8 - i * 2.6);
      } else if (pat === 5) {
        addObs("ramp", lA, cz - 4.5, 7, colA);
        addObs("car", lA, cz - 13.5, 11, colA);
        addObs("car", lA, cz - 28, 10, colB);
        addObs("high", lB, cz - 14, 0.6);
        for (let i = 0; i < 7; i++) addCoin(lA, CAR_H + 0.78, cz - 9 - i * 3.3);
        for (let i = 0; i < 4; i++) addCoin(lC, 0.72, cz - 10 - i * 2.8);
      } else {
        addObs("tall", lA, cz - 8, 0.7);
        addObs("low", lB, cz - 8, 0.6);
        addObs("tall", lC, cz - 20, 0.7);
        for (let i = 0; i < 4; i++) addCoin(lC, 0.72, cz - 4 - i * 2.2);
        for (let i = 0; i < 4; i++) addCoin(lA, 0.72, cz - 16 - i * 2.2);
      }

      if (this.distRun > 40 && hash3(SEED, step, 4) < 0.34) {
        const pr = hash3(SEED, step, 5);
        const pk = pr < 0.18 ? "jet" : pr < 0.36 ? "mag" : pr < 0.54 ? "shoe" : pr < 0.72 ? "mult" : pr < 0.85 ? "board" : pr < 0.94 ? "relic" : "stone";
        const pos =
          pat === 0 ? [lC, 0.95, cz - 12] :
          pat === 1 ? [lA, CAR_H + 0.95, cz - 13.5] :
          pat === 2 ? [lB, CAR_H + 0.95, cz - 13.5] :
          pat === 3 ? [lC, 0.95, cz - 10] :
          pat === 4 ? [lB, CAR_H + 0.95, cz - 13.5] :
          pat === 5 ? [lA, CAR_H + 0.95, cz - 28] :
          [lB, 0.95, cz - 20];
        addPup(pk, pos[0], pos[1], pos[2]);
      }
    }
    this.rngStep++;
    this.nextChunkZ += pat === 4 || pat === 5 ? 42 : 36;
  }

  _updateBiome(dt) {
    const idx = this.mode === "title" ? 0 : Math.floor(this.distRun / 500) % BIOMES.length;
    const b = BIOMES[idx];
    const k = 1 - Math.pow(0.16, dt);

    if (idx !== this.curBiomeIdx) {
      this.curBiomeIdx = idx;
      this.scene.environment = this.envMaps[idx];
      if (this.mode === "play" && this.distRun >= 480 && idx !== this.lastAnnouncedBiome) {
        this.lastAnnouncedBiome = idx;
        this.showBanner(b.name.toUpperCase(), idx === 3 ? "#5eead4" : idx === 1 ? "#ffd166" : "#fff7d6");
      }
    }

    const lerpColor = (target, hex) => target.lerp(this._tmpCol.setHex(hex), k);
    lerpColor(this.skyUniforms.top.value, b.skyTop);
    lerpColor(this.skyUniforms.mid.value, b.skyMid);
    lerpColor(this.skyUniforms.bot.value, b.skyBot);
    lerpColor(this.skyUniforms.cloudCol.value, b.cloudCol);
    lerpColor(this.skyUniforms.sunCol.value, b.sunCol);
    lerpColor(this.fog.color, b.fog);
    lerpColor(this.sun.color, b.sunCol);
    lerpColor(this.rimLight.color, b.rimCol);
    lerpColor(this.hemi.color, b.hemiSky);
    lerpColor(this.hemi.groundColor, b.hemiGround);
    lerpColor(this.matCache.road.color, b.groundTint);
    lerpColor(this.matCache.grass.color, b.grassTint);
    this.sunSprite.material.color.lerp(this._tmpCol.setHex(b.sunCol), k);
    this.sun.intensity = lerp(this.sun.intensity, b.sunInt, k);
    this.hemi.intensity = lerp(this.hemi.intensity, b.hemiInt, k);
    this.fog.density = lerp(this.fog.density, b.fogDens, k);
    this.renderer.toneMappingExposure = lerp(this.renderer.toneMappingExposure, b.exposure, k);
    this.ffMat.color.lerp(this._tmpCol.setHex(b.fireflyCol), k);
    // Wet-ground sheen on rainy biomes!
    this.matCache.road.roughness = lerp(this.matCache.road.roughness, b.rain ? 0.44 : 0.92, k);
    this.matCache.road.envMapIntensity = lerp(this.matCache.road.envMapIntensity, b.rain ? 1.25 : 0.55, k);
    this.matCache.grass.roughness = lerp(this.matCache.grass.roughness, b.rain ? 0.56 : 0.86, k);
    this.skyUniforms.time.value += dt;
    this.fxFlash = Math.max(0, this.fxFlash - dt * 2.8);

    if (this.mistMat) {
      this.mistMat.color.copy(this.fog.color);
      this.mistMat.opacity = lerp(this.mistMat.opacity, b.rain ? 0.28 : 0.16, k);
    }

    this.curBiome = b;
    this.rainMesh.visible = this.save.quality !== "smooth" && b.rain;
  }

  _updateMist(pz) {
    if (!this.mistPlanes) return;
    const t = this.mode === "title" ? this.idleT : this.gt;
    for (const m of this.mistPlanes) {
      m.position.x = Math.sin(t * 0.28 + m.userData.phase) * 3.8;
      m.position.z = pz + m.userData.baseZ;
    }
  }

  _updateLobbyVisuals(dt) {
    this.idleT += dt;
    const breath = Math.sin(this.idleT * 2.8) * 0.025;
    this.hero.root.position.set(0, 0, 0);
    this.hero.root.rotation.set(0, Math.PI, 0); // face camera!
    this.hero.torso.position.y = 0.44 + breath;
    this.hero.torso.rotation.set(0, Math.sin(this.idleT * 1.4) * 0.09, 0);
    this.hero.head.rotation.set(0, Math.sin(this.idleT * 0.85) * 0.20, 0);
    this.hero.legL.rotation.set(0, 0, 0);
    this.hero.legR.rotation.set(0, 0, 0);
    this.hero.armL.rotation.set(Math.sin(this.idleT * 2.2) * 0.08, 0, -0.22);
    this.hero.armR.rotation.set(-Math.sin(this.idleT * 2.2) * 0.08, 0, 0.22);
    this.hero.torso.scale.set(1, 1, 1);

    this.boardMeshes.forEach((m, i) => {
      m.visible = i === this.save.boardStyle;
      if (m.visible) {
        m.position.set(0.95, 0.62 + Math.sin(this.idleT * 2.4) * 0.06, -0.35);
        m.rotation.set(0.28, -0.45 + Math.sin(this.idleT * 0.9) * 0.24, -0.24);
        m.scale.setScalar(0.88);
      }
    });

    this.heroShadow.position.set(0, 0.03, 0);
    this.heroShadow.scale.setScalar(1.0);

    this.drone.visible = true;
    const dh = Math.sin(this.idleT * 4.8) * 0.08;
    this.drone.position.set(-1.15, 1.55 + dh, -2.55);
    this.drone.rotation.set(0.08, 0.35, 0);
    this.drone.scale.setScalar(1.0);
    this.drone.userData.rotorL.rotation.y = this.idleT * 14;
    this.drone.userData.rotorR.rotation.y = -this.idleT * 14;

    this.camera.position.set(1.05, 1.92, 4.35);
    this.camera.lookAt(0, 0.95, -3.5);
    this.camera.fov = 58;
    this.camera.updateProjectionMatrix();

    this.pyramid.position.set(0, -2.0, -148);
    this.skyDome.position.set(0, 0, 0);
    this.sunSprite.position.set(22, 36, -172);
    this.skyUniforms.sunDir.value.set(0.18, 0.28, -0.94).normalize();
    this.sun.position.set(14, 24, 14);
    this.sun.target.position.set(0, 0, -10);
    this.uCurve.z.value = 0;
    this._updateMist(0);
  }

  _updateParticles(dt) {
    let anyDirty = false;
    for (let i = 0; i < this.pPool.length; i++) {
      const p = this.pPool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.position.set(0, -100, 0);
        this._dummy.scale.setScalar(0.001);
      } else {
        p.x += p.vx * dt;
        p.y = Math.max(0.08, p.y + p.vy * dt);
        p.z += p.vz * dt;
        p.vy -= 20 * dt;
        const sc = p.s * clamp(p.life / p.maxLife, 0, 1);
        this._dummy.position.set(p.x, p.y, p.z);
        this._dummy.rotation.set(p.life * 8, p.life * 6, 0);
        this._dummy.scale.setScalar(sc);
      }
      this._dummy.updateMatrix();
      this.pMesh.setMatrixAt(i, this._dummy.matrix);
      anyDirty = true;
    }
    if (anyDirty) this.pMesh.instanceMatrix.needsUpdate = true;
  }

  _updateWeather(dt, pz) {
    const t = this.mode === "title" ? this.idleT : this.gt;
    if (this.rainMesh.visible) {
      const lean = clamp(this.speed / 45, 0.14, 0.48);
      for (let i = 0; i < this.rainCount; i++) {
        const s = this.rainSeeds[i];
        s.y = (s.y - s.sp * dt + 14) % 14;
        this._dummy.position.set(s.x, s.y, pz + s.z);
        this._dummy.rotation.set(0, 0, -lean * 0.4);
        this._dummy.scale.set(1, 1, 1);
        this._dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.ffMesh.visible) {
      for (let i = 0; i < this.ffCount; i++) {
        const s = this.ffSeeds[i];
        this._dummy.position.set(s.x + Math.sin(t * 0.9 + s.ph) * 0.9, s.y + Math.cos(t * 1.1 + s.ph) * 0.5, pz + s.z);
        this._dummy.rotation.set(t, t * 1.3, 0);
        const sc = 0.65 + 0.45 * Math.sin(t * 2.8 + s.ph);
        this._dummy.scale.setScalar(sc);
        this._dummy.updateMatrix();
        this.ffMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.ffMesh.instanceMatrix.needsUpdate = true;
    }
  }

  step(rawDt) {
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    const curveTarget = this.save.curveOn ? 0.00135 : 0;
    this.uCurve.y.value = lerp(this.uCurve.y.value, this.mode === "title" ? curveTarget * 0.55 : curveTarget, 1 - Math.pow(0.02, dt));
    this.uCurve.x.value = this.save.curveOn ? Math.sin((this.mode === "title" ? this.idleT : this.gt) * 0.14) * 0.00045 : 0;

    this._updateBiome(dt);
    this._updateParticles(dt);

    if (this.mode === "title" || this.mode === "highscore") {
      this._updateLobbyVisuals(dt);
      this._updateWeather(dt, 0);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.mode === "revive") {
      this.gt += dt;
      if (this.gt >= this.reviveEnd) this.skipRevive();
      this._updateWeather(dt, -this.distRun);
      this.renderer.render(this.scene, this.camera);
      this.onEvent("hud");
      return;
    }

    if (this.mode === "paused") {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // --- ACTIVE GAMEPLAY TICK ---
    this.gt += dt;
    this.speed = Math.min(30, this.speed + 0.11 * dt);
    const oldPz = -this.distRun;
    this.distRun += this.speed * dt;
    const curPz = -this.distRun;
    this.prevPx = this.px;

    const laneAlpha = 1 - Math.pow(0.0000002, dt);
    const newPx = this.px + (this.targetLane * LANE_W - this.px) * laneAlpha;
    this.laneVel = clamp((newPx - this.px) / Math.max(0.005, dt), -22, 22);
    this.landSquash = Math.max(0, this.landSquash - dt * 5.2);
    this.px = newPx;
    this.camX = this.camX + (newPx - this.camX) * (1 - Math.pow(0.0002, dt));
    const targetRoll = clamp((newPx - this.targetLane * LANE_W) * 0.16 - this.laneVel * 0.011, -0.42, 0.42);
    this.camRoll = this.camRoll + (targetRoll - this.camRoll) * laneAlpha;

    // Best-distance ghost beacon
    const pm = getPermMult(this.save);
    const bestDist = this.save.bestScore > 60 ? Math.max(100, Math.floor(this.save.bestScore / (1.5 * Math.max(1, pm)))) : 0;
    this.ghostFlag.visible = bestDist > 20 && Math.abs(-bestDist - curPz) < 150;
    if (this.ghostFlag.visible) this.ghostFlag.position.set(3.95, 0, -bestDist);
    if (bestDist > 0 && !this.ghostPassed && this.distRun >= bestDist) {
      this.ghostPassed = true;
      this.bonusScore += 150;
      this.showBanner("BEST DISTANCE PASSED!", "#fde047");
      this.sound.mission();
      this._haptic("medium");
    }

    // Move oncoming trains & strobe warning headlights
    for (let i = this.obs.length - 1; i >= 0; i--) {
      const o = this.obs[i];
      if (o.k === "moving" && o.z > curPz - 108) {
        const blocked = this.obs.some(
          (other) => other.id !== o.id && other.z > o.z && other.z < o.z + 24 && Math.abs(other.x - o.x) < 1.0 && other.z - other.len / 2 - (o.z + o.len / 2) < 1.5
        );
        if (!blocked) {
          o.z += 8.5 * dt;
          const m = this.obsMap.get(o.id);
          if (m) m.position.z = o.z;
        }
        const m = this.obsMap.get(o.id);
        if (m && m.userData.headlightMat) {
          const flash = o.z > curPz - 60 && Math.floor(this.gt * 10) % 2 === 0;
          m.userData.headlightMat.color.setHex(flash ? 0xff4545 : 0xfff5c0);
          if (m.userData.beaconMat) m.userData.beaconMat.color.setHex(flash ? 0xff2222 : 0xffb347);
        }
      }
      if (o.z >= curPz + 14) {
        const m = this.obsMap.get(o.id);
        if (m) { this.worldGroup.remove(m); disposeGroup(m); this.obsMap.delete(o.id); }
        this.obs.splice(i, 1);
      }
    }

    // Broad-phase obstacle query
    const nearObs = this.obs.filter((o) => o.z + o.len / 2 >= curPz - 2.0 && o.z - o.len / 2 <= oldPz + 1.0);
    let gH = 0;
    for (const o of nearObs) {
      if (Math.abs(o.x - newPx) < 1.12 && curPz <= o.z + o.len / 2 + 0.18 && curPz >= o.z - o.len / 2 - 0.04) {
        if (o.k === "ramp") {
          const rY = clamp((o.z + o.len / 2 - curPz) / o.len, 0, 1) * CAR_H;
          if (this.py >= rY - 0.82) gH = Math.max(gH, rY);
        } else if ((o.k === "car" || o.k === "moving") && this.py >= CAR_H - 0.88) {
          gH = Math.max(gH, CAR_H);
        }
      }
    }
    this.groundH = gH;
    if (this.py <= gH + 0.08) this.lastGroundAt = this.gt;

    // Vertical kinematics (Jetpack vs Jump/Roll/Glide)
    const isJet = this.jetUntil > this.gt;
    if (isJet) {
      this.jumpReq = -10; this.rollReq = -10; this.rollPending = false;
      const rem = this.jetUntil - this.gt;
      const targetY = rem < 0.9 ? lerp(gH, JET_Y, rem / 0.9) : JET_Y + Math.sin(this.gt * 5) * 0.14;
      this.py += (targetY - this.py) * (1 - Math.pow(0.0001, dt));
      this.pvy = 0;
      if (Math.random() < 0.45) this._spawnBurst(newPx + (Math.random() < 0.5 ? -0.14 : 0.14), this.py + 0.1, curPz + 0.35, Math.random() < 0.5 ? 0xffd166 : 0xff6b35, 1, 0.8, -3, 0.9, 0.25);
      if (this.jetNextZ > curPz - 55) {
        const lane = (Math.floor(Math.random() * 3) - 1) * LANE_W;
        for (let i = 0; i < 6; i++) {
          const id = this.nextId++;
          const z = this.jetNextZ - i * 2.2;
          this.coins.push({ id, x: lane, y: JET_Y + 0.55, z });
          const m = buildPickup("coin", this.uCurve);
          m.position.set(lane, JET_Y + 0.55, z);
          this.coinMap.set(id, m);
          this.worldGroup.add(m);
        }
        this.jetNextZ -= 16;
      }
    } else {
      const boardOn = this.boardUntil > this.gt;
      const jumpV = this.shoeUntil > this.gt ? 20.4 : boardOn ? (this.save.boardStyle === 2 ? 18.8 : 14.2) + this.save.upgBoardJump * 0.95 : 14.2;
      if (this.gt - this.jumpReq < 0.20 && (this.py <= gH + 0.18 || this.gt - this.lastGroundAt < 0.18) && this.pvy <= 1.2) {
        this.pvy = jumpV;
        this.jumpReq = -10;
        this.rollUntil = -10;
        this.rollPending = false;
        this.lastGroundAt = -10;
        this.sound.jump(this.shoeUntil > this.gt || (boardOn && this.save.boardStyle === 2));
        this._haptic("light");
        if (this.shoeUntil > this.gt || (boardOn && this.save.boardStyle === 2)) {
          this._spawnBurst(newPx, this.py + 0.1, curPz, this.save.boardStyle === 2 ? 0xfbbf24 : 0x2ec4b6, 8, 3.5, 2.5, 0.85, 0.30);
        }
      }
      if (this.gt - this.rollReq < 0.20) {
        this.rollReq = -10;
        if (this.py > gH + 0.22) { this.pvy = Math.min(this.pvy, -46); this.rollPending = true; }
        else { this.rollUntil = this.gt + 0.70; this.rollStart = this.gt; }
        this.sound.roll();
        this._haptic("light");
      }
      const nextPy = this.py + this.pvy * dt;
      const effGrav = boardOn && this.save.boardStyle === 2 && this.pvy < 0 ? GRAV * 0.76 : Math.abs(this.pvy) < 3.8 && this.py > gH + 0.2 ? GRAV * 0.72 : GRAV;
      const nextVy = this.pvy - effGrav * dt;
      if (nextPy <= gH) {
        if (this.pvy < -7) { this.landSquash = clamp(Math.abs(this.pvy) / 22, 0.25, 1.0); this.sound.land(); }
        if (this.pvy < -11) this._spawnBurst(newPx, gH + 0.08, curPz, gH > 0.5 ? 0xd6c5a3 : 0x9aa88c, 6, 3.2, 2.2, 0.65, 0.25);
        this.py = gH; this.pvy = 0;
        if (this.rollPending) { this.rollUntil = this.gt + 0.70; this.rollStart = this.gt; this.rollPending = false; }
      } else {
        this.py = nextPy; this.pvy = nextVy;
      }

      // Per-board signature trails!
      if (boardOn && Math.random() < 0.45) {
        const st = this.save.boardStyle;
        const tc = st === 1 ? (Math.random() < 0.5 ? 0xfde047 : 0x10b981) : st === 2 ? (Math.random() < 0.5 ? 0xfef08a : 0xff6b35) : st === 3 ? (Math.random() < 0.5 ? 0xe879f9 : 0x22e6f5) : 0x4ade80;
        this._spawnBurst(newPx + (Math.random() - 0.5) * 0.5, this.py + 0.14, curPz + 0.85, tc, 1, 1.2, 1.2, st === 3 ? 1.05 : 0.75, 0.25);
      } else if (this.py <= gH + 0.05 && this.rollUntil <= this.gt && Math.random() < 0.22) {
        this._spawnBurst(newPx + (Math.random() - 0.5) * 0.3, gH + 0.08, curPz + 0.25, gH > 0.5 ? 0xc9b998 : 0x8a9e7c, 1, 1.0, 1.0, 0.5, 0.18);
      }
    }

    // Recycle world tiles & spawn upcoming chunks
    const curTile = Math.floor(this.distRun / 12);
    this._syncTiles(curTile, false);
    if (this.nextChunkZ < this.distRun + 185) this._spawnChunk();

    // Coin collection & Jade Relic / Magnet pull
    const magOn = this.magUntil > this.gt || (this.boardUntil > this.gt && (this.save.boardStyle === 1 || this.save.upgBoardMag > 0));
    const pullR = this.boardUntil > this.gt && this.save.boardStyle === 1 ? 14.5 : 11.5;
    const pullF = 1 - Math.pow(0.00001, dt);
    const cRad = magOn ? 1.85 : 1.35;
    let gotCoins = 0;

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      const m = this.coinMap.get(c.id);
      if (magOn && Math.abs(c.z - curPz) < pullR && Math.abs(c.x - newPx) < pullR * 0.55) {
        c.x = lerp(c.x, newPx, pullF);
        c.y = lerp(c.y, this.py + 0.85, pullF);
        c.z = lerp(c.z, curPz, pullF);
      }
      if (m) {
        m.position.set(c.x, c.y + Math.sin(this.gt * 4.5 + c.z * 0.4) * 0.08, c.z);
        m.rotation.y = this.gt * 3.6 + c.z * 0.35;
      }
      const hit = Math.abs(c.z - curPz) < cRad && Math.abs(c.x - newPx) < cRad && Math.hypot(c.x - newPx, c.y - (this.py + 0.8), c.z - curPz) < cRad;
      if (hit || c.z >= curPz + 10) {
        if (hit) gotCoins++;
        if (m) { this.worldGroup.remove(m); disposeGroup(m); this.coinMap.delete(c.id); }
        this.coins.splice(i, 1);
      }
    }
    if (gotCoins > 0) {
      const earned = gotCoins * (this.multUntil > this.gt || (this.boardUntil > this.gt && this.save.boardStyle === 3) ? 2 : 1);
      this.runCoins += earned;
      this.bonusScore += earned * 10;
      this.save.mCoinProg += earned;
      this.sound.coin();
      this._spawnBurst(newPx, this.py + 0.85, curPz, 0xffd43b, 4, 3.0, 3.2, 0.72, 0.24);
      const goal = 60 + this.save.mCoinLv * 25;
      if (this.save.mCoinProg >= goal) {
        this.save.mCoinProg = 0; this.save.mCoinLv++; this.save.missionsDone++;
        this.save.totalCoins += 120; this.save.stones++;
        this.showBanner("COINS DONE! +120 & +1 STONE", "#4ade80");
        this.sound.mission();
        this._haptic("strong");
        this.onEvent("save");
      }
    }

    // Power-ups, Relic Crates & Power Stones
    for (let i = this.pups.length - 1; i >= 0; i--) {
      const p = this.pups[i];
      const m = this.pupMap.get(p.id);
      if (m) {
        m.position.set(p.x, p.y + Math.sin(this.gt * 4.5 + p.z) * 0.18, p.z);
        m.rotation.y = this.gt * 2.4;
      }
      const hit = Math.abs(p.z - curPz) < 1.55 && Math.abs(p.x - newPx) < 1.55 && Math.hypot(p.x - newPx, p.y - (this.py + 0.8), p.z - curPz) < 1.55;
      if (hit) {
        this.sound.powerUp();
        this._haptic("medium");
        this._spawnBurst(p.x, p.y, p.z, 0xffe066, 12, 6, 5, 1.0, 0.42);
        if (p.k === "jet") { this.jetMax = 6 + this.save.upgJet * 2; this.jetUntil = this.gt + this.jetMax; this.jetNextZ = curPz - 18; this.showBanner("JETPACK!", "#ff6b35"); }
        else if (p.k === "mag") { this.magMax = 8 + this.save.upgMag * 2; this.magUntil = this.gt + this.magMax; this.showBanner("COIN MAGNET!", "#ff4d6d"); }
        else if (p.k === "shoe") { this.shoeMax = 8 + this.save.upgShoe * 1.5; this.shoeUntil = this.gt + this.shoeMax; this.showBanner("SUPER BOOTS!", "#2ec4b6"); }
        else if (p.k === "mult") { this.multMax = 10 + this.save.upgMult * 2; this.multUntil = this.gt + this.multMax; this.showBanner("2× MULTIPLIER!", "#ffd43b"); }
        else if (p.k === "board") { this.save.boards++; this.showBanner("+1 HOVERBOARD!", "#22e6f5"); this.onEvent("save"); }
        else if (p.k === "relic") { this.save.relicCrates++; this.runRelics++; this.showBanner("RELIC CRATE FOUND!", "#fbbf24"); this.onEvent("save"); }
        else if (p.k === "stone") { this.save.stones++; this.runStones++; this.showBanner("+1 POWER STONE!", "#e879f9"); this.onEvent("save"); }
      }
      if (hit || p.z >= curPz + 10) {
        if (m) { this.worldGroup.remove(m); disposeGroup(m); this.pupMap.delete(p.id); }
        this.pups.splice(i, 1);
      }
    }

    // Obstacle Collisions (forgiving roof vaults + honest ground hits!)
    if (!isJet && this.invulnUntil <= this.gt) {
      const isRolling = (this.rollUntil > this.gt || this.rollPending) && this.py < gH + 0.45;
      const roofStep = nearObs.find((o) => (o.k === "car" || o.k === "moving") && Math.abs(o.x - newPx) < 0.90 && curPz < o.z + o.len / 2 + 0.24 && oldPz > o.z - o.len / 2 - 0.18 && this.py >= CAR_H - 0.88);
      if (roofStep && this.py < CAR_H) { this.py = CAR_H; this.pvy = Math.max(0, this.pvy); this.landSquash = 0.38; }

      const rampStep = nearObs.find((o) => o.k === "ramp" && Math.abs(o.x - newPx) < 0.92 && curPz < o.z + o.len / 2 + 0.22 && oldPz >= o.z - o.len / 2 - 0.12 && this.py >= clamp((o.z + o.len / 2 - curPz) / o.len, 0, 1) * CAR_H - 0.82);
      if (rampStep) {
        const rY = clamp((rampStep.z + rampStep.len / 2 - curPz) / rampStep.len, 0, 1) * CAR_H;
        if (this.py < rY) { this.py = rY; this.pvy = Math.max(0, this.pvy); }
      }

      const solidHit = roofStep ? null : nearObs.find((o) =>
        Math.abs(o.x - newPx) < 0.84 && curPz < o.z + o.len / 2 + 0.10 && oldPz > o.z - o.len / 2 - 0.10 &&
        (((o.k === "car" || o.k === "moving") && this.py < CAR_H - 0.88) ||
         (o.k === "ramp" && this.py < clamp((o.z + o.len / 2 - curPz) / o.len, 0, 1) * CAR_H - 0.82))
      );

      const barHit = nearObs.find((o) =>
        Math.abs(o.x - newPx) < 0.84 && curPz <= o.z + 0.36 && oldPz >= o.z - 0.36 &&
        ((o.k === "low" && this.py < 0.82) ||
         (o.k === "tall" && this.py < 2.75) ||
         (o.k === "high" && !isRolling && this.py < 2.85 && this.py + 1.28 > 1.20))
      );

      // Clean Duck mission
      const ducked = nearObs.find((o) => o.k === "high" && isRolling && Math.abs(o.x - newPx) < 0.90 && curPz <= o.z + 0.18 && oldPz >= o.z - 0.18 && o.id !== this.lastDuckId);
      if (ducked) {
        this.lastDuckId = ducked.id; this.runDucks++; this.save.mDuckProg++;
        this.bonusScore += 15 * this.getMult();
        const goal = 5 + this.save.mDuckLv * 2;
        if (this.save.mDuckProg >= goal) {
          this.save.mDuckProg = 0; this.save.mDuckLv++; this.save.missionsDone++;
          this.save.totalCoins += 120; this.save.stones++;
          this.showBanner("DUCKS DONE! +120 & +1 STONE", "#4ade80");
          this.sound.mission(); this._haptic("strong"); this.onEvent("save");
        } else {
          this.showBanner(`CLEAN DUCK +${15 * this.getMult()}`, "#4ade80");
          this._haptic("light");
        }
      }

      // Near Miss bonus
      const near = !solidHit ? nearObs.find((o) => (o.k === "car" || o.k === "moving") && Math.abs(o.x - newPx) >= 1.65 && Math.abs(o.x - newPx) <= 3.15 && oldPz >= o.z + o.len / 2 - 0.4 && curPz < o.z + o.len / 2 - 0.4 && o.id !== this.lastNearId && this.py < CAR_H) : null;
      if (near) {
        this.lastNearId = near.id; this.runNear++; this.save.mNearProg++;
        this.bonusScore += 25 * this.getMult();
        this.shakeUntil = this.gt + 0.10;
        this.sound.nearMiss();
        const goal = 4 + this.save.mNearLv * 2;
        if (this.save.mNearProg >= goal) {
          this.save.mNearProg = 0; this.save.mNearLv++; this.save.missionsDone++;
          this.save.totalCoins += 120; this.save.stones++;
          this.showBanner("DODGES DONE! +120 & +1 STONE", "#38bdf8");
          this.sound.mission(); this._haptic("strong"); this.onEvent("save");
        } else {
          this.showBanner(`NEAR MISS +${25 * this.getMult()}`, "#38bdf8");
          this._haptic("light");
        }
      }

      const wasInLane = solidHit && Math.abs(solidHit.x - this.prevPx) < 0.85;
      const sideScrape = solidHit && !wasInLane && curPz < solidHit.z + solidHit.len / 2 - 0.35;
      if (sideScrape && this.stumbleUntil <= this.gt) {
        this.targetLane = this.prevLane;
        this.px += (this.prevLane * LANE_W - this.px) * 0.40;
        this.stumbleUntil = this.gt + 4.5;
        this.invulnUntil = this.gt + 0.32;
        this.shakeUntil = this.gt + 0.22;
        this.showBanner("WATCH OUT!", "#ff6b6b");
        this.sound.land();
        this._haptic("medium");
        this._spawnBurst(newPx, this.py + 0.7, curPz, 0xffd166, 8, 5, 4, 0.85, 0.30);
      } else if (solidHit || barHit) {
        if (this.boardUntil > this.gt) {
          // Hoverboard saves you + shockwave blast!
          const st = this.save.boardStyle;
          const blastR = (st === 3 ? 30 : 18) + this.save.upgBoardBlast * 4;
          this.boardUntil = -10;
          this.invulnUntil = this.gt + 1.5;
          this.shakeUntil = this.gt + 0.26;
          if (st === 3) this.bonusScore += 100;
          if (this.save.upgBoardBlast > 0) this.bonusScore += this.save.upgBoardBlast * 25;
          this.obs = this.obs.filter((o) => {
            const keep = o.z < curPz - blastR || o.z > curPz + 4;
            if (!keep) {
              const m = this.obsMap.get(o.id);
              if (m) { this.worldGroup.remove(m); disposeGroup(m); this.obsMap.delete(o.id); }
            }
            return keep;
          });
          this._spawnBurst(newPx, this.py + 0.8, curPz - 2, st === 3 ? 0xe879f9 : 0x22e6f5, 22, 12, 8, 1.3, 0.65);
          this.fxFlash = 0.5; this.fxFlashCol = st === 3 ? "rgba(232,121,249,0.35)" : "rgba(34,230,245,0.35)";
          this.showBanner("BOARD SAVED!", "#22e6f5");
          this.sound.boardSave();
          this._haptic("strong");
        } else {
          // Enter KEEP GOING? Revive overlay
          this.mode = "revive";
          this.reviveEnd = this.gt + 5.0;
          this.shakeUntil = this.gt + 0.35;
          this.fxFlash = 0.75; this.fxFlashCol = "rgba(255,70,70,0.42)";
          this.sound.stopMusic();
          this.sound.crash();
          this._haptic("strong");
          this._spawnBurst(newPx, this.py + 0.9, curPz, 0xff4d6d, 20, 12, 8, 1.2, 0.8);
          this.onEvent("mode", "revive");
        }
      }
    }

    // --- ANIMATE HERO, BOARD, DRONE, CAMERA & SHADOWS ---
    const pz = curPz;
    const isRolling = this.rollUntil > this.gt && this.py <= gH + 0.35;
    const isSurf = this.boardUntil > this.gt && !isJet;
    const isAir = this.py > gH + 0.12 && !isJet;
    const isRun = !isAir && !isRolling && !isJet && !isSurf;
    const stride = isRun ? Math.sin(this.distRun * 1.45) : 0;
    const bob = isRun ? Math.abs(Math.sin(this.distRun * 1.45)) * 0.08 : 0;

    this.hero.jetpack.visible = isJet;
    if (isJet) {
      this.hero.flameL.scale.y = 0.8 + Math.random() * 0.5;
      this.hero.flameR.scale.y = 0.8 + Math.random() * 0.5;
    }
    this.hero.heldMag.visible = this.magUntil > this.gt;
    this.hero.root.position.set(this.px, this.py + (isSurf ? 0.22 + Math.sin(this.gt * 6.5) * 0.04 : bob), pz);
    this.hero.root.rotation.set(0, isSurf ? 0.42 : 0, this.camRoll * 0.75);

    const sq = clamp(this.landSquash, 0, 1) * 0.16;
    if (isRolling) {
      const rt = clamp((this.gt - this.rollStart) / 0.70, 0, 1);
      this.hero.torso.position.y = 0.24;
      this.hero.torso.rotation.set(-1.3 - rt * Math.PI * 2, 0, 0);
      this.hero.torso.scale.set(0.92, 0.82, 0.92);
      this.hero.legL.rotation.x = 1.2; this.hero.legR.rotation.x = 1.0;
      this.hero.armL.rotation.set(0.85, 0, -0.18);
      this.hero.armR.rotation.set(0.85, 0, 0.18);
    } else if (isJet) {
      this.hero.torso.position.y = 0.46;
      this.hero.torso.rotation.set(-0.45, 0, this.camRoll * 0.5);
      this.hero.torso.scale.set(1, 1, 1);
      this.hero.legL.rotation.x = 0.65 + Math.sin(this.gt * 12) * 0.25;
      this.hero.legR.rotation.x = 0.65 - Math.sin(this.gt * 12) * 0.25;
      this.hero.armL.rotation.set(-1.2, 0, -0.3);
      this.hero.armR.rotation.set(-1.2, 0, 0.3);
    } else if (isSurf) {
      this.hero.torso.position.y = 0.44;
      this.hero.torso.rotation.set(-0.14, 0, this.camRoll * 0.5);
      this.hero.torso.scale.set(1, 1, 1);
      this.hero.legL.rotation.x = 0.22; this.hero.legR.rotation.x = -0.22;
      this.hero.armL.rotation.set(0, 0, -0.78);
      this.hero.armR.rotation.set(0, 0, 0.78);
    } else if (isAir) {
      this.hero.torso.position.y = 0.44;
      this.hero.torso.rotation.set(clamp(this.pvy * -0.025, -0.32, 0.32), 0, 0);
      this.hero.torso.scale.set(1, 1, 1);
      this.hero.legL.rotation.x = 0.62; this.hero.legR.rotation.x = -0.52;
      this.hero.armL.rotation.set(-0.78, 0, -0.45);
      this.hero.armR.rotation.set(-0.78, 0, 0.45);
    } else {
      this.hero.torso.position.y = 0.44;
      this.hero.torso.rotation.set(-0.18 - sq * 0.25, stride * 0.14, 0);
      this.hero.torso.scale.set(1 + sq * 0.14, 1 - sq * 0.16, 1 + sq * 0.14);
      this.hero.legL.rotation.x = stride * 0.78;
      this.hero.legR.rotation.x = -stride * 0.78;
      this.hero.armL.rotation.set(-stride * 0.78, 0, -0.22);
      this.hero.armR.rotation.set(stride * 0.78, 0, 0.22);
    }
    this.hero.head.rotation.set(0, 0, -this.camRoll * 0.25);

    // Active sculpted hoverboard under hero!
    this.boardMeshes.forEach((m, i) => {
      m.visible = isSurf && i === this.save.boardStyle;
      if (m.visible) {
        m.position.set(this.px, this.py + 0.14 + Math.sin(this.gt * 6.5) * 0.04, pz);
        m.rotation.set(clamp(this.pvy * 0.025, -0.25, 0.25), 0, this.camRoll * 0.9);
        m.scale.setScalar(1.0);
      }
    });

    // Contact shadow blob beneath hero
    const hGap = Math.max(0, this.py - gH);
    this.heroShadow.position.set(this.px, gH + 0.04, pz);
    this.heroShadow.scale.setScalar(lerp(1.05, 1.85, clamp(hGap / 5, 0, 1)));
    this.heroShadow.material.opacity = lerp(0.75, 0.22, clamp(hGap / 5, 0, 1));

    // Chaser Drone (bolted rotors, safe inside-shoulder framing!)
    this.drone.visible = (this.distRun < 24 || this.stumbleUntil > this.gt) && !isJet;
    if (this.drone.visible) {
      const sideSign = this.px > 0.2 ? -1 : 1;
      const dh = Math.sin(this.gt * 5.2) * 0.08;
      this.drone.position.set(this.px + sideSign * 0.85, this.py + 2.05 + dh, pz + 1.25);
      this.drone.rotation.set(-0.14, 0, 0);
      this.drone.scale.setScalar(0.72);
      this.drone.userData.rotorL.rotation.y = this.gt * 14;
      this.drone.userData.rotorR.rotation.y = -this.gt * 14;
    }

    // Dynamic third-person chase camera + speed shake + subtle footstep rhythm + FOV
    this.camY += (this.py - this.camY) * (1 - Math.pow(0.00001, dt));
    const stepBob = isRun ? Math.abs(Math.sin(this.distRun * 1.45)) * 0.045 : 0;
    const tFov = isJet ? 76 : isSurf ? 69 : 62 + clamp((this.speed - 14.5) * 0.50, 0, 8);
    this.camFov += (tFov - this.camFov) * (1 - Math.pow(0.01, dt));
    const shake = this.shakeUntil > this.gt ? Math.sin(this.gt * 68) * (this.shakeUntil - this.gt) * 0.45 : 0;
    const spShake = this.speed > 20 ? Math.sin(this.gt * 40) * 0.012 : 0;
    this.camera.position.set(
      this.camX * 0.68 + shake + spShake,
      3.55 + this.camY * 0.88 + stepBob - this.landSquash * 0.14 + (isJet ? 0.6 : 0),
      pz + (isJet ? 7.6 : 6.1)
    );
    this.camera.lookAt(this.camX * 0.88, 1.38 + this.camY * 0.85, pz - 12);
    this.camera.fov = this.camFov;
    this.camera.updateProjectionMatrix();

    // Dynamic sun angle per biome so shadows stretch naturally at sunset!
    const so = this.curBiome?.sunOff || [16, 26, 14];
    this.sun.position.set(this.px + so[0], so[1], pz + so[2]);
    this.sun.target.position.set(this.px, 0, pz - 14);
    this.rimLight.position.set(this.px - so[0] * 0.6, 10, pz - 20);
    this.skyDome.position.set(0, 0, pz);
    this.sunSprite.position.set(so[0] * 1.4, Math.max(18, so[1] * 1.5), pz - 168);
    this.skyUniforms.sunDir.value.set(so[0] * 0.018, Math.max(0.18, so[1] * 0.016), -0.94).normalize();
    this.pyramid.position.set(0, -2.0, pz - 155);
    this.uCurve.z.value = pz;

    this._updateMist(pz);
    this._updateWeather(dt, pz);
    this.renderer.render(this.scene, this.camera);
    this.onEvent("hud");
  }
}

// Dedicated crisp mini 3D Showcase renderer for Store (`Outfits` & `Boards`!)
export class Showcase3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.2, 20);
    this.scene.add(new THREE.HemisphereLight(0xf6faff, 0x628068, 1.15));
    const key = new THREE.DirectionalLight(0xfff4d6, 2.1);
    key.position.set(2.5, 4.5, 3.5);
    const rim = new THREE.DirectionalLight(0x88e6ff, 0.75);
    rim.position.set(-2.5, 3.0, -2.8);
    this.scene.add(key, rim);

    // Studio PMREM reflection map so metallic boards, buckles & canteen shine in Store!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envS = new THREE.Scene();
    const envMesh = new THREE.Mesh(
      new THREE.SphereGeometry(5, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xe8f5e9, side: THREE.BackSide })
    );
    envS.add(envMesh);
    this.scene.environment = pmrem.fromScene(envS, 0.06).texture;
    envMesh.geometry.dispose(); envMesh.material.dispose();
    pmrem.dispose();

    this.hero = buildHero(OUTFITS[0], null);
    this.hero.root.rotation.y = Math.PI;
    this.scene.add(this.hero.root);

    this.boards = [0, 1, 2, 3].map((i) => {
      const m = buildBoard(i, null);
      m.visible = false;
      this.scene.add(m);
      return m;
    });
    this.mode = "outfit";
    this.boardIdx = 0;
    this.active = false;
    this.t = 0;
    this.dragYaw = 0;
  }

  addDragYaw(delta) {
    this.dragYaw += delta;
  }

  setOutfit(idx) {
    this.mode = "outfit";
    this.hero.setOutfit(OUTFITS[idx % OUTFITS.length]);
    this.hero.root.visible = true;
    this.boards.forEach((b) => (b.visible = false));
  }

  setBoard(idx) {
    this.mode = "board";
    this.boardIdx = idx % 4;
    this.hero.root.visible = false;
    this.boards.forEach((b, i) => (b.visible = i === this.boardIdx));
  }

  resize() {
    const w = this.canvas.clientWidth || 300;
    const h = this.canvas.clientHeight || 200;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  tick(dt) {
    if (!this.active) return;
    this.t += dt;
    if (this.mode === "outfit") {
      this.hero.root.rotation.y = Math.PI + this.dragYaw + Math.sin(this.t * 1.1) * 0.45;
      this.hero.torso.position.y = 0.44 + Math.sin(this.t * 3.0) * 0.025;
      this.hero.armL.rotation.x = Math.sin(this.t * 2.2) * 0.14;
      this.hero.armR.rotation.x = -Math.sin(this.t * 2.2) * 0.14;
      this.camera.position.set(0, 0.92, 3.05);
      this.camera.lookAt(0, 0.78, 0);
    } else {
      const b = this.boards[this.boardIdx];
      b.position.y = Math.sin(this.t * 2.5) * 0.05;
      b.rotation.set(0.32, this.t * 0.95 + this.dragYaw, 0);
      this.camera.position.set(0, 1.35, 2.35);
      this.camera.lookAt(0, 0.02, 0);
    }
    this.renderer.render(this.scene, this.camera);
  }
}
