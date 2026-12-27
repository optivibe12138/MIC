/* ==========================================================
   OPTIVIBE · 游戏屋（3 款暖陶像素风单机游戏 · 独立光影色盘 + 鲜活降噪音效）
   默认音频规范：全链路纯振荡器 + 88Hz 高通 / 1100Hz 低通降噪 + 柔和压缩，零白噪声底噪。
   1. 叠高塔 (stack)   — 晴蓝暖金晨光 → 午后 → 暮色 → 星夜（云端村落 + 炊烟 + 砌砖质感）
   2. 村外跑酷 (run)   — 琥珀珊瑚晚霞牧野 + 动态阵雨（单/二段跳 + 下滑滑铲/快落 + 金豆 + 防死局物理间距）
   3. 村口垂钓 (fish)  — 青岚薄雾碧湖 + 烟雨（坐姿垂钓者 + 10 种独立像素鱼 + 贝壳币 + 神秘溜鱼 + 鱼竿解锁制）
   ========================================================== */

window.OptivibeGames = (function () {
  "use strict";

  const BEST_KEY = "optivibe_game_best_v2";
  const FISH_KEY = "optivibe_fish_dex_v1";

  function loadJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || "") || fallback; } catch { return fallback; }
  }
  function saveJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }

  function getBest(id) { return loadJson(BEST_KEY, {})[id] || 0; }
  function saveBest(id, score) {
    const b = loadJson(BEST_KEY, {});
    if (score > (b[id] || 0)) { b[id] = score; saveJson(BEST_KEY, b); }
    return b[id] || 0;
  }

  /* ---------- 4 档渔具（解锁制：决定可钓出的最高鱼池与难度手感） ---------- */
  const RODS = [
    { id: "bamboo", name: "旧竹竿",   tier: 0, maxFishTier: 1, price: 0,   barRatio: 0.21, drainMul: 1.0,  waitMul: 1.0,  color: "#9e6b43", trim: "#6e472c", desc: "常见为主 · 偶遇进阶鱼" },
    { id: "carbon", name: "细碳竿",   tier: 1, maxFishTier: 2, price: 120, barRatio: 0.25, drainMul: 0.88, waitMul: 0.88, color: "#525259", trim: "#c2c2cc", desc: "解锁稀有鱼池 · 手感更稳" },
    { id: "cedar",  name: "杉木稳竿", tier: 2, maxFishTier: 2, price: 380, barRatio: 0.29, drainMul: 0.78, waitMul: 0.78, color: "#8c4a2e", trim: "#eab33d", desc: "稀有权重提升 · 抗拉更强" },
    { id: "golden", name: "村长金竿", tier: 3, maxFishTier: 3, price: 980, barRatio: 0.33, drainMul: 0.68, waitMul: 0.68, color: "#d69e3a", trim: "#fff4b8", desc: "唯一解锁传说鱼 · 村口至宝" },
  ];

  /* ---------- 10 种独立像素鱼（配平贝壳币售价 + 阶梯难度） ---------- */
  const FISH_SPECIES = [
    {
      id: "crucian", name: "小鲫鱼", rarity: "常见", tier: 0, price: 4,
      minCm: 10, maxCm: 24, weight: 30, speed: 0.92, jump: 0.42,
      palette: { b: "#cfa37e", d: "#9a6c49", f: "#b0825b", h: "#eed6bf", e: "#2d221c" },
      grid: [
        "......dddd......",
        "....ddbbbbdd....",
        "f..dbbhbbbbed...",
        "ffdbbbbbbbbbbd..",
        "ffdbbbbbbbbbbd..",
        "f..dbbbbbbbbd...",
        "....ddffffdd....",
        "......dddd......",
      ],
    },
    {
      id: "minnow", name: "青尾鲦", rarity: "常见", tier: 0, price: 5,
      minCm: 7, maxCm: 16, weight: 28, speed: 1.05, jump: 0.48,
      palette: { b: "#7ea897", d: "#4a7363", f: "#5f917e", h: "#cfe3da", e: "#2d221c" },
      grid: [
        "f.....dddd......",
        "ff...dbhhbd.....",
        ".ffddbbbbbbbed..",
        ".ffdbbbbbbbbbd..",
        "ff...dfffffdd...",
        "f.....dddd......",
      ],
    },
    {
      id: "shrimp", name: "溪水虾", rarity: "常见", tier: 0, price: 6,
      minCm: 5, maxCm: 12, weight: 24, speed: 1.12, jump: 0.54,
      palette: { b: "#e09572", d: "#b05c3c", f: "#f2bfa4", h: "#ffdcc9", e: "#2d221c" },
      grid: [
        "...........ff...",
        "..........f..f..",
        "...ddddd.dbbbef.",
        "..dbbhhbdbbbbd..",
        ".dbb.dbbd.dd....",
        "ff...d.d..d.d...",
        "f...f...f..f....",
      ],
    },
    {
      id: "clam", name: "暖河蚌", rarity: "常见", tier: 0, price: 8,
      minCm: 6, maxCm: 14, weight: 20, speed: 0.72, jump: 0.28,
      palette: { b: "#b09e8d", d: "#6e5d50", f: "#f0d6cf", h: "#fff7e8", e: "#d48fa0" },
      grid: [
        ".....dddddd.....",
        "...ddbbhhbbdd...",
        "..dbdbdbdbdbbd..",
        ".ddbbdbdbdbbbdd.",
        ".dffffehheffffd.",
        "..dddddddddddd..",
      ],
    },
    {
      id: "trout", name: "斑点鳟", rarity: "进阶", tier: 1, price: 14,
      minCm: 22, maxCm: 48, weight: 10, speed: 1.45, jump: 0.66,
      palette: { b: "#6c9bb0", d: "#395f70", f: "#82b1c4", h: "#cde3ed", s: "#2b424d", e: "#2d221c" },
      grid: [
        "f.....ddddd.....",
        "ff..ddbhshbdd...",
        ".ffdbbsbbbsbbed.",
        ".ffdbbbbbbsbbbd.",
        "ff..dbbbssbbbd..",
        "f....ddffffdd...",
      ],
    },
    {
      id: "koi", name: "陶红锦鲤", rarity: "进阶", tier: 1, price: 18,
      minCm: 28, maxCm: 66, weight: 8, speed: 1.56, jump: 0.72,
      palette: { b: "#f7f0e3", r: "#d45d4a", d: "#8c4a2e", f: "#e8b4a0", e: "#2d221c" },
      grid: [
        "f......rrrr.....",
        "ff...ddrrbbdd...",
        "fffdbbrrbbbrred.",
        ".ffdbbbbbbrrbbd.",
        "fffdbbrrbbbbbd..",
        "ff...ddffffdd...",
        "f......dddd.....",
      ],
    },
    {
      id: "grass", name: "翡翠草鱼", rarity: "进阶", tier: 1, price: 22,
      minCm: 35, maxCm: 80, weight: 6, speed: 1.52, jump: 0.7,
      palette: { b: "#5e916b", d: "#32573c", f: "#7aad86", h: "#b7dbbe", e: "#2d221c" },
      grid: [
        "f.....dddddd....",
        "ff..ddbbhhbbdd..",
        "ffddbbbbdbbbbed.",
        "ffdbbbdbbbbdbbd.",
        "ff..dbbbbbbbbd..",
        "f....ddffffdd...",
      ],
    },
    {
      id: "catfish", name: "珍珠鲶", rarity: "稀有", tier: 2, price: 38,
      minCm: 40, maxCm: 92, weight: 10, speed: 1.82, jump: 0.86,
      palette: { b: "#625c6e", d: "#3a3542", f: "#9a8fae", h: "#c5bdd6", e: "#2d221c" },
      grid: [
        ".......dddd.....",
        "f...ddbbbbbbdd..",
        "ffddbbhhbbbbbbed",
        "ffdbbbbbbbbbbbb.",
        "f...ddbbbbbddf..",
        "......ddff..f.f.",
      ],
    },
    {
      id: "eel", name: "暮光鳗", rarity: "稀有", tier: 2, price: 52,
      minCm: 48, maxCm: 112, weight: 8.5, speed: 1.94, jump: 0.9,
      palette: { b: "#4b5a7d", d: "#29334d", f: "#f2c14e", h: "#8599c7", e: "#fff4b8" },
      grid: [
        "....ffff........",
        "..ddbbbbdd...ff.",
        "ffdbbbhhbbddbbe.",
        ".ffddbbbbbbbbbd.",
        ".....ddffffdd...",
      ],
    },
    {
      id: "dragon", name: "金鳞龙鱼", rarity: "传说", tier: 3, price: 110,
      minCm: 68, maxCm: 150, weight: 3.2, speed: 2.15, jump: 0.98,
      palette: { b: "#eab33d", d: "#9e6616", f: "#d45d4a", h: "#fff2a8", e: "#2d221c" },
      grid: [
        "f......f..f..f..",
        "ff...ddbhbbddf..",
        "fffdbbhbbbhbbed.",
        "ffdbbbbhbhbbbd..",
        "fffdbbbbbbbbdf..",
        "ff...ddffffd..f.",
        "f......dddd.....",
      ],
    },
  ];

  const MYSTERY_FISH_GRID = [
    "....ddddd...",
    ".dddbbbbbb..",
    "dddbbbbbbbbd",
    "dddbbbbbbbbd",
    ".dddbbbbbb..",
    "....ddddd...",
  ];

  function fishById(id) { return FISH_SPECIES.find((f) => f.id === id) || FISH_SPECIES[0]; }

  function loadFishDex() {
    const raw = loadJson(FISH_KEY, {});
    return {
      total: Number(raw.total) || 0,
      coins: Number(raw.coins) || 0,
      caught: raw.caught && typeof raw.caught === "object" ? raw.caught : {},
      bag: raw.bag && typeof raw.bag === "object" ? raw.bag : {},
      ownedRods: Array.isArray(raw.ownedRods) && raw.ownedRods.length ? raw.ownedRods : ["bamboo"],
      equippedRod: raw.equippedRod && RODS.some((r) => r.id === raw.equippedRod) ? raw.equippedRod : "bamboo",
    };
  }
  function saveFishDex(dex) { saveJson(FISH_KEY, dex); return dex; }
  function getRodInfo(dexOrNull) {
    const dex = dexOrNull && typeof dexOrNull === "object" ? dexOrNull : loadFishDex();
    return RODS.find((r) => r.id === dex.equippedRod) || RODS[0];
  }
  function recordFish(sp, cm) {
    const dex = loadFishDex();
    const isNew = !dex.caught[sp.id];
    const prev = dex.caught[sp.id] || { count: 0, maxCm: 0 };
    dex.caught[sp.id] = { count: prev.count + 1, maxCm: Math.max(prev.maxCm, cm) };
    dex.bag[sp.id] = (dex.bag[sp.id] || 0) + 1;
    dex.total = (dex.total || 0) + 1;
    saveFishDex(dex);
    return { isNew, dex };
  }
  function sellFish(fishId, qty = 1) {
    const dex = loadFishDex();
    const have = dex.bag[fishId] || 0;
    const n = Math.min(have, qty);
    if (n <= 0) return { sold: 0, earned: 0, dex };
    const sp = fishById(fishId);
    const earned = sp.price * n;
    dex.bag[fishId] = have - n;
    if (dex.bag[fishId] <= 0) delete dex.bag[fishId];
    dex.coins += earned;
    saveFishDex(dex);
    return { sold: n, earned, dex };
  }
  function sellAllFish() {
    const dex = loadFishDex();
    let earned = 0, sold = 0;
    for (const [id, cnt] of Object.entries(dex.bag)) {
      const sp = fishById(id);
      if (cnt > 0) { earned += sp.price * cnt; sold += cnt; }
    }
    dex.bag = {};
    dex.coins += earned;
    saveFishDex(dex);
    return { sold, earned, dex };
  }
  function buyOrEquipRod(rodId) {
    const dex = loadFishDex();
    const rod = RODS.find((r) => r.id === rodId);
    if (!rod) return { ok: false, reason: "找不到该鱼竿", dex };
    if (dex.ownedRods.includes(rodId)) {
      dex.equippedRod = rodId; saveFishDex(dex);
      return { ok: true, action: "equip", rod, dex };
    }
    if (dex.coins < rod.price) return { ok: false, reason: `贝壳不足，还差 ${rod.price - dex.coins}`, dex };
    dex.coins -= rod.price; dex.ownedRods.push(rodId); dex.equippedRod = rodId;
    saveFishDex(dex);
    return { ok: true, action: "buy", rod, dex };
  }
  function fishBagCount(dex) {
    return Object.values(dex.bag || {}).reduce((s, n) => s + (Number(n) || 0), 0);
  }
  function fishSvg(sp, size = 42, silhouette = false) {
    const rows = sp.grid, h = rows.length, w = rows[0].length;
    let rects = "";
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const ch = rows[y][x];
        if (ch === ".") continue;
        rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${silhouette ? "#6b5a4f" : (sp.palette[ch] || "#c99a74")}"/>`;
      }
    }
    return `<svg class="px-svg" width="${size}" height="${Math.round((size * h) / w)}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
  }
  function shellSvg(size = 13) {
    return `<svg class="px-svg" width="${size}" height="${size}" viewBox="0 0 10 9" shape-rendering="crispEdges" aria-hidden="true" style="vertical-align:-2px;"><rect x="3" y="1" width="4" height="1" fill="#f5e6d3"/><rect x="1" y="2" width="8" height="2" fill="#e8c3a9"/><rect x="0" y="4" width="10" height="2" fill="#d9a07b"/><rect x="2" y="6" width="6" height="2" fill="#c27652"/><rect x="4" y="2" width="1" height="5" fill="#fff6eb"/><rect x="6" y="3" width="1" height="4" fill="#b36544"/></svg>`;
  }
  function rodSvg(rod, size = 32) {
    return `<svg class="px-svg" width="${size}" height="${size}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="2" y="13" width="2" height="2" fill="${rod.trim}"/>
      <rect x="3" y="11" width="2" height="2" fill="${rod.color}"/>
      <rect x="5" y="9" width="2" height="2" fill="${rod.color}"/>
      <rect x="7" y="7" width="2" height="2" fill="${rod.color}"/>
      <rect x="9" y="5" width="2" height="2" fill="${rod.trim}"/>
      <rect x="11" y="3" width="2" height="2" fill="${rod.color}"/>
      <rect x="13" y="2" width="1" height="8" fill="rgba(180,175,165,0.9)"/>
      <rect x="12" y="10" width="3" height="2" fill="#d45d4a"/>
    </svg>`;
  }
  function drawGridCanvas(ctx, rows, palette, cx, cy, scale = 2.4) {
    const h = rows.length, w = rows[0].length;
    const ox = -(w * scale) / 2, oy = -(h * scale) / 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const ch = rows[y][x];
        if (ch === ".") continue;
        ctx.fillStyle = palette[ch] || "#f5efe5";
        ctx.fillRect(Math.round(cx + ox + x * scale), Math.round(cy + oy + y * scale), Math.ceil(scale), Math.ceil(scale));
      }
    }
  }

  /* ---------- 鲜活且零底噪的独立音频引擎 ---------- */
  let gCtx = null, gMaster = null, gBgmGain = null, gSfxBus = null, gBgmTimer = null, gBgmStep = 0;

  function ensureAudio(getSettings) {
    const s = getSettings ? getSettings() : { sound: true, soundVolume: "mid" };
    if (!s.sound) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!gCtx) {
      gCtx = new Ctx();
      const hpf = gCtx.createBiquadFilter();
      hpf.type = "highpass"; hpf.frequency.value = 88; hpf.Q.value = 0.22;
      const lpf = gCtx.createBiquadFilter();
      lpf.type = "lowpass"; lpf.frequency.value = 1100; lpf.Q.value = 0.25;
      const comp = gCtx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 2.0;
      gMaster = gCtx.createGain(); gMaster.gain.value = 0.82;
      hpf.connect(lpf); lpf.connect(comp); comp.connect(gMaster); gMaster.connect(gCtx.destination);
      gSfxBus = hpf;

      gBgmGain = gCtx.createGain(); gBgmGain.gain.value = 0.0001;
      const bgmLpf = gCtx.createBiquadFilter();
      bgmLpf.type = "lowpass"; bgmLpf.frequency.value = 920; bgmLpf.Q.value = 0.2;
      gBgmGain.connect(bgmLpf); bgmLpf.connect(hpf);
    }
    const volMap = { low: 0.44, mid: 0.82, high: 1.04 };
    gMaster.gain.setTargetAtTime(volMap[s.soundVolume] || 0.82, gCtx.currentTime, 0.08);
    if (gCtx.state === "suspended") gCtx.resume();
    return gSfxBus;
  }

  function note(target, freq, startDelay, dur, vol = 0.2, wave = "sine", endFreq = null) {
    if (!gCtx || !target) return;
    const t = gCtx.currentTime + startDelay;
    const osc = gCtx.createOscillator();
    const g = gCtx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq && endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(55, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.022, dur * 0.24));
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    osc.connect(g); g.connect(target);
    osc.start(t); osc.stop(t + dur + 0.04);
  }

  function sfx(getSettings, freq, endFreq, dur, vol = 0.22, wave = "sine", delay = 0) {
    try {
      const bus = ensureAudio(getSettings);
      if (bus) note(bus, freq, delay, dur, vol, wave, endFreq);
    } catch {}
  }

  function stopGameBgm() {
    if (gBgmTimer) { clearInterval(gBgmTimer); gBgmTimer = null; }
    if (gBgmGain && gCtx) {
      const now = gCtx.currentTime;
      gBgmGain.gain.cancelScheduledValues(now);
      gBgmGain.gain.setValueAtTime(Math.max(0.0001, gBgmGain.gain.value), now);
      gBgmGain.gain.linearRampToValueAtTime(0.0001, now + 0.35);
    }
  }

  function startGameBgm(gameId, getSettings) {
    stopGameBgm();
    if (!ensureAudio(getSettings) || !gBgmGain) return;
    gBgmStep = 0;
    const now = gCtx.currentTime;
    gBgmGain.gain.cancelScheduledValues(now);
    gBgmGain.gain.setValueAtTime(0.0001, now);
    gBgmGain.gain.linearRampToValueAtTime(0.86, now + 0.7);

    const BGM_DATA = {
      // 叠高塔：明亮轻快的晨光马林巴琶音（C - G - Am - F）
      stack: {
        ms: 420,
        seq:  [523.25, 392.0, 329.63, 440.0, 392.0, 293.66, 392.0, 493.88, 440.0, 329.63, 261.63, 392.0, 349.23, 261.63, 329.63, 440.0],
        harm: [null, null, 659.25, null, null, null, 587.33, null, null, null, 523.25, null, null, null, 659.25, null],
        bass: [130.81, null, 130.81, null, 98.0, null, 98.0, null, 110.0, null, 110.0, null, 87.31, null, 87.31, null],
        dur: 0.52, vol: 0.14, wave: "sine",
      },
      // 村外跑酷：充满活力的晚霞行进拨弦（G - D - Em - C）
      run: {
        ms: 270,
        seq:  [392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 440.0, 587.33, 329.63, 493.88, 587.33, 493.88, 261.63, 392.0, 523.25, 493.88],
        harm: [null, null, 392.0, null, null, null, 293.66, null, null, null, 329.63, null, null, null, 392.0, null],
        bass: [196.0, null, 196.0, null, 146.83, null, 146.83, null, 164.81, null, 164.81, null, 130.81, null, 196.0, null],
        dur: 0.28, vol: 0.12, wave: "triangle",
      },
      // 村口垂钓：青岚碧湖五声古风拨弦 + 偶然轻盈水滴泛音
      fish: {
        ms: 680,
        seq:  [293.66, 329.63, 440.0, 587.33, 440.0, 329.63, 246.94, 329.63, 392.0, 493.88, 392.0, 293.66, 220.0, 293.66, 392.0, 440.0],
        harm: [null, null, null, 880.0, null, null, null, 659.25, null, null, null, 783.99, null, null, null, 659.25],
        bass: [146.83, null, null, null, 146.83, null, 123.47, null, 98.0, null, null, null, 110.0, null, null, null],
        dur: 1.05, vol: 0.13, wave: "sine",
      },
    };
    const cfg = BGM_DATA[gameId] || BGM_DATA.stack;
    const playStep = () => {
      const s = getSettings ? getSettings() : { sound: true };
      if (!s.sound || !gCtx || !gBgmGain || document.hidden) return;
      const i = gBgmStep % cfg.seq.length;
      gBgmStep += 1;
      note(gBgmGain, cfg.seq[i], 0, cfg.dur, cfg.vol, cfg.wave);
      if (cfg.harm && cfg.harm[i]) note(gBgmGain, cfg.harm[i], 0.04, cfg.dur * 0.72, cfg.vol * 0.42, "sine");
      if (cfg.bass[i]) note(gBgmGain, cfg.bass[i], 0, cfg.dur * 1.25, cfg.vol * 0.68, "sine");
    };
    playStep();
    gBgmTimer = setInterval(playStep, cfg.ms);
  }

  function vibe(ms = 8) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch {} }
  function lerp(a, b, t) { return a + (b - a) * Math.max(0, Math.min(1, t)); }
  function lerpColor(c1, c2, t) {
    const k = Math.max(0, Math.min(1, t));
    return `rgb(${Math.round(lerp(c1[0], c2[0], k))},${Math.round(lerp(c1[1], c2[1], k))},${Math.round(lerp(c1[2], c2[2], k))})`;
  }
  function fillSkyGrad(ctx, W, H, topCol, midCol, botCol) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, topCol);
    g.addColorStop(0.55, midCol);
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  const STACK_PALETTE = [
    "#d99a73", "#c27652", "#b36242", "#8e6d56", "#6b9470",
    "#d69e3a", "#b85a48", "#648294", "#8c5c4b", "#547d5a",
  ];

  function createGameController(canvas, gameId, callbacks) {
    const { onScore, onBest, onState, onFishCaught, getSettings, getAvatarId } = callbacks;
    let rafId = null, dead = false, activeCleanup = null;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.parentElement.getBoundingClientRect();
    const W = Math.max(280, Math.round(rect.width) || 340);
    const H = Math.max(360, Math.round(rect.height) || 440);
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.touchAction = "none";
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    startGameBgm(gameId, getSettings);
    const setScore = (sc) => { onScore(sc); onBest(saveBest(gameId, sc)); };

    /* ================= 1. 叠高塔 (stack) — 晴蓝暖金晨光 → 午后 → 暮色 → 星夜 ================= */
    function startStack() {
      const BH = 25;
      const baseW = Math.min(182, W * 0.56);
      let blocks = [{ x: (W - baseW) / 2, w: baseW, y: 0, color: "#9c6d4f" }];
      let falling = [], particles = [], floats = [], smokes = [], birds = [];
      let cur = null, dir = 1, score = 0, combo = 0, over = false, shake = 0, camY = 0, ring = 0;
      let smokeTimer = 0, shooting = null, lastTs = performance.now();

      const clouds = [
        { x: 20, y: 88, w: 72, s: 12 },
        { x: W * 0.58, y: 138, w: 84, s: 8 },
        { x: W * 0.2, y: 200, w: 60, s: 14 },
      ];
      for (let i = 0; i < 3; i++) birds.push({ x: W * (0.2 + i * 0.25), y: 74 + i * 28, sp: 24 + i * 7, ph: i * 1.4 });
      const stars = Array.from({ length: 28 }, (_, i) => ({
        x: (i * 61 + 19) % W, y: 16 + (i * 37) % Math.round(H * 0.6), sz: i % 5 === 0 ? 3 : 2, ph: i * 1.1,
      }));

      const spawnNext = () => {
        const top = blocks[blocks.length - 1];
        const level = blocks.length;
        const isBonus = level > 0 && level % 10 === 0;
        const speedBase = 152 + Math.min(220, Math.floor((level - 1) / 4) * 18);
        const startLeft = level % 2 === 1;
        dir = startLeft ? 1 : -1;
        cur = {
          x: startLeft ? -top.w * 0.6 : W - top.w * 0.4,
          w: top.w, speed: speedBase,
          color: isBonus ? "#eab33d" : STACK_PALETTE[level % STACK_PALETTE.length],
          bonus: isBonus, level,
        };
      };

      const drop = () => {
        if (over || !cur) return;
        const top = blocks[blocks.length - 1];
        const left = Math.max(cur.x, top.x);
        const right = Math.min(cur.x + cur.w, top.x + top.w);
        const ov = right - left;
        const diff = cur.x - top.x;

        if (ov <= 2) {
          falling.push({ x: cur.x, w: cur.w, y: top.y + BH, vy: 20, color: cur.color });
          cur = null; over = true; shake = 8; vibe(24);
          sfx(getSettings, 200, 95, 0.36, 0.24, "sine");
          onState("over", score);
          return;
        }
        const isPerfect = Math.abs(diff) <= 5.5;
        let placedX = left, placedW = ov;
        if (isPerfect) {
          placedX = top.x; placedW = cur.bonus ? Math.min(baseW, top.w + 18) : top.w;
          combo += 1; shake = 4; ring = 1; vibe(10);
          const fBase = 392 + Math.min(combo, 7) * 38;
          sfx(getSettings, fBase, fBase * 1.25, 0.22, 0.2, "triangle");
          sfx(getSettings, fBase * 1.5, fBase * 1.5, 0.28, 0.12, "sine", 0.06);
          floats.push({ x: placedX + placedW / 2, y: top.y + BH + 14, txt: combo > 1 ? `Perfect ×${combo}` : "Perfect!", life: 0.78, gold: true });
          for (let i = 0; i < 12; i++) {
            particles.push({ x: placedX + placedW / 2, y: top.y + BH, vx: (Math.random() - 0.5) * 160, vy: 30 + Math.random() * 100, life: 0.52, gold: true });
          }
        } else {
          combo = 0; shake = 1.5; vibe(6);
          sfx(getSettings, 235, 145, 0.13, 0.18, "sine");
          const fx = diff < 0 ? cur.x : right, fw = Math.abs(diff);
          if (fw > 2) falling.push({ x: fx, w: fw, y: top.y + BH, vy: 0, color: cur.color });
          for (let i = 0; i < 5; i++) {
            particles.push({ x: fx + fw / 2, y: top.y + BH, vx: (Math.random() - 0.5) * 70, vy: -10 + Math.random() * 40, life: 0.36, gold: false });
          }
        }
        blocks.push({ x: placedX, w: placedW, y: top.y + BH, color: cur.color, bonus: cur.bonus });
        score += 1; setScore(score);
        if (cur.bonus) {
          sfx(getSettings, 523, 784, 0.28, 0.2, "triangle");
          sfx(getSettings, 784, 1046, 0.32, 0.14, "sine", 0.09);
        }
        spawnNext();
      };

      const onDown = (e) => { e.preventDefault(); drop(); };
      canvas.addEventListener("pointerdown", onDown);
      activeCleanup = () => canvas.removeEventListener("pointerdown", onDown);
      spawnNext(); onBest(getBest("stack")); onScore(0); onState("playing", 0);

      const drawBrick = (x, y, w, h, color, bonus = false) => {
        ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), h);
        ctx.fillStyle = bonus ? "rgba(255,250,200,0.48)" : "rgba(255,246,232,0.3)";
        ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), 4);
        ctx.fillStyle = "rgba(42,28,24,0.22)";
        ctx.fillRect(Math.round(x), Math.round(y + h - 4), Math.round(w), 4);
        ctx.fillStyle = "rgba(42,28,24,0.14)";
        for (let sx = 24; sx < w - 12; sx += 28) ctx.fillRect(Math.round(x + sx), Math.round(y + 4), 2, h - 8);
        ctx.strokeStyle = "#2d2622"; ctx.lineWidth = 2; ctx.strokeRect(Math.round(x), Math.round(y), Math.round(w), h);
      };

      const tick = (now) => {
        if (dead) return;
        const dt = Math.min(0.04, (now - lastTs) / 1000);
        lastTs = now;

        if (!over && cur) {
          cur.x += dir * cur.speed * dt;
          if (cur.x + cur.w > W - 6 && dir > 0) dir = -1;
          if (cur.x < 6 && dir < 0) dir = 1;
        }
        falling.forEach((f) => { f.vy -= 860 * dt; f.y += f.vy * dt; });
        falling = falling.filter((f) => f.y > -220);
        particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 300 * dt; p.life -= dt; });
        particles = particles.filter((p) => p.life > 0);
        floats.forEach((fl) => { fl.y += 42 * dt; fl.life -= dt; });
        floats = floats.filter((fl) => fl.life > 0);
        ring = Math.max(0, ring - dt * 2.1); shake = Math.max(0, shake - dt * 22);

        smokeTimer -= dt;
        if (smokeTimer <= 0) {
          smokeTimer = 0.52;
          smokes.push({ x: 46, y: 0, life: 2.2, drift: (Math.random() - 0.15) * 14 });
        }
        smokes.forEach((sm) => { sm.y += 20 * dt; sm.x += sm.drift * dt; sm.life -= dt; });
        smokes = smokes.filter((sm) => sm.life > 0);
        clouds.forEach((c) => { c.x += c.s * dt; if (c.x > W + 20) c.x = -c.w - 10; });
        birds.forEach((b) => { b.x += b.sp * dt; if (b.x > W + 20) b.x = -20; });

        const topY = blocks[blocks.length - 1].y;
        camY += (Math.max(0, topY - H * 0.44) - camY) * Math.min(1, dt * 6);
        const skyT = Math.min(1, score / 32);

        // 晴蓝暖金晨光 → 暮色 → 璀璨星夜（和另外两款彻底拉开）
        const cTop = skyT < 0.5 ? lerpColor([106, 162, 204], [84, 96, 148], skyT * 2) : lerpColor([84, 96, 148], [26, 30, 56], (skyT - 0.5) * 2);
        const cMid = skyT < 0.5 ? lerpColor([176, 214, 228], [198, 168, 168], skyT * 2) : lerpColor([198, 168, 168], [52, 48, 86], (skyT - 0.5) * 2);
        const cBot = skyT < 0.5 ? lerpColor([247, 240, 220], [240, 198, 152], skyT * 2) : lerpColor([240, 198, 152], [78, 66, 98], (skyT - 0.5) * 2);
        fillSkyGrad(ctx, W, H, cTop, cMid, cBot);

        // 温暖晨日 / 星夜弯月
        const sunAlpha = Math.max(0, 1 - skyT * 1.45);
        if (sunAlpha > 0.04) {
          ctx.fillStyle = `rgba(255,232,150,${sunAlpha * 0.28})`;
          ctx.fillRect(W - 88, 30, 48, 48);
          ctx.fillStyle = `rgba(255,244,188,${sunAlpha * 0.95})`;
          ctx.fillRect(W - 80, 38, 32, 32);
        }
        if (score >= 16) {
          const sa = Math.min(0.95, (score - 16) / 14);
          for (const st of stars) {
            const tw = 0.5 + 0.5 * Math.sin(now * 0.004 + st.ph);
            ctx.fillStyle = `rgba(255,244,210,${sa * tw})`;
            ctx.fillRect(st.x, st.y, st.sz, st.sz);
          }
          ctx.fillStyle = `rgba(255,244,200,${sa})`; ctx.fillRect(W - 62, 36, 22, 22);
          ctx.fillStyle = cTop; ctx.fillRect(W - 55, 34, 18, 18);
          if (!shooting && score >= 24 && Math.random() < 0.006) shooting = { x: W * 0.18, y: 34, life: 0.7 };
          if (shooting) {
            shooting.x += 220 * dt; shooting.y += 90 * dt; shooting.life -= dt;
            ctx.fillStyle = `rgba(255,248,220,${Math.max(0, shooting.life)})`;
            ctx.fillRect(shooting.x, shooting.y, 16, 2);
            if (shooting.life <= 0) shooting = null;
          }
        } else {
          // 清晨飞鸟剪影
          ctx.fillStyle = "rgba(62,82,98,0.55)";
          for (const b of birds) {
            const wing = Math.sin(now * 0.012 + b.ph) > 0 ? 0 : 2;
            ctx.fillRect(Math.round(b.x), Math.round(b.y + wing), 4, 2);
            ctx.fillRect(Math.round(b.x + 5), Math.round(b.y + wing), 4, 2);
          }
        }

        // 蓬松阳光白云
        for (const c of clouds) {
          ctx.fillStyle = skyT > 0.65 ? "rgba(180,176,214,0.22)" : "rgba(255,253,248,0.88)";
          ctx.fillRect(Math.round(c.x), Math.round(c.y), c.w, 10);
          ctx.fillRect(Math.round(c.x + 12), Math.round(c.y - 8), Math.round(c.w * 0.56), 9);
          ctx.fillStyle = skyT > 0.65 ? "rgba(80,76,120,0.24)" : "rgba(176,204,220,0.42)";
          ctx.fillRect(Math.round(c.x + 2), Math.round(c.y + 8), c.w - 4, 4);
        }

        ctx.save();
        ctx.translate(shake ? (Math.random() - 0.5) * shake : 0, shake ? (Math.random() - 0.5) * shake : 0);
        const groundY = H - 56, gy = groundY + camY;

        if (gy < H + 90) {
          ctx.fillStyle = "#8cb0a4";
          ctx.fillRect(0, gy - 54, W * 0.44, 54);
          ctx.fillRect(W * 0.14, gy - 72, W * 0.2, 18);
          ctx.fillRect(W * 0.55, gy - 48, W * 0.45, 48);
          ctx.fillRect(W * 0.68, gy - 68, W * 0.18, 20);
        }
        ctx.fillStyle = "#7a5e48"; ctx.fillRect(0, gy, W, H + 60);
        ctx.fillStyle = "#6ca35f"; ctx.fillRect(0, gy, W, 6);
        ctx.fillStyle = "#4d7d44"; ctx.fillRect(0, gy + 5, W, 3);

        if (gy < H + 90) {
          ctx.fillStyle = "#f2e5d0"; ctx.fillRect(10, gy - 28, 42, 28);
          ctx.fillStyle = "#8a6148"; ctx.fillRect(42, gy - 42, 8, 16);
          ctx.fillStyle = "#c95b42"; ctx.fillRect(4, gy - 36, 54, 9);
          ctx.fillStyle = "#a8442e"; ctx.fillRect(10, gy - 43, 42, 7);
          ctx.fillStyle = "#ffd966"; ctx.fillRect(18, gy - 19, 10, 10);
          ctx.fillStyle = "#fff8d6"; ctx.fillRect(19, gy - 18, 4, 4); // 窗棂高光
          ctx.fillStyle = "#7a4e32"; ctx.fillRect(34, gy - 16, 10, 16);
          // 门旁小暖灯笼
          const lg = 0.25 + 0.1 * Math.sin(now * 0.005);
          ctx.fillStyle = `rgba(255,214,102,${lg})`; ctx.fillRect(28, gy - 18, 8, 8);
          ctx.fillStyle = "#ffe08a"; ctx.fillRect(30, gy - 16, 4, 4);
          for (let fx = 54; fx <= 70; fx += 8) { ctx.fillStyle = "#9c7056"; ctx.fillRect(fx, gy - 12, 3, 12); }
          ctx.fillStyle = "#b88a68"; ctx.fillRect(54, gy - 9, 19, 2);
          for (const sm of smokes) {
            ctx.fillStyle = `rgba(255,255,255,${Math.max(0, (sm.life / 2.2) * 0.72)})`;
            const sz = 4 + Math.round((1 - sm.life / 2.2) * 5);
            ctx.fillRect(Math.round(sm.x), Math.round(gy - 46 - sm.y), sz, sz);
          }

          ctx.fillStyle = "#6e472c"; ctx.fillRect(W - 30, gy - 16, 6, 16);
          ctx.fillStyle = "#3f7d4e"; ctx.fillRect(W - 44, gy - 32, 34, 18);
          ctx.fillStyle = "#539962"; ctx.fillRect(W - 40, gy - 44, 26, 14);
          ctx.fillStyle = "#73b57f"; ctx.fillRect(W - 34, gy - 54, 14, 11);
          ctx.fillStyle = "#5e3c25"; ctx.fillRect(W - 60, gy - 12, 4, 12);
          ctx.fillStyle = "#59945d"; ctx.fillRect(W - 69, gy - 26, 22, 16);
          ctx.fillStyle = "#f2c14e"; ctx.fillRect(W - 64, gy - 4, 3, 3);
          ctx.fillStyle = "#e87664"; ctx.fillRect(W - 52, gy - 5, 3, 3);
        }

        // 清晨漂浮花粉光点
        if (skyT < 0.7) {
          ctx.fillStyle = "rgba(255,250,224,0.45)";
          for (let i = 0; i < 6; i++) {
            const px = ((i * 58 + now * 0.015) % W);
            const py = 60 + i * 38 + Math.sin(now * 0.002 + i) * 10;
            ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
          }
        }

        for (let lv = 10; lv <= Math.max(30, score + 10); lv += 10) {
          const my = groundY - lv * BH + camY;
          if (my > 0 && my < H) {
            ctx.fillStyle = skyT > 0.55 ? "rgba(255,232,196,0.22)" : "rgba(62,88,108,0.2)"; ctx.fillRect(0, my, W, 1);
            ctx.fillStyle = skyT > 0.55 ? "rgba(255,240,214,0.72)" : "rgba(48,68,86,0.7)";
            ctx.font = "700 10px sans-serif"; ctx.textAlign = "left";
            ctx.fillText(`${lv}F`, 8, my - 3);
          }
        }

        for (const b of blocks) drawBrick(b.x, groundY - b.y + camY - BH, b.w, BH, b.color, b.bonus);
        if (ring > 0) {
          const top = blocks[blocks.length - 1], py = groundY - top.y + camY - BH;
          ctx.strokeStyle = `rgba(255,214,88,${ring})`; ctx.lineWidth = 3;
          ctx.strokeRect(top.x - (1 - ring) * 14, py - (1 - ring) * 6, top.w + (1 - ring) * 28, BH + (1 - ring) * 12);
        }
        if (cur && !over) {
          // 落点对齐虚线投影，手机端更好瞄准
          const top = blocks[blocks.length - 1];
          const cpy = groundY - (top.y + BH) + camY - BH;
          const tpy = groundY - top.y + camY - BH;
          ctx.fillStyle = Math.abs(cur.x - top.x) <= 5.5 ? "rgba(255,220,88,0.32)" : "rgba(255,248,236,0.14)";
          ctx.fillRect(Math.round(cur.x), Math.round(cpy + BH), Math.round(cur.w), Math.max(0, Math.round(tpy - (cpy + BH))));
          drawBrick(cur.x, cpy, cur.w, BH, cur.color, cur.bonus);
        }
        for (const f of falling) drawBrick(f.x, groundY - f.y + camY - BH, f.w, BH, f.color, false);
        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / 0.52);
          ctx.fillStyle = p.gold ? "#ffe066" : "#e8c4a0";
          ctx.fillRect(p.x, groundY - p.y + camY - BH, 4, 4);
        }
        for (const fl of floats) {
          const fy = groundY - fl.y + camY - BH;
          ctx.globalAlpha = Math.max(0, fl.life / 0.78);
          ctx.fillStyle = fl.gold ? "#e6a817" : "#2d2622";
          ctx.font = "900 14px sans-serif"; ctx.textAlign = "center";
          ctx.fillText(fl.txt, fl.x, fy);
        }
        ctx.globalAlpha = 1;
        ctx.restore();

        if (!over && score === 0) {
          ctx.fillStyle = "rgba(42,32,26,0.6)"; ctx.fillRect(W / 2 - 118, 22, 236, 26);
          ctx.fillStyle = "#fff4e0"; ctx.font = "800 12px sans-serif"; ctx.textAlign = "center";
          ctx.fillText("轻点落砖 · 严丝合缝触发 Perfect", W / 2, 39);
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }

    /* ================= 2. 村外跑酷 (run) — 琥珀珊瑚晚霞 + 阵雨 + 滑铲 + 物理防死局 ================= */
    function startRun() {
      const groundY = H - 78;
      const px = 64;
      let py = groundY, vy = 0, jumpsLeft = 2;
      let holding = false, jumpBuffer = 0, coyoteTimer = 0;
      let slideTimer = 0;
      let dist = 0, bonusPts = 0, speed = 305;
      let obs = [], coins = [], dust = [], floats = [], rainDrops = [], splashes = [];
      let rainAmt = 0, rainTimer = 8, raining = false;
      let lastKind = "none", seenHigh = false, seenOver = false;
      let nextDist = 110;
      let over = false, lastMile = 0, lastTs = performance.now();
      let touchStartY = null;

      for (let i = 0; i < 42; i++) {
        rainDrops.push({ x: Math.random() * W, y: Math.random() * groundY, len: 10 + Math.random() * 10, sp: 420 + Math.random() * 140 });
      }

      const doJump = () => {
        if (over || jumpsLeft <= 0) return;
        const dbl = jumpsLeft === 1;
        slideTimer = 0;
        vy = dbl ? -468 : -508;
        jumpsLeft -= 1; coyoteTimer = 0; jumpBuffer = 0; vibe(6);
        sfx(getSettings, dbl ? 440 : 320, dbl ? 620 : 450, 0.13, 0.2, "sine");
        for (let i = 0; i < 5; i++) dust.push({ x: px + 8, y: py, vx: -55 - Math.random() * 60, vy: -20 - Math.random() * 45, life: 0.3 });
      };
      const doSlide = () => {
        if (over) return;
        if (py < groundY - 4) {
          // 空中下滑：快速下坠砸地
          vy = Math.max(vy, 680);
          sfx(getSettings, 360, 140, 0.12, 0.18, "triangle");
        } else {
          slideTimer = 0.54;
          vibe(5);
          sfx(getSettings, 240, 180, 0.16, 0.16, "triangle");
        }
      };

      const onDown = (e) => {
        e.preventDefault();
        holding = true;
        touchStartY = e.clientY;
        if (py >= groundY - 1 || coyoteTimer > 0 || jumpsLeft > 0) doJump();
        else jumpBuffer = 0.12;
      };
      const onMove = (e) => {
        if (touchStartY === null) return;
        if (e.clientY - touchStartY > 26) {
          touchStartY = null;
          holding = false;
          doSlide();
        }
      };
      const onUp = () => { holding = false; touchStartY = null; };
      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      activeCleanup = () => {
        canvas.removeEventListener("pointerdown", onDown);
        canvas.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
      };
      onBest(getBest("run")); onScore(0); onState("playing", 0);

      const spawnWave = () => {
        // 严格防死局：high 绝不连续出现，且间距由当前速度和滞空时间计算
        let kind = "low";
        if (dist < 32) {
          kind = "low";
        } else if (dist < 82) {
          kind = lastKind === "high" ? "low" : (Math.random() < 0.42 ? "high" : "low");
        } else {
          const r = Math.random();
          if (lastKind === "high") kind = r < 0.5 ? "low" : "overhead";
          else if (r < 0.34) kind = "high";
          else if (r < 0.66) kind = "overhead";
          else kind = "low";
        }

        if (kind === "high") {
          obs.push({ x: W + 24, y: groundY - 74, w: 24, h: 74, kind: "high", showHint: !seenHigh });
          seenHigh = true;
          // 弧线金豆引导二段跳
          coins.push({ x: W + 36, y: groundY - 122, taken: false });
        } else if (kind === "overhead") {
          // 低悬旗幡木梁：底下留出 30px 清晰滑铲通道
          obs.push({ x: W + 24, y: groundY - 76, w: 48, h: 46, kind: "overhead", showHint: !seenOver });
          seenOver = true;
          coins.push({ x: W + 48, y: groundY - 16, taken: false });
        } else {
          obs.push({ x: W + 24, y: groundY - 30, w: 24, h: 30, kind: "low" });
          coins.push({ x: W + 36, y: groundY - 74, taken: false });
        }
        lastKind = kind;
        // 物理安全间距 = 当前跑速 × 基础恢复滞空时间 × 系数
        const recoveryTime = kind === "high" ? 0.98 : kind === "overhead" ? 0.86 : 0.72;
        nextDist = Math.max(210, speed * recoveryTime) + Math.random() * 75;
      };

      const drawHero = (x, y, ts, sliding) => {
        const av = getAvatarId ? getAvatarId() : 0;
        const cloak = av === 1 ? "#a85c3b" : av === 2 ? "#4f7a68" : "#467058";
        if (sliding) {
          const yy = Math.round(y - 18);
          ctx.fillStyle = cloak; ctx.fillRect(x - 2, yy + 4, 24, 10);
          ctx.fillStyle = "#f7d9be"; ctx.fillRect(x + 12, yy, 10, 8);
          ctx.fillStyle = "#c27652"; ctx.fillRect(x + 11, yy - 2, 12, 3);
          ctx.fillStyle = "#3b281c"; ctx.fillRect(x - 6, yy + 10, 12, 6);
          return;
        }
        const bob = py < groundY ? 0 : Math.sin(ts * 0.028) * 2.2;
        const yy = Math.round(y - 34 + bob);
        ctx.fillStyle = "#4f3425"; ctx.fillRect(x, yy, 18, 8);
        ctx.fillStyle = "#c27652"; ctx.fillRect(x - 2, yy + 6, 20, 3);
        ctx.fillStyle = "#f7d9be"; ctx.fillRect(x + 2, yy + 8, 14, 10);
        ctx.fillStyle = "#2d221c"; ctx.fillRect(x + 11, yy + 11, 3, 4);
        ctx.fillStyle = cloak; ctx.fillRect(x + 1, yy + 18, 16, 12);
        if (av === 1) { ctx.fillStyle = "#ffd966"; ctx.fillRect(x + 18, yy + 12, 8, 10); }
        else if (av === 2) { ctx.fillStyle = "#875736"; ctx.fillRect(x + 16, yy + 4, 3, 18); ctx.fillStyle = "#d45d4a"; ctx.fillRect(x + 18, yy + 18, 5, 5); }
        else { ctx.fillStyle = "#e8eff5"; ctx.fillRect(x + 18, yy + 2, 4, 18); ctx.fillStyle = "#c27652"; ctx.fillRect(x + 15, yy + 19, 10, 3); }
        const st = py < groundY ? 3 : Math.sin(ts * 0.038) > 0 ? 4 : -4;
        ctx.fillStyle = "#3b281c";
        ctx.fillRect(x + 2 + st, yy + 30, 5, 4); ctx.fillRect(x + 10 - st, yy + 30, 5, 4);
      };

      const tick = (now) => {
        if (dead) return;
        const dt = Math.min(0.04, (now - lastTs) / 1000);
        lastTs = now;

        if (!over) {
          const stepPx = speed * dt;
          dist += stepPx * 0.07;
          const sc = Math.floor(dist) + bonusPts;
          speed = 305 + Math.min(200, dist * 0.45);
          if (sc > 0 && Math.floor(dist) % 100 === 0 && Math.floor(dist) !== lastMile) {
            lastMile = Math.floor(dist); sfx(getSettings, 440, 659, 0.24, 0.18, "triangle");
          }
          setScore(sc);

          if (slideTimer > 0) slideTimer = Math.max(0, slideTimer - dt);
          if (jumpBuffer > 0) jumpBuffer = Math.max(0, jumpBuffer - dt);
          if (coyoteTimer > 0) coyoteTimer = Math.max(0, coyoteTimer - dt);

          nextDist -= stepPx;
          if (nextDist <= 0) spawnWave();

          const grav = holding && vy > -80 && vy < 120 ? 1160 : 1500;
          vy += grav * dt; py += vy * dt;
          if (py >= groundY) {
            if (jumpsLeft < 2) {
              for (let i = 0; i < 4; i++) dust.push({ x: px + 8, y: groundY, vx: (Math.random() - 0.5) * 70, vy: -30 - Math.random() * 40, life: 0.24 });
            }
            py = groundY; vy = 0; jumpsLeft = 2; coyoteTimer = 0.08;
            if (jumpBuffer > 0) doJump();
          }

          obs.forEach((o) => { o.x -= stepPx; });
          obs = obs.filter((o) => o.x + o.w > -40);
          coins.forEach((c) => { c.x -= stepPx; });
          coins = coins.filter((c) => c.x > -24 && !c.taken);

          const isSliding = slideTimer > 0 && py >= groundY - 2;
          const hx = px + 4, hh = isSliding ? 14 : 28, hy = py - hh - 2, hw = isSliding ? 16 : 12;

          for (const c of coins) {
            if (Math.abs(c.x - (hx + hw / 2)) < 24 && Math.abs(c.y - (hy + hh / 2)) < 24) {
              c.taken = true; bonusPts += 3; setScore(Math.floor(dist) + bonusPts);
              floats.push({ x: c.x, y: c.y - 8, txt: "+3", life: 0.6 });
              sfx(getSettings, 659, 988, 0.14, 0.2, "sine");
              for (let i = 0; i < 6; i++) dust.push({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 100, vy: -45 + Math.random() * 65, life: 0.28, gold: true });
            }
          }
          for (const o of obs) {
            // 修复 bug：低悬旗幡木梁封顶至屏幕外（hitTop = -999），任何二段跳都无法从上方跳过，必须下滑钻过去！
            const hitTop = o.kind === "overhead" ? -999 : o.y + 3;
            const hitBot = o.y + o.h - 2;
            if (hx < o.x + o.w - 3 && hx + hw > o.x + 3 && hy < hitBot && hy + hh > hitTop) {
              over = true; vibe(24); sfx(getSettings, 220, 110, 0.36, 0.24, "sine");
              onState("over", Math.floor(dist) + bonusPts); break;
            }
          }
        }

        rainTimer -= dt;
        if (rainTimer <= 0) {
          raining = !raining;
          rainTimer = raining ? 11 + Math.random() * 5 : 10 + Math.random() * 6;
        }
        rainAmt += ((raining ? 1 : 0) - rainAmt) * Math.min(1, dt * 0.9);
        dust.forEach((d) => { d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt; });
        dust = dust.filter((d) => d.life > 0);
        floats.forEach((f) => { f.y -= 38 * dt; f.life -= dt; });
        floats = floats.filter((f) => f.life > 0);
        splashes.forEach((sp) => { sp.life -= dt; });
        splashes = splashes.filter((sp) => sp.life > 0);

        // 专属：琥珀珊瑚晚霞牧野
        fillSkyGrad(
          ctx, W, groundY,
          lerpColor([72, 50, 92], [54, 46, 76], rainAmt),
          lerpColor([206, 108, 98], [130, 84, 98], rainAmt),
          lerpColor([248, 190, 122], [180, 128, 110], rainAmt),
        );
        ctx.fillStyle = `rgba(255,214,132,${lerp(0.28, 0.12, rainAmt)})`;
        ctx.fillRect(W * 0.62 - 12, groundY - 146, 76, 76);
        ctx.fillStyle = `rgba(255,232,162,${lerp(0.95, 0.45, rainAmt)})`;
        ctx.fillRect(W * 0.62, groundY - 134, 52, 52);

        const farOff = (dist * 3) % 180;
        ctx.fillStyle = lerpColor([118, 72, 86], [76, 62, 76], rainAmt);
        for (let x = -farOff - 40; x < W + 180; x += 180) {
          ctx.fillRect(Math.round(x), groundY - 62, 120, 62);
          ctx.fillRect(Math.round(x + 26), groundY - 82, 68, 20);
        }
        const midOff = (dist * 7) % 160;
        ctx.fillStyle = lerpColor([82, 54, 58], [58, 48, 56], rainAmt);
        for (let x = -midOff - 20; x < W + 160; x += 160) {
          ctx.fillRect(Math.round(x), groundY - 34, 160, 34);
          ctx.fillRect(Math.round(x + 32), groundY - 52, 20, 18);
          ctx.fillStyle = "#c26b4a"; ctx.fillRect(Math.round(x + 28), groundY - 58, 28, 6);
          ctx.fillStyle = "#ffe08a"; ctx.fillRect(Math.round(x + 39), groundY - 46, 4, 4);
          ctx.fillStyle = lerpColor([62, 82, 60], [46, 60, 52], rainAmt);
          ctx.fillRect(Math.round(x + 110), groundY - 52, 16, 18);
          ctx.fillStyle = lerpColor([82, 54, 58], [58, 48, 56], rainAmt);
        }
        ctx.fillStyle = lerpColor([92, 64, 50], [60, 48, 44], rainAmt);
        ctx.fillRect(0, groundY, W, H - groundY);
        ctx.fillStyle = lerpColor([124, 138, 82], [78, 98, 70], rainAmt);
        ctx.fillRect(0, groundY, W, 6);
        const nearOff = Math.round((dist * 14) % 28);
        ctx.fillStyle = "rgba(255,220,170,0.16)";
        for (let x = -nearOff; x < W + 28; x += 28) ctx.fillRect(x, groundY + 14, 12, 3);

        // 金豆
        for (const c of coins) {
          const cy = c.y + Math.sin(now * 0.008 + c.x * 0.05) * 3;
          ctx.fillStyle = "#ffe066"; ctx.fillRect(Math.round(c.x - 5), Math.round(cy - 5), 10, 10);
          ctx.fillStyle = "#fff8d6"; ctx.fillRect(Math.round(c.x - 3), Math.round(cy - 3), 4, 4);
          ctx.strokeStyle = "#8a5a18"; ctx.lineWidth = 1.5; ctx.strokeRect(Math.round(c.x - 5), Math.round(cy - 5), 10, 10);
        }

        // 障碍物
        for (const o of obs) {
          if (o.kind === "high") {
            ctx.fillStyle = "#8c4a2e"; ctx.fillRect(Math.round(o.x), Math.round(o.y), o.w, o.h);
            ctx.fillStyle = "#eb7a5b"; ctx.fillRect(Math.round(o.x), Math.round(o.y + 8), o.w, 10);
            ctx.fillStyle = "#eb7a5b"; ctx.fillRect(Math.round(o.x), Math.round(o.y + 32), o.w, 10);
            ctx.strokeStyle = "#2d2622"; ctx.lineWidth = 2; ctx.strokeRect(Math.round(o.x), Math.round(o.y), o.w, o.h);
            if (o.showHint) {
              ctx.fillStyle = "rgba(42,28,24,0.72)"; ctx.fillRect(o.x - 24, o.y - 26, 72, 18);
              ctx.fillStyle = "#ffe08a"; ctx.font = "900 11px sans-serif"; ctx.textAlign = "center";
              ctx.fillText("连点二段跳", o.x + o.w / 2, o.y - 13);
            }
          } else if (o.kind === "overhead") {
            // 低悬木梁与旗幡（封顶木柱，视觉明确不可跳过）
            ctx.fillStyle = "#5c3b24"; ctx.fillRect(Math.round(o.x), 0, 6, o.y + 12);
            ctx.fillRect(Math.round(o.x + o.w - 6), 0, 6, o.y + 12);
            ctx.fillStyle = "#c95b42"; ctx.fillRect(Math.round(o.x), Math.round(o.y), o.w, o.h);
            ctx.fillStyle = "#f2c14e"; ctx.fillRect(Math.round(o.x), Math.round(o.y + o.h - 8), o.w, 6);
            ctx.fillStyle = "#a34730"; ctx.fillRect(Math.round(o.x + 6), Math.round(o.y + 8), o.w - 12, 6);
            // 底部摇曳小流苏
            const sw = Math.round(Math.sin(now * 0.012 + o.x * 0.05) * 2);
            ctx.fillStyle = "#ffe08a";
            ctx.fillRect(Math.round(o.x + 10 + sw), Math.round(o.y + o.h), 3, 5);
            ctx.fillRect(Math.round(o.x + o.w - 13 + sw), Math.round(o.y + o.h), 3, 5);
            ctx.strokeStyle = "#2d2622"; ctx.lineWidth = 2; ctx.strokeRect(Math.round(o.x), Math.round(o.y), o.w, o.h);
            if (o.showHint) {
              ctx.fillStyle = "rgba(42,28,24,0.72)"; ctx.fillRect(o.x - 10, o.y - 24, 68, 18);
              ctx.fillStyle = "#ffe08a"; ctx.font = "900 11px sans-serif"; ctx.textAlign = "center";
              ctx.fillText("下滑钻过去", o.x + o.w / 2, o.y - 11);
            }
          } else {
            ctx.fillStyle = "#8c7565"; ctx.fillRect(Math.round(o.x), Math.round(o.y), o.w, o.h);
            ctx.fillStyle = "rgba(255,244,224,0.34)"; ctx.fillRect(Math.round(o.x), Math.round(o.y), o.w, 4);
            ctx.strokeStyle = "#2d2622"; ctx.lineWidth = 2; ctx.strokeRect(Math.round(o.x), Math.round(o.y), o.w, o.h);
          }
        }

        if (rainAmt > 0.05) {
          ctx.strokeStyle = `rgba(248,236,218,${rainAmt * 0.42})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (const r of rainDrops) {
            r.x -= 110 * dt; r.y += r.sp * dt;
            if (r.y >= groundY) {
              if (Math.random() < 0.35) splashes.push({ x: r.x, life: 0.16 });
              r.y = -10; r.x = Math.random() * (W + 80);
            }
            ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - 3, r.y + r.len);
          }
          ctx.stroke();
          ctx.fillStyle = `rgba(255,240,210,${rainAmt * 0.5})`;
          for (const sp of splashes) ctx.fillRect(Math.round(sp.x), groundY - 2, 4, 2);
        }

        for (const d of dust) {
          ctx.globalAlpha = Math.max(0, d.life / 0.3);
          ctx.fillStyle = d.gold ? "#ffe066" : "#e8c4a0"; ctx.fillRect(d.x, d.y, 4, 4);
        }
        ctx.globalAlpha = 1;
        for (const f of floats) {
          ctx.globalAlpha = Math.max(0, f.life / 0.6);
          ctx.fillStyle = "#ffe066";
          ctx.font = "900 14px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(f.txt, Math.round(f.x), Math.round(f.y));
        }
        ctx.globalAlpha = 1;
        // 高速微弱速度线增强冲刺感
        if (speed > 380) {
          ctx.fillStyle = `rgba(255,244,218,${Math.min(0.28, (speed - 380) / 450)})`;
          for (let i = 0; i < 4; i++) {
            const ly = 56 + i * 68;
            const lx = W - (((now * 0.7 + i * 190) % (W + 120)));
            ctx.fillRect(Math.round(lx), ly, 36, 2);
          }
        }
        // 脚下接地投影，跳跃高度一眼看清
        const airScale = Math.max(0.35, 1 - (groundY - py) / 140);
        ctx.fillStyle = `rgba(28,18,14,${0.32 * airScale})`;
        ctx.fillRect(Math.round(px + 12 - 11 * airScale), groundY - 2, Math.round(22 * airScale), 4);
        drawHero(px, py, now, slideTimer > 0 && py >= groundY - 2);
        if (!over && dist < 16) {
          ctx.fillStyle = "rgba(42,28,24,0.58)"; ctx.fillRect(W / 2 - 116, 20, 232, 24);
          ctx.fillStyle = "#fff4e0"; ctx.font = "800 11px sans-serif"; ctx.textAlign = "center";
          ctx.fillText("轻点跳跃 / 二段跳 · 下滑滑铲 / 快落", W / 2, 36);
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }

    /* ================= 3. 村口垂钓 (fish) — 青岚薄雾烟雨碧湖（与前两款彻底区分） ================= */
    function startFish() {
      let state = "idle";
      let waitTimer = 0, biteTimer = 0, fish = null;
      let fishPos = 0.5, fishVel = 0, fishTarget = 0.5, targetTimer = 0;
      let barPos = 0.3, barVel = 0, holding = false;
      let progress = 0.28, msg = "轻点水面抛竿", catchInfo = null;
      let ripple = 0, castAnim = 0, shadowX = -40, shadowActive = false;
      let splashes = [], rainRipples = [], rainDrops = [];
      let raining = false, weatherTimer = 26, rainAmt = 0;
      let lastTs = performance.now();

      for (let i = 0; i < 34; i++) {
        rainDrops.push({ x: Math.random() * W, y: Math.random() * H, len: 9 + Math.random() * 9, sp: 360 + Math.random() * 110 });
      }

      const pickFish = (rod) => {
        const pool = FISH_SPECIES.filter((sp) => sp.tier <= rod.maxFishTier);
        const weighted = pool.map((sp) => {
          let w = sp.weight;
          // 稀有鱼略多，进阶鱼略少
          if (sp.tier === 1 && rod.tier >= 1) w *= 1.12;
          if (sp.tier === 2 && rod.tier >= 2) w *= 1.85;
          if (raining && sp.tier >= 2) w *= 1.45;
          if (raining && sp.id === "eel") w *= 1.65;
          return { sp, w };
        });
        const sum = weighted.reduce((s, it) => s + it.w, 0);
        let r = Math.random() * sum;
        for (const it of weighted) { r -= it.w; if (r <= 0) return it.sp; }
        return pool[0];
      };
      const spawnSplash = (x, y, n = 8, gold = false) => {
        for (let i = 0; i < n; i++) {
          splashes.push({ x, y, vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 80, life: 0.45 + Math.random() * 0.25, gold });
        }
      };

      const cast = () => {
        const dex = loadFishDex(), rod = getRodInfo(dex);
        state = "waiting"; fish = pickFish(rod);
        castAnim = 1;
        waitTimer = (1.6 + Math.random() * 2.2) * rod.waitMul;
        shadowActive = true; shadowX = W + 24;
        msg = raining ? "烟雨落湖，静候咬钩…" : "青雾缭绕，静候咬钩…";
        ripple = 1;
        spawnSplash(W * 0.48, H * 0.54, 7, false);
        sfx(getSettings, 420, 175, 0.24, 0.2, "sine");
      };

      const onDown = (e) => {
        e.preventDefault(); holding = true;
        if (state === "idle" || state === "caught" || state === "escaped") cast();
        else if (state === "waiting") {
          state = "idle"; shadowActive = false; msg = "收早啦，再点水面抛竿";
          sfx(getSettings, 240, 180, 0.14, 0.14, "triangle");
        } else if (state === "bite") {
          state = "reeling";
          fishPos = 0.48; fishVel = 0; fishTarget = 0.2 + Math.random() * 0.6; targetTimer = 0.45;
          barPos = 0.36; barVel = 0; progress = 0.26;
          msg = "按住上升 · 框住神秘鱼影！"; vibe(14);
          spawnSplash(W * 0.48, H * 0.54, 9, fish.tier >= 3);
          sfx(getSettings, 440, 660, 0.16, 0.22, "triangle");
        }
      };
      const onUp = () => { holding = false; };
      canvas.addEventListener("pointerdown", onDown);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      activeCleanup = () => {
        canvas.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
      };

      const dexInit = loadFishDex();
      onBest(Object.keys(dexInit.caught).length);
      onScore(dexInit.coins || 0);
      onState("playing", dexInit.coins || 0);

      const drawSeatedAngler = (px, py, now, rod, bobX, bobY) => {
        const av = getAvatarId ? getAvatarId() : 2;
        const breathe = Math.sin(now * 0.0028) * 1.2;
        const lean = state === "reeling" ? -4 : state === "bite" ? 2.5 : 0;
        const baseY = Math.round(py + breathe), s = 3;

        ctx.save();
        ctx.translate(px + lean, baseY);
        const swing = Math.sin(now * 0.004) * (state === "reeling" ? 1 : 2.2);
        ctx.fillStyle = "#5c4d40";
        ctx.fillRect(6 * s, 11 * s, 2 * s, 4 * s + swing * 0.4);
        ctx.fillRect(9 * s, 11 * s, 2 * s, 4 * s - swing * 0.4);
        ctx.fillStyle = "#3d281c";
        ctx.fillRect(6 * s, 14 * s + swing * 0.4, 3 * s, 2 * s);
        ctx.fillRect(9 * s, 14 * s - swing * 0.4, 3 * s, 2 * s);

        const torso = av === 1 ? "#a85c3b" : av === 0 ? "#467058" : "#4f7a68";
        ctx.fillStyle = torso; ctx.fillRect(2 * s, 6 * s, 8 * s, 6 * s);
        ctx.fillStyle = "#f5e8d0"; ctx.fillRect(6 * s, 6 * s, 3 * s, 5 * s);
        ctx.fillStyle = "#f7d9be"; ctx.fillRect(3 * s, 1 * s, 7 * s, 5 * s);
        ctx.fillStyle = "#2d221c"; ctx.fillRect(8 * s, 3 * s, s, s);
        ctx.fillStyle = "#e89b87"; ctx.fillRect(7 * s, 4 * s, s, s);
        if (av === 1) {
          ctx.fillStyle = "#593b2a"; ctx.fillRect(2 * s, -1 * s, 8 * s, 2 * s);
          ctx.fillStyle = "#c27652"; ctx.fillRect(1 * s, 0.5 * s, 11 * s, 1.2 * s);
        } else if (av === 0) {
          ctx.fillStyle = "#4f3425"; ctx.fillRect(2 * s, -1 * s, 8 * s, 2.5 * s);
          ctx.fillStyle = "#c27652"; ctx.fillRect(2 * s, 1 * s, 8 * s, s);
          ctx.fillRect(-1 * s, 2 * s, 3 * s, s);
        } else {
          ctx.fillStyle = "#e0b86b"; ctx.fillRect(3 * s, -1.5 * s, 6 * s, 2 * s);
          ctx.fillStyle = "#cfa04f"; ctx.fillRect(0 * s, 0 * s, 12 * s, 1.5 * s);
          ctx.fillStyle = "#c27652"; ctx.fillRect(2 * s, 0 * s, 8 * s, 0.8 * s);
        }
        const handX = 10 * s, handY = state === "caught" ? 4 * s : 7 * s;
        ctx.fillStyle = "#f7d9be"; ctx.fillRect(8 * s, handY, 3 * s, 2 * s);
        ctx.restore();

        const startX = px + lean + handX + 4, startY = baseY + handY + 2;
        const isRaised = state === "caught" || state === "idle" || state === "escaped";
        const bend = state === "reeling" ? 28 + Math.sin(now * 0.025) * 4 : state === "bite" ? 16 : isRaised ? 2 : 6;
        // 钓完鱼/待抛竿时鱼竿高高抬起，一眼就能看出还没下竿；点击抛竿后才落杆垂线
        const tipX = isRaised ? startX + (state === "caught" ? 26 : 38) : W * 0.44;
        const tipY = isRaised ? startY - (state === "caught" ? 76 : 64) : H * 0.27 + bend;
        const ctrlX = (startX + tipX) * 0.52, ctrlY = Math.min(startY, tipY) - (isRaised ? 8 : 24) + bend * 0.35;

        ctx.strokeStyle = rod.color; ctx.lineWidth = 4; ctx.lineCap = "square";
        ctx.beginPath(); ctx.moveTo(startX, startY); ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY); ctx.stroke();
        ctx.fillStyle = rod.trim;
        ctx.fillRect(Math.round(ctrlX - 2), Math.round(ctrlY + (isRaised ? 4 : 12)), 4, 4);
        ctx.fillRect(Math.round(tipX - 2), Math.round(tipY - 2), 4, 4);
        if (state === "waiting" || state === "bite" || state === "reeling") {
          ctx.strokeStyle = "rgba(248,248,244,0.72)"; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(bobX, bobY); ctx.stroke();
        } else {
          // 抬竿待机时挂着短垂线与小红漂，清楚表达「收竿中，点一下再抛」
          ctx.strokeStyle = "rgba(248,248,244,0.58)"; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(tipX, tipY + 18); ctx.stroke();
          ctx.fillStyle = "#d45d4a"; ctx.fillRect(Math.round(tipX - 3), Math.round(tipY + 18), 6, 4);
          ctx.fillStyle = "#f5efe5"; ctx.fillRect(Math.round(tipX - 3), Math.round(tipY + 22), 6, 3);
        }
      };

      const tick = (now) => {
        if (dead) return;
        const dt = Math.min(0.035, (now - lastTs) / 1000);
        lastTs = now;
        ripple = Math.max(0, ripple - dt * 1.15);
        castAnim = Math.max(0, castAnim - dt * 2.6);

        weatherTimer -= dt;
        if (weatherTimer <= 0) {
          raining = !raining;
          weatherTimer = raining ? 24 + Math.random() * 14 : 26 + Math.random() * 14;
        }
        rainAmt += ((raining ? 1 : 0) - rainAmt) * Math.min(1, dt * 0.7);
        const dex = loadFishDex(), rod = getRodInfo(dex);

        if (state === "waiting") {
          waitTimer -= dt;
          if (shadowActive) shadowX += (W * 0.48 + 10 - shadowX) * Math.min(1, dt * 1.1);
          if (waitTimer <= 0) {
            state = "bite"; biteTimer = 1.2; ripple = 1; msg = "咬钩了！快点提竿！";
            vibe([14, 30, 14]); spawnSplash(W * 0.48, H * 0.54, 7, fish.tier >= 3);
            sfx(getSettings, fish.tier >= 3 ? 659 : 523, fish.tier >= 3 ? 880 : 659, 0.18, 0.24, "triangle");
            sfx(getSettings, fish.tier >= 3 ? 988 : 784, fish.tier >= 3 ? 1175 : 880, 0.2, 0.12, "sine", 0.08);
          }
        } else if (state === "bite") {
          biteTimer -= dt;
          if (biteTimer <= 0) {
            state = "escaped"; shadowActive = false; msg = "晚了一步，鱼跑掉了";
            sfx(getSettings, 240, 130, 0.25, 0.18, "sine");
          }
        } else if (state === "reeling") {
          const tierGap = Math.max(0, fish.tier - rod.tier);
          const diffBoost = 1 + tierGap * 0.26;
          targetTimer -= dt;
          if (targetTimer <= 0) {
            targetTimer = Math.max(0.28, (1.02 - fish.jump * 0.65) / diffBoost) + Math.random() * 0.34;
            fishTarget = Math.max(0.06, Math.min(0.94, fishPos + (Math.random() - 0.5) * (0.56 + fish.jump * 0.52)));
          }
          const dir = fishTarget - fishPos;
          fishVel += dir * (4.8 + fish.speed * 2.5) * diffBoost * dt;
          fishVel *= Math.pow(0.07, dt);
          fishPos = Math.max(0.05, Math.min(0.95, fishPos + fishVel * dt));

          barVel += (holding ? 2.55 : -2.25) * dt;
          barVel *= Math.pow(0.18, dt);
          barPos += barVel * dt;
          const half = rod.barRatio / 2;
          if (barPos < half) { barPos = half; if (barVel < 0) barVel *= -0.25; }
          if (barPos > 1 - half) { barPos = 1 - half; if (barVel > 0) barVel *= -0.25; }

          const inside = Math.abs(fishPos - barPos) <= half + 0.025;
          const drain = (0.18 + fish.speed * 0.055) * rod.drainMul * (1 + tierGap * 0.16);
          progress += (inside ? 0.26 : -drain) * dt;
          progress = Math.max(0, Math.min(1, progress));

          if (progress >= 1) {
            const cm = Math.round(fish.minCm + Math.random() * (fish.maxCm - fish.minCm));
            const res = recordFish(fish, cm);
            catchInfo = { fish, cm, isNew: res.isNew };
            state = "caught"; shadowActive = false;
            msg = `收入鱼篓：${fish.name} · ${cm}cm（售 ${fish.price} 贝壳）`;
            vibe([12, 24, 16]); spawnSplash(W * 0.48, H * 0.54, 14, fish.tier >= 2);
            sfx(getSettings, 392, 523, 0.18, 0.2, "sine");
            sfx(getSettings, 523, 659, 0.24, 0.2, "triangle", 0.1);
            sfx(getSettings, 659, 784, 0.3, 0.16, "sine", 0.2);
            onScore(res.dex.coins); onBest(Object.keys(res.dex.caught).length);
            if (onFishCaught) onFishCaught(res.dex);
          } else if (progress <= 0) {
            state = "escaped"; shadowActive = false;
            msg = tierGap > 0 ? "这条鱼很猛，换根好竿再来" : "脱钩啦，再集中一点控条";
            vibe(20); sfx(getSettings, 220, 110, 0.32, 0.2, "sine");
          }
        }

        splashes.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt; });
        splashes = splashes.filter((p) => p.life > 0);
        rainRipples.forEach((rr) => { rr.r += 24 * dt; rr.life -= dt; });
        rainRipples = rainRipples.filter((rr) => rr.life > 0);

        const waterY = Math.round(H * 0.45);

        /* ---- 专属：青岚薄雾 · 烟雨碧湖 ---- */
        fillSkyGrad(
          ctx, W, waterY,
          lerpColor([158, 190, 186], [116, 142, 146], rainAmt),
          lerpColor([198, 218, 212], [156, 178, 178], rainAmt),
          lerpColor([232, 238, 228], [190, 204, 198], rainAmt),
        );

        // 墨青远山 + 竹林剪影
        ctx.fillStyle = lerpColor([134, 162, 158], [102, 126, 126], rainAmt);
        ctx.fillRect(0, waterY - 48, W * 0.46, 48);
        ctx.fillRect(W * 0.12, waterY - 64, W * 0.24, 16);
        ctx.fillRect(W * 0.54, waterY - 42, W * 0.46, 42);
        ctx.fillStyle = lerpColor([96, 128, 120], [74, 100, 96], rainAmt);
        ctx.fillRect(0, waterY - 22, W, 22);
        // 远岸翠竹
        ctx.fillStyle = lerpColor([70, 108, 88], [52, 84, 70], rainAmt);
        for (let bx = W - 92; bx < W - 18; bx += 14) {
          const bh = 36 + ((bx * 7) % 24);
          ctx.fillRect(bx, waterY - bh, 3, bh);
          ctx.fillRect(bx - 4, waterY - bh + 6, 11, 4);
          ctx.fillRect(bx - 2, waterY - bh + 18, 8, 3);
        }

        // 漂浮贴水薄雾带
        ctx.fillStyle = `rgba(242,248,244,${lerp(0.32, 0.44, rainAmt)})`;
        const mistOff = Math.sin(now * 0.0005) * 26;
        ctx.fillRect(Math.round(20 + mistOff), waterY - 12, 120, 6);
        ctx.fillRect(Math.round(W - 150 - mistOff), waterY - 8, 130, 5);

        // 分层翡翠碧绿湖水
        ctx.fillStyle = lerpColor([92, 146, 138], [72, 118, 116], rainAmt); ctx.fillRect(0, waterY, W, 30);
        ctx.fillStyle = lerpColor([64, 118, 112], [50, 94, 94], rainAmt); ctx.fillRect(0, waterY + 30, W, 72);
        ctx.fillStyle = lerpColor([42, 86, 84], [34, 68, 70], rainAmt); ctx.fillRect(0, waterY + 102, W, H - waterY - 102);
        ctx.fillStyle = "rgba(32,64,62,0.55)"; ctx.fillRect(0, waterY, W, 3);

        // 水底鹅卵石 & 摇摆碧色水草
        ctx.fillStyle = "#244747"; ctx.fillRect(0, H - 56, W, 56);
        ctx.fillStyle = "#525e59";
        ctx.fillRect(26, H - 52, 22, 8); ctx.fillRect(W - 88, H - 50, 26, 9);
        ctx.fillStyle = "#68756e";
        ctx.fillRect(88, H - 48, 16, 6); ctx.fillRect(W * 0.56, H - 53, 18, 7);

        const drawWeed = (wx, wh, phase, col) => {
          ctx.fillStyle = col;
          for (let i = 0; i < 5; i++) {
            const sway = Math.sin(now * 0.002 + phase + i * 0.5) * (i * 1.4);
            ctx.fillRect(Math.round(wx + sway), Math.round(H - 50 - i * (wh / 5)), 4, Math.ceil(wh / 5) + 1);
          }
        };
        drawWeed(18, 42, 0.2, "#2f6b56"); drawWeed(34, 30, 1.4, "#3f826a");
        drawWeed(W - 28, 46, 2.2, "#2f6b56"); drawWeed(W - 44, 32, 3.1, "#3f826a");

        if (shadowActive) {
          const sy = H * 0.57 + Math.sin(now * 0.004) * 3;
          ctx.fillStyle = "rgba(18,40,42,0.42)";
          ctx.fillRect(Math.round(shadowX - 14), Math.round(sy), 24, 7);
          ctx.fillRect(Math.round(shadowX + 10), Math.round(sy + 2), 6, 4);
        }
        for (const rr of rainRipples) {
          ctx.strokeStyle = `rgba(240,248,244,${Math.max(0, rr.life * 0.52)})`;
          ctx.lineWidth = 1.2;
          ctx.strokeRect(Math.round(rr.x - rr.r), Math.round(rr.y - rr.r * 0.24), Math.round(rr.r * 2), Math.round(rr.r * 0.48));
        }

        // 漂浮荷叶与小花
        const lx = W * 0.72 + Math.sin(now * 0.0008) * 6, ly = waterY + 28;
        ctx.fillStyle = "#3f7d64"; ctx.fillRect(Math.round(lx), ly, 22, 6);
        ctx.fillStyle = "#56997e"; ctx.fillRect(Math.round(lx + 4), ly - 2, 14, 3);
        ctx.fillStyle = "#f2b6b0"; ctx.fillRect(Math.round(lx + 8), ly - 5, 5, 4);
        ctx.fillStyle = "#fff4b8"; ctx.fillRect(Math.round(lx + 9), ly - 4, 2, 2);

        // 木栈道 + 竹篓 + 坐姿垂钓者
        const pierY = waterY - 8, pierW = 98;
        ctx.fillStyle = "#543522"; ctx.fillRect(22, pierY + 12, 10, 26); ctx.fillRect(pierW - 22, pierY + 12, 10, 28);
        ctx.fillStyle = "rgba(24,44,44,0.3)";
        ctx.fillRect(22, waterY + 30, 10, 18); ctx.fillRect(pierW - 22, waterY + 30, 10, 20);
        ctx.fillStyle = "#875736"; ctx.fillRect(0, pierY, pierW, 13);
        ctx.fillStyle = "#a36d45"; ctx.fillRect(0, pierY, pierW, 4);
        ctx.fillStyle = "#543522"; ctx.fillRect(0, pierY + 11, pierW, 3);
        for (let bx = 12; bx < pierW; bx += 16) { ctx.fillStyle = "#6e4429"; ctx.fillRect(bx, pierY, 2, 11); }
        ctx.fillStyle = "#b08448"; ctx.fillRect(10, pierY - 14, 16, 14);
        ctx.fillStyle = "#7d5928"; ctx.fillRect(10, pierY - 10, 16, 2); ctx.fillRect(10, pierY - 5, 16, 2);
        ctx.fillStyle = "#d9b06c"; ctx.fillRect(8, pierY - 16, 20, 3);

        // 清晰抛竿弧线动画
        const tCast = 1 - castAnim;
        const bxTarget = W * 0.48, bobBase = waterY + 34;
        const bx = castAnim > 0 ? lerp(W * 0.44, bxTarget, tCast) : bxTarget;
        const arcLift = castAnim > 0 ? Math.sin(tCast * Math.PI) * 58 : 0;
        const by = (state === "bite" ? bobBase + 10 : bobBase + Math.sin(now * 0.004) * 2.5) - arcLift;
        drawSeatedAngler(pierW - 44, pierY - 34, now, rod, bx, by);

        // 空竿状态：醒目呼吸按钮提示「轻点水面抛竿」
        if (state === "idle" || state === "escaped") {
          const pulse = 0.85 + 0.15 * Math.sin(now * 0.006);
          const pw = 144, ph = 32;
          const pxBtn = Math.round(W * 0.56 - pw / 2), pyBtn = Math.round(waterY + 46);
          ctx.fillStyle = `rgba(194,118,82,${pulse})`; ctx.fillRect(pxBtn, pyBtn, pw, ph);
          ctx.strokeStyle = "#fff8eb"; ctx.lineWidth = 2; ctx.strokeRect(pxBtn, pyBtn, pw, ph);
          ctx.fillStyle = "#fff8eb"; ctx.font = "900 13px sans-serif"; ctx.textAlign = "center";
          ctx.fillText("轻点水面抛竿", pxBtn + pw / 2, pyBtn + 21);
        }

        if (ripple > 0 || state === "bite") {
          const r = (1 - ripple) * 32 + 10;
          ctx.strokeStyle = fish && fish.tier >= 3 ? `rgba(242,193,78,${Math.max(0.32, ripple)})` : `rgba(240,248,244,${Math.max(0.3, ripple)})`;
          ctx.lineWidth = 2;
          ctx.strokeRect(Math.round(bx - r), Math.round(by - r * 0.25), Math.round(r * 2), Math.round(r * 0.5));
        }
        if (state !== "idle" && state !== "caught") {
          ctx.fillStyle = "#d45d4a"; ctx.fillRect(Math.round(bx - 6), Math.round(by - 8), 12, 8);
          ctx.fillStyle = "#f5efe5"; ctx.fillRect(Math.round(bx - 6), Math.round(by), 12, 6);
        }
        if (state === "bite") {
          ctx.fillStyle = "#ffe066"; ctx.font = "900 24px sans-serif"; ctx.textAlign = "center";
          ctx.fillText("!", bx, by - 20);
        }
        if (rainAmt > 0.05) {
          ctx.strokeStyle = `rgba(235,248,244,${rainAmt * 0.4})`;
          ctx.lineWidth = 1.1; ctx.beginPath();
          for (const r of rainDrops) {
            r.x -= 80 * dt; r.y += r.sp * dt;
            if (r.y > waterY + 120) {
              if (r.y > waterY && Math.random() < 0.24) rainRipples.push({ x: Math.random() * W, y: waterY + 16 + Math.random() * 110, r: 2, life: 0.6 });
              r.y = -12; r.x = Math.random() * (W + 60);
            }
            ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - 2.5, r.y + r.len);
          }
          ctx.stroke();
        }
        for (const p of splashes) {
          ctx.globalAlpha = Math.max(0, p.life / 0.65);
          ctx.fillStyle = p.gold ? "#ffe066" : "#f0f8f4";
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 4, 4);
        }
        ctx.globalAlpha = 1;

        if (state === "reeling") {
          const gx = W - 78, gy = H * 0.14, gw = 38, gh = H * 0.68;
          ctx.fillStyle = "#2d2622"; ctx.fillRect(gx - 4, gy - 4, gw + 22, gh + 8);
          ctx.fillStyle = "#2d5956"; ctx.fillRect(gx, gy, gw, gh);
          const bh = rod.barRatio * gh, bTop = gy + (1 - barPos) * gh - bh / 2;
          const inside = Math.abs(fishPos - barPos) <= rod.barRatio / 2 + 0.025;
          ctx.fillStyle = inside ? "#79b879" : "#d9a07b";
          ctx.fillRect(gx + 2, bTop, gw - 4, bh);
          ctx.strokeStyle = "#f5efe5"; ctx.lineWidth = 2; ctx.strokeRect(gx + 2, bTop, gw - 4, bh);
          drawGridCanvas(ctx, MYSTERY_FISH_GRID, { b: "#1f3838", d: "#f5efe5" }, gx + gw / 2, gy + (1 - fishPos) * gh, 2.1);
          const pxBar = gx + gw + 5;
          ctx.fillStyle = "#453730"; ctx.fillRect(pxBar, gy, 9, gh);
          ctx.fillStyle = inside ? "#eab33d" : "#c2553f";
          ctx.fillRect(pxBar, gy + gh * (1 - progress), 9, gh * progress);
        }

        ctx.fillStyle = "rgba(32,48,46,0.82)"; ctx.fillRect(10, 10, 148, 24);
        ctx.fillStyle = rod.trim; ctx.fillRect(10, 10, 4, 24);
        ctx.fillStyle = "#f0f8f4"; ctx.font = "800 11px sans-serif"; ctx.textAlign = "left";
        ctx.fillText(`${rod.name} · ${dex.coins} 贝壳 · ${raining ? "烟雨" : "青雾"}`, 20, 26);

        ctx.fillStyle = state === "caught" ? "#ffe89e" : "#f0f8f4";
        ctx.font = "800 13px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(msg, W / 2, H - 18);

        if (state === "caught" && catchInfo) {
          const cw = 224, ch = 124, cx = Math.round(W / 2 - cw / 2), cy = Math.round(H * 0.24);
          ctx.fillStyle = "#fff8eb"; ctx.fillRect(cx, cy, cw, ch);
          ctx.strokeStyle = "#2d2622"; ctx.lineWidth = 3; ctx.strokeRect(cx, cy, cw, ch);
          drawGridCanvas(ctx, catchInfo.fish.grid, catchInfo.fish.palette, W / 2, cy + 40, 3.8);
          ctx.fillStyle = "#2d2622"; ctx.font = "900 15px sans-serif";
          ctx.fillText(`${catchInfo.fish.name} · ${catchInfo.cm}cm`, W / 2, cy + 82);
          ctx.fillStyle = "#8c4a2e"; ctx.font = "700 11px sans-serif";
          ctx.fillText(`${catchInfo.isNew ? "新图鉴已收录！ · " : ""}可卖 ${catchInfo.fish.price} 贝壳`, W / 2, cy + 98);
          // 起鱼卡片底部醒目「再抛一竿」提示
          ctx.fillStyle = "#c27652"; ctx.fillRect(W / 2 - 58, cy + ch + 8, 116, 26);
          ctx.strokeStyle = "#fff8eb"; ctx.lineWidth = 2; ctx.strokeRect(W / 2 - 58, cy + ch + 8, 116, 26);
          ctx.fillStyle = "#fff8eb"; ctx.font = "900 12px sans-serif";
          ctx.fillText("轻点再抛一竿", W / 2, cy + ch + 25);
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }

    if (gameId === "stack") startStack();
    else if (gameId === "run") startRun();
    else startFish();

    return {
      stop() {
        dead = true;
        if (rafId) cancelAnimationFrame(rafId);
        if (activeCleanup) activeCleanup();
        stopGameBgm();
      },
    };
  }

  return {
    RODS, FISH_SPECIES, fishById, getBest,
    loadFishDex, saveFishDex, getRodInfo, fishBagCount,
    sellFish, sellAllFish, buyOrEquipRod,
    fishSvg, rodSvg, shellSvg, stopGameBgm, createGameController,
  };
})();
