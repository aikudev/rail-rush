// Jungle Parchment Arcade UI Controller + SVG vector previews + Golden Sunburst canvas
import {
  OUTFITS, BOARDS, fmtNum, fmtCompact, getPermMult, getBoardDurMax, getMissionTargets, todayDayIndex,
} from "./data.js";

function heroSvg(ch, size = 58) {
  return `<svg width="${size}" height="${Math.round(size * 1.32)}" viewBox="0 0 58 78">
    <rect x="14" y="70" width="30" height="6" rx="3" fill="rgba(34,66,49,0.2)"/>
    <rect x="20" y="60" width="8" height="12" rx="3" fill="${ch.shoe}"/>
    <rect x="30" y="60" width="8" height="12" rx="3" fill="${ch.shoe}"/>
    <rect x="19" y="68" width="9" height="4" rx="2" fill="#3b2618"/>
    <rect x="30" y="68" width="9" height="4" rx="2" fill="#3b2618"/>
    <rect x="21" y="52" width="6" height="10" fill="${ch.skin}"/>
    <rect x="31" y="52" width="6" height="10" fill="${ch.skin}"/>
    <rect x="19" y="46" width="20" height="10" rx="3" fill="${ch.pants}"/>
    <rect x="10" y="33" width="8" height="15" rx="4" fill="${ch.hoodie}"/>
    <rect x="40" y="33" width="8" height="15" rx="4" fill="${ch.hoodie}"/>
    <circle cx="13.5" cy="49" r="3.6" fill="${ch.skin}"/>
    <circle cx="44.5" cy="49" r="3.6" fill="${ch.skin}"/>
    <rect x="16" y="31" width="26" height="18" rx="5" fill="${ch.hoodie}"/>
    <rect x="21" y="31" width="3" height="15" fill="${ch.pack}"/>
    <rect x="34" y="31" width="3" height="15" fill="${ch.pack}"/>
    <rect x="25" y="26" width="8" height="6" fill="${ch.skin}"/>
    <circle cx="29" cy="20" r="11.5" fill="${ch.skin}"/>
    <rect x="18" y="10" width="22" height="6" rx="3" fill="${ch.hair}"/>
    <rect x="11" y="10" width="36" height="4.5" rx="2.2" fill="${ch.cap}"/>
    <rect x="17" y="2.5" width="24" height="9.5" rx="4.5" fill="${ch.cap}"/>
    <rect x="17" y="8.5" width="24" height="2.8" fill="${ch.hoodie}"/>
    <path d="M22.5 19.5a2 2 0 0 1 4 0M31.5 19.5a2 2 0 0 1 4 0" stroke="#2e2a33" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <circle cx="21" cy="22.5" r="2" fill="rgba(247,161,166,0.85)"/>
    <circle cx="37" cy="22.5" r="2" fill="rgba(247,161,166,0.85)"/>
    <path d="M26.5 22.8a2.5 2.5 0 0 0 5 0" stroke="#6b2f36" stroke-width="1.5" fill="none" stroke-linecap="round"/>
  </svg>`;
}

function boardMiniSvg(bd, vertical = false) {
  let inner = "";
  if (bd.id === 1) {
    inner = `<polygon points="2,16 15,6 39,6 52,16 39,26 15,26" fill="#064e3b"/>
      <polygon points="5,16 16,8 38,8 49,16 38,24 16,24" fill="#10b981"/>
      <rect x="17" y="3" width="20" height="4" rx="2" fill="#fde047"/>
      <rect x="17" y="25" width="20" height="4" rx="2" fill="#fde047"/>
      <polygon points="27,10 34,16 27,22 20,16" fill="#6ee7b7"/>`;
  } else if (bd.id === 2) {
    inner = `<polygon points="4,16 18,9 46,9 46,23 18,23" fill="#78350f"/>
      <polygon points="22,10 38,2 44,4 38,11" fill="#fbbf24"/>
      <polygon points="22,22 38,30 44,28 38,21" fill="#fbbf24"/>
      <polygon points="8,16 20,11 44,11 44,21 20,21" fill="#f59e0b"/>
      <rect x="43" y="10" width="7" height="4" rx="2" fill="#ff6b35"/>
      <rect x="43" y="18" width="7" height="4" rx="2" fill="#ff6b35"/>
      <rect x="14" y="14" width="24" height="4" rx="2" fill="#fef08a"/>`;
  } else if (bd.id === 3) {
    inner = `<polygon points="3,16 18,7 48,7 44,13 32,13 32,19 44,19 48,25 18,25" fill="#4c1d95"/>
      <rect x="22" y="2" width="18" height="5" rx="2" fill="#22e6f5"/>
      <rect x="22" y="25" width="18" height="5" rx="2" fill="#22e6f5"/>
      <rect x="14" y="14" width="18" height="4" rx="2" fill="#e879f9"/>
      <circle cx="48" cy="10" r="2.5" fill="#22e6f5"/><circle cx="48" cy="22" r="2.5" fill="#22e6f5"/>`;
  } else {
    inner = `<rect x="3" y="6" width="48" height="20" rx="10" fill="${bd.trim}"/>
      <rect x="5" y="8" width="44" height="16" rx="8" fill="${bd.main}"/>
      <rect x="13" y="8" width="4.5" height="16" fill="#e6cfa0"/>
      <rect x="36.5" y="8" width="4.5" height="16" fill="#e6cfa0"/>
      <rect x="22" y="13" width="10" height="6" rx="3" fill="${bd.rune}"/>`;
  }
  return `<svg width="54" height="32" viewBox="0 0 54 32" ${vertical ? 'style="transform:rotate(90deg) scale(1.2)"' : ""}>${inner}</svg>`;
}

