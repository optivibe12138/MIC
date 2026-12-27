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
    modules: [],
    snapshots: [],
    changelog: [],
  };
};
