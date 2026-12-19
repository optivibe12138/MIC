/* ==========================================================
   OPTIVIBE · 像素营地 v0.3 — 数据协议与示例存档
   ========================================================== */

window.LIFE_OS_STORAGE_KEY = "life_os_optivibe_v4";

function formatLocalDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(base, days) {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + days);
  return formatLocalDate(d);
}

window.LifeOSDate = {
  todayStr() {
    return formatLocalDate(new Date());
  },
  daysFromToday(dateStr) {
    if (!dateStr) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const [y, m, d] = dateStr.split("-").map(Number);
    const target = new Date(y, m - 1, d);
    return Math.round((target - today) / (1000 * 60 * 60 * 24));
  },
  calcAge(birthdayStr) {
    if (!birthdayStr) return { age: "--", nextBirthdayDays: 0, yearProgress: 0 };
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

    const nextBirthdayDays = Math.round((next - today) / (1000 * 60 * 60 * 24));
    const totalYearDays = Math.max(1, Math.round((next - last) / (1000 * 60 * 60 * 24)));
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
  smile: { label: "元气满满", reply: "今天手感不错，顺手推一件主线吧～" },
  calm: { label: "平静舒服", reply: "节奏很稳，按自己的步子慢慢来。" },
  tired: { label: "有点累了", reply: "辛苦啦，今天就只留最重要的一件事。" },
  lazy: { label: "想摸会儿鱼", reply: "偶尔回回血很正常，明天再继续！" },
};

window.MODULE_PRESETS = {
  fitness: {
    title: "健身房",
    icon: "dumbbell",
    summary: "这周练了 2 次，下肢恢复好了",
    metric1: "本周出勤: 2 / 4 次",
    metric2: "目标体重: 68.0 kg",
    delta: "+1 次",
    upcomingTitle: "体测与力量复盘",
    offsetDays: 10,
  },
  side: {
    title: "副业工坊",
    icon: "chest",
    summary: "手机端原型慢慢成形，准备找朋友试手感",
    metric1: "当前阶段: 原型打磨",
    metric2: "本月进账: 2,400 G",
    delta: "+800 G",
    upcomingTitle: "找朋友内测反馈",
    offsetDays: 12,
  },
  reading: {
    title: "读书角",
    icon: "book",
    summary: "睡前留 25 分钟翻几页书，不刷手机真舒服",
    metric1: "当前进度: 62%",
    metric2: "本月已读: 1.5 本",
    delta: "+12%",
    upcomingTitle: "写几句读后感",
    offsetDays: 15,
  },
};

window.createDefaultState = function () {
  const now = new Date();
  const today = formatLocalDate(now);
  const yesterday = addDays(now, -1);
  const twoDaysAgo = addDays(now, -2);
  const threeDaysAgo = addDays(now, -3);
  const fourDaysAgo = addDays(now, -4);

  return {
    theme: "clay",
    sound: true,
    coverSeen: false,
    mood: "smile",
    streak: 5,
    profile: {
      name: "冒险者",
      birthday: "2000-05-18",
      height: 176,
      weight: 71.2,
      motto: "每一次点击，都值得更好的体验",
    },
    assets: [
      { id: "a1", name: "随身现金 / 活期", category: "cash", amount: 28500 },
      { id: "a2", name: "稳健宝库 / 理财", category: "invest", amount: 64200 },
      { id: "a3", name: "备用物资 / 应收", category: "other", amount: 8600 },
      { id: "a4", name: "信用卡账单", category: "debt", amount: 3400 },
    ],
    quests: [
      {
        id: "q1",
        title: "交房租和物业费",
        tier: "main",
        dueDate: addDays(now, 2),
        progress: 0,
        done: false,
        assetImpact: -3200,
        tag: "生活",
      },
      {
        id: "q2",
        title: "把手机端像素面板打磨顺手",
        tier: "main",
        dueDate: addDays(now, 5),
        progress: 55,
        done: false,
        assetImpact: 0,
        tag: "OPTIVIBE",
      },
      {
        id: "q3",
        title: "确认项目尾款到账时间",
        tier: "side",
        dueDate: addDays(now, 9),
        progress: 70,
        done: false,
        assetImpact: 8500,
        tag: "金币",
      },
      {
        id: "q4",
        title: "清理吃灰的自动续费会员",
        tier: "side",
        dueDate: addDays(now, 12),
        progress: 20,
        done: false,
        assetImpact: -199,
        tag: "省钱",
      },
      {
        id: "q5",
        title: "晨间称重 + 伸个大懒腰",
        tier: "daily",
        dueDate: today,
        progress: 100,
        done: true,
        assetImpact: 0,
        tag: "健康",
      },
      {
        id: "q6",
        title: "睡前花 30 秒来营火边存个档",
        tier: "daily",
        dueDate: today,
        progress: 0,
        done: false,
        assetImpact: 0,
        tag: "习惯",
      },
    ],
    modules: [
      {
        id: "m1",
        title: "体力与作息",
        icon: "potion",
        summary: "这周睡得更踏实了，体重悄悄降了一点点",
        metrics: [
          { k: "平均睡眠", v: "7.4 h" },
          { k: "目标体重", v: "68.5 kg" },
        ],
        delta: "体重 -0.4kg",
        upcoming: [{ title: "约个时间做体检", date: addDays(now, 18) }],
      },
      {
        id: "m2",
        title: "AI 小工坊",
        icon: "spark",
        summary: "每个新需求都能做成模块插进来，问 AI 不用重复交代",
        metrics: [
          { k: "已挂模块", v: "2 件" },
          { k: "本周调用", v: "6 次" },
        ],
        delta: "+2 个模板",
        upcoming: [{ title: "整理这个月的复盘词", date: addDays(now, 6) }],
      },
    ],
    snapshots: [
      { date: fourDaysAgo, netAssets: 95400, weight: 71.9, doneCount: 1 },
      { date: threeDaysAgo, netAssets: 96100, weight: 71.7, doneCount: 2 },
      { date: twoDaysAgo, netAssets: 96650, weight: 71.6, doneCount: 1 },
      { date: yesterday, netAssets: 97050, weight: 71.4, doneCount: 2 },
    ],
    changelog: [
      {
        id: "log1",
        date: yesterday,
        type: "snapshot",
        title: "营火存档",
        summary: "推进挺顺的一天，体重轻轻掉了一点，理财也涨了小红包。",
        diffs: [
          { label: "金币 +400 G", kind: "up" },
          { label: "体重 -0.2 kg", kind: "up" },
          { label: "完成 2 件委托", kind: "neutral" },
        ],
      },
      {
        id: "log2",
        date: twoDaysAgo,
        type: "note",
        title: "随手记",
        summary: "果然还是手机端最顺手，暖陶米白配像素感看着很舒服。",
        diffs: [],
      },
    ],
  };
};
