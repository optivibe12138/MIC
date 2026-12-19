/* ==========================================================
   OPTIVIBE v0.7 — 4步轻建档 + 像素粒子文字演变 + 手机清晰柔音
   ========================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = window.LIFE_OS_STORAGE_KEY;
  const D = window.LifeOSDate;
  const P = window.PixelArt;
  const MOODS = window.MOOD_META;

  const TIER_LABEL = { main: "主线", side: "支线", daily: "日常" };
  const CAT_LABEL = {
    cash: "随身现金",
    invest: "长期宝库",
    other: "其他物资",
    debt: "待还账单",
  };
  const VOL_GAIN = { low: 0.42, mid: 0.78, high: 1.05 };

  let state = loadState();
  let radarRange = "14";
  let questFilter = "all";
  let aiSelection = { profile: true, assets: true, quests: true, changelog: true };
  let toastTimer = null;
  let audioCtx = null;
  let masterBus = null;
  let masterGainNode = null;
  let reverbNode = null;
  let bgmFilterNode = null;
  let bgmGainNode = null;
  let bgmTimer = null;
  let bgmChordIdx = 0;
  let bgmNoteTimer = null;
  let bgmActive = false;
  let inDashboard = false;
  let clockTimer = null;

  /* 引导临时草稿 */
  let obStep = 1;
  let obDraft = { mood: "smile", avatarId: 0 };
  let pfAvatarId = 0;
  let morphCancel = null;

  /* ==========================================================
     暖木空间混响 + F大调毛毡拇指琴柔音引擎（休闲放松 · 手机清晰）
     ========================================================== */
  function createRoomImpulse(ctx, seconds = 1.35, decay = 2.6) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        // 粉红滤波，让尾音像木质小屋一样温暖不嘶哑
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        const env = Math.pow(1 - i / len, decay);
        data[i] = (b0 + b1 + b2) * env * 0.52;
      }
    }
    return impulse;
  }

  function getAudioBus() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
      const lpf = audioCtx.createBiquadFilter();
      lpf.type = "lowpass";
      lpf.frequency.value = 1280;
      lpf.Q.value = 0.35;

      const dry = audioCtx.createGain();
      dry.gain.value = 0.76;

      const reverb = audioCtx.createConvolver();
      reverb.buffer = createRoomImpulse(audioCtx, 1.35, 2.6);
      const wet = audioCtx.createGain();
      wet.gain.value = 0.34;
      reverbNode = reverb;

      const comp = audioCtx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 2.6;

      masterGainNode = audioCtx.createGain();
      masterGainNode.gain.value = VOL_GAIN[state.soundVolume] || VOL_GAIN.mid;

      // 背景轻音乐独立柔和通道（更暗的低通滤波，让点击音效始终清晰不打架）
      bgmFilterNode = audioCtx.createBiquadFilter();
      bgmFilterNode.type = "lowpass";
      bgmFilterNode.frequency.value = 860;
      bgmFilterNode.Q.value = 0.25;
      bgmGainNode = audioCtx.createGain();
      bgmGainNode.gain.value = 0.0001;

      bgmFilterNode.connect(bgmGainNode);
      bgmGainNode.connect(reverb);
      bgmGainNode.connect(comp);

      lpf.connect(dry);
      lpf.connect(reverb);
      reverb.connect(wet);
      dry.connect(comp);
      wet.connect(comp);
      comp.connect(masterGainNode);
      masterGainNode.connect(audioCtx.destination);
      masterBus = lpf;
    }
    if (masterGainNode) {
      masterGainNode.gain.value = VOL_GAIN[state.soundVolume] || VOL_GAIN.mid;
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return masterBus;
  }

  function playChime(type = "tap", detail = "") {
    if (!state.sound) return;
    try {
      if (navigator.vibrate) {
        navigator.vibrate(type === "done" ? [10, 22, 12] : 5);
      }
      const bus = getAudioBus();
      if (!bus) return;
      const now = audioCtx.currentTime;

      const warmTone = (freq, start, dur, vol = 0.42, attack = 0.024) => {
        const osc = audioCtx.createOscillator();
        const over = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        const og = audioCtx.createGain();

        osc.type = "sine";
        over.type = "sine";
        osc.frequency.setValueAtTime(freq, now + start);
        over.frequency.setValueAtTime(freq * 2, now + start);

        // 轻柔且快速收拢的二次泛音，营造毛毡琴键/木质拇指琴的松弛感
        og.gain.setValueAtTime(0.11, now + start);
        og.gain.exponentialRampToValueAtTime(0.008, now + start + dur * 0.55);

        g.gain.setValueAtTime(0.0001, now + start);
        g.gain.linearRampToValueAtTime(vol, now + start + attack);
        g.gain.exponentialRampToValueAtTime(0.001, now + start + dur);

        osc.connect(g);
        over.connect(og);
        og.connect(g);
        g.connect(bus);

        osc.start(now + start);
        over.start(now + start);
        osc.stop(now + start + dur + 0.04);
        over.stop(now + start + dur + 0.04);
      };

      if (type === "tap") {
        warmTone(349.23, 0, 0.24, 0.42, 0.022); // F4 温润轻点
      } else if (type === "nav") {
        const notes = { home: 349.23, quests: 392.0, assets: 440.0, diary: 523.25, modules: 587.33 };
        warmTone(notes[detail] || 440.0, 0, 0.3, 0.42, 0.024);
      } else if (type === "mood") {
        const mNotes = { smile: 523.25, calm: 440.0, tired: 349.23, lazy: 392.0 };
        warmTone(mNotes[detail] || 440.0, 0, 0.36, 0.44, 0.028);
      } else if (type === "open") {
        warmTone(440.0, 0, 0.28, 0.4, 0.024);
      } else if (type === "close") {
        warmTone(349.23, 0, 0.26, 0.36, 0.024);
      } else if (type === "delete") {
        warmTone(349.23, 0, 0.28, 0.36, 0.026);
        warmTone(293.66, 0.09, 0.38, 0.32, 0.028); // F4 → D4 温柔落音
      } else if (type === "done") {
        // 梦幻松弛的 Fmaj7 琶音
        warmTone(349.23, 0, 0.55, 0.36, 0.026);
        warmTone(440.0, 0.09, 0.6, 0.36, 0.026);
        warmTone(523.25, 0.18, 0.72, 0.38, 0.028);
        warmTone(659.25, 0.27, 0.95, 0.34, 0.032);
      } else if (type === "save") {
        // 舒展温暖的 Cadd9 落定和弦
        warmTone(261.63, 0, 0.58, 0.34, 0.028);
        warmTone(392.0, 0.1, 0.68, 0.36, 0.028);
        warmTone(587.33, 0.2, 0.88, 0.36, 0.032);
      } else if (type === "enter") {
        warmTone(349.23, 0, 0.52, 0.38, 0.028);
        warmTone(523.25, 0.13, 0.82, 0.38, 0.032); // F4 + C5
      } else if (type === "morph") {
        warmTone(349.23, 0, 0.72, 0.28, 0.036);
        warmTone(440.0, 0.18, 0.88, 0.28, 0.036); // F4 → A4
      } else if (type === "morphEnd") {
        // 正式、神圣且仍保持暖木质感的 Fmaj9 落定和弦
        // 1) 温暖低音托底（F3 + C4 开放五度，缓慢呼吸铺开）
        const pedalTone = (freq, start, dur, vol) => {
          const osc = audioCtx.createOscillator();
          const osc2 = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = "sine";
          osc2.type = "sine";
          osc.frequency.setValueAtTime(freq, now + start);
          osc2.frequency.setValueAtTime(freq, now + start);
          osc2.detune.setValueAtTime(2.2, now + start);
          g.gain.setValueAtTime(0.0001, now + start);
          g.gain.linearRampToValueAtTime(vol, now + start + 0.2);
          g.gain.exponentialRampToValueAtTime(0.0008, now + start + dur);
          osc.connect(g);
          osc2.connect(g);
          g.connect(bus);
          osc.start(now + start);
          osc2.start(now + start);
          osc.stop(now + start + dur + 0.08);
          osc2.stop(now + start + dur + 0.08);
        };
        // 2) 泛光钟琴上行（轻微双音错频，营造圣洁开阔但不刺耳的余晖）
        const sacredChime = (freq, start, dur, vol) => {
          const a = audioCtx.createOscillator();
          const b = audioCtx.createOscillator();
          const h = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          const hg = audioCtx.createGain();
          a.type = "sine"; b.type = "sine"; h.type = "sine";
          a.frequency.setValueAtTime(freq, now + start);
          b.frequency.setValueAtTime(freq, now + start);
          b.detune.setValueAtTime(-1.8, now + start);
          h.frequency.setValueAtTime(freq * 2, now + start);
          hg.gain.setValueAtTime(0.09, now + start);
          hg.gain.exponentialRampToValueAtTime(0.004, now + start + dur * 0.5);
          g.gain.setValueAtTime(0.0001, now + start);
          g.gain.linearRampToValueAtTime(vol, now + start + 0.045);
          g.gain.exponentialRampToValueAtTime(0.0008, now + start + dur);
          a.connect(g); b.connect(g); h.connect(hg); hg.connect(g); g.connect(bus);
          a.start(now + start); b.start(now + start); h.start(now + start);
          a.stop(now + start + dur + 0.08);
          b.stop(now + start + dur + 0.08);
          h.stop(now + start + dur + 0.08);
        };
        pedalTone(174.61, 0.0, 2.7, 0.24);   // F3
        pedalTone(261.63, 0.04, 2.6, 0.16);  // C4
        sacredChime(349.23, 0.08, 2.2, 0.22); // F4
        sacredChime(523.25, 0.26, 2.3, 0.20); // C5
        sacredChime(659.25, 0.44, 2.4, 0.18); // E5
        sacredChime(880.0,  0.64, 2.6, 0.13); // A5（点亮余韵）
      }
    } catch {
      /* 静默忽略浏览器音频限制 */
    }
  }

  /* ==========================================================
     原创营地轻量背景音（F大调呼吸暖垫 + 稀疏毛毡八音盒 · 不抢点击音）
     ========================================================== */
  const BGM_CHORDS = [
    { pad: [174.61, 220.0, 261.63, 329.63], melody: [349.23, 440.0, 523.25, 659.25] }, // Fmaj7
    { pad: [146.83, 220.0, 261.63, 329.63], melody: [293.66, 349.23, 440.0, 523.25] }, // Dm9
    { pad: [116.54, 174.61, 220.0, 293.66], melody: [349.23, 392.0, 440.0, 587.33] },  // Bbmaj7
    { pad: [130.81, 196.0, 261.63, 293.66], melody: [392.0, 440.0, 523.25, 587.33] },  // Cadd9
  ];

  function playBgmChord() {
    if (!bgmActive || !audioCtx || !bgmFilterNode) return;
    const chord = BGM_CHORDS[bgmChordIdx % BGM_CHORDS.length];
    bgmChordIdx += 1;
    const now = audioCtx.currentTime;
    const dur = 6.8;

    chord.pad.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx % 2 === 0 ? -1.2 : 1.2), now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.055 / chord.pad.length + 0.012, now + 1.8);
      g.gain.linearRampToValueAtTime(0.042 / chord.pad.length + 0.008, now + 4.4);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(bgmFilterNode);
      osc.start(now);
      osc.stop(now + dur + 0.12);
    });

    // 每个和弦里错落安排 2–3 个极轻的毛毡音符，留出呼吸感
    const scheduleNote = (delayMs, volScale) => {
      const t = setTimeout(() => {
        if (!bgmActive || !audioCtx || !bgmFilterNode || document.hidden) return;
        const pick = chord.melody[Math.floor(Math.random() * chord.melody.length)];
        const nt = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const over = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        const og = audioCtx.createGain();
        osc.type = "sine"; over.type = "sine";
        osc.frequency.setValueAtTime(pick, nt);
        over.frequency.setValueAtTime(pick * 2, nt);
        og.gain.setValueAtTime(0.07, nt);
        og.gain.exponentialRampToValueAtTime(0.003, nt + 1.1);
        g.gain.setValueAtTime(0.0001, nt);
        g.gain.linearRampToValueAtTime(0.052 * volScale, nt + 0.055);
        g.gain.exponentialRampToValueAtTime(0.0001, nt + 2.4);
        osc.connect(g); over.connect(og); og.connect(g); g.connect(bgmFilterNode);
        osc.start(nt); over.start(nt);
        osc.stop(nt + 2.5); over.stop(nt + 2.5);
      }, delayMs);
      bgmNoteTimer = t;
    };

    scheduleNote(420 + Math.random() * 520, 1.0);
    if (Math.random() > 0.22) scheduleNote(2150 + Math.random() * 800, 0.82);
    if (Math.random() > 0.45) scheduleNote(4100 + Math.random() * 900, 0.68);
  }

  function startBgm() {
    if (!state.sound || state.bgm === false || !inDashboard || document.hidden) return;
    const bus = getAudioBus();
    if (!bus || !bgmGainNode) return;
    const now = audioCtx.currentTime;
    bgmGainNode.gain.cancelScheduledValues(now);
    bgmGainNode.gain.setValueAtTime(Math.max(0.0001, bgmGainNode.gain.value), now);
    bgmGainNode.gain.linearRampToValueAtTime(0.62, now + 1.6);
    if (bgmActive) return;
    bgmActive = true;
    playBgmChord();
    bgmTimer = setInterval(() => {
      if (!bgmActive || document.hidden) return;
      playBgmChord();
    }, 6200);
  }

  function stopBgm(fast = false) {
    bgmActive = false;
    if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
    if (bgmNoteTimer) { clearTimeout(bgmNoteTimer); bgmNoteTimer = null; }
    if (bgmGainNode && audioCtx) {
      const now = audioCtx.currentTime;
      bgmGainNode.gain.cancelScheduledValues(now);
      bgmGainNode.gain.setValueAtTime(Math.max(0.0001, bgmGainNode.gain.value), now);
      bgmGainNode.gain.linearRampToValueAtTime(0.0001, now + (fast ? 0.35 : 0.9));
    }
  }

  function spawnTapRipple(e) {
    const app = document.getElementById("phone-app");
    const layer = document.getElementById("tap-fx-layer");
    if (!app || !layer) return;
    const rect = app.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return;
    const ring = document.createElement("span");
    ring.className = "tap-ripple";
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    layer.appendChild(ring);
    setTimeout(() => ring.remove(), 460);
  }

  function spawnExp(text = "+20 EXP") {
    const layer = document.getElementById("exp-pop-layer");
    const el = document.createElement("div");
    el.className = "exp-pop";
    el.textContent = text;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }

  /* ---------- 存储 & 工具 ---------- */
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return window.createDefaultState();
      const p = JSON.parse(raw);
      return p && p.profile ? p : window.createDefaultState();
    } catch {
      return window.createDefaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      showToast("本地存储已满，建议先导出备份");
    }
  }

  const uid = (p) => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const fmtG = (num, sign = false) => {
    const n = Number(num) || 0;
    const abs = Math.abs(n).toLocaleString("zh-CN", {
      maximumFractionDigits: Math.abs(n) % 1 === 0 ? 0 : 2,
    });
    return sign ? (n > 0 ? `+${abs} G` : n < 0 ? `-${abs} G` : "0 G") : n < 0 ? `-${abs} G` : `${abs} G`;
  };

  function calcAssets() {
    let cash = 0, invest = 0, other = 0, debt = 0;
    for (const a of state.assets) {
      const v = Number(a.amount) || 0;
      if (a.category === "cash") cash += v;
      else if (a.category === "invest") invest += v;
      else if (a.category === "other") other += v;
      else if (a.category === "debt") debt += v;
    }
    const gross = cash + invest + other;
    return { cash, invest, other, debt, gross, net: gross - debt };
  }

  function getPrevSnapshot() {
    const today = D.todayStr();
    const list = [...(state.snapshots || [])].sort((a, b) => a.date.localeCompare(b.date));
    const earlier = list.filter((s) => s.date < today);
    return earlier.length ? earlier[earlier.length - 1] : list.length ? list[0] : null;
  }

  function collectNotices() {
    const items = [];
    for (const q of state.quests) {
      if (q.done || !q.dueDate || q.tier === "daily") continue;
      items.push({
        id: q.id,
        source: "quest",
        title: q.title,
        date: q.dueDate,
        days: D.daysFromToday(q.dueDate),
        tag: q.tag || TIER_LABEL[q.tier] || "委托",
        assetImpact: Number(q.assetImpact) || 0,
      });
    }
    for (const m of state.modules) {
      for (const u of m.upcoming || []) {
        if (!u.date || !u.title) continue;
        items.push({
          id: `${m.id}_${u.date}`,
          source: "module",
          moduleId: m.id,
          title: u.title,
          date: u.date,
          days: D.daysFromToday(u.date),
          tag: m.title,
          assetImpact: 0,
        });
      }
    }
    return items.sort((a, b) => (a.days ?? 9999) - (b.days ?? 9999));
  }

  const bmiWord = (b) => (!Number.isFinite(b) ? "" : b < 18.5 ? "偏瘦" : b < 24 ? "匀称" : b < 28 ? "微壮" : "偏高");

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  /* ---------- 像素图标 & 主题 ---------- */
  /* ---------- 年 / 月 / 日 三联下拉栏（自动算闰年与当月天数） ---------- */
  function populateDobYearMonth(prefix) {
    const yEl = document.getElementById(`${prefix}-dob-year`);
    const mEl = document.getElementById(`${prefix}-dob-month`);
    const dEl = document.getElementById(`${prefix}-dob-day`);
    if (!yEl || !mEl || !dEl) return;

    const nowY = new Date().getFullYear();
    yEl.innerHTML = `<option value="">年</option>` + Array.from({ length: nowY - 1939 }, (_, i) => {
      const y = nowY - i;
      return `<option value="${y}">${y} 年</option>`;
    }).join("");
    mEl.innerHTML = `<option value="">月</option>` + Array.from({ length: 12 }, (_, i) => {
      const m = i + 1;
      return `<option value="${String(m).padStart(2, "0")}">${m} 月</option>`;
    }).join("");
    updateDobDays(prefix);
  }

  function updateDobDays(prefix) {
    const yEl = document.getElementById(`${prefix}-dob-year`);
    const mEl = document.getElementById(`${prefix}-dob-month`);
    const dEl = document.getElementById(`${prefix}-dob-day`);
    if (!yEl || !mEl || !dEl) return;
    const prev = dEl.value;
    const y = Number(yEl.value) || 2000;
    const m = Number(mEl.value) || 1;
    const maxDay = new Date(y, m, 0).getDate();
    dEl.innerHTML = `<option value="">日</option>` + Array.from({ length: maxDay }, (_, i) => {
      const d = i + 1;
      const v = String(d).padStart(2, "0");
      return `<option value="${v}">${d} 日</option>`;
    }).join("");
    if (prev && Number(prev) <= maxDay) dEl.value = prev;
  }

  function getDobValue(prefix) {
    const y = document.getElementById(`${prefix}-dob-year`)?.value || "";
    const m = document.getElementById(`${prefix}-dob-month`)?.value || "";
    const d = document.getElementById(`${prefix}-dob-day`)?.value || "";
    return y && m && d ? `${y}-${m}-${d}` : "";
  }

  function setDobValue(prefix, dateStr) {
    const yEl = document.getElementById(`${prefix}-dob-year`);
    const mEl = document.getElementById(`${prefix}-dob-month`);
    const dEl = document.getElementById(`${prefix}-dob-day`);
    if (!yEl || !mEl || !dEl) return;
    if (!dateStr || !dateStr.includes("-")) {
      yEl.value = ""; mEl.value = ""; updateDobDays(prefix); dEl.value = "";
      return;
    }
    const [y, m, d] = dateStr.split("-");
    yEl.value = y;
    mEl.value = m;
    updateDobDays(prefix);
    dEl.value = d;
  }

  function renderAvatarChoices(containerId, selectedId, size = 46) {
    const box = document.getElementById(containerId);
    if (!box) return;
    box.querySelectorAll(".av-choice").forEach((btn) => {
      const cid = Number(btn.dataset.char);
      btn.innerHTML = P.avatar(size, "smile", cid);
      btn.classList.toggle("active", cid === Number(selectedId));
    });
    if (containerId === "ob-avatar-picker") {
      const mainSlot = document.getElementById("ob-avatar-main");
      if (mainSlot) mainSlot.innerHTML = P.avatar(52, "smile", Number(selectedId) || 0);
    }
  }

  function hydrateIcons() {
    const aiIco = document.getElementById("ai-banner-ico");
    if (aiIco) aiIco.innerHTML = P.icon("spark", 22);
    document.querySelectorAll("[data-ico]").forEach((el) => {
      el.innerHTML = P.icon(el.dataset.ico, el.classList.contains("nav-ico") ? 21 : 16);
    });
    document.querySelectorAll(".mood-btn").forEach((b) => {
      b.innerHTML = P.icon(b.dataset.mood, 20);
    });
    populateDobYearMonth("ob");
    populateDobYearMonth("pf");
    renderAvatarChoices("ob-avatar-picker", 0, 48);
    renderAvatarChoices("pf-avatar-picker", 0, 44);
  }

  function applyTheme() {
    const t = state.theme === "clay-night" ? "clay-night" : "clay";
    document.documentElement.setAttribute("data-theme", t);
    document.getElementById("theme-ico").textContent = t === "clay-night" ? "☀" : "☾";
    const mt = document.querySelector('meta[name="theme-color"]');
    if (mt) mt.setAttribute("content", t === "clay-night" ? "#241c18" : "#c27652");
    document.getElementById("camp-bg").innerHTML = P.campScene(t);
    document.getElementById("btn-sound").classList.toggle("muted", !state.sound);
    document.querySelectorAll("#volume-seg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.vol === (state.soundVolume || "mid"));
    });
    document.querySelectorAll("#bgm-seg button").forEach((b) => {
      const isOn = state.bgm !== false;
      b.classList.toggle("active", b.dataset.bgm === (isOn ? "on" : "off"));
    });
  }

  function switchTab(tab) {
    document.querySelectorAll(".view").forEach((v) => {
      v.hidden = v.dataset.tab !== tab;
      v.classList.toggle("active", v.dataset.tab === tab);
    });
    document.querySelectorAll(".nav-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tab);
    });
    document.getElementById("app-views").scrollTop = 0;
    playChime("nav", tab);
  }

  /* ---------- 实时秒钟（强化“此时此刻”感） ---------- */
  function startLiveClocks() {
    const tick = () => {
      const nowTs = D.nowTimestamp();
      const [dPart, tPart] = nowTs.split(" ");
      const obDate = document.getElementById("ob-live-date");
      const obTime = document.getElementById("ob-live-time");
      if (obDate) obDate.textContent = dPart.replace(/-/g, ".");
      if (obTime) obTime.textContent = tPart;
      const diaryClock = document.getElementById("diary-live-clock");
      if (diaryClock) diaryClock.textContent = tPart;
      const sinceBox = document.getElementById("profile-since-box");
      if (sinceBox && state.startedAt && !document.getElementById("modal-profile").hidden) {
        sinceBox.textContent = `始于 ${state.startedAt} · 已相伴 ${D.elapsedSince(state.startedAt)}`;
      }
    };
    tick();
    if (clockTimer) clearInterval(clockTimer);
    clockTimer = setInterval(tick, 1000);
  }

  /* ---------- 渲染首页 & 各板块（支持清爽空状态） ---------- */
  function renderTopAndHome() {
    document.getElementById("header-date").textContent = D.formatHeader();
    const dayNum = state.startedAt ? D.dayCountSince(state.startedAt) : 1;
    document.getElementById("header-streak").textContent = `第 ${dayNum} 天`;
    document.getElementById("diary-streak").textContent = `第 ${dayNum} 天`;

    document.getElementById("first-tip-bar").hidden = !state.onboarded || Boolean(state.firstTipDismissed);

    const mood = MOODS[state.mood] ? state.mood : "smile";
    document.getElementById("camp-avatar").innerHTML = P.avatar(44, mood, state.profile.avatarId || 0);
    document.querySelectorAll("#mood-btns .mood-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.mood === mood);
    });

    const notices = collectNotices();
    const urgent = notices[0];
    const who = state.profile.name || "你";
    let text = `${D.greetingPeriod()}，${who}！${MOODS[mood].reply}`;
    if (urgent && urgent.days <= 3) {
      const when = urgent.days < 0 ? `逾期 ${Math.abs(urgent.days)} 天` : urgent.days === 0 ? "就是今天" : `还有 ${urgent.days} 天`;
      const g = urgent.assetImpact < 0 ? `，备好 ${fmtG(Math.abs(urgent.assetImpact))}` : "";
      text = `${D.greetingPeriod()}！${who}，「${urgent.title}」${when}${g}～`;
    }
    document.getElementById("speech-speaker").textContent = MOODS[mood].label;
    document.getElementById("speech-text").textContent = text;

    // 角色卡（有填才显示，没填保持清爽空白）
    const p = state.profile;
    const { age, yearProgress } = D.calcAge(p.birthday);
    document.getElementById("profile-lv").textContent = age !== null ? `Lv.${age}` : "未填";
    document.getElementById("birthday-bar-fill").style.width = age !== null ? `${yearProgress}%` : "0%";
    const hasW = p.weight !== "" && p.weight !== null && p.weight !== undefined;
    const hasH = p.height !== "" && p.height !== null && p.height !== undefined;
    document.getElementById("profile-weight").textContent = hasW ? `${Number(p.weight).toFixed(1)} kg` : "--";
    if (hasH && hasW) {
      const hm = Number(p.height) / 100;
      const bmi = Number(p.weight) / (hm * hm);
      document.getElementById("profile-sub").textContent = `${p.height} cm · ${bmiWord(bmi)}`;
    } else if (hasH) {
      document.getElementById("profile-sub").textContent = `${p.height} cm`;
    } else {
      document.getElementById("profile-sub").textContent = age !== null ? "点击补充身高体重" : "点击补充档案";
    }

    // 行囊卡
    const hasAssets = state.assets.length > 0;
    const { gross, debt, net } = calcAssets();
    const prev = getPrevSnapshot();
    document.getElementById("asset-net-value").textContent = hasAssets ? fmtG(net) : "--";
    document.getElementById("asset-summary-foot").textContent = hasAssets ? `持有 ${fmtG(gross)}` : "点击记录第一笔";
    document.getElementById("asset-hero-net").textContent = hasAssets ? fmtG(net) : "--";
    document.getElementById("asset-hero-sub").textContent = hasAssets ? `持有 ${fmtG(gross)} · 待还 ${fmtG(debt)}` : "还没有记录资产";

    let dc = "delta-chip neutral", dt = hasAssets ? "待对比" : "空";
    if (hasAssets && prev && typeof prev.netAssets === "number") {
      const diff = net - prev.netAssets;
      if (diff > 0) { dc = "delta-chip up"; dt = `${fmtG(diff, true)} ↑`; }
      else if (diff < 0) { dc = "delta-chip down"; dt = `${fmtG(diff, true)} ↓`; }
      else dt = "持平";
    }
    const p1 = document.getElementById("asset-delta-pill");
    const p2 = document.getElementById("asset-hero-delta");
    p1.className = p2.className = dc;
    p1.textContent = p2.textContent = dt;

    // 关卡卡
    const w7 = notices.filter((i) => i.days <= 7);
    const rb = document.getElementById("radar-count-badge");
    if (!w7.length) { rb.className = "badge-tag ok"; rb.textContent = "清闲"; }
    else if (w7.some((i) => i.days <= 2)) { rb.className = "badge-tag danger"; rb.textContent = `${w7.length} 急`; }
    else { rb.className = "badge-tag warn"; rb.textContent = `${w7.length} 近`; }

    if (notices[0]) {
      const n = notices[0];
      document.getElementById("next-deadline-days").textContent =
        n.days < 0 ? `逾期${Math.abs(n.days)}天` : n.days === 0 ? "今天" : `${n.days} 天后`;
      document.getElementById("next-deadline-title").textContent = n.title;
    } else {
      document.getElementById("next-deadline-days").textContent = "--";
      document.getElementById("next-deadline-title").textContent = "暂无待办节点";
    }

    // 修炼卡
    const tot = state.quests.length;
    const done = state.quests.filter((q) => q.done).length;
    const avg = tot > 0 ? Math.round(state.quests.reduce((s, q) => s + (q.done ? 100 : Number(q.progress) || 0), 0) / tot) : 0;
    const ml = state.quests.filter((q) => q.tier === "main" && !q.done).length;
    document.getElementById("progress-ratio").textContent = `${done} / ${tot}`;
    document.getElementById("progress-bar-fill").style.width = `${avg}%`;
    document.getElementById("progress-tier-hint").textContent = tot === 0 ? "空" : ml > 0 ? `${ml} 主线` : "通关!";
    document.getElementById("progress-foot").textContent = tot === 0 ? "还没有委托" : `总进度 ${avg}%`;

    // 起点时间戳
    document.getElementById("home-since-note").textContent = state.startedAt
      ? `始于 ${state.startedAt}`
      : "点击任意卡片或底部导航进入详页";
    document.getElementById("diary-since-sub").textContent = state.startedAt
      ? `起点：${state.startedAt}`
      : "记录精确到分秒的每一刻";
  }

  function noticeHtml(item) {
    let cls = "normal", txt = `${item.days}天后`;
    if (item.days < 0) { cls = "urgent"; txt = `逾期${Math.abs(item.days)}天`; }
    else if (item.days === 0) { cls = "urgent"; txt = "今天"; }
    else if (item.days <= 3) { cls = "urgent"; txt = `! ${item.days}天`; }
    else if (item.days <= 7) { cls = "soon"; txt = `${item.days}天后`; }
    const g = item.assetImpact !== 0 ? `<span class="gold-delta ${item.assetImpact > 0 ? "pos" : "neg"}">${fmtG(item.assetImpact, true)}</span>` : "";
    return `<div class="notice-card" data-source="${item.source}" data-id="${esc(item.id)}" data-module-id="${esc(item.moduleId || "")}"><span class="notice-mark ${cls}">${txt}</span><div><div class="notice-title">${esc(item.title)}</div><div class="notice-meta">${D.formatShort(item.date)} · ${esc(item.tag)}</div></div>${g}</div>`;
  }

  function renderRadarList() {
    let items = collectNotices();
    if (radarRange !== "all") items = items.filter((i) => i.days <= Number(radarRange));
    document.getElementById("radar-list").innerHTML = items.length
      ? items.map(noticeHtml).join("")
      : `<div class="empty-tip">这里还空着，点右上角「+ 添加」记下要盯住的日子。</div>`;
  }

  function renderQuestList() {
    const ord = { main: 0, side: 1, daily: 2 };
    const list = state.quests
      .filter((q) => questFilter === "all" || q.tier === questFilter)
      .sort((a, b) =>
        a.done !== b.done ? (a.done ? 1 : -1) : ord[a.tier] !== ord[b.tier] ? ord[a.tier] - ord[b.tier] : (D.daysFromToday(a.dueDate) ?? 9999) - (D.daysFromToday(b.dueDate) ?? 9999)
      );
    document.getElementById("quest-list").innerHTML = list.length
      ? list.map((q) => {
          const pct = q.done ? 100 : Number(q.progress) || 0;
          const parts = [];
          if (q.dueDate) parts.push(D.formatShort(q.dueDate));
          if (Number(q.assetImpact) !== 0) parts.push(fmtG(q.assetImpact, true));
          if (q.tag) parts.push(q.tag);
          return `<div class="quest-row ${q.done ? "done" : ""}" data-id="${esc(q.id)}"><div class="quest-top"><button type="button" class="px-check ${q.done ? "checked" : ""}" data-action="toggle" aria-label="完成">${q.done ? "✓" : ""}</button><div class="quest-name-wrap" data-action="edit"><div class="quest-name">${esc(q.title)}</div>${parts.length ? `<div class="quest-sub">${esc(parts.join(" · "))}</div>` : ""}</div><span class="tier-tag ${q.tier}">${TIER_LABEL[q.tier]}</span></div><div class="quest-slide-row"><input type="range" class="px-slider" min="0" max="100" step="5" value="${pct}" data-action="slide"/><span class="pct-txt">${pct}%</span></div></div>`;
        }).join("")
      : `<div class="empty-tip">委托栏还是空的，点右上角「+ 添加」写下第一件事。</div>`;
  }

  function renderAssets() {
    const { cash, invest, other, gross } = calcAssets();
    document.getElementById("asset-bar").innerHTML = gross > 0
      ? [
          cash > 0 ? `<div class="seg-cash" style="width:${(cash / gross) * 100}%"></div>` : "",
          invest > 0 ? `<div class="seg-invest" style="width:${(invest / gross) * 100}%"></div>` : "",
          other > 0 ? `<div class="seg-other" style="width:${(other / gross) * 100}%"></div>` : "",
        ].join("")
      : "";
    document.getElementById("asset-list").innerHTML = state.assets.length
      ? state.assets.map((a) => `<div class="asset-item" data-id="${esc(a.id)}"><span class="asset-sq ${a.category}"></span><div><div class="asset-title">${esc(a.name)}</div><div class="asset-sub">${CAT_LABEL[a.category] || "其他"}</div></div><div class="asset-val ${a.category === "debt" ? "debt" : ""}">${a.category === "debt" ? "-" : ""}${fmtG(a.amount)}</div></div>`).join("")
      : `<div class="empty-tip">行囊还空着，点右上角「+ 记一笔」添加。</div>`;
  }

  function renderDiary() {
    const logs = [...(state.changelog || [])];
    document.getElementById("changelog-list").innerHTML = logs.length
      ? logs.map((l) => `<div class="diary-entry ${l.type === "note" ? "note" : ""}"><div class="diary-head"><span class="diary-kind">${esc(l.title || "日记")}</span><span>${esc(l.timestamp || D.formatShort(l.date))}</span></div><div class="diary-text">${esc(l.summary)}</div>${l.diffs && l.diffs.length ? `<div class="diff-row">${l.diffs.map((d) => `<span class="diff-tag ${d.kind || ""}">${esc(d.label)}</span>`).join("")}</div>` : ""}</div>`).join("")
      : `<div class="empty-tip">完成建档后，这里会生成你的第 0 篇日记。</div>`;
  }

  function renderModules() {
    document.getElementById("modules-grid").innerHTML = state.modules.length
      ? state.modules.map((m) => `<article class="px-card equip-card" data-id="${esc(m.id)}"><div class="equip-head"><div class="equip-left"><div class="equip-icon-box">${P.icon(m.icon || "spark", 19)}</div><div class="equip-name">${esc(m.title)}</div></div>${m.delta ? `<span class="delta-chip neutral">${esc(m.delta)}</span>` : ""}</div><p class="equip-summary">${esc(m.summary)}</p>${m.metrics && m.metrics.length ? `<div class="equip-metrics">${m.metrics.map((x) => `<div><span>${esc(x.k)}</span><strong>${esc(x.v)}</strong></div>`).join("")}</div>` : ""}</article>`).join("")
      : `<div class="empty-tip">暂未挂载扩展模块，点右上角「+ 装模块」随时添加。</div>`;
  }

  function renderAll() {
    applyTheme();
    renderTopAndHome();
    renderRadarList();
    renderQuestList();
    renderAssets();
    renderDiary();
    renderModules();
  }

  /* ==========================================================
     新用户 2 步轻建档引导（每次点 START 都走完整套）
     ========================================================== */
  function openOnboarding() {
    obStep = 1;
    obDraft = { mood: "smile", avatarId: Number(state.profile.avatarId) || 0 };
    document.getElementById("ob-name").value = "";
    setDobValue("ob", "");
    document.getElementById("ob-height").value = "";
    document.getElementById("ob-weight").value = "";
    document.getElementById("ob-goal").value = "";
    document.querySelectorAll("#ob-goal-chips .chip").forEach((c) => c.classList.remove("active"));
    document.getElementById("ob-avatar-tray").hidden = true;
    document.getElementById("ob-avatar-toggle").setAttribute("aria-expanded", "false");
    document.getElementById("ob-avatar-hint").textContent = "更换 ▾";
    renderAvatarChoices("ob-avatar-picker", obDraft.avatarId, 48);
    updateObEchoes();
    renderObStep();
    document.getElementById("onboard-overlay").hidden = false;
  }

  function renderObStep() {
    document.querySelectorAll(".ob-step").forEach((el) => {
      const match = Number(el.dataset.step) === obStep;
      el.hidden = !match;
      el.classList.toggle("active", match);
    });
    document.getElementById("ob-step-tag").textContent = `0${obStep} / 02`;
    document.getElementById("ob-progress-fill").style.width = `${obStep * 50}%`;
    document.getElementById("ob-back").hidden = obStep === 1;
    document.querySelector("#ob-next span").textContent = "下一步 →";
  }

  function updateObEchoes() {
    const nm = document.getElementById("ob-name").value.trim();
    document.getElementById("ob-name-echo").textContent = nm ? `你好，${nm}` : "你好，欢迎来到这里";

    const bday = getDobValue("ob");
    const h = Number(document.getElementById("ob-height").value);
    const w = Number(document.getElementById("ob-weight").value);
    const chips = [];
    if (bday) {
      const { age, nextBirthdayDays } = D.calcAge(bday);
      chips.push(`<span class="ob-echo-chip ready">Lv.${age} · 距生日 ${nextBirthdayDays} 天</span>`);
    }
    if (h > 0 && w > 0) {
      const bmi = w / ((h / 100) * (h / 100));
      chips.push(`<span class="ob-echo-chip ready">BMI ${bmi.toFixed(1)} · ${bmiWord(bmi)}</span>`);
    }
    const echoEl = document.getElementById("ob-body-echo");
    echoEl.innerHTML = chips.join("");
    echoEl.hidden = chips.length === 0;
  }

  function finishOnboarding() {
    const name = document.getElementById("ob-name").value.trim();
    const birthday = getDobValue("ob");
    const heightRaw = document.getElementById("ob-height").value.trim();
    const weightRaw = document.getElementById("ob-weight").value.trim();
    const goal = document.getElementById("ob-goal").value.trim();

    // 锁定点击「下一步」的精确分秒
    const ts = D.nowTimestamp();
    const [datePart, timePart] = ts.split(" ");
    const stampText = `${datePart.replace(/-/g, ".")} · ${timePart}`;

    const keepTheme = state.theme || "clay";
    const keepSound = state.sound;
    const keepVol = state.soundVolume || "mid";

    state = window.createDefaultState();
    state.theme = keepTheme;
    state.sound = keepSound;
    state.soundVolume = keepVol;
    state.onboarded = true;
    state.firstTipDismissed = false;
    state.startedAt = ts;
    state.profile = {
      name,
      avatarId: obDraft.avatarId || 0,
      birthday,
      height: Number(heightRaw),
      weight: Number(weightRaw),
      targetWeight: "",
      motto: goal,
    };

    if (goal) {
      state.quests.push({
        id: uid("q"),
        title: goal,
        tier: "main",
        dueDate: "",
        progress: 0,
        done: false,
        assetImpact: 0,
        tag: "起点",
      });
    }

    state.changelog.unshift({
      id: uid("log"),
      date: datePart,
      timestamp: ts,
      type: "note",
      title: "第 0 篇 · 起点",
      summary: goal ? `${name} 写下：「${goal}」。` : `${name} 在这一刻开始记录生活。`,
      diffs: [],
    });

    saveState();
    renderAll();
    document.getElementById("onboard-overlay").hidden = true;

    playPixelWeaveMorph(goal || "此刻，开始", stampText);
  }

  /* ==========================================================
     《像素落块 × 陶土织字》开场演变：
     任意输入文字 → 左到右 S 形波浪松解 → 分两拍扣成 OPTIMAL / EXPERIENCE
     → 定格保持 + 底部起点坐标 + 右下角箭头按钮进入主页
     ========================================================== */
  function sampleGridPoints(lines, width, height, fontSize, yOffset = 0, step = 4, maxPts = 520, isTitle = false) {
    const off = document.createElement("canvas");
    off.width = width;
    off.height = height;
    const ctx = off.getContext("2d");
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#2d2622";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    let arr = Array.isArray(lines) ? lines : String(lines || "此刻，开始").split("\n");
    if (!isTitle && arr.length === 1 && arr[0].length > 9) {
      const s = arr[0];
      const mid = Math.ceil(s.length / 2);
      arr = [s.slice(0, mid), s.slice(mid)];
    }

    const longest = Math.max(...arr.map((l) => l.length), 1);
    const fSize = isTitle
      ? Math.min(fontSize, Math.floor((width * 0.84) / (longest * 0.68)))
      : Math.min(fontSize, Math.floor((width * 0.82) / Math.max(4.8, longest * 1.08)));

    ctx.font = `900 ${Math.max(24, fSize)}px "Microsoft YaHei UI", "PingFang SC", Arial, sans-serif`;
    const gap = fSize * 1.24;
    const startY = height / 2 + yOffset - ((arr.length - 1) * gap) / 2;
    arr.forEach((ln, idx) => ctx.fillText(ln, width / 2, startY + idx * gap));

    const data = ctx.getImageData(0, 0, width, height).data;
    const pts = [];
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        if (data[(y * width + x) * 4 + 3] > 118) {
          pts.push({ x, y, nx: x / Math.max(1, width) });
        }
      }
    }
    if (pts.length > maxPts) {
      const out = [];
      const stride = pts.length / maxPts;
      for (let i = 0; i < maxPts; i++) out.push(pts[Math.floor(i * stride)]);
      return out;
    }
    return pts;
  }

  function playPixelWeaveMorph(userText, stampText) {
    const overlay = document.getElementById("morph-overlay");
    const canvas = document.getElementById("morph-canvas");
    const stampEl = document.getElementById("morph-stamp");
    const stampTimeEl = document.getElementById("morph-stamp-time");
    const enterBtn = document.getElementById("morph-enter-btn");

    overlay.classList.remove("leaving");
    overlay.hidden = false;
    if (stampTimeEl) stampTimeEl.textContent = stampText;
    stampEl.classList.remove("show");
    enterBtn.classList.remove("show");

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = overlay.clientWidth || 390;
    const h = overlay.clientHeight || 720;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const step = w < 460 ? 3 : 4;
    const srcPts = sampleGridPoints(userText, w, h, 42, -16, step, 820, false);

    // 精确采样两行目标文字：微上移至 46% 视觉黄金位置，给下方时间与短句留出呼吸
    const line1Pts = sampleGridPoints(["OPTIMAL"], w, h, 44, -68, step, 420, true)
      .map((p) => ({ ...p, row: 0 }));
    const line2Pts = sampleGridPoints(["EXPERIENCE"], w, h, 44, -14, step, 560, true)
      .map((p) => ({ ...p, row: 1 }));
    const dstPts = [...line1Pts, ...line2Pts];

    const count = Math.max(srcPts.length, dstPts.length, 1);
    const clayShades = ["#c27652", "#b36744", "#d8916d"];
    const inkShades = ["#2d2622", "#3a2e28", "#4a3529"];

    const particles = Array.from({ length: count }, (_, i) => {
      const a = srcPts[i % srcPts.length] || { x: w / 2, y: h / 2, nx: 0.5 };
      const b = dstPts[i % dstPts.length] || { x: w / 2, y: h / 2, nx: 0.5, row: 0 };
      return {
        ax: a.x, ay: a.y, anx: a.nx,
        bx: b.x, by: b.y, row: b.row,
        waveY: Math.sin(i * 1.15) * 18,
        waveX: Math.cos(i * 0.92) * 14,
        srcColor: inkShades[i % inkShades.length],
        midColor: clayShades[i % clayShades.length],
        dstColor: b.row === 0 ? inkShades[i % 2] : clayShades[i % 2],
        size: step === 3 ? 2.6 : 3.2,
      };
    });

    const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const startTs = performance.now();
    let rafId = null;
    let settled = false;

    playChime("morph");

    const draw = (now) => {
      const elapsed = now - startTs;
      ctx.clearRect(0, 0, w, h);

      if (elapsed >= 2350 && !settled) {
        settled = true;
        playChime("morphEnd");
        stampEl.classList.add("show");
        enterBtn.classList.add("show");
      }

      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        let x, y, sz = pt.size, color = pt.srcColor;

        if (elapsed < 560) {
          // 第 1 拍：安静定格你写下的话
          x = pt.ax;
          y = pt.ay;
          color = pt.srcColor;
        } else if (elapsed < 1180) {
          // 第 2 拍：从左到右 S 形波浪松解扭曲，渐暖成陶土色
          const delay = pt.anx * 260;
          const local = Math.max(0, Math.min(1, (elapsed - 560 - delay * 0.45) / 500));
          const wave = Math.sin(local * Math.PI);
          x = pt.ax + pt.waveX * wave;
          y = pt.ay + pt.waveY * wave + Math.sin(pt.ax * 0.04 + elapsed * 0.008) * 6 * wave;
          sz = pt.size + wave * 0.9;
          color = local > 0.35 ? pt.midColor : pt.srcColor;
        } else {
          // 第 3 拍：错落归位 — OPTIMAL 先扣合，EXPERIENCE 晚 140ms 铺开
          const rowDelay = pt.row === 1 ? 140 : 0;
          const raw = (elapsed - 1180 - rowDelay) / 920;
          const t = Math.max(0, Math.min(1, raw));
          const et = easeInOut(t);
          const swirl = Math.sin(et * Math.PI);
          const midX = pt.ax + pt.waveX * 0.6;
          const midY = pt.ay + pt.waveY * 0.6;
          x = midX + (pt.bx - midX) * et + Math.sin(i * 0.7) * 10 * swirl;
          y = midY + (pt.by - midY) * et + Math.cos(i * 0.5) * 8 * swirl;
          color = t > 0.58 ? pt.dstColor : pt.midColor;

          // 第 4 拍：定格轻呼吸
          if (t >= 1) {
            y += Math.sin(elapsed * 0.0022 + pt.row * 1.4) * 0.8;
          }
        }

        ctx.fillStyle = color;
        ctx.fillRect(Math.round(x - sz / 2), Math.round(y - sz / 2), sz, sz);
      }

      if (!overlay.hidden) {
        rafId = requestAnimationFrame(draw);
      }
    };

    morphCancel = () => {
      if (rafId) cancelAnimationFrame(rafId);
      overlay.classList.add("leaving");
      setTimeout(() => {
        overlay.hidden = true;
        overlay.classList.remove("leaving");
        stampEl.classList.remove("show");
        enterBtn.classList.remove("show");
      }, 420);
    };

    rafId = requestAnimationFrame(draw);
  }

  /* ---------- 弹窗 ---------- */
  const openModal = (id) => { document.getElementById(id).hidden = false; playChime("open"); };
  const closeModal = (id) => { document.getElementById(id).hidden = true; playChime("close"); };

  function openProfileModal() {
    const f = document.getElementById("form-profile");
    pfAvatarId = Number(state.profile.avatarId) || 0;
    renderAvatarChoices("pf-avatar-picker", pfAvatarId, 44);
    f.name.value = state.profile.name || "";
    setDobValue("pf", state.profile.birthday || "");
    f.height.value = state.profile.height || "";
    f.weight.value = state.profile.weight || "";
    f.motto.value = state.profile.motto || "";
    const sinceBox = document.getElementById("profile-since-box");
    sinceBox.hidden = !state.startedAt;
    if (state.startedAt) sinceBox.textContent = `始于 ${state.startedAt} · 已相伴 ${D.elapsedSince(state.startedAt)}`;
    openModal("modal-profile");
  }

  function openQuestModal(q) {
    const f = document.getElementById("form-quest");
    document.getElementById("modal-quest-title").textContent = q ? "编辑委托" : "添加委托";
    f.id.value = q ? q.id : "";
    f.title.value = q ? q.title : "";
    f.tier.value = q ? q.tier : "main";
    f.dueDate.value = q ? q.dueDate || "" : "";
    f.progress.value = q ? q.progress || 0 : 0;
    f.assetImpact.value = q && q.assetImpact ? q.assetImpact : "";
    f.tag.value = q ? q.tag || "" : "";
    document.getElementById("btn-delete-quest").hidden = !q;
    openModal("modal-quest");
  }

  function openAssetModal(a) {
    const f = document.getElementById("form-asset");
    document.getElementById("modal-asset-title").textContent = a ? "调整资产" : "记一笔资产";
    f.id.value = a ? a.id : "";
    f.name.value = a ? a.name : "";
    f.category.value = a ? a.category : "cash";
    f.amount.value = a ? a.amount : "";
    document.getElementById("btn-delete-asset").hidden = !a;
    openModal("modal-asset");
  }

  const parseMetric = (t) => {
    const r = (t || "").trim();
    if (!r) return null;
    const i = r.search(/[:：]/);
    return i === -1 ? { k: "状态", v: r } : { k: r.slice(0, i).trim(), v: r.slice(i + 1).trim() };
  };

  function openModuleModal(m) {
    const f = document.getElementById("form-module");
    document.getElementById("modal-module-title").textContent = m ? "调整模块" : "装上新模块";
    document.getElementById("module-presets").hidden = Boolean(m);
    f.id.value = m ? m.id : "";
    f.title.value = m ? m.title : "";
    f.icon.value = m ? m.icon || "spark" : "potion";
    f.summary.value = m ? m.summary : "";
    f.metric1.value = m && m.metrics && m.metrics[0] ? `${m.metrics[0].k}: ${m.metrics[0].v}` : "";
    f.metric2.value = m && m.metrics && m.metrics[1] ? `${m.metrics[1].k}: ${m.metrics[1].v}` : "";
    f.delta.value = m ? m.delta || "" : "";
    const up = m && m.upcoming && m.upcoming[0];
    f.upcomingDate.value = up ? up.date : "";
    f.upcomingTitle.value = up ? up.title : "";
    document.getElementById("btn-delete-module").hidden = !m;
    openModal("modal-module");
  }

  function doSnapshot() {
    const ts = D.nowTimestamp();
    const today = ts.split(" ")[0];
    const { net } = calcAssets();
    const w = state.profile.weight === "" ? null : Number(state.profile.weight);
    const dc = state.quests.filter((q) => q.done).length;
    const prev = getPrevSnapshot();
    const diffs = [];
    if (prev && state.assets.length) {
      const d = net - prev.netAssets;
      diffs.push(d > 0 ? { label: `金币 ${fmtG(d, true)}`, kind: "up" } : d < 0 ? { label: `金币 ${fmtG(d, true)}`, kind: "down" } : { label: "金币持平", kind: "" });
    }
    if (prev && w !== null && prev.weight !== null) {
      const wd = +(w - prev.weight).toFixed(1);
      if (wd !== 0) diffs.push({ label: `体重 ${wd > 0 ? "+" : ""}${wd} kg`, kind: "" });
    }
    if (state.quests.length) diffs.push({ label: `已完成 ${dc} 件`, kind: "" });

    const snap = { date: today, netAssets: net, weight: w, doneCount: dc };
    const si = state.snapshots.findIndex((s) => s.date === today);
    if (si >= 0) state.snapshots[si] = snap;
    else state.snapshots.push(snap);

    state.changelog.unshift({
      id: uid("log"),
      date: today,
      timestamp: ts,
      type: "snapshot",
      title: "此刻存档",
      summary: `记录了当下的状态（心情：${(MOODS[state.mood] || MOODS.smile).label}）。`,
      diffs,
    });
    saveState();
    renderAll();
    playChime("save");
    spawnExp("已存档");
    showToast(`已在 ${ts.split(" ")[1]} 存档`);
  }

  function buildScroll() {
    const lines = [`# OPTIVIBE · 我的状态卷轴（${D.nowTimestamp()}）`, ""];
    if (aiSelection.profile) {
      const p = state.profile;
      const { age } = D.calcAge(p.birthday);
      lines.push("## 角色档案");
      lines.push(`- 称呼：${p.name || "未填"}${age !== null ? `（Lv.${age}）` : ""}`);
      if (p.height || p.weight) lines.push(`- 身体：身高 ${p.height || "--"} cm / 体重 ${p.weight || "--"} kg`);
      if (p.motto) lines.push(`- 阶段目标：${p.motto}`);
      if (state.startedAt) lines.push(`- 起点时间：${state.startedAt}`);
      lines.push("");
    }
    if (aiSelection.assets && state.assets.length) {
      const { gross, debt, net } = calcAssets();
      lines.push("## 行囊资产", `- 净持有：${fmtG(net)}（持有 ${fmtG(gross)}，待还 ${fmtG(debt)}）`);
      state.assets.forEach((a) => lines.push(`- ${a.name}：${a.category === "debt" ? "-" : ""}${fmtG(a.amount)}`));
      lines.push("");
    }
    if (aiSelection.quests && state.quests.length) {
      lines.push("## 委托与关卡");
      state.quests.forEach((q) => lines.push(`- [${TIER_LABEL[q.tier]}] ${q.title} — ${q.done ? "已完成" : `${q.progress || 0}%`}${q.dueDate ? `，截止 ${q.dueDate}` : ""}`));
      lines.push("");
    }
    state.modules.forEach((m) => {
      if (!aiSelection[`mod_${m.id}`]) return;
      lines.push(`## 模块：${m.title}`, `- 近况：${m.summary}`, "");
    });
    if (aiSelection.changelog && state.changelog.length) {
      lines.push("## 近期日记");
      state.changelog.slice(0, 3).forEach((l) => lines.push(`- ${l.timestamp || l.date} [${l.title}] ${l.summary}`));
      lines.push("");
    }
    lines.push("请结合以上我的真实状态，给出具体、温暖、不啰嗦的建议。");
    return lines.join("\n");
  }

  function openAiModal() {
    const box = document.getElementById("ai-module-checks");
    const defs = [
      { key: "profile", label: "角色" },
      { key: "assets", label: "行囊" },
      { key: "quests", label: "任务" },
      { key: "changelog", label: "日记" },
      ...state.modules.map((m) => ({ key: `mod_${m.id}`, label: m.title })),
    ];
    defs.forEach((d) => { if (typeof aiSelection[d.key] !== "boolean") aiSelection[d.key] = true; });
    box.innerHTML = defs.map((d) => `<label class="ai-pill"><input type="checkbox" data-key="${esc(d.key)}" ${aiSelection[d.key] ? "checked" : ""}/><span>${esc(d.label)}</span></label>`).join("");
    const refresh = () => {
      const t = buildScroll();
      document.getElementById("ai-context-output").value = t;
      document.getElementById("ai-token-hint").textContent = `约 ${t.length} 字`;
    };
    box.querySelectorAll("input").forEach((i) => i.addEventListener("change", () => { aiSelection[i.dataset.key] = i.checked; refresh(); }));
    refresh();
    openModal("modal-ai");
  }

  function handleNoticeClick(e) {
    const c = e.target.closest(".notice-card");
    if (!c) return;
    if (c.dataset.source === "quest") {
      const q = state.quests.find((x) => x.id === c.dataset.id);
      if (q) openQuestModal(q);
    } else {
      const m = state.modules.find((x) => x.id === c.dataset.moduleId);
      if (m) openModuleModal(m);
    }
  }

  /* ---------- 绑定全部事件 ---------- */
  function bindEvents() {
    document.getElementById("phone-app").addEventListener("pointerdown", (e) => {
      spawnTapRipple(e);
      if (e.target.closest("button,.notice-card,.asset-item,.equip-card,.mood-btn,.px-check")) {
        if (!e.target.closest("#btn-enter-app,#ob-next,#morph-enter-btn,#btn-snapshot,#btn-snapshot-home,#btn-copy-ai,[data-action='toggle'],.nav-btn,.mood-btn,#btn-sound,#btn-theme")) {
          playChime("tap");
        }
      }
    });

    document.getElementById("btn-frame-toggle").addEventListener("click", (e) => {
      const ex = document.getElementById("phone-stage").classList.toggle("expanded");
      e.target.textContent = ex ? "手机框" : "铺满";
    });

    // 封面 START：按新用户流程，每次点 START 都先进入「基本信息」页
    const showCover = () => {
      inDashboard = false;
      stopBgm();
      const cv = document.getElementById("cover-overlay");
      cv.classList.remove("leaving");
      cv.hidden = false;
      playChime("open");
    };
    document.getElementById("btn-show-cover").addEventListener("click", showCover);
    document.getElementById("action-view-cover").addEventListener("click", showCover);
    document.getElementById("btn-enter-app").addEventListener("click", () => {
      const cv = document.getElementById("cover-overlay");
      playChime("enter");
      openOnboarding();
      cv.classList.add("leaving");
      setTimeout(() => { cv.hidden = true; cv.classList.remove("leaving"); }, 320);
    });

    // 头像抽屉展开 / 收起 & 选择
    const avToggle = document.getElementById("ob-avatar-toggle");
    const avTray = document.getElementById("ob-avatar-tray");
    const avHint = document.getElementById("ob-avatar-hint");
    const setAvTray = (open) => {
      avTray.hidden = !open;
      avToggle.setAttribute("aria-expanded", String(open));
      avHint.textContent = open ? "收起 ▴" : "更换 ▾";
    };
    avToggle.addEventListener("click", () => {
      setAvTray(avTray.hidden);
      playChime(avTray.hidden ? "close" : "open");
    });

    document.getElementById("ob-avatar-picker").addEventListener("click", (e) => {
      const btn = e.target.closest(".av-choice");
      if (!btn) return;
      obDraft.avatarId = Number(btn.dataset.char);
      renderAvatarChoices("ob-avatar-picker", obDraft.avatarId, 48);
      setAvTray(false);
      playChime("tap");
    });
    document.getElementById("pf-avatar-picker").addEventListener("click", (e) => {
      const btn = e.target.closest(".av-choice");
      if (!btn) return;
      pfAvatarId = Number(btn.dataset.char);
      renderAvatarChoices("pf-avatar-picker", pfAvatarId, 44);
      playChime("tap");
    });

    // 年月日三联下拉联动
    ["ob-dob-year", "ob-dob-month"].forEach((id) => {
      document.getElementById(id).addEventListener("change", () => {
        updateDobDays("ob");
        updateObEchoes();
      });
    });
    document.getElementById("ob-dob-day").addEventListener("change", updateObEchoes);
    ["pf-dob-year", "pf-dob-month"].forEach((id) => {
      document.getElementById(id).addEventListener("change", () => updateDobDays("pf"));
    });

    // 两步引导事件（第 1 页全部必填校验）
    document.getElementById("ob-name").addEventListener("input", updateObEchoes);
    document.getElementById("ob-height").addEventListener("input", updateObEchoes);
    document.getElementById("ob-weight").addEventListener("input", updateObEchoes);
    document.getElementById("ob-goal-chips").addEventListener("click", (e) => {
      const b = e.target.closest("[data-goal]");
      if (!b) return;
      document.getElementById("ob-goal").value = b.dataset.goal;
      document.querySelectorAll("#ob-goal-chips .chip").forEach((c) => c.classList.toggle("active", c === b));
    });
    document.getElementById("ob-back").addEventListener("click", () => {
      if (obStep > 1) { obStep -= 1; renderObStep(); playChime("close"); }
    });
    document.getElementById("ob-next").addEventListener("click", () => {
      if (obStep === 1) {
        const nm = document.getElementById("ob-name").value.trim();
        const dob = getDobValue("ob");
        const h = Number(document.getElementById("ob-height").value);
        const w = Number(document.getElementById("ob-weight").value);
        if (!nm) { showToast("先填一下称呼吧"); document.getElementById("ob-name").focus(); playChime("close"); return; }
        if (!dob) { showToast("请选好出生年 / 月 / 日"); playChime("close"); return; }
        if (!(h >= 80 && h <= 250)) { showToast("请填写有效的身高 (cm)"); document.getElementById("ob-height").focus(); playChime("close"); return; }
        if (!(w >= 20 && w <= 300)) { showToast("请填写有效的体重 (kg)"); document.getElementById("ob-weight").focus(); playChime("close"); return; }
        obStep = 2;
        renderObStep();
        playChime("nav", "quests");
      } else {
        finishOnboarding();
      }
    });
    document.getElementById("morph-enter-btn").addEventListener("click", () => {
      playChime("enter");
      if (morphCancel) morphCancel();
      inDashboard = true;
      setTimeout(() => startBgm(), 380);
    });

    // 关闭首页轻提示
    document.getElementById("btn-dismiss-tip").addEventListener("click", () => {
      state.firstTipDismissed = true;
      saveState();
      document.getElementById("first-tip-bar").hidden = true;
    });

    // 主题 / 音效 / 三档音量
    document.getElementById("btn-theme").addEventListener("click", () => {
      state.theme = state.theme === "clay-night" ? "clay" : "clay-night";
      saveState();
      applyTheme();
      playChime("tap");
      showToast(state.theme === "clay-night" ? "已切到陶土夜灯" : "已切回暖陶米白");
    });
    document.getElementById("btn-sound").addEventListener("click", () => {
      state.sound = !state.sound;
      saveState();
      applyTheme();
      if (state.sound) { playChime("open"); if (inDashboard) startBgm(); }
      else stopBgm(true);
      showToast(state.sound ? "音效已开启" : "已静音");
    });
    document.getElementById("volume-seg").addEventListener("click", (e) => {
      const b = e.target.closest("[data-vol]");
      if (!b) return;
      state.soundVolume = b.dataset.vol;
      saveState();
      applyTheme();
      playChime("done");
      showToast(`音量档位：${b.textContent}`);
    });
    document.getElementById("bgm-seg").addEventListener("click", (e) => {
      const b = e.target.closest("[data-bgm]");
      if (!b) return;
      state.bgm = b.dataset.bgm === "on";
      saveState();
      applyTheme();
      playChime(state.bgm ? "open" : "close");
      if (state.bgm && inDashboard) startBgm();
      else stopBgm();
      showToast(state.bgm ? "背景轻音乐已开启" : "背景轻音乐已关闭");
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopBgm(true);
      else if (inDashboard) startBgm();
    });

    // 导航
    document.getElementById("bottom-nav").addEventListener("click", (e) => {
      const b = e.target.closest(".nav-btn");
      if (b) switchTab(b.dataset.tab);
    });
    const setSub = (s) => {
      document.querySelectorAll("#quests-subtab button").forEach((b) => b.classList.toggle("active", b.dataset.sub === s));
      document.getElementById("subpanel-board").hidden = s !== "board";
      document.getElementById("subpanel-list").hidden = s !== "list";
    };
    document.getElementById("card-profile").addEventListener("click", openProfileModal);
    document.getElementById("tile-assets").addEventListener("click", () => switchTab("assets"));
    document.getElementById("tile-radar").addEventListener("click", () => { switchTab("quests"); setSub("board"); });
    document.getElementById("tile-quests").addEventListener("click", () => { switchTab("quests"); setSub("list"); });

    // 心情
    document.getElementById("mood-btns").addEventListener("click", (e) => {
      const b = e.target.closest(".mood-btn");
      if (!b) return;
      state.mood = b.dataset.mood;
      saveState();
      renderTopAndHome();
      playChime("mood", state.mood);
      showToast(`此刻：${MOODS[state.mood].label}`);
    });

    document.getElementById("btn-snapshot-home").addEventListener("click", doSnapshot);
    document.getElementById("btn-snapshot").addEventListener("click", doSnapshot);
    document.getElementById("btn-ai-home").addEventListener("click", openAiModal);
    document.getElementById("btn-ai-context").addEventListener("click", openAiModal);

    // 告示板 / 委托
    document.getElementById("quests-subtab").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) setSub(b.dataset.sub);
    });
    document.getElementById("radar-filter").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      radarRange = b.dataset.range;
      document.querySelectorAll("#radar-filter button").forEach((x) => x.classList.toggle("active", x === b));
      renderRadarList();
    });
    document.getElementById("quest-filter").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      questFilter = b.dataset.tier;
      document.querySelectorAll("#quest-filter button").forEach((x) => x.classList.toggle("active", x === b));
      renderQuestList();
    });
    document.getElementById("radar-list").addEventListener("click", handleNoticeClick);
    document.getElementById("btn-add-quest").addEventListener("click", () => openQuestModal(null));
    const ql = document.getElementById("quest-list");
    ql.addEventListener("click", (e) => {
      const row = e.target.closest(".quest-row");
      if (!row) return;
      const q = state.quests.find((x) => x.id === row.dataset.id);
      if (!q) return;
      if (e.target.closest("[data-action='toggle']")) {
        q.done = !q.done;
        q.progress = q.done ? 100 : q.progress === 100 ? 50 : q.progress;
        saveState();
        renderAll();
        if (q.done) { playChime("done"); spawnExp("+20 EXP"); showToast("完成得漂亮！"); }
        else playChime("close");
      } else if (e.target.closest("[data-action='edit']")) openQuestModal(q);
    });
    ql.addEventListener("input", (e) => {
      if (e.target.dataset.action !== "slide") return;
      const row = e.target.closest(".quest-row");
      const q = state.quests.find((x) => x.id === row.dataset.id);
      if (!q) return;
      const v = Number(e.target.value);
      q.progress = v; q.done = v >= 100;
      row.querySelector(".pct-txt").textContent = `${v}%`;
      row.classList.toggle("done", q.done);
    });
    ql.addEventListener("change", (e) => {
      if (e.target.dataset.action !== "slide") return;
      saveState(); renderTopAndHome();
      if (Number(e.target.value) >= 100) { playChime("done"); spawnExp("+20 EXP"); }
    });

    // 资产
    document.getElementById("btn-add-asset").addEventListener("click", () => openAssetModal(null));
    document.getElementById("asset-list").addEventListener("click", (e) => {
      const r = e.target.closest(".asset-item");
      if (!r) return;
      const a = state.assets.find((x) => x.id === r.dataset.id);
      if (a) openAssetModal(a);
    });

    // 日记随手记
    const ni = document.getElementById("note-input");
    const sn = () => {
      const t = ni.value.trim();
      if (!t) return;
      const ts = D.nowTimestamp();
      state.changelog.unshift({ id: uid("log"), date: ts.split(" ")[0], timestamp: ts, type: "note", title: "随手记", summary: t, diffs: [] });
      ni.value = "";
      saveState();
      renderDiary();
      playChime("save");
      showToast("已记下这一刻");
    };
    document.getElementById("btn-save-note").addEventListener("click", sn);
    ni.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); sn(); } });

    // 模块
    document.getElementById("btn-add-module").addEventListener("click", () => openModuleModal(null));
    document.getElementById("modules-grid").addEventListener("click", (e) => {
      const c = e.target.closest(".equip-card");
      if (!c) return;
      const m = state.modules.find((x) => x.id === c.dataset.id);
      if (m) openModuleModal(m);
    });
    document.getElementById("module-presets").addEventListener("click", (e) => {
      const b = e.target.closest("[data-preset]");
      if (!b) return;
      const pr = window.MODULE_PRESETS[b.dataset.preset];
      if (!pr) return;
      const f = document.getElementById("form-module");
      f.title.value = pr.title; f.icon.value = pr.icon; f.summary.value = pr.summary;
      f.metric1.value = pr.metric1; f.metric2.value = pr.metric2;
      f.delta.value = pr.delta || ""; f.upcomingTitle.value = pr.upcomingTitle || "";
    });

    // 设置项
    document.getElementById("action-edit-profile").addEventListener("click", openProfileModal);
    document.getElementById("action-replay-onboarding").addEventListener("click", () => {
      inDashboard = false;
      stopBgm();
      openOnboarding();
    });
    document.getElementById("action-export").addEventListener("click", () => {
      const b = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const u = URL.createObjectURL(b);
      const a = document.createElement("a");
      a.href = u; a.download = `optivibe-save-${D.todayStr()}.json`; a.click();
      URL.revokeObjectURL(u);
      showToast("存档已导出");
    });
    document.getElementById("action-import").addEventListener("click", () => document.getElementById("import-file").click());
    document.getElementById("import-file").addEventListener("change", (e) => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const p = JSON.parse(String(r.result));
          if (!p.profile) return showToast("存档格式不对");
          state = p; saveState(); renderAll(); showToast("存档已读取");
        } catch { showToast("读取失败"); }
      };
      r.readAsText(f); e.target.value = "";
    });
    document.getElementById("action-reset").addEventListener("click", () => {
      state = window.createDefaultState();
      saveState(); renderAll(); openOnboarding();
      showToast("已清空，重新开始");
    });
    document.getElementById("btn-copy-ai").addEventListener("click", async () => {
      const t = document.getElementById("ai-context-output").value;
      try { await navigator.clipboard.writeText(t); }
      catch { const ta = document.getElementById("ai-context-output"); ta.select(); document.execCommand("copy"); }
      playChime("save"); showToast("卷轴已复制");
    });

    // 表单提交
    document.getElementById("form-profile").addEventListener("submit", (e) => {
      e.preventDefault(); const f = e.target;
      const dob = getDobValue("pf");
      if (!dob) { showToast("请选好出生年 / 月 / 日"); return; }
      state.profile = {
        ...state.profile,
        name: f.name.value.trim(),
        avatarId: pfAvatarId,
        birthday: dob,
        height: Number(f.height.value),
        weight: Number(f.weight.value),
        motto: f.motto.value.trim(),
      };
      saveState(); closeModal("modal-profile"); renderAll(); playChime("save"); showToast("档案已保存");
    });
    document.getElementById("form-quest").addEventListener("submit", (e) => {
      e.preventDefault(); const f = e.target;
      const pr = Math.max(0, Math.min(100, Number(f.progress.value) || 0));
      const pl = { id: f.id.value || uid("q"), title: f.title.value.trim(), tier: f.tier.value, dueDate: f.dueDate.value || "", progress: pr, done: pr >= 100, assetImpact: Number(f.assetImpact.value) || 0, tag: f.tag.value.trim() };
      const i = state.quests.findIndex((x) => x.id === pl.id);
      if (i >= 0) state.quests[i] = pl; else state.quests.unshift(pl);
      saveState(); closeModal("modal-quest"); renderAll(); playChime("save"); showToast(i >= 0 ? "委托已更新" : "已添加委托");
    });
    document.getElementById("btn-delete-quest").addEventListener("click", () => {
      const id = document.getElementById("form-quest").id.value;
      state.quests = state.quests.filter((x) => x.id !== id);
      saveState(); closeModal("modal-quest"); renderAll(); playChime("delete"); showToast("已丢弃委托");
    });
    document.getElementById("form-asset").addEventListener("submit", (e) => {
      e.preventDefault(); const f = e.target;
      const pl = { id: f.id.value || uid("a"), name: f.name.value.trim(), category: f.category.value, amount: Math.max(0, Number(f.amount.value) || 0) };
      const i = state.assets.findIndex((x) => x.id === pl.id);
      if (i >= 0) state.assets[i] = pl; else state.assets.push(pl);
      saveState(); closeModal("modal-asset"); renderAll(); playChime("save"); showToast("资产已更新");
    });
    document.getElementById("btn-delete-asset").addEventListener("click", () => {
      const id = document.getElementById("form-asset").id.value;
      state.assets = state.assets.filter((x) => x.id !== id);
      saveState(); closeModal("modal-asset"); renderAll(); playChime("delete"); showToast("已删除资产");
    });
    document.getElementById("form-module").addEventListener("submit", (e) => {
      e.preventDefault(); const f = e.target;
      const metrics = [parseMetric(f.metric1.value), parseMetric(f.metric2.value)].filter(Boolean);
      const upcoming = f.upcomingDate.value && f.upcomingTitle.value.trim() ? [{ title: f.upcomingTitle.value.trim(), date: f.upcomingDate.value }] : [];
      const pl = { id: f.id.value || uid("m"), title: f.title.value.trim(), icon: f.icon.value || "spark", summary: f.summary.value.trim(), metrics, delta: f.delta.value.trim(), upcoming };
      const i = state.modules.findIndex((x) => x.id === pl.id);
      if (i >= 0) state.modules[i] = pl; else state.modules.push(pl);
      saveState(); closeModal("modal-module"); renderAll(); playChime("save"); showToast(i >= 0 ? "模块已更新" : "新模块已装上");
    });
    document.getElementById("btn-delete-module").addEventListener("click", () => {
      const id = document.getElementById("form-module").id.value;
      state.modules = state.modules.filter((x) => x.id !== id);
      saveState(); closeModal("modal-module"); renderAll(); playChime("delete"); showToast("已卸下模块");
    });
    document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => closeModal(b.dataset.close)));
    document.querySelectorAll(".modal-backdrop").forEach((bd) => bd.addEventListener("click", (e) => { if (e.target === bd) closeModal(bd.id); }));
  }

  hydrateIcons();
  bindEvents();
  renderAll();
  startLiveClocks();
  // 每次打开先展示极简封面
  document.getElementById("cover-overlay").hidden = false;
})();
