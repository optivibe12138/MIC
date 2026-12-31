/* ==========================================================
   OPTIVIBE · 2027 元旦像素烟花 × 2026 细致入微年度回顾 / 初遇小结
   - 专属跨年背景音（暖 hall 混响 + 柔 Pad 和弦 + 星光八音盒），自动暂停常规 BGM
   - 多层真实烟花音效（气流升空 + 低频闷响 Thoom + 绽放余韵 + 延迟闪烁爆裂尾音）
   - 11 发盛大开场齐射（双环菊花 + 垂柳金丝 + 闪烁余烬 + 汇聚 2027）
   - 跨模块挖掘最晚记录时刻与温馨叙事（无跳过按钮，完整体验）
   ========================================================== */

window.OptivibeNewYear = (function () {
  "use strict";

  const SEEN_KEY = "optivibe_ny2027_seen";
  const TARGET_DATE = "2027-01-01";
  const PALETTES = [
    ["#fff8ea", "#ffd97d", "#f09b48"], // 蜜糖流金
    ["#fff6e6", "#ff8e6b", "#d94b3d"], // 喜庆暖朱红
    ["#fff7e8", "#f7ce82", "#e3a158"], // 香槟暖金
    ["#ffeff2", "#ffb8ad", "#df6a5c"], // 柔绯暖红
    ["#fff9ef", "#ffe6a8", "#e8a85c"], // 灯火琥珀
  ];

  /* 5x7 像素字模：汇聚 "2027" */
  const DIGITS = {
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  };

  /* 进入 2027 烟花大幕后的可切换两行寄语（克制、有光感、不堆砌） */
  const CELEBRATION_QUOTES = [
    ["你还是那个少年", "不曾被世界催眠"],
    ["烟火落进眼里", "脚步自有方向"],
    ["人间风急浪高", "幸好你仍滚烫"],
    ["愿你走过山海", "归来眼底有光"],
    ["不必急着赶路", "好景都在前头"],
  ];

  /* 专属跨年和弦进行（明快温馨的 G 大调新年庆典进行）：G -> D/F# -> Em7 -> Cmaj7 -> Am7 -> D7sus4 -> G */
  const CHORDS = [
    [196.0, 246.94, 293.66, 392.0],
    [185.0, 220.0, 293.66, 369.99],
    [164.81, 196.0, 246.94, 392.0],
    [130.81, 196.0, 246.94, 329.63],
    [146.83, 220.0, 261.63, 329.63],
    [146.83, 196.0, 261.63, 293.66],
    [196.0, 246.94, 293.66, 392.0],
  ];
  /* 轻快喜庆又温馨的钟琴主旋律（G 大调，柔和铃音点缀新年气息） */
  const MELODY_SEQ = [
    587.33, 659.25, 783.99, 987.77,  880.0, 783.99, 659.25, 587.33,
    659.25, 783.99, 880.0, 783.99,   659.25, 587.33, 783.99, 587.33,
    783.99, 987.77, 1046.5, 987.77,  880.0, 783.99, 659.25, 783.99,
  ];
  let melodyIdx = 0;

  let overlayEl = null;
  let canvas = null;
  let ctx = null;
  let rafId = null;
  let rockets = [];
  let particles = [];
  let flashes = [];
  let embers = [];
  let textParticles = [];
  let stars = [];
  let slides = [];
  let slideIdx = 0;
  let celebrationMode = false;
  let quoteIdx = 0;
  let quoteSwitching = false;
  let burstTimer = null;
  let timers = [];
  let active = false;
  let hideMoney = true;
  let lastState = null;
  let forceEmptyMode = false;
  let callbacks = { onOpen: null, onClose: null };

  /* 专属跨年音频引擎 */
  let audioCtx = null;
  let masterGain = null;
  let reverbNode = null;
  let scoreTimer = null;
  let celestaTimer = null;
  let chordIdx = 0;
  let scoreMode = "intro"; // "intro" 喜庆版 -> "finale" 无缝升级仪式版
  let noiseBuffer = null;

  function schedule(fn, ms) {
    const id = setTimeout(() => {
      if (active) fn();
    }, ms);
    timers.push(id);
    return id;
  }

  function clearTimers() {
    while (timers.length) clearTimeout(timers.pop());
    if (burstTimer) { clearInterval(burstTimer); burstTimer = null; }
  }

  function isSoundOn() {
    return lastState ? lastState.sound !== false : true;
  }

  function ensureAudio() {
    if (!isSoundOn()) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.0001;

      const comp = audioCtx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 2.6;

      // 生成温暖开阔的 2.6s 礼堂/夜空混响脉冲
      const rate = audioCtx.sampleRate;
      const len = Math.floor(rate * 2.6);
      const imp = audioCtx.createBuffer(2, len, rate);
      for (let ch = 0; ch < 2; ch++) {
        const d = imp.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.996 * b0 + w * 0.032;
          b1 = 0.98 * b1 + w * 0.03;
          b2 = 0.92 * b2 + w * 0.02;
          d[i] = (b0 + b1 + b2) * Math.pow(1 - i / len, 2.5) * 0.24;
        }
      }
      reverbNode = audioCtx.createConvolver();
      reverbNode.buffer = imp;

      const revGain = audioCtx.createGain();
      revGain.gain.value = 0.42;

      masterGain.connect(comp);
      masterGain.connect(reverbNode);
      reverbNode.connect(revGain);
      revGain.connect(comp);
      comp.connect(audioCtx.destination);

      // 预生成 1.5s 白噪缓存供烟花气流/闷爆/余烬复用
      noiseBuffer = audioCtx.createBuffer(1, Math.floor(rate * 1.5), rate);
      const nd = noiseBuffer.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  /* 专属跨年背景音：轻柔耐听的 G 大调暖 Pad + 钟琴主旋律；进入 2027 时不断拍无缝升级为更宏大更有仪式感的终章版 */
  function startNewYearScore() {
    const ctxA = ensureAudio();
    if (!ctxA) return;
    stopNewYearScore(false);
    melodyIdx = 0;
    chordIdx = 0;
    scoreMode = "intro";

    const now = ctxA.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(0.0001, now);
    // 轻柔耐听：刚好能听清配乐与烟花，不吵耳
    masterGain.gain.linearRampToValueAtTime(0.28, now + 0.9);

    const playPadChord = () => {
      if (!active || !isSoundOn()) return;
      const t = ctxA.currentTime;
      const isFin = scoreMode === "finale";
      const notes = CHORDS[chordIdx % CHORDS.length];
      chordIdx += 1;

      const padFilter = ctxA.createBiquadFilter();
      padFilter.type = "lowpass";
      padFilter.frequency.setValueAtTime(isFin ? 920 : 780, t);
      padFilter.frequency.linearRampToValueAtTime(isFin ? 1850 : 1450, t + 1.8);
      padFilter.frequency.linearRampToValueAtTime(isFin ? 860 : 720, t + 3.8);
      padFilter.connect(masterGain);

      notes.forEach((freq, idx) => {
        const osc = ctxA.createOscillator();
        const g = ctxA.createGain();
        osc.type = idx === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq * (1 + (Math.random() - 0.5) * 0.0028), t);
        const peak = idx === 0 ? (isFin ? 0.13 : 0.11) : (isFin ? 0.082 : 0.068);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.7);
        g.gain.setValueAtTime(peak, t + 2.5);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 4.15);
        osc.connect(g);
        g.connect(padFilter);
        osc.start(t);
        osc.stop(t + 4.25);
      });

      // 终章仪式感升级：多铺一层温厚低八度基音，无缝推高盛典厚度
      if (isFin) {
        const bass = ctxA.createOscillator();
        const bg = ctxA.createGain();
        bass.type = "sine";
        bass.frequency.setValueAtTime(notes[0] * 0.5, t);
        bg.gain.setValueAtTime(0.0001, t);
        bg.gain.linearRampToValueAtTime(0.11, t + 0.85);
        bg.gain.setValueAtTime(0.11, t + 2.6);
        bg.gain.exponentialRampToValueAtTime(0.0001, t + 4.1);
        bass.connect(bg);
        bg.connect(masterGain);
        bass.start(t);
        bass.stop(t + 4.2);
      }
    };

    const playMelodyBell = () => {
      if (!active || !isSoundOn()) return;
      const t = ctxA.currentTime;
      const isFin = scoreMode === "finale";
      const curIdx = melodyIdx;
      const freq = MELODY_SEQ[curIdx % MELODY_SEQ.length];
      melodyIdx += 1;
      const osc = ctxA.createOscillator();
      const over = ctxA.createOscillator();
      const g = ctxA.createGain();
      const og = ctxA.createGain();
      osc.type = "sine";
      over.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      over.frequency.setValueAtTime(freq * 2, t);
      og.gain.setValueAtTime(isFin ? 0.2 : 0.16, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + (isFin ? 0.55 : 0.45));
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(isFin ? 0.11 : 0.095, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (isFin ? 1.55 : 1.35));
      osc.connect(g);
      over.connect(og);
      og.connect(g);
      g.connect(masterGain);
      osc.start(t);
      over.start(t);
      osc.stop(t + 1.6);
      over.stop(t + 1.6);

      // 前段每 4 拍轻点星光铃；终章升级为每 2 拍星光铃 + 高八度泛音和声，喜庆仪式感更饱满
      const stepHit = isFin ? (curIdx % 2 === 0) : (curIdx % 4 === 0);
      if (stepHit) {
        const sp = ctxA.createOscillator();
        const sg = ctxA.createGain();
        sp.type = "sine";
        sp.frequency.setValueAtTime(freq * 2, t + 0.035);
        sg.gain.setValueAtTime(0.0001, t + 0.035);
        sg.gain.linearRampToValueAtTime(isFin ? 0.052 : 0.038, t + 0.05);
        sg.gain.exponentialRampToValueAtTime(0.0001, t + (isFin ? 0.85 : 0.65));
        sp.connect(sg);
        sg.connect(masterGain);
        sp.start(t + 0.035);
        sp.stop(t + 0.9);
      }
      if (isFin && curIdx % 4 === 0) {
        const h5 = ctxA.createOscillator();
        const hg = ctxA.createGain();
        h5.type = "triangle";
        h5.frequency.setValueAtTime(freq * 1.5, t + 0.08);
        hg.gain.setValueAtTime(0.0001, t + 0.08);
        hg.gain.linearRampToValueAtTime(0.032, t + 0.1);
        hg.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
        h5.connect(hg);
        hg.connect(masterGain);
        h5.start(t + 0.08);
        h5.stop(t + 1.15);
      }
    };

    playPadChord();
    playMelodyBell();
    scoreTimer = setInterval(playPadChord, 3500);
    celestaTimer = setInterval(playMelodyBell, 560);
  }

  function setScoreMode(mode) {
    scoreMode = mode === "finale" ? "finale" : "intro";
    if (!audioCtx || !masterGain || !isSoundOn()) return;
    if (!scoreTimer) {
      startNewYearScore();
      scoreMode = mode === "finale" ? "finale" : "intro";
    }
    const now = audioCtx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
    // 不断拍、不切歌、不刻意空拍，平滑推进音量与声部厚度
    masterGain.gain.linearRampToValueAtTime(scoreMode === "finale" ? 0.4 : 0.28, now + 1.2);
  }

  function stopNewYearScore(fadeOut = true) {
    if (scoreTimer) { clearInterval(scoreTimer); scoreTimer = null; }
    if (celestaTimer) { clearInterval(celestaTimer); celestaTimer = null; }
    if (fadeOut && audioCtx && masterGain) {
      const now = audioCtx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    }
  }

  /* 真实多层烟花声学：气流升空 / 低频胸腔闷响 Thoom / 绽放空气波 / 延迟爆裂尾音 */
  function playRocketWhoosh() {
    const ctxA = ensureAudio();
    if (!ctxA || !noiseBuffer) return;
    const t = ctxA.currentTime;
    const src = ctxA.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = ctxA.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 2.1;
    bp.frequency.setValueAtTime(420, t);
    bp.frequency.exponentialRampToValueAtTime(1650 + Math.random() * 450, t + 0.42);
    const g = ctxA.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.045, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
    src.connect(bp);
    bp.connect(g);
    g.connect(masterGain);
    src.start(t, Math.random() * 0.4, 0.52);
  }

  function playRealBurst(intensity = 1) {
    const ctxA = ensureAudio();
    if (!ctxA || !noiseBuffer) return;
    const t = ctxA.currentTime;

    // 1. 远空低频闷响 "THOOM"
    const sub = ctxA.createOscillator();
    const subG = ctxA.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(120 + Math.random() * 24, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.32);
    subG.gain.setValueAtTime(0.0001, t);
    subG.gain.linearRampToValueAtTime(0.19 * intensity, t + 0.012);
    subG.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
    sub.connect(subG);
    subG.connect(masterGain);
    sub.start(t);
    sub.stop(t + 0.5);

    // 2. 绽放空气冲击波（低中频柔和散开）
    const body = ctxA.createBufferSource();
    body.buffer = noiseBuffer;
    const lpf = ctxA.createBiquadFilter();
    lpf.type = "lowpass";
    lpf.frequency.setValueAtTime(1350 + Math.random() * 450, t);
    lpf.frequency.exponentialRampToValueAtTime(175, t + 0.72);
    const bodyG = ctxA.createGain();
    bodyG.gain.setValueAtTime(0.0001, t);
    bodyG.gain.linearRampToValueAtTime(0.13 * intensity, t + 0.02);
    bodyG.gain.exponentialRampToValueAtTime(0.0001, t + 0.78);
    body.connect(lpf);
    lpf.connect(bodyG);
    bodyG.connect(masterGain);
    body.start(t, Math.random() * 0.2, 0.82);

    // 3. 延迟闪烁碎爆裂尾音（模拟金丝余烬滋滋散落）
    const crackles = 4 + Math.floor(Math.random() * 4);
    for (let i = 0; i < crackles; i++) {
      const dt = 0.2 + i * 0.1 + Math.random() * 0.12;
      const cs = ctxA.createBufferSource();
      cs.buffer = noiseBuffer;
      const hpf = ctxA.createBiquadFilter();
      hpf.type = "bandpass";
      hpf.frequency.setValueAtTime(2100 + Math.random() * 1400, t + dt);
      hpf.Q.value = 3.0;
      const cg = ctxA.createGain();
      cg.gain.setValueAtTime(0.0001, t + dt);
      cg.gain.linearRampToValueAtTime(0.048 * intensity, t + dt + 0.006);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.085);
      cs.connect(hpf);
      hpf.connect(cg);
      cg.connect(masterGain);
      cs.start(t + dt, Math.random() * 0.8, 0.09);
    }
  }

  function resizeCanvas() {
    if (!canvas || !overlayEl) return;
    const rect = overlayEl.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: 72 }, () => ({
      x: Math.random() * rect.width,
      y: Math.random() * rect.height * 0.8,
      s: Math.random() > 0.78 ? 3 : 2,
      p: Math.random() * Math.PI * 2,
      sp: 1.4 + Math.random() * 2.2,
    }));
    embers = Array.from({ length: 24 }, () => ({
      x: Math.random() * rect.width,
      y: Math.random() * rect.height,
      vy: -0.18 - Math.random() * 0.28,
      vx: (Math.random() - 0.5) * 0.16,
      s: Math.random() > 0.6 ? 3 : 2,
      p: Math.random() * Math.PI * 2,
    }));
  }

  function spawnRocket(nx, ny, shellType, soundScale = 0.85, slow = false) {
    if (!overlayEl) return;
    const rect = overlayEl.getBoundingClientRect();
    const tx = nx !== undefined ? rect.width * nx : rect.width * (0.14 + Math.random() * 0.72);
    const ty = ny !== undefined ? rect.height * ny : rect.height * (0.14 + Math.random() * 0.28);
    const sx = tx + (Math.random() - 0.5) * (slow ? 22 : 48);
    const sy = rect.height + 12;
    const pal = PALETTES[Math.floor(Math.random() * PALETTES.length)];
    const steps = slow
      ? 64 + Math.floor(Math.random() * 14)
      : 24 + Math.floor(Math.random() * 10);
    rockets.push({
      x: sx,
      y: sy,
      vx: (tx - sx) / steps,
      vy: (ty - sy) / steps,
      ty,
      pal,
      shellType: shellType || (Math.random() > 0.4 ? "double" : "willow"),
      soundScale,
      slow,
      life: steps,
      trail: [],
    });
    playRocketWhoosh();
  }

  function spawnBurst(x, y, pal, shellType = "double", soundScale = 0.85, slow = false) {
    const colors = pal || PALETTES[Math.floor(Math.random() * PALETTES.length)];
    flashes.push({
      x,
      y,
      r: slow ? 162 : 108,
      color: colors[1],
      life: slow ? 52 : 26,
      maxLife: slow ? 52 : 26,
    });

    if (shellType === "ring") {
      // 双星光环礼花：几何感极强的慢扩同心光环 + 柔绯核心
      const outerN = 48;
      for (let i = 0; i < outerN; i++) {
        const ang = (Math.PI * 2 * i) / outerN;
        const spd = 2.75;
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 4,
          color: i % 2 === 0 ? "#fff9ee" : colors[1],
          life: 145,
          maxLife: 145,
          drag: 0.976,
          grav: 0.012,
          twinkle: true,
          trail: [],
        });
      }
      const innerN = 28;
      for (let i = 0; i < innerN; i++) {
        const ang = (Math.PI * 2 * i) / innerN;
        const spd = 1.55;
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 3,
          color: i % 2 === 0 ? colors[0] : "#ff8e6b",
          life: 125,
          maxLife: 125,
          drag: 0.974,
          grav: 0.012,
          twinkle: true,
          trail: [],
        });
      }
      playRealBurst(soundScale);
      return;
    }

    if (shellType === "crossette") {
      // 金雨裂变彗星：先长弧飞出，再在半空二次分裂绽放小星簇
      const comets = 10;
      for (let i = 0; i < comets; i++) {
        const ang = (Math.PI * 2 * i) / comets + (Math.random() - 0.5) * 0.14;
        const spd = 2.4 + Math.random() * 0.8;
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.28,
          size: 4,
          color: "#fff8e8",
          life: 108,
          maxLife: 108,
          drag: 0.975,
          grav: 0.022,
          twinkle: false,
          splitAt: 58 + Math.floor(Math.random() * 14),
          splitPal: colors,
          trail: [],
        });
      }
      playRealBurst(soundScale);
      return;
    }

    if (shellType === "crown") {
      // 锦冠黄金雨幕：超长滞空金丝如雨幕缓缓垂落
      const strands = 68;
      for (let i = 0; i < strands; i++) {
        const ang = (Math.PI * 2 * i) / strands + (Math.random() - 0.5) * 0.09;
        const spd = 1.6 + Math.random() * 2.5;
        const life = 185 + Math.floor(Math.random() * 48);
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd * 0.86,
          vy: Math.sin(ang) * spd * 0.82 - 0.35,
          size: Math.random() > 0.55 ? 4 : 3,
          color: i % 3 === 0 ? "#fff9ed" : (i % 3 === 1 ? "#ffd97d" : "#f0a458"),
          life,
          maxLife: life,
          drag: 0.974,
          grav: 0.03,
          twinkle: true,
          trail: [],
        });
      }
      playRealBurst(soundScale);
      return;
    }

    const outerCount = shellType === "willow" ? (slow ? 64 : 54) : (slow ? 72 : 60);
    for (let i = 0; i < outerCount; i++) {
      const ang = (Math.PI * 2 * i) / outerCount + (Math.random() - 0.5) * 0.08;
      const spdBase = shellType === "willow" ? 1.9 + Math.random() * 2.5 : 2.4 + Math.random() * 2.6;
      const spd = slow ? spdBase * 0.82 : spdBase;
      const life = slow
        ? (shellType === "willow" ? 150 + Math.floor(Math.random() * 34) : 132 + Math.floor(Math.random() * 30))
        : (shellType === "willow" ? 94 + Math.floor(Math.random() * 26) : 68 + Math.floor(Math.random() * 20));
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (slow ? 0.25 : 0.38),
        size: Math.random() > 0.62 ? 4 : 3,
        color: i % 3 === 0 ? colors[0] : colors[1],
        life,
        maxLife: life,
        drag: slow ? 0.976 : (shellType === "willow" ? 0.962 : 0.965),
        grav: slow ? (shellType === "willow" ? 0.032 : 0.022) : (shellType === "willow" ? 0.068 : 0.044),
        twinkle: Math.random() > 0.45,
        trail: [],
      });
    }

    const innerCount = shellType === "double" ? (slow ? 36 : 30) : 20;
    for (let i = 0; i < innerCount; i++) {
      const ang = (Math.PI * 2 * i) / innerCount + Math.random() * 0.2;
      const spd = (0.85 + Math.random() * 1.5) * (slow ? 0.85 : 1);
      const life = slow ? 115 + Math.floor(Math.random() * 26) : 56 + Math.floor(Math.random() * 20);
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (slow ? 0.12 : 0.2),
        size: 3,
        color: i % 2 === 0 ? colors[0] : colors[2],
        life,
        maxLife: life,
        drag: slow ? 0.972 : 0.96,
        grav: slow ? 0.018 : 0.036,
        twinkle: true,
        trail: [],
      });
    }

    playRealBurst(soundScale);
  }

  function spawnPixel2027(targetYRatio = 0.23, isHero = false) {
    if (!overlayEl) return;
    const rect = overlayEl.getBoundingClientRect();
    const word = "2027";
    const maxStep = isHero ? 11 : 9;
    const step = Math.max(6, Math.min(maxStep, Math.floor(rect.width / (isHero ? 29 : 35))));
    const totalW = (word.length * 6 - 1) * step;
    const startX = (rect.width - totalW) / 2;
    const startY = Math.max(68, rect.height * targetYRatio - 3.5 * step);
    textParticles = [];
    for (let ci = 0; ci < word.length; ci++) {
      const grid = DIGITS[word[ci]];
      if (!grid) continue;
      for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
          if (grid[r][c] !== "1") continue;
          textParticles.push({
            x: rect.width / 2 + (Math.random() - 0.5) * (isHero ? 320 : 260),
            y: rect.height * (isHero ? 0.52 : 0.44) + (Math.random() - 0.5) * 160,
            tx: startX + (ci * 6 + c) * step,
            ty: startY + r * step,
            size: Math.max(4, step - 1),
            color: (r + c) % 3 === 0 ? "#fff9ee" : (r % 2 === 0 ? "#ffd884" : "#f0945a"),
            alpha: 0,
            age: 0,
          });
        }
      }
    }
  }

  /* 切换两行寄语时在文字区域轻轻散落一簇暖金星尘 */
  function spawnQuoteSparkles() {
    if (!overlayEl) return;
    const rect = overlayEl.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height * 0.49;
    const cols = ["#fff8ea", "#ffd97d", "#ff9b75"];
    for (let i = 0; i < 34; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.6 + Math.random() * 2.2;
      particles.push({
        x: cx + (Math.random() - 0.5) * 150,
        y: cy + (Math.random() - 0.5) * 34,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.7 - 0.3,
        size: Math.random() > 0.6 ? 3 : 2,
        color: cols[i % cols.length],
        life: 38 + Math.floor(Math.random() * 22),
        maxLife: 60,
        drag: 0.94,
        grav: 0.018,
        twinkle: true,
        trail: [],
      });
    }
  }

  function tick() {
    if (!active || !ctx || !overlayEl) return;
    const rect = overlayEl.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    const now = Date.now() / 1000;

    // 星空
    for (const st of stars) {
      const a = 0.22 + 0.65 * (0.5 + 0.5 * Math.sin(now * st.sp + st.p));
      ctx.fillStyle = `rgba(255, 245, 224, ${a.toFixed(2)})`;
      ctx.fillRect(Math.round(st.x), Math.round(st.y), st.s, st.s);
    }

    // 缓缓飘升的暖金余烬浮尘
    for (const em of embers) {
      em.y += em.vy;
      em.x += em.vx + Math.sin(now + em.p) * 0.1;
      if (em.y < -6) { em.y = rect.height + 6; em.x = Math.random() * rect.width; }
      const a = 0.15 + 0.28 * (0.5 + 0.5 * Math.sin(now * 2 + em.p));
      ctx.fillStyle = `rgba(247, 209, 140, ${a.toFixed(2)})`;
      ctx.fillRect(Math.round(em.x), Math.round(em.y), em.s, em.s);
    }

    // 环境光晕
    for (let i = flashes.length - 1; i >= 0; i--) {
      const fl = flashes[i];
      fl.life -= 1;
      if (fl.life <= 0) { flashes.splice(i, 1); continue; }
      const a = (fl.life / fl.maxLife) * 0.25;
      const grad = ctx.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, fl.r);
      grad.addColorStop(0, fl.color);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = a;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 升空火箭
    for (let i = rockets.length - 1; i >= 0; i--) {
      const rk = rockets[i];
      rk.trail.push({ x: rk.x, y: rk.y });
      if (rk.trail.length > (rk.slow ? 18 : 11)) rk.trail.shift();
      rk.x += rk.vx;
      rk.y += rk.vy;
      rk.life -= 1;
      for (let t = 0; t < rk.trail.length; t++) {
        const pt = rk.trail[t];
        ctx.fillStyle = `rgba(250, 216, 142, ${(((t + 1) / rk.trail.length) * 0.72).toFixed(2)})`;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), t > 6 ? 3 : 2, t > 6 ? 3 : 2);
      }
      ctx.fillStyle = "#fffaf0";
      ctx.fillRect(Math.round(rk.x) - 1, Math.round(rk.y) - 1, 4, 4);
      if (rk.life <= 0 || rk.y <= rk.ty) {
        spawnBurst(rk.x, rk.y, rk.pal, rk.shellType, rk.soundScale, rk.slow);
        rockets.splice(i, 1);
      }
    }

    // 绽放像素余烬
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (p.trail.length > 5) p.trail.shift();
      p.trail.push({ x: p.x, y: p.y });
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.grav;
      p.life -= 1;
      if (p.splitAt && p.life === p.splitAt) {
        const spPal = p.splitPal || PALETTES[0];
        for (let k = 0; k < 8; k++) {
          const sa = (Math.PI * 2 * k) / 8 + Math.random() * 0.25;
          const ss = 1.05 + Math.random() * 0.65;
          particles.push({
            x: p.x,
            y: p.y,
            vx: Math.cos(sa) * ss,
            vy: Math.sin(sa) * ss,
            size: 3,
            color: k % 2 === 0 ? "#fffaf0" : spPal[1],
            life: 72 + Math.floor(Math.random() * 20),
            maxLife: 92,
            drag: 0.962,
            grav: 0.028,
            twinkle: true,
            trail: [],
          });
        }
        particles.splice(i, 1);
        continue;
      }
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      const baseA = Math.min(1, p.life / (p.maxLife * 0.5));
      const tw = p.twinkle ? (0.52 + 0.48 * Math.sin(now * 26 + p.x)) : 1;
      for (let t = 0; t < p.trail.length; t++) {
        const pt = p.trail[t];
        ctx.globalAlpha = baseA * ((t + 1) / (p.trail.length + 1)) * 0.36;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 2, 2);
      }
      ctx.globalAlpha = baseA * tw;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 像素 2027 呼吸微光（开场页 + 进入 2027 烟花大幕，大幕里更慢更梦幻）
    if ((slideIdx === 0 || celebrationMode) && textParticles.length) {
      const ease = celebrationMode ? 0.034 : 0.088;
      const fadeFrames = celebrationMode ? 62 : 24;
      for (const tp of textParticles) {
        tp.age += 1;
        tp.x += (tp.tx - tp.x) * ease;
        tp.y += (tp.ty - tp.y) * ease;
        tp.alpha = Math.min(1, tp.age / fadeFrames);
        const tw = 0.8 + 0.2 * Math.sin(now * 3.2 + tp.tx * 0.08);
        ctx.globalAlpha = tp.alpha * tw;
        ctx.fillStyle = tp.color;
        ctx.fillRect(Math.round(tp.x), Math.round(tp.y), tp.size, tp.size);
      }
      ctx.globalAlpha = 1;
    }

    rafId = requestAnimationFrame(tick);
  }

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtDur(mins) {
    const m = Math.max(0, Math.round(mins || 0));
    const h = Math.floor(m / 60);
    const rem = m % 60;
    if (h <= 0) return `${rem} 分钟`;
    if (rem === 0) return `${h} 小时`;
    return `${h} 小时 ${rem} 分`;
  }

  /* 11 发喜庆盛大开场齐射！ */
  function launchGrandOpening() {
    spawnRocket(0.5, 0.2, "double", 1.0);
    schedule(() => spawnRocket(0.2, 0.25, "willow", 0.85), 140);
    schedule(() => spawnRocket(0.8, 0.24, "willow", 0.85), 240);
    schedule(() => spawnRocket(0.35, 0.14, "double", 0.9), 480);
    schedule(() => spawnRocket(0.65, 0.16, "double", 0.9), 620);
    schedule(() => spawnRocket(0.14, 0.34, "double", 0.7), 860);
    schedule(() => spawnRocket(0.86, 0.32, "double", 0.7), 960);
    schedule(() => spawnPixel2027(), 1020);
    schedule(() => spawnRocket(0.42, 0.26, "willow", 0.85), 1280);
    schedule(() => spawnRocket(0.58, 0.28, "willow", 0.85), 1460);
    schedule(() => spawnRocket(0.26, 0.18, "double", 0.75), 1820);
    schedule(() => spawnRocket(0.74, 0.19, "double", 0.75), 1980);
  }

  function launchFinaleSalvo() {
    spawnRocket(0.22, 0.22, "double", 0.95);
    schedule(() => spawnRocket(0.78, 0.22, "double", 0.95), 160);
    schedule(() => spawnRocket(0.5, 0.13, "willow", 1.0), 340);
    schedule(() => spawnRocket(0.33, 0.28, "willow", 0.8), 640);
    schedule(() => spawnRocket(0.67, 0.27, "double", 0.8), 780);
    schedule(() => spawnRocket(0.16, 0.3, "willow", 0.7), 1080);
    schedule(() => spawnRocket(0.84, 0.29, "willow", 0.7), 1220);
  }

  const FINALE_SHELLS = ["crown", "crossette", "ring", "double"];
  let finaleShellIdx = 0;

  function startAmbientSalvo(slow = false) {
    if (burstTimer) clearInterval(burstTimer);
    burstTimer = setInterval(() => {
      if (!active) return;
      if (slow) {
        if (rockets.length < 4) {
          const shA = FINALE_SHELLS[finaleShellIdx % FINALE_SHELLS.length];
          const shB = FINALE_SHELLS[(finaleShellIdx + 1) % FINALE_SHELLS.length];
          finaleShellIdx += 1;
          spawnRocket(0.16 + Math.random() * 0.28, 0.16 + Math.random() * 0.18, shA, 0.8, true);
          schedule(() => spawnRocket(0.56 + Math.random() * 0.28, 0.16 + Math.random() * 0.18, shB, 0.72, true), 340);
        }
      } else if (rockets.length < 4) {
        spawnRocket(undefined, undefined, undefined, 0.65, false);
        if (Math.random() > 0.38) schedule(() => spawnRocket(undefined, undefined, undefined, 0.55, false), 240);
      }
    }, slow ? 1950 : 1350);
  }

  function shortKw(raw, maxLen = 12) {
    const cleaned = String(raw || "")
      .replace(/\s+/g, " ")
      .replace(/^["'“”‘’「」『』#]+|["'“”‘’「」『』#]+$/g, "")
      .trim();
    if (!cleaned) return "";
    // 优先按自然短句/逗号切分，避免硬生生拦腰截断词语
    const clauses = cleaned.split(/[，。！？；,.!?;]/).map((s) => s.trim()).filter(Boolean);
    const shortClause = clauses.find((c) => c.length >= 2 && c.length <= maxLen);
    const base = shortClause || (clauses[0] && clauses[0].length >= 2 ? clauses[0] : cleaned);
    if (base.length <= maxLen) return base;
    return base.slice(0, maxLen) + "…";
  }

  function pickKeywords(arr, max = 3, maxLen = 10) {
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      const kw = shortKw(item, maxLen);
      if (!kw || seen.has(kw)) continue;
      seen.add(kw);
      out.push(kw);
      if (out.length >= max) break;
    }
    return out;
  }

  function prettyDate(dateStr) {
    if (!dateStr) return "";
    const m = String(dateStr).match(/(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return "";
    return `${Number(m[2])}月${Number(m[3])}日`;
  }

  /* 跨所有板块挖掘「最晚写下的一刻」及其对应关键词 */
  function findLatestNightMoment(state) {
    const candidates = [];
    const add = (ts, kindLabel, kwRaw) => {
      if (!ts) return;
      const str = String(ts).replace("T", " ");
      const m = str.match(/(\d{4}-\d{2}-\d{2})?\s*(\d{2}):(\d{2})/);
      if (!m) return;
      const h = Number(m[2]);
      const min = Number(m[3]);
      let score = h * 60 + min;
      if (h < 5) score += 1440; // 凌晨 00:00–04:59 视为最晚
      candidates.push({
        date: m[1] || "",
        hhmm: `${m[2]}:${m[3]}`,
        h,
        score,
        kindLabel,
        kw: shortKw(kwRaw, 12),
      });
    };

    // 碎碎念（真实字段：summary / timestamp）
    (state.changelog || []).filter((l) => l.type === "note" && !l.system).forEach((n) => {
      const nText = n.summary || n.text || "";
      add(n.timestamp || n.createdAt || `${n.date || ""} ${n.time || ""}`, "碎碎念", nText || n.tag);
    });
    // 日子感受
    (state.days || []).forEach((d) => {
      if (Array.isArray(d.notes) && d.notes.length) {
        d.notes.forEach((n) => add(n.at, "一段感受", n.text || d.title));
      } else if (d.createdAt) {
        add(d.createdAt, "一个日子", d.title || d.note);
      }
    });
    // 睡眠开始时间
    (state.sleepLogs || []).forEach((r) => {
      if (r.startAt) {
        const dt = new Date(r.startAt);
        const ds = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
        const hm = `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
        add(`${ds} ${hm}`, r.kind === "nap" ? "午睡" : "入睡", r.kind === "nap" ? "午后小憩" : "晚安");
      }
    });
    // 记账（真实字段：timestamp / note）
    (state.transactions || []).forEach((t) => {
      const ts = t.timestamp || t.createdAt || (t.time ? `${t.date || ""} ${t.time}` : "");
      if (ts) {
        add(ts, "一笔账", t.note || t.category);
      }
    });

    if (!candidates.length) return null;
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0];
  }

  /* 读取游戏屋真实战绩（零记录预览模式下忽略） */
  function readGameSummary() {
    if (forceEmptyMode) return null;
    try {
      const best = JSON.parse(localStorage.getItem("optivibe_game_best_v2") || "{}") || {};
      const dex = JSON.parse(localStorage.getItem("optivibe_fish_dex_v1") || "{}") || {};
      const stack = Number(best.stack) || 0;
      const run = Number(best.run) || 0;
      const fishTotal = Number(dex.total) || 0;
      const fishKinds = dex.caught && typeof dex.caught === "object" ? Object.keys(dex.caught).length : 0;
      if (!stack && !run && !fishTotal) return null;
      return { stack, run, fishTotal, fishKinds };
    } catch {
      return null;
    }
  }

  function buildSlides(state) {
    const D = window.LifeOSDate;
    const who = (state.profile && state.profile.name) || "你";
    const dayCount = state.startedAt ? D.dayCountSince(state.startedAt) : 1;
    const startedDot = state.startedAt ? state.startedAt.split(" ")[0].replace(/-/g, ".") : "";
    const editionTitle = dayCount >= 60 ? "2026 年度回顾" : "2026 · 初遇小结";

    const notes = (state.changelog || []).filter((l) => l.type === "note" && !l.system);
    const sleepAll = state.sleepLogs || [];
    const nights = sleepAll.filter((r) => r.kind !== "nap");
    const naps = sleepAll.filter((r) => r.kind === "nap");
    const txs = state.transactions || [];
    const quests = state.quests || [];
    const doneQ = quests.filter((q) => q.done);
    const daysArr = state.days || [];
    const gameSum = readGameSummary();
    const totalActivity = notes.length + sleepAll.length + txs.length + doneQ.length + daysArr.length + (gameSum ? 1 : 0);
    const echoPool = []; // 收集跨模块关键词，在收尾页轻巧回响

    const out = [
      {
        id: "intro",
        eyebrow: totalActivity === 0 ? "2027 · 新年快乐" : editionTitle,
        big: "",
        unit: "",
        title: `新年快乐，${who}`,
        desc: totalActivity === 0
          ? (startedDot
            ? `点一串暖烟花迎新啦！从 ${startedDot} 起相伴 ${dayCount} 天，好日子才刚开场。`
            : `点一串暖烟花迎新啦！愿漫天星光和灯火，把你的新年照得亮堂堂的。`)
          : (startedDot
            ? `从 ${startedDot} 亮起这盏灯，陪你走过 ${dayCount} 天。今晚烟花升空，想轻轻念给你听，这一年你是怎么走过来的。`
            : `今晚烟花升空，想轻轻念给你听，这一年你是怎么走过来的。`),
        isIntro: true,
      },
    ];

    if (totalActivity === 0) {
      // 完全零记录：温馨又喜庆的保底方案（无板块标签，靠文字温柔衔接）
      out.push({
        id: "blank-welcome",
        eyebrow: "",
        big: "2027",
        unit: "",
        title: "干干净净，正好装下新一年",
        desc: "这里还没有急着写满过去，刚好留作一张暖乎乎的新年贺卡。接下来所有的好消息、小确幸和热气腾腾的日子，都会从这里慢慢长出来。",
      });
      out.push({
        id: "blank-promise",
        eyebrow: "",
        big: "",
        unit: "",
        title: "于是好运正在路上",
        desc: "不用急着填满每一天。开心了来记一句，困了就早点睡，想见的人就挂在首页。2027，这里一直亮着暖灯陪你过节。",
      });
    } else {
      // 有记录：去掉生硬的板块名与编号，纯靠文字的先后顺序自然递进
      const chapters = [];
      let diaryKwForEcho = "";
      let assetKwForEcho = "";
      let questKwForEcho = "";
      let gameKwForEcho = "";
      let dayKwForEcho = "";

      // 1. 夜晚与休息
      if (nights.length > 0 || naps.length > 0) {
        const avg = nights.length
          ? Math.round(nights.reduce((s, r) => s + (r.mins || 0), 0) / nights.length)
          : 0;
        const longestRec = nights.length
          ? nights.reduce((a, b) => ((b.mins || 0) > (a.mins || 0) ? b : a))
          : null;
        const longDate = longestRec ? prettyDate(longestRec.date) : "";
        let desc;
        if (nights.length === 1) {
          const only = nights[0];
          const dStr = prettyDate(only.date);
          desc = (only.mins || 0) < 30
            ? `${dStr ? dStr + " " : ""}就算只是 ${fmtDur(only.mins)} 的轻试，也算你在这里落下了第一声晚安${naps.length > 0 ? `，另有 ${naps.length} 次午后小憩` : ""}。往后每一晚，都愿你睡得更沉更稳。`
            : `${dStr ? dStr + " " : ""}那场 ${fmtDur(only.mins)} 的好梦，是你在这里留下的第一份安稳${naps.length > 0 ? `，还有 ${naps.length} 次午后小憩` : ""}。往后每一晚，也都值得睡得踏实。`;
        } else if (nights.length >= 2) {
          desc = `从${longDate ? ` ${longDate} ` : " "}那场 ${fmtDur(longestRec.mins)} 的好梦，到平均每晚 ${fmtDur(avg)} 的安稳${naps.length > 0 ? `，还有 ${naps.length} 次午后小憩` : ""}。你在慢慢把自己照顾得很好。`;
        } else {
          desc = `在忙里偷闲的 ${naps.length} 个午后，你记得给自己留了一点安静。闭眼歇一会儿，也是一种温柔的自律。`;
        }
        chapters.push({
          id: "sleep",
          firstTitle: nights.length > 0 ? "先说说你的夜晚" : "先说说午后的停顿",
          midTitle: nights.length > 0 ? "先说说你的夜晚" : "午后悄悄充过的电",
          big: nights.length > 0 ? String(nights.length) : String(naps.length),
          unit: nights.length > 0 ? "晚" : "次午睡",
          desc,
        });
      }

      // 2. 日常与烟火滋味
      if (txs.length > 0) {
        const catMap = {};
        let expSum = 0;
        for (const t of txs) {
          if (t.type === "expense") {
            const amt = Number(t.amount) || 0;
            expSum += amt;
            const c = t.category || "其他";
            catMap[c] = (catMap[c] || 0) + amt;
          }
        }
        const topCats = Object.entries(catMap).sort((a, b) => b[1] - a[1]).slice(0, 2).map((x) => x[0]);
        if (topCats[0]) assetKwForEcho = topCats[0];
        chapters.push({
          id: "assets",
          firstTitle: "这一年的烟火滋味",
          midTitle: "再说说烟火滋味",
          big: String(txs.length),
          unit: "笔",
          desc: topCats.length >= 2
            ? `这一年里，你常把心意花在「${topCats[0]}」和「${topCats[1]}」上。每一笔都不只是数字，而是你把寻常过出热气的证明。`
            : topCats.length === 1
              ? `这一年里，你最常为「${topCats[0]}」停下脚步。每一笔都不只是数字，而是你认真宠爱自己的证据。`
              : "每一笔来往都安安稳稳落在你的账本里，不慌不忙，自有分寸。",
          moneyTotal: expSum > 0 ? `¥${expSum.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}` : "",
        });
      }

      // 3. 奔忙与完成
      if (doneQ.length > 0) {
        const qKws = pickKeywords(doneQ.map((q) => q.title), 2, 10);
        if (qKws[0]) questKwForEcho = qKws[0];
        chapters.push({
          id: "quests",
          firstTitle: "那些奔忙过的时刻",
          midTitle: "而那些奔忙的时刻",
          big: String(doneQ.length),
          unit: "件",
          desc: qKws.length >= 2
            ? `从「${qKws[0]}」到「${qKws[1]}」，你把散落的心事一件件落到实处。世界很吵，可你一直按自己的步调往前走。`
            : qKws.length === 1
              ? `记得搞定「${qKws[0]}」的那一刻吗？世界很吵，可你一直按自己的步调，把该做的事温柔地完成了。`
              : "每一件亲手划掉的小事，都在悄悄替你攒下底气。",
        });
      }

      // 4. 忙里偷闲的玩耍（游戏屋）
      if (gameSum) {
        const parts = [];
        if (gameSum.stack > 0) parts.push(`在「叠高塔」堆到 ${gameSum.stack} 分`);
        if (gameSum.run > 0) parts.push(`在「村外跑酷」跑到 ${gameSum.run} 分`);
        if (gameSum.fishTotal > 0) {
          parts.push(`在「村口垂钓」钓起 ${gameSum.fishTotal} 条鱼${gameSum.fishKinds > 0 ? `、解锁 ${gameSum.fishKinds} 种图鉴` : ""}`);
        }
        let big = "";
        let unit = "";
        if (gameSum.fishTotal > 0) {
          big = String(gameSum.fishTotal);
          unit = "条鱼";
          gameKwForEcho = "村口垂钓";
        } else if (gameSum.stack >= gameSum.run && gameSum.stack > 0) {
          big = String(gameSum.stack);
          unit = "分";
          gameKwForEcho = "叠高塔";
        } else if (gameSum.run > 0) {
          big = String(gameSum.run);
          unit = "分";
          gameKwForEcho = "村外跑酷";
        }
        chapters.push({
          id: "games",
          firstTitle: "你留给自己的贪玩",
          midTitle: "忙里偷闲的欢喜",
          big,
          unit,
          desc: parts.length
            ? `好在你没忘了怎么玩。${parts.join("，")}。那些放空的片刻，其实是在偷偷替自己把电充满。`
            : "好在你没忘了怎么玩，忙碌之余一直留着一点轻快的时光给自己。",
        });
      }

      // 5. 慢慢落进字里
      if (notes.length > 0) {
        const tagMap = {};
        for (const n of notes) {
          const t = (n.tag || "").trim();
          if (t) tagMap[t] = (tagMap[t] || 0) + 1;
        }
        const topTag = Object.entries(tagMap).sort((a, b) => b[1] - a[1])[0]?.[0] || "";
        const noteKws = pickKeywords(notes.map((n) => n.summary || n.text || ""), 2, 12);
        const sampleDate = prettyDate(notes[0].date);
        const crispNoteKw = noteKws.find((k) => !k.endsWith("…") && k.length <= 10);
        if (crispNoteKw) diaryKwForEcho = crispNoteKw;
        else if (topTag && topTag !== "随记") diaryKwForEcho = topTag;

        let desc;
        if (noteKws.length >= 2) {
          desc = `「${noteKws[0]}」「${noteKws[1]}」……那些来不及说出口的心绪，都被你轻轻留在了纸页上。往后翻看，风里一定还留着当时的温度。`;
        } else if (noteKws.length === 1) {
          desc = `记得 ${sampleDate || "那天"} 写下的「${noteKws[0]}」。短短几个字，却藏着你独有的心绪，往后再看，仍会想起当时的温度。`;
        } else {
          desc = "那些转瞬即逝的小念头，都被你安稳地夹进岁月的页脚了。";
        }
        chapters.push({
          id: "diary",
          firstTitle: "慢慢落进字里的心绪",
          midTitle: "慢慢落进字里",
          big: String(notes.length),
          unit: "条",
          desc,
        });
      }

      // 6. 直到最深的那一夜
      const latest = findLatestNightMoment(state);
      if (latest) {
        const datePretty = prettyDate(latest.date);
        const hasKw = Boolean(latest.kw && latest.kw !== "晚安" && latest.kw !== "午后小憩");
        const actionPhrase = hasKw
          ? `留下一句「${latest.kw}」`
          : (latest.kindLabel === "入睡"
            ? "道了一声晚安"
            : latest.kindLabel === "午睡"
              ? "歇了一个午觉"
              : `记下${latest.kindLabel}`);
        let warmStory;
        if (latest.h < 5) {
          warmStory = `${datePretty ? datePretty + " " : ""}凌晨的风都歇了，你还在这里${actionPhrase}。谢谢你在最安静的时刻，仍愿意回到这个只属于你的角落。`;
        } else if (latest.h >= 21) {
          warmStory = `${datePretty ? datePretty + "的" : ""}夜灯下，你在 ${latest.hhmm} 悄悄${actionPhrase}。那些无人催促的深夜，其实都被这里温柔地收好了。`;
        } else {
          warmStory = `${datePretty ? datePretty + " " : ""}${latest.hhmm}，你从忙碌里抽出一小会儿，悄悄${actionPhrase}。日子再快，你也有好好守住自己的节奏。`;
        }
        chapters.push({
          id: "latest-moment",
          firstTitle: `${datePretty ? datePretty + "的" : "那天"}那盏灯`,
          midTitle: latest.h < 5 || latest.h >= 21 ? "直到最深的那一夜" : "还有那一刻的停顿",
          big: latest.hhmm,
          unit: "",
          desc: warmStory,
        });
      }

      // 7. 于是有了值得盼望的日子
      if (daysArr.length > 0) {
        const firstDay = daysArr[0];
        const dayTitleKws = pickKeywords(daysArr.map((d) => d.title || "重要的日子"), 2, 10);
        const firstTitle = dayTitleKws[0] || "重要的日子";
        const latestNoteObj = Array.isArray(firstDay.notes) && firstDay.notes.length
          ? firstDay.notes[firstDay.notes.length - 1]
          : null;
        const noteText = latestNoteObj ? latestNoteObj.text : (firstDay.note || "");
        const noteKw = shortKw(noteText, 10);
        const noteDate = latestNoteObj ? prettyDate(String(latestNoteObj.at || "").split(" ")[0]) : "";
        dayKwForEcho = firstTitle;

        let desc;
        if (noteKw && noteKw !== firstTitle) {
          desc = `你把「${dayTitleKws.join("」和「")}」郑重放进日历，也曾在${noteDate ? ` ${noteDate} ` : " "}留下一句「${noteKw}」。时间会走远，但你的牵挂一直有地方安放。`;
        } else if (dayTitleKws.length >= 2) {
          desc = `你把「${dayTitleKws[0]}」和「${dayTitleKws[1]}」郑重放进了日历，往后的每一个明天，也因此多了一点值得盼望的光。`;
        } else {
          desc = `你把「${firstTitle}」放进日历，也放进了往后的期待里。有些日子不必盛大，被你记住就很珍贵。`;
        }
        chapters.push({
          id: "days",
          firstTitle: `刻进日历的「${firstTitle}」`,
          midTitle: "于是有了值得盼望的日子",
          big: String(daysArr.length),
          unit: "个",
          desc,
        });
      }

      // 不显示任何生硬板块名与序号，靠递进式标题与句子自然串联
      chapters.forEach((ch, idx) => {
        out.push({
          id: ch.id,
          eyebrow: "",
          big: ch.big,
          unit: ch.unit,
          title: idx === 0 ? ch.firstTitle : ch.midTitle,
          desc: ch.desc,
          moneyTotal: ch.moneyTotal || "",
        });
      });

      // 按最有个人意义顺序回响到终章总结
      if (dayKwForEcho) echoPool.push(dayKwForEcho);
      if (diaryKwForEcho) echoPool.push(diaryKwForEcho);
      if (questKwForEcho) echoPool.push(questKwForEcho);
      if (gameKwForEcho) echoPool.push(gameKwForEcho);
      if (assetKwForEcho) echoPool.push(assetKwForEcho);
    }

    const echoKws = pickKeywords(echoPool, 3, 12);
    const finaleDesc = totalActivity === 0
      ? "过去这一页干干净净，正好留作序章。现在，一起亲手点亮属于你的 2027 吧。"
      : echoKws.length >= 1
        ? `回望这一路，有「${echoKws.join("」「")}」，也有你留下的晚安与灯火。所有走过的寻常路，都已经温柔地落在身后。`
        : "回望这一路，你留下的每一个足迹，都是生活认真回抱你的证据。所有走过的寻常路，都已经温柔地落在身后。";

    out.push({
      id: "finale",
      eyebrow: totalActivity === 0 ? "2026 · 初遇留白" : "2026 · 岁末收笔",
      big: "2026",
      unit: "",
      title: totalActivity === 0 ? "准备好了吗" : "这一年的你，已经很棒了",
      desc: finaleDesc,
      isFinale: true,
    });

    return out;
  }

  function renderCelebrationQuote(pair) {
    const l1 = document.getElementById("ny-cel-l1");
    const l2 = document.getElementById("ny-cel-l2");
    if (!l1 || !l2 || !pair) return;
    l1.textContent = pair[0];
    l2.textContent = pair[1];
  }

  function revealCelebrationLines(l1Delay = 0, l2Delay = 1250) {
    const l1 = document.getElementById("ny-cel-l1");
    const l2 = document.getElementById("ny-cel-l2");
    if (!l1 || !l2) return;
    l1.classList.remove("is-in", "is-out");
    l2.classList.remove("is-in", "is-out");
    schedule(() => {
      void l1.offsetWidth;
      l1.classList.add("is-in");
    }, l1Delay);
    schedule(() => {
      void l2.offsetWidth;
      l2.classList.add("is-in");
    }, l2Delay);
  }

  function switchCelebrationQuote() {
    if (!celebrationMode || quoteSwitching) return;
    const l1 = document.getElementById("ny-cel-l1");
    const l2 = document.getElementById("ny-cel-l2");
    if (!l1 || !l2) return;
    quoteSwitching = true;
    l1.classList.remove("is-in");
    l2.classList.remove("is-in");
    l1.classList.add("is-out");
    l2.classList.add("is-out");
    spawnQuoteSparkles();
    schedule(() => {
      quoteIdx = (quoteIdx + 1) % CELEBRATION_QUOTES.length;
      renderCelebrationQuote(CELEBRATION_QUOTES[quoteIdx]);
      revealCelebrationLines(0, 1150);
      schedule(() => { quoteSwitching = false; }, 1250);
    }, 420);
  }

  function enterCelebration() {
    celebrationMode = true;
    quoteIdx = 0;
    quoteSwitching = false;
    clearTimers();

    // 从零开始：静下心清空上一幕残留，留出短暂深空再亲手点燃
    rockets = [];
    particles = [];
    flashes = [];
    textParticles = [];

    const stage = document.getElementById("ny-stage");
    const cel = document.getElementById("ny-celebration");
    const foot = document.getElementById("ny-cel-foot");
    const l1 = document.getElementById("ny-cel-l1");
    const l2 = document.getElementById("ny-cel-l2");
    if (stage) stage.hidden = true;
    if (cel) cel.hidden = false;
    if (foot) foot.classList.remove("is-in");
    if (l1) l1.classList.remove("is-in", "is-out");
    if (l2) l2.classList.remove("is-in", "is-out");

    renderCelebrationQuote(CELEBRATION_QUOTES[0]);
    // 不断拍无缝升级为更盛大的 G 大调仪式版配乐（零跳切、零尴尬空拍）
    setScoreMode("finale");

    // 全程绚烂的慢动作烟花大幕（不只是单一圆弧，而是层层接续、始终精彩）：
    // 第一幕：中央双星光环 + 两侧锦冠金幕齐升
    schedule(() => spawnRocket(0.5, 0.23, "ring", 1.15, true), 150);
    schedule(() => spawnRocket(0.22, 0.3, "crown", 0.85, true), 380);
    schedule(() => spawnRocket(0.78, 0.3, "crown", 0.85, true), 520);

    // 第二幕：5 发扇形金瀑 + 半空裂变彗星横贯夜空
    const fanArc = [
      { x: 0.16, y: 0.34, sh: "crown", sc: 0.85, dt: 1550 },
      { x: 0.33, y: 0.23, sh: "crossette", sc: 0.92, dt: 1690 },
      { x: 0.5, y: 0.16, sh: "crown", sc: 1.12, dt: 1830 },
      { x: 0.67, y: 0.23, sh: "crossette", sc: 0.92, dt: 1970 },
      { x: 0.84, y: 0.34, sh: "crown", sc: 0.85, dt: 2110 },
    ];
    fanArc.forEach((f) => {
      schedule(() => spawnRocket(f.x, f.y, f.sh, f.sc, true), f.dt);
    });

    // 第三幕：高空双牡丹与光环接续绽放，像素 2027 于漫天余烬间汇聚成形
    schedule(() => spawnRocket(0.3, 0.2, "double", 0.88, true), 2950);
    schedule(() => spawnRocket(0.7, 0.2, "double", 0.88, true), 3120);
    schedule(() => spawnPixel2027(0.25, true), 3050);

    // 第四幕：逐行浮现两行寄语时，两侧持续有裂变星与光环映衬，每一秒都丰盈动人
    revealCelebrationLines(4350, 5750);
    schedule(() => {
      spawnQuoteSparkles();
      spawnRocket(0.18, 0.26, "crossette", 0.82, true);
      spawnRocket(0.82, 0.26, "crown", 0.82, true);
    }, 4350);
    schedule(() => {
      spawnRocket(0.24, 0.22, "ring", 0.82, true);
      spawnRocket(0.76, 0.22, "crossette", 0.82, true);
    }, 5750);

    schedule(() => {
      if (foot) foot.classList.add("is-in");
    }, 7050);
    schedule(() => startAmbientSalvo(true), 7100);
  }

  function exitCelebrationToReview() {
    celebrationMode = false;
    quoteSwitching = false;
    clearTimers();
    const stage = document.getElementById("ny-stage");
    const cel = document.getElementById("ny-celebration");
    if (cel) cel.hidden = true;
    if (stage) stage.hidden = false;
    setScoreMode("intro");
    goSlide(0);
    launchGrandOpening();
    startAmbientSalvo();
  }

  function renderSlide() {
    const card = document.getElementById("ny-card");
    const dotsEl = document.getElementById("ny-dots");
    if (!card) return;
    const s = slides[slideIdx];
    if (!s) return;

    const moneyHtml = s.moneyTotal
      ? `<div class="ny-money-row"><span class="ny-money-val">${hideMoney ? "¥****" : esc(s.moneyTotal)}</span><button type="button" class="ny-eye-btn" id="btn-ny-eye">${hideMoney ? "显示金额" : "隐藏金额"}</button></div>`
      : "";

    const bigHtml = s.big
      ? `<div class="ny-big-row"><strong>${esc(s.big)}</strong>${s.unit ? `<span>${esc(s.unit)}</span>` : ""}</div>`
      : "";

    const navHtml = s.isFinale
      ? `<button type="button" class="ny-btn ny-btn-ghost" id="btn-ny-replay">再看一遍</button>
         <button type="button" class="ny-btn ny-btn-primary" id="btn-ny-enter">进入 2027 ›</button>`
      : `${slideIdx > 0 ? `<button type="button" class="ny-btn ny-btn-ghost" id="btn-ny-prev">上一页</button>` : `<span class="ny-spacer"></span>`}
         <button type="button" class="ny-btn ny-btn-primary" id="btn-ny-next">${s.isIntro ? "翻开小结 ›" : "下一页 ›"}</button>`;

    card.className = "ny-card";
    void card.offsetWidth;
    card.classList.add("is-anim");
    if (s.isIntro) card.classList.add("is-intro");
    if (s.isFinale) card.classList.add("is-finale");

    const eyebrowHtml = s.eyebrow
      ? `<span class="ny-eyebrow">${esc(s.eyebrow)}</span>`
      : "";

    card.innerHTML = `
      ${eyebrowHtml}
      ${bigHtml}
      <h2 class="ny-title">${esc(s.title)}</h2>
      <p class="ny-desc">${esc(s.desc)}</p>
      ${moneyHtml}
      <div class="ny-actions">${navHtml}</div>
    `;

    if (dotsEl) {
      dotsEl.innerHTML = slides
        .map((_, i) => `<i class="${i === slideIdx ? "active" : ""}"></i>`)
        .join("");
    }

    document.getElementById("btn-ny-prev")?.addEventListener("click", (e) => {
      e.stopPropagation();
      goSlide(slideIdx - 1);
    });
    document.getElementById("btn-ny-next")?.addEventListener("click", (e) => {
      e.stopPropagation();
      goSlide(slideIdx + 1);
    });
    document.getElementById("btn-ny-replay")?.addEventListener("click", (e) => {
      e.stopPropagation();
      clearTimers();
      goSlide(0);
      launchGrandOpening();
      startAmbientSalvo();
    });
    document.getElementById("btn-ny-enter")?.addEventListener("click", (e) => {
      e.stopPropagation();
      enterCelebration();
    });
    document.getElementById("btn-ny-eye")?.addEventListener("click", (e) => {
      e.stopPropagation();
      hideMoney = !hideMoney;
      renderSlide();
    });
  }

  function goSlide(idx) {
    slideIdx = Math.max(0, Math.min(slides.length - 1, idx));
    if (slideIdx === 0) spawnPixel2027(0.23, false);
    if (slideIdx === slides.length - 1) launchFinaleSalvo();
    renderSlide();
  }

  function ensureOverlayDom() {
    if (overlayEl) return;
    overlayEl = document.createElement("div");
    overlayEl.id = "ny-overlay";
    overlayEl.className = "ny-overlay";
    overlayEl.hidden = true;
    overlayEl.innerHTML = `
      <canvas id="ny-canvas" class="ny-canvas"></canvas>
      <div class="ny-stage" id="ny-stage">
        <div class="ny-card" id="ny-card"></div>
        <div class="ny-dots" id="ny-dots"></div>
      </div>
      <div class="ny-celebration" id="ny-celebration" hidden>
        <div class="ny-cel-quote" id="ny-cel-quote" title="轻点换一句">
          <span class="ny-cel-line" id="ny-cel-l1"></span>
          <span class="ny-cel-line" id="ny-cel-l2"></span>
        </div>
        <div class="ny-cel-foot" id="ny-cel-foot">
          <div class="ny-cel-btns">
            <button type="button" class="ny-cel-pill" id="btn-ny-back">回看 2026 小结</button>
            <button type="button" class="ny-cel-pill is-go" id="btn-ny-home">走进营地 ›</button>
          </div>
        </div>
      </div>
    `;
    const host = document.getElementById("phone-app") || document.body;
    host.appendChild(overlayEl);
    canvas = document.getElementById("ny-canvas");
    ctx = canvas.getContext("2d");

    document.getElementById("ny-cel-quote")?.addEventListener("click", (e) => {
      e.stopPropagation();
      switchCelebrationQuote();
    });
    document.getElementById("btn-ny-home")?.addEventListener("click", (e) => {
      e.stopPropagation();
      close();
    });
    document.getElementById("btn-ny-back")?.addEventListener("click", (e) => {
      e.stopPropagation();
      exitCelebrationToReview();
    });

    window.addEventListener("resize", () => active && resizeCanvas());
  }

  function open(state, markSeen = true, opts = null) {
    lastState = state || {};
    if (opts) callbacks = { onOpen: opts.onOpen || null, onClose: opts.onClose || null };
    hideMoney = true;
    celebrationMode = false;
    quoteSwitching = false;
    clearTimers();
    ensureOverlayDom();
    const stage = document.getElementById("ny-stage");
    const cel = document.getElementById("ny-celebration");
    if (stage) stage.hidden = false;
    if (cel) cel.hidden = true;
    slides = buildSlides(lastState);
    slideIdx = 0;
    rockets = [];
    particles = [];
    flashes = [];
    textParticles = [];
    active = true;
    overlayEl.hidden = false;
    resizeCanvas();
    if (typeof callbacks.onOpen === "function") callbacks.onOpen();
    renderSlide();
    startNewYearScore();
    launchGrandOpening();
    startAmbientSalvo();

    if (markSeen) {
      try { localStorage.setItem(SEEN_KEY, "1"); } catch {}
      try { document.dispatchEvent(new Event("optivibe-ny-unlock")); } catch {}
    }
    if (rafId) cancelAnimationFrame(rafId);
    tick();
  }

  function close() {
    active = false;
    clearTimers();
    stopNewYearScore(true);
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (overlayEl) overlayEl.hidden = true;
    try { document.dispatchEvent(new Event("optivibe-ny-unlock")); } catch {}
    if (typeof callbacks.onClose === "function") callbacks.onClose();
  }

  function isAfterMidnight() {
    const D = window.LifeOSDate;
    const today = D && D.todayStr ? D.todayStr() : "";
    return Boolean(today && today >= TARGET_DATE);
  }

  function hasSeen() {
    try { return localStorage.getItem(SEEN_KEY) === "1"; } catch { return false; }
  }

  // 严格门控：必须已过 2027-01-01 00:00:00 且已完成过一次自动播放，工坊与设置里才开放回看入口
  function isReplayUnlocked() {
    return isAfterMidnight() && hasSeen();
  }

  function maybeAutoOpen(state, opts = null) {
    const D = window.LifeOSDate;
    const params = new URLSearchParams(window.location.search);
    const isPreview = params.get("ny2027") === "1";
    const isEmptyPreview = params.get("nyempty") === "1";
    if (isPreview || isEmptyPreview) {
      forceEmptyMode = isEmptyPreview;
      const previewState = isEmptyPreview
        ? {
            ...(state || {}),
            changelog: [],
            sleepLogs: [],
            transactions: [],
            quests: [],
            days: [],
          }
        : state;
      open(previewState, false, opts);
      return true;
    }
    forceEmptyMode = false;
    const today = D && D.todayStr ? D.todayStr() : "";
    if (today === TARGET_DATE && !hasSeen()) {
      open(state, true, opts);
      return true;
    }
    return false;
  }

  function isOpen() {
    return active;
  }

  return { open, close, maybeAutoOpen, isOpen, isAfterMidnight, hasSeen, isReplayUnlocked };
})();