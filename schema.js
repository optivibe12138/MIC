/* ==========================================================
   OPTIVIBE v0.7 — 数据协议（无假数据，真实空白起点）
   ========================================================== */

window.LIFE_OS_STORAGE_KEY = "life_os_optivibe_v7";

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatLocalDate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function formatFullTimestamp(date) {
  return `${formatLocalDate(date)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

function formatTimeOnly(date) {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

window.LifeOSDate = {
  todayStr() {
    return formatLocalDate(new Date());
  },
  nowTimestamp() {
    return formatFullTimestamp(new Date());
  },
  nowTime() {
    return formatTimeOnly(new Date());
  },
  nowDotDate() {
    const d = new Date();
    return `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())}`;
  },
  elapsedSince(isoOrTs) {
    if (!isoOrTs) return "";
    const normalized = String(isoOrTs).replace(" ", "T");
    const start = new Date(normalized);
    if (Number.isNaN(start.getTime())) return "";
    const diffSec = Math.max(0, Math.floor((Date.now() - start.getTime()) / 1000));
    const days = Math.floor(diffSec / 86400);
    const hrs = Math.floor((diffSec % 86400) / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;
    if (days > 0) return `${days} 天 ${hrs} 时 ${mins} 分`;
    if (hrs > 0) return `${hrs} 时 ${mins} 分 ${secs} 秒`;
    return `${mins} 分 ${secs} 秒`;
  },
  dayCountSince(isoOrTs) {
    if (!isoOrTs) return 1;
    const start = new Date(String(isoOrTs).replace(" ", "T"));
    if (Number.isNaN(start.getTime())) return 1;
    const sDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    const now = new Date();
    const tDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.max(1, Math.floor((tDay - sDay) / 86400000) + 1);
  },
  daysFromToday(dateStr) {
    if (!dateStr) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const [y, m, d] = dateStr.split("-").map(Number);
    return Math.round((new Date(y, m - 1, d) - today) / 86400000);
  },
  calcAge(birthdayStr) {
    if (!birthdayStr) return { age: null, nextBirthdayDays: null, yearProgress: 0 };
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const [y, m, d] = birthdayStr.split("-").map(Number);
    let age = today.getFullYear() - y;
    const hadBirthday =
      today.getMonth() + 1 > m ||
      (today.getMonth() + 1 === m && today.getDate() >= d);
    if (!hadBirthday) age -= 1;

    let last = new Date(today.getFullYear(), m - 1, d);
    if (last > today) last = new Date(today.getFullYear() - 1, m - 1, d);
    let next = new Date(today.getFullYear(), m - 1, d);
    if (next < today) next = new Date(today.getFullYear() + 1, m - 1, d);

    const nextBirthdayDays = Math.round((next - today) / 86400000);
    const totalYearDays = Math.max(1, Math.round((next - last) / 86400000));
    const yearProgress = Math.max(0, Math.min(100, Math.round(((totalYearDays - nextBirthdayDays) / totalYearDays) * 100)));
    return { age, nextBirthdayDays, yearProgress };
  },
  formatShort(dateStr) {
    if (!dateStr) return "";
    const [, m, d] = dateStr.split("-");
    return `${Number(m)}月${Number(d)}日`;
  },
  formatHeader() {
    const now = new Date();
    const week = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][now.getDay()];
    return `${now.getMonth() + 1}月${now.getDate()}日 · ${week}`;
  },
  greetingPeriod() {
    const h = new Date().getHours();
    if (h < 6) return "夜深了";
    if (h < 11) return "早上好";
    if (h < 14) return "中午好";
    if (h < 18) return "下午好";
    return "晚上好";
  },
};

window.MOOD_META = {
  smile: { label: "状态不错", reply: "风清气朗，今天适合去做点喜欢的事。" },
  calm: { label: "挺安稳的", reply: "慢一点也没关系，此刻刚刚好。" },
  tired: { label: "有些乏了", reply: "歇一会儿吧，热茶和好眠都留给你。" },
  lazy: { label: "放空一会儿", reply: "发会儿呆也挺好，日子不用总是赶路。" },
};

window.MODULE_PRESETS = {
  health: {
    title: "体力与作息",
    icon: "potion",
    summary: "记录睡眠、体重与身体状态的变化",
    metric1: "平均睡眠: --",
    metric2: "目标体重: --",
    delta: "",
    upcomingTitle: "",
  },
  fitness: {
    title: "健身房",
    icon: "dumbbell",
    summary: "记录训练频次与力量目标",
    metric1: "本周出勤: 0 次",
    metric2: "下次训练: 待安排",
    delta: "",
    upcomingTitle: "",
  },
  reading: {
    title: "读书角",
    icon: "book",
    summary: "记录正在读的书与每日输入",
    metric1: "当前进度: 0%",
    metric2: "本月已读: 0 本",
    delta: "",
    upcomingTitle: "",
  },
  side: {
    title: "副业工坊",
    icon: "chest",
    summary: "记录个人想法、项目与阶段收益",
    metric1: "当前阶段: 构思中",
    metric2: "本月进账: 0 G",
    delta: "",
    upcomingTitle: "",
  },
  ai: {
    title: "AI 小工坊",
    icon: "spark",
    summary: "把常用板块打包给 AI，不用重复交代背景",
    metric1: "已存模板: 0 个",
    metric2: "本周调用: 0 次",
    delta: "",
    upcomingTitle: "",
  },
};

window.createDefaultState = function () {
  return {
    theme: "clay",
    sound: true,
    soundVolume: "mid", // low | mid | high
    onboarded: false,
    firstTipDismissed: false,
    startedAt: "", // 精确到秒 YYYY-MM-DD HH:mm:ss
    mood: "smile",
    streak: 1,
    profile: {
      name: "",
      avatarId: 0,
      birthday: "",
      height: "",
      weight: "",
      targetWeight: "",
      motto: "",
    },
    assets: [],
    quests: [],
    days: [],
    modules: [],
    snapshots: [],
    changelog: [],
  };
};

/* ==========================================================
   日子（倒计时日 & 纪念日 · 纯公历天数 · 零外部依赖）
   ========================================================== */
window.LifeOSDays = (function () {
  const MS_DAY = 86400000;
  const COUNTDOWN_NODES = new Set([0, 1, 3, 7]);
  const ANNI_NODES = new Set([100, 200, 365, 500, 1000, 1500, 2000, 3000, 5000]);

  function parseLocal(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function todayLocal(todayStr) {
    if (todayStr) {
      const p = parseLocal(todayStr);
      if (p) return p;
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function diffDays(a, b) {
    return Math.round((b - a) / MS_DAY);
  }

  function daysInMonth(year, monthIdx) {
    return new Date(year, monthIdx + 1, 0).getDate();
  }

  function nextOccurrence(baseDate, repeat, today) {
    if (repeat === "yearly") {
      const m = baseDate.getMonth();
      const d = baseDate.getDate();
      let y = today.getFullYear();
      let cand = new Date(y, m, Math.min(d, daysInMonth(y, m)));
      if (cand < today) {
        y += 1;
        cand = new Date(y, m, Math.min(d, daysInMonth(y, m)));
      }
      return cand;
    }
    if (repeat === "monthly") {
      const d = baseDate.getDate();
      let y = today.getFullYear();
      let m = today.getMonth();
      let cand = new Date(y, m, Math.min(d, daysInMonth(y, m)));
      if (cand < today) {
        m += 1;
        if (m > 11) { m = 0; y += 1; }
        cand = new Date(y, m, Math.min(d, daysInMonth(y, m)));
      }
      return cand;
    }
    return null;
  }

  function evaluate(item, todayStr) {
    const today = todayLocal(todayStr);
    const base = parseLocal(item && item.date);
    if (!base) {
      return {
        kind: "anniversary",
        isCountdown: false,
        isExpired: false,
        isToday: false,
        prefix: "已",
        num: 0,
        unit: "天",
        headline: "未设日期",
        subline: "",
        progress: null,
        badge: "纪念",
        milestone: null,
        sortGroup: 2,
        sortVal: 0,
      };
    }

    const repeat = item.repeat || "none";
    const explicitAnniBase = Boolean(item.asAnniversary || item.originType === "anniversary");
    // 固定最直觉的天数规则：纪念日含当天（今天=第1天），倒计时不含当天（明天=还有1天）
    const includeStart = explicitAnniBase;
    const remind = true;
    const end = item.endDate ? parseLocal(item.endDate) : null;

    // 1. 双日期计划（同时有开始日和目标日）
    if (end && end > base) {
      const totalSpan = Math.max(1, diffDays(base, end));
      const rawElapsed = diffDays(base, today);
      const rawRemain = diffDays(today, end);
      const elapsedDisplay = rawElapsed < 0 ? 0 : includeStart ? rawElapsed + 1 : rawElapsed;
      const pct = Math.max(0, Math.min(100, Math.round((Math.max(0, rawElapsed) / totalSpan) * 100)));

      if (rawElapsed < 0) {
        // 还没开始
        const startIn = Math.abs(rawElapsed);
        const milestone = remind && COUNTDOWN_NODES.has(startIn)
          ? { level: startIn <= 1 ? "urgent" : "soon", text: `${startIn}天后开始` }
          : null;
        return {
          kind: "dual",
          isCountdown: true,
          isExpired: false,
          isToday: false,
          prefix: "还有",
          num: startIn,
          unit: "天开始",
          headline: `还有 ${startIn} 天开始`,
          subline: `${item.date} → ${item.endDate}`,
          progress: 0,
          badge: milestone ? milestone.text : "待开始",
          milestone,
          sortGroup: 0,
          sortVal: startIn,
        };
      }

      if (rawRemain > 0) {
        let milestone = null;
        if (remind) {
          if (COUNTDOWN_NODES.has(rawRemain)) {
            milestone = { level: rawRemain <= 1 ? "urgent" : "soon", text: `剩 ${rawRemain} 天` };
          } else if (ANNI_NODES.has(elapsedDisplay)) {
            milestone = { level: "milestone", text: `第 ${elapsedDisplay} 天` };
          }
        }
        return {
          kind: "dual",
          isCountdown: true,
          isExpired: false,
          isToday: false,
          prefix: "剩",
          num: rawRemain,
          unit: "天",
          headline: `剩 ${rawRemain} 天`,
          subline: `${includeStart ? `第 ${elapsedDisplay} 天` : `已 ${elapsedDisplay} 天`} · 进度 ${pct}%`,
          progress: pct,
          badge: milestone ? milestone.text : "进行中",
          milestone,
          sortGroup: 0,
          sortVal: rawRemain,
        };
      }

      if (rawRemain === 0) {
        const milestone = remind ? { level: "today", text: "就在今天" } : null;
        return {
          kind: "dual",
          isCountdown: true,
          isExpired: false,
          isToday: true,
          prefix: "就在",
          num: 0,
          unit: "今天",
          headline: "就在今天",
          subline: `${includeStart ? `第 ${elapsedDisplay} 天` : `已满 ${elapsedDisplay} 天`} · 已达成`,
          progress: 100,
          badge: "就在今天",
          milestone,
          sortGroup: 0,
          sortVal: 0,
        };
      }

      // 目标日已过
      const past = Math.abs(rawRemain);
      return {
        kind: "expired",
        isCountdown: false,
        isExpired: true,
        isToday: false,
        prefix: "已过",
        num: past,
        unit: "天",
        headline: `已过去 ${past} 天`,
        subline: `${item.date} → ${item.endDate}`,
        progress: 100,
        badge: "已结束",
        milestone: null,
        sortGroup: 3,
        sortVal: past,
      };
    }

    // 2. 单日期：优先尊重用户显式选择的类型（countdown / anniversary）
    const delta = diffDays(today, base); // >0 未来；=0 今天；<0 过去
    const explicitAnni = Boolean(item.asAnniversary || item.originType === "anniversary");
    const explicitCountdown = item.originType === "countdown" && !item.asAnniversary;

    // 2a. 未来：倒计时
    if (delta > 0) {
      const milestone = remind && COUNTDOWN_NODES.has(delta)
        ? { level: delta <= 1 ? "urgent" : "soon", text: delta === 1 ? "就是明天" : `剩 ${delta} 天` }
        : null;
      return {
        kind: explicitAnni ? "anniversary" : "countdown",
        isCountdown: !explicitAnni,
        isExpired: false,
        isToday: false,
        prefix: "还有",
        num: delta,
        unit: "天",
        headline: `还有 ${delta} 天`,
        subline: item.date,
        progress: null,
        badge: milestone ? milestone.text : explicitAnni ? "未到" : "倒数",
        milestone,
        sortGroup: explicitAnni ? 1 : 0,
        sortVal: delta,
      };
    }

    // 2b. 就是今天：倒计时显示「就在今天」，纪念日显示「第 1 天」
    if (delta === 0) {
      if (explicitAnni) {
        return {
          kind: "anniversary",
          isCountdown: false,
          isExpired: false,
          isToday: false,
          prefix: "第",
          num: 1,
          unit: "天",
          headline: "第 1 天",
          subline: `${item.date} · 第一天`,
          progress: null,
          badge: "纪念",
          milestone: null,
          sortGroup: 1,
          sortVal: -1,
        };
      }
      const milestone = remind ? { level: "today", text: "就在今天" } : null;
      return {
        kind: "countdown",
        isCountdown: true,
        isExpired: false,
        isToday: true,
        prefix: "就在",
        num: 0,
        unit: "今天",
        headline: "就在今天",
        subline: item.date,
        progress: null,
        badge: "就在今天",
        milestone,
        sortGroup: 0,
        sortVal: 0,
      };
    }

    // 2c. 过去 + 周期重复（如生日、周年、每月固定日）
    const pastRaw = Math.abs(delta);
    const pastDisplay = pastRaw + 1;

    if (repeat === "yearly" || repeat === "monthly") {
      const nextDate = nextOccurrence(base, repeat, today);
      const nextIn = nextDate ? diffDays(today, nextDate) : 0;
      const isAnniDay = nextIn === 0;
      const years = today.getFullYear() - base.getFullYear();

      let milestone = null;
      if (remind) {
        if (isAnniDay) {
          milestone = {
            level: "today",
            text: repeat === "yearly" && years > 0 ? `${years} 周年` : "就在今天",
          };
        } else if (COUNTDOWN_NODES.has(nextIn)) {
          milestone = { level: nextIn <= 1 ? "urgent" : "soon", text: `差 ${nextIn} 天` };
        } else if (ANNI_NODES.has(pastDisplay)) {
          milestone = { level: "milestone", text: `${pastDisplay} 天` };
        }
      }

      const sub = isAnniDay
        ? repeat === "yearly" && years > 0
          ? `满 ${years} 周年`
          : "就在今天"
        : `距下次 ${nextIn} 天`;

      return {
        kind: "anniversary",
        isCountdown: false,
        isExpired: false,
        isToday: isAnniDay,
        prefix: "第",
        num: pastDisplay,
        unit: "天",
        headline: `第 ${pastDisplay} 天`,
        subline: `${item.date} · ${sub}`,
        nextDays: nextIn,
        progress: null,
        badge: milestone ? milestone.text : repeat === "yearly" ? "每年" : "每月",
        milestone,
        sortGroup: 1,
        sortVal: nextIn,
      };
    }

    // 2d. 过去 + 不重复：一次性倒计时已过期 vs 纪念日
    if (explicitCountdown) {
      return {
        kind: "expired",
        isCountdown: false,
        isExpired: true,
        isToday: false,
        prefix: "已过",
        num: pastRaw,
        unit: "天",
        headline: `已过去 ${pastRaw} 天`,
        subline: item.date,
        progress: null,
        badge: "已结束",
        milestone: null,
        sortGroup: 3,
        sortVal: pastRaw,
      };
    }

    let milestone = null;
    if (remind) {
      if (ANNI_NODES.has(pastDisplay)) {
        milestone = { level: "milestone", text: `${pastDisplay} 天` };
      } else if (
        today.getMonth() === base.getMonth() &&
        today.getDate() === base.getDate() &&
        today.getFullYear() > base.getFullYear()
      ) {
        milestone = { level: "today", text: `${today.getFullYear() - base.getFullYear()} 周年` };
      }
    }

    return {
      kind: "anniversary",
      isCountdown: false,
      isExpired: false,
      isToday: Boolean(milestone && milestone.level === "today"),
      prefix: "第",
      num: pastDisplay,
      unit: "天",
      headline: `第 ${pastDisplay} 天`,
      subline: item.date,
      progress: null,
      badge: milestone ? milestone.text : "纪念",
      milestone,
      sortGroup: 1,
      sortVal: -pastDisplay,
    };
  }

  function toIcs(item) {
    const targetStr = item.endDate || item.date;
    const d = parseLocal(targetStr);
    if (!d) return "";
    const ymd = (dt) => `${dt.getFullYear()}${pad2(dt.getMonth() + 1)}${pad2(dt.getDate())}`;
    const dtStart = ymd(d);
    const nextDay = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    const dtEnd = ymd(nextDay);
    const safeTitle = String(item.title || "重要日子").replace(/[\r\n,;]/g, " ");
    const rrule = item.repeat === "yearly" ? "RRULE:FREQ=YEARLY\r\n" : item.repeat === "monthly" ? "RRULE:FREQ=MONTHLY\r\n" : "";
    const stamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//OPTIVIBE//Days//CN",
      "BEGIN:VEVENT",
      `UID:${item.id || Date.now()}@optivibe.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:${safeTitle}`,
      rrule.trim(),
      "BEGIN:VALARM",
      "TRIGGER:-PT15H",
      "ACTION:DISPLAY",
      `DESCRIPTION:${safeTitle}（明天）`,
      "END:VALARM",
      "BEGIN:VALARM",
      "TRIGGER:PT9H",
      "ACTION:DISPLAY",
      `DESCRIPTION:${safeTitle}（就是今天）`,
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].filter(Boolean).join("\r\n");
  }

  return { evaluate, toIcs };
})();
