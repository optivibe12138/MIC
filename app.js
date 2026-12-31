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
    cash: "微信 / 支付宝",
    other: "银行卡",
    invest: "存款 / 理财",
    lend: "借出",
    debt: "信用卡 / 待还",
    loan: "借款",
  };
  const VOL_GAIN = { low: 0.42, mid: 0.78, high: 1.05 };

  let state = loadState();
  let radarRange = "14";
  let questFilter = "all";
  let daysFilter = "all";
  let daysSearch = "";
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
        // 深度平滑粉红滤波 + 大幅降幅，消除所有按键与背景音的混响底噪
        b0 = 0.997 * b0 + white * 0.025;
        b1 = 0.985 * b1 + white * 0.026;
        b2 = 0.945 * b2 + white * 0.018;
        const env = Math.pow(1 - i / len, decay);
        data[i] = (b0 + b1 + b2) * env * 0.11;
      }
    }
    return impulse;
  }

  function getAudioBus() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
      const hpf = audioCtx.createBiquadFilter();
      hpf.type = "highpass";
      hpf.frequency.value = 82; // 全局降噪：滤除发闷发轰的超低频底噪，保留原本音质
      hpf.Q.value = 0.3;

      const lpf = audioCtx.createBiquadFilter();
      lpf.type = "lowpass";
      lpf.frequency.value = 1220;
      lpf.Q.value = 0.3;

      const dry = audioCtx.createGain();
      dry.gain.value = 0.88;

      const reverb = audioCtx.createConvolver();
      reverb.buffer = createRoomImpulse(audioCtx, 1.35, 2.8);
      const wet = audioCtx.createGain();
      wet.gain.value = 0.2;
      reverbNode = reverb;

      const comp = audioCtx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.ratio.value = 1.9;

      masterGainNode = audioCtx.createGain();
      masterGainNode.gain.value = VOL_GAIN[state.soundVolume] || VOL_GAIN.mid;

      // 背景轻音乐独立降噪通道（柔和混响发送，音量适中清晰但不嘈杂）
      bgmFilterNode = audioCtx.createBiquadFilter();
      bgmFilterNode.type = "lowpass";
      bgmFilterNode.frequency.value = 920;
      bgmFilterNode.Q.value = 0.25;
      bgmGainNode = audioCtx.createGain();
      bgmGainNode.gain.value = 0.0001;
      const bgmRevSend = audioCtx.createGain();
      bgmRevSend.gain.value = 0.14;

      bgmFilterNode.connect(bgmGainNode);
      bgmGainNode.connect(bgmRevSend);
      bgmRevSend.connect(reverb);
      bgmGainNode.connect(hpf);

      lpf.connect(dry);
      lpf.connect(reverb);
      reverb.connect(wet);
      dry.connect(hpf);
      wet.connect(hpf);
      hpf.connect(comp);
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
      } else if (type === "tile") {
        // 首页 4 张功能卡片各自专属舒缓音效
        if (detail === "assets") {
          warmTone(392.0, 0, 0.28, 0.3, 0.024);
          warmTone(523.25, 0.14, 0.38, 0.26, 0.028);
        } else if (detail === "diary") {
          warmTone(329.63, 0, 0.34, 0.32, 0.026);
          warmTone(440.0, 0.15, 0.36, 0.22, 0.032);
        } else if (detail === "quests") {
          warmTone(440.0, 0, 0.22, 0.32, 0.018);
        } else if (detail === "sleepStart") {
          warmTone(349.23, 0, 0.42, 0.28, 0.032);
          warmTone(261.63, 0.16, 0.56, 0.26, 0.036);
        } else if (detail === "sleepWake") {
          warmTone(261.63, 0, 0.32, 0.28, 0.028);
          warmTone(349.23, 0.14, 0.38, 0.28, 0.028);
          warmTone(440.0, 0.28, 0.52, 0.26, 0.032);
        } else {
          warmTone(392.0, 0, 0.28, 0.3, 0.024);
        }
      } else if (type === "mood") {
        // 四种心情各自专属情绪乐句，对应人物表情变化
        if (detail === "smile") {
          warmTone(440.0, 0, 0.2, 0.36, 0.018);
          warmTone(523.25, 0.075, 0.22, 0.36, 0.018);
          warmTone(659.25, 0.15, 0.34, 0.36, 0.022);
        } else if (detail === "calm") {
          warmTone(349.23, 0, 0.42, 0.34, 0.032);
          warmTone(523.25, 0.14, 0.56, 0.3, 0.036);
        } else if (detail === "tired") {
          warmTone(392.0, 0, 0.28, 0.3, 0.028);
          warmTone(329.63, 0.11, 0.32, 0.28, 0.03);
          warmTone(293.66, 0.22, 0.46, 0.26, 0.034);
        } else {
          // lazy：懒洋洋舒缓双落
          warmTone(440.0, 0, 0.34, 0.28, 0.03);
          warmTone(349.23, 0.15, 0.48, 0.28, 0.034);
        }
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
        // 保留原节奏与音调，仅做高频柔化（避免刺耳毛刺）
        const endLpf = audioCtx.createBiquadFilter();
        endLpf.type = "lowpass";
        endLpf.frequency.value = 780;
        endLpf.Q.value = 0.22;
        endLpf.connect(bus);

        const pedalTone = (freq, start, dur, vol) => {
          const osc = audioCtx.createOscillator();
          const osc2 = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = "sine";
          osc2.type = "sine";
          osc.frequency.setValueAtTime(freq, now + start);
          osc2.frequency.setValueAtTime(freq, now + start);
          osc2.detune.setValueAtTime(1.8, now + start);
          g.gain.setValueAtTime(0.0001, now + start);
          g.gain.linearRampToValueAtTime(vol, now + start + 0.24);
          g.gain.exponentialRampToValueAtTime(0.0008, now + start + dur);
          osc.connect(g);
          osc2.connect(g);
          g.connect(endLpf);
          osc.start(now + start);
          osc2.start(now + start);
          osc.stop(now + start + dur + 0.08);
          osc2.stop(now + start + dur + 0.08);
        };
        const sacredChime = (freq, start, dur, vol) => {
          const a = audioCtx.createOscillator();
          const b = audioCtx.createOscillator();
          const h = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          const hg = audioCtx.createGain();
          a.type = "sine"; b.type = "sine"; h.type = "sine";
          a.frequency.setValueAtTime(freq, now + start);
          b.frequency.setValueAtTime(freq, now + start);
          b.detune.setValueAtTime(-1.4, now + start);
          h.frequency.setValueAtTime(freq * 2, now + start);
          hg.gain.setValueAtTime(0.025, now + start); // 压低泛音，消除高频刺耳感
          hg.gain.exponentialRampToValueAtTime(0.002, now + start + dur * 0.45);
          g.gain.setValueAtTime(0.0001, now + start);
          g.gain.linearRampToValueAtTime(vol, now + start + 0.075);
          g.gain.exponentialRampToValueAtTime(0.0008, now + start + dur);
          a.connect(g); b.connect(g); h.connect(hg); hg.connect(g); g.connect(endLpf);
          a.start(now + start); b.start(now + start); h.start(now + start);
          a.stop(now + start + dur + 0.08);
          b.stop(now + start + dur + 0.08);
          h.stop(now + start + dur + 0.08);
        };
        pedalTone(174.61, 0.0, 2.7, 0.22);    // F3
        pedalTone(261.63, 0.04, 2.6, 0.14);   // C4
        sacredChime(349.23, 0.08, 2.2, 0.18); // F4
        sacredChime(523.25, 0.26, 2.3, 0.15); // C5
        sacredChime(659.25, 0.44, 2.4, 0.105); // E5（高频收敛）
        sacredChime(880.0,  0.64, 2.6, 0.055); // A5（柔和点亮不刺耳）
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
      g.gain.linearRampToValueAtTime(0.115 / chord.pad.length + 0.02, now + 1.8);
      g.gain.linearRampToValueAtTime(0.088 / chord.pad.length + 0.015, now + 4.4);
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
        g.gain.linearRampToValueAtTime(0.105 * volScale, nt + 0.055);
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
    if (!state.sound || state.bgm === false || !inDashboard || document.hidden || window.OptivibeNewYear?.isOpen?.()) return;
    const bus = getAudioBus();
    if (!bus || !bgmGainNode) return;
    const isNight = document.documentElement.getAttribute("data-theme") === "clay-night";
    if (bgmFilterNode) bgmFilterNode.frequency.setTargetAtTime(isNight ? 740 : 920, audioCtx.currentTime, 0.4);
    const now = audioCtx.currentTime;
    bgmGainNode.gain.cancelScheduledValues(now);
    bgmGainNode.gain.setValueAtTime(Math.max(0.0001, bgmGainNode.gain.value), now);
    bgmGainNode.gain.linearRampToValueAtTime(isNight ? 0.82 : 1.05, now + 1.6);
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
    return sign ? (n > 0 ? `+¥${abs}` : n < 0 ? `-¥${abs}` : "¥0") : n < 0 ? `-¥${abs}` : `¥${abs}`;
  };

  function fmtSleepDuration(mins) {
    const m = Math.max(0, Math.round(Number(mins) || 0));
    const h = Math.floor(m / 60);
    const rem = m % 60;
    if (h <= 0) return `${rem} 分钟`;
    return `${h} 小时 ${String(rem).padStart(2, "0")} 分`;
  }

  function fmtClockElapsed(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function getSleepCycleSuggestions() {
    const now = Date.now() + 15 * 60000; // 15 分钟入睡缓冲
    const fmt = (ms) => {
      const d = new Date(ms);
      return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    };
    return `现在睡，建议醒来：${fmt(now + 4 * 90 * 60000)}（4 周期） · ${fmt(now + 5 * 90 * 60000)}（5 周期）`;
  }

  function calcAssets() {
    let cash = 0, invest = 0, other = 0, lend = 0, debt = 0;
    for (const a of state.assets) {
      const v = Number(a.amount) || 0;
      if (a.category === "cash") cash += v;
      else if (a.category === "invest") invest += v;
      else if (a.category === "other") other += v;
      else if (a.category === "lend") lend += v;
      else if (a.category === "debt" || a.category === "loan") debt += v;
    }
    const gross = cash + invest + other + lend;
    return { cash, invest, other, lend, debt, gross, net: gross - debt };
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
  function populateDobYearMonth(prefix, dayMode = "countdown") {
    const yEl = document.getElementById(`${prefix}-dob-year`);
    const mEl = document.getElementById(`${prefix}-dob-month`);
    const dEl = document.getElementById(`${prefix}-dob-day`);
    if (!yEl || !mEl || !dEl) return;

    const nowY = new Date().getFullYear();
    let years;
    if (prefix === "q") {
      years = Array.from({ length: 6 }, (_, i) => nowY + i);
    } else if (prefix === "day") {
      // 始终从当年开始：倒计时往未来排，纪念日往过去排，方便上下滑动
      years = dayMode === "anniversary"
        ? Array.from({ length: nowY - 1949 }, (_, i) => nowY - i)
        : Array.from({ length: 20 }, (_, i) => nowY + i);
    } else {
      years = Array.from({ length: nowY - 1939 }, (_, i) => nowY - i);
    }
    yEl.innerHTML = `<option value="">年</option>` + years.map((y) => {
      return `<option value="${y}">${y} 年</option>`;
    }).join("");
    mEl.innerHTML = `<option value="">月</option>` + Array.from({ length: 12 }, (_, i) => {
      const m = i + 1;
      return `<option value="${String(m).padStart(2, "0")}">${m} 月</option>`;
    }).join("");
    updateDobDays(prefix);
    [yEl, mEl, dEl].forEach(syncClaySelect);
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
      [yEl, mEl, dEl].forEach(syncClaySelect);
      return;
    }
    const [y, m, d] = dateStr.split("-");
    yEl.value = y;
    mEl.value = m;
    updateDobDays(prefix);
    dEl.value = d;
    [yEl, mEl, dEl].forEach(syncClaySelect);
  }

  /* ==========================================================
     同画风暖陶自定义下拉组件（彻底替代手机原生系统弹窗）
     ========================================================== */
  function syncClaySelect(sel) {
    if (!sel || !sel.parentElement || !sel.parentElement.classList.contains("clay-select")) return;
    const wrap = sel.parentElement;
    const trigger = wrap.querySelector(".clay-select-trigger");
    const menu = wrap.querySelector(".clay-select-menu");
    if (!trigger || !menu) return;
    const opts = Array.from(sel.options);
    const activeOpt = opts.find((o) => o.value === sel.value) || opts[0];
    trigger.querySelector(".cs-label").textContent = activeOpt ? activeOpt.textContent : "--";
    menu.innerHTML = opts.map((o) =>
      `<button type="button" class="clay-select-opt ${o.value === sel.value ? "active" : ""}" data-cs-val="${esc(o.value)}"><span>${esc(o.textContent)}</span>${o.value === sel.value ? "<span>✓</span>" : ""}</button>`
    ).join("");
  }

  function initClaySelects() {
    const selectors = [
      "#init-bal-cat",
      "#asset-cat-select",
      "#tx-account-select",
      ".dob-selects select",
      ".sleep-dt-row select",
    ];
    document.querySelectorAll(selectors.join(",")).forEach((sel) => {
      if (sel.parentElement?.classList.contains("clay-select")) {
        syncClaySelect(sel);
        return;
      }
      const wrap = document.createElement("div");
      wrap.className = "clay-select";
      sel.parentNode.insertBefore(wrap, sel);
      wrap.appendChild(sel);
      sel.classList.add("clay-select-native");
      sel.setAttribute("tabindex", "-1");

      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "clay-select-trigger";
      trigger.innerHTML = `<span class="cs-label"></span><span class="cs-arrow">▾</span>`;
      wrap.appendChild(trigger);

      const menu = document.createElement("div");
      menu.className = "clay-select-menu";
      wrap.appendChild(menu);

      syncClaySelect(sel);

      trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        const wasOpen = wrap.classList.contains("open");
        document.querySelectorAll(".clay-select.open").forEach((el) => el.classList.remove("open"));
        if (!wasOpen) {
          syncClaySelect(sel);
          wrap.classList.add("open");
          const activeBtn = menu.querySelector(".clay-select-opt.active");
          if (activeBtn) activeBtn.scrollIntoView({ block: "nearest" });
          playChime("open");
        } else {
          playChime("close");
        }
      });

      menu.addEventListener("click", (e) => {
        const opt = e.target.closest("[data-cs-val]");
        if (!opt) return;
        e.stopPropagation();
        sel.value = opt.dataset.csVal;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        syncClaySelect(sel);
        wrap.classList.remove("open");
        playChime("tap");
      });

      sel.addEventListener("change", () => syncClaySelect(sel));
    });

    document.addEventListener("click", () => {
      document.querySelectorAll(".clay-select.open").forEach((el) => el.classList.remove("open"));
    });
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
      if (mainSlot) mainSlot.innerHTML = P.avatar(68, "smile", Number(selectedId) || 0);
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
    populateDobYearMonth("q");
    populateDobYearMonth("day");
    populateSleepTimeSelects();
    renderAvatarChoices("ob-avatar-picker", 0, 54);
    renderAvatarChoices("pf-avatar-picker", 0, 52);
  }

  function parseHHMM(s) {
    const m = String(s || "").match(/^(\d{2}):(\d{2})$/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  }

  function getAutoThemeByTime() {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    if (window.OptivibeWeather) {
      const st = window.OptivibeWeather.loadStore();
      if (st && st.data) {
        const rise = parseHHMM(st.data.sunrise);
        const set = parseHHMM(st.data.sunset);
        if (rise !== null && set !== null) {
          // 真实日落后再延后 15 分钟入夜（保留黄昏过渡），日出前 15 分钟渐亮
          return mins >= set + 15 || mins < rise - 15 ? "clay-night" : "clay";
        }
      }
    }
    return mins >= 19 * 60 || mins < 6 * 60 + 30 ? "clay-night" : "clay";
  }

  function applyTheme(notifyIfAutoNight = false) {
    const mode = state.themeMode || "auto";
    const prevTheme = document.documentElement.getAttribute("data-theme");
    const t = mode === "auto" ? getAutoThemeByTime() : (mode === "clay-night" ? "clay-night" : "clay");
    state.theme = t;
    document.documentElement.setAttribute("data-theme", t);
    document.getElementById("theme-ico").textContent = t === "clay-night" ? "☀" : "☾";
    const mt = document.querySelector('meta[name="theme-color"]');
    if (mt) mt.setAttribute("content", t === "clay-night" ? "#2d221d" : "#f7f0e4");
    const ms = document.querySelector('meta[name="color-scheme"]');
    if (ms) ms.setAttribute("content", t === "clay-night" ? "dark" : "light");
    document.getElementById("camp-bg").innerHTML = P.campScene(t);
    document.getElementById("btn-sound").classList.toggle("muted", !state.sound);
    document.querySelectorAll("#volume-seg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.vol === (state.soundVolume || "mid"));
    });
    document.querySelectorAll("#bgm-seg button").forEach((b) => {
      const isOn = state.bgm !== false;
      b.classList.toggle("active", b.dataset.bgm === (isOn ? "on" : "off"));
    });
    document.querySelectorAll("#theme-mode-seg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.themeMode === mode);
    });
    // 夜间模式自动让背景音更柔和一些
    if (bgmGainNode && bgmFilterNode && audioCtx && bgmActive) {
      const isNight = t === "clay-night";
      bgmFilterNode.frequency.setTargetAtTime(isNight ? 740 : 920, audioCtx.currentTime, 0.5);
      bgmGainNode.gain.setTargetAtTime(isNight ? 0.82 : 1.05, audioCtx.currentTime, 0.6);
    }
    if (notifyIfAutoNight && mode === "auto" && prevTheme && prevTheme !== t) {
      showToast(t === "clay-night" ? "夜深了，已切换为陶土夜灯" : "天亮了，已切回暖陶米白");
    }
  }

  function syncNewYearReplayEntry() {
    const btn = document.getElementById("action-newyear-2027");
    if (!btn) return;
    btn.hidden = !Boolean(window.OptivibeNewYear?.isReplayUnlocked?.());
  }

  function switchTab(tab, silent = false) {
    if (tab === "settings" || tab === "workshop") syncNewYearReplayEntry();
    document.querySelectorAll(".view").forEach((v) => {
      v.hidden = v.dataset.tab !== tab;
      v.classList.toggle("active", v.dataset.tab === tab);
    });
    document.querySelectorAll(".nav-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tab);
    });
    document.getElementById("app-views").scrollTop = 0;
    if (!silent) playChime("nav", tab);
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
      const headerClock = document.getElementById("header-live-clock");
      if (headerClock) headerClock.textContent = tPart;
      if (state.sleepStartAt) {
        const elapsedMs = Math.max(0, Date.now() - state.sleepStartAt);
        const mins = Math.floor(elapsedMs / 60000);
        const sv = document.getElementById("sleep-main-val");
        if (sv) sv.textContent = mins < 60 ? `${mins} 分钟` : fmtSleepDuration(mins);
        const stEl = document.getElementById("sleep-hero-timer");
        if (stEl) stEl.textContent = `已睡 ${fmtClockElapsed(elapsedMs)}`;
      }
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

    const ftb = document.getElementById("first-tip-bar");
    if (ftb) ftb.hidden = !state.onboarded || Boolean(state.firstTipDismissed);

    const mood = MOODS[state.mood] ? state.mood : "smile";
    const avatarLook = state.profile.look || (P.AVATAR_PRESETS ? P.AVATAR_PRESETS[Number(state.profile.avatarId) || 0] : null);
    document.getElementById("camp-avatar").innerHTML = P.customAvatar ? P.customAvatar(54, mood, avatarLook) : P.avatar(54, mood, state.profile.avatarId || 0);
    document.querySelectorAll("#mood-btns .mood-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.mood === mood);
    });

    const notices = collectNotices();
    const urgent = notices[0];
    const who = state.profile.name || "你";
    const dayHit = getTopDayReminder();
    const sleepMsg = getHomeSleepBubbleMessage(mood);
    let text = `${D.greetingPeriod()}，${who}！${pickMoodReply(mood)}`;
    if (urgent && urgent.days <= 3) {
      const when = urgent.days < 0 ? `逾期 ${Math.abs(urgent.days)} 天` : urgent.days === 0 ? "就是今天" : `还有 ${urgent.days} 天`;
      const g = urgent.assetImpact < 0 ? `，备好 ${fmtG(Math.abs(urgent.assetImpact))}` : "";
      text = `${D.greetingPeriod()}！${who}，「${urgent.title}」${when}${g}～`;
    } else if (dayHit) {
      const { item, ev } = dayHit;
      if (ev.milestone.level === "today") {
        text = `${D.greetingPeriod()}！${who}，今天是「${item.title}」（${ev.milestone.text}）～`;
      } else if (ev.milestone.level === "milestone") {
        text = `${D.greetingPeriod()}！${who}，「${item.title}」已经 ${ev.milestone.text} 啦～`;
      } else {
        text = `${D.greetingPeriod()}！${who}，距「${item.title}」${ev.milestone.text}～`;
      }
    } else if (sleepMsg) {
      text = `${D.greetingPeriod()}，${who}！${sleepMsg}`;
    }
    document.getElementById("speech-speaker").textContent = MOODS[mood].label;
    document.getElementById("speech-text").textContent = text;

    // 钱袋卡（直观显示净资产 / 总资产 / 待还）
    const hasAssets = state.assets.length > 0;
    const { gross, debt, net } = calcAssets();
    const prev = getPrevSnapshot();
    const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const txs = state.transactions || [];
    const finToday = D.todayStr();
    const mPrefix = finToday.slice(0, 7);
    const weekStart = isoOffset(-6);
    const sumScope = (list) => {
      let inc = 0, exp = 0;
      list.forEach((t) => {
        if (t.type === "income") inc += Number(t.amount) || 0;
        else exp += Number(t.amount) || 0;
      });
      return { inc, exp, bal: inc - exp };
    };
    const dayS = sumScope(txs.filter((t) => t.date === finToday));
    const weekS = sumScope(txs.filter((t) => (t.date || "") >= weekStart));
    const monthS = sumScope(txs.filter((t) => (t.date || "").startsWith(mPrefix)));
    const fmtSigned = (v) => (v > 0 ? `+¥${v.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}` : v < 0 ? `-¥${Math.abs(v).toLocaleString("zh-CN", { maximumFractionDigits: 2 })}` : "¥0");
    setText("asset-net-value", fmtSigned(monthS.bal));
    setText("asset-summary-foot", `今日 ${dayS.exp > 0 ? `-¥${dayS.exp.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}` : "¥0"} · 本周 ${weekS.exp > 0 ? `-¥${weekS.exp.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}` : "¥0"}`);
    const pill = document.getElementById("asset-delta-pill");
    if (pill) {
      pill.className = monthS.bal > 0 ? "delta-chip up" : monthS.bal < 0 ? "delta-chip down" : "delta-chip neutral";
      pill.textContent = "本月";
    }

    // 碎碎念卡（零刻意文案）
    const pureNotes = (state.changelog || []).filter((l) => l.type === "note" && !l.system);
    const latestNote = pureNotes[0];
    setText("diary-count-badge", `${pureNotes.length} 条`);
    setText("home-diary-latest", latestNote ? (latestNote.tag ? `#${latestNote.tag}` : "已记下") : "暂无记录");
    setText("home-diary-foot", latestNote ? latestNote.summary : "");

    // 今日待办卡（联动今天 + 提前提醒窗口内即将到期的待办）
    const todayStr = D.todayStr();
    const todayTodos = state.quests.filter((q) => (q.dueDate || todayStr) === todayStr);
    const upcomingRemind = state.quests.filter((q) => {
      if (q.done || !q.dueDate || q.dueDate <= todayStr) return false;
      const days = D.daysFromToday(q.dueDate);
      return days !== null && days > 0 && days <= Number(q.remindDays || 0);
    });
    const tot = todayTodos.length;
    const done = todayTodos.filter((q) => q.done).length;
    const avg = tot > 0 ? Math.round((done / tot) * 100) : 0;
    const left = tot - done;
    setText("progress-ratio", `${done} / ${tot}`);
    const pBar = document.getElementById("progress-bar-fill");
    if (pBar) pBar.style.width = `${avg}%`;
    setText("progress-tier-hint", upcomingRemind.length > 0 ? `${upcomingRemind.length} 即将` : tot === 0 ? "清闲" : left > 0 ? `剩 ${left}` : "完成");
    if (upcomingRemind[0]) {
      const d = D.daysFromToday(upcomingRemind[0].dueDate);
      setText("progress-foot", `${d === 1 ? "明天" : d + "天后"}：${upcomingRemind[0].title}`);
    } else {
      setText("progress-foot", tot === 0 ? "今天暂无安排" : `已完成 ${avg}%`);
    }

    // 睡眠卡（完整中文单位）
    const sleepTile = document.getElementById("tile-sleep");
    const sleepBadge = document.getElementById("sleep-state-badge");
    if (sleepTile) sleepTile.classList.toggle("sleeping", Boolean(state.sleepStartAt));
    if (state.sleepStartAt) {
      const mins = Math.max(0, Math.floor((Date.now() - state.sleepStartAt) / 60000));
      const st = new Date(state.sleepStartAt);
      const hhmm = `${String(st.getHours()).padStart(2, "0")}:${String(st.getMinutes()).padStart(2, "0")}`;
      if (sleepBadge) { sleepBadge.className = "badge-tag warn"; sleepBadge.textContent = "睡眠中"; }
      setText("sleep-main-val", mins < 60 ? `${mins} 分钟` : fmtSleepDuration(mins));
      setText("sleep-sub-foot", `始于 ${hhmm} · 醒来再点`);
    } else {
      const last = (state.sleepLogs || [])[0];
      if (sleepBadge) { sleepBadge.className = "badge-tag ok"; sleepBadge.textContent = last ? "已记" : "清醒"; }
      setText("sleep-main-val", last ? fmtSleepDuration(last.mins) : "--");
      setText("sleep-sub-foot", last ? `上次醒于 ${last.wakeTime}` : "睡前点一下开始");
    }

    // 起点时间戳
    setText("home-since-note", state.startedAt ? `始于 ${state.startedAt}` : "");
    setText("diary-since-sub", state.startedAt ? `始于 ${state.startedAt}` : "");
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
    const el = document.getElementById("radar-list");
    if (!el) return;
    let items = collectNotices();
    if (radarRange !== "all") items = items.filter((i) => i.days <= Number(radarRange));
    el.innerHTML = items.length
      ? items.map(noticeHtml).join("")
      : `<div class="empty-tip">这里还空着。</div>`;
  }

  let selectedTodoDate = D.todayStr();
  let financePeriod = "day";
  let txType = "expense";
  let txCat = "餐饮";
  let quickTodoRemind = 0;
  const EXP_CATS = ["餐饮", "日用", "交通", "购物", "娱乐", "其他"];
  const INC_CATS = ["工资", "兼职", "礼金", "退款", "其他"];
  function renderTxCategoryChips() {
    const wrap = document.getElementById("tx-cat-chips");
    if (!wrap) return;
    const list = txType === "income" ? INC_CATS : EXP_CATS;
    if (!list.includes(txCat)) txCat = list[0];
    wrap.innerHTML = list.map((c) => `<button type="button" class="chip ${c === txCat ? "active" : ""}" data-cat="${c}">${c}</button>`).join("");
  }
  let noteTag = "随记";

  function isoOffset(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function renderWeekStrip() {
    const strip = document.getElementById("todo-week-strip");
    if (!strip) return;
    const wkNames = ["日", "一", "二", "三", "四", "五", "六"];
    const today = D.todayStr();
    const cells = [];
    for (let i = 0; i < 7; i++) {
      const dateStr = isoOffset(i);
      const d = new Date(dateStr + "T00:00:00");
      const hasTodo = state.quests.some((q) => !q.done && (q.dueDate || today) === dateStr);
      const active = selectedTodoDate === dateStr;
      cells.push(`<button type="button" class="week-day-btn ${active ? "active" : ""} ${hasTodo ? "has-todo" : ""}" data-todo-date="${dateStr}"><span class="wd-lbl">${i === 0 ? "今" : wkNames[d.getDay()]}</span><span class="wd-num">${d.getDate()}</span><span class="wd-dot"></span></button>`);
    }
    strip.innerHTML = cells.join("");
    const sub = document.getElementById("todo-date-sub");
    if (sub) sub.textContent = selectedTodoDate === today ? `今天 · ${D.formatShort(selectedTodoDate)}` : D.formatShort(selectedTodoDate);
  }

  function renderQuestList() {
    renderWeekStrip();
    const el = document.getElementById("quest-list");
    if (!el) return;
    const today = D.todayStr();
    const renderRow = (q, isOverdue = false) => {
      const remTxt = Number(q.remindDays) > 0 ? `<span class="todo-rem-badge">提前${q.remindDays}天</span>` : "";
      const subParts = [];
      if (isOverdue) subParts.push(`原定 ${D.formatShort(q.dueDate)}`);
      if (q.tag) subParts.push(q.tag);
      const meta = subParts.length ? `<div class="quest-sub">${esc(subParts.join(" · "))}</div>` : "";
      const moveBtn = isOverdue ? `<button type="button" class="todo-move-btn" data-action="move-today">移到今天</button>` : "";
      return `<div class="quest-row ${q.done ? "done" : ""}" data-id="${esc(q.id)}"><div class="quest-top"><button type="button" class="px-check ${q.done ? "checked" : ""}" data-action="toggle" aria-label="完成">${q.done ? "✓" : ""}</button><div class="quest-name-wrap" data-action="edit"><div class="quest-name">${esc(q.title)}${remTxt}</div>${meta}</div>${moveBtn}<button type="button" class="mini-del-btn" data-action="del" aria-label="删除">×</button></div></div>`;
    };

    const overdue = selectedTodoDate === today
      ? state.quests.filter((q) => !q.done && (q.dueDate || today) < today)
      : [];
    const list = state.quests
      .filter((q) => (q.dueDate || today) === selectedTodoDate)
      .sort((a, b) => (a.done === b.done ? 0 : a.done ? 1 : -1));

    const parts = [];
    if (overdue.length) {
      parts.push(`<div class="todo-overdue-head"><span>逾期未完成（${overdue.length}）</span></div>`);
      parts.push(overdue.map((q) => renderRow(q, true)).join(""));
    }
    if (list.length) {
      parts.push(list.map((q) => renderRow(q, false)).join(""));
    } else if (!overdue.length) {
      parts.push(`<div class="empty-tip">${selectedTodoDate === today ? "今天还没安排" : "这一天目前空着"}</div>`);
    }
    el.innerHTML = parts.join("");
  }

  function renderFinanceOverview() {
    const barsEl = document.getElementById("finance-bars");
    const catEl = document.getElementById("finance-cat-breakdown");
    if (!barsEl || !catEl) return;
    const txs = state.transactions || [];
    const today = D.todayStr();

    // 柱状图（本周 7 天 / 本月近 4 周）
    const buckets = [];
    if (financePeriod === "week") {
      for (let i = 6; i >= 0; i--) {
        const key = isoOffset(-i);
        const d = new Date(key + "T00:00:00");
        const dayTx = txs.filter((t) => t.date === key);
        buckets.push({
          lbl: `${d.getDate()}`,
          exp: dayTx.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount || 0), 0),
          inc: dayTx.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount || 0), 0),
        });
      }
    } else {
      const mPrefix = today.slice(0, 7);
      for (let w = 0; w < 4; w++) {
        const lo = w * 7 + 1, hi = w === 3 ? 31 : (w + 1) * 7;
        const wTx = txs.filter((t) => {
          if (!(t.date || "").startsWith(mPrefix)) return false;
          const day = Number(t.date.slice(8, 10));
          return day >= lo && day <= hi;
        });
        buckets.push({
          lbl: `第${w + 1}周`,
          exp: wTx.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount || 0), 0),
          inc: wTx.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount || 0), 0),
        });
      }
    }
    const maxV = Math.max(100, ...buckets.map((b) => Math.max(b.exp, b.inc)));
    barsEl.innerHTML = buckets.map((b) => {
      const eh = b.exp ? Math.max(4, Math.round((b.exp / maxV) * 56)) : 2;
      const ih = b.inc ? Math.max(4, Math.round((b.inc / maxV) * 56)) : 2;
      return `<div class="fin-col"><div class="fin-pair"><div class="fin-bar inc" style="height:${ih}px" title="收入 ¥${b.inc}"></div><div class="fin-bar exp" style="height:${eh}px" title="支出 ¥${b.exp}"></div></div><span class="fin-lbl">${b.lbl}</span></div>`;
    }).join("");

    // 支出分类占比
    const scopeTx = financePeriod === "week"
      ? txs.filter((t) => t.date >= isoOffset(-6) && t.type === "expense")
      : txs.filter((t) => (t.date || "").startsWith(today.slice(0, 7)) && t.type === "expense");
    const totalExp = scopeTx.reduce((s, t) => s + Number(t.amount || 0), 0);
    const byCat = {};
    scopeTx.forEach((t) => { byCat[t.category || "其他"] = (byCat[t.category || "其他"] || 0) + Number(t.amount || 0); });
    const rows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    catEl.innerHTML = rows.length
      ? rows.map(([cat, v]) => `<div class="cat-row"><span>${esc(cat)}</span><div class="cat-track"><div class="cat-fill" style="width:${Math.round((v / Math.max(1, totalExp)) * 100)}%"></div></div><span class="cat-val">¥${v.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}</span></div>`).join("")
      : `<div class="empty-tip" style="padding:8px 0;">这个时段还没有支出记录</div>`;
  }

  let selectedDiaryDate = "";
  let diaryTagFilter = "all";

  function renderAssets() {
    const txs = state.transactions || [];
    const todayStr = D.todayStr();
    const yesterdayStr = isoOffset(-1);
    const weekStart = isoOffset(-6);
    const mPrefix = todayStr.slice(0, 7);

    const inPeriod = (t) => {
      const d = t.date || "";
      if (financePeriod === "day") return d === todayStr;
      if (financePeriod === "week") return d >= weekStart;
      return d.startsWith(mPrefix);
    };
    const scope = txs.filter(inPeriod);
    let pIn = 0, pOut = 0;
    scope.forEach((t) => {
      if (t.type === "income") pIn += Number(t.amount) || 0;
      else pOut += Number(t.amount) || 0;
    });
    const bal = pIn - pOut;
    const pLbl = financePeriod === "day" ? "今日结余" : financePeriod === "week" ? "本周结余" : "本月结余";
    const fmtSigned = (v) => (v > 0 ? `+¥${v.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}` : v < 0 ? `-¥${Math.abs(v).toLocaleString("zh-CN", { maximumFractionDigits: 2 })}` : "¥0");

    const setEl = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setEl("finance-hero-lbl", pLbl);
    setEl("asset-hero-net", fmtSigned(bal));
    const hd = document.getElementById("asset-hero-delta");
    if (hd) {
      hd.className = bal > 0 ? "delta-chip up" : bal < 0 ? "delta-chip down" : "delta-chip neutral";
      hd.textContent = `${scope.length} 笔`;
    }
    setEl("month-income", `¥${pIn.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}`);
    setEl("month-expense", `¥${pOut.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}`);

    // 轻量分类占比条（仅支出）
    const catEl = document.getElementById("finance-cat-breakdown");
    if (catEl) {
      const byCat = {};
      scope.filter((t) => t.type === "expense").forEach((t) => {
        byCat[t.category || "其他"] = (byCat[t.category || "其他"] || 0) + (Number(t.amount) || 0);
      });
      const rows = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 4);
      catEl.innerHTML = rows.length
        ? rows.map(([cat, v]) => `<div class="cat-row"><span>${esc(cat)}</span><div class="cat-track"><div class="cat-fill" style="width:${Math.round((v / Math.max(1, pOut)) * 100)}%"></div></div><span class="cat-val">¥${v.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}</span></div>`).join("")
        : "";
    }

    // 按天分组流水明细
    const tl = document.getElementById("tx-list");
    if (!tl) return;
    if (!txs.length) {
      tl.innerHTML = "";
      return;
    }
    const groups = new Map();
    txs.slice(0, 60).forEach((t) => {
      const key = t.date || todayStr;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(t);
    });
    tl.innerHTML = Array.from(groups.entries()).map(([dateKey, items]) => {
      const dLabel = dateKey === todayStr ? "今天" : dateKey === yesterdayStr ? "昨天" : D.formatShort(dateKey);
      const dayOut = items.filter((t) => t.type === "expense").reduce((s, t) => s + (Number(t.amount) || 0), 0);
      const dayIn = items.filter((t) => t.type === "income").reduce((s, t) => s + (Number(t.amount) || 0), 0);
      const sumTxt = [dayOut > 0 ? `-¥${dayOut.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}` : "", dayIn > 0 ? `+¥${dayIn.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}` : ""].filter(Boolean).join(" · ");
      const rowsHtml = items.map((t) => {
        const subParts = [];
        if (t.note) subParts.push(t.note);
        if (t.timestamp) subParts.push((t.timestamp.split(" ")[1] || "").slice(0, 5));
        return `<div class="tx-item" data-tx-id="${esc(t.id)}"><div class="tx-item-main"><span class="tx-item-title">${esc(t.category || "收支")}</span><span class="tx-item-meta">${esc(subParts.filter(Boolean).join(" · "))}</span></div><div style="display:flex;align-items:center;gap:6px;"><span class="tx-item-val ${t.type}">${t.type === "income" ? "+¥" : "-¥"}${Number(t.amount || 0).toLocaleString("zh-CN", { maximumFractionDigits: 2 })}</span><button type="button" class="mini-del-btn" data-tx-del="${esc(t.id)}" aria-label="删除">×</button></div></div>`;
      }).join("");
      return `<div class="tx-day-group"><div class="tx-day-head"><span>${esc(dLabel)}</span><span>${esc(sumTxt)}</span></div>${rowsHtml}</div>`;
    }).join("");
  }

  function renderDiary() {
    const el = document.getElementById("changelog-list");
    const pxEl = document.getElementById("diary-pixels");
    const hintEl = document.getElementById("diary-filter-hint");
    const allNotes = (state.changelog || []).filter((l) => l.type === "note" && !l.system);

    if (pxEl) {
      const cells = [];
      for (let i = 27; i >= 0; i--) {
        const key = isoOffset(-i);
        const match = allNotes.find((n) => n.date === key);
        const cls = match ? `filled tag-${match.tag || "随记"}` : "";
        const sel = selectedDiaryDate === key ? "selected" : "";
        cells.push(`<button type="button" class="px-day-cell ${cls} ${sel}" data-px-date="${key}" title="${key}" aria-label="${key}"></button>`);
      }
      pxEl.innerHTML = cells.join("");
    }
    if (hintEl) {
      hintEl.textContent = selectedDiaryDate ? D.formatShort(selectedDiaryDate) : diaryTagFilter === "all" ? "全部" : `#${diaryTagFilter}`;
    }

    if (!el) return;
    const notes = allNotes.filter((l) => {
      if (selectedDiaryDate && l.date !== selectedDiaryDate) return false;
      if (diaryTagFilter !== "all" && (l.tag || "随记") !== diaryTagFilter) return false;
      return true;
    });
    el.innerHTML = notes.length
      ? notes.map((l) => `<div class="diary-entry note" data-note-id="${esc(l.id)}"><div class="diary-head"><span>${l.tag ? `<span class="note-tag-pill">#${esc(l.tag)}</span>` : ""}<span>${esc(l.timestamp || D.formatShort(l.date))}</span></span><button type="button" class="mini-del-btn" data-note-del="${esc(l.id)}" aria-label="删除">×</button></div><div class="diary-text">${esc(l.summary)}</div></div>`).join("")
      : `<div class="empty-tip">暂无记录</div>`;
  }

  function populateSleepTimeSelects() {
    const dayOpts = [];
    for (let i = 0; i >= -6; i--) {
      const ds = isoOffset(i);
      const d = new Date(ds + "T00:00:00");
      const md = `${d.getMonth() + 1}/${d.getDate()}`;
      const lbl = i === 0 ? `今天 ${md}` : i === -1 ? `昨天 ${md}` : i === -2 ? `前天 ${md}` : md;
      dayOpts.push(`<option value="${ds}">${lbl}</option>`);
    }
    const dHtml = dayOpts.join("");
    const hOpts = Array.from({ length: 24 }, (_, i) => {
      const v = String(i).padStart(2, "0");
      return `<option value="${v}">${v}</option>`;
    }).join("");
    const mOpts = Array.from({ length: 12 }, (_, i) => {
      const v = String(i * 5).padStart(2, "0");
      return `<option value="${v}">${v}</option>`;
    }).join("");
    ["sleep-start-d", "sleep-end-d"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) { el.innerHTML = dHtml; syncClaySelect(el); }
    });
    ["sleep-start-h", "sleep-end-h"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) { el.innerHTML = hOpts; syncClaySelect(el); }
    });
    ["sleep-start-m", "sleep-end-m"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) { el.innerHTML = mOpts; syncClaySelect(el); }
    });
  }

  function calcSleepManualRange() {
    const sd = document.getElementById("sleep-start-d")?.value || isoOffset(-1);
    const sh = Number(document.getElementById("sleep-start-h")?.value ?? 23);
    const sm = Number(document.getElementById("sleep-start-m")?.value ?? 30);
    const ed = document.getElementById("sleep-end-d")?.value || isoOffset(0);
    const eh = Number(document.getElementById("sleep-end-h")?.value ?? 7);
    const em = Number(document.getElementById("sleep-end-m")?.value ?? 30);
    const [sy, smon, sday] = sd.split("-").map(Number);
    const [ey, emon, eday] = ed.split("-").map(Number);
    const startDate = new Date(sy, smon - 1, sday, sh, sm, 0, 0);
    const endDate = new Date(ey, emon - 1, eday, eh, em, 0, 0);
    const mins = Math.round((endDate.getTime() - startDate.getTime()) / 60000);
    const fmtHM = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    return {
      startAt: startDate.getTime(),
      endAt: endDate.getTime(),
      mins,
      wakeDateStr: ed,
      wakeTime: fmtHM(endDate),
    };
  }

  function updateSleepCalcBar() {
    const bar = document.getElementById("sleep-calc-bar");
    if (!bar) return;
    const r = calcSleepManualRange();
    if (r.mins <= 0) {
      bar.classList.add("is-warn");
      bar.textContent = "醒来时间要晚于入睡时间";
    } else if (r.mins > 1440) {
      bar.classList.add("is-warn");
      bar.textContent = "单次睡眠不能超过 24 小时";
    } else {
      bar.classList.remove("is-warn");
      const h = Math.floor(r.mins / 60);
      const m = r.mins % 60;
      bar.textContent = h <= 0 ? `共 ${m} 分钟` : m === 0 ? `共 ${h} 小时` : `共 ${h} 小时 ${m} 分钟`;
    }
  }

  function setSleepSelectVal(id, val) {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = val;
    syncClaySelect(el);
  }

  const MOOD_POOLS = {
    smile: [
      "风清气朗，今天适合去做点喜欢的事。",
      "心情亮堂堂的，想到什么就放心去试试吧。",
      "状态挺在线的，顺手把小愿望往前推一点。",
      "今天看着很有干劲，别忘了也留点开心给自己。",
    ],
    calm: [
      "慢一点也没关系，此刻刚刚好。",
      "不急不躁的一天，按自己的步调走就行。",
      "安稳就很珍贵，深呼吸一下再继续吧。",
      "像一杯温水一样舒服，今天挺让人安心的。",
    ],
    tired: [
      "歇一会儿吧，热茶和好眠都留给你。",
      "有点累的时候不用硬撑，把脚步放轻一点。",
      "今天已经够努力了，给自己松松绑吧。",
      "哪怕只发呆十分钟，也是很正经的充电。",
    ],
    lazy: [
      "发会儿呆也挺好，日子不用总是赶路。",
      "允许自己今天松松垮垮的，什么都不想也没关系。",
      "放空模式已开启，难得清闲就好好享受。",
      "今天适合躺平晒太阳，天不会塌下来的。",
    ],
  };

  function pickMoodReply(mood) {
    const pool = MOOD_POOLS[mood] || MOOD_POOLS.smile;
    const seed = new Date().getHours() + (state.moodClicks || 0);
    return pool[seed % pool.length];
  }

  function getHomeSleepBubbleMessage(mood) {
    const logs = (state.sleepLogs || []).filter((r) => r.kind !== "nap");
    if (!logs.length) return null;
    const today = D.todayStr();
    const yest = isoOffset(-1);

    const dayTotal = (ds) => logs.filter((r) => r.date === ds).reduce((s, r) => s + (r.mins || 0), 0);
    const tMins = dayTotal(today);
    const yMins = dayTotal(yest);

    // 1. 突发睡得很不好（今天 < 5h）或连续 2 晚没睡够（< 6h）：按当前心情给不同关怀
    if ((tMins > 0 && tMins < 300) || (tMins > 0 && yMins > 0 && tMins < 360 && yMins < 360)) {
      const byMood = {
        smile: "昨晚没太睡好，但看你精气神还行～记得多喝水，今晚早点歇。",
        calm: "睡眠有点欠账啦，今天就放慢一点，让自己松一口气。",
        tired: "没睡够确实容易累，今天别太勉强自己，能歇就歇一会儿。",
        lazy: "睡少的时候就别跟自己较劲了，慢慢摸会儿鱼，今晚早点睡。",
      };
      return byMood[mood] || byMood.calm;
    }

    // 2. 连续 2 晚偏久（≥ 10h）
    if (tMins >= 600 && yMins >= 600) {
      const byMood = {
        smile: "连着两晚睡得满满当当，是不是把攒的觉都补回来了？",
        calm: "连着睡得挺久，喝杯温水慢慢醒神，节奏很稳。",
        tired: "连着两晚睡这么久还是有点乏的话，记得多通风、晒晒太阳。",
        lazy: "这觉补得挺彻底，今天慢慢启动就好。",
      };
      return byMood[mood] || byMood.calm;
    }

    // 3. 今天睡得扎实（7.5h–9h）：四个心情各一句不同的鼓励
    if (tMins >= 450 && tMins <= 540) {
      const byMood = {
        smile: "昨晚睡得真扎实！电量满格，今天可以轻快地去做喜欢的事。",
        calm: "睡饱的一天特别踏实，慢慢来，按自己的节奏就好。",
        tired: "昨晚睡得其实不错，如果还是有点乏，中午也歇一小会儿吧。",
        lazy: "好觉都睡到位了，今天允许自己松松垮垮地待一会儿。",
      };
      return byMood[mood] || byMood.smile;
    }

    return null;
  }

  function renderSleepView() {
    const statusEl = document.getElementById("sleep-hero-status");
    const timerEl = document.getElementById("sleep-hero-timer");
    const btnEl = document.getElementById("btn-sleep-toggle");
    const napBtn = document.getElementById("btn-sleep-nap");
    const logs = state.sleepLogs || [];

    if (state.sleepStartAt) {
      const isNap = state.sleepMode === "nap";
      const elapsedMs = Math.max(0, Date.now() - state.sleepStartAt);
      const st = new Date(state.sleepStartAt);
      const hhmm = `${String(st.getHours()).padStart(2, "0")}:${String(st.getMinutes()).padStart(2, "0")}`;
      if (statusEl) statusEl.textContent = `${isNap ? "午睡中" : "睡眠中"} · 始于 ${hhmm}`;
      if (timerEl) {
        timerEl.hidden = false;
        timerEl.textContent = `已睡 ${fmtClockElapsed(elapsedMs)}`;
      }
      if (btnEl) btnEl.textContent = isNap ? "醒了，结束午睡" : "早安，结束记录";
      if (napBtn) napBtn.hidden = true;
    } else {
      if (statusEl) statusEl.textContent = "此刻清醒中";
      if (timerEl) timerEl.hidden = true;
      if (btnEl) btnEl.textContent = "晚安，开始记录";
      if (napBtn) napBtn.hidden = false;
    }

    // 近 7 天柱状图（主睡眠独立统计均值，午睡单独计数不拉低平均睡眠时长）
    const barsEl = document.getElementById("sleep-bars");
    const avgEl = document.getElementById("sleep-avg-badge");
    const statsEl = document.getElementById("sleep-stats-row");
    const mainLogs = logs.filter((r) => r.kind !== "nap");
    const recentMain = mainLogs.slice(0, 7);
    const recentNaps = logs.filter((r) => r.kind === "nap" && r.date >= isoOffset(-6));
    const avgMins = recentMain.length ? Math.round(recentMain.reduce((s, r) => s + (r.mins || 0), 0) / recentMain.length) : 0;
    if (avgEl) avgEl.textContent = avgMins ? `平均 ${fmtSleepDuration(avgMins)}` : "暂无";
    const sSub = document.getElementById("sleep-avg-sub");
    if (sSub) {
      const napPart = recentNaps.length ? ` · 午睡 ${recentNaps.length} 次` : "";
      sSub.textContent = avgMins ? `近 7 天平均 ${fmtSleepDuration(avgMins)}${napPart}` : (recentNaps.length ? `近 7 天午睡 ${recentNaps.length} 次` : "");
    }
    if (statsEl) {
      if (recentMain.length) {
        const mx = Math.max(...recentMain.map((r) => r.mins || 0));
        const mn = Math.min(...recentMain.map((r) => r.mins || 0));
        const napTxt = recentNaps.length ? `<span>午睡 ${recentNaps.length} 次</span>` : "";
        statsEl.innerHTML = `<span>最长 ${fmtSleepDuration(mx)}</span><span>最短 ${fmtSleepDuration(mn)}</span>${napTxt}`;
      } else if (recentNaps.length) {
        statsEl.innerHTML = `<span>近 7 天午睡 ${recentNaps.length} 次</span>`;
      } else {
        statsEl.innerHTML = `<span>记录满 1 晚后自动统计</span>`;
      }
    }
    if (barsEl) {
      const days = [];
      for (let i = 6; i >= 0; i--) {
        const key = isoOffset(-i);
        const d = new Date(key + "T00:00:00");
        const mins = mainLogs.filter((r) => r.date === key).reduce((s, r) => s + (r.mins || 0), 0);
        days.push({ label: `${d.getMonth() + 1}/${d.getDate()}`, mins });
      }
      const maxM = Math.max(540, ...days.map((d) => d.mins));
      barsEl.innerHTML = days.map((d) => {
        const pct = d.mins ? Math.max(10, Math.round((d.mins / maxM) * 76)) : 4;
        return `<div class="sleep-bar-col"><div class="sleep-bar-fill ${d.mins ? "" : "empty"}" style="height:${pct}px"></div><span class="sleep-bar-lbl">${d.label}</span></div>`;
      }).join("");
    }

    const listEl = document.getElementById("sleep-log-list");
    if (listEl) listEl.innerHTML = logs.length
      ? logs.slice(0, 20).map((r, idx) => {
          const st = new Date(r.startAt);
          const sTime = `${String(st.getHours()).padStart(2, "0")}:${String(st.getMinutes()).padStart(2, "0")}`;
          const kindTag = r.kind === "nap" ? `<span class="sleep-kind-pill">午睡</span>` : "";
          const qTag = r.quality ? `<span class="sleep-q-pill">${esc(r.quality)}</span>` : "";
          return `<div class="sleep-log-item"><div class="sleep-log-main"><span class="sleep-log-dur">${fmtSleepDuration(r.mins)}${kindTag}${qTag}</span><span class="sleep-log-meta">${esc(r.date)} · ${sTime} → ${esc(r.wakeTime)}</span></div><button type="button" class="mini-del-btn" data-sleep-del="${idx}" aria-label="删除">×</button></div>`;
        }).join("")
      : `<div class="empty-tip">今晚睡前点一下「晚安」，中午也能点「午睡」小憩一下。</div>`;
  }

  let activeGameCtrl = null;
  let activeGameId = null;

  function stopActiveGame() {
    if (activeGameCtrl) {
      activeGameCtrl.stop();
      activeGameCtrl = null;
    }
    const mask = document.getElementById("game-over-mask");
    if (mask) mask.hidden = true;
  }

  function renderWorkshopUI() {
    const installed = Boolean(state.gameHouseInstalled);
    const seen = Boolean(state.seenGameHousePromo);
    const promo = document.getElementById("workshop-promo-bar");
    const dot = document.getElementById("nav-workshop-dot");
    const homeCard = document.getElementById("home-game-card");
    const installBtn = document.getElementById("btn-install-gamehouse");
    if (promo) promo.hidden = installed || seen;
    if (dot) dot.hidden = installed || seen;
    if (homeCard) homeCard.hidden = !installed;
    if (installBtn) {
      installBtn.textContent = installed ? "已装上 ✓" : "装上";
      installBtn.classList.toggle("px-btn-cream", installed);
      installBtn.classList.toggle("px-btn-clay", !installed);
    }
    if (window.OptivibeGames) {
      ["stack", "run"].forEach((gid) => {
        const el = document.getElementById(`best-${gid}`);
        if (el) el.textContent = `最高 ${window.OptivibeGames.getBest(gid)}`;
      });
      const dex = window.OptivibeGames.loadFishDex();
      const fishCount = Object.keys(dex.caught || {}).length;
      const totalSpecies = window.OptivibeGames.FISH_SPECIES.length;
      const bf = document.getElementById("best-fish");
      if (bf) bf.textContent = `${fishCount} / ${totalSpecies}`;
      const bagN = window.OptivibeGames.fishBagCount(dex);
      const rod = window.OptivibeGames.getRodInfo(dex);
      const dBag = document.getElementById("fish-dock-bag");
      const dRod = document.getElementById("fish-dock-rod");
      const dDex = document.getElementById("fish-dock-dex");
      const dDot = document.getElementById("fish-shop-dot");
      if (dBag) dBag.textContent = `${bagN} 条`;
      if (dRod) dRod.textContent = rod.name;
      if (dDex) dDex.textContent = `${fishCount} / ${totalSpecies}`;
      if (dDot) {
        const canBuy = window.OptivibeGames.RODS.some((r) => !dex.ownedRods.includes(r.id) && dex.coins >= r.price);
        dDot.hidden = !canBuy;
      }
      if (activeGameId === "fish") {
        const scNow = document.getElementById("game-score-now");
        const scBest = document.getElementById("game-score-best");
        if (scNow) scNow.textContent = `${dex.coins}`;
        if (scBest) scBest.textContent = `${fishCount}/${totalSpecies}`;
      }
    }
  }

  let activeFishPanelTab = "bag";
  function renderFishPanel(tab = activeFishPanelTab) {
    if (!window.OptivibeGames) return;
    activeFishPanelTab = tab;
    const G = window.OptivibeGames;
    const dex = G.loadFishDex();
    const caughtN = Object.keys(dex.caught || {}).length;
    const totalSp = G.FISH_SPECIES.length;
    const sh = G.shellSvg ? G.shellSvg(12) : "";

    const sub = document.getElementById("fish-dex-sub");
    if (sub) sub.innerHTML = `${sh} ${dex.coins} 贝壳 · 图鉴 ${caughtN} / ${totalSp} · 累计 ${dex.total || 0} 条`;

    document.querySelectorAll("#fish-panel-seg [data-fish-panel]").forEach((b) => {
      b.classList.toggle("active", b.dataset.fishPanel === tab);
    });
    const bagPane = document.getElementById("fish-panel-bag");
    const shopPane = document.getElementById("fish-panel-shop");
    const dexPane = document.getElementById("fish-panel-dex");
    if (bagPane) bagPane.hidden = tab !== "bag";
    if (shopPane) shopPane.hidden = tab !== "shop";
    if (dexPane) dexPane.hidden = tab !== "dex";

    // 1. 鱼篓卖鱼（贝壳币）
    const bagList = document.getElementById("fish-bag-list");
    const sellAllBtn = document.getElementById("btn-sell-all-fish");
    const entries = Object.entries(dex.bag || {}).filter(([, c]) => c > 0);
    if (bagList) {
      if (!entries.length) {
        bagList.innerHTML = `<div class="empty-tip">鱼篓还是空的，先去水面钓几条吧。</div>`;
      } else {
        bagList.innerHTML = entries.map(([id, cnt]) => {
          const sp = G.fishById(id);
          return `<div class="fish-shop-row"><div class="fish-shop-ico">${G.fishSvg(sp, 38, false)}</div><div class="fish-shop-copy"><strong>${esc(sp.name)} ×${cnt}</strong><span>${esc(sp.rarity)} · 单价 ${sp.price} 贝壳</span></div><button type="button" class="px-btn px-btn-clay px-btn-sm" data-sell-fish="${esc(sp.id)}">卖 ${sp.price * cnt}</button></div>`;
        }).join("");
      }
    }
    if (sellAllBtn) {
      const totalVal = entries.reduce((s, [id, cnt]) => s + G.fishById(id).price * cnt, 0);
      sellAllBtn.disabled = !entries.length;
      sellAllBtn.textContent = entries.length ? `全部卖出（+${totalVal} 贝壳）` : "鱼篓为空";
    }

    // 2. 渔具铺（贝壳币）
    const shopList = document.getElementById("fish-shop-list");
    if (shopList) {
      shopList.innerHTML = G.RODS.map((r) => {
        const owned = dex.ownedRods.includes(r.id);
        const equipped = dex.equippedRod === r.id;
        const canBuy = dex.coins >= r.price;
        const btnTxt = equipped ? "使用中" : owned ? "换上" : `${r.price} 贝壳`;
        const btnCls = equipped ? "px-btn-cream" : owned ? "px-btn-sage" : canBuy ? "px-btn-clay" : "px-btn-cream";
        return `<div class="fish-shop-row ${equipped ? "active" : ""}"><div class="fish-shop-ico">${G.rodSvg(r, 30)}</div><div class="fish-shop-copy"><strong>${esc(r.name)}</strong><span>${esc(r.desc)}</span></div><button type="button" class="px-btn ${btnCls} px-btn-sm" data-rod-id="${esc(r.id)}" ${equipped ? "disabled" : ""}>${btnTxt}</button></div>`;
      }).join("");
    }

    // 3. 展览馆（10 种独立像素鱼剪影与图鉴）
    const grid = document.getElementById("fish-dex-grid");
    if (grid) {
      grid.innerHTML = G.FISH_SPECIES.map((sp) => {
        const rec = (dex.caught || {})[sp.id];
        const ok = Boolean(rec);
        return `<div class="fish-dex-item ${ok ? "caught" : ""}">${G.fishSvg(sp, 44, !ok)}<strong>${ok ? esc(sp.name) : "???"}</strong><span class="fish-rarity">${esc(sp.rarity)} · ${sp.price} 贝壳</span><span>${ok ? `最大 ${rec.maxCm}cm · ${rec.count} 条` : "未发现"}</span></div>`;
      }).join("");
    }
  }

  function renderModules() {
    renderWorkshopUI();
    const grid = document.getElementById("modules-grid");
    if (!grid) return;
    if (state.gameHouseInstalled) {
      grid.innerHTML = `<article class="px-card equip-card" data-open-gamehouse="1"><div class="equip-head"><div class="equip-left"><div class="equip-icon-box">${P.icon("spark", 19)}</div><div class="equip-name">游戏屋</div></div><div style="display:flex;gap:6px;"><button type="button" class="px-btn px-btn-clay px-btn-sm" data-gh-act="open">打开</button><button type="button" class="px-btn px-btn-cream px-btn-sm" data-gh-act="remove">卸下</button></div></div><p class="equip-summary">叠高塔 · 村外跑酷 · 村口垂钓</p></article>`;
    } else {
      grid.innerHTML = `<div class="empty-tip">还没有小屋，点右上角「+ 盖小屋」添加。</div>`;
    }
  }

  /* ---------- 实时天气氛围与温馨微提醒（右上角默认「天气」，点开才按需定位） ---------- */
  function renderWeatherUI() {
    const Wx = window.OptivibeWeather;
    if (!Wx) return;
    const st = Wx.loadStore();
    const isNight = (document.documentElement.dataset.theme || "clay") === "clay-night";
    const activeMood = Wx.getActiveMood(st);
    const tip = Wx.getWarmTip(st, isNight);

    const chipIco = document.getElementById("weather-chip-ico");
    const chipTxt = document.getElementById("weather-chip-txt");
    if (st.data) {
      const m = Wx.codeToMood(st.data.curCode);
      if (chipIco) chipIco.innerHTML = Wx.iconSvg(m.kind, 14);
      if (chipTxt) chipTxt.textContent = `${m.label} ${st.data.temp}°`;
    } else {
      if (chipIco) chipIco.innerHTML = Wx.iconSvg("sun", 14);
      if (chipTxt) chipTxt.textContent = "天气";
    }

    const tipEl = document.getElementById("camp-weather-tip");
    const icoEl = document.getElementById("camp-wx-ico");
    const txtEl = document.getElementById("camp-wx-text");
    if (tipEl) {
      tipEl.hidden = !tip;
      if (icoEl) icoEl.innerHTML = activeMood ? Wx.iconSvg(activeMood.kind, 15) : "";
      if (txtEl) txtEl.textContent = tip;
    }
    Wx.renderSceneCanvas(document.getElementById("camp-bg"), activeMood, isNight, st.data ? (st.data.wind || 0) : 0);

    const sleepCycle = document.getElementById("sleep-cycle-tip");
    if (sleepCycle && activeMood && activeMood.kind === "rain" && isNight && !state.sleepStartAt) {
      sleepCycle.textContent = "窗外有雨，祝你睡得踏实";
    }
  }

  function renderWeatherModal() {
    const Wx = window.OptivibeWeather;
    if (!Wx) return;
    const st = Wx.loadStore();
    const isNight = (document.documentElement.dataset.theme || "clay") === "clay-night";
    const sub = document.getElementById("wx-city-sub");
    const cleanCity = (st.cityName && !Wx.isCoordText(st.cityName)) ? st.cityName : "";
    if (sub) sub.textContent = cleanCity || (st.lat !== null ? "已获取位置，正在解析地名" : "点下方按钮获取当地天气");

    const grid = document.getElementById("wx-summary-grid");
    const metricsRow = document.getElementById("wx-metrics-row");
    const hourlyWrap = document.getElementById("wx-hourly-wrap");

    if (st.data) {
      const d = st.data;
      const curM = Wx.codeToMood(d.curCode);
      const tmrM = Wx.codeToMood(d.tmrCode);
      if (grid) {
        grid.innerHTML = `
          <div class="wx-card">
            <small>今天 · ${esc(curM.label)}</small>
            ${Wx.iconSvg(curM.kind, 24)}
            <strong>${d.temp}°</strong>
            <span>${d.todayMin}° / ${d.todayMax}°</span>
          </div>
          <div class="wx-card">
            <small>明天 · ${esc(tmrM.label)}</small>
            ${Wx.iconSvg(tmrM.kind, 24)}
            <strong>${d.tmrMin}° / ${d.tmrMax}°</strong>
            <span>降水概率 ${d.tmrRainProb || 0}%</span>
          </div>`;
      }
      if (metricsRow) {
        metricsRow.hidden = false;
        metricsRow.innerHTML = `
          <div class="wx-metric-item"><small>体感</small><strong>${d.feelsLike}°</strong></div>
          <div class="wx-metric-item"><small>湿度</small><strong>${d.humidity}%</strong></div>
          <div class="wx-metric-item"><small>风速</small><strong>${d.wind}km/h</strong></div>
          <div class="wx-metric-item"><small>日落</small><strong>${esc(d.sunset || "--:--")}</strong></div>`;
      }
      if (hourlyWrap && Array.isArray(d.hourly) && d.hourly.length) {
        const temps = d.hourly.map((h) => h.temp);
        const minT = Math.min(...temps);
        const span = Math.max(1, Math.max(...temps) - minT);
        hourlyWrap.hidden = false;
        hourlyWrap.innerHTML = d.hourly.map((h) => {
          const hm = Wx.codeToMood(h.code);
          const bh = Math.round(10 + ((h.temp - minT) / span) * 24);
          const pTxt = (h.rainProb >= 20 || hm.kind === "rain" || hm.kind === "snow") ? `${h.rainProb}%` : "";
          return `<div class="wx-hr-col"><span class="wx-hr-temp">${h.temp}°</span><div class="wx-hr-bar-box"><div class="wx-hr-bar" style="height:${bh}px;"></div></div>${Wx.iconSvg(hm.kind, 15)}<span class="wx-hr-prob">${pTxt}</span><span class="wx-hr-lbl">${esc(h.hour)}</span></div>`;
        }).join("");
      }
    } else {
      if (grid) grid.innerHTML = `<div class="wx-card" style="grid-column:1 / -1;"><small>开启当地天气</small><span>点击下方「更新位置」，获取实时气温、湿度与预报</span></div>`;
      if (metricsRow) metricsRow.hidden = true;
      if (hourlyWrap) hourlyWrap.hidden = true;
    }

    const tipBox = document.getElementById("wx-tip-box");
    const tip = Wx.getWarmTip(st, isNight);
    if (tipBox) {
      tipBox.textContent = tip;
      tipBox.hidden = !tip;
    }
    document.querySelectorAll("#wx-enable-seg [data-wx-on]").forEach((b) => {
      b.classList.toggle("active", (b.dataset.wxOn === "1") === st.enabled);
    });
  }

  async function requestGeoAndRefresh(userTriggered = false) {
    const Wx = window.OptivibeWeather;
    if (!Wx || !navigator.geolocation) {
      if (userTriggered) showToast("当前设备不支持定位");
      return;
    }
    if (!window.isSecureContext) {
      if (userTriggered) showToast("需在 HTTPS 或本机地址下才能调用定位");
      return;
    }
    // 提前检测浏览器权限状态：若已被永久拒绝，明确提示去设置里开启
    if (navigator.permissions && typeof navigator.permissions.query === "function") {
      try {
        const perm = await navigator.permissions.query({ name: "geolocation" });
        if (perm.state === "denied") {
          if (userTriggered) showToast("位置权限已被拒绝，请在浏览器地址栏/系统设置中开启");
          return;
        }
      } catch {
        // 部分浏览器不支持 permissions.query("geolocation")，继续直接调用
      }
    }
    if (userTriggered) showToast("正在获取所在位置…");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const cur = Wx.loadStore();
        cur.lat = pos.coords.latitude;
        cur.lon = pos.coords.longitude;
        cur.enabled = true;
        Wx.saveStore(cur);
        const [fresh, name] = await Promise.all([
          Wx.fetchWeather(cur.lat, cur.lon),
          Wx.reverseCity(cur.lat, cur.lon),
        ]);
        if (fresh) { cur.data = fresh; cur.updatedAt = Date.now(); }
        cur.cityName = name && !Wx.isCoordText(name) ? name : "";
        Wx.saveStore(cur);
        if (fresh && (state.themeMode || "auto") === "auto") applyTheme(false);
        renderWeatherUI();
        if (!document.getElementById("modal-weather")?.hidden) renderWeatherModal();
        if (userTriggered) {
          playChime("done");
          showToast(cur.cityName ? `已定位：${cur.cityName}` : "已更新天气，地名稍后自动重试解析");
        }
      },
      (err) => {
        if (!userTriggered) return;
        if (err && err.code === 1) {
          showToast("位置权限未开启，请在浏览器地址栏/系统设置中允许");
        } else if (err && err.code === 3) {
          showToast("定位超时，请检查信号或系统定位开关后重试");
        } else {
          showToast("暂时无法获取位置，请检查系统定位服务是否开启");
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  }

  async function refreshWeather(force = false) {
    const Wx = window.OptivibeWeather;
    if (!Wx) return;
    const st = Wx.loadStore();
    if (!st.enabled || st.lat === null || st.lon === null) {
      renderWeatherUI();
      return;
    }
    const needWeather = force || !st.data || !Array.isArray(st.data.hourly) || st.data.hourly.length < 10 || Date.now() - st.updatedAt >= Wx.CACHE_TTL;
    const needCity = force || !st.cityName || Wx.isCoordText(st.cityName);
    if (!needWeather && !needCity) {
      renderWeatherUI();
      return;
    }
    const [fresh, city] = await Promise.all([
      needWeather ? Wx.fetchWeather(st.lat, st.lon) : Promise.resolve(null),
      needCity ? Wx.reverseCity(st.lat, st.lon) : Promise.resolve(""),
    ]);
    if (fresh) { st.data = fresh; st.updatedAt = Date.now(); }
    if (city && !Wx.isCoordText(city)) st.cityName = city;
    Wx.saveStore(st);
    if (fresh && (state.themeMode || "auto") === "auto") applyTheme(false);
    renderWeatherUI();
    if (!document.getElementById("modal-weather")?.hidden) renderWeatherModal();
  }

  const DEFAULT_HOME_LAYOUT = [
    { id: "tile-assets", label: "钱袋",     hidden: false, wide: false },
    { id: "tile-diary",  label: "碎碎念",   hidden: false, wide: false },
    { id: "tile-quests", label: "今日待办", hidden: false, wide: false },
    { id: "tile-sleep",  label: "睡眠",     hidden: false, wide: false },
  ];
  function getHomeLayout() {
    if (Array.isArray(state.homeLayout) && state.homeLayout.length === 4) return state.homeLayout;
    return DEFAULT_HOME_LAYOUT.map((x) => ({ ...x }));
  }
  function applyHomeLayout() {
    const layout = getHomeLayout();
    layout.forEach((item, idx) => {
      const el = document.getElementById(item.id);
      if (!el) return;
      el.style.order = String(idx);
      el.hidden = Boolean(item.hidden);
      el.classList.toggle("is-wide", Boolean(item.wide));
    });
  }
  function renderLayoutEditor() {
    const box = document.getElementById("layout-editor-list");
    if (!box) return;
    const layout = getHomeLayout();
    box.innerHTML = layout.map((it, idx) => `
      <div class="layout-row" data-lidx="${idx}">
        <span class="layout-name">${esc(it.label)}</span>
        <div class="layout-ctrls">
          <button type="button" class="layout-btn" data-lact="up" ${idx === 0 ? "disabled" : ""}>↑</button>
          <button type="button" class="layout-btn" data-lact="down" ${idx === layout.length - 1 ? "disabled" : ""}>↓</button>
          <button type="button" class="layout-btn ${it.wide ? "active" : ""}" data-lact="wide">宽</button>
          <button type="button" class="layout-btn ${!it.hidden ? "active" : ""}" data-lact="vis">${it.hidden ? "隐藏" : "显示"}</button>
        </div>
      </div>`).join("");
  }

  let pfLook = null;
  function renderWardrobeUI() {
    const prev = document.getElementById("pf-wardrobe-preview");
    if (prev && P.customAvatar) prev.innerHTML = P.customAvatar(52, state.mood || "smile", pfLook);
    document.querySelectorAll("[data-wpart]").forEach((b) => {
      const part = b.dataset.wpart;
      b.classList.toggle("active", Boolean(pfLook && pfLook[part] === b.dataset.wval));
    });
  }

  /* ==========================================================
     日子（倒计时日 & 纪念日 · 首页三层漏斗 + 详情页 + 弹窗 + .ics）
     ========================================================== */
  const DAYS_API = window.LifeOSDays;

  function ensureDaysArray() {
    if (!Array.isArray(state.days)) state.days = [];
    return state.days;
  }

  function getEvaluatedDays() {
    const today = D.todayStr();
    return ensureDaysArray().map((item) => ({
      item,
      ev: DAYS_API ? DAYS_API.evaluate(item, today) : { kind: "anniversary", num: 0, prefix: "已", unit: "天", badge: "纪念", headline: "", subline: "", milestone: null, sortGroup: 1, sortVal: 0 },
    }));
  }

  function getTopDayReminder() {
    const active = getEvaluatedDays().filter((x) => !x.item.archived && x.ev.milestone);
    if (!active.length) return null;
    const rank = { today: 0, urgent: 1, milestone: 2, soon: 3 };
    active.sort((a, b) => (rank[a.ev.milestone.level] ?? 9) - (rank[b.ev.milestone.level] ?? 9));
    return active[0];
  }

  function isItemAnniversary(item) {
    return Boolean(item && (item.asAnniversary || item.originType === "anniversary"));
  }

  let homeDayIdx = 0;
  let homeDayCount = 0;

  function scrollHomeDaysTo(idx) {
    const row = document.getElementById("home-days-row");
    if (!row || homeDayCount <= 1) return;
    homeDayIdx = ((idx % homeDayCount) + homeDayCount) % homeDayCount;
    const targetCard = row.children[homeDayIdx];
    const leftPos = targetCard ? targetCard.offsetLeft : homeDayIdx * (row.clientWidth + 10);
    row.scrollTo({ left: leftPos, behavior: "smooth" });
    document.querySelectorAll("#home-days-dots button").forEach((b, i) => {
      b.classList.toggle("active", i === homeDayIdx);
    });
  }

  function renderHomeDays() {
    const row = document.getElementById("home-days-row");
    const pager = document.getElementById("home-days-pager");
    const dots = document.getElementById("home-days-dots");
    if (!row) return;

    const all = getEvaluatedDays().filter((x) => !x.item.archived);

    // 1. 一条记录都没有时：展示单条票根式空状态
    if (all.length === 0) {
      homeDayCount = 0;
      if (pager) pager.hidden = true;
      row.innerHTML = `
        <button type="button" class="day-banner-card is-empty" data-home-day-list="1">
          <div class="day-flip-left">
            <div class="day-banner-ico">${P.icon("calendar", 20)}</div>
            <div class="day-banner-copy">
              <div class="day-banner-title-line"><strong>日子</strong></div>
              <div class="day-banner-sub">记一个倒计时或纪念日</div>
            </div>
          </div>
          <div class="day-flip-right">
            <span class="day-banner-chevron">›</span>
          </div>
        </button>`;
      return;
    }

    // 2. 严格尊重「置顶到首页」：只有勾选置顶且未过期的条目才出现在首页
    const hitRank = { today: 0, urgent: 1, milestone: 2, soon: 3 };
    const picked = all
      .filter((x) => x.item.pinned && !x.ev.isExpired)
      .sort((a, b) => {
        const ra = a.ev.milestone ? (hitRank[a.ev.milestone.level] ?? 9) : 99;
        const rb = b.ev.milestone ? (hitRank[b.ev.milestone.level] ?? 9) : 99;
        if (ra !== rb) return ra - rb;
        return (isItemAnniversary(a.item) ? 1 : 0) - (isItemAnniversary(b.item) ? 1 : 0);
      });

    // 3. 如果有记录但全都没置顶：显示安静入口，绝不强行把未置顶项塞回首页
    if (picked.length === 0) {
      homeDayCount = 0;
      if (pager) pager.hidden = true;
      row.innerHTML = `
        <button type="button" class="day-banner-card is-empty" data-home-day-list="1">
          <div class="day-flip-left">
            <div class="day-banner-ico">${P.icon("calendar", 20)}</div>
            <div class="day-banner-copy">
              <div class="day-banner-title-line"><strong>日子</strong><span class="day-widget-tag">${all.length} 件</span></div>
              <div class="day-banner-sub">点开查看全部 · 勾选「置顶」会出现在这里</div>
            </div>
          </div>
          <div class="day-flip-right">
            <span class="day-banner-chevron">›</span>
          </div>
        </button>`;
      return;
    }

    homeDayCount = picked.length;
    if (homeDayIdx >= homeDayCount) homeDayIdx = 0;

    row.innerHTML = picked.map(({ item, ev }) => {
      const isAnni = isItemAnniversary(item);
      const isHit = Boolean(ev.milestone);
      const cls = [
        "day-banner-card",
        isAnni ? "is-anni" : "",
        isHit && (ev.milestone.level === "today" || ev.milestone.level === "urgent") ? "is-urgent" : "",
      ].filter(Boolean).join(" ");

      const enLabel = isAnni ? "MEMORY" : "DEADLINE";
      const showSpecialTag = isHit && !ev.isToday;
      const tagHtml = showSpecialTag
        ? `<span class="day-widget-tag is-hit">${esc(ev.milestone.text)}</span>`
        : "";

      const dateDisplay = String(item.date || "").replace(/-/g, ".");

      const flipHtml = ev.isToday
        ? `<div class="day-flip-row"><span class="day-flip-tile is-today-tile">就在今天</span></div>`
        : `<div class="day-flip-row"><span class="day-flip-affix">${esc(ev.prefix)}</span><span class="day-flip-tile">${ev.num}</span><span class="day-flip-affix">${esc(ev.unit)}</span></div>`;

      return `
        <button type="button" class="${cls}" data-home-day-id="${esc(item.id)}">
          <div class="day-flip-left">
            <div class="day-banner-ico">${P.icon(item.icon || (isAnni ? "heart" : "ticket"), 20)}</div>
            <div class="day-banner-copy">
              <div class="day-tag-line">
                <span class="day-en-tag">${enLabel}</span>
                ${tagHtml}
              </div>
              <div class="day-banner-title-line">
                <strong>${esc(item.title)}</strong>
              </div>
              <div class="day-banner-sub">${esc(dateDisplay)}</div>
            </div>
          </div>
          <div class="day-flip-right">
            ${flipHtml}
            <span class="day-banner-chevron">›</span>
          </div>
        </button>`;
    }).join("");

    if (pager && dots) {
      if (picked.length > 1) {
        pager.hidden = false;
        dots.innerHTML = picked
          .map((_, i) => `<button type="button" data-day-dot="${i}" class="${i === homeDayIdx ? "active" : ""}" aria-label="切换到第 ${i + 1} 张"></button>`)
          .join("");
      } else {
        pager.hidden = true;
      }
    }
    row.scrollLeft = homeDayIdx * ((row.clientWidth || 0) + 10);
  }

  function getDayNotes(item) {
    if (!item) return [];
    if (Array.isArray(item.notes) && item.notes.length) return item.notes;
    const legacyText = (item.note || "").trim();
    if (!legacyText) return [];
    const dateStr = String(item.createdAt || "").split(" ")[0] || item.date || D.todayStr();
    return [{ id: "legacy", text: legacyText, date: dateStr, dayLabel: "", at: item.createdAt || "" }];
  }

  function renderDayCardHtml(item, ev) {
    const isAnni = isItemAnniversary(item);
    const isHit = Boolean(ev.milestone);
    const cls = [
      "px-card day-item-card",
      isAnni ? "is-anni" : "",
      ev.isExpired ? "is-expired" : "",
      isHit ? "is-hit" : "",
    ].filter(Boolean).join(" ");
    const pinMark = item.pinned ? `<span class="ico-sm">${P.icon("pin", 12)}</span>` : "";
    const numHtml = ev.isToday
      ? `<div class="day-num-row"><strong class="is-today-txt">就在今天</strong></div>`
      : `<div class="day-num-row"><small>${esc(ev.prefix)}</small><strong>${ev.num}</strong><small>${esc(ev.unit)}</small></div>`;
    const tagHtml = isHit && !ev.isToday
      ? `<span class="day-widget-tag is-hit">${esc(ev.milestone.text)}</span>`
      : (ev.isExpired ? `<span class="day-widget-tag">已结束</span>` : "");
    const notes = getDayNotes(item);
    const latestNote = notes[0];
    const notePreview = latestNote
      ? ` · ${String(latestNote.text || "").replace(/\s+/g, " ").trim()}`
      : "";
    return `
      <button type="button" class="${cls}" data-day-edit="${esc(item.id)}">
        <div class="day-item-ico">${P.icon(item.icon || (isAnni ? "heart" : "ticket"), 20)}</div>
        <div class="day-item-body">
          <div class="day-item-title-row">${pinMark}<strong>${esc(item.title)}</strong></div>
          <div class="day-item-meta">${isAnni ? "起始日期" : "目标日期"} · ${esc(String(item.date || "").replace(/-/g, "."))}${esc(notePreview)}</div>
        </div>
        <div class="day-item-right">
          ${tagHtml}
          ${numHtml}
        </div>
      </button>`;
  }

  function renderDaysView() {
    const wrap = document.getElementById("days-list-wrap");
    const sub = document.getElementById("days-view-sub");
    const searchWrap = document.getElementById("days-search-wrap");
    if (!wrap) return;

    const allRaw = getEvaluatedDays();
    if (searchWrap) searchWrap.hidden = allRaw.length < 10;

    const kw = daysSearch.trim().toLowerCase();
    const filtered = kw
      ? allRaw.filter((x) => (x.item.title || "").toLowerCase().includes(kw))
      : allRaw;

    const activeItems = filtered.filter((x) => !x.item.archived && !x.ev.isExpired);
    // 严格互斥分类：每条记录只会出现在唯一一个分组里，绝不重复！
    const countdowns = activeItems.filter((x) => !isItemAnniversary(x.item)).sort((a, b) => {
      if (Boolean(a.item.pinned) !== Boolean(b.item.pinned)) return a.item.pinned ? -1 : 1;
      return a.ev.sortVal - b.ev.sortVal;
    });
    const annis = activeItems.filter((x) => isItemAnniversary(x.item)).sort((a, b) => {
      if (Boolean(a.item.pinned) !== Boolean(b.item.pinned)) return a.item.pinned ? -1 : 1;
      return (b.ev.num || 0) - (a.ev.num || 0);
    });
    const archivedOrExpired = filtered.filter((x) => x.item.archived || x.ev.isExpired);

    if (sub) {
      sub.textContent = `${countdowns.length} 个倒计时 · ${annis.length} 个纪念日`;
    }

    document.querySelectorAll("#days-filter-chips .chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.dayFilter === daysFilter);
    });

    if (allRaw.length === 0) {
      wrap.innerHTML = `
        <div class="px-card days-empty-card">
          <span class="ico-sm">${P.icon("ticket", 26)}</span>
          <strong>还没有记录任何日子</strong>
          <p>记下期待的演唱会，或某个开始努力的纪念日吧</p>
          <button type="button" class="px-btn px-btn-clay px-btn-sm" data-days-empty-add="1">＋ 记第一个日子</button>
        </div>`;
      return;
    }

    const blocks = [];
    if ((daysFilter === "all" || daysFilter === "countdown") && countdowns.length > 0) {
      blocks.push(`
        <div class="days-group">
          <div class="days-group-head"><span>倒计时</span><span>${countdowns.length} 件</span></div>
          ${countdowns.map((x) => renderDayCardHtml(x.item, x.ev)).join("")}
        </div>`);
    }

    if ((daysFilter === "all" || daysFilter === "anniversary") && annis.length > 0) {
      blocks.push(`
        <div class="days-group">
          <div class="days-group-head"><span>纪念日</span><span>${annis.length} 件</span></div>
          ${annis.map((x) => renderDayCardHtml(x.item, x.ev)).join("")}
        </div>`);
    }

    if (daysFilter === "all" && archivedOrExpired.length > 0) {
      blocks.push(`
        <details class="days-archive-details">
          <summary><span>已结束</span><span>${archivedOrExpired.length} 件 ▾</span></summary>
          <div class="days-group">
            ${archivedOrExpired.map((x) => renderDayCardHtml(x.item, x.ev)).join("")}
          </div>
        </details>`);
    }

    if (!blocks.length) {
      blocks.push(`<div class="px-card days-empty-card"><p>当前筛选下还没有记录</p></div>`);
    }

    wrap.innerHTML = blocks.join("");
  }

  function hydrateDayIconPicker() {
    document.querySelectorAll("#day-icon-picker .day-ico-btn").forEach((btn) => {
      const lbl = btn.dataset.icoLabel || "";
      btn.innerHTML = `${P.icon(btn.dataset.dayIcon, 22)}${lbl ? `<span>${esc(lbl)}</span>` : ""}`;
    });
  }

  function setDayFormType(dayType) {
    const val = dayType === "anniversary" ? "anniversary" : "countdown";
    const inp = document.getElementById("day-type-input");
    if (inp) inp.value = val;
    document.querySelectorAll("#day-type-seg [data-day-type]").forEach((b) => {
      b.classList.toggle("active", b.dataset.dayType === val);
    });
    const seg = document.getElementById("day-type-seg");
    if (seg) seg.classList.toggle("is-anni", val === "anniversary");
    const dateLbl = document.getElementById("day-date-label");
    if (dateLbl) dateLbl.textContent = val === "anniversary" ? "起始日期" : "目标日期";
    populateDobYearMonth("day", val);
    const titleInp = document.getElementById("day-title-input");
    if (titleInp) {
      titleInp.placeholder = val === "anniversary" ? "例如：开始准备考试、在一起" : "例如：看演唱会、去旅行";
    }
    const noteInp = document.getElementById("day-note-input");
    if (noteInp) {
      noteInp.placeholder = val === "anniversary" ? "写下这一天此刻的感受吧…" : "写下此刻的心情，或者期待的事…";
    }
  }

  function setDayFormIcon(icon) {
    const val = icon || "ticket";
    const inp = document.getElementById("day-icon-input");
    if (inp) inp.value = val;
    document.querySelectorAll("#day-icon-picker .day-ico-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.dayIcon === val);
    });
  }

  function setDayFormRepeat(rep) {
    const val = rep || "none";
    const inp = document.getElementById("day-repeat-input");
    if (inp) inp.value = val;
    document.querySelectorAll("#day-repeat-chips .chip").forEach((b) => {
      b.classList.toggle("active", b.dataset.dayRepeat === val);
    });
  }

  function setDayFormInc(inc) {
    const val = inc ? "1" : "0";
    const inp = document.getElementById("day-inc-input");
    if (inp) inp.value = val;
    document.querySelectorAll("#day-mode-chips .chip").forEach((b) => {
      b.classList.toggle("active", b.dataset.dayInc === val);
    });
  }

  function openDayModal(item = null, presetKind = "") {
    const f = document.getElementById("form-day");
    if (!f) return;
    hydrateDayIconPicker();
    const resolvedType = item
      ? (isItemAnniversary(item) ? "anniversary" : "countdown")
      : (presetKind === "anniversary" ? "anniversary" : "countdown");
    document.getElementById("modal-day-title").textContent = item
      ? (resolvedType === "anniversary" ? "编辑纪念日" : "编辑倒计时")
      : "记一个日子";
    f.id.value = item ? item.id : "";
    f.title.value = item ? item.title || "" : "";

    // 已创建的纪念日/倒计时锁定类型，编辑时不可互换
    const seg = document.getElementById("day-type-seg");
    const locked = document.getElementById("day-type-locked");
    const lockedTag = document.getElementById("day-type-locked-tag");
    const lockedLbl = document.getElementById("day-type-locked-lbl");
    if (seg) seg.hidden = Boolean(item);
    if (locked) locked.hidden = !item;
    if (lockedTag) {
      lockedTag.textContent = resolvedType === "anniversary" ? "MEMORY" : "DEADLINE";
      lockedTag.classList.toggle("dd-en-is-anni", resolvedType === "anniversary");
    }
    if (lockedLbl) {
      lockedLbl.textContent = resolvedType === "anniversary" ? "纪念日" : "倒计时";
    }

    setDayFormType(resolvedType);

    const initDate = item ? (item.date || "") : (resolvedType === "anniversary" ? D.todayStr() : "");
    setDobValue("day", initDate);

    const defaultIcon = item ? item.icon : (resolvedType === "anniversary" ? "heart" : "ticket");
    setDayFormIcon(defaultIcon);

    // 感受栏仅在新建时填写；编辑时通过回看弹窗里的「写下的感受」按日期追加新感受
    const noteField = document.getElementById("day-note-field");
    if (noteField) noteField.hidden = Boolean(item);
    const noteEl = document.getElementById("day-note-input");
    if (noteEl) {
      noteEl.value = "";
      noteEl.classList.remove("is-warn");
    }
    const titleEl = document.getElementById("day-title-input");
    if (titleEl) titleEl.classList.remove("is-warn");
    const noteTip = document.getElementById("day-note-tip");
    if (noteTip) noteTip.hidden = true;
    document.getElementById("day-pinned-input").checked = item ? Boolean(item.pinned) : ensureDaysArray().length < 2;

    const delBtn = document.getElementById("btn-day-delete");
    if (delBtn) delBtn.hidden = !item;

    openModal("modal-day");
  }

  let activeDayDetailId = "";

  function renderDayDetailNotes(item) {
    const listEl = document.getElementById("dd-notes-list");
    const cntEl = document.getElementById("dd-notes-count");
    if (!listEl) return;
    const notes = getDayNotes(item);
    if (cntEl) cntEl.textContent = notes.length > 0 ? `${notes.length} 条` : "";
    if (!notes.length) {
      listEl.innerHTML = `<div class="dd-note-item"><p style="color:var(--ink-muted);font-weight:600;">还没有写下感受，在下面记一句吧。</p></div>`;
      return;
    }
    listEl.innerHTML = notes.map((n, idx) => {
      const dateDot = String(n.date || "").replace(/-/g, ".");
      const meta = n.dayLabel ? `${dateDot} · ${n.dayLabel}` : dateDot;
      const canDel = notes.length > 1 || n.id !== "legacy";
      return `
        <div class="dd-note-item">
          <div class="dd-note-item-top">
            <span class="dd-note-item-meta">${esc(meta)}</span>
            ${canDel ? `<button type="button" class="dd-note-del" data-dd-note-del="${idx}" aria-label="删除这条感受">×</button>` : ""}
          </div>
          <p>${esc(n.text)}</p>
        </div>`;
    }).join("");
  }

  function openDayDetailModal(item) {
    if (!item) return;
    activeDayDetailId = item.id;
    const isAnni = isItemAnniversary(item);
    const ev = DAYS_API.evaluate(item, D.todayStr());
    const tag = document.getElementById("dd-en-tag");
    if (tag) {
      tag.textContent = isAnni ? "MEMORY" : "DEADLINE";
      tag.classList.toggle("dd-en-is-anni", isAnni);
    }
    const subEl = document.getElementById("dd-sub");
    if (subEl) {
      const dateStr = String(item.date || "").replace(/-/g, ".");
      subEl.textContent = `${isAnni ? "起始日期" : "目标日期"} · ${dateStr}`;
    }
    const ico = document.getElementById("dd-ico");
    if (ico) ico.innerHTML = P.icon(item.icon || (isAnni ? "heart" : "ticket"), 22);
    const titleEl = document.getElementById("dd-title");
    if (titleEl) titleEl.textContent = item.title || "";
    const flipWrap = document.getElementById("dd-flip-wrap");
    if (flipWrap) {
      flipWrap.innerHTML = ev.isToday
        ? `<div class="day-flip-row"><span class="day-flip-tile is-today-tile">就在今天</span></div>`
        : `<div class="day-flip-row"><span class="day-flip-affix">${esc(ev.prefix)}</span><span class="day-flip-tile ${isAnni ? "is-anni-tile" : ""}">${ev.num}</span><span class="day-flip-affix">${esc(ev.unit)}</span></div>`;
    }
    const newNoteInp = document.getElementById("dd-new-note");
    if (newNoteInp) { newNoteInp.value = ""; newNoteInp.classList.remove("is-warn"); }
    const tip = document.getElementById("dd-note-tip");
    if (tip) tip.hidden = true;
    renderDayDetailNotes(item);
    openModal("modal-day-detail");
  }

  function renderAll() {
    applyTheme();
    renderTopAndHome();
    renderHomeDays();
    applyHomeLayout();
    renderWeatherUI();
    renderRadarList();
    renderQuestList();
    renderAssets();
    renderDiary();
    renderSleepView();
    renderDaysView();
    renderModules();
    syncNewYearReplayEntry();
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

    const wasOnboarded = Boolean(state.onboarded);
    if (!wasOnboarded) {
      const keepTheme = state.theme || "clay";
      const keepThemeMode = state.themeMode || "auto";
      const keepSound = state.sound;
      const keepBgm = state.bgm;
      const keepVol = state.soundVolume || "mid";
      state = window.createDefaultState();
      state.theme = keepTheme;
      state.themeMode = keepThemeMode;
      state.sound = keepSound;
      state.bgm = keepBgm;
      state.soundVolume = keepVol;
      state.startedAt = ts;
    } else if (!state.startedAt) {
      state.startedAt = ts;
    }
    state.onboarded = true;
    state.firstTipDismissed = false;
    state.profile = {
      name,
      avatarId: obDraft.avatarId || 0,
      birthday,
      height: Number(heightRaw),
      weight: Number(weightRaw),
      targetWeight: state.profile?.targetWeight || "",
      motto: goal,
    };

    // 起点寄语仅保存在角色档案（state.profile.motto & state.startedAt），不自动写入待办或碎碎念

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
  function sampleGridPoints(lines, width, height, fontSize, yOffset = 0, step = 3, maxPts = 1100, isTitle = false) {
    const off = document.createElement("canvas");
    off.width = width;
    off.height = height;
    const ctx = off.getContext("2d");
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#2d2622";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    let arr = Array.isArray(lines) ? lines : String(lines || "此刻，开始").split("\n").map((s) => s.trim()).filter(Boolean);
    if (!arr.length) arr = ["此刻，开始"];

    // 针对用户输入按真实宽度均匀折行，避免单行过长导致字体被挤压或拉长
    const fontFamily = `"Microsoft YaHei UI", "PingFang SC", Arial, sans-serif`;
    if (!isTitle) {
      const wrapped = [];
      const maxLinePx = width * 0.78;
      ctx.font = `900 ${fontSize}px ${fontFamily}`;
      for (const raw of arr) {
        if (ctx.measureText(raw).width <= maxLinePx || raw.length <= 2) {
          wrapped.push(raw);
          continue;
        }
        let line = "";
        for (const ch of Array.from(raw)) {
          if (line && ctx.measureText(line + ch).width > maxLinePx) {
            wrapped.push(line);
            line = ch;
          } else {
            line += ch;
          }
        }
        if (line) wrapped.push(line);
      }
      arr = wrapped.slice(0, 3);
    }

    // 用真实像素宽度等比缩放字号，保证每个字 1:1 比例清晰舒展
    let fSize = fontSize;
    const targetMaxW = width * (isTitle ? 0.84 : 0.8);
    ctx.font = `900 ${fSize}px ${fontFamily}`;
    const widest = Math.max(...arr.map((l) => ctx.measureText(l).width), 1);
    if (widest > targetMaxW) {
      fSize = Math.floor(fSize * (targetMaxW / widest));
    }
    fSize = Math.max(isTitle ? 26 : 22, fSize);

    ctx.font = `900 ${fSize}px ${fontFamily}`;
    const gap = fSize * 1.32;
    const startY = height / 2 + yOffset - ((arr.length - 1) * gap) / 2;
    arr.forEach((ln, idx) => ctx.fillText(ln, width / 2, startY + idx * gap));

    const data = ctx.getImageData(0, 0, width, height).data;
    const pts = [];
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        if (data[(y * width + x) * 4 + 3] > 110) {
          pts.push({ x, y, nx: x / Math.max(1, width) });
        }
      }
    }
    if (pts.length > maxPts) {
      // 均匀抽样保持笔画连续，避免跳行造成文字发扁发长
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
    const rect = overlay.getBoundingClientRect();
    const w = Math.round(rect.width) || 390;
    const h = Math.round(rect.height) || 720;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const step = 3;
    const srcPts = sampleGridPoints(userText, w, h, 38, -20, step, 1200, false);

    // 精确采样两行目标文字：微上移至 46% 视觉黄金位置，给下方时间与短句留出呼吸
    const line1Pts = sampleGridPoints(["OPTIMAL"], w, h, 44, -68, step, 620, true)
      .map((p) => ({ ...p, row: 0 }));
    const line2Pts = sampleGridPoints(["EXPERIENCE"], w, h, 44, -14, step, 820, true)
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
    pfLook = { ...(P.AVATAR_PRESETS ? P.AVATAR_PRESETS[pfAvatarId] : {}), ...(state.profile.look || {}) };
    renderAvatarChoices("pf-avatar-picker", pfAvatarId, 44);
    renderWardrobeUI();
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
    document.getElementById("modal-quest-title").textContent = q ? "编辑待办" : "新建待办";
    f.id.value = q ? q.id : "";
    f.title.value = q ? q.title : "";
    setDobValue("q", q ? (q.dueDate || D.todayStr()) : selectedTodoDate);
    const rd = String(q ? (q.remindDays || 0) : 0);
    f.remindDays.value = rd;
    document.querySelectorAll("#quest-remind-chips .chip").forEach((c) => c.classList.toggle("active", c.dataset.remind === rd));
    f.tag.value = q ? q.tag || "" : "";
    document.getElementById("btn-delete-quest").hidden = !q;
    openModal("modal-quest");
  }

  function syncAssetKindUI(kind) {
    document.querySelectorAll("#asset-kind-seg button").forEach((b) => {
      b.classList.toggle("active", b.dataset.kind === kind);
    });
    const sel = document.getElementById("asset-cat-select");
    if (!sel) return;
    const prev = sel.value;
    if (kind === "debt") {
      sel.innerHTML = `<option value="debt">信用卡 / 待还</option><option value="loan">借款</option>`;
      sel.value = ["debt", "loan"].includes(prev) ? prev : "debt";
    } else {
      sel.innerHTML = `<option value="cash">微信 / 支付宝</option><option value="other">银行卡</option><option value="invest">存款 / 理财</option><option value="lend">借出</option>`;
      sel.value = ["cash", "other", "invest", "lend"].includes(prev) ? prev : "cash";
    }
    syncClaySelect(sel);
  }

  function openAssetModal(a) {
    const f = document.getElementById("form-asset");
    document.getElementById("modal-asset-title").textContent = a ? "调整项目" : "添加资产 / 负债";
    f.id.value = a ? a.id : "";
    const kind = a && (a.category === "debt" || a.category === "loan") ? "debt" : "asset";
    syncAssetKindUI(kind);
    f.category.value = a ? a.category : "cash";
    syncClaySelect(document.getElementById("asset-cat-select"));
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
    // 仅在真正点击时触发波纹与音效，避免手机滑动/误触时出现弹击感
    document.getElementById("phone-app").addEventListener("click", (e) => {
      if (e.target.closest("button,.notice-card,.asset-item,.equip-card,.mood-btn,.px-check")) {
        spawnTapRipple(e);
        if (!e.target.closest("#btn-enter-app,#ob-next,#ob-back,#morph-enter-btn,#btn-snapshot,#btn-snapshot-home,#btn-copy-ai,#ob-avatar-toggle,.av-choice,.vol-seg button,[data-action='toggle'],.nav-btn,.mood-btn,#btn-sound,#btn-theme,#btn-show-cover,#action-view-cover,#tile-assets,#tile-diary,#tile-quests,#tile-sleep,#camp-avatar")) {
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
    document.getElementById("btn-show-cover").addEventListener("click", () => switchTab("home"));
    document.getElementById("action-view-cover").addEventListener("click", showCover);
    document.addEventListener("optivibe-ny-unlock", syncNewYearReplayEntry);
    document.getElementById("action-newyear-2027")?.addEventListener("click", () => {
      if (!window.OptivibeNewYear?.isReplayUnlocked?.()) return;
      window.OptivibeNewYear?.open(state, false, {
        onOpen: () => stopBgm(true),
        onClose: () => {
          syncNewYearReplayEntry();
          if (state.sound && state.bgm !== false && inDashboard) startBgm();
        },
      });
    });
    const openEntryChoice = (pane = "pick") => {
      const ov = document.getElementById("entry-choice-overlay");
      const pickPane = document.getElementById("entry-pane-pick");
      const restPane = document.getElementById("entry-pane-restore");
      if (!ov) return openOnboarding();
      ov.hidden = false;
      if (pickPane) pickPane.hidden = pane !== "pick";
      if (restPane) restPane.hidden = pane !== "restore";
      if (pane === "restore") {
        const ta = document.getElementById("entry-restore-text");
        if (ta) ta.value = "";
      }
    };
    const closeEntryChoice = () => {
      const ov = document.getElementById("entry-choice-overlay");
      if (ov) ov.hidden = true;
    };
    document.getElementById("btn-entry-new")?.addEventListener("click", () => {
      closeEntryChoice();
      openOnboarding();
      playChime("nav", "quests");
    });
    document.getElementById("btn-entry-restore")?.addEventListener("click", () => {
      openEntryChoice("restore");
      playChime("open");
    });
    document.getElementById("btn-entry-back")?.addEventListener("click", () => {
      openEntryChoice("pick");
      playChime("close");
    });
    document.getElementById("ob-goto-restore")?.addEventListener("click", () => {
      document.getElementById("onboard-overlay").hidden = true;
      openEntryChoice("restore");
      playChime("open");
    });
    document.getElementById("btn-entry-do-restore")?.addEventListener("click", () => {
      const ta = document.getElementById("entry-restore-text");
      applyBackupText(ta ? ta.value : "", true);
    });
    document.getElementById("btn-enter-app").addEventListener("click", () => {
      const cv = document.getElementById("cover-overlay");
      // 仅本机隐私记忆：已有存档直接回到自己的营地，不清空数据
      if (state.onboarded && state.startedAt) {
        inDashboard = true;
        renderAll();
        let openedNY = false;
        try {
          openedNY = Boolean(window.OptivibeNewYear?.maybeAutoOpen(state, {
            onOpen: () => stopBgm(true),
            onClose: () => {
              syncNewYearReplayEntry();
              if (state.sound && state.bgm !== false && inDashboard) startBgm();
            },
          }));
        } catch (err) {
          console.error("NewYear open failed:", err);
        }
        if (!openedNY) {
          playChime("enter");
          setTimeout(() => startBgm(), 360);
        }
      } else {
        playChime("enter");
        openEntryChoice("pick");
      }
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
      renderAvatarChoices("ob-avatar-picker", obDraft.avatarId, 54);
      setAvTray(false);
      playChime("avatar");
    });
    document.getElementById("pf-avatar-picker").addEventListener("click", (e) => {
      const btn = e.target.closest(".av-choice");
      if (!btn) return;
      pfAvatarId = Number(btn.dataset.char);
      pfLook = { ...(P.AVATAR_PRESETS ? P.AVATAR_PRESETS[pfAvatarId] : {}) };
      renderAvatarChoices("pf-avatar-picker", pfAvatarId, 52);
      renderWardrobeUI();
      playChime("avatar");
    });
    document.querySelectorAll("[data-wpart]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!pfLook) pfLook = { ...(P.AVATAR_PRESETS ? P.AVATAR_PRESETS[pfAvatarId] : {}) };
        pfLook[btn.dataset.wpart] = btn.dataset.wval;
        renderWardrobeUI();
        playChime("tap");
      });
    });
    document.getElementById("action-layout")?.addEventListener("click", () => {
      renderLayoutEditor();
      openModal("modal-layout");
      playChime("open");
    });
    document.getElementById("layout-editor-list")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-lact]");
      const row = e.target.closest(".layout-row");
      if (!btn || !row) return;
      const idx = Number(row.dataset.lidx);
      const layout = getHomeLayout();
      const act = btn.dataset.lact;
      if (act === "up" && idx > 0) {
        [layout[idx - 1], layout[idx]] = [layout[idx], layout[idx - 1]];
      } else if (act === "down" && idx < layout.length - 1) {
        [layout[idx + 1], layout[idx]] = [layout[idx], layout[idx + 1]];
      } else if (act === "wide") {
        layout[idx].wide = !layout[idx].wide;
      } else if (act === "vis") {
        const visibleCount = layout.filter((x) => !x.hidden).length;
        if (!layout[idx].hidden && visibleCount <= 1) { showToast("至少保留一张卡片"); return; }
        layout[idx].hidden = !layout[idx].hidden;
      }
      state.homeLayout = layout;
      saveState();
      applyHomeLayout();
      renderLayoutEditor();
      playChime("tap");
    });
    document.getElementById("btn-layout-reset")?.addEventListener("click", () => {
      state.homeLayout = DEFAULT_HOME_LAYOUT.map((x) => ({ ...x }));
      saveState();
      applyHomeLayout();
      renderLayoutEditor();
      playChime("save");
      showToast("已还原默认布局");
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
        if (!nm) { showToast("先填一下称呼吧"); document.getElementById("ob-name").focus(); playChime("warn"); return; }
        if (!dob) { showToast("请选好出生年 / 月 / 日"); playChime("warn"); return; }
        if (!(h >= 80 && h <= 250)) { showToast("请填写有效的身高 (cm)"); document.getElementById("ob-height").focus(); playChime("warn"); return; }
        if (!(w >= 20 && w <= 300)) { showToast("请填写有效的体重 (kg)"); document.getElementById("ob-weight").focus(); playChime("warn"); return; }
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
      let openedNY = false;
      try {
        openedNY = Boolean(window.OptivibeNewYear?.maybeAutoOpen(state, {
          onOpen: () => stopBgm(true),
          onClose: () => {
            syncNewYearReplayEntry();
            if (state.sound && state.bgm !== false && inDashboard) startBgm();
          },
        }));
      } catch (err) {
        console.error("NewYear open failed:", err);
      }
      if (!openedNY) setTimeout(() => startBgm(), 380);
    });

    // 关闭首页轻提示（如存在）
    document.getElementById("btn-dismiss-tip")?.addEventListener("click", () => {
      state.firstTipDismissed = true;
      saveState();
      const tb = document.getElementById("first-tip-bar");
      if (tb) tb.hidden = true;
    });

    // 主题 / 音效 / 三档音量 / 外观自动昼夜
    document.getElementById("btn-theme").addEventListener("click", () => {
      const next = state.theme === "clay-night" ? "clay" : "clay-night";
      state.themeMode = next;
      state.theme = next;
      saveState();
      applyTheme(false);
      playChime(next === "clay-night" ? "toggleOff" : "toggleOn");
      showToast(next === "clay-night" ? "已切到陶土夜灯" : "已切回暖陶米白");
    });
    document.getElementById("theme-mode-seg").addEventListener("click", (e) => {
      const b = e.target.closest("[data-theme-mode]");
      if (!b) return;
      state.themeMode = b.dataset.themeMode;
      saveState();
      applyTheme(false);
      playChime(state.themeMode === "clay-night" ? "toggleOff" : "toggleOn");
      const labels = { auto: "自动跟随时间", clay: "保持白天", "clay-night": "保持夜间" };
      showToast(`外观模式：${labels[state.themeMode] || "自动"}`);
    });
    document.getElementById("btn-sound").addEventListener("click", () => {
      state.sound = !state.sound;
      saveState();
      applyTheme(false);
      if (state.sound) { playChime("toggleOn"); if (inDashboard) startBgm(); }
      else stopBgm(true);
      showToast(state.sound ? "音效已开启" : "已静音");
    });
    document.getElementById("volume-seg").addEventListener("click", (e) => {
      const b = e.target.closest("[data-vol]");
      if (!b) return;
      state.soundVolume = b.dataset.vol;
      saveState();
      applyTheme(false);
      playChime("toggleOn");
      showToast(`音量档位：${b.textContent}`);
    });
    document.getElementById("bgm-seg").addEventListener("click", (e) => {
      const b = e.target.closest("[data-bgm]");
      if (!b) return;
      state.bgm = b.dataset.bgm === "on";
      saveState();
      applyTheme(false);
      playChime(state.bgm ? "toggleOn" : "toggleOff");
      if (state.bgm && inDashboard) startBgm();
      else stopBgm();
      showToast(state.bgm ? "背景轻音乐已开启" : "背景轻音乐已关闭");
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopBgm(true);
      else {
        if (inDashboard) startBgm();
        refreshWeather(false);
      }
    });

    // 实时天气按钮与弹层交互
    document.getElementById("camp-weather-tip")?.addEventListener("click", () => {
      renderWeatherModal();
      openModal("modal-weather");
      refreshWeather(false);
      playChime("open");
    });
    document.getElementById("btn-weather-chip")?.addEventListener("click", () => {
      renderWeatherModal();
      openModal("modal-weather");
      refreshWeather(false);
      playChime("open");
    });
    document.getElementById("btn-wx-refresh")?.addEventListener("click", async () => {
      await refreshWeather(true);
      playChime("save");
      showToast("天气已刷新");
    });
    document.getElementById("wx-enable-seg")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-wx-on]");
      if (!b || !window.OptivibeWeather) return;
      const st = window.OptivibeWeather.loadStore();
      st.enabled = b.dataset.wxOn === "1";
      window.OptivibeWeather.saveStore(st);
      renderWeatherUI();
      renderWeatherModal();
      playChime(st.enabled ? "toggleOn" : "toggleOff");
    });
    document.getElementById("btn-wx-locate")?.addEventListener("click", () => {
      requestGeoAndRefresh(true);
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
    const toggleSleep = (mode = "night") => {
      const ts = D.nowTimestamp();
      if (!state.sleepStartAt) {
        state.sleepStartAt = Date.now();
        state.sleepMode = mode === "nap" ? "nap" : "night";
        const qr = document.getElementById("sleep-quality-row");
        if (qr) qr.hidden = true;
        saveState();
        renderAll();
        playChime("tile", "sleepStart");
        showToast(state.sleepMode === "nap" ? "安心午睡，醒来点我结束～" : "晚安，已开始记录睡眠");
      } else {
        const isNap = state.sleepMode === "nap";
        const mins = Math.max(1, Math.round((Date.now() - state.sleepStartAt) / 60000));
        const durationText = fmtSleepDuration(mins);
        const wakeTime = ts.split(" ")[1].slice(0, 5);
        state.sleepLogs = state.sleepLogs || [];
        state.sleepLogs.unshift({
          startAt: state.sleepStartAt,
          endAt: Date.now(),
          mins,
          durationText,
          wakeTime,
          date: ts.split(" ")[0],
          kind: isNap ? "nap" : "night",
          quality: "",
        });
        state.sleepLogs.sort((a, b) => (b.endAt || 0) - (a.endAt || 0));
        state.sleepStartAt = null;
        state.sleepMode = null;
        saveState();
        renderAll();
        const qr = document.getElementById("sleep-quality-row");
        if (qr) qr.hidden = isNap;
        playChime("tile", "sleepWake");
        if (isNap) {
          showToast(mins <= 40 ? `午睡 ${durationText}，重启完成～` : `午睡了 ${durationText}，喝口水醒醒神`);
        } else {
          showToast(mins >= 450 ? `早安！睡了 ${durationText}，今天满格出发` : `早安！睡了 ${durationText}，今天别太累`);
        }
      }
    };

    document.getElementById("btn-sleep-nap")?.addEventListener("click", () => toggleSleep("nap"));

    document.getElementById("sleep-quality-row")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-sleep-q]");
      if (!b || !(state.sleepLogs && state.sleepLogs[0])) return;
      state.sleepLogs[0].quality = b.dataset.sleepQ;
      saveState(); renderSleepView();
      document.getElementById("sleep-quality-row").hidden = true;
      playChime("tap"); showToast(`已标记：${b.dataset.sleepQ}`);
    });
    const applySleepManualKind = (kind) => {
      const k = kind === "nap" ? "nap" : "night";
      const inp = document.getElementById("sleep-manual-kind");
      if (inp) inp.value = k;
      document.querySelectorAll("#sleep-manual-kind-seg [data-smkind]").forEach((b) => {
        b.classList.toggle("active", b.dataset.smkind === k);
      });
      if (k === "nap") {
        setSleepSelectVal("sleep-start-d", isoOffset(0));
        setSleepSelectVal("sleep-start-h", "13");
        setSleepSelectVal("sleep-start-m", "00");
        setSleepSelectVal("sleep-end-d", isoOffset(0));
        setSleepSelectVal("sleep-end-h", "13");
        setSleepSelectVal("sleep-end-m", "30");
      } else {
        setSleepSelectVal("sleep-start-d", isoOffset(-1));
        setSleepSelectVal("sleep-start-h", "23");
        setSleepSelectVal("sleep-start-m", "30");
        setSleepSelectVal("sleep-end-d", isoOffset(0));
        setSleepSelectVal("sleep-end-h", "07");
        setSleepSelectVal("sleep-end-m", "30");
      }
      updateSleepCalcBar();
    };
    document.getElementById("sleep-manual-kind-seg")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-smkind]");
      if (b) { applySleepManualKind(b.dataset.smkind); playChime("tap"); }
    });
    document.getElementById("btn-sleep-manual")?.addEventListener("click", () => {
      populateSleepTimeSelects();
      applySleepManualKind("night");
      openModal("modal-sleep-manual");
    });
    ["sleep-start-d", "sleep-start-h", "sleep-start-m", "sleep-end-d", "sleep-end-h", "sleep-end-m"].forEach((id) => {
      document.getElementById(id)?.addEventListener("change", updateSleepCalcBar);
    });
    document.getElementById("form-sleep-manual")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const r = calcSleepManualRange();
      const kind = document.getElementById("sleep-manual-kind")?.value === "nap" ? "nap" : "night";
      if (r.mins <= 0) return showToast("醒来时间要晚于入睡时间");
      if (r.mins > 1440) return showToast("单次睡眠不能超过 24 小时");
      state.sleepLogs = state.sleepLogs || [];
      state.sleepLogs.push({
        startAt: r.startAt,
        endAt: r.endAt,
        mins: r.mins,
        durationText: fmtSleepDuration(r.mins),
        wakeTime: r.wakeTime,
        date: r.wakeDateStr,
        kind,
        quality: "补记",
      });
      state.sleepLogs.sort((a, b) => (b.endAt || 0) - (a.endAt || 0));
      saveState();
      closeModal("modal-sleep-manual");
      renderAll();
      playChime("save");
      showToast(kind === "nap" ? `已补记午睡 ${fmtSleepDuration(r.mins)}` : `已补记 ${fmtSleepDuration(r.mins)}`);
    });

    document.getElementById("camp-avatar").addEventListener("click", () => { playChime("open"); openProfileModal(); });
    document.getElementById("tile-assets")?.addEventListener("click", () => { playChime("tile", "assets"); switchTab("assets", true); });
    document.getElementById("tile-diary")?.addEventListener("click", () => { playChime("tile", "diary"); switchTab("diary", true); });
    document.getElementById("tile-quests")?.addEventListener("click", () => { playChime("tile", "quests"); switchTab("quests", true); });
    document.getElementById("tile-sleep")?.addEventListener("click", () => { playChime("tile", state.sleepStartAt ? "sleepWake" : "sleepStart"); renderSleepView(); switchTab("sleep", true); });
    document.getElementById("btn-sleep-back")?.addEventListener("click", () => switchTab("home"));

    // 日子（倒计时日 & 纪念日）
    const openDaysView = () => { renderDaysView(); switchTab("days", true); playChime("nav", "quests"); };
    document.getElementById("btn-days-back")?.addEventListener("click", () => switchTab("home"));
    document.getElementById("btn-days-add")?.addEventListener("click", () => openDayModal(null));
    document.getElementById("home-days-row")?.addEventListener("click", (e) => {
      const card = e.target.closest("[data-home-day-id]");
      if (card) {
        const hit = ensureDaysArray().find((x) => x.id === card.dataset.homeDayId);
        if (hit) return openDayDetailModal(hit);
      }
      if (e.target.closest("[data-home-day-list]")) return openDaysView();
    });
    document.getElementById("btn-dd-all")?.addEventListener("click", () => {
      closeModal("modal-day-detail");
      openDaysView();
    });
    document.getElementById("btn-dd-new")?.addEventListener("click", () => {
      closeModal("modal-day-detail");
      openDayModal(null);
    });
    document.getElementById("dd-new-note")?.addEventListener("input", (e) => {
      e.target.classList.remove("is-warn");
      const tip = document.getElementById("dd-note-tip");
      if (tip) tip.hidden = true;
    });
    document.getElementById("form-dd-note")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const item = ensureDaysArray().find((x) => x.id === activeDayDetailId);
      if (!item) return;
      const inp = document.getElementById("dd-new-note");
      const tip = document.getElementById("dd-note-tip");
      const text = (inp?.value || "").trim();
      if (!text) {
        if (inp) { inp.classList.add("is-warn"); inp.focus(); }
        if (tip) tip.hidden = false;
        return showToast("留下一点什么吧");
      }
      const existingNotes = getDayNotes(item);
      const ev = DAYS_API.evaluate(item, D.todayStr());
      const entry = {
        id: uid("dn"),
        text,
        date: D.todayStr(),
        dayLabel: ev.headline || "",
        at: D.nowTimestamp(),
      };
      item.notes = [entry, ...existingNotes];
      item.note = text;
      saveState();
      if (inp) inp.value = "";
      renderDayDetailNotes(item);
      renderDaysView();
      playChime("save");
      showToast("已记下这一刻的感受");
    });
    document.getElementById("dd-notes-list")?.addEventListener("click", (e) => {
      const del = e.target.closest("[data-dd-note-del]");
      if (!del) return;
      const idx = Number(del.dataset.ddNoteDel);
      const item = ensureDaysArray().find((x) => x.id === activeDayDetailId);
      if (!item) return;
      askConfirm("删除这条感受？", "删除后无法恢复", "确认删除", () => {
        const list = getDayNotes(item).slice();
        list.splice(idx, 1);
        item.notes = list;
        item.note = list[0]?.text || "";
        saveState();
        renderDayDetailNotes(item);
        renderDaysView();
        playChime("delete");
        showToast("已删除");
      });
    });
    document.getElementById("btn-dd-edit")?.addEventListener("click", () => {
      const item = ensureDaysArray().find((x) => x.id === activeDayDetailId);
      closeModal("modal-day-detail");
      if (item) openDayModal(item);
    });
    document.getElementById("btn-day-prev")?.addEventListener("click", () => scrollHomeDaysTo(homeDayIdx - 1));
    document.getElementById("btn-day-next")?.addEventListener("click", () => scrollHomeDaysTo(homeDayIdx + 1));
    document.getElementById("home-days-dots")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-day-dot]");
      if (b) scrollHomeDaysTo(Number(b.dataset.dayDot));
    });
    document.getElementById("home-days-row")?.addEventListener("scroll", (e) => {
      const track = e.target;
      const dots = document.querySelectorAll("#home-days-dots button");
      if (!dots.length || !track.clientWidth) return;
      const idx = Math.round(track.scrollLeft / (track.clientWidth + 10));
      homeDayIdx = idx;
      dots.forEach((d, i) => d.classList.toggle("active", i === idx));
    }, { passive: true });
    document.getElementById("days-filter-chips")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-day-filter]");
      if (!btn) return;
      daysFilter = btn.dataset.dayFilter;
      renderDaysView();
    });
    document.getElementById("days-search-input")?.addEventListener("input", (e) => {
      daysSearch = e.target.value || "";
      renderDaysView();
    });
    document.getElementById("days-list-wrap")?.addEventListener("click", (e) => {
      if (e.target.closest("[data-days-empty-add]")) return openDayModal(null);
      const card = e.target.closest("[data-day-edit]");
      if (!card) return;
      const item = ensureDaysArray().find((x) => x.id === card.dataset.dayEdit);
      if (item) openDayDetailModal(item);
    });
    ["day-dob-year", "day-dob-month"].forEach((id) => {
      document.getElementById(id)?.addEventListener("change", () => {
        updateDobDays("day");
        syncClaySelect(document.getElementById("day-dob-day"));
      });
    });
    document.getElementById("day-type-seg")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-day-type]");
      if (!b) return;
      const t = b.dataset.dayType;
      const isNew = !document.querySelector("#form-day input[name='id']")?.value;
      const prevDate = getDobValue("day");
      setDayFormType(t);
      if (isNew) {
        setDayFormIcon(t === "anniversary" ? "heart" : "ticket");
        setDobValue("day", t === "anniversary" ? D.todayStr() : "");
      } else if (prevDate) {
        setDobValue("day", prevDate);
      }
    });
    document.getElementById("day-icon-picker")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-day-icon]");
      if (b) setDayFormIcon(b.dataset.dayIcon);
    });
    document.getElementById("day-note-input")?.addEventListener("input", (e) => {
      e.target.classList.remove("is-warn");
      const tip = document.getElementById("day-note-tip");
      if (tip) tip.hidden = true;
    });
    document.getElementById("day-title-input")?.addEventListener("input", (e) => {
      e.target.classList.remove("is-warn");
    });
    document.getElementById("form-day")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target;
      const arr = ensureDaysArray();
      const existing = f.id.value ? arr.find((x) => x.id === f.id.value) : null;
      const title = f.title.value.trim();
      const date = getDobValue("day");
      const note = (f.note?.value || "").trim();
      const dayType = existing
        ? (isItemAnniversary(existing) ? "anniversary" : "countdown")
        : (f.dayType.value === "anniversary" ? "anniversary" : "countdown");
      if (!title) {
        f.title.classList.add("is-warn");
        f.title.focus();
        return showToast("先给这个日子起个名字吧");
      }
      if (!date) return showToast(dayType === "anniversary" ? "选一个起始日期吧" : "选一个目标日期吧");
      if (!existing && !note) {
        const noteEl = document.getElementById("day-note-input");
        const tip = document.getElementById("day-note-tip");
        if (noteEl) { noteEl.classList.add("is-warn"); noteEl.focus(); }
        if (tip) tip.hidden = false;
        return showToast("留下一点什么吧");
      }
      const evNow = DAYS_API.evaluate({
        date,
        asAnniversary: dayType === "anniversary",
        originType: dayType,
        includeStart: dayType === "anniversary",
      }, D.todayStr());
      const notesArr = existing
        ? getDayNotes(existing)
        : [{ id: uid("dn"), text: note, date: D.todayStr(), dayLabel: evNow.headline || "", at: D.nowTimestamp() }];
      const pl = {
        id: existing ? existing.id : uid("day"),
        title,
        date,
        endDate: "",
        icon: f.icon.value || (dayType === "anniversary" ? "heart" : "ticket"),
        note: notesArr[0]?.text || "",
        notes: notesArr,
        repeat: "none",
        includeStart: dayType === "anniversary",
        pinned: Boolean(f.pinned.checked),
        remind: true,
        archived: false,
        asAnniversary: dayType === "anniversary",
        originType: dayType,
        createdAt: existing ? existing.createdAt : D.nowTimestamp(),
      };
      const idx = arr.findIndex((x) => x.id === pl.id);
      if (idx >= 0) arr[idx] = pl; else arr.unshift(pl);
      saveState();
      closeModal("modal-day");
      renderAll();
      playChime("save");
      showToast(idx >= 0 ? "日子已更新" : (dayType === "anniversary" ? "已记下纪念日" : "已记下倒计时"));
    });
    document.getElementById("btn-day-delete")?.addEventListener("click", () => {
      const id = document.getElementById("form-day")?.id.value;
      if (!id) return;
      askConfirm("删除这个日子？", "删除后无法恢复", "确认删除", () => {
        state.days = ensureDaysArray().filter((x) => x.id !== id);
        saveState();
        closeModal("modal-day");
        renderAll();
        playChime("delete");
        showToast("已删除");
      });
    });
    let pendingConfirmFn = null;
    const askConfirm = (title, desc, okLabel, onOk) => {
      pendingConfirmFn = onOk;
      const t = document.getElementById("confirm-title");
      const d = document.getElementById("confirm-desc");
      const ok = document.getElementById("btn-confirm-ok");
      if (t) t.textContent = title;
      if (d) d.textContent = desc;
      if (ok) ok.textContent = okLabel || "确认删除";
      openModal("modal-confirm");
      playChime("open");
    };
    document.getElementById("btn-confirm-cancel")?.addEventListener("click", () => {
      pendingConfirmFn = null;
      closeModal("modal-confirm");
      playChime("close");
    });
    document.getElementById("btn-confirm-ok")?.addEventListener("click", () => {
      const fn = pendingConfirmFn;
      pendingConfirmFn = null;
      closeModal("modal-confirm");
      if (typeof fn === "function") fn();
    });

    document.getElementById("btn-sleep-toggle")?.addEventListener("click", () => toggleSleep("night"));
    document.getElementById("sleep-log-list")?.addEventListener("click", (e) => {
      const del = e.target.closest("[data-sleep-del]");
      if (!del) return;
      const idx = Number(del.dataset.sleepDel);
      askConfirm("删除这条睡眠记录？", "删除后无法恢复", "确认删除", () => {
        state.sleepLogs.splice(idx, 1);
        saveState(); renderAll(); playChime("delete"); showToast("已删除这条睡眠记录");
      });
    });

    // 心情
    document.getElementById("mood-btns").addEventListener("click", (e) => {
      const b = e.target.closest(".mood-btn");
      if (!b) return;
      state.mood = b.dataset.mood;
      state.moodClicks = ((state.moodClicks || 0) + 1) % 100;
      saveState();
      renderTopAndHome();
      playChime("mood", state.mood);
      showToast(`此刻：${MOODS[state.mood].label}`);
    });

    document.getElementById("btn-snapshot-home")?.addEventListener("click", doSnapshot);
    document.getElementById("btn-snapshot")?.addEventListener("click", doSnapshot);
    document.getElementById("btn-ai-home")?.addEventListener("click", openAiModal);
    document.getElementById("btn-ai-context")?.addEventListener("click", openAiModal);

    // 待办：单周日期条 + 选中日期即看即加
    document.getElementById("todo-week-strip")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-todo-date]");
      if (!b) return;
      selectedTodoDate = b.dataset.todoDate;
      renderQuestList();
      playChime("tap");
    });
    ["q-dob-year", "q-dob-month"].forEach((id) => {
      document.getElementById(id)?.addEventListener("change", () => updateDobDays("q"));
    });
    document.getElementById("quest-quick-dates")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-qday]");
      if (!b) return;
      setDobValue("q", isoOffset(Number(b.dataset.qday)));
      document.querySelectorAll("#quest-quick-dates .chip").forEach((c) => c.classList.toggle("active", c === b));
    });
    document.getElementById("quest-remind-chips")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-remind]");
      if (!b) return;
      const f = document.getElementById("form-quest");
      if (f) f.remindDays.value = b.dataset.remind;
      document.querySelectorAll("#quest-remind-chips .chip").forEach((c) => c.classList.toggle("active", c === b));
    });
    document.getElementById("btn-init-bal-save")?.addEventListener("click", () => {
      const cat = document.getElementById("init-bal-cat")?.value || "cash";
      const amt = Number(document.getElementById("init-bal-amount")?.value);
      if (!(amt >= 0) || document.getElementById("init-bal-amount")?.value === "") return showToast("先输一下余额");
      state.assets.push({ id: uid("a"), name: CAT_LABEL[cat] || "账户", category: cat, amount: amt });
      saveState(); renderAll(); playChime("save"); showToast("已记录初始余额");
    });
    document.getElementById("todo-quick-remind")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-qrem]");
      if (!b) return;
      quickTodoRemind = Number(b.dataset.qrem) || 0;
      document.querySelectorAll("#todo-quick-remind .chip").forEach((x) => x.classList.toggle("active", x === b));
      playChime("tap");
    });
    const tqi = document.getElementById("todo-quick-input");
    const addQuickTodo = () => {
      const title = (tqi?.value || "").trim();
      if (!title) return;
      state.quests.unshift({
        id: uid("q"), title, dueDate: selectedTodoDate, remindDays: quickTodoRemind, done: false, tag: "",
      });
      if (tqi) tqi.value = "";
      saveState(); renderAll(); playChime("save"); showToast(quickTodoRemind > 0 ? `已加入待办（提前${quickTodoRemind}天提醒）` : "已加入待办");
    };
    document.getElementById("btn-todo-quick-add")?.addEventListener("click", addQuickTodo);
    tqi?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addQuickTodo(); } });

    // 钱袋：总览图展开 + 本周/本月切换
    document.getElementById("btn-toggle-finance-chart")?.addEventListener("click", () => {
      const card = document.getElementById("finance-overview-card");
      if (!card) return;
      card.hidden = !card.hidden;
      if (!card.hidden) renderFinanceOverview();
      playChime(card.hidden ? "close" : "open");
    });
    document.getElementById("finance-period-seg")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-period]");
      if (!b) return;
      financePeriod = b.dataset.period;
      document.querySelectorAll("#finance-period-seg button").forEach((x) => x.classList.toggle("active", x === b));
      renderAssets();
      playChime("tap");
    });
    document.getElementById("btn-add-quest")?.addEventListener("click", () => openQuestModal(null));
    const ql = document.getElementById("quest-list");
    ql?.addEventListener("click", (e) => {
      const row = e.target.closest(".quest-row");
      if (!row) return;
      const q = state.quests.find((x) => x.id === row.dataset.id);
      if (!q) return;
      if (e.target.closest("[data-action='del']")) {
        askConfirm("删除这条待办？", "删除后无法恢复", "确认删除", () => {
          state.quests = state.quests.filter((x) => x.id !== q.id);
          saveState(); renderAll(); playChime("delete"); showToast("已删除");
        });
      } else if (e.target.closest("[data-action='move-today']")) {
        q.dueDate = D.todayStr();
        saveState(); renderAll(); playChime("save"); showToast("已移到今天");
      } else if (e.target.closest("[data-action='toggle']")) {
        q.done = !q.done;
        q.progress = q.done ? 100 : 0;
        saveState(); renderAll();
        if (q.done) { playChime("done"); spawnExp("✓ 完成"); }
        else playChime("close");
      } else if (e.target.closest("[data-action='edit']")) openQuestModal(q);
    });

    // 钱袋：Cashew 秒记流水 + 账户管理
    // 钱袋：Cashew 秒记流水 + 自动联动所选账户（所见即所得，删流水原路回滚）
    const applyTxToAssets = (type, account, amt, revert = false) => {
      const sign = revert ? -1 : 1;
      const isDebt = account === "debt" || account === "loan";
      let delta = 0;
      if (type === "expense") delta = isDebt ? amt * sign : -amt * sign;
      else delta = isDebt ? -amt * sign : amt * sign;
      const idx = state.assets.findIndex((a) => a.category === account);
      if (idx >= 0) {
        state.assets[idx].amount = Math.max(0, +(Number(state.assets[idx].amount) + delta).toFixed(2));
      } else if (!revert && delta > 0) {
        state.assets.push({ id: uid("a"), name: CAT_LABEL[account] || "账户", category: account, amount: +delta.toFixed(2) });
      }
    };
    document.getElementById("tx-type-seg")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tx-type]");
      if (!b) return;
      txType = b.dataset.txType;
      document.querySelectorAll("#tx-type-seg button").forEach((x) => x.classList.toggle("active", x === b));
      renderTxCategoryChips();
      playChime("tap");
    });
    document.getElementById("tx-cat-chips")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-cat]");
      if (!b) return;
      txCat = b.dataset.cat;
      document.querySelectorAll("#tx-cat-chips .chip").forEach((x) => x.classList.toggle("active", x === b));
    });
    const txAmt = document.getElementById("tx-amount");
    const txNote = document.getElementById("tx-note");
    const saveQuickTx = () => {
      const amt = Number(txAmt?.value);
      if (!(amt > 0)) return showToast("先输一下金额吧");
      const note = (txNote?.value || "").trim();
      const ts = D.nowTimestamp();
      state.transactions = state.transactions || [];
      state.transactions.unshift({ id: uid("tx"), type: txType, category: txCat, note, amount: amt, date: ts.split(" ")[0], timestamp: ts });
      if (txAmt) txAmt.value = "";
      if (txNote) txNote.value = "";
      saveState(); renderAll(); playChime("save"); showToast(`已记${txType === "income" ? "收入" : "支出"} ¥${amt}`);
    };
    document.getElementById("btn-tx-save")?.addEventListener("click", saveQuickTx);
    txAmt?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); saveQuickTx(); } });
    txNote?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); saveQuickTx(); } });
    document.getElementById("tx-list")?.addEventListener("click", (e) => {
      const del = e.target.closest("[data-tx-del]");
      if (!del) return;
      const txId = del.dataset.txDel;
      askConfirm("删除这笔记录？", "删除后将重新统计收支", "确认删除", () => {
        state.transactions = (state.transactions || []).filter((x) => x.id !== txId);
        saveState(); renderAll(); playChime("delete"); showToast("已删除");
      });
    });
    document.getElementById("btn-add-asset")?.addEventListener("click", () => openAssetModal(null));
    document.getElementById("btn-toggle-snapshot-card")?.addEventListener("click", () => {
      const card = document.getElementById("snapshot-bal-card");
      if (!card) return;
      card.hidden = !card.hidden;
      if (!card.hidden) {
        const fill = (cat, id) => {
          const el = document.getElementById(id);
          const item = state.assets.find((a) => a.category === cat);
          if (el) el.value = item ? item.amount : "";
        };
        fill("cash", "snap-cash");
        fill("other", "snap-other");
        fill("invest", "snap-invest");
        fill("lend", "snap-lend");
        fill("debt", "snap-debt");
      }
      playChime(card.hidden ? "close" : "open");
    });
    document.getElementById("btn-close-snapshot-card")?.addEventListener("click", () => {
      const card = document.getElementById("snapshot-bal-card");
      if (card) card.hidden = true;
      playChime("close");
    });
    document.getElementById("btn-snap-save")?.addEventListener("click", () => {
      const pairs = [
        ["cash", "snap-cash"],
        ["other", "snap-other"],
        ["invest", "snap-invest"],
        ["lend", "snap-lend"],
        ["debt", "snap-debt"],
      ];
      let touched = 0;
      pairs.forEach(([cat, id]) => {
        const raw = document.getElementById(id)?.value.trim();
        if (raw === "" || raw === undefined) return;
        const val = Math.max(0, Number(raw) || 0);
        const idx = state.assets.findIndex((a) => a.category === cat);
        if (val === 0) {
          if (idx >= 0) state.assets.splice(idx, 1);
        } else if (idx >= 0) {
          state.assets[idx].amount = val;
        } else {
          state.assets.push({ id: uid("a"), name: CAT_LABEL[cat], category: cat, amount: val });
        }
        touched += 1;
      });
      if (!touched) return showToast("先填至少一项金额");
      const card = document.getElementById("snapshot-bal-card");
      if (card) card.hidden = true;
      saveState(); renderAll(); playChime("save"); showToast("盘点已保存");
    });
    document.getElementById("asset-list")?.addEventListener("click", (e) => {
      const settle = e.target.closest("[data-settle-debt]");
      if (settle) {
        state.assets = state.assets.filter((x) => x.id !== settle.dataset.settleDebt);
        saveState(); renderAll(); playChime("done"); showToast("已收回");
        return;
      }
      const r = e.target.closest(".asset-item");
      if (!r) return;
      const a = state.assets.find((x) => x.id === r.dataset.id);
      if (a) openAssetModal(a);
    });
    document.getElementById("debt-list")?.addEventListener("click", (e) => {
      const settle = e.target.closest("[data-settle-debt]");
      if (settle) {
        const id = settle.dataset.settleDebt;
        state.assets = state.assets.filter((x) => x.id !== id);
        saveState(); renderAll(); playChime("done"); showToast("已结清");
        return;
      }
      const r = e.target.closest(".asset-item");
      if (!r) return;
      const a = state.assets.find((x) => x.id === r.dataset.id);
      if (a) openAssetModal(a);
    });

    // 碎碎念：像素记忆格筛选 + 标签筛选
    document.getElementById("diary-pixels")?.addEventListener("click", (e) => {
      const c = e.target.closest("[data-px-date]");
      if (!c) return;
      const d = c.dataset.pxDate;
      selectedDiaryDate = selectedDiaryDate === d ? "" : d;
      renderDiary(); playChime("tap");
    });
    document.getElementById("diary-tag-filter")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-dtag]");
      if (!b) return;
      diaryTagFilter = b.dataset.dtag;
      selectedDiaryDate = "";
      document.querySelectorAll("#diary-tag-filter .chip").forEach((x) => x.classList.toggle("active", x === b));
      renderDiary(); playChime("tap");
    });

    // 碎碎念：Memos 纯净时间轴
    document.getElementById("note-tag-chips")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-note-tag]");
      if (!b) return;
      noteTag = b.dataset.noteTag;
      document.querySelectorAll("#note-tag-chips .chip").forEach((x) => x.classList.toggle("active", x === b));
    });
    const ni = document.getElementById("note-input");
    const sn = () => {
      const t = (ni?.value || "").trim();
      if (!t) return;
      const ts = D.nowTimestamp();
      state.changelog.unshift({ id: uid("log"), date: ts.split(" ")[0], timestamp: ts, type: "note", tag: noteTag, title: noteTag, summary: t, diffs: [] });
      if (ni) ni.value = "";
      saveState(); renderAll(); playChime("save"); showToast("已发一句碎碎念");
    };
    document.getElementById("btn-save-note")?.addEventListener("click", sn);
    ni?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); sn(); } });
    document.getElementById("changelog-list")?.addEventListener("click", (e) => {
      const del = e.target.closest("[data-note-del]");
      if (!del) return;
      const noteId = del.dataset.noteDel;
      askConfirm("删除这条碎碎念？", "删除后无法恢复", "确认删除", () => {
        state.changelog = state.changelog.filter((x) => x.id !== noteId);
        saveState(); renderAll(); playChime("delete"); showToast("已删除");
      });
    });

    // 工坊上新一次性提示 / 盖小屋货架 / 游戏屋
    const markPromoSeen = () => {
      state.seenGameHousePromo = true;
      saveState();
      renderWorkshopUI();
    };
    document.getElementById("btn-dismiss-promo")?.addEventListener("click", () => {
      markPromoSeen();
      playChime("close");
    });
    document.getElementById("btn-add-module")?.addEventListener("click", () => {
      markPromoSeen();
      openModal("modal-module");
    });
    document.getElementById("btn-install-gamehouse")?.addEventListener("click", () => {
      state.gameHouseInstalled = true;
      state.seenGameHousePromo = true;
      saveState();
      renderModules();
      closeModal("modal-module");
      playChime("done");
      showToast("已盖好：游戏屋");
    });
    const openGameHouse = () => {
      stopActiveGame();
      document.getElementById("games-hub").hidden = false;
      document.getElementById("games-stage").hidden = true;
      renderWorkshopUI();
      switchTab("games", true);
      if (state.sound && state.bgm !== false && inDashboard) startBgm();
    };
    const launchGame = (gid) => {
      if (!window.OptivibeGames) return;
      stopActiveGame();
      // 进游戏时完全淡出主营地轻音乐，切换到游戏专属 BGM
      stopBgm(true);
      activeGameId = gid;
      document.getElementById("games-hub").hidden = true;
      document.getElementById("games-stage").hidden = false;
      document.getElementById("game-over-mask").hidden = true;
      const isFish = gid === "fish";
      const dock = document.getElementById("fish-dock-bar");
      const sLbl = document.getElementById("game-score-lbl");
      const bLbl = document.getElementById("game-best-lbl");
      if (dock) dock.hidden = !isFish;
      if (sLbl) sLbl.textContent = isFish ? "贝壳" : "得分";
      if (bLbl) bLbl.textContent = isFish ? "图鉴" : "最高";
      const canvas = document.getElementById("game-canvas");
      activeGameCtrl = window.OptivibeGames.createGameController(canvas, gid, {
        onScore: (sc) => { const el = document.getElementById("game-score-now"); if (el) el.textContent = sc; },
        onBest: (b) => { const el = document.getElementById("game-score-best"); if (el) el.textContent = isFish ? `${b}/${window.OptivibeGames.FISH_SPECIES.length}` : b; },
        onFishCaught: () => renderWorkshopUI(),
        onState: (st, sc) => {
          if (st === "over") {
            const best = window.OptivibeGames.getBest(gid);
            document.getElementById("go-final-score").textContent = sc;
            document.getElementById("go-final-best").textContent = best;
            document.getElementById("game-over-mask").hidden = false;
            renderWorkshopUI();
          }
        },
        getSettings: () => ({ sound: state.sound, soundVolume: state.soundVolume }),
        getAvatarId: () => Number(state.profile?.avatarId) || 0,
      });
      renderWorkshopUI();
    };
    document.getElementById("fish-dock-bar")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-fish-tab]");
      if (!btn) return;
      renderFishPanel(btn.dataset.fishTab);
      openModal("modal-fish-dex");
      playChime("open");
    });
    document.getElementById("fish-panel-seg")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-fish-panel]");
      if (!b) return;
      renderFishPanel(b.dataset.fishPanel);
      playChime("tap");
    });
    document.getElementById("fish-bag-list")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-sell-fish]");
      if (!b || !window.OptivibeGames) return;
      const res = window.OptivibeGames.sellFish(b.dataset.sellFish, 999);
      if (res.sold > 0) {
        playChime("save");
        showToast(`卖出 ${res.sold} 条，得 ${res.earned} 贝壳`);
        renderFishPanel("bag");
        renderWorkshopUI();
      }
    });
    document.getElementById("btn-sell-all-fish")?.addEventListener("click", () => {
      if (!window.OptivibeGames) return;
      const res = window.OptivibeGames.sellAllFish();
      if (res.sold > 0) {
        playChime("done");
        showToast(`全部卖出 ${res.sold} 条，得 ${res.earned} 贝壳`);
        renderFishPanel("bag");
        renderWorkshopUI();
      }
    });
    document.getElementById("fish-shop-list")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-rod-id]");
      if (!b || !window.OptivibeGames) return;
      const res = window.OptivibeGames.buyOrEquipRod(b.dataset.rodId);
      if (res.ok) {
        playChime(res.action === "buy" ? "done" : "save");
        showToast(res.action === "buy" ? `购入并换上「${res.rod.name}」` : `已换上「${res.rod.name}」`);
        renderFishPanel("shop");
        renderWorkshopUI();
      } else {
        showToast(res.reason);
      }
    });
    document.getElementById("home-game-card")?.addEventListener("click", () => { playChime("open"); openGameHouse(); });
    document.getElementById("btn-games-back-home")?.addEventListener("click", () => { stopActiveGame(); switchTab("home"); });
    document.getElementById("btn-game-exit")?.addEventListener("click", () => { stopActiveGame(); openGameHouse(); playChime("close"); });
    document.getElementById("btn-game-restart")?.addEventListener("click", () => { if (activeGameId) launchGame(activeGameId); });
    document.getElementById("btn-go-retry")?.addEventListener("click", () => { if (activeGameId) launchGame(activeGameId); });
    document.querySelectorAll("[data-launch-game]").forEach((btn) => {
      btn.addEventListener("click", () => launchGame(btn.dataset.launchGame));
    });
    document.getElementById("modules-grid")?.addEventListener("click", (e) => {
      const act = e.target.closest("[data-gh-act]");
      if (!act) return;
      if (act.dataset.ghAct === "open") openGameHouse();
      else if (act.dataset.ghAct === "remove") {
        askConfirm("卸下游戏屋？", "只会在首页和工坊隐藏入口，游戏最高分与钓鱼图鉴仍保留", "确认卸下", () => {
          state.gameHouseInstalled = false;
          saveState();
          renderModules();
          playChime("delete");
          showToast("已卸下游戏屋");
        });
      }
    });

    // 设置项
    document.getElementById("asset-kind-seg")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-kind]");
      if (!b) return;
      syncAssetKindUI(b.dataset.kind);
      playChime("tap");
    });
    document.getElementById("action-edit-profile").addEventListener("click", openProfileModal);
    document.getElementById("action-replay-onboarding")?.addEventListener("click", () => {
      inDashboard = false;
      stopBgm();
      openOnboarding();
    });
    const buildBackupPayload = () => {
      const payload = { ...state };
      try {
        const gb = localStorage.getItem("optivibe_game_best_v2");
        const fd = localStorage.getItem("optivibe_fish_dex_v1");
        if (gb) payload._gameBest = JSON.parse(gb);
        if (fd) payload._fishDex = JSON.parse(fd);
      } catch {}
      return JSON.stringify(payload);
    };
    const applyBackupText = (rawText, enterDashboard = false) => {
      const txt = String(rawText || "").trim();
      if (!txt) { showToast("请先粘贴存档码"); return false; }
      try {
        const p = JSON.parse(txt);
        if (!p || !p.profile) { showToast("存档码格式不对，请检查是否完整复制"); return false; }
        const gameBest = p._gameBest;
        const fishDex = p._fishDex;
        delete p._gameBest;
        delete p._fishDex;
        state = p;
        saveState();
        if (gameBest && typeof gameBest === "object") {
          try { localStorage.setItem("optivibe_game_best_v2", JSON.stringify(gameBest)); } catch {}
        }
        if (fishDex && typeof fishDex === "object") {
          try { localStorage.setItem("optivibe_fish_dex_v1", JSON.stringify(fishDex)); } catch {}
        }
        renderAll();
        closeModal("modal-backup");
        closeEntryChoice();
        const ob = document.getElementById("onboard-overlay");
        if (ob) ob.hidden = true;
        if (enterDashboard || !inDashboard) {
          inDashboard = true;
          setTimeout(() => startBgm(), 320);
        }
        playChime("done");
        showToast(`欢迎回来，${state.profile.name || "朋友"}！`);
        return true;
      } catch {
        showToast("存档码解析失败，请检查是否完整复制");
        return false;
      }
    };
    const openBackupModal = (tab = "export") => {
      document.querySelectorAll("#backup-seg [data-backup-tab]").forEach((b) => b.classList.toggle("active", b.dataset.backupTab === tab));
      document.getElementById("backup-pane-export").hidden = tab !== "export";
      document.getElementById("backup-pane-import").hidden = tab !== "import";
      if (tab === "export") {
        const ta = document.getElementById("backup-export-text");
        if (ta) ta.value = buildBackupPayload();
      } else {
        const ta = document.getElementById("backup-import-text");
        if (ta) ta.value = "";
      }
      openModal("modal-backup");
      playChime("open");
    };
    document.getElementById("backup-seg")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-backup-tab]");
      if (!b) return;
      openBackupModal(b.dataset.backupTab);
    });
    document.getElementById("action-export").addEventListener("click", () => openBackupModal("export"));
    document.getElementById("action-import").addEventListener("click", () => openBackupModal("import"));
    document.getElementById("btn-backup-copy")?.addEventListener("click", async () => {
      const ta = document.getElementById("backup-export-text");
      const val = ta ? ta.value : buildBackupPayload();
      try { await navigator.clipboard.writeText(val); }
      catch { if (ta) { ta.select(); document.execCommand("copy"); } }
      playChime("save");
      showToast("存档码已复制！粘贴发给微信或备忘录");
    });
    document.getElementById("btn-backup-restore")?.addEventListener("click", () => {
      const ta = document.getElementById("backup-import-text");
      applyBackupText(ta ? ta.value : "");
    });
    document.getElementById("action-reset").addEventListener("click", () => {
      askConfirm("清空全部记录？", "将清除本机所有档案、待办、钱袋、碎碎念、睡眠及小游戏记录，无法撤销", "确认清空", () => {
        state = window.createDefaultState();
        try {
          localStorage.removeItem("optivibe_game_best_v2");
          localStorage.removeItem("optivibe_fish_dex_v1");
        } catch {}
        saveState(); renderAll();
        const cv = document.getElementById("cover-overlay");
        if (cv) cv.hidden = false;
        inDashboard = false;
        stopBgm(true);
        playChime("delete");
        showToast("已清空，重新开始");
      });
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
        look: pfLook ? { ...pfLook } : undefined,
        birthday: dob,
        height: Number(f.height.value),
        weight: Number(f.weight.value),
        motto: f.motto.value.trim(),
      };
      saveState(); closeModal("modal-profile"); renderAll(); playChime("save"); showToast("档案已保存");
    });
    document.getElementById("form-quest").addEventListener("submit", (e) => {
      e.preventDefault(); const f = e.target;
      const existing = state.quests.find((x) => x.id === f.id.value);
      const pl = {
        id: f.id.value || uid("q"),
        title: f.title.value.trim(),
        dueDate: getDobValue("q") || D.todayStr(),
        remindDays: Number(f.remindDays.value) || 0,
        done: existing ? Boolean(existing.done) : false,
        tag: (f.tag.value || "").trim(),
      };
      const i = state.quests.findIndex((x) => x.id === pl.id);
      if (i >= 0) state.quests[i] = pl; else state.quests.unshift(pl);
      selectedTodoDate = pl.dueDate;
      saveState(); closeModal("modal-quest"); renderAll(); playChime("save"); showToast(i >= 0 ? "已更新" : "已添加待办");
    });
    document.getElementById("btn-delete-quest").addEventListener("click", () => {
      const id = document.getElementById("form-quest").id.value;
      askConfirm("丢弃这条待办？", "删除后无法恢复", "确认丢弃", () => {
        state.quests = state.quests.filter((x) => x.id !== id);
        saveState(); closeModal("modal-quest"); renderAll(); playChime("delete"); showToast("已删除");
      });
    });
    document.getElementById("form-asset").addEventListener("submit", (e) => {
      e.preventDefault(); const f = e.target;
      const cat = f.category.value;
      const pl = { id: f.id.value || uid("a"), name: CAT_LABEL[cat] || "账户", category: cat, amount: Math.max(0, Number(f.amount.value) || 0) };
      const i = state.assets.findIndex((x) => x.id === pl.id);
      if (i >= 0) state.assets[i] = pl; else state.assets.push(pl);
      saveState(); closeModal("modal-asset"); renderAll(); playChime("save"); showToast("账户已更新");
    });
    document.getElementById("btn-delete-asset").addEventListener("click", () => {
      const id = document.getElementById("form-asset").id.value;
      askConfirm("删除这个账户 / 负债？", "删除后将重新计算净资产", "确认删除", () => {
        state.assets = state.assets.filter((x) => x.id !== id);
        saveState(); closeModal("modal-asset"); renderAll(); playChime("delete"); showToast("已删除资产");
      });
    });
    document.getElementById("form-module")?.addEventListener("submit", (e) => {
      e.preventDefault(); const f = e.target;
      const metrics = [parseMetric(f.metric1.value), parseMetric(f.metric2.value)].filter(Boolean);
      const upcoming = f.upcomingDate.value && f.upcomingTitle.value.trim() ? [{ title: f.upcomingTitle.value.trim(), date: f.upcomingDate.value }] : [];
      const pl = { id: f.id.value || uid("m"), title: f.title.value.trim(), icon: f.icon.value || "spark", summary: f.summary.value.trim(), metrics, delta: f.delta.value.trim(), upcoming };
      const i = state.modules.findIndex((x) => x.id === pl.id);
      if (i >= 0) state.modules[i] = pl; else state.modules.push(pl);
      saveState(); closeModal("modal-module"); renderAll(); playChime("save"); showToast(i >= 0 ? "模块已更新" : "新模块已装上");
    });
    document.getElementById("btn-delete-module")?.addEventListener("click", () => {
      const id = document.getElementById("form-module")?.id.value;
      state.modules = state.modules.filter((x) => x.id !== id);
      saveState(); closeModal("modal-module"); renderAll(); playChime("delete"); showToast("已卸下模块");
    });
    document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => closeModal(b.dataset.close)));
    document.querySelectorAll(".modal-backdrop").forEach((bd) => bd.addEventListener("click", (e) => { if (e.target === bd) closeModal(bd.id); }));
  }

  hydrateIcons();
  initClaySelects();
  bindEvents();
  renderAll();
  refreshWeather(false);
  startLiveClocks();
  // 每 60 秒自动检查昼夜时间切换
  setInterval(() => {
    if ((state.themeMode || "auto") === "auto") applyTheme(true);
  }, 60000);
  // 每次打开先展示极简封面
  document.getElementById("cover-overlay").hidden = false;
})();