export class GameUI {
  constructor(engine, showcase, save, sound, saveFn) {
    this.engine = engine;
    this.showcase = showcase;
    this.save = save;
    this.sound = sound;
    this.persist = saveFn;
    this.shopTab = "outfits";
    this.prevOutfit = save.outfit;
    this.prevBoard = save.boardStyle;
    this.crateToast = "";
    this.crateToastUntil = 0;
    this.hsActive = false;
    this.hsAngle = 0;
    this.hsData = { score: 0, dist: 0 };

    this.$ = (id) => document.getElementById(id);
    this._bindEvents();
    this.refreshTitle();
  }

  _dailyReady() { return todayDayIndex() > this.save.lastDailyDay; }

  _showOnly(id) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    this.$(id).classList.add("active");
    this.showcase.active = id === "screen-shop" && (this.shopTab === "outfits" || this.shopTab === "boards");
    if (this.showcase.active) this.showcase.resize();
    this.hsActive = id === "screen-highscore";
  }

  _bindEvents() {
    this.$("btn-play").onclick = () => { this.sound.click(); this.engine.startRun(); };
    this.$("btn-style").onclick = () => { this.sound.click(); this.openShop("outfits"); };
    this.$("btn-shop").onclick = () => { this.sound.click(); this.openShop("boosts"); };
    this.$("title-coins-pill").onclick = () => { this.sound.click(); this.openShop("boosts"); };
    this.$("title-stones-pill").onclick = () => { this.sound.click(); this.openShop("boosts"); };
    this.$("title-best-pill").onclick = () => { this.sound.click(); this.openShop("rewards"); };
    this.$("btn-settings-top").onclick = () => { this.sound.click(); this.openSettings(); };
    this.$("btn-audio-top").onclick = () => {
      this.save.musicOn = !this.save.musicOn;
      this.sound.setMusic(this.save.musicOn);
      this.persist();
      this._syncAudioIcon();
      this.sound.click();
    };
    this.$("btn-settings-close").onclick = () => { this.sound.click(); this._closeOverlay(); };
    this.$("btn-settings-done").onclick = () => { this.sound.click(); this._closeOverlay(); };

    this.$("btn-pause").onclick = () => { this.sound.click(); this.engine.pause(); };
    this.$("btn-resume").onclick = () => { this.sound.click(); this.engine.resume(); };
    this.$("btn-quit").onclick = () => { this.sound.click(); this.engine.goHome(); };
    this.$("btn-board").onclick = () => { this.engine.activateBoard(); };

    this.$("pause-music").onclick = () => {
      this.save.musicOn = !this.save.musicOn;
      this.sound.setMusic(this.save.musicOn);
      this.persist();
      this.refreshPause();
    };
    this.$("pause-sfx").onclick = () => {
      this.save.sfxOn = !this.save.sfxOn;
      this.sound.setSfx(this.save.sfxOn);
      this.persist();
      this.refreshPause();
    };

    this.$("btn-revive").onclick = () => { this.engine.revive(); };
    this.$("btn-skip").onclick = () => { this.sound.click(); this.engine.skipRevive(); };

    this.$("screen-highscore").onclick = () => {
      this.sound.click();
      this.engine.goHome();
    };
    this.$("btn-share-hs").onclick = (e) => {
      e.stopPropagation();
      this.sound.click();
      const msg = `NEW HIGH SCORE in Rail Rush WebGL: ${fmtNum(this.hsData.score)} pts (${this.hsData.dist}m)!`;
      if (navigator.share) navigator.share({ title: "Rail Rush", text: msg }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(msg).catch(() => {});
    };

    this.$("btn-shop-close").onclick = () => { this.sound.click(); this._closeOverlay(); };
    document.querySelectorAll(".shop-tab").forEach((btn) => {
      btn.onclick = () => {
        this.sound.click();
        this.shopTab = btn.dataset.tab;
        if (this.shopTab === "outfits") this.prevOutfit = this.save.outfit;
        if (this.shopTab === "boards") this.prevBoard = this.save.boardStyle;
        this.renderShop();
      };
    });

    // Settings controls
    document.querySelectorAll("#set-quality button").forEach((btn) => {
      btn.onclick = () => {
        this.sound.click();
        this.engine.applyQuality(btn.dataset.q);
        this.persist();
        this._syncSettings();
      };
    });
    document.querySelectorAll("#set-ctrl button").forEach((btn) => {
      btn.onclick = () => {
        this.sound.click();
        this.save.ctrlMode = btn.dataset.c;
        this.persist();
        this._syncSettings();
        this.refreshTitle();
      };
    });
    this.$("set-music").onchange = (e) => { this.save.musicOn = e.target.checked; this.sound.setMusic(e.target.checked); this.persist(); };
    this.$("set-sfx").onchange = (e) => { this.save.sfxOn = e.target.checked; this.sound.setSfx(e.target.checked); this.persist(); };
    this.$("set-curve").onchange = (e) => { this.save.curveOn = e.target.checked; this.persist(); };
  }

  _closeOverlay() {
    if (this.engine.mode === "paused") {
      this._showOnly("screen-pause");
      this.refreshPause();
    } else {
      this._showOnly("screen-title");
      this.refreshTitle();
    }
  }

  onModeChange(mode) {
    if (mode === "title") { this._showOnly("screen-title"); this.refreshTitle(); }
    else if (mode === "play") { this._showOnly("screen-hud"); this.updateHud(); }
    else if (mode === "paused") { this._showOnly("screen-pause"); this.refreshPause(); }
    else if (mode === "revive") { this._showOnly("screen-revive"); this.updateRevive(); }
  }

  showHighScore(data) {
    this.hsData = data;
    this.$("hs-score").textContent = fmtNum(data.score);
    this.$("hs-hero").innerHTML = heroSvg(OUTFITS[this.save.outfit % OUTFITS.length], 112);
    this._showOnly("screen-highscore");
  }

  tickVisuals(dt) {
    if (!this.hsActive) return;
    const c = this.$("sunburst-canvas");
    if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = c.clientWidth || window.innerWidth;
    const h = c.clientHeight || window.innerHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    this.hsAngle += dt * 0.25;
    const cx = w * 0.5, cy = h * 0.52, maxR = Math.max(w, h) * 0.95;
    for (let i = 0; i < 12; i++) {
      const a0 = i * (Math.PI / 6) + this.hsAngle;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, maxR, a0, a0 + Math.PI / 12);
      ctx.closePath();
      ctx.fillStyle = "rgba(255, 228, 122, 0.26)";
      ctx.fill();
    }
    const cols = ["#4ade80", "#ffffff", "#e879f9", "#22e6f5", "#ff4d6d"];
    for (let i = 0; i < 16; i++) {
      const px = (i * 73 + Math.sin(this.hsAngle * 6 + i) * 24) % w;
      const py = (i * 83 + this.hsAngle * (240 + (i % 3) * 80)) % h;
      ctx.fillStyle = cols[i % cols.length];
      ctx.fillRect(px, py, 10, 6);
    }
  }

  _renderTopStrip(elId) {
    const el = this.$(elId);
    const pm = getPermMult(this.save);
    el.innerHTML = `
      <div class="jt-pill plain">💎 <span>${this.save.stones}</span></div>
      <button class="jt-pill" data-act="boosts">🪙 <span>${fmtCompact(this.save.totalCoins)}</span><span class="jt-plus">+</span></button>
      <button class="jt-pill" data-act="boards">🛹 <span>${this.save.boards}</span><span class="jt-plus">+</span></button>
      <div class="jt-spacer"></div>
      <div class="jt-mult">×${pm} ★</div>
      <button class="jt-gear" data-act="settings">⚙</button>
    `;
    el.querySelectorAll("button").forEach((b) => {
      b.onclick = () => {
        this.sound.click();
        if (b.dataset.act === "settings") this.openSettings();
        else this.openShop(b.dataset.act);
      };
    });
  }

  _syncAudioIcon() {
    const on = Boolean(this.save.musicOn);
    this.$("icon-audio-on").classList.toggle("hidden", !on);
    this.$("icon-audio-off").classList.toggle("hidden", on);
  }

  refreshTitle() {
    this._syncAudioIcon();
    this.$("title-coins").textContent = fmtCompact(this.save.totalCoins);
    this.$("title-stones").textContent = String(this.save.stones);
    const pm = getPermMult(this.save);
    this.$("title-best-text").textContent = this.save.bestScore > 0 ? `Best ${fmtNum(this.save.bestScore)} · ×${pm}` : `Play · ×${pm}`;
    const hasGift = this._dailyReady() || this.save.relicCrates > 0;
    this.$("title-best-dot").classList.toggle("hidden", !hasGift);
    this.$("shop-dot").classList.toggle("hidden", !(hasGift || this.save.totalCoins >= 150));
    this.$("title-hint").textContent =
      this.save.ctrlMode === "tap"
        ? "Tap sides to move · Tap center to jump · Arrow Keys supported"
        : "Swipe or Arrow Keys · Space / Double-tap for Board";
  }

  updateHud() {
    const e = this.engine;
    const sc = e.getScore();
    this.$("hud-score").textContent = fmtNum(sc);
    const multEl = this.$("hud-mult");
    multEl.textContent = `x${e.getMult()}`;
    multEl.classList.toggle("gold", e.multUntil > e.gt || (e.boardUntil > e.gt && this.save.boardStyle === 3));
    const coinsEl = this.$("hud-coins");
    if (coinsEl.textContent !== fmtNum(e.runCoins)) {
      coinsEl.textContent = fmtNum(e.runCoins);
      const pill = coinsEl.parentElement;
      pill.classList.remove("pop");
      void pill.offsetWidth;
      pill.classList.add("pop");
    }
    this.$("hud-speed").textContent = `${Math.floor(e.speed * 3)} km/h`;
    const spPct = Math.max(8, Math.min(100, ((e.speed - 14.5) / 15.5) * 100));
    this.$("hud-speed-fill").style.width = `${spPct}%`;
    const biomeEl = this.$("hud-biome");
    if (biomeEl && e.curBiome) biomeEl.textContent = e.curBiome.name;

    // Impact flash + dynamic speed vignette
    const flashEl = this.$("fx-flash");
    if (flashEl) {
      flashEl.style.opacity = e.fxFlash.toFixed(3);
      flashEl.style.background = e.fxFlashCol;
    }
    const vigEl = this.$("fx-vignette");
    if (vigEl) {
      const spA = 0.24 + Math.min(0.28, (e.speed - 14.5) * 0.018);
      vigEl.style.setProperty("--vig-alpha", spA.toFixed(3));
    }

    // Power-up bars
    const bars = [];
    if (e.jetUntil > e.gt) bars.push({ l: "JETPACK", r: e.jetUntil - e.gt, m: e.jetMax, c: "#ff8c5a" });
    if (e.magUntil > e.gt) bars.push({ l: "MAGNET", r: e.magUntil - e.gt, m: e.magMax, c: "#fb7185" });
    if (e.shoeUntil > e.gt) bars.push({ l: "BOOTS", r: e.shoeUntil - e.gt, m: e.shoeMax, c: "#38bdf8" });
    if (e.multUntil > e.gt) bars.push({ l: "2× SCORE", r: e.multUntil - e.gt, m: e.multMax, c: "#ffd43b" });
    this.$("hud-powers").innerHTML = bars
      .map((b) => `<div class="pwr-bar" style="border-color:${b.c}"><div class="pwr-bar-top"><span style="color:${b.c}">${b.l}</span><span>${b.r.toFixed(1)}s</span></div><div class="pwr-track"><div class="pwr-fill" style="width:${Math.max(2, (b.r / b.m) * 100)}%;background:${b.c}"></div></div></div>`)
      .join("");

    // Toast banner
    const ban = this.$("hud-banner");
    if (e.gt - e.bannerAt < 1.25) {
      ban.classList.remove("hidden");
      ban.textContent = e.banner;
      ban.style.borderColor = e.bannerCol;
      ban.style.color = e.bannerCol;
    } else if (e.stumbleUntil > e.gt) {
      ban.classList.remove("hidden");
      ban.textContent = "WATCH OUT!";
      ban.style.borderColor = "#ff4d4f";
      ban.style.color = "#ff6b6b";
    } else {
      ban.classList.add("hidden");
    }

    // Hoverboard vertical right gauge vs idle bottom-right button
    const boardOn = e.boardUntil > e.gt;
    this.$("hud-board-gauge").classList.toggle("hidden", !boardOn);
    this.$("btn-board").classList.toggle("hidden", boardOn || this.save.boards <= 0);
    this.$("hud-board-count").textContent = String(this.save.boards);
    if (boardOn) {
      const bf = Math.max(0, e.boardUntil - e.gt) / Math.max(1, getBoardDurMax(this.save));
      const litCount = Math.ceil(bf * 4);
      const segs = this.$("gauge-bars").children;
      for (let i = 0; i < 4; i++) segs[i].classList.toggle("lit", 4 - i <= litCount);
      this.$("gauge-icon").innerHTML = boardMiniSvg(BOARDS[this.save.boardStyle % BOARDS.length], true);
    }
  }

  updateRevive() {
    const left = Math.max(0, this.engine.reviveEnd - this.engine.gt);
    const cost = this.engine.getReviveCost();
    const can = this.save.stones >= cost;
    this.$("revive-num").textContent = String(Math.ceil(left));
    this.$("revive-ring").setAttribute("stroke-dashoffset", String(251.3 * (1 - left / 5)));
    const btn = this.$("btn-revive");
    btn.textContent = can ? `💎 Revive (${cost})` : `Need ${cost} Stones`;
    btn.classList.toggle("disabled", !can);
    this.$("revive-have").textContent = `Power Stones: ${this.save.stones}`;
  }

  refreshPause() {
    this._renderTopStrip("pause-top-strip");
    const ch = OUTFITS[this.save.outfit % OUTFITS.length];
    this.$("pause-hero-badge").innerHTML = heroSvg(ch, 50);
    this.$("pause-sub").textContent = `Score ${fmtNum(this.engine.getScore())} · +${fmtNum(this.engine.runCoins)} coins`;
    this.$("pause-mult-chip").textContent = `Score Multiplier: ×${getPermMult(this.save)} / ×8`;
    this.$("pause-missions").innerHTML = getMissionTargets(this.save)
      .map((m) => {
        const pct = Math.min(100, (m.prog / Math.max(1, m.goal)) * 100);
        const done = m.prog >= m.goal;
        return `<div class="mission-card"><div class="mc-left"><div class="mc-title">◎ ${m.title}</div><div class="mc-bar"><div class="mc-fill ${done ? "done" : ""}" style="width:${pct}%"></div><span>${Math.min(m.prog, m.goal)} / ${m.goal}</span></div></div><div class="mc-reward ${done ? "done" : ""}">${done ? "✓" : "+120 🪙"}</div></div>`;
      }).join("");
    const pm = this.$("pause-music");
    pm.textContent = this.save.musicOn ? "♪ Music On" : "♪ Muted";
    pm.classList.toggle("on", this.save.musicOn);
    const ps = this.$("pause-sfx");
    ps.textContent = this.save.sfxOn ? "⚡ SFX On" : "⚡ SFX Off";
    ps.classList.toggle("on", this.save.sfxOn);
  }

  openSettings() {
    this._syncSettings();
    this._showOnly("screen-settings");
  }

  _syncSettings() {
    document.querySelectorAll("#set-quality button").forEach((b) => b.classList.toggle("active", b.dataset.q === this.save.quality));
    document.querySelectorAll("#set-ctrl button").forEach((b) => b.classList.toggle("active", b.dataset.c === this.save.ctrlMode));
    this.$("set-music").checked = this.save.musicOn;
    this.$("set-sfx").checked = this.save.sfxOn;
    this.$("set-curve").checked = this.save.curveOn;
  }

  openShop(tab = "outfits") {
    this.shopTab = tab;
    this.prevOutfit = this.save.outfit;
    this.prevBoard = this.save.boardStyle;
    this._showOnly("screen-shop");
    this.renderShop();
  }

  renderShop() {
    this._renderTopStrip("shop-top-strip");
    document.querySelectorAll(".shop-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === this.shopTab));
    this.$("tab-rewards-dot").classList.toggle("hidden", !(this._dailyReady() || this.save.relicCrates > 0));

    const panel = this.$("showcase-panel");
    const stage = panel.querySelector(".showcase-stage");
    const list = this.$("shop-list");
    const perkEl = this.$("showcase-perk");
    const actBtn = this.$("showcase-action");

    if (this.shopTab === "outfits") {
      panel.classList.remove("hidden");
      stage.classList.remove("compact");
      perkEl.classList.add("hidden");
      this.showcase.active = true;
      this.showcase.setOutfit(this.prevOutfit);
      this.showcase.resize();

      const ch = OUTFITS[this.prevOutfit];
      const owned = this.save.unlockedSuits.includes(ch.id);
      const eq = this.save.outfit === ch.id;
      const can = !owned && (ch.cur === "stone" ? this.save.stones >= ch.cost : this.save.totalCoins >= ch.cost);
      this.$("showcase-title").textContent = ch.name;
      this.$("showcase-sub").textContent = ch.role;
      actBtn.className = "bevel-btn showcase-btn " + (eq ? "equipped" : owned ? "green" : can ? (ch.cur === "stone" ? "purple" : "green") : "disabled");
      actBtn.textContent = eq ? "EQUIPPED" : owned ? "SELECT" : `${ch.cost} ${ch.cur === "stone" ? "💎" : "🪙"}`;
      actBtn.onclick = () => {
        if (owned) { this.save.outfit = ch.id; }
        else if (can) {
          if (ch.cur === "stone") this.save.stones -= ch.cost; else this.save.totalCoins -= ch.cost;
          this.save.unlockedSuits.push(ch.id);
          this.save.outfit = ch.id;
          this.sound.powerUp();
        } else return;
        this.sound.click();
        this.engine.syncOutfitAndBoard();
        this.persist();
        this.renderShop();
      };

      const cardHtml = (o) => `<button class="tile-card ${this.prevOutfit === o.id ? "sel" : ""} ${this.save.outfit === o.id ? "eq" : ""}" data-oid="${o.id}">${heroSvg(o, 50)}<span>${o.name}</span></button>`;
      list.innerHTML = `<div class="outfit-grid">${OUTFITS.slice(0, 3).map(cardHtml).join("")}</div><div class="outfit-grid-2">${OUTFITS.slice(3).map(cardHtml).join("")}</div>`;
      list.querySelectorAll("[data-oid]").forEach((b) => {
        b.onclick = () => { this.sound.click(); this.prevOutfit = Number(b.dataset.oid); this.renderShop(); };
      });
    } else if (this.shopTab === "boards") {
      panel.classList.remove("hidden");
      stage.classList.add("compact");
      perkEl.classList.remove("hidden");
      this.showcase.active = true;
      this.showcase.setBoard(this.prevBoard);
      this.showcase.resize();

      const bd = BOARDS[this.prevBoard];
      const owned = this.save.unlockedBoards.includes(bd.id);
      const eq = this.save.boardStyle === bd.id;
      const can = !owned && (bd.cur === "stone" ? this.save.stones >= bd.cost : this.save.totalCoins >= bd.cost);
      this.$("showcase-title").textContent = bd.name;
      this.$("showcase-sub").textContent = bd.desc;
      perkEl.textContent = `⚡ ${bd.perk}: ${bd.perkDesc}`;
      perkEl.style.borderColor = bd.perkCol;
      actBtn.className = "bevel-btn showcase-btn " + (eq ? "equipped" : owned ? "green" : can ? (bd.cur === "stone" ? "purple" : "green") : "disabled");
      actBtn.textContent = eq ? "EQUIPPED" : owned ? "SELECT" : `${bd.cost} ${bd.cur === "stone" ? "💎" : "🪙"}`;
      actBtn.onclick = () => {
        if (owned) { this.save.boardStyle = bd.id; }
        else if (can) {
          if (bd.cur === "stone") this.save.stones -= bd.cost; else this.save.totalCoins -= bd.cost;
          this.save.unlockedBoards.push(bd.id);
          this.save.boardStyle = bd.id;
          this.sound.powerUp();
        } else return;
        this.sound.click();
        this.engine.syncOutfitAndBoard();
        this.persist();
        this.renderShop();
      };

      const bUpgs = [
        { k: "upgBoardDur", m: "dur", label: "Ride Duration", icon: "🛹", bg: "#0ea5e9", base: 180, step: 160, badge: `${Math.floor(getBoardDurMax(this.save))}s` },
        { k: "upgBoardJump", m: "jump", label: "Air Leap", icon: "👟", bg: "#22c55e", base: 220, step: 180, badge: `Lv ${this.save.upgBoardJump}` },
        { k: "upgBoardMag", m: "mag", label: "Board Magnet", icon: "🧲", bg: "#f43f5e", base: 260, step: 200, badge: `Lv ${this.save.upgBoardMag}` },
        { k: "upgBoardBlast", m: "blast", label: "Blast Wave", icon: "🛡", bg: "#f59e0b", base: 240, step: 180, badge: `Lv ${this.save.upgBoardBlast}` },
      ];
      list.innerHTML =
        `<div class="board-grid">${BOARDS.map((b) => `<button class="tile-card ${this.prevBoard === b.id ? "sel" : ""}" data-bid="${b.id}">${boardMiniSvg(b)}<span>${b.short}</span></button>`).join("")}</div>` +
        bUpgs.map((u) => {
          const lv = this.save[u.k], cost = u.base + lv * u.step, ok = lv < 5 && this.save.totalCoins >= cost;
          return `<div class="boost-card"><div class="bc-icon" style="background:${u.bg}">${u.icon}</div><div class="bc-body"><div class="bc-title-row"><span class="bc-title">${u.label}</span>${bd.match === u.m ? '<span class="best-tag">★ BEST</span>' : ""}</div><div class="upg-bar-row"><span class="upg-badge">${u.badge}</span><div class="upg-slots">${[0,1,2,3,4].map((p) => `<div class="upg-slot ${p < lv ? "lit" : ""}"></div>`).join("")}</div></div><button class="buy-btn ${lv >= 5 ? "maxed" : ok ? "" : "disabled"}" data-upg="${u.k}" data-cost="${cost}">${lv >= 5 ? "MAXED" : `${cost} 🪙`}</button></div></div>`;
        }).join("");
      list.querySelectorAll("[data-bid]").forEach((b) => { b.onclick = () => { this.sound.click(); this.prevBoard = Number(b.dataset.bid); this.renderShop(); }; });
      list.querySelectorAll("[data-upg]").forEach((b) => {
        b.onclick = () => {
          const k = b.dataset.upg, c = Number(b.dataset.cost);
          if (this.save[k] < 5 && this.save.totalCoins >= c) { this.save.totalCoins -= c; this.save[k]++; this.sound.coin(); this.persist(); this.renderShop(); }
        };
      });
    } else if (this.shopTab === "boosts") {
      panel.classList.add("hidden");
      this.showcase.active = false;
      const pUpgs = [
        { k: "upgJet", label: "Jetpack Upgrade", desc: "Flies into the sky for bonus coins", icon: "🚀", bg: "#ea580c", badge: `${6 + this.save.upgJet * 2}s` },
        { k: "upgMag", label: "Magnet Upgrade", desc: "Pulls every nearby coin straight to you", icon: "🧲", bg: "#e11d48", badge: `${8 + this.save.upgMag * 2}s` },
        { k: "upgShoe", label: "Super Boots", desc: "Leap right over trains with ease", icon: "👟", bg: "#0d9488", badge: `${8 + Math.round(this.save.upgShoe * 1.5)}s` },
        { k: "upgMult", label: "2× Multiplier", desc: "Doubles score & coin earnings longer", icon: "⭐", bg: "#d97706", badge: `${10 + this.save.upgMult * 2}s` },
      ];
      list.innerHTML =
        `<div class="card-banner">Boosts</div>` +
        `<div class="boost-card"><div class="bc-icon" style="background:linear-gradient(180deg,#38bdf8,#0284c7)">🛹<span class="bc-count">${this.save.boards}</span></div><div class="bc-body"><div class="bc-title">Hoverboard</div><div class="bc-desc">Double tap or Space to shield yourself</div><button class="buy-btn ${this.save.totalCoins >= 150 ? "" : "disabled"}" id="buy-hb">150 🪙</button></div></div>` +
        `<div class="boost-card"><div class="bc-icon" style="background:linear-gradient(180deg,#e879f9,#9333ea)">💎<span class="bc-count">${this.save.stones}</span></div><div class="bc-body"><div class="bc-title">Power Stone</div><div class="bc-desc">Revive after a crash & unlock rare gear</div><button class="buy-btn ${this.save.totalCoins >= 250 ? "" : "disabled"}" id="buy-ps">250 🪙</button></div></div>` +
        pUpgs.map((u) => {
          const lv = this.save[u.k], cost = 200 + lv * 150, ok = lv < 5 && this.save.totalCoins >= cost;
          return `<div class="boost-card"><div class="bc-icon" style="background:${u.bg}">${u.icon}</div><div class="bc-body"><div class="bc-title">${u.label}</div><div class="bc-desc">${u.desc}</div><div class="upg-bar-row"><span class="upg-badge">${u.badge}</span><div class="upg-slots">${[0,1,2,3,4].map((p) => `<div class="upg-slot ${p < lv ? "lit" : ""}"></div>`).join("")}</div></div><button class="buy-btn ${lv >= 5 ? "maxed" : ok ? "" : "disabled"}" data-upg="${u.k}" data-cost="${cost}">${lv >= 5 ? "MAXED" : `${cost} 🪙`}</button></div></div>`;
        }).join("");
      list.querySelector("#buy-hb").onclick = () => { if (this.save.totalCoins >= 150) { this.save.totalCoins -= 150; this.save.boards++; this.sound.coin(); this.persist(); this.renderShop(); } };
      list.querySelector("#buy-ps").onclick = () => { if (this.save.totalCoins >= 250) { this.save.totalCoins -= 250; this.save.stones++; this.sound.coin(); this.persist(); this.renderShop(); } };
      list.querySelectorAll("[data-upg]").forEach((b) => {
        b.onclick = () => {
          const k = b.dataset.upg, c = Number(b.dataset.cost);
          if (this.save[k] < 5 && this.save.totalCoins >= c) { this.save.totalCoins -= c; this.save[k]++; this.sound.coin(); this.persist(); this.renderShop(); }
        };
      });
    } else {
      panel.classList.add("hidden");
      this.showcase.active = false;
      const dReady = this._dailyReady();
      const toast = this.crateToast && performance.now() < this.crateToastUntil ? `<div class="shop-toast">${this.crateToast}</div>` : "";
      const missions = getMissionTargets(this.save).map((m) => {
        const pct = Math.min(100, (m.prog / Math.max(1, m.goal)) * 100);
        return `<div class="mission-card"><div class="mc-left"><div class="mc-title">◎ ${m.title}</div><div class="mc-bar"><div class="mc-fill ${pct >= 100 ? "done" : ""}" style="width:${pct}%"></div><span>${Math.min(m.prog, m.goal)} / ${m.goal}</span></div></div><div class="mc-reward">+120 🪙</div></div>`;
      }).join("");
      const lb = this.save.topRuns.length
        ? this.save.topRuns.map((r, i) => `<div class="lb-row"><span>${i === 0 ? "🥇" : i === 1 ? "🥈" : "🥉"}</span><span>#${i + 1} &nbsp;${fmtNum(r.score)}</span><span>${r.dist}m</span></div>`).join("")
        : `<p class="muted-center">Finish a run to set your leaderboard!</p>`;

      list.innerHTML =
        `<div class="boost-card" style="background:${dReady ? "#fff6cf" : "#fffdf5"}"><div class="bc-icon" style="background:#f59e0b">🎁</div><div class="bc-body"><div class="bc-title">Daily Gift</div><div class="bc-desc">Day ${this.save.dailyStreak} streak · +coins, +1 Stone, +1 Board</div></div><button class="buy-btn small-w ${dReady ? "" : "maxed"}" id="btn-daily">${dReady ? "CLAIM" : "Done"}</button></div>` +
        `<div class="boost-card"><div class="bc-icon" style="background:#ea580c">📦<span class="bc-count">${this.save.relicCrates}</span></div><div class="bc-body"><div class="bc-title">Relic Crate</div><div class="bc-desc">Win coins, boards or Power Stones!</div></div><button class="buy-btn small-w ${this.save.relicCrates > 0 ? "" : "maxed"}" id="btn-crate">${this.save.relicCrates > 0 ? "OPEN" : "None"}</button></div>` +
        toast +
        `<h3 style="font-size:14px;font-weight:900;margin-top:4px">Missions (+120 Coins & +1 Stone)</h3>` +
        missions +
        `<h3 style="font-size:14px;font-weight:900;margin-top:4px">Best Runs</h3>` +
        lb;

      list.querySelector("#btn-daily").onclick = () => {
        if (!this._dailyReady()) return;
        const today = todayDayIndex();
        const nextS = today === this.save.lastDailyDay + 1 ? this.save.dailyStreak + 1 : 1;
        const bonus = Math.min(400, 100 + nextS * 40);
        this.save.lastDailyDay = today; this.save.dailyStreak = nextS;
        this.save.totalCoins += bonus; this.save.stones++; this.save.boards++;
        this.crateToast = `+${bonus} Coins · +1 Stone · +1 Board!`;
        this.crateToastUntil = performance.now() + 4500;
        this.sound.powerUp(); this.persist(); this.renderShop();
      };
      list.querySelector("#btn-crate").onclick = () => {
        if (this.save.relicCrates <= 0) return;
        this.save.relicCrates--;
        const r = Math.random();
        if (r < 0.38) { this.save.totalCoins += 220; this.crateToast = "Won +220 Coins!"; }
        else if (r < 0.68) { this.save.stones += 2; this.crateToast = "JACKPOT: +2 Power Stones!"; }
        else { this.save.boards += 2; this.save.totalCoins += 80; this.crateToast = "Won +2 Boards & +80 Coins!"; }
        this.crateToastUntil = performance.now() + 4500;
        this.sound.powerUp(); this.persist(); this.renderShop();
      };
    }
  }
}
