/* ==========================================================
   OPTIVIBE · 像素营地 v0.3 — 手机端交互与触感反馈逻辑
   包含：Web Audio 柔木像素音效 + 轻触觉反馈 + 五栏导航 + 封面页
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

  let state = loadState();
  let activeTab = "home";
  let questsSub = "board";
  let radarRange = "14";
  let questFilter = "all";
  let aiSelection = { profile: true, assets: true, quests: true, changelog: true };
  let toastTimer = null;
  let audioCtx = null;

  /* ---------- 柔和耐听的毛毡钢琴 / 温润陶土音效（无刺耳高频、无突兀弹跳） ---------- */
  let masterBus = null;
  function getAudioBus() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
      const lpf = audioCtx.createBiquadFilter();
      lpf.type = "lowpass";
      lpf.frequency.value = 780;
      lpf.Q.value = 0.5;
      const master = audioCtx.createGain();
      master.gain.value = 0.72;
      lpf.connect(master);
      master.connect(audioCtx.destination);
      masterBus = lpf;
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return masterBus;
  }

  function playChime(type = "tap", detail = "") {
    if (!state.sound) return;
    try {
      if (navigator.vibrate) {
        navigator.vibrate(type === "done" ? [10, 20, 12] : 6);
      }
      const bus = getAudioBus();
      if (!bus) return;
      const now = audioCtx.currentTime;

      const feltTone = (freq, start, dur, vol = 0.24) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + start);

        gain.gain.setValueAtTime(0.0001, now + start);
        gain.gain.linearRampToValueAtTime(vol, now + start + 0.016);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + start + dur);

        osc.connect(gain);
        gain.connect(bus);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.03);
      };

      if (type === "tap") {
        feltTone(293.66, 0, 0.14, 0.24);
      } else if (type === "nav") {
        const notes = { home: 261.63, quests: 293.66, assets: 329.63, diary: 392.0, modules: 440.0 };
        feltTone(notes[detail] || 293.66, 0, 0.18, 0.24);
      } else if (type === "mood") {
        const moodNotes = { smile: 329.63, calm: 261.63, tired: 220.0, lazy: 293.66 };
        feltTone(moodNotes[detail] || 261.63, 0, 0.24, 0.24);
      } else if (type === "open") {
        feltTone(329.63, 0, 0.18, 0.22);
      } else if (type === "close") {
        feltTone(220.0, 0, 0.16, 0.2);
      } else if (type === "delete") {
        feltTone(220.0, 0, 0.18, 0.2);
        feltTone(196.0, 0.09, 0.22, 0.18);
      } else if (type === "done") {
        feltTone(261.63, 0, 0.34, 0.22);
        feltTone(329.63, 0.08, 0.36, 0.22);
        feltTone(392.0, 0.16, 0.48, 0.23);
      } else if (type === "save") {
        feltTone(174.61, 0, 0.4, 0.24);
        feltTone(220.0, 0.08, 0.42, 0.22);
        feltTone(261.63, 0.16, 0.52, 0.23);
      } else if (type === "enter") {
        feltTone(261.63, 0, 0.42, 0.23);
        feltTone(392.0, 0.12, 0.58, 0.22);
      }
    } catch {
      /* 静默忽略浏览器音频限制 */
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
    setTimeout(() => ring.remove(), 450);
  }

  function spawnExp(text = "+20 EXP") {
    const layer = document.getElementById("exp-pop-layer");
    const el = document.createElement("div");
    el.className = "exp-pop";
    el.textContent = text;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }

  /* ---------- 存储 ---------- */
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

  const uid = (prefix) =>
    `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtG(num, withSign = false) {
    const n = Number(num) || 0;
    const abs = Math.abs(n).toLocaleString("zh-CN", {
      maximumFractionDigits: Math.abs(n) % 1 === 0 ? 0 : 2,
    });
    if (withSign) return n > 0 ? `+${abs} G` : n < 0 ? `-${abs} G` : "0 G";
    return n < 0 ? `-${abs} G` : `${abs} G`;
  }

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
    if (earlier.length) return earlier[earlier.length - 1];
    return list.length ? list[0] : null;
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
    items.sort((a, b) => (a.days ?? 9999) - (b.days ?? 9999));
    return items;
  }

  function bmiWord(bmi) {
    if (!Number.isFinite(bmi)) return "--";
    if (bmi < 18.5) return "偏瘦";
    if (bmi < 24) return "匀称";
    if (bmi < 28) return "微壮";
    return "偏高";
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  /* ---------- 像素图标初始化 ---------- */
  function hydrateIcons() {
    const logoEl = document.getElementById("logo-icon");
    if (logoEl) logoEl.innerHTML = P.icon("optivibe", 24);
    const coverPx = document.getElementById("cover-px-logo");
    if (coverPx) coverPx.innerHTML = P.icon("optivibe", 24);
    document.getElementById("ai-banner-ico").innerHTML = P.icon("spark", 22);
    document.querySelectorAll("[data-ico]").forEach((el) => {
      const sz = el.classList.contains("nav-ico") ? 21 : 16;
      el.innerHTML = P.icon(el.dataset.ico, sz);
    });
    document.querySelectorAll(".mood-btn").forEach((btn) => {
      btn.innerHTML = P.icon(btn.dataset.mood, 20);
    });
  }

  function applyTheme() {
    const theme = state.theme === "clay-night" ? "clay-night" : "clay";
    document.documentElement.setAttribute("data-theme", theme);
    document.getElementById("theme-ico").textContent = theme === "clay-night" ? "☀" : "☾";
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", theme === "clay-night" ? "#241c18" : "#c27652");
    document.getElementById("camp-bg").innerHTML = P.campScene(theme);
    document.getElementById("btn-sound").classList.toggle("muted", !state.sound);
  }

  function switchTab(tab) {
    activeTab = tab;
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

  /* ---------- 渲染各模块 ---------- */
  function renderTopAndHome() {
    document.getElementById("header-date").textContent = D.formatHeader();
    document.getElementById("header-streak").textContent = `连续 ${state.streak || 0} 天`;
    document.getElementById("diary-streak").textContent = `连续 ${state.streak || 0} 天`;

    const mood = MOODS[state.mood] ? state.mood : "smile";
    document.getElementById("camp-avatar").innerHTML = P.avatar(44, mood);
    document.querySelectorAll(".mood-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.mood === mood);
    });

    const notices = collectNotices();
    const urgent = notices[0];
    let text = `${D.greetingPeriod()}，${state.profile.name || "冒险者"}！${MOODS[mood].reply}`;
    if (urgent && urgent.days <= 3) {
      const when = urgent.days < 0 ? `逾期 ${Math.abs(urgent.days)} 天` : urgent.days === 0 ? "就是今天" : `还有 ${urgent.days} 天`;
      const g = urgent.assetImpact < 0 ? `，记得留好 ${fmtG(Math.abs(urgent.assetImpact))}` : "";
      const prefix = mood === "tired" ? "累的话先歇会儿，" : mood === "lazy" ? "摸鱼之余记一下：" : "";
      text = `${D.greetingPeriod()}！${prefix}「${urgent.title}」${when}${g}～`;
    }
    document.getElementById("speech-speaker").textContent = MOODS[mood].label;
    document.getElementById("speech-text").textContent = text;

    // 角色 HUD
    const p = state.profile;
    const { age, yearProgress } = D.calcAge(p.birthday);
    const hm = (Number(p.height) || 0) / 100;
    const bmi = hm > 0 ? (Number(p.weight) || 0) / (hm * hm) : NaN;
    document.getElementById("profile-lv").textContent = `Lv.${age}`;
    document.getElementById("profile-weight").textContent = `${Number(p.weight).toFixed(1)} kg`;
    document.getElementById("birthday-bar-fill").style.width = `${yearProgress}%`;
    document.getElementById("profile-sub").textContent = `${p.height} cm · ${bmiWord(bmi)}`;

    // 金币 HUD
    const { gross, debt, net } = calcAssets();
    const prev = getPrevSnapshot();
    document.getElementById("asset-net-value").textContent = fmtG(net);
    document.getElementById("asset-summary-foot").textContent = `持有 ${fmtG(gross)}`;
    document.getElementById("asset-hero-net").textContent = fmtG(net);
    document.getElementById("asset-hero-sub").textContent = `持有 ${fmtG(gross)} · 待还 ${fmtG(debt)}`;

    let deltaCls = "delta-chip neutral", deltaTxt = "待存档";
    if (prev && typeof prev.netAssets === "number") {
      const diff = net - prev.netAssets;
      if (diff > 0) { deltaCls = "delta-chip up"; deltaTxt = `${fmtG(diff, true)} ↑`; }
      else if (diff < 0) { deltaCls = "delta-chip down"; deltaTxt = `${fmtG(diff, true)} ↓`; }
      else { deltaTxt = "持平"; }
    }
    const p1 = document.getElementById("asset-delta-pill");
    const p2 = document.getElementById("asset-hero-delta");
    p1.className = p2.className = deltaCls;
    p1.textContent = p2.textContent = deltaTxt;

    // 折线
    const pts = [...(state.snapshots || [])]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-6)
      .map((s) => s.netAssets);
    pts.push(net);
    const sp = document.getElementById("asset-sparkline");
    if (sp && pts.length >= 2) {
      const w = 140, h = 20, min = Math.min(...pts), max = Math.max(...pts), span = max - min || 1;
      const coords = pts.map((v, i) => [(i / (pts.length - 1)) * (w - 6) + 3, h - 3 - ((v - min) / span) * (h - 6)]);
      const d = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
      const stroke = pts[pts.length - 1] >= pts[0] ? "var(--sage)" : "var(--berry)";
      sp.innerHTML = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="${stroke}" stroke-width="2.5"/></svg>`;
    } else if (sp) sp.innerHTML = "";

    // 关卡 HUD
    const within7 = notices.filter((i) => i.days <= 7);
    const rb = document.getElementById("radar-count-badge");
    if (!within7.length) { rb.className = "badge-tag ok"; rb.textContent = "清闲"; }
    else if (within7.some((i) => i.days <= 2)) { rb.className = "badge-tag danger"; rb.textContent = `${within7.length} 急`; }
    else { rb.className = "badge-tag warn"; rb.textContent = `${within7.length} 近`; }

    if (notices[0]) {
      const n = notices[0];
      document.getElementById("next-deadline-days").textContent =
        n.days < 0 ? `逾期${Math.abs(n.days)}天` : n.days === 0 ? "今天" : `${n.days} 天后`;
      document.getElementById("next-deadline-title").textContent = n.title;
    } else {
      document.getElementById("next-deadline-days").textContent = "轻松";
      document.getElementById("next-deadline-title").textContent = "暂无急事";
    }

    // 修炼 HUD
    const total = state.quests.length;
    const done = state.quests.filter((q) => q.done).length;
    const avg = total > 0 ? Math.round(state.quests.reduce((s, q) => s + (q.done ? 100 : Number(q.progress) || 0), 0) / total) : 0;
    const mainLeft = state.quests.filter((q) => q.tier === "main" && !q.done).length;
    document.getElementById("progress-ratio").textContent = `${done} / ${total}`;
    document.getElementById("progress-bar-fill").style.width = `${avg}%`;
    document.getElementById("progress-tier-hint").textContent = mainLeft > 0 ? `${mainLeft} 主线` : "通关!";
    document.getElementById("progress-foot").textContent = `总进度 ${avg}%`;

    // 首页精选（若存在）
    const homeList = document.getElementById("home-notices");
    if (homeList) {
      const top3 = notices.slice(0, 3);
      homeList.innerHTML = top3.length ? top3.map(noticeCardHtml).join("") : `<div class="empty-tip">近期很轻松，安心享受今天吧～</div>`;
    }
  }

  function noticeCardHtml(item) {
    let cls = "normal", txt = `${item.days}天后`;
    if (item.days < 0) { cls = "urgent"; txt = `逾期${Math.abs(item.days)}天`; }
    else if (item.days === 0) { cls = "urgent"; txt = "今天"; }
    else if (item.days <= 3) { cls = "urgent"; txt = `! ${item.days}天`; }
    else if (item.days <= 7) { cls = "soon"; txt = `${item.days}天后`; }

    const g = item.assetImpact !== 0
      ? `<span class="gold-delta ${item.assetImpact > 0 ? "pos" : "neg"}">${fmtG(item.assetImpact, true)}</span>`
      : "";
    return `
      <div class="notice-card" data-source="${item.source}" data-id="${esc(item.id)}" data-module-id="${esc(item.moduleId || "")}">
        <span class="notice-mark ${cls}">${txt}</span>
        <div>
          <div class="notice-title">${esc(item.title)}</div>
          <div class="notice-meta">${D.formatShort(item.date)} · ${esc(item.tag)}</div>
        </div>
        ${g}
      </div>
    `;
  }

  function renderRadarList() {
    let items = collectNotices();
    if (radarRange !== "all") items = items.filter((i) => i.days <= Number(radarRange));
    document.getElementById("radar-list").innerHTML = items.length
      ? items.map(noticeCardHtml).join("")
      : `<div class="empty-tip">这个时间范围内没贴新告示～</div>`;
  }

  function renderQuestList() {
    const order = { main: 0, side: 1, daily: 2 };
    const list = state.quests
      .filter((q) => questFilter === "all" || q.tier === questFilter)
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        if (order[a.tier] !== order[b.tier]) return order[a.tier] - order[b.tier];
        return (D.daysFromToday(a.dueDate) ?? 9999) - (D.daysFromToday(b.dueDate) ?? 9999);
      });

    document.getElementById("quest-list").innerHTML = list.length
      ? list.map((q) => {
          const pct = q.done ? 100 : Number(q.progress) || 0;
          const parts = [];
          if (q.dueDate) parts.push(D.formatShort(q.dueDate));
          if (Number(q.assetImpact) !== 0) parts.push(fmtG(q.assetImpact, true));
          if (q.tag) parts.push(q.tag);
          return `
            <div class="quest-row ${q.done ? "done" : ""}" data-id="${esc(q.id)}">
              <div class="quest-top">
                <button type="button" class="px-check ${q.done ? "checked" : ""}" data-action="toggle" aria-label="完成">${q.done ? "✓" : ""}</button>
                <div class="quest-name-wrap" data-action="edit">
                  <div class="quest-name">${esc(q.title)}</div>
                  ${parts.length ? `<div class="quest-sub">${esc(parts.join(" · "))}</div>` : ""}
                </div>
                <span class="tier-tag ${q.tier}">${TIER_LABEL[q.tier]}</span>
              </div>
              <div class="quest-slide-row">
                <input type="range" class="px-slider" min="0" max="100" step="5" value="${pct}" data-action="slide" />
                <span class="pct-txt">${pct}%</span>
              </div>
            </div>
          `;
        }).join("")
      : `<div class="empty-tip">这里空空的，点右上角「+ 接委托」添一件。</div>`;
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
      ? state.assets.map((a) => `
          <div class="asset-item" data-id="${esc(a.id)}">
            <span class="asset-sq ${a.category}"></span>
            <div>
              <div class="asset-title">${esc(a.name)}</div>
              <div class="asset-sub">${CAT_LABEL[a.category] || "其他"}</div>
            </div>
            <div class="asset-val ${a.category === "debt" ? "debt" : ""}">${a.category === "debt" ? "-" : ""}${fmtG(a.amount)}</div>
          </div>
        `).join("")
      : `<div class="empty-tip">行囊还是空的，先记下你的第一笔吧。</div>`;
  }

  function renderDiary() {
    const logs = [...(state.changelog || [])].slice(0, 12);
    document.getElementById("changelog-list").innerHTML = logs.length
      ? logs.map((l) => {
          const chips = (l.diffs || []).map((d) => `<span class="diff-tag ${d.kind || ""}">${esc(d.label)}</span>`).join("");
          return `
            <div class="diary-entry ${l.type === "note" ? "note" : ""}">
              <div class="diary-head">
                <span class="diary-kind">${esc(l.title || "日记")}</span>
                <span>${D.formatShort(l.date)}</span>
              </div>
              <div class="diary-text">${esc(l.summary)}</div>
              ${chips ? `<div class="diff-row">${chips}</div>` : ""}
            </div>
          `;
        }).join("")
      : `<div class="empty-tip">还没有日记，点上方「今日营火存档」记下第一笔吧。</div>`;
  }

  function renderModules() {
    document.getElementById("modules-grid").innerHTML = (state.modules || [])
      .map((m) => {
        const metrics = (m.metrics || [])
          .map((x) => `<div><span>${esc(x.k)}</span><strong>${esc(x.v)}</strong></div>`)
          .join("");
        return `
          <article class="px-card equip-card" data-id="${esc(m.id)}">
            <div class="equip-head">
              <div class="equip-left">
                <div class="equip-icon-box">${P.icon(m.icon || "spark", 19)}</div>
                <div class="equip-name">${esc(m.title)}</div>
              </div>
              ${m.delta ? `<span class="delta-chip neutral">${esc(m.delta)}</span>` : ""}
            </div>
            <p class="equip-summary">${esc(m.summary)}</p>
            ${metrics ? `<div class="equip-metrics">${metrics}</div>` : ""}
          </article>
        `;
      })
      .join("");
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

  /* ---------- 弹窗 ---------- */
  const openModal = (id) => { document.getElementById(id).hidden = false; playChime("open"); };
  const closeModal = (id) => { document.getElementById(id).hidden = true; playChime("close"); };

  function openProfileModal() {
    const f = document.getElementById("form-profile");
    f.name.value = state.profile.name || "";
    f.birthday.value = state.profile.birthday || "";
    f.height.value = state.profile.height || 170;
    f.weight.value = state.profile.weight || 65;
    f.motto.value = state.profile.motto || "";
    openModal("modal-profile");
  }

  function openQuestModal(q) {
    const f = document.getElementById("form-quest");
    document.getElementById("modal-quest-title").textContent = q ? "编辑委托" : "接下新委托";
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
    document.getElementById("modal-asset-title").textContent = a ? "调整金币袋" : "添加金币袋";
    f.id.value = a ? a.id : "";
    f.name.value = a ? a.name : "";
    f.category.value = a ? a.category : "cash";
    f.amount.value = a ? a.amount : "";
    document.getElementById("btn-delete-asset").hidden = !a;
    openModal("modal-asset");
  }

  function parseMetric(txt) {
    const raw = (txt || "").trim();
    if (!raw) return null;
    const i = raw.search(/[:：]/);
    return i === -1 ? { k: "状态", v: raw } : { k: raw.slice(0, i).trim(), v: raw.slice(i + 1).trim() };
  }

  function openModuleModal(m) {
    const f = document.getElementById("form-module");
    document.getElementById("modal-module-title").textContent = m ? "调整装备模块" : "装上新模块";
    document.getElementById("module-presets").hidden = Boolean(m);
    f.id.value = m ? m.id : "";
    f.title.value = m ? m.title : "";
    f.icon.value = m ? m.icon || "spark" : "dumbbell";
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
    const today = D.todayStr();
    const { net } = calcAssets();
    const weight = Number(state.profile.weight) || 0;
    const doneCount = state.quests.filter((q) => q.done).length;
    const prev = getPrevSnapshot();

    const diffs = [];
    if (prev) {
      const d = net - prev.netAssets;
      diffs.push(
        d > 0 ? { label: `金币 ${fmtG(d, true)}`, kind: "up" }
        : d < 0 ? { label: `金币 ${fmtG(d, true)}`, kind: "down" }
        : { label: "金币持平", kind: "" }
      );
      const wd = +(weight - prev.weight).toFixed(1);
      if (wd !== 0) diffs.push({ label: `体重 ${wd > 0 ? "+" : ""}${wd} kg`, kind: "" });
    }
    diffs.push({ label: `已完成 ${doneCount} 件`, kind: "" });

    const snap = { date: today, netAssets: net, weight, doneCount };
    const sIdx = state.snapshots.findIndex((s) => s.date === today);
    if (sIdx >= 0) state.snapshots[sIdx] = snap;
    else {
      state.snapshots.push(snap);
      state.streak = (state.streak || 0) + 1;
    }

    const moodLabel = (MOODS[state.mood] && MOODS[state.mood].label) || "平静";
    const entry = {
      id: uid("log"),
      date: today,
      type: "snapshot",
      title: "营火存档",
      summary: `今天心情是「${moodLabel}」，此刻的状态已经收进日记啦。`,
      diffs,
    };
    const lIdx = state.changelog.findIndex((l) => l.date === today && l.type === "snapshot");
    if (lIdx >= 0) { entry.id = state.changelog[lIdx].id; state.changelog[lIdx] = entry; }
    else state.changelog.unshift(entry);

    saveState();
    renderAll();
    playChime("save");
    spawnExp("存档成功 +10 EXP");
    showToast("今日营火存档已记录～");
  }

  function buildScrollText() {
    const lines = [`# OPTIVIBE · 我的状态卷轴（${D.todayStr()}）`, ""];
    if (aiSelection.profile) {
      const p = state.profile;
      const { age, nextBirthdayDays } = D.calcAge(p.birthday);
      const hm = (Number(p.height) || 0) / 100;
      const bmi = hm > 0 ? ((Number(p.weight) || 0) / (hm * hm)).toFixed(1) : "--";
      lines.push("## 角色档案");
      lines.push(`- ${p.name}（Lv.${age}，距生日 ${nextBirthdayDays} 天）`);
      lines.push(`- 身高 ${p.height} cm / 体重 ${p.weight} kg / BMI ${bmi}`);
      lines.push(`- 此刻心情：${(MOODS[state.mood] || MOODS.smile).label}`);
      lines.push("");
    }
    if (aiSelection.assets) {
      const { gross, debt, net } = calcAssets();
      lines.push("## 行囊金币");
      lines.push(`- 净持有：${fmtG(net)}（持有 ${fmtG(gross)}，待还 ${fmtG(debt)}）`);
      state.assets.forEach((a) => lines.push(`- ${a.name}：${a.category === "debt" ? "-" : ""}${fmtG(a.amount)}`));
      lines.push("");
    }
    if (aiSelection.quests) {
      lines.push("## 委托与关卡");
      state.quests.forEach((q) => {
        const st = q.done ? "已完成" : `${q.progress || 0}%`;
        const due = q.dueDate ? `，截止 ${q.dueDate}` : "";
        const g = Number(q.assetImpact) !== 0 ? `，金币 ${fmtG(q.assetImpact, true)}` : "";
        lines.push(`- [${TIER_LABEL[q.tier]}] ${q.title} — ${st}${due}${g}`);
      });
      lines.push("");
    }
    state.modules.forEach((m) => {
      if (!aiSelection[`mod_${m.id}`]) return;
      lines.push(`## 模块：${m.title}`);
      lines.push(`- 近况：${m.summary}`);
      if (m.metrics && m.metrics.length) lines.push(`- 属性：${m.metrics.map((x) => `${x.k} ${x.v}`).join(" | ")}`);
      lines.push("");
    });
    if (aiSelection.changelog && state.changelog.length) {
      lines.push("## 最近日记");
      state.changelog.slice(0, 3).forEach((l) => lines.push(`- ${l.date} [${l.title}] ${l.summary}`));
      lines.push("");
    }
    lines.push("请结合以上状态，给我具体、温暖、不啰嗦的建议。");
    return lines.join("\n");
  }

  function openAiModal() {
    const box = document.getElementById("ai-module-checks");
    const defs = [
      { key: "profile", label: "角色" },
      { key: "assets", label: "金币" },
      { key: "quests", label: "委托" },
      { key: "changelog", label: "日记" },
      ...state.modules.map((m) => ({ key: `mod_${m.id}`, label: m.title })),
    ];
    defs.forEach((d) => { if (typeof aiSelection[d.key] !== "boolean") aiSelection[d.key] = true; });
    box.innerHTML = defs
      .map((d) => `<label class="ai-pill"><input type="checkbox" data-key="${esc(d.key)}" ${aiSelection[d.key] ? "checked" : ""}/><span>${esc(d.label)}</span></label>`)
      .join("");
    const refresh = () => {
      const t = buildScrollText();
      document.getElementById("ai-context-output").value = t;
      document.getElementById("ai-token-hint").textContent = `约 ${t.length} 字`;
    };
    box.querySelectorAll("input").forEach((inp) => inp.addEventListener("change", () => { aiSelection[inp.dataset.key] = inp.checked; refresh(); }));
    refresh();
    openModal("modal-ai");
  }

  function handleNoticeClick(e) {
    const card = e.target.closest(".notice-card");
    if (!card) return;
    if (card.dataset.source === "quest") {
      const q = state.quests.find((x) => x.id === card.dataset.id);
      if (q) openQuestModal(q);
    } else {
      const m = state.modules.find((x) => x.id === card.dataset.moduleId);
      if (m) openModuleModal(m);
    }
  }

  /* ---------- 事件绑定 ---------- */
  function bindEvents() {
    // 任意点击都有柔和陶土涟漪反馈
    document.getElementById("phone-app").addEventListener("pointerdown", (e) => {
      spawnTapRipple(e);
      if (e.target.closest("button, .notice-card, .asset-item, .equip-card, .mood-btn, .px-check")) {
        // 让特定按钮自己的音效优先生效，避免双响；只对未显式指定音效的卡片补一声轻敲
        const customBtn = e.target.closest("#btn-enter-app, #btn-snapshot, #btn-snapshot-home, #btn-copy-ai, [data-action='toggle'], .nav-btn, .mood-btn, #btn-sound, #btn-theme");
        if (!customBtn) playChime("tap");
      }
    });

    // 电脑端预览框切换
    document.getElementById("btn-frame-toggle").addEventListener("click", (e) => {
      const stage = document.getElementById("phone-stage");
      const expanded = stage.classList.toggle("expanded");
      e.target.textContent = expanded ? "手机框" : "铺满";
      playChime("tap");
    });

    // 品牌封面（每次打开都显示，点击平滑淡出）
    const showCover = () => {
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
      cv.classList.add("leaving");
      setTimeout(() => {
        cv.hidden = true;
        cv.classList.remove("leaving");
      }, 320);
    });

    // 主题 & 音效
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
      if (state.sound) playChime("tap");
      showToast(state.sound ? "轻音效已开启" : "已静音");
    });

    // 底部导航 & 快捷跳转
    document.getElementById("bottom-nav").addEventListener("click", (e) => {
      const b = e.target.closest(".nav-btn");
      if (b) switchTab(b.dataset.tab);
    });
    document.querySelectorAll("[data-goto]").forEach((el) => {
      el.addEventListener("click", () => switchTab(el.dataset.goto));
    });
    document.getElementById("card-profile").addEventListener("click", openProfileModal);
    document.getElementById("tile-assets").addEventListener("click", () => switchTab("assets"));
    document.getElementById("tile-radar").addEventListener("click", () => {
      switchTab("quests");
      setSubTab("board");
    });
    document.getElementById("tile-quests").addEventListener("click", () => {
      switchTab("quests");
      setSubTab("list");
    });

    // 心情切换
    document.getElementById("mood-btns").addEventListener("click", (e) => {
      const b = e.target.closest(".mood-btn");
      if (!b) return;
      state.mood = b.dataset.mood;
      saveState();
      renderTopAndHome();
      playChime("mood", state.mood);
      showToast(`此刻：${MOODS[state.mood].label}`);
    });

    // 快捷按钮
    document.getElementById("btn-snapshot-home").addEventListener("click", doSnapshot);
    document.getElementById("btn-snapshot").addEventListener("click", doSnapshot);
    document.getElementById("btn-ai-home").addEventListener("click", openAiModal);
    document.getElementById("btn-ai-context").addEventListener("click", openAiModal);

    // 告示板 / 委托切换
    const setSubTab = (sub) => {
      questsSub = sub;
      document.querySelectorAll("#quests-subtab button").forEach((b) => b.classList.toggle("active", b.dataset.sub === sub));
      document.getElementById("subpanel-board").hidden = sub !== "board";
      document.getElementById("subpanel-list").hidden = sub !== "list";
    };
    document.getElementById("quests-subtab").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) { setSubTab(b.dataset.sub); playChime("tap"); }
    });

    document.getElementById("radar-filter").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      radarRange = b.dataset.range;
      document.querySelectorAll("#radar-filter button").forEach((x) => x.classList.toggle("active", x === b));
      renderRadarList();
      playChime("tap");
    });
    document.getElementById("quest-filter").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      questFilter = b.dataset.tier;
      document.querySelectorAll("#quest-filter button").forEach((x) => x.classList.toggle("active", x === b));
      renderQuestList();
      playChime("tap");
    });

    const homeNoticesEl = document.getElementById("home-notices");
    if (homeNoticesEl) homeNoticesEl.addEventListener("click", handleNoticeClick);
    document.getElementById("radar-list").addEventListener("click", handleNoticeClick);

    // 委托增改
    document.getElementById("btn-add-quest").addEventListener("click", () => openQuestModal(null));
    const qList = document.getElementById("quest-list");
    qList.addEventListener("click", (e) => {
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
      } else if (e.target.closest("[data-action='edit']")) {
        openQuestModal(q);
      }
    });
    qList.addEventListener("input", (e) => {
      if (e.target.dataset.action !== "slide") return;
      const row = e.target.closest(".quest-row");
      const q = state.quests.find((x) => x.id === row.dataset.id);
      if (!q) return;
      const v = Number(e.target.value);
      q.progress = v;
      q.done = v >= 100;
      row.querySelector(".pct-txt").textContent = `${v}%`;
      row.classList.toggle("done", q.done);
    });
    qList.addEventListener("change", (e) => {
      if (e.target.dataset.action !== "slide") return;
      saveState();
      renderTopAndHome();
      if (Number(e.target.value) >= 100) { playChime("done"); spawnExp("+20 EXP"); }
    });

    // 金币袋
    document.getElementById("btn-add-asset").addEventListener("click", () => openAssetModal(null));
    document.getElementById("asset-list").addEventListener("click", (e) => {
      const row = e.target.closest(".asset-item");
      if (!row) return;
      const a = state.assets.find((x) => x.id === row.dataset.id);
      if (a) openAssetModal(a);
    });

    // 随手写日记
    const noteInput = document.getElementById("note-input");
    const saveNote = () => {
      const t = noteInput.value.trim();
      if (!t) return;
      state.changelog.unshift({ id: uid("log"), date: D.todayStr(), type: "note", title: "随手记", summary: t, diffs: [] });
      noteInput.value = "";
      saveState();
      renderDiary();
      playChime("save");
      showToast("已记进旅途日记");
    };
    document.getElementById("btn-save-note").addEventListener("click", saveNote);
    noteInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); saveNote(); } });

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
      f.title.value = pr.title;
      f.icon.value = pr.icon;
      f.summary.value = pr.summary;
      f.metric1.value = pr.metric1;
      f.metric2.value = pr.metric2;
      f.delta.value = pr.delta;
      f.upcomingTitle.value = pr.upcomingTitle;
      const dt = new Date();
      dt.setDate(dt.getDate() + pr.offsetDays);
      f.upcomingDate.value = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      playChime("tap");
    });

    // 设置项
    document.getElementById("action-edit-profile").addEventListener("click", openProfileModal);
    document.getElementById("action-export").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `optivibe-save-${D.todayStr()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("存档已导出");
    });
    document.getElementById("action-import").addEventListener("click", () => document.getElementById("import-file").click());
    document.getElementById("import-file").addEventListener("change", (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const p = JSON.parse(String(r.result));
          if (!p.profile || !Array.isArray(p.quests)) return showToast("存档格式不对");
          state = p;
          saveState();
          renderAll();
          showToast("存档已读取");
        } catch {
          showToast("读取失败");
        }
      };
      r.readAsText(f);
      e.target.value = "";
    });
    document.getElementById("action-reset").addEventListener("click", () => {
      state = window.createDefaultState();
      state.coverSeen = true;
      saveState();
      renderAll();
      showToast("已重置示例营地");
    });

    // AI 复制
    document.getElementById("btn-copy-ai").addEventListener("click", async () => {
      const t = document.getElementById("ai-context-output").value;
      try {
        await navigator.clipboard.writeText(t);
      } catch {
        const ta = document.getElementById("ai-context-output");
        ta.select();
        document.execCommand("copy");
      }
      playChime("save");
      showToast("卷轴已复制，去粘贴给 AI 吧");
    });

    // 表单提交
    document.getElementById("form-profile").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target;
      state.profile = {
        name: f.name.value.trim() || "冒险者",
        birthday: f.birthday.value,
        height: Number(f.height.value) || 170,
        weight: Number(f.weight.value) || 65,
        motto: f.motto.value.trim(),
      };
      saveState();
      closeModal("modal-profile");
      renderAll();
      playChime("save");
      showToast("档案已保存");
    });
    document.getElementById("form-quest").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target;
      const progress = Math.max(0, Math.min(100, Number(f.progress.value) || 0));
      const payload = {
        id: f.id.value || uid("q"),
        title: f.title.value.trim(),
        tier: f.tier.value,
        dueDate: f.dueDate.value || "",
        progress,
        done: progress >= 100,
        assetImpact: Number(f.assetImpact.value) || 0,
        tag: f.tag.value.trim(),
      };
      const idx = state.quests.findIndex((x) => x.id === payload.id);
      if (idx >= 0) state.quests[idx] = payload;
      else state.quests.unshift(payload);
      saveState();
      closeModal("modal-quest");
      renderAll();
      playChime("save");
      showToast(idx >= 0 ? "委托已更新" : "已接下新委托");
    });
    document.getElementById("btn-delete-quest").addEventListener("click", () => {
      const id = document.getElementById("form-quest").id.value;
      state.quests = state.quests.filter((x) => x.id !== id);
      saveState();
      closeModal("modal-quest");
      renderAll();
      playChime("delete");
      showToast("已丢弃委托");
    });
    document.getElementById("form-asset").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target;
      const payload = {
        id: f.id.value || uid("a"),
        name: f.name.value.trim(),
        category: f.category.value,
        amount: Math.max(0, Number(f.amount.value) || 0),
      };
      const idx = state.assets.findIndex((x) => x.id === payload.id);
      if (idx >= 0) state.assets[idx] = payload;
      else state.assets.push(payload);
      saveState();
      closeModal("modal-asset");
      renderAll();
      playChime("save");
      showToast("金币袋已更新");
    });
    document.getElementById("btn-delete-asset").addEventListener("click", () => {
      const id = document.getElementById("form-asset").id.value;
      state.assets = state.assets.filter((x) => x.id !== id);
      saveState();
      closeModal("modal-asset");
      renderAll();
      playChime("delete");
      showToast("已移出金币袋");
    });
    document.getElementById("form-module").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target;
      const metrics = [parseMetric(f.metric1.value), parseMetric(f.metric2.value)].filter(Boolean);
      const upcoming = f.upcomingDate.value && f.upcomingTitle.value.trim()
        ? [{ title: f.upcomingTitle.value.trim(), date: f.upcomingDate.value }]
        : [];
      const payload = {
        id: f.id.value || uid("m"),
        title: f.title.value.trim(),
        icon: f.icon.value || "spark",
        summary: f.summary.value.trim(),
        metrics,
        delta: f.delta.value.trim(),
        upcoming,
      };
      const idx = state.modules.findIndex((x) => x.id === payload.id);
      if (idx >= 0) state.modules[idx] = payload;
      else state.modules.push(payload);
      saveState();
      closeModal("modal-module");
      renderAll();
      playChime("save");
      showToast(idx >= 0 ? "模块已更新" : "新模块已装上");
    });
    document.getElementById("btn-delete-module").addEventListener("click", () => {
      const id = document.getElementById("form-module").id.value;
      state.modules = state.modules.filter((x) => x.id !== id);
      saveState();
      closeModal("modal-module");
      renderAll();
      playChime("delete");
      showToast("已卸下模块");
    });

    // 关闭弹窗
    document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => closeModal(b.dataset.close)));
    document.querySelectorAll(".modal-backdrop").forEach((bd) => bd.addEventListener("click", (e) => { if (e.target === bd) bd.hidden = true; }));
  }

  hydrateIcons();
  bindEvents();
  renderAll();
  // 每次进入都展示封面页
  const coverEl = document.getElementById("cover-overlay");
  coverEl.classList.remove("leaving");
  coverEl.hidden = false;
})();
