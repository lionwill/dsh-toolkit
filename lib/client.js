/**
 * dsh-toolkit — 合并后的 Client 半边。
 *
 * 本文件由 `lib/build-client.mjs` 生成，请勿手改；要改某个功能，改对应的
 * `lib/features/<name>/client.js`（即原插件的 client.js），然后重新运行：
 *
 *   node lib/build-client.mjs
 *
 * 四个功能各自注册的槽位：
 *   · token-board     sidebar.footer.action / sidebar.session.row.hover /
 *                     conversation.session.header.actions / main(key: token-board-stats)
 *   · usage-summary   conversation.composer.dock
 *   · cordis-set      settings.section
 *   · thinking-brain  conversation.input.right
 */
(function () {
  'use strict'

  /** feature 工厂；每个 feature 的 client.js 调用这里，而不是全局 loader。 */
  const __features = []
  function __registerFeature(definition) {
    __features.push(definition)
  }

  // ==========================================================================
  // feature: token-board  (来自 lib/features/token-board/client.js，仅改写 loader 调用)
  // ==========================================================================
/**
 * dsh-token-board — client half.
 *
 * Four surfaces, three of them fed by one shared 1s poller
 * (`GET /token-board/v1/stats`):
 *
 *   · sidebar.footer.action               — activity bars + «N 会话进行中，X tok/s»
 *                                            summary above the account row (rail: icon
 *                                            only, hover opens the summary bubble);
 *                                            clicking it opens the full usage panel;
 *   · sidebar.session.row.hover           — per-agent tok/s inside the Session
 *                                            row's dark hover card;
 *   · conversation.session.header.actions   — the opened session's total tok/s
 *                                            pill, with a hover/focus popover that
 *                                            lists every tracked agent, plus a
 *                                            line-chart icon right beside it whose
 *                                            hover shows the sampled tps history;
 *   · main (keyed: `token-board-stats`)    — the full «使用统计» panel, fetched on
 *                                            mount from `GET /token-board/v1/usage`
 *                                            (the reference dashboard UI).
 *
 * Plain browser artifact: no JSX, no imports beyond `react` / `react-dom`.
 * The host may be absent or partially rendered at any time, so every DOM read
 * is defensive and the module never throws from a render path.
 */
__registerFeature({
  id: 'dsh-token-board',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports

    const react = require('react')
    const reactDom = require('react-dom')
    const h = react.createElement
    // Shims consumed by the generated usage-panel block below (the reference UI
    // was written as TSX against these React APIs; only react/react-dom ship).
    const Fragment = react.Fragment
    const createPortal = reactDom.createPortal
    const { useState, useEffect, useMemo, useRef, useCallback } = react

    const inject = ['slots', 'layout']
    const API_PATH = '/token-board/v1'
    const PANEL_ID = 'token-board-stats'
    const POLL_MS = 1000
    const POPOVER_FALLBACK_WIDTH = 220
    const TIP_FALLBACK_WIDTH = 180
    const POPOVER_MAX_ROWS = 12
    const POPOVER_ID = 'tb-throughput-popover'
    // Header speed-history chart: one sample per poll (1s) while the session is
    // active; idle seconds are skipped, so the curve breaks across idle spans.
    const CHART_POP_ID = 'tb-throughput-chart'
    const HISTORY_GAP_MS = 2500
    const HISTORY_MAX_SAMPLES = 7200
    const CHART_WIDTH = 340
    const CHART_HEIGHT = 180
    const CHART_PAD = { top: 12, right: 12, bottom: 22, left: 42 }
    const CHART_FALLBACK_WIDTH = 352
    const CHART_FALLBACK_HEIGHT = 210

    const language = String((typeof navigator !== 'undefined' && navigator && navigator.language) || '')
    const zh = language.toLowerCase().indexOf('zh') === 0
    const L = zh
      ? {
          mainAgent: '主 Agent',
          subAgent: '子 Agent',
          streaming: '出字中',
          running: '等待模型',
          tool: '工具调用',
          retrying: '重试中',
          idle: '空闲',
          total: '会话总吞吐',
          summary: (sessions, tps) => sessions + ' 会话进行中，' + tps + ' tok/s',
          active: '进行中',
          sum: '合计',
          noActivity: '暂无活动',
          chartTitle: '速度历史',
          chartEmpty: '暂无速度记录',
          chartSamples: (count) => count + ' 个采样',
          chartPeak: '峰值',
        }
      : {
          mainAgent: 'Main Agent',
          subAgent: 'Sub Agent',
          streaming: 'Streaming',
          running: 'Waiting for model',
          tool: 'Tool call',
          retrying: 'Retrying',
          idle: 'Idle',
          total: 'Session throughput',
          summary: (sessions, tps) => sessions + ' active · ' + tps + ' tok/s',
          active: 'Active',
          sum: 'total',
          noActivity: 'No activity',
          chartTitle: 'Speed history',
          chartEmpty: 'No speed samples yet',
          chartSamples: (count) => count + ' samples',
          chartPeak: 'Peak',
        }

    /**
     * `ctx.layout.selectPanel` face, installed by apply(). Guarded: the real
     * layout controller throws when a main panel is not registered, and a click
     * handler must never throw (worst case the navigation is a no-op).
     */
    let panelSelect = null
    function selectMainPanel(panelId) {
      if (typeof panelSelect !== 'function') return
      try {
        panelSelect(panelId)
      } catch {
        /* layout or panel not ready — ignore */
      }
    }

    // ==== generated usage panel — BEGIN =====================================
    // One-off esbuild output from the adapted reference dashboard
    // (.tmp/board/ref-usage-board/src/client/{index.tsx,i18n.ts,styles.ts}),
    // JSX→JS via jsxFactory h / jsxFragment Fragment. It closes over: h,
    // Fragment, createPortal, the React hooks destructured above, `zh`
    // (navigator language is Chinese) and selectMainPanel(id).
    // Do not hand-edit this block; the hand-written plugin code follows it.
    const DICT_ZH = {
      nav: "使用统计",
      title: "使用统计",
      appUsage: "token用量",
      back: "返回对话",
      noData: "暂无数据",
      loadError: "统计数据暂时无法读取",
      loading: "正在建立本地增量索引…",
      tokenUnit: "Token",
      daysUnit: "天",
      hourMinute: "{h} 小时 {m} 分",
      minutesOnly: "{m} 分钟",
      subMinute: "1 分钟以内",
      dayHour: "{d} 天 {h} 小时",
      statTokens: "累计 Token 数",
      statTokensDetail: "输入、输出与缓存合计",
      statPeak: "峰值 Token 数",
      statPeakDetail: "单日最高 Token 消耗",
      statLongestChat: "最长聊天时长",
      statLongestChatDetail: "单次会话首末事件间隔",
      statCurrentStreak: "当前连续天数",
      statLongestStreak: "最长连续天数",
      activityTitle: "Token 活动",
      yearLabel: "年份",
      themeLabel: "主题",
      modeDaily: "每日",
      modeWeekly: "每周",
      modeMonthly: "每月",
      modeCumulative: "累计",
      less: "Less",
      more: "More",
      mon: "一",
      wed: "三",
      fri: "五",
      callsSuffix: "轮",
      dayDetail: "{date} · {tokens} {token} · {calls} {callsUnit}",
      weekDetail: "{range} · {tokens} {token}",
      monthDetail: "{month} · {tokens} {token}",
      cumulativeDetail: "{date} · 累计 {tokens} {token}",
      insightsTitle: "活动洞察",
      fastMode: "快速模式",
      fastModeDetail: "命中快速模型（flash/turbo 等）的调用占比",
      topEffort: "最常用的推理强度",
      skillsExplored: "已探索的技能",
      skillsTotal: "使用的技能总数",
      totalChats: "聊天总数",
      skillsTitle: "最常用的技能",
      runsSuffix: "次运行",
      modelShareTitle: "模型 Token 占比",
      modelShareNote: "输入、输出与缓存合计",
      modelRangeLabel: "时间范围",
      modelRange24h: "24 小时内",
      modelRange7d: "7 天",
      modelRange30d: "30 天",
      modelRangeAll: "全部",
      otherModel: "其他",
      modelDetail: "{name} · {tokens} {token} · {percent}%",
      peakPercent: "{percent}%",
      effortOff: "关闭",
      effortLow: "低",
      effortMedium: "中",
      effortHigh: "高",
      effortXhigh: "极高",
      effortUltra: "超高",
      effortMax: "极高"
    };
    const DICT_EN = {
      nav: "Usage Stats",
      title: "Usage Stats",
      appUsage: "Token Usage",
      back: "Back to chat",
      noData: "No data",
      loadError: "Unable to load usage stats",
      loading: "Building local index…",
      tokenUnit: "tokens",
      daysUnit: "days",
      hourMinute: "{h}h {m}m",
      minutesOnly: "{m}m",
      subMinute: "<1m",
      dayHour: "{d}d {h}h",
      statTokens: "Total Tokens",
      statTokensDetail: "Input, output and cache combined",
      statPeak: "Peak Tokens",
      statPeakDetail: "Highest single-day token total",
      statLongestChat: "Longest Chat",
      statLongestChatDetail: "First-to-last event span of a session",
      statCurrentStreak: "Current Streak",
      statLongestStreak: "Longest Streak",
      activityTitle: "Token Activity",
      yearLabel: "Year",
      themeLabel: "Theme",
      modeDaily: "Daily",
      modeWeekly: "Weekly",
      modeMonthly: "Monthly",
      modeCumulative: "Cumulative",
      less: "Less",
      more: "More",
      mon: "M",
      wed: "W",
      fri: "F",
      callsSuffix: "calls",
      dayDetail: "{date} · {tokens} {token} · {calls} {callsUnit}",
      weekDetail: "{range} · {tokens} {token}",
      monthDetail: "{month} · {tokens} {token}",
      cumulativeDetail: "{date} · {tokens} {token} total",
      insightsTitle: "Activity Insights",
      fastMode: "Fast mode",
      fastModeDetail: "Share of calls hitting fast models (flash/turbo etc.)",
      topEffort: "Top reasoning effort",
      skillsExplored: "Skills explored",
      skillsTotal: "Skill invocations",
      totalChats: "Total chats",
      skillsTitle: "Most Used Skills",
      runsSuffix: "runs",
      modelShareTitle: "Tokens by Model",
      modelShareNote: "Input, output and cache",
      modelRangeLabel: "Time range",
      modelRange24h: "Last 24 hours",
      modelRange7d: "Last 7 days",
      modelRange30d: "Last 30 days",
      modelRangeAll: "All time",
      otherModel: "Other",
      modelDetail: "{name} · {tokens} {token} · {percent}%",
      peakPercent: "{percent}%",
      effortOff: "Off",
      effortLow: "Low",
      effortMedium: "Medium",
      effortHigh: "High",
      effortXhigh: "Extreme",
      effortUltra: "Ultra",
      effortMax: "Extreme"
    };
    const DICTIONARIES = { zh: DICT_ZH, en: DICT_EN };
    function activeLanguage() {
      return zh ? "zh" : "en";
    }
    function translate(lang, key, vars) {
      let text = DICTIONARIES[lang][key];
      if (vars !== void 0) {
        for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value));
      }
      return text;
    }
    function formatDateLabel(date, lang) {
      const [, month = "", day = ""] = date.split("-");
      return lang === "zh" ? `${Number(month)}月${Number(day)}日` : `${Number(month)}/${Number(day)}`;
    }
    function numberLocaleOf(lang) {
      return lang === "zh" ? "zh-CN" : "en-US";
    }
    function useLocale() {
      const lang = activeLanguage();
      const numberLocale = numberLocaleOf(lang);
      return {
        lang,
        numberLocale,
        t: (key, vars) => translate(lang, key, vars)
      };
    }
    function Icon({ name, size = 18 }) {
      const paths = {
        chart: /* @__PURE__ */ h(Fragment, null, /* @__PURE__ */ h("path", { d: "M4 19V9M10 19V5M16 19v-7M22 19H2" })),
        back: /* @__PURE__ */ h(Fragment, null, /* @__PURE__ */ h("path", { d: "m15 18-6-6 6-6" }), /* @__PURE__ */ h("path", { d: "M9 12h11" })),
        spark: /* @__PURE__ */ h(Fragment, null, /* @__PURE__ */ h("path", { d: "M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" }))
      };
      return /* @__PURE__ */ h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" }, paths[name]);
    }
    function localDate(offset = 0) {
      const date = /* @__PURE__ */ new Date();
      date.setDate(date.getDate() + offset);
      const year = date.getFullYear();
      return `${year}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    }
    function isoLocal(date) {
      const year = date.getFullYear();
      return `${year}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    }
    function compact(value, numberLocale) {
      return new Intl.NumberFormat(numberLocale, { notation: "compact", maximumFractionDigits: 1 }).format(value);
    }
    function monthShort(date, lang) {
      return new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en-US", { month: "short" }).format(date);
    }
    function clampTipX(x) {
      return Math.min(window.innerWidth - 150, Math.max(150, x));
    }
    function useFloatingTip() {
      const [tip, setTip] = useState(null);
      const show = useCallback((x, y, text) => {
        setTip({ x, y, text });
      }, []);
      const hide = useCallback(() => {
        setTip(null);
      }, []);
      const node = tip === null ? null : createPortal(/* @__PURE__ */ h("div", { "data-token-usage-board": true, className: "us-floating-tip", role: "tooltip", style: { left: tip.x, top: tip.y } }, tip.text), document.body);
      return { show, hide, node };
    }
    function formatDuration(ms, t) {
      if (ms <= 0) return "0";
      const totalMinutes = Math.floor(ms / 6e4);
      if (totalMinutes < 1) return t("subMinute");
      if (totalMinutes < 60) return t("minutesOnly", { m: totalMinutes });
      const totalHours = Math.floor(totalMinutes / 60);
      if (totalHours < 48) return t("hourMinute", { h: totalHours, m: totalMinutes % 60 });
      const totalDays = Math.floor(totalHours / 24);
      return t("dayHour", { d: totalDays, h: totalHours % 24 });
    }
    function effortLabel(id, t) {
      const labels = { off: "effortOff", low: "effortLow", medium: "effortMedium", high: "effortHigh", xhigh: "effortXhigh", ultra: "effortUltra", max: "effortMax" };
      const key = labels[id.toLowerCase()];
      return key === void 0 ? id : t(key);
    }
    function finiteNumber(value) {
      return typeof value === "number" && Number.isFinite(value) ? value : 0;
    }
    function stringOf(value) {
      return typeof value === "string" ? value : "";
    }
    /** One host/fallback model row → the shape the pie consumes. */
    function normalizeModelRows(list) {
      return (Array.isArray(list) ? list : []).map((entry) => ({
        key: stringOf(entry && entry.key),
        provider: stringOf(entry && entry.provider),
        model: stringOf(entry && entry.model) || "unknown",
        tokens: finiteNumber(entry && entry.tokens),
        percent: finiteNumber(entry && entry.percent)
      }));
    }
    /** Per-day model token map (`provider/model` → tokens), used by the day-bucket fallback. */
    function normalizeDayModels(value) {
      const models = {};
      if (value !== null && typeof value === "object" && !Array.isArray(value)) {
        for (const [key, amount] of Object.entries(value)) {
          const tokens = finiteNumber(amount);
          if (tokens > 0) models[key] = tokens;
        }
      }
      return models;
    }
    function normalizeSnapshot(raw) {
      const source = raw !== null && typeof raw === "object" ? raw : {};
      const allTimeSource = source.allTime !== null && typeof source.allTime === "object" ? source.allTime : {};
      const totalsSource = allTimeSource.totals !== null && typeof allTimeSource.totals === "object" ? allTimeSource.totals : {};
      const totals = {
        tokens: finiteNumber(totalsSource.tokens),
        peakDayTokens: finiteNumber(totalsSource.peakDayTokens),
        longestSessionMs: finiteNumber(totalsSource.longestSessionMs),
        currentStreak: finiteNumber(totalsSource.currentStreak),
        longestStreak: finiteNumber(totalsSource.longestStreak),
        chats: finiteNumber(totalsSource.chats),
        totalCalls: finiteNumber(totalsSource.totalCalls),
        fastCalls: finiteNumber(totalsSource.fastCalls),
        uniqueSkills: finiteNumber(totalsSource.uniqueSkills),
        skillInvocations: finiteNumber(totalsSource.skillInvocations),
        efforts: (Array.isArray(totalsSource.efforts) ? totalsSource.efforts : []).map((entry) => ({ id: stringOf(entry && entry.id), percent: finiteNumber(entry && entry.percent) }))
      };
      const models = normalizeModelRows(allTimeSource.models);
      const days = (Array.isArray(source.days) ? source.days : []).map((entry) => ({ date: stringOf(entry && entry.date), tokens: finiteNumber(entry && entry.tokens), calls: finiteNumber(entry && entry.calls), models: normalizeDayModels(entry && entry.models) })).filter((entry) => /^\d{4}-\d{2}-\d{2}$/.test(entry.date));
      const topSkills = (Array.isArray(source.topSkills) ? source.topSkills : []).slice(0, 5).map((entry) => ({ name: stringOf(entry && entry.name), runs: finiteNumber(entry && entry.runs) })).filter((entry) => entry.name !== "");
      // Rolling model windows from the host (24h/7d/30d); absent on older hosts,
      // where the pie falls back to day buckets.
      const windowSource = source.modelWindows !== null && typeof source.modelWindows === "object" ? source.modelWindows : {};
      const modelWindows = {};
      for (const id of ["24h", "7d", "30d"]) {
        const windowEntry = windowSource[id] !== null && typeof windowSource[id] === "object" ? windowSource[id] : null;
        // Only claim a window when the host really supplied rows; an absent
        // window keeps the day-bucket fallback in play for older hosts.
        if (windowEntry !== null && Array.isArray(windowEntry.models)) {
          modelWindows[id] = { total: finiteNumber(windowEntry.total), models: normalizeModelRows(windowEntry.models) };
        }
      }
      return { allTime: { totals, models }, days, topSkills, modelWindows, indexReady: source.indexReady !== false };
    }
    function StatStrip({ snapshot }) {
      const { t, numberLocale } = useLocale();
      const allTime = snapshot.allTime.totals;
      const cells = [
        { label: t("statTokens"), value: compact(allTime.tokens, numberLocale), detail: t("statTokensDetail") },
        { label: t("statPeak"), value: compact(allTime.peakDayTokens, numberLocale), detail: t("statPeakDetail") },
        { label: t("statLongestChat"), value: formatDuration(allTime.longestSessionMs, t), detail: t("statLongestChatDetail") },
        { label: t("statCurrentStreak"), value: `${allTime.currentStreak} ${t("daysUnit")}` },
        { label: t("statLongestStreak"), value: `${allTime.longestStreak} ${t("daysUnit")}` }
      ];
      return /* @__PURE__ */ h("div", { className: "us-stats-strip" }, cells.map((cell) => /* @__PURE__ */ h("div", { className: "us-stat-cell", key: cell.label }, /* @__PURE__ */ h("div", { className: "us-stat-value", title: cell.detail ?? void 0 }, cell.value), /* @__PURE__ */ h("div", { className: "us-stat-label" }, cell.label))));
    }
    /** Monday-start week columns covering one full calendar year, with future/outside flags. */
    function buildYearWeeks(year) {
      const todayIso = isoLocal(new Date());
      const jan1 = new Date(year, 0, 1);
      const weekStart = new Date(jan1);
      weekStart.setDate(jan1.getDate() - (jan1.getDay() + 6) % 7);
      const dec31 = new Date(year, 11, 31);
      const lastDay = new Date(dec31);
      lastDay.setDate(dec31.getDate() + 6 - (dec31.getDay() + 6) % 7);
      const weeks = [];
      for (const cursor = new Date(weekStart); cursor <= lastDay; cursor.setDate(cursor.getDate() + 7)) {
        const days = [];
        for (let index = 0; index < 7; index += 1) {
          const date = new Date(cursor);
          date.setDate(cursor.getDate() + index);
          const iso = isoLocal(date);
          days.push({ iso, outside: date.getFullYear() !== year, future: iso > todayIso });
        }
        weeks.push({ start: new Date(cursor), days });
      }
      return weeks;
    }

    // Calendar heatmap themes extracted from the user-supplied design-token
    // document (calendar-heatmap-design-tokens.md, v1.0.0). Only the colour
    // palette is applied so the year grid keeps its layout and geometry.
    const HEAT_THEMES = [
      { id: "github-reference", label: "GitHub 经典", levels: ["#EFF2F5", "#ACEEBB", "#4AC26B", "#2DA44E", "#116329"] },
      { id: "habitkit-inspired", label: "HabitKit 深绿", levels: ["#242832", "#21433F", "#24675A", "#31A488", "#57D9B1"] },
      { id: "habitify-inspired", label: "Habitify 蓝紫", levels: ["#EEF0F7", "#DAD8FF", "#AAA4F6", "#7768E8", "#5140C7"] },
      { id: "pomodoro-inspired", label: "Pomodoro 暖橙", levels: ["#292522", "#563527", "#8C482A", "#CA6B35", "#F4A261"] },
      { id: "gitlab-inspired", label: "GitLab 紫", levels: ["#ECECF2", "#D9D2F2", "#B39DDB", "#8562BF", "#594099"] },
      { id: "pixela-inspired", label: "Pixela 青蓝", levels: ["#EDF2F4", "#CCE8F4", "#8DC9E2", "#459BC2", "#176889"] },
      { id: "routine-inspired", label: "Routine 蓝", levels: ["#F0F2F5", "#D4E2F6", "#9DBCE8", "#5F8EC9", "#315F9A"] },
      { id: "highcharts-inspired", label: "Highcharts 蓝", levels: ["#F2F4F7", "#D9ECF4", "#A3D0E2", "#5EA9C5", "#26758F"] }
    ];
    const HEAT_THEME_KEY = "dsh-token-board:heat-theme";
    function heatThemeById(id) {
      for (const theme of HEAT_THEMES) if (theme.id === id) return theme;
      return HEAT_THEMES[0];
    }
    function heatThemeVars(theme) {
      return {
        "--tb-heat-0": theme.levels[0],
        "--tb-heat-1": theme.levels[1],
        "--tb-heat-2": theme.levels[2],
        "--tb-heat-3": theme.levels[3],
        "--tb-heat-4": theme.levels[4],
        "--tb-heat-accent": theme.levels[3]
      };
    }
    function storedHeatTheme() {
      try {
        return heatThemeById(String(localStorage.getItem(HEAT_THEME_KEY) || "")).id;
      } catch {
        return HEAT_THEMES[0].id;
      }
    }

    const ACTIVITY_MODES = ["daily", "weekly", "monthly", "cumulative"];
    function heatLevel(tokens, max) {
      return tokens === 0 ? 0 : Math.max(1, Math.min(4, Math.ceil(Math.log1p(tokens) / Math.log1p(max) * 4)));
    }
    function heatDayMap(days) {
      const map = new Map();
      for (const day of Array.isArray(days) ? days : []) if (day && typeof day.date === "string") map.set(day.date, day);
      return map;
    }
    /**
     * Month labels aligned to the actual month starts: a column is labelled when
     * the week contains the 1st day of a month inside the selected year.
     */
    function monthStartLabels(weeks, year, lang) {
      const labels = new Array(weeks.length).fill("");
      for (let index = 0; index < weeks.length; index += 1) {
        const week = weeks[index];
        for (const day of week.days) {
          if (day.outside || !day.iso.endsWith("-01")) continue;
          labels[index] = monthShort(new Date(year, Number(day.iso.slice(5, 7)) - 1, 1), lang);
          break;
        }
        if (labels[index] === "" && index === 0) {
          labels[index] = monthShort(new Date(year, 0, 1), lang);
        }
      }
      return labels;
    }

    function DailyGrid({ days, year }) {
      const { t, lang, numberLocale } = useLocale();
      const { show, hide, node } = useFloatingTip();
      const dayMap = useMemo(() => heatDayMap(days), [days]);
      const weeks = useMemo(() => buildYearWeeks(year), [year]);
      const max = useMemo(() => Math.max(1, ...(Array.isArray(days) ? days : []).map((day) => day.tokens)), [days]);
      const monthLabels = useMemo(() => monthStartLabels(weeks, year, lang), [weeks, year, lang]);
      const showTip = (target, text) => {
        const rect = target.getBoundingClientRect();
        show(clampTipX(rect.left + rect.width / 2), Math.max(4, rect.top - 10), text);
      };
      const columns = weeks.length;
      const gridStyle = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` };
      return /* @__PURE__ */ h(Fragment, null, /* @__PURE__ */ h("div", { className: "us-heat-scroll" }, /* @__PURE__ */ h("div", { className: "us-heat-week" }, /* @__PURE__ */ h("span", null, t("mon")), /* @__PURE__ */ h("span", null, t("wed")), /* @__PURE__ */ h("span", null, t("fri"))), /* @__PURE__ */ h("div", { className: "us-heat-body" }, /* @__PURE__ */ h("div", { className: "us-heat", style: gridStyle }, weeks.map((week, weekIndex) => week.days.map((day, dayIndex) => {
        const key = `${weekIndex}-${dayIndex}`;
        if (day.outside) return /* @__PURE__ */ h("span", { className: "us-cell", key, "data-outside": "true", "aria-hidden": "true" });
        if (day.future) return /* @__PURE__ */ h("span", { className: "us-cell", key: day.iso, "data-future": "true", "aria-hidden": "true" });
        const record = dayMap.get(day.iso);
        if (record === void 0 || ((record.tokens ?? 0) === 0 && (record.calls ?? 0) === 0)) return /* @__PURE__ */ h("span", { className: "us-cell", key: day.iso, "data-level": 0, "aria-hidden": "true" });
        const text = t("dayDetail", { date: formatDateLabel(day.iso, lang), tokens: compact(record.tokens, numberLocale), token: t("tokenUnit"), calls: record.calls, callsUnit: t("callsSuffix") });
        return /* @__PURE__ */ h("span", { className: "us-cell us-cell-tip", key: day.iso, "data-level": heatLevel(record.tokens, max), "aria-label": text, tabIndex: 0, onMouseEnter: (event) => showTip(event.currentTarget, text), onMouseLeave: hide, onFocus: (event) => showTip(event.currentTarget, text), onBlur: hide });
      }))), /* @__PURE__ */ h("div", { className: "us-heat-months", style: gridStyle, "aria-hidden": "true" }, monthLabels.map((label, index) => /* @__PURE__ */ h("span", { key: index }, label))))), node);
    }
    function useBarTip(title, value, max) {
      const { show, hide, node } = useFloatingTip();
      const onEnter = useCallback((slot, index) => {
        const rect = slot.getBoundingClientRect();
        const barArea = Math.max(0, rect.height - 18);
        const top = rect.top + barArea * (1 - Math.min(1, value(index) / max));
        show(clampTipX(rect.left + rect.width / 2), Math.max(4, top - 10), title(index));
      }, [show, title, value, max]);
      return { onEnter, hide, node };
    }
    function WeeklyBars({ days, year }) {
      const { t, lang, numberLocale } = useLocale();
      const dayMap = useMemo(() => heatDayMap(days), [days]);
      const weeks = useMemo(() => buildYearWeeks(year), [year]);
      const totals = useMemo(() => weeks.map((week) => week.days.reduce((sum, day) => sum + ((dayMap.get(day.iso) ?? {}).tokens ?? 0), 0)), [weeks, dayMap]);
      const max = Math.max(1, ...totals);
      const tip = useBarTip((index) => {
        const week = weeks[index];
        if (week === void 0) return "";
        const end = new Date(week.start);
        end.setDate(week.start.getDate() + 6);
        const range = `${formatDateLabel(isoLocal(week.start), lang)} – ${formatDateLabel(isoLocal(end), lang)}`;
        return t("weekDetail", { range, tokens: compact(totals[index] ?? 0, numberLocale), token: t("tokenUnit") });
      }, (index) => totals[index] ?? 0, max);
      const monthLabels = useMemo(() => monthStartLabels(weeks, year, lang), [weeks, year, lang]);
      return /* @__PURE__ */ h("div", { className: "us-bars" }, weeks.map((week, index) => {
        const future = week.days.every((day) => day.future || day.outside);
        const end = new Date(week.start);
        end.setDate(week.start.getDate() + 6);
        const range = `${formatDateLabel(isoLocal(week.start), lang)} – ${formatDateLabel(isoLocal(end), lang)}`;
        const title = t("weekDetail", { range, tokens: compact(totals[index] ?? 0, numberLocale), token: t("tokenUnit") });
        return /* @__PURE__ */ h("div", { className: "us-bar-slot", key: index, "data-future": future || void 0, onMouseEnter: future ? void 0 : (event) => tip.onEnter(event.currentTarget, index), onMouseLeave: future ? void 0 : tip.hide }, /* @__PURE__ */ h("div", { className: "us-bar", style: { height: `${(totals[index] ?? 0) / max * 100}%` }, "aria-label": future ? void 0 : title, tabIndex: future ? void 0 : 0 }), /* @__PURE__ */ h("span", { className: "us-bar-label" }, monthLabels[index] ?? ""));
      }), tip.node);
    }
    function MonthlyBars({ days, year }) {
      const { t, lang, numberLocale } = useLocale();
      const months = useMemo(() => Array.from({ length: 12 }, (_, index) => {
        const label = new Date(year, index, 1);
        const key = `${year}-${String(index + 1).padStart(2, "0")}`;
        let total = 0;
        for (const day of Array.isArray(days) ? days : []) if (day.date.startsWith(`${key}-`)) total += day.tokens;
        return { key, label, total };
      }), [days, year]);
      const max = Math.max(1, ...months.map((month) => month.total));
      const tip = useBarTip((index) => {
        const month = months[index];
        if (month === void 0) return "";
        return t("monthDetail", { month: monthShort(month.label, lang), tokens: compact(month.total, numberLocale), token: t("tokenUnit") });
      }, (index) => months[index]?.total ?? 0, max);
      const now = new Date();
      return /* @__PURE__ */ h("div", { className: "us-bars" }, months.map((month, index) => {
        const future = year > now.getFullYear() || (year === now.getFullYear() && index > now.getMonth());
        const label = monthShort(month.label, lang);
        const title = t("monthDetail", { month: label, tokens: compact(month.total, numberLocale), token: t("tokenUnit") });
        return /* @__PURE__ */ h("div", { className: "us-bar-slot", key: month.key, "data-future": future || void 0, onMouseEnter: future ? void 0 : (event) => tip.onEnter(event.currentTarget, index), onMouseLeave: future ? void 0 : tip.hide }, /* @__PURE__ */ h("div", { className: "us-bar", style: { height: `${future ? 0 : month.total / max * 100}%` }, "aria-label": future ? void 0 : title, tabIndex: future ? void 0 : 0 }), /* @__PURE__ */ h("span", { className: "us-bar-label" }, label));
      }), tip.node);
    }
    function CumulativeChart({ days, year }) {
      const { t, lang, numberLocale } = useLocale();
      const frameRef = useRef(null);
      const [hover, setHover] = useState(null);
      const { show, hide, node } = useFloatingTip();
      const sequence = useMemo(() => {
        const dayMap = heatDayMap(days);
        const todayIso = isoLocal(new Date());
        const currentYear = new Date().getFullYear();
        const endIso = year === currentYear ? todayIso : `${year}-12-31`;
        const list = [];
        const cursor = new Date(year, 0, 1);
        while (isoLocal(cursor) <= endIso) {
          const iso = isoLocal(cursor);
          list.push({ date: iso, tokens: (dayMap.get(iso) ?? {}).tokens ?? 0 });
          cursor.setDate(cursor.getDate() + 1);
        }
        return list;
      }, [days, year]);
      const { points, max, monthLabels, values } = useMemo(() => {
        let running = 0;
        const pointValues = sequence.map((day) => running += day.tokens);
        const peak = Math.max(1, running);
        const height = 190;
        const step = sequence.length > 1 ? 720 / (sequence.length - 1) : 720;
        const pointList = pointValues.map((value, index) => `${(index * step).toFixed(2)},${(height - value / peak * height).toFixed(2)}`);
        const todayIso = isoLocal(new Date());
        const labels = [];
        for (let month = 0; month < 12; month += 1) {
          const startIso = `${year}-${String(month + 1).padStart(2, "0")}-01`;
          if (startIso > todayIso) break;
          const at = sequence.findIndex((day) => day.date === startIso);
          if (at < 0) continue;
          const fraction = sequence.length > 1 ? at / (sequence.length - 1) : 0;
          labels.push({ key: startIso, label: monthShort(new Date(year, month, 1), lang), fraction });
        }
        return { points: pointList.join(" "), max: peak, monthLabels: labels, values: pointValues };
      }, [sequence, year, lang]);
      const onMove = (event) => {
        const frame = frameRef.current;
        if (frame === null || sequence.length === 0) return;
        const rect = frame.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        const frac = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
        const index = Math.min(sequence.length - 1, Math.round(frac * (sequence.length - 1)));
        const day = sequence[index];
        const value = values[index];
        if (day === void 0 || value === void 0) return;
        const x = rect.left + (sequence.length > 1 ? index / (sequence.length - 1) * rect.width : 0);
        const y = rect.top + (1 - value / max) * rect.height;
        setHover(index);
        show(clampTipX(x), Math.max(4, y - 12), t("cumulativeDetail", { date: formatDateLabel(day.date, lang), tokens: compact(value, numberLocale), token: t("tokenUnit") }));
      };
      const onLeave = () => {
        setHover(null);
        hide();
      };
      const areaPath = points.length > 0 ? `M0,190 L${points} L720,190 Z` : "";
      const hoverFrac = hover === null || sequence.length <= 1 ? 0 : hover / (sequence.length - 1);
      const hoverValue = hover === null ? void 0 : values[hover];
      return /* @__PURE__ */ h("div", { className: "us-cum-wrap" }, /* @__PURE__ */ h("div", { className: "us-cum-frame", ref: frameRef, onMouseMove: onMove, onMouseLeave: onLeave }, /* @__PURE__ */ h("svg", { viewBox: "0 0 720 190", preserveAspectRatio: "none", role: "img", "aria-label": t("modeCumulative") }, /* @__PURE__ */ h("path", { className: "us-cum-area", d: areaPath }), /* @__PURE__ */ h("polyline", { className: "us-cum-line", points })), hover !== null && hoverValue !== void 0 && /* @__PURE__ */ h(Fragment, null, /* @__PURE__ */ h("span", { className: "us-cum-guide", style: { left: `${hoverFrac * 100}%` }, "aria-hidden": "true" }), /* @__PURE__ */ h("span", { className: "us-cum-dot", style: { left: `${hoverFrac * 100}%`, top: `${(1 - hoverValue / max) * 100}%` }, "aria-hidden": "true" })), /* @__PURE__ */ h("span", { className: "us-cum-peak" }, compact(max, numberLocale), " ", t("tokenUnit"))), /* @__PURE__ */ h("div", { className: "us-cum-months", "aria-hidden": "true" }, monthLabels.map((mark) => /* @__PURE__ */ h("span", { key: mark.key, style: { left: `${mark.fraction * 100}%` } }, mark.label))), node);
    }
    function TokenActivity({ days }) {
      const { t, lang } = useLocale();
      const [mode, setMode] = useState("daily");
      const currentYear = new Date().getFullYear();
      const years = useMemo(() => {
        const found = new Set([currentYear]);
        for (const day of Array.isArray(days) ? days : []) {
          const year = Number(String(day && day.date || "").slice(0, 4));
          const active = day && ((day.tokens ?? 0) > 0 || (day.calls ?? 0) > 0);
          if (active && Number.isInteger(year) && year > 1970) found.add(year);
        }
        return [...found].sort((left, right) => right - left);
      }, [days, currentYear]);
      const [year, setYear] = useState(currentYear);
      const selectedYear = years.includes(year) ? year : currentYear;
      const [themeId, setThemeId] = useState(storedHeatTheme);
      const theme = heatThemeById(themeId);
      const chooseTheme = (nextId) => {
        const next = heatThemeById(nextId);
        setThemeId(next.id);
        try { localStorage.setItem(HEAT_THEME_KEY, next.id) } catch { /* storage may be unavailable */ }
      };
      const modeLabels = { daily: "modeDaily", weekly: "modeWeekly", monthly: "modeMonthly", cumulative: "modeCumulative" };
      const themeSelect = /* @__PURE__ */ h("span", { className: "us-year-wrap" }, /* @__PURE__ */ h("select", {
        className: "us-year",
        value: theme.id,
        "aria-label": t("themeLabel"),
        title: t("themeLabel"),
        onChange: (event) => chooseTheme(event.target.value),
      }, HEAT_THEMES.map((option) => /* @__PURE__ */ h("option", { key: option.id, value: option.id }, option.label))), /* @__PURE__ */ h("span", { className: "us-year-arrow", "aria-hidden": "true" }, /* @__PURE__ */ h("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" }, /* @__PURE__ */ h("path", { d: "m6 9 6 6 6-6" }))));
      const select = /* @__PURE__ */ h("span", { className: "us-year-wrap" }, /* @__PURE__ */ h("select", {
        className: "us-year",
        value: String(selectedYear),
        "aria-label": t("yearLabel"),
        title: t("yearLabel"),
        onChange: (event) => setYear(Number(event.target.value)),
      }, years.map((option) => /* @__PURE__ */ h("option", { key: option, value: String(option) }, String(option)))), /* @__PURE__ */ h("span", { className: "us-year-arrow", "aria-hidden": "true" }, /* @__PURE__ */ h("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" }, /* @__PURE__ */ h("path", { d: "m6 9 6 6 6-6" }))));
      return /* @__PURE__ */ h("section", { className: "us-panel", style: heatThemeVars(theme), "data-heat-theme": theme.id }, /* @__PURE__ */ h("div", { className: "us-panel-head" }, /* @__PURE__ */ h("span", { className: "us-activity-head" }, /* @__PURE__ */ h("span", { className: "us-panel-title" }, t("activityTitle")), select, themeSelect), /* @__PURE__ */ h("span", { className: "us-activity-controls" }, /* @__PURE__ */ h("span", { className: "us-heat-legend" }, /* @__PURE__ */ h("span", null, t("less")), [0, 1, 2, 3, 4].map((level) => /* @__PURE__ */ h("span", { className: "us-cell", key: level, "data-level": level, "aria-hidden": "true" })), /* @__PURE__ */ h("span", null, t("more"))), /* @__PURE__ */ h("span", { className: "us-segment", "aria-label": t("activityTitle") }, ACTIVITY_MODES.map((item) => /* @__PURE__ */ h("button", { type: "button", key: item, "aria-pressed": mode === item, onClick: () => setMode(item) }, t(modeLabels[item])))))), mode === "daily" && /* @__PURE__ */ h(DailyGrid, { days, year: selectedYear }), mode === "weekly" && /* @__PURE__ */ h(WeeklyBars, { days, year: selectedYear }), mode === "monthly" && /* @__PURE__ */ h(MonthlyBars, { days, year: selectedYear }), mode === "cumulative" && /* @__PURE__ */ h(CumulativeChart, { days, year: selectedYear }));
    }
    function Insights({ snapshot }) {
      const { t, numberLocale } = useLocale();
      const allTime = snapshot.allTime.totals;
      const fastPercent = allTime.totalCalls === 0 ? 0 : Math.round(allTime.fastCalls / allTime.totalCalls * 100);
      const topEffort = allTime.efforts[0];
      const rows = [
        { label: t("fastMode"), value: `${fastPercent}%`, sub: t("fastModeDetail") },
        { label: t("topEffort"), value: topEffort === void 0 ? t("noData") : `${effortLabel(topEffort.id, t)}: ${Math.round(topEffort.percent)}%` },
        { label: t("skillsExplored"), value: new Intl.NumberFormat(numberLocale).format(allTime.uniqueSkills) },
        { label: t("skillsTotal"), value: new Intl.NumberFormat(numberLocale).format(allTime.skillInvocations) },
        { label: t("totalChats"), value: new Intl.NumberFormat(numberLocale).format(allTime.chats) }
      ];
      return /* @__PURE__ */ h("section", { className: "us-panel" }, /* @__PURE__ */ h("div", { className: "us-panel-head" }, /* @__PURE__ */ h("span", { className: "us-panel-title" }, t("insightsTitle"))), rows.map((row) => /* @__PURE__ */ h("div", { className: "us-duo-row", key: row.label }, /* @__PURE__ */ h("span", { className: "us-duo-label", title: row.sub }, row.label), /* @__PURE__ */ h("span", { className: "us-duo-value" }, row.value))));
    }
    function SkillList({ snapshot }) {
      const { t, numberLocale } = useLocale();
      return /* @__PURE__ */ h("section", { className: "us-panel" }, /* @__PURE__ */ h("div", { className: "us-panel-head" }, /* @__PURE__ */ h("span", { className: "us-panel-title" }, t("skillsTitle"))), snapshot.topSkills.length === 0 ? /* @__PURE__ */ h("div", { className: "us-duo-row" }, /* @__PURE__ */ h("span", { className: "us-duo-label" }, t("noData"))) : snapshot.topSkills.map((skill) => /* @__PURE__ */ h("div", { className: "us-skill-row", key: skill.name }, /* @__PURE__ */ h("span", { className: "us-skill-mark" }, /* @__PURE__ */ h(Icon, { name: "spark", size: 13 })), /* @__PURE__ */ h("span", { className: "us-skill-name", title: skill.name }, skill.name), /* @__PURE__ */ h("span", { className: "us-skill-count" }, new Intl.NumberFormat(numberLocale).format(skill.runs), " ", t("runsSuffix")))));
    }
    const PROVIDER_LABELS = {
      "opencode-go": "OpenCode Go",
      "deepseek-official": "DeepSeek 官方",
      "deepseek-account": "DeepSeek 官方",
      "deepseek": "DeepSeek"
    };
    function providerLabel(provider) {
      const value = typeof provider === "string" ? provider.trim() : "";
      if (value === "") return "";
      return PROVIDER_LABELS[value.toLowerCase()] ?? value;
    }
    const PIE_COLORS = ["#1684ff", "#219653", "#9368ef", "#f59e0b", "#ef5da8", "#22b8b5", "#8b5cf6", "#10b981"];
    const PIE_OTHER_COLOR = "#c3c9d1";
    const PIE_HOLE_PX = 30;
    function withAlpha(hex, alpha) {
      const value = hex.replace("#", "");
      const red = Number.parseInt(value.slice(0, 2), 16);
      const green = Number.parseInt(value.slice(2, 4), 16);
      const blue = Number.parseInt(value.slice(4, 6), 16);
      return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
    }
    const MODEL_RANGE_IDS = ["24h", "7d", "30d", "all"];
    const MODEL_RANGE_LABEL_KEYS = {
      "24h": "modelRange24h",
      "7d": "modelRange7d",
      "30d": "modelRange30d",
      "all": "modelRangeAll"
    };
    /**
     * Day-bucket fallback for hosts that predate the rolling `modelWindows`
     * (the running host only picks up new host code after a `dsh web` restart):
     * 24h degrades to "today", 7d/30d count the last N local days incl. today.
     */
    function modelsFromTotals(totalsByKey) {
      let total = 0;
      for (const amount of totalsByKey.values()) total += amount;
      const models = [...totalsByKey.entries()]
        .map(([key, tokens]) => {
          const slash = key.indexOf("/");
          const provider = slash === -1 ? "" : key.slice(0, slash);
          const model = slash === -1 ? key : key.slice(slash + 1);
          return { key, provider, model, tokens, percent: total === 0 ? 0 : tokens / total * 100 };
        })
        .sort((a, b) => b.tokens - a.tokens || a.key.localeCompare(b.key));
      return { total, models };
    }
    function addDayModels(totalsByKey, day, fraction) {
      if (!day || day.models === null || typeof day.models !== "object") return;
      for (const [key, amount] of Object.entries(day.models)) {
        totalsByKey.set(key, (totalsByKey.get(key) ?? 0) + finiteNumber(amount) * fraction);
      }
    }
    function modelsFromDays(days, dayCount) {
      const list = Array.isArray(days) ? (dayCount === null ? days : days.slice(-dayCount)) : [];
      const totalsByKey = new Map();
      for (const day of list) addDayModels(totalsByKey, day, 1);
      return modelsFromTotals(totalsByKey);
    }
    /**
     * Pre-restart 24h fallback: the host still returns only day buckets, so the
     * rolling window is approximated as all of today plus the part of yesterday
     * that falls inside the last 24 hours (uniform within the day). Exact once
     * the host supplies `modelWindows` after a `dsh web` restart.
     */
    function modelsFromRolling24h(days) {
      const list = Array.isArray(days) ? days : [];
      const today = list[list.length - 1];
      const yesterday = list[list.length - 2];
      const now = new Date();
      const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const elapsed = Math.max(0, Math.min(24 * 60 * 60 * 1000, now.getTime() - dayStart));
      const yesterdayFraction = Math.max(0, (24 * 60 * 60 * 1000 - elapsed) / (24 * 60 * 60 * 1000));
      const totalsByKey = new Map();
      addDayModels(totalsByKey, yesterday, yesterdayFraction);
      addDayModels(totalsByKey, today, 1);
      return modelsFromTotals(totalsByKey);
    }
    /** Models for the selected pie range: exact host window, all-time rows, or day fallback. */
    function modelRangeData(snapshot, range) {
      if (range === "all") return { total: snapshot.allTime.totals.tokens, models: snapshot.allTime.models };
      const windows = snapshot.modelWindows !== null && typeof snapshot.modelWindows === "object" ? snapshot.modelWindows : {};
      const windowEntry = windows[range];
      if (windowEntry !== null && typeof windowEntry === "object" && Array.isArray(windowEntry.models)) {
        return { total: finiteNumber(windowEntry.total), models: windowEntry.models };
      }
      if (range === "24h") return modelsFromRolling24h(snapshot.days);
      return modelsFromDays(snapshot.days, range === "7d" ? 7 : 30);
    }
    function ModelPie({ snapshot }) {
      const { t, numberLocale } = useLocale();
      const [range, setRange] = useState("24h");
      const activeRange = modelRangeData(snapshot, range);
      const models = activeRange.models;
      const total = activeRange.total;
      const pieRef = useRef(null);
      const [hover, setHover] = useState(null);
      const { show, hide, node } = useFloatingTip();
      const segments = useMemo(() => {
        const top = models.slice(0, 8).map((model, index) => ({ key: model.key || `${model.provider}/${model.model}`, name: model.model, source: providerLabel(model.provider), color: PIE_COLORS[index] ?? PIE_OTHER_COLOR, tokens: model.tokens, percent: model.percent }));
        const rest = models.slice(8).reduce((sum, model) => sum + model.tokens, 0);
        if (rest > 0) top.push({ key: "other", name: t("otherModel"), source: "", color: PIE_OTHER_COLOR, tokens: rest, percent: total === 0 ? 0 : rest / total * 100 });
        return top;
      }, [models, total, t]);
      const ranges = useMemo(() => {
        let cursor = 0;
        return segments.map((segment) => {
          const from = cursor * 3.6;
          cursor += segment.percent;
          return { from, to: Math.min(cursor, 100) * 3.6 };
        });
      }, [segments]);
      const conic = useMemo(() => {
        let cursor = 0;
        const stops = segments.map((segment, index) => {
          const from = cursor;
          cursor += segment.percent;
          const color = hover === null || hover === index ? segment.color : withAlpha(segment.color, 0.45);
          return `${color} ${(from * 3.6).toFixed(2)}deg ${(Math.min(cursor, 100) * 3.6).toFixed(2)}deg`;
        });
        return stops.length === 0 ? `conic-gradient(${PIE_OTHER_COLOR} 0deg 360deg)` : `conic-gradient(${stops.join(", ")})`;
      }, [segments, hover]);
      const clearHover = () => {
        setHover(null);
        hide();
      };
      const activate = useCallback((index) => {
        const pie = pieRef.current;
        const segment = segments[index];
        if (pie === null || segment === void 0) return;
        setHover(index);
        const rect = pie.getBoundingClientRect();
        show(clampTipX(rect.left + rect.width / 2), Math.max(4, rect.top - 10), t("modelDetail", { name: segment.source === "" ? segment.name : `${segment.name} · ${segment.source}`, tokens: compact(segment.tokens, numberLocale), token: t("tokenUnit"), percent: segment.percent.toFixed(1) }));
      }, [segments, show, t, numberLocale]);
      const onMove = (event) => {
        const pie = pieRef.current;
        if (pie === null) return;
        const rect = pie.getBoundingClientRect();
        const dx = event.clientX - (rect.left + rect.width / 2);
        const dy = event.clientY - (rect.top + rect.height / 2);
        const radius = Math.hypot(dx, dy);
        if (radius < PIE_HOLE_PX || radius > rect.width / 2) {
          clearHover();
          return;
        }
        const deg = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
        const hit = ranges.findIndex((rangeItem) => deg >= rangeItem.from && deg < rangeItem.to);
        if (hit === -1) {
          clearHover();
          return;
        }
        if (hit !== hover) activate(hit);
      };
      const rangeSelect = h("span", { className: "us-year-wrap", key: "range" }, [
        h("select", {
          key: "select",
          className: "us-year",
          value: range,
          "aria-label": t("modelRangeLabel"),
          title: t("modelRangeLabel"),
          onChange: (event) => {
            setRange(event.target.value);
            setHover(null);
            hide();
          }
        }, MODEL_RANGE_IDS.map((id) => h("option", { key: id, value: id }, t(MODEL_RANGE_LABEL_KEYS[id])))),
        h("span", { key: "arrow", className: "us-year-arrow", "aria-hidden": "true" }, h("svg", {
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: "1.8",
          strokeLinecap: "round",
          strokeLinejoin: "round"
        }, h("path", { d: "m6 9 6 6 6-6" })))
      ]);
      const head = h("div", { className: "us-panel-head", key: "head" },
        h("span", { className: "us-panel-title" }, t("modelShareTitle")),
        h("span", { className: "us-pie-controls" },
          h("span", { className: "us-panel-note" }, t("modelShareNote")),
          rangeSelect));
      const legend = h("div", { className: "us-pie-legend", key: "legend" }, segments.map((segment, index) => h("div", {
        className: "us-pie-row",
        key: segment.key,
        "data-active": hover === index || void 0,
        onMouseEnter: () => activate(index),
        onMouseLeave: clearHover
      }, [
        h("span", { key: "dot", className: "us-pie-dot", style: { background: segment.color } }),
        h("span", { key: "name", className: "us-pie-name-wrap" }, [
          h("span", { key: "label", className: "us-pie-name", title: segment.source === "" ? segment.name : `${segment.name} · ${segment.source}` }, segment.name),
          segment.source === "" ? null : h("span", { key: "source", className: "us-pie-source", title: segment.source }, segment.source)
        ]),
        h("span", { key: "tokens", className: "us-pie-tokens" }, compact(segment.tokens, numberLocale)),
        h("span", { key: "percent", className: "us-pie-percent" }, segment.percent.toFixed(segment.percent < 10 ? 1 : 0), "%")
      ])));
      const pie = h("div", {
        className: "us-pie",
        key: "pie",
        ref: pieRef,
        style: { background: conic },
        onMouseMove: onMove,
        onMouseLeave: clearHover
      }, h("div", { className: "us-pie-center" }, compact(total, numberLocale), h("small", null, t("tokenUnit"))));
      return h("section", { className: "us-panel" },
        head,
        h("div", { className: "us-pie-layout" }, pie, legend),
        node);
    }
    const ACTIVITY_WINDOW_DAYS = 53 * 7;
    // Last normalized usage snapshot, kept across panel opens so reopening shows the
    // previous result instantly while the fresh request runs (the user asked for
    // non-blocking, last-cached-first behaviour).
    let lastUsageSnapshot = null;
    function StatsPanel() {
      const { t } = useLocale();
      const [snapshot, setSnapshot] = useState(() => lastUsageSnapshot);
      const [error, setError] = useState(null);
      const retryRef = useRef({ attempts: 0, timer: null });
      const query = useMemo(() => {
        const now = new Date();
        const from = `${now.getFullYear() - 9}-01-01`;
        const params = new URLSearchParams({ from, to: localDate(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" });
        return params.toString();
      }, []);
      const refresh = useCallback((signal) => {
        setError(null);
        fetch(`/token-board/v1/usage?${query}`, { signal: signal ?? null, headers: { accept: "application/json" } }).then(async (response) => {
          let body = null;
          try {
            body = await response.json();
          } catch {
            body = null;
          }
          if (!response || response.ok !== true) {
            const detail = body !== null && typeof body === "object" && typeof body.error === "string" ? body.error : `HTTP ${response ? response.status : "?"}`;
            throw new Error(detail);
          }
          if (body !== null && typeof body === "object" && body.ok === false) {
            throw new Error(typeof body.error === "string" ? body.error : translate(activeLanguage(), "loadError"));
          }
          return normalizeSnapshot(body);
        }).then((value) => {
          lastUsageSnapshot = value;
          setSnapshot(value);
          // First-ever cold open: the host answers from a partial cache while its
          // background index runs; pick up the complete snapshot shortly after.
          if (value.indexReady === false && retryRef.current !== null && retryRef.current.attempts < 8) {
            retryRef.current.attempts += 1;
            retryRef.current.timer = setTimeout(() => {
              retryRef.current.timer = null;
              refresh(signal);
            }, 2500);
          }
        }).catch((reason) => {
          if (reason !== null && typeof reason === "object" && reason.name === "AbortError") return;
          setError(reason instanceof Error ? reason.message : String(reason));
        });
      }, [query]);
      useEffect(() => {
        const abort = new AbortController();
        refresh(abort.signal);
        return () => {
          abort.abort();
          if (retryRef.current !== null && retryRef.current.timer !== null) clearTimeout(retryRef.current.timer);
        };
      }, [refresh]);
      useEffect(() => {
        const onKey = (event) => {
          if (event.key === "Escape") selectMainPanel(null);
        };
        window.addEventListener("keydown", onKey);
        return () => {
          window.removeEventListener("keydown", onKey);
        };
      }, []);
      return /* @__PURE__ */ h("div", { "data-token-usage-board": true, className: "us-shell tb-stats", role: "region", "aria-label": t("title") }, /* @__PURE__ */ h("header", { className: "us-top" }, /* @__PURE__ */ h("button", { className: "us-back", onClick: () => selectMainPanel(null), title: t("back") }, /* @__PURE__ */ h(Icon, { name: "back", size: 17 }), t("back")), /* @__PURE__ */ h("div", { className: "us-title" }, t("title"))), /* @__PURE__ */ h("main", { className: "us-scroll" }, /* @__PURE__ */ h("div", { className: "us-content" }, error !== null ? /* @__PURE__ */ h("div", { className: "us-state" }, /* @__PURE__ */ h("div", null, /* @__PURE__ */ h("p", null, t("loadError")), /* @__PURE__ */ h("small", null, error))) : snapshot === null ? /* @__PURE__ */ h("div", { className: "us-state" }, /* @__PURE__ */ h("div", null, /* @__PURE__ */ h("div", { className: "us-spinner" }), t("loading"))) : /* @__PURE__ */ h(Fragment, null, /* @__PURE__ */ h(StatStrip, { snapshot }), /* @__PURE__ */ h(TokenActivity, { days: snapshot.days }), /* @__PURE__ */ h("div", { className: "us-duo" }, /* @__PURE__ */ h(Insights, { snapshot }), /* @__PURE__ */ h(SkillList, { snapshot })), /* @__PURE__ */ h(ModelPie, { snapshot })))));
    }
    // ==== generated usage panel — END =======================================

    // Status → solid dot color; the pill/hover dots are pure fills by contract
    // (no border, glow or animation).
    const STATUS_COLORS = {
      streaming: '#34d399',
      running: '#facc15',
      tool: '#60a5fa',
      retrying: '#fb923c',
      idle: '#9aa0a6',
    }
    // Highest-priority first: what the pill dot shows for a whole subtree.
    const STATUS_PRIORITY = ['streaming', 'retrying', 'tool', 'running', 'idle']
    const POLL_URL = API_PATH + '/stats'

    // ---------------------------------------------------------------- helpers

    function toNumber(value) {
      return typeof value === 'number' && Number.isFinite(value) ? value : 0
    }

    function round1(value) {
      return Math.round(toNumber(value) * 10) / 10
    }

    /** `0` / one decimal under 100 / rounded integer from 100 on. */
    function fmtTps(value) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return '0'
      if (value < 100) return value.toFixed(1)
      return String(Math.round(value))
    }

    function normStatus(status) {
      return status === 'streaming' || status === 'running' || status === 'tool'
        || status === 'retrying' || status === 'idle'
        ? status
        : 'idle'
    }

    function statusColor(status) {
      return STATUS_COLORS[normStatus(status)]
    }

    function statusText(status) {
      switch (normStatus(status)) {
        case 'streaming': return L.streaming
        case 'running': return L.running
        case 'tool': return L.tool
        case 'retrying': return L.retrying
        default: return L.idle
      }
    }

    function priorityStatus(statuses) {
      for (const candidate of STATUS_PRIORITY) {
        if (statuses.indexOf(candidate) !== -1) return candidate
      }
      return 'idle'
    }

    /**
     * Display names for subagent sessions, from the same client-side Session
     * projections the DSH subagents panel renders: catalog `label` (primary) or
     * `name`, with the Session summary title as a fallback. Host-provided
     * `row.name` stays the preferred source for Agent Team members and titles.
     */
    function subagentNameMap(state) {
      const map = new Map()
      if (state === null || state === undefined) return map
      const projections = state.projectionsBySession
      if (projections !== null && typeof projections === 'object') {
        for (const id of Object.keys(projections)) {
          const values = projections[id] ? projections[id].values : null
          const entries = values && Array.isArray(values.subagentCatalog) ? values.subagentCatalog : null
          if (entries === null) continue
          for (const entry of entries) {
            if (entry === null || typeof entry !== 'object' || typeof entry.id !== 'string') continue
            const label = typeof entry.label === 'string' ? entry.label.trim() : ''
            const name = typeof entry.name === 'string' ? entry.name.trim() : ''
            if (label !== '' || name !== '') map.set(entry.id, { label, name, title: '' })
          }
        }
      }
      const summaries = state.byId
      if (summaries !== null && typeof summaries === 'object') {
        for (const id of Object.keys(summaries)) {
          if (map.has(id)) continue
          const summary = summaries[id]
          const title = summary && typeof summary.title === 'string' ? summary.title.trim() : ''
          if (title !== '') map.set(id, { label: '', name: '', title })
        }
      }
      return map
    }

    /** Subscribe to the client Session list for live catalog labels (null outside the Web app). */
    function useSubagentNameMap(useSessions) {
      const state = typeof useSessions === 'function' ? useSessions((value) => value) : null
      return react.useMemo(() => subagentNameMap(state), [state])
    }

    /** Catalog label/name first (same as the subagents panel), then host/title fallbacks. */
    function rowLabel(row, info) {
      if (!row.isMain && info !== null && info !== undefined) {
        if (info.label !== '') return info.label
        if (info.name !== '') return info.name
      }
      if (typeof row.name === 'string' && row.name !== '') return row.name
      if (!row.isMain && info !== null && info !== undefined && info.title !== '') return info.title
      return row.isMain ? L.mainAgent : L.subAgent + ' ' + (row.subIndex + 1)
    }

    /** Tooltip line: display label plus the unique catalog agent name when different. */
    function rowTitle(row, label, info) {
      const machine = !row.isMain && info !== null && info !== undefined && info.name !== '' && info.name !== label
        ? info.name
        : ''
      return [label, machine, statusText(row.status), row.model].filter(Boolean).join(' · ')
    }

    function sumTps(rows) {
      let total = 0
      for (const row of rows) total += toNumber(row.tps)
      return round1(total)
    }

    /** Safe `getBoundingClientRect`; null when the node cannot answer. */
    function rectOf(element) {
      try {
        if (!element || typeof element.getBoundingClientRect !== 'function') return null
        const rect = element.getBoundingClientRect()
        if (!rect || typeof rect.left !== 'number' || typeof rect.top !== 'number') return null
        return rect
      } catch {
        return null
      }
    }

    /**
     * Distance from `agent` up the durable `parentSession` chain to `sessionId`;
     * -1 when the chain does not reach it. Cycle-safe and garbage-tolerant.
     */
    function resolveDepth(agent, sessionId, byId) {
      let current = agent
      let depth = 0
      const seen = new Set()
      while (current) {
        if (seen.size > 64) return -1
        if (current.id === sessionId) return depth
        const parent = current.parentSession
        if (typeof parent !== 'string' || parent === '') return -1
        if (seen.has(parent)) return -1
        seen.add(parent)
        depth += 1
        if (parent === sessionId) return depth
        current = byId.get(parent) || null
      }
      return -1
    }

    function emptyRows() {
      return { main: null, subs: [], all: [], totalTps: 0, status: 'idle' }
    }

    /**
     * Every tracked agent whose own-or-ancestor chain reaches `sessionId`.
     * Rows are `{ id, status, tps, model, depth, isMain, subIndex }`, sorted
     * main-first, then by depth and id. Pure: null/garbage input → empty rows.
     */
    function agentSpeedRows(data, sessionId) {
      try {
        if (typeof sessionId !== 'string' || sessionId === '') return emptyRows()
        const agents = data && Array.isArray(data.agents) ? data.agents : []
        const byId = new Map()
        for (const agent of agents) {
          if (agent && typeof agent.id === 'string' && !byId.has(agent.id)) byId.set(agent.id, agent)
        }
        const rows = []
        for (const agent of byId.values()) {
          const depth = resolveDepth(agent, sessionId, byId)
          if (depth < 0) continue
          rows.push({
            id: agent.id,
            status: normStatus(agent.status),
            tps: round1(agent.tps),
            model: typeof agent.model === 'string' ? agent.model : '',
            name: typeof agent.name === 'string' ? agent.name.trim() : '',
            role: typeof agent.role === 'string' ? agent.role : '',
            depth,
            isMain: depth === 0,
            subIndex: -1,
          })
        }
        if (rows.length === 0) return emptyRows()
        rows.sort((left, right) => {
          if (left.isMain !== right.isMain) return left.isMain ? -1 : 1
          if (left.depth !== right.depth) return left.depth - right.depth
          if (left.id === right.id) return 0
          return left.id < right.id ? -1 : 1
        })
        let subIndex = 0
        let totalTps = 0
        for (const row of rows) {
          if (!row.isMain) {
            row.subIndex = subIndex
            subIndex += 1
          }
          totalTps += row.tps
        }
        return {
          main: rows.find((row) => row.isMain) || null,
          subs: rows.filter((row) => !row.isMain),
          all: rows,
          totalTps: round1(totalTps),
          status: priorityStatus(rows.map((row) => row.status)),
        }
      } catch {
        return emptyRows()
      }
    }

    function activeRows(data, sessionId) {
      return agentSpeedRows(data, sessionId).all.filter((row) => row.status !== 'idle')
    }

    // -------------------------------------------------------------- the store

    /**
     * One module-level poller for every surface. `subscribe` keeps the poller
     * alive only while somebody listens; a hidden document pauses fetches and
     * a failed request keeps the last good payload (with a failure counter).
     */
    function createStore() {
      let snapshot = { data: null, failures: 0 }
      const listeners = new Set()
      let timer = null
      let inFlight = false

      function notify() {
        for (const listener of Array.from(listeners)) {
          try {
            listener()
          } catch {
            /* a broken subscriber must never stop the poller */
          }
        }
      }

      function commit(data, failures) {
        snapshot = { data, failures }
        notify()
      }

      async function fetchStats() {
        if (inFlight) return
        if (typeof document !== 'undefined' && document.hidden) return
        inFlight = true
        try {
          const response = await fetch(POLL_URL, { cache: 'no-store', headers: { accept: 'application/json' } })
          if (!response || response.ok !== true) throw new Error('token-board: bad response')
          const body = await response.json()
          if (!body || typeof body !== 'object') throw new Error('token-board: bad payload')
          commit(body, 0)
        } catch {
          commit(snapshot.data, snapshot.failures + 1)
        } finally {
          inFlight = false
        }
      }

      function onVisibilityChange() {
        if (typeof document !== 'undefined' && !document.hidden) void fetchStats()
      }

      function start() {
        void fetchStats()
        timer = setInterval(() => {
          if (typeof document !== 'undefined' && document.hidden) return
          void fetchStats()
        }, POLL_MS)
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
          document.addEventListener('visibilitychange', onVisibilityChange)
        }
      }

      function stop() {
        if (timer !== null) {
          clearInterval(timer)
          timer = null
        }
        if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
          document.removeEventListener('visibilitychange', onVisibilityChange)
        }
      }

      return {
        subscribe(listener) {
          if (typeof listener !== 'function') return () => {}
          listeners.add(listener)
          if (listeners.size === 1) start()
          return () => {
            listeners.delete(listener)
            if (listeners.size === 0) stop()
          }
        },
        getSnapshot() {
          return snapshot
        },
      }
    }

    const store = createStore()

    function useStats() {
      const snapshot = react.useSyncExternalStore(store.subscribe, store.getSnapshot)
      return snapshot && snapshot.data ? snapshot.data : null
    }

    // ------------------------------------------------- speed history (chart)

    /**
     * Per-session tps history for the header chart. One sample per successful
     * poll while the session has a non-idle agent; idle seconds are not
     * recorded, which the chart renders as a gap in the curve (no fabricated
     * zero samples). Bounded per session and pruned across sessions, so a
     * long-lived page cannot grow memory without limit.
     */
    const speedHistory = new Map()

    function recordSpeedSample(sessionId, tps, status) {
      if (typeof sessionId !== 'string' || sessionId === '') return
      if (normStatus(status) === 'idle') return
      let samples = speedHistory.get(sessionId)
      if (!samples) {
        samples = []
        speedHistory.set(sessionId, samples)
      }
      samples.push({ t: Date.now(), v: round1(tps) })
      if (samples.length > HISTORY_MAX_SAMPLES) samples.splice(0, samples.length - HISTORY_MAX_SAMPLES)
      if (speedHistory.size > 48) {
        const cutoff = Date.now() - 30 * 60 * 1000
        for (const [id, list] of speedHistory) {
          if (id === sessionId) continue
          const last = list[list.length - 1]
          if (!last || last.t < cutoff) speedHistory.delete(id)
        }
      }
    }

    function speedSamplesOf(sessionId) {
      if (typeof sessionId !== 'string') return []
      const samples = speedHistory.get(sessionId)
      return samples ? samples.slice() : []
    }

    /** Friendly Y-axis maximum: round the peak up to a multiple of 5 (minimum 5). */
    function speedAxisMax(value) {
      const peak = Math.max(0, toNumber(value))
      return Math.max(5, Math.ceil((peak * 1.08) / 5) * 5)
    }

    /** Y-axis label: compacts thousands, rounds above 100, one decimal below. */
    function speedAxisLabel(value) {
      const number = toNumber(value)
      if (number >= 1000) return compact(number, numberLocaleOf(activeLanguage()))
      if (number >= 100) return String(Math.round(number))
      return String(Math.round(number * 10) / 10)
    }

    /** Local `HH:MM:SS` (locale-appropriate digits) for one sample timestamp. */
    function clockLabel(ms) {
      try {
        const date = new Date(ms)
        if (Number.isNaN(date.getTime())) return ''
        return date.toLocaleTimeString(zh ? 'zh-CN' : 'en-US', {
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      } catch {
        return ''
      }
    }

    /**
     * Catmull-Rom → cubic Bézier path through `points`, with the control
     * ordinates clamped to the plot band so the smoothed curve cannot bulge
     * outside it. One `d` string per contiguous run of samples.
     */
    function smoothHistoryPath(points, top, bottom) {
      if (!points || points.length === 0) return ''
      const clampY = (value) => Math.min(Math.max(value, top), bottom)
      const fixed = (value) => value.toFixed(2)
      let d = 'M' + fixed(points[0].x) + ' ' + fixed(points[0].y)
      for (let index = 0; index < points.length - 1; index += 1) {
        const p0 = points[index === 0 ? 0 : index - 1]
        const p1 = points[index]
        const p2 = points[index + 1]
        const p3 = points[index + 2 < points.length ? index + 2 : points.length - 1]
        const c1x = p1.x + (p2.x - p0.x) / 6
        const c1y = clampY(p1.y + (p2.y - p0.y) / 6)
        const c2x = p2.x - (p3.x - p1.x) / 6
        const c2y = clampY(p2.y - (p3.y - p1.y) / 6)
        d += ' C' + fixed(c1x) + ' ' + fixed(c1y) + ' ' + fixed(c2x) + ' ' + fixed(c2y)
          + ' ' + fixed(p2.x) + ' ' + fixed(p2.y)
      }
      return d
    }

    /** The SVG chart: smoothed tps-vs-time curve over all recorded samples. */
    function SpeedHistorySvg(props) {
      const samples = props && Array.isArray(props.samples) ? props.samples : []
      const peak = props ? toNumber(props.peak) : 0
      if (samples.length === 0) return null
      const plotWidth = CHART_WIDTH - CHART_PAD.left - CHART_PAD.right
      const plotHeight = CHART_HEIGHT - CHART_PAD.top - CHART_PAD.bottom
      const top = CHART_PAD.top
      const bottom = top + plotHeight
      const yMax = speedAxisMax(peak)
      const first = samples[0]
      const last = samples[samples.length - 1]
      const span = Math.max(last.t - first.t, 1)
      const xOf = (t) => CHART_PAD.left + ((t - first.t) / span) * plotWidth
      const yOf = (value) => bottom - (Math.max(0, Math.min(toNumber(value), yMax)) / yMax) * plotHeight
      const points = samples.map((sample) => ({ t: sample.t, x: xOf(sample.t), y: yOf(sample.v) }))
      // Split into contiguous runs: a pause longer than HISTORY_GAP_MS is an
      // idle span and stays a visible break instead of a fabricated slope.
      const runs = []
      let run = [points[0]]
      for (let index = 1; index < points.length; index += 1) {
        if (points[index].t - points[index - 1].t > HISTORY_GAP_MS) {
          runs.push(run)
          run = []
        }
        run.push(points[index])
      }
      runs.push(run)
      const chart = []
      for (let index = 0; index < 3; index += 1) {
        const value = (yMax / 2) * index
        const y = yOf(value)
        chart.push(h('line', {
          key: 'grid-' + index,
          className: 'tb-chart-grid',
          x1: CHART_PAD.left,
          y1: y,
          x2: CHART_PAD.left + plotWidth,
          y2: y,
        }))
        chart.push(h('text', {
          key: 'y-label-' + index,
          className: 'tb-chart-axis',
          x: CHART_PAD.left - 6,
          y: y + 3,
          textAnchor: 'end',
          children: speedAxisLabel(value),
        }))
      }
      const indices = points.length === 1 ? [0]
        : points.length === 2 ? [0, 1]
          : [0, Math.floor((points.length - 1) / 2), points.length - 1]
      const seen = new Set()
      for (let index = 0; index < indices.length; index += 1) {
        const point = points[indices[index]]
        if (!point || seen.has(point.t)) continue
        seen.add(point.t)
        const anchor = indices.length === 1 ? 'middle' : index === 0 ? 'start' : index === indices.length - 1 ? 'end' : 'middle'
        chart.push(h('text', {
          key: 'x-label-' + index,
          className: 'tb-chart-axis',
          x: point.x,
          y: CHART_HEIGHT - 6,
          textAnchor: anchor,
          children: clockLabel(point.t),
        }))
      }
      for (let index = 0; index < runs.length; index += 1) {
        const runPoints = runs[index]
        if (runPoints.length < 2) continue
        const line = smoothHistoryPath(runPoints, top, bottom)
        const area = line
          + ' L' + runPoints[runPoints.length - 1].x.toFixed(2) + ' ' + bottom.toFixed(2)
          + ' L' + runPoints[0].x.toFixed(2) + ' ' + bottom.toFixed(2) + ' Z'
        chart.push(h('path', { key: 'area-' + index, className: 'tb-chart-area', d: area }))
        chart.push(h('path', { key: 'line-' + index, className: 'tb-chart-line', d: line }))
      }
      chart.push(h('circle', {
        key: 'last-dot',
        className: 'tb-chart-dot',
        cx: points[points.length - 1].x,
        cy: points[points.length - 1].y,
        r: 2.6,
      }))
      return h('svg', {
        className: 'tb-chart-svg',
        viewBox: '0 0 ' + CHART_WIDTH + ' ' + CHART_HEIGHT,
        role: 'img',
        'aria-label': L.chartTitle,
      }, chart)
    }

    /** Small line-chart glyph for the header history button. */
    function ChartIcon() {
      return h('svg', {
        width: 14,
        height: 14,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: '1.8',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      }, [
        h('path', { key: 'axes', d: 'M4 4v16h16' }),
        h('path', { key: 'curve', d: 'm7 14 4-4 3 3 5-7' }),
      ])
    }

    /** Hover panel body: title row plus the history chart (or an empty hint). */
    function SpeedHistoryPanel(props) {
      const sessionId = props ? props.sessionId : null
      const samples = speedSamplesOf(sessionId)
      let peak = 0
      for (const sample of samples) peak = Math.max(peak, sample.v)
      const head = h('div', { className: 'tb-chart-head', key: 'head' }, [
        h('span', { key: 'title', className: 'tb-chart-title', children: L.chartTitle }),
        h('span', {
          key: 'meta',
          className: 'tb-chart-meta',
          children: samples.length === 0
            ? ''
            : L.chartSamples(samples.length) + ' · ' + L.chartPeak + ' ' + fmtTps(peak) + ' tok/s',
        }),
      ])
      const body = samples.length === 0
        ? h('div', { key: 'empty', className: 'tb-chart-empty', children: L.chartEmpty })
        : h(SpeedHistorySvg, { key: 'svg', samples, peak })
      return h('div', { className: 'tb-chart' }, [head, body])
    }

    // ------------------------------------------------------------------- CSS

    const CSS = [
      /* 1. Sidebar-foot activity summary (above the account row). */
      '.tb-summary{display:flex;align-items:flex-end;gap:8px;box-sizing:border-box;width:100%;min-width:0;padding:6px 8px;height:32px;border:0;border-radius:8px;background:transparent;color:#46484B;font:inherit;font-size:13px;line-height:16px;user-select:none;font-variant-numeric:tabular-nums;text-align:left;cursor:pointer;appearance:none}',
      'body[data-ds-dark-theme] .tb-summary{color:var(--dsw-alias-label-primary,#e7e7ea)}',
      '.tb-summary:hover,.tb-summary:focus-visible{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.12))}',
      '.tb-summary:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#4176e6));outline-offset:-2px}',
      '.tb-summary[data-wide="0"]{width:36px;height:36px;padding:0;justify-content:center;margin:0 auto}',
      '.tb-bars{display:flex;align-items:flex-end;justify-content:center;gap:2px;width:18px;height:16px;flex:none;margin-bottom:4px}',
      '.tb-bar{display:block;flex:none;width:3px;border-radius:2px;background:#9aa0a6;transform-origin:center bottom}',
      '.tb-bar:nth-child(1){height:7px}',
      '.tb-bar:nth-child(2){height:11px}',
      '.tb-bar:nth-child(3){height:9px}',
      '.tb-summary[data-active="1"] .tb-bar:nth-child(1){background:#34d399}',
      '.tb-summary[data-active="1"] .tb-bar:nth-child(2){background:#60a5fa}',
      '.tb-summary[data-active="1"] .tb-bar:nth-child(3){background:#facc15}',
      '.tb-summary[data-active="1"] .tb-bar{animation:tb-bounce 1.05s ease-in-out infinite}',
      '.tb-summary[data-active="0"] .tb-bar{background:#9aa0a6;animation:none}',
      '@keyframes tb-bounce{0%,100%{transform:scaleY(.45)}50%{transform:scaleY(1)}}',
      '@media (prefers-reduced-motion: reduce){.tb-summary[data-active="1"] .tb-bar{animation:none}}',
      '.tb-summary-text{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-bottom:1px}',
      '.tb-tip{position:fixed;z-index:1200;box-sizing:border-box;max-width:min(300px,calc(100vw - 16px));padding:5px 9px;border-radius:8px;background:var(--dsw-alias-bg-layer-1,#1f1f24);color:var(--dsw-alias-label-primary,#e7e7ea);border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.28));box-shadow:0 8px 24px rgba(0,0,0,.28);font-size:12px;line-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;font-variant-numeric:tabular-nums}',
      /* 2. Session row hover card section — fixed light-on-dark colors. */
      '.tb-hover{display:flex;flex-direction:column;gap:4px;padding:2px 0 1px;border-top:1px solid rgba(255,255,255,.12);font-size:12px;line-height:18px;color:#E6E8EA;font-variant-numeric:tabular-nums;order:99}',
      '.tb-hover-head{font-size:11px;line-height:16px;color:#ADB2B8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.tb-hover-row{display:flex;align-items:center;gap:6px;min-width:0}',
      '.tb-dot{display:inline-block;flex:none;width:6px;height:6px;border-radius:50%;corner-shape:round;background:#9aa0a6}',
      '.tb-hover-row .tb-dot{width:10px;height:10px;min-width:10px;min-height:10px;border-radius:50%;aspect-ratio:1/1}',
      '.tb-hover-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#E6E8EA}',
      '.tb-hover-tps{margin-left:auto;flex:none;font-weight:600;white-space:nowrap;color:#FFFFFF;font-variant-numeric:tabular-nums}',
      /* 3. Conversation header throughput pill + popover. */
      '.tb-pill{display:inline-flex;align-items:center;gap:6px;box-sizing:border-box;min-width:64px;padding:2px 8px;border-radius:6px;color:var(--dsw-alias-label-secondary,#6b7280);font-size:12px;line-height:20px;font-variant-numeric:tabular-nums;white-space:nowrap;cursor:default;user-select:none}',
      '.tb-pill:hover,.tb-pill:focus-visible{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.12))}',
      '.tb-pill-tps{font-variant-numeric:tabular-nums}',
      '.tb-pop{position:fixed;z-index:1200;box-sizing:border-box;min-width:200px;max-width:280px;padding:8px 10px;border-radius:10px;background:var(--dsw-alias-bg-layer-1,#1f1f24);color:var(--dsw-alias-label-primary,#e7e7ea);border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.28));box-shadow:0 10px 30px rgba(0,0,0,.32);font-size:12px;line-height:18px;pointer-events:none;font-variant-numeric:tabular-nums;user-select:none}',
      '.tb-pop-head{display:flex;align-items:center;gap:8px}',
      '.tb-pop-title{flex:none;color:var(--dsw-alias-label-secondary,#a9a9b3);white-space:nowrap}',
      '.tb-pop-total{margin-left:auto;font-weight:600;white-space:nowrap}',
      '.tb-pop-div{border-top:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.28));margin:6px 0 4px}',
      '.tb-pop-row{display:flex;align-items:center;gap:6px;min-width:0;padding:1px 0}',
      '.tb-pop-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.tb-pop-status{flex:none;color:var(--dsw-alias-label-secondary,#a9a9b3);font-size:11px;white-space:nowrap}',
      '.tb-pop-tps{margin-left:auto;font-weight:600;white-space:nowrap}',
      '.tb-pop-more{padding-top:2px;text-align:right;color:var(--dsw-alias-label-secondary,#a9a9b3);font-size:11px}',
      /* 4. Conversation header history button + smooth tps chart popover. */
      '.tb-throughput{display:inline-flex;align-items:center;gap:2px;min-width:0}',
      '.tb-chart-btn{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:22px;height:22px;padding:0;margin:0;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary,#6b7280);cursor:pointer;flex:none;appearance:none;line-height:1}',
      '.tb-chart-btn:hover,.tb-chart-btn:focus-visible{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.12));color:var(--dsw-alias-label-primary,#17191c)}',
      'body[data-ds-dark-theme] .tb-chart-btn:hover,body[data-ds-dark-theme] .tb-chart-btn:focus-visible{color:var(--dsw-alias-label-primary,#e7e7ea)}',
      '.tb-chart-btn:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#4176e6));outline-offset:-2px}',
      '.tb-chart-pop{width:min(352px,calc(100vw - 16px));max-width:none;min-width:0;padding:10px 12px 8px}',
      '.tb-chart-head{display:flex;align-items:baseline;gap:10px;margin-bottom:4px}',
      '.tb-chart-title{flex:none;color:var(--dsw-alias-label-secondary,#a9a9b3);font-weight:600}',
      '.tb-chart-meta{margin-left:auto;color:var(--dsw-alias-label-secondary,#a9a9b3);font-size:11px;white-space:nowrap}',
      '.tb-chart-svg{display:block;width:100%;height:auto;overflow:visible}',
      '.tb-chart-grid{stroke:var(--dsw-alias-border-l2,rgba(128,128,128,.22));stroke-width:1;shape-rendering:crispEdges}',
      '.tb-chart-axis{fill:var(--dsw-alias-label-secondary,#a9a9b3);font-size:10px;font-family:inherit;font-variant-numeric:tabular-nums}',
      '.tb-chart-area{fill:color-mix(in srgb,#60a5fa 14%,transparent)}',
      '.tb-chart-line{fill:none;stroke:#60a5fa;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}',
      '.tb-chart-dot{fill:#60a5fa;stroke:var(--dsw-alias-bg-layer-1,#1f1f24);stroke-width:1.5}',
      '.tb-chart-empty{padding:26px 0 30px;text-align:center;color:var(--dsw-alias-label-secondary,#a9a9b3);font-size:12px}',
    ].join('\n')

    /**
     * Full usage-panel styles, adapted from the reference dashboard's
     * `styles.ts` (MIT): the `us-*` classes and light/dark `--dsw-alias-*`
     * token surface are kept, while the reference's global center-column
     * takeover rules, its sidebar nav row and export-only chrome are dropped.
     */
    const US_CSS = String.raw`
/* The layout renders keyed 'main' entries into .mainPanel (a flex column). */
.tb-stats { flex: 1 1 auto; height: 100%; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
[data-token-usage-board] {
  --us-bg: var(--dsw-alias-bg-base, #ffffff);
  --us-surface: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #f5f5f5) 92%, var(--us-bg));
  --us-raised: var(--dsw-alias-bg-layer-2, #ffffff);
  --us-hover: var(--dsw-alias-interactive-bg-hover, #eef1f4);
  --us-text: var(--dsw-alias-label-primary, #17191c);
  --us-muted: var(--dsw-alias-label-secondary, #747b86);
  --us-border: var(--dsw-alias-border-l1, #e4e7eb);
  --us-accent: #1677ff;
  --us-shadow-soft: 0 1px 2px rgba(18, 26, 41, .03), 0 8px 28px rgba(18, 26, 41, .035);
  color: var(--us-text);
  font-family: var(--dsw-font-family, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif);
  font-size: 14px;
  box-sizing: border-box;
}
[data-token-usage-board], [data-token-usage-board] button, [data-token-usage-board] input, [data-token-usage-board] select { font-family: var(--dsw-font-family, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif); }
body[data-ds-dark-theme] [data-token-usage-board] {
  --us-bg: var(--dsw-alias-bg-base, #18191c);
  --us-surface: var(--dsw-alias-bg-layer-1, #222428);
  --us-raised: var(--dsw-alias-bg-layer-2, #292b30);
  --us-hover: var(--dsw-alias-interactive-bg-hover, #31343a);
  --us-text: var(--dsw-alias-label-primary, #f2f3f5);
  --us-muted: var(--dsw-alias-label-secondary, #a6acb5);
  --us-border: var(--dsw-alias-border-l1, #35383e);
}
[data-token-usage-board] *, [data-token-usage-board] *::before, [data-token-usage-board] *::after { box-sizing: border-box; }
.us-shell { height: 100%; display: flex; flex-direction: column; background: var(--us-bg); overflow: hidden; animation: us-enter 180ms ease-out; }
.us-top { min-height: 90px; flex: none; display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 18px; padding: 18px clamp(24px, 4vw, 58px) 10px; }
.us-title { justify-self: center; text-align: center; font-size: clamp(28px, 3vw, 40px); line-height: 1.12; font-weight: 750; letter-spacing: -.045em; }
.us-back { justify-self: start; height: 40px; display: inline-flex; align-items: center; gap: 7px; border: 0; border-radius: 12px; padding: 0 14px; color: var(--us-muted); background: transparent; cursor: pointer; font: inherit; transition: color 150ms ease, background 150ms ease, transform 150ms ease; }
.us-back:hover { color: var(--us-text); background: var(--us-hover); transform: translateX(-2px); }
.us-scroll { overflow: auto; scrollbar-gutter: stable; padding: 10px clamp(24px, 4vw, 58px) 40px; }
.us-content { width: min(1180px, 100%); margin: 0 auto; }
.us-panel { border: 1px solid color-mix(in srgb, var(--us-border) 55%, transparent); background: var(--us-surface); border-radius: 16px; box-shadow: var(--us-shadow-soft); margin-top: 14px; padding: 18px 20px; overflow: hidden; animation: us-panel-in 380ms 90ms both; }
.us-panel-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
.us-activity-head { display: inline-flex; align-items: center; gap: 10px; min-width: 0; }
.us-cum-months { position: relative; height: 16px; margin-top: 6px; }
.us-cum-months span { position: absolute; top: 0; transform: translateX(-50%); color: var(--us-muted); font-size: 11px; line-height: 16px; white-space: nowrap; }
.us-bar-slot[data-future="true"] { opacity: .38; }
.us-bar-slot[data-future="true"] .us-bar { animation: none; background: color-mix(in srgb, var(--us-border) 70%, transparent); }
.us-year-wrap { position: relative; display: inline-flex; align-items: center; flex: none; }
.us-year { height: 28px; flex: none; border: 1px solid var(--us-border); border-radius: 8px; background: var(--us-raised); color: var(--us-text); font: inherit; font-size: 12px; padding: 0 28px 0 10px; cursor: pointer; outline: none; appearance: none; -webkit-appearance: none; }
.us-year-arrow { position: absolute; right: 10px; top: 50%; display: inline-flex; transform: translateY(-50%); color: var(--us-muted); pointer-events: none; }
.us-year-arrow svg { width: 12px; height: 12px; }
.us-year:hover { background: var(--us-hover); }
.us-year:hover + .us-year-arrow { color: var(--us-text); }
.us-year:focus-visible { box-shadow: 0 0 0 2px color-mix(in srgb, var(--us-accent) 45%, transparent); }
.us-cell[data-future="true"] { background: color-mix(in srgb, var(--us-border) 28%, transparent); opacity: .42; }
.us-cell[data-outside="true"] { background: transparent; opacity: 0; }
.us-panel-title { font-size: 16px; font-weight: 620; }
.us-panel-note { color: var(--us-muted); font-size: 12px; }
.us-pie-controls { display: inline-flex; align-items: center; align-self: center; gap: 12px; min-width: 0; }
.us-pie-controls .us-panel-note { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.us-segment { display: inline-flex; gap: 3px; padding: 3px; border: 1px solid var(--us-border); border-radius: 11px; background: var(--us-raised); }
.us-segment button { border: 0; min-width: 64px; padding: 6px 12px; border-radius: 8px; color: var(--us-muted); background: transparent; cursor: pointer; font: inherit; white-space: nowrap; }
.us-segment button[aria-pressed="true"] { color: var(--us-text); background: var(--us-hover); box-shadow: 0 1px 3px rgba(0,0,0,.06); }
.us-stats-strip { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); border: 1px solid color-mix(in srgb, var(--us-border) 55%, transparent); background: var(--us-surface); border-radius: 16px; box-shadow: var(--us-shadow-soft); animation: us-card-in 320ms both; }
.us-stat-cell { min-width: 0; padding: 16px 18px; border-left: 1px solid color-mix(in srgb, var(--us-border) 45%, transparent); }
.us-stat-cell:first-child { border-left: 0; }
.us-stat-value { overflow: hidden; font-size: 22px; line-height: 1.25; font-weight: 700; letter-spacing: -.02em; text-overflow: ellipsis; white-space: nowrap; font-variant-numeric: tabular-nums; }
.us-stat-label { margin-top: 5px; color: var(--us-muted); font-size: 12px; white-space: nowrap; }
.us-heat-scroll { display: flex; align-items: flex-start; gap: 8px; width: 100%; overflow: visible; padding: 8px 4px 4px; }
.us-heat-week { flex: none; display: grid; grid-template-rows: repeat(7, 15px); gap: 4px; width: 14px; color: var(--us-muted); font-size: 10px; line-height: 15px; }
.us-heat-week span:nth-child(2) { grid-row: 3; }
.us-heat-week span:nth-child(3) { grid-row: 5; }
.us-heat-body { flex: 1; min-width: 0; }
.us-heat { display: grid; grid-template-rows: repeat(7, auto); grid-template-columns: repeat(53, minmax(0, 1fr)); grid-auto-flow: column; gap: clamp(2px, .28vw, 4px); width: 100%; }
.us-cell { width: 100%; max-width: 15px; aspect-ratio: 1; justify-self: center; border-radius: 3px; display: inline-block; background: color-mix(in srgb, var(--us-border) 66%, transparent); }
.us-cell[data-level="0"] { background: color-mix(in srgb, var(--us-border) 66%, transparent); }
body[data-ds-dark-theme] .us-cell[data-level="0"] { background: color-mix(in srgb, var(--us-border) 46%, transparent); }
.us-cell[data-level="1"] { background: var(--tb-heat-1, #ACEEBB); }
.us-cell[data-level="2"] { background: var(--tb-heat-2, #4AC26B); }
.us-cell[data-level="3"] { background: var(--tb-heat-3, #2DA44E); }
.us-cell[data-level="4"] { background: var(--tb-heat-4, #116329); }
.us-heat-legend { display: inline-flex; align-items: center; gap: 5px; color: var(--us-muted); font-size: 11px; line-height: 1; white-space: nowrap; }
.us-heat-legend .us-cell { width: 12px; height: 12px; max-width: none; aspect-ratio: auto; justify-self: auto; }
.us-heat-months { display: grid; grid-template-columns: repeat(53, minmax(0, 1fr)); gap: clamp(2px, .28vw, 4px); width: 100%; margin-top: 6px; }
.us-heat-months span { overflow: visible; color: var(--us-muted); font-size: 11px; white-space: nowrap; }
.us-cell-tip { position: relative; cursor: default; outline: none; transition: transform 90ms ease, box-shadow 90ms ease; }
.us-cell-tip:hover, .us-cell-tip:focus-visible { box-shadow: 0 0 0 2px var(--us-surface), 0 0 0 3px var(--tb-heat-accent, var(--us-text)); z-index: 3; transform: scale(1.12); }
.us-floating-tip { position: fixed; z-index: 200; transform: translate(-50%, -100%); width: max-content; max-width: min(360px, calc(100vw - 24px)); padding: 9px 11px; border: 1px solid var(--us-border); border-radius: 10px; color: var(--us-text); background: color-mix(in srgb, var(--us-raised) 94%, transparent); box-shadow: 0 12px 38px rgba(0,0,0,.16); backdrop-filter: blur(14px); font-size: 12px; line-height: 1.4; pointer-events: none; animation: us-tip-in 110ms ease-out; }
.us-bars { display: flex; align-items: stretch; gap: clamp(2px, .4vw, 6px); height: 220px; padding: 12px 4px 0; }
.us-bar-slot { min-width: 0; flex: 1 1 0; height: 100%; display: grid; grid-template-rows: minmax(0, 1fr) 18px; align-items: end; }
.us-bar { width: min(72%, 20px); min-width: 3px; justify-self: center; border-radius: 3px 3px 0 0; background: var(--tb-heat-accent, var(--us-accent)); outline: none; cursor: default; animation: us-bar-in 520ms cubic-bezier(.2,.8,.2,1) both; }
.us-bar:hover { filter: saturate(1.12) brightness(1.05); }
.us-bar:focus-visible { box-shadow: 0 0 0 2px var(--us-bg), 0 0 0 3px var(--us-text); }
.us-bar-label { align-self: start; justify-self: center; color: var(--us-muted); font-size: 11px; line-height: 18px; white-space: nowrap; }
.us-activity-controls { display: inline-flex; align-items: center; gap: 14px; }
.us-cum-wrap { padding: 4px 4px 0; }
.us-cum-frame { position: relative; height: 220px; }
.us-cum-frame svg { display: block; width: 100%; height: 100%; }
.us-cum-area { fill: color-mix(in srgb, var(--tb-heat-accent, var(--us-accent)) 16%, transparent); }
.us-cum-line { fill: none; stroke: var(--tb-heat-accent, var(--us-accent)); stroke-width: 2; vector-effect: non-scaling-stroke; }
.us-cum-peak { position: absolute; right: 4px; top: 0; color: var(--us-muted); font-size: 11px; pointer-events: none; }
.us-cum-guide { position: absolute; top: 0; bottom: 0; width: 1px; background: color-mix(in srgb, var(--us-text) 32%, transparent); pointer-events: none; }
.us-cum-dot { position: absolute; width: 10px; height: 10px; transform: translate(-50%, -50%); border-radius: 50%; corner-shape: round; background: var(--tb-heat-accent, var(--us-accent)); box-shadow: 0 0 0 2px var(--us-surface); pointer-events: none; }
.us-duo { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 14px; }
.us-duo .us-panel { margin-top: 0; }
.us-duo-row { display: flex; align-items: baseline; justify-content: space-between; gap: 14px; padding: 11px 2px; border-bottom: 1px solid color-mix(in srgb, var(--us-border) 55%, transparent); }
.us-duo-row:last-child { border-bottom: 0; }
.us-duo-label { color: var(--us-text); font-size: 13.5px; }
.us-duo-value { font-weight: 640; font-variant-numeric: tabular-nums; white-space: nowrap; }
.us-duo-sub { margin-top: 6px; color: var(--us-muted); font-size: 12px; }
.us-skill-row { display: flex; align-items: center; gap: 10px; padding: 10px 2px; border-bottom: 1px solid color-mix(in srgb, var(--us-border) 55%, transparent); }
.us-skill-row:last-child { border-bottom: 0; }
.us-skill-mark { flex: none; width: 22px; height: 22px; display: grid; place-items: center; border-radius: 6px; color: var(--us-accent); background: color-mix(in srgb, var(--us-accent) 12%, transparent); font-size: 12px; font-weight: 700; }
.us-skill-name { min-width: 0; overflow: hidden; font-weight: 580; text-overflow: ellipsis; white-space: nowrap; }
.us-skill-count { margin-left: auto; flex: none; color: var(--us-muted); font-size: 12.5px; font-variant-numeric: tabular-nums; }
.us-pie-layout { display: grid; grid-template-columns: 220px 1fr; align-items: center; gap: 28px; }
.us-pie { width: 190px; aspect-ratio: 1; margin: auto; border-radius: 50%; corner-shape: round; display: grid; place-items: center; position: relative; }
.us-pie::after { content: ''; position: absolute; inset: 30px; border-radius: 50%; corner-shape: round; background: var(--us-surface); }
.us-pie-center { z-index: 1; text-align: center; font-weight: 700; font-size: 22px; font-variant-numeric: tabular-nums; }
.us-pie-center small { display: block; margin-top: 3px; color: var(--us-muted); font-weight: 400; font-size: 11px; }
.us-pie-legend { display: grid; gap: 2px; }
.us-pie-name-wrap { display: flex; align-items: center; gap: 6px; min-width: 0; }
.us-pie-source { flex: none; padding: 0 5px; border-radius: 6px; border: 1px solid var(--us-border); color: var(--us-muted); font-size: 11px; line-height: 15px; white-space: nowrap; }
.us-pie-row { display: grid; grid-template-columns: 12px minmax(0, 1fr) auto auto; align-items: center; gap: 10px; padding: 8px 8px; border-bottom: 1px solid color-mix(in srgb, var(--us-border) 45%, transparent); border-radius: 8px; }
.us-pie-row:last-child { border-bottom: 0; }
.us-pie-row[data-active] { background: var(--us-hover); }
.us-pie-dot { width: 9px; height: 9px; border-radius: 50%; corner-shape: round; }
.us-pie-name { overflow: hidden; font-weight: 560; text-overflow: ellipsis; white-space: nowrap; }
.us-pie-tokens { color: var(--us-muted); font-size: 12px; font-variant-numeric: tabular-nums; }
.us-pie-percent { min-width: 46px; text-align: right; font-size: 12.5px; font-weight: 600; font-variant-numeric: tabular-nums; }
.us-state { min-height: 420px; display: grid; place-items: center; color: var(--us-muted); text-align: center; }
.us-spinner { width: 28px; height: 28px; margin: 0 auto 14px; border: 3px solid var(--us-border); border-top-color: var(--us-accent); border-radius: 50%; animation: us-spin .8s linear infinite; }
@keyframes us-spin { to { transform: rotate(360deg); } }
@keyframes us-enter { from { opacity: 0; transform: translateY(4px); } }
@keyframes us-card-in { from { opacity: 0; transform: translateY(8px); } }
@keyframes us-panel-in { from { opacity: 0; transform: translateY(10px); } }
@keyframes us-bar-in { from { transform: scaleY(0); opacity: .25; } }
@keyframes us-tip-in { from { opacity: 0; transform: translate(-50%, calc(-100% + 4px)); } }
@media (max-width: 900px) { .us-stats-strip { grid-template-columns: repeat(2, minmax(0,1fr)); } .us-stat-cell { border-left: 0; border-top: 1px solid color-mix(in srgb, var(--us-border) 45%, transparent); } .us-stat-cell:nth-child(-n+2) { border-top: 0; } .us-stat-cell:nth-child(2n) { border-left: 1px solid color-mix(in srgb, var(--us-border) 45%, transparent); } .us-duo { grid-template-columns: 1fr; } }
@media (max-width: 760px) { .us-top { min-height: 88px; gap: 10px; } .us-back { padding: 0 8px; } .us-pie-layout { grid-template-columns: 1fr; } }
@media (max-width: 480px) { .us-stats-strip { grid-template-columns: 1fr; } .us-stat-cell { border-left: 0 !important; } .us-stat-cell:nth-child(n+2) { border-top: 1px solid color-mix(in srgb, var(--us-border) 45%, transparent); } }
@media (prefers-reduced-motion: reduce) { .us-shell, .us-spinner, .us-bar, .us-stats-strip, .us-panel, .us-floating-tip { animation: none; transition: none; } }
`

    // -------------------------------------------------------------- surface 1

    /** Root session id of one tracked agent; cycle-safe, unknown ancestors count as roots. */
    function rootSessionOf(agent, byId) {
      let current = agent
      const seen = new Set()
      while (current) {
        if (seen.has(current.id)) return current.id
        seen.add(current.id)
        const parentId = current.parentSession
        if (typeof parentId !== 'string' || parentId === '') return current.id
        const parent = byId.get(parentId)
        if (!parent) return current.id
        current = parent
      }
      return agent.id
    }

    /**
     * Global activity summary: distinct top-level sessions with at least one
     * non-idle agent, plus the summed throughput of every tracked agent.
     */
    function activitySummary(data) {
      try {
        const agents = data && Array.isArray(data.agents) ? data.agents : []
        const byId = new Map()
        for (const agent of agents) {
          if (agent && typeof agent.id === 'string' && !byId.has(agent.id)) byId.set(agent.id, agent)
        }
        const roots = new Set()
        let tps = 0
        for (const agent of byId.values()) {
          tps += toNumber(agent.tps)
          if (normStatus(agent.status) === 'idle') continue
          roots.add(rootSessionOf(agent, byId))
        }
        return { sessions: roots.size, tps: round1(tps) }
      } catch {
        return { sessions: 0, tps: 0 }
      }
    }

    /**
     * Sidebar-foot row stacked above the account row, styled like it: three
     * activity bars followed by «N 会话进行中，X tok/s». In the collapsed rail only
     * the bars render; hover/focus opens the same summary as a bubble. Clicking
     * the row (wide or rail) opens the full usage-stats main panel.
     */
    function TokenSummary(props) {
      const wide = !props || props.wide !== false
      const data = useStats()
      const { sessions, tps } = activitySummary(data)
      const activity = data && data.activity && typeof data.activity === 'object' ? data.activity : null
      const active = activity && typeof activity.active === 'boolean' ? activity.active : sessions > 0
      const text = L.summary(sessions, fmtTps(tps))
      const anchorRef = react.useRef(null)
      const tipRef = react.useRef(null)
      const [open, setOpen] = react.useState(false)
      const [placement, setPlacement] = react.useState(null)

      const resetPlacement = () => {
        setPlacement((previous) => (previous === null ? previous : null))
      }

      const place = react.useCallback(() => {
        try {
          const anchor = rectOf(anchorRef.current)
          if (!anchor) {
            resetPlacement()
            return
          }
          const tipRect = tipRef.current ? rectOf(tipRef.current) : null
          const width = tipRect && tipRect.width > 0 ? tipRect.width : TIP_FALLBACK_WIDTH
          const viewportWidth = typeof window !== 'undefined' && Number.isFinite(window.innerWidth) ? window.innerWidth : 0
          const viewportHeight = typeof window !== 'undefined' && Number.isFinite(window.innerHeight) ? window.innerHeight : 0
          const gap = 8
          let left = anchor.left + anchor.width / 2 - width / 2
          if (viewportWidth > 0) left = Math.min(Math.max(gap, left), Math.max(gap, viewportWidth - width - gap))
          const bottom = viewportHeight > 0 ? viewportHeight - anchor.top + gap : gap
          if (!Number.isFinite(left) || !Number.isFinite(bottom)) {
            resetPlacement()
            return
          }
          setPlacement((previous) => (
            previous && previous.left === left && previous.bottom === bottom ? previous : { left, bottom }
          ))
        } catch {
          resetPlacement()
        }
      }, [])

      react.useLayoutEffect(() => {
        if (!open) return undefined
        place()
        let frame = 0
        if (typeof requestAnimationFrame === 'function') frame = requestAnimationFrame(() => { place() })
        return () => {
          if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame)
        }
      }, [open, place])

      react.useEffect(() => {
        if (!open || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return undefined
        const onReflow = () => { place() }
        window.addEventListener('resize', onReflow)
        window.addEventListener('scroll', onReflow, true)
        return () => {
          window.removeEventListener('resize', onReflow)
          window.removeEventListener('scroll', onReflow, true)
        }
      }, [open, place])

      const show = () => { setOpen(true) }
      const hide = () => { setOpen(false) }
      const bars = [0, 1, 2].map((index) => h('span', {
        key: index,
        className: 'tb-bar',
        style: { animationDelay: (index * 140) + 'ms' },
      }))
      const anchor = h('button', {
        ref: anchorRef,
        type: 'button',
        className: 'tb-summary',
        'data-active': active ? '1' : '0',
        'data-wide': wide ? '1' : '0',
        tabIndex: 0,
        'aria-label': text,
        title: wide ? text : undefined,
        onClick: () => { selectMainPanel(PANEL_ID) },
        onMouseEnter: wide ? undefined : show,
        onMouseLeave: wide ? undefined : hide,
        onFocus: wide ? undefined : show,
        onBlur: wide ? undefined : hide,
      }, [
        h('span', { key: 'bars', className: 'tb-bars' }, bars),
        wide ? h('span', { key: 'text', className: 'tb-summary-text', children: text }) : null,
      ])

      const tip = open ? reactDom.createPortal(
        h('div', {
          ref: tipRef,
          className: 'tb-tip',
          id: 'tb-summary-tip',
          role: 'tooltip',
          style: placement
            ? { left: placement.left + 'px', bottom: placement.bottom + 'px' }
            : { left: '0px', bottom: '0px', visibility: 'hidden' },
          children: text,
        }),
        document.body,
      ) : null

      return h(react.Fragment, null, anchor, tip)
    }

    // -------------------------------------------------------------- surface 2

    /**
     * Hover-card section: one compact row per in-progress agent of the session
     * subtree. Renders nothing (card unchanged) when every agent is idle.
     */
    function SessionHoverSpeed(props) {
      const sessionId = props ? props.sessionId : null
      const data = useStats()
      const names = useSubagentNameMap(props ? props.useSessions : undefined)
      const rows = activeRows(data, sessionId)
      if (rows.length === 0) return null
      const children = rows.map((row) => {
        const info = names.get(row.id) || null
        const label = rowLabel(row, info)
        return h('div', { className: 'tb-hover-row', key: row.id }, [
          h('span', { key: 'dot', className: 'tb-dot', 'aria-hidden': 'true', style: { background: statusColor(row.status) } }),
          h('span', {
            key: 'name',
            className: 'tb-hover-name',
            title: rowTitle(row, label, info),
            children: label,
          }),
          h('span', { key: 'tps', className: 'tb-hover-tps', children: fmtTps(row.tps) + ' tok/s' }),
        ])
      })
      const head = rows.length > 1
        ? h('div', {
            key: 'head',
            className: 'tb-hover-head',
            children: L.active + ' ' + rows.length + ' · ' + L.sum + ' ' + fmtTps(sumTps(rows)) + ' tok/s',
          })
        : null
      return h('div', { className: 'tb-hover' }, head ? [head].concat(children) : children)
    }

    // -------------------------------------------------------------- surface 3

    /**
     * Header pill with a hover/focus popover. The pill shows the subtree total
     * once data has ever loaded (0 tok/s + gray dot for an idle session); the
     * popover lists every tracked agent, idle and 0 tok/s included. A compact
     * line-chart icon follows the pill: it records one tps sample per poll
     * while the session is active and opens the smooth history chart on hover.
     */
    function SessionHeaderSpeed(props) {
      const sessionId = props ? props.sessionId : null
      const data = useStats()
      const names = useSubagentNameMap(props ? props.useSessions : undefined)
      const pillRef = react.useRef(null)
      const popRef = react.useRef(null)
      const [open, setOpen] = react.useState(false)
      const [placement, setPlacement] = react.useState(null)
      const chartRef = react.useRef(null)
      const chartPopRef = react.useRef(null)
      const [chartOpen, setChartOpen] = react.useState(false)
      const [chartPlacement, setChartPlacement] = react.useState(null)
      const sampledDataRef = react.useRef(null)

      const summary = data ? agentSpeedRows(data, sessionId) : null
      const totalTps = summary ? summary.totalTps : 0
      const sessionStatus = summary ? summary.status : 'idle'

      // Record one history point per successful poll, only while this session
      // is active. The store hands out a fresh `data` object per poll, so a
      // re-render of the same payload never records twice.
      react.useEffect(() => {
        if (!data) return
        if (sampledDataRef.current === data) return
        sampledDataRef.current = data
        recordSpeedSample(sessionId, totalTps, sessionStatus)
      }, [data, sessionId, totalTps, sessionStatus])

      const resetPlacement = () => {
        setPlacement((previous) => (previous === null ? previous : null))
      }

      const place = react.useCallback(() => {
        try {
          const pill = pillRef.current
          const pillRect = rectOf(pill)
          if (!pillRect) {
            resetPlacement()
            return
          }
          const popRect = popRef.current ? rectOf(popRef.current) : null
          const width = popRect && popRect.width > 0 ? popRect.width : POPOVER_FALLBACK_WIDTH
          const height = popRect && popRect.height > 0 ? popRect.height : 0
          const viewportWidth = typeof window !== 'undefined' && Number.isFinite(window.innerWidth) ? window.innerWidth : 0
          const viewportHeight = typeof window !== 'undefined' && Number.isFinite(window.innerHeight) ? window.innerHeight : 0
          const gap = 8
          let left = pillRect.left + pillRect.width / 2 - width / 2
          if (viewportWidth > 0) {
            left = Math.min(Math.max(gap, left), Math.max(gap, viewportWidth - width - gap))
          } else {
            left = Math.max(gap, left)
          }
          // Prefer sitting just above the pill; when the viewport cannot fit it
          // there, drop below the pill and finally clamp inside the viewport.
          let bottom = viewportHeight > 0 ? viewportHeight - pillRect.top + gap : gap
          if (viewportHeight > 0 && height > 0 && bottom > viewportHeight - height - gap) {
            const below = viewportHeight - pillRect.top - pillRect.height - gap - height
            bottom = below >= gap ? below : Math.max(gap, viewportHeight - height - gap)
          }
          if (viewportHeight > 0) bottom = Math.max(gap, Math.min(bottom, viewportHeight - gap))
          if (!Number.isFinite(left) || !Number.isFinite(bottom)) {
            resetPlacement()
            return
          }
          setPlacement((previous) => (
            previous && previous.left === left && previous.bottom === bottom ? previous : { left, bottom }
          ))
        } catch {
          resetPlacement()
        }
      }, [])

      react.useLayoutEffect(() => {
        if (!open) return undefined
        // The popover is already committed here, so let it be measured for the
        // viewport clamp. The extra frame absorbs font/paint settling.
        place()
        let frame = 0
        if (typeof requestAnimationFrame === 'function') {
          frame = requestAnimationFrame(() => { place() })
        }
        return () => {
          if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame)
        }
      }, [open, place])

      react.useEffect(() => {
        if (!open || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return undefined
        const onReflow = () => { place() }
        window.addEventListener('resize', onReflow)
        window.addEventListener('scroll', onReflow, true)
        return () => {
          window.removeEventListener('resize', onReflow)
          window.removeEventListener('scroll', onReflow, true)
        }
      }, [open, place])

      const resetChartPlacement = () => {
        setChartPlacement((previous) => (previous === null ? previous : null))
      }

      const placeChart = react.useCallback(() => {
        try {
          const anchor = rectOf(chartRef.current)
          if (!anchor) {
            resetChartPlacement()
            return
          }
          const popRect = chartPopRef.current ? rectOf(chartPopRef.current) : null
          const width = popRect && popRect.width > 0 ? popRect.width : CHART_FALLBACK_WIDTH
          const height = popRect && popRect.height > 0 ? popRect.height : CHART_FALLBACK_HEIGHT
          const viewportWidth = typeof window !== 'undefined' && Number.isFinite(window.innerWidth) ? window.innerWidth : 0
          const viewportHeight = typeof window !== 'undefined' && Number.isFinite(window.innerHeight) ? window.innerHeight : 0
          const gap = 8
          let left = anchor.left + anchor.width / 2 - width / 2
          if (viewportWidth > 0) {
            left = Math.min(Math.max(gap, left), Math.max(gap, viewportWidth - width - gap))
          } else {
            left = Math.max(gap, left)
          }
          let bottom = viewportHeight > 0 ? viewportHeight - anchor.top + gap : gap
          if (viewportHeight > 0 && height > 0 && bottom > viewportHeight - height - gap) {
            const below = viewportHeight - anchor.top - anchor.height - gap - height
            bottom = below >= gap ? below : Math.max(gap, viewportHeight - height - gap)
          }
          if (viewportHeight > 0) bottom = Math.max(gap, Math.min(bottom, viewportHeight - gap))
          if (!Number.isFinite(left) || !Number.isFinite(bottom)) {
            resetChartPlacement()
            return
          }
          setChartPlacement((previous) => (
            previous && previous.left === left && previous.bottom === bottom ? previous : { left, bottom }
          ))
        } catch {
          resetChartPlacement()
        }
      }, [])

      react.useLayoutEffect(() => {
        if (!chartOpen) return undefined
        placeChart()
        let frame = 0
        if (typeof requestAnimationFrame === 'function') {
          frame = requestAnimationFrame(() => { placeChart() })
        }
        return () => {
          if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame)
        }
      }, [chartOpen, placeChart])

      react.useEffect(() => {
        if (!chartOpen || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return undefined
        const onReflow = () => { placeChart() }
        window.addEventListener('resize', onReflow)
        window.addEventListener('scroll', onReflow, true)
        return () => {
          window.removeEventListener('resize', onReflow)
          window.removeEventListener('scroll', onReflow, true)
        }
      }, [chartOpen, placeChart])

      if (!data || !summary) return null
      const totalText = fmtTps(summary.totalTps) + ' tok/s'
      const show = () => { setOpen(true) }
      const hide = () => { setOpen(false) }
      const showChart = () => { setChartOpen(true) }
      const hideChart = () => { setChartOpen(false) }

      const pill = h('div', {
        ref: pillRef,
        key: 'pill',
        className: 'tb-pill',
        tabIndex: 0,
        'aria-label': L.total + ' ' + totalText,
        'aria-describedby': open ? POPOVER_ID : undefined,
        title: L.total,
        onMouseEnter: show,
        onMouseLeave: hide,
        onFocus: show,
        onBlur: hide,
      }, [
        h('span', { key: 'dot', className: 'tb-dot', style: { background: statusColor(summary.status) } }),
        h('span', { key: 'tps', className: 'tb-pill-tps', children: totalText }),
      ])

      // The history icon sits flush to the right of the throughput counter;
      // hovering/focusing it opens the smooth speed-history panel.
      const chartButton = h('button', {
        ref: chartRef,
        key: 'chart',
        type: 'button',
        className: 'tb-chart-btn',
        'aria-label': L.chartTitle,
        'aria-describedby': chartOpen ? CHART_POP_ID : undefined,
        title: L.chartTitle,
        onMouseEnter: showChart,
        onMouseLeave: hideChart,
        onFocus: showChart,
        onBlur: hideChart,
      }, h(ChartIcon))
      const pillGroup = h('span', { className: 'tb-throughput' }, [pill, chartButton])

      const rows = summary.all.slice(0, POPOVER_MAX_ROWS)
      const hidden = summary.all.length - rows.length
      const popChildren = [
        h('div', { key: 'head', className: 'tb-pop-head' }, [
          h('span', { key: 'title', className: 'tb-pop-title', children: L.total }),
          h('span', { key: 'total', className: 'tb-pop-total', children: totalText }),
        ]),
        h('div', { key: 'divider', className: 'tb-pop-div' }),
      ]
      for (const row of rows) {
        const info = names.get(row.id) || null
        const label = rowLabel(row, info)
        popChildren.push(h('div', { className: 'tb-pop-row', key: row.id }, [
          h('span', { key: 'dot', className: 'tb-dot', 'aria-hidden': 'true', style: { background: statusColor(row.status) } }),
          h('span', {
            key: 'name',
            className: 'tb-pop-name',
            title: rowTitle(row, label, info),
            children: label,
          }),
          h('span', { key: 'status', className: 'tb-pop-status', children: statusText(row.status) }),
          h('span', { key: 'tps', className: 'tb-pop-tps', children: fmtTps(row.tps) + ' tok/s' }),
        ]))
      }
      if (summary.all.length === 0) {
        popChildren.push(h('div', {
          key: 'empty',
          className: 'tb-pop-more',
          style: { textAlign: 'left' },
          children: L.noActivity,
        }))
      }
      if (hidden > 0) {
        popChildren.push(h('div', { key: 'more', className: 'tb-pop-more', children: '+' + hidden }))
      }

      const popover = open ? reactDom.createPortal(
        h('div', {
          ref: popRef,
          className: 'tb-pop',
          id: POPOVER_ID,
          role: 'tooltip',
          style: placement
            ? { left: placement.left + 'px', bottom: placement.bottom + 'px' }
            : { left: '0px', bottom: '0px', visibility: 'hidden' },
        }, popChildren),
        document.body,
      ) : null

      const chartPanel = chartOpen ? reactDom.createPortal(
        h('div', {
          ref: chartPopRef,
          className: 'tb-pop tb-chart-pop',
          id: CHART_POP_ID,
          role: 'tooltip',
          style: chartPlacement
            ? { left: chartPlacement.left + 'px', bottom: chartPlacement.bottom + 'px' }
            : { left: '0px', bottom: '0px', visibility: 'hidden' },
        }, h(SpeedHistoryPanel, { sessionId })),
        document.body,
      ) : null

      return h(react.Fragment, null, pillGroup, popover, chartPanel)
    }

    // ------------------------------------------------------------------- apply

    function apply(ctx) {
      // Panel navigation face shared by the footer row and the panel's own
      // back/Esc affordances. `layout` is a declared dependency; stay inert if
      // the service is somehow absent so a click can never throw.
      panelSelect = ctx && ctx.layout && typeof ctx.layout.selectPanel === 'function'
        ? (panelId) => { ctx.layout.selectPanel(panelId) }
        : null

      const style = document.createElement('style')
      style.dataset.plugin = 'dsh-token-board'
      style.textContent = CSS + '\n' + US_CSS
      document.head.appendChild(style)
      ctx.effect(() => () => { style.remove() }, 'token-board: styles')
      ctx.effect(() => () => { panelSelect = null }, 'token-board: panel navigation')

      ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
        name: 'sidebar.footer.action',
        id: 'token-board-summary',
        order: 10,
      }, TokenSummary))

      ctx.slots.inject('sidebar.session.row.hover', () => ctx.slots.register({
        name: 'sidebar.session.row.hover',
        id: 'token-board-speeds',
        order: 10,
      }, SessionHoverSpeed))

      ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
        name: 'conversation.session.header.actions',
        id: 'token-board-throughput',
        order: 100,
        label: () => 'Token 吞吐',
      }, SessionHeaderSpeed))

      // Keyed main panel (DSH 0.2.2): the footer summary row selects it through
      // ctx.layout.selectPanel(PANEL_ID); the panel's back button / Esc clears
      // the selection again. No sidebar panellist entry by design.
      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
      }, StatsPanel))
    }

    exports.apply = apply
    exports.inject = inject
    return module.exports
  },
})

  // ==========================================================================
  // feature: usage-summary  (来自 lib/features/usage-summary/client.js，仅改写 loader 调用)
  // ==========================================================================
/**
 * dsh-usage-summary — client 半边。
 *
 * 注册进输入框下方状态栏插槽 `conversation.composer.dock`（order -10，排在
 * 「N 轮 M 步」统计胶囊左侧）。面板按**当前会话正在使用的渠道**切换：
 *
 *   · DeepSeek 官方渠道（deepseek-official / deepseek-account）
 *       → 只显示官方数据：本会话官方 token、按时段计费的估算金额、账户余额；
 *         标题「DeepSeek 官方余额」，胶囊显示余额。
 *   · OpenCode Go 渠道（其他情况）
 *       → 显示套餐三窗口（5 小时 / 周 / 月）+ 顶部「本会话」Go token 总量；
 *         标题「OpenCode Go 用量汇总」，胶囊显示三窗口百分比。
 *
 * 明细面板通过 portal 挂到 body 并用 fixed 定位锚定胶囊，避免被输入框卡片
 * 裁切。数据来自 host 侧两个同源端点：
 *   GET /usage-summary/v1/plan
 *   GET /usage-summary/v1/session?session=<sessionId>
 */
__registerFeature({
  id: 'dsh-usage-summary',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports

    const react = require('react')
    const reactDom = require('react-dom')
    const h = react.createElement

    const inject = ['slots']
    const PLAN_PATH = '/usage-summary/v1/plan'
    const SESSION_PATH = '/usage-summary/v1/session'
    const POLL_MS = 60_000
    const CARD_WIDTH = 262
    const THRESHOLD_KEY = 'dsh-usage-summary:thresholds'
    const DEFAULT_THRESHOLDS = { warn: 60, bad: 85 }

    /** Read the user's color thresholds, falling back to the defaults. */
    function loadThresholds() {
      try {
        const raw = localStorage.getItem(THRESHOLD_KEY)
        if (raw === null) return { ...DEFAULT_THRESHOLDS }
        const parsed = JSON.parse(raw)
        const warn = Number(parsed?.warn)
        const bad = Number(parsed?.bad)
        if (!Number.isFinite(warn) || !Number.isFinite(bad)) return { ...DEFAULT_THRESHOLDS }
        if (warn < 1 || bad > 100 || warn >= bad) return { ...DEFAULT_THRESHOLDS }
        return { warn: Math.round(warn), bad: Math.round(bad) }
      } catch {
        return { ...DEFAULT_THRESHOLDS }
      }
    }

    const zh = !(navigator.language || '').toLowerCase().startsWith('en')
    const L = zh
      ? {
          titleGo: 'OpenCode Go 用量汇总',
          titleDs: 'DeepSeek 官方余额',
          pillGo: 'Go',
          pillDs: 'DS',
          short: { rolling: '5h', weekly: '周', monthly: '月' },
          long: { rolling: '5 小时', weekly: '本周', monthly: '本月' },
          reset: '重置',
          session: '本会话',
          tok: 'tok',
          calls: '次',
          loading: '读取中…',
          pending: '统计中…',
          error: '取数失败',
          retry: '重试',
          refresh: '刷新',
          close: '关闭',
          tipGo: '套餐数据来自 opencode.ai/inference/go/v1/usage',
          tipDs: '用量取自本机会话日志；余额来自 DeepSeek 官方',
          dsInput: '输入(未命中)',
          dsCache: '缓存命中',
          dsOutput: '输出',
          dsCost: '花费(估算)',
          dsBalance: '余额',
          dsAcc: '账号',
          dsApi: 'API',
          dsUnavailable: '取数失败',
          dsCostHint: '按官方 CNY 价目表逐次计费，区分高峰/空闲时段；法定节假日按工作日近似。',
          setTitle: '颜色阈值设置',
          setWarn: '橙色起点 (%)',
          setBad: '红色起点 (%)',
          setLegend: '绿 / 橙 / 红 三个区间',
          setSave: '保存',
          setReset: '恢复默认',
          setCancel: '取消',
          setInvalid: '需满足 1 ≤ 橙色起点 < 红色起点 ≤ 100',
          setHint: '只影响本浏览器的显示，保存在 localStorage。',
        }
      : {
          titleGo: 'OpenCode Go usage',
          titleDs: 'DeepSeek official balance',
          pillGo: 'Go',
          pillDs: 'DS',
          short: { rolling: '5h', weekly: 'wk', monthly: 'mo' },
          long: { rolling: '5-hour', weekly: 'Weekly', monthly: 'Monthly' },
          reset: 'resets',
          session: 'This session',
          tok: 'tok',
          calls: 'calls',
          loading: 'loading…',
          pending: 'indexing…',
          error: 'failed',
          retry: 'retry',
          refresh: 'refresh',
          close: 'Close',
          tipGo: 'plan data: opencode.ai/inference/go/v1/usage',
          tipDs: 'usage: local session log · balance: DeepSeek official',
          dsInput: 'input (miss)',
          dsCache: 'cache hit',
          dsOutput: 'output',
          dsCost: 'cost (est.)',
          dsBalance: 'balance',
          dsAcc: 'account',
          dsApi: 'API',
          dsUnavailable: 'unavailable',
          dsCostHint: 'Priced per call from the official CNY table with peak/off-peak rates; public holidays approximated.',
          setTitle: 'Color thresholds',
          setWarn: 'Amber from (%)',
          setBad: 'Red from (%)',
          setLegend: 'Green / amber / red ranges',
          setSave: 'Save',
          setReset: 'Defaults',
          setCancel: 'Cancel',
          setInvalid: 'Requires 1 ≤ amber start < red start ≤ 100',
          setHint: 'Affects this browser only; stored in localStorage.',
        }

    const WINDOWS = ['rolling', 'weekly', 'monthly']

    const CSS = [
      /* compact pill living in the composer dock */
      '.ogu-pill{display:inline-flex;align-items:center;gap:6px;box-sizing:border-box;padding:1px 8px;',
      'border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;',
      'color:var(--dsw-alias-label-tertiary,#8a8a94);',
      'font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);',
      'line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));',
      'cursor:pointer;user-select:none;white-space:nowrap;transition:background .15s ease,color .15s ease}',
      '.ogu-pill:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.08));color:var(--dsw-alias-label-secondary,#9a9aa5)}',
      '.ogu-pill[data-open="1"]{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.08));color:var(--dsw-alias-label-secondary,#9a9aa5)}',
      '.ogu-dot{width:6px;height:6px;border-radius:50%;corner-shape:round;background:var(--dsw-alias-state-success-primary,#3ecf8e);flex:none}',
      '.ogu-dot.warn{background:var(--dsw-alias-state-warn-primary,#f5a524)}.ogu-dot.bad{background:var(--dsw-alias-state-error-primary,#f31260)}.ogu-dot.off{background:var(--dsw-alias-label-tertiary,#8a8a94)}',
      '.ogu-brand{font-weight:600}',
      '.ogu-sep{opacity:.35}',
      '.ogu-chip{font-variant-numeric:tabular-nums}',
      '.ogu-chip.warn{color:var(--dsw-alias-state-warn-primary,#f5a524)}.ogu-chip.bad{color:var(--dsw-alias-state-error-primary,#f31260)}.ogu-chip.off{opacity:.5}',
      /* popover */
      '.ogu-pop{position:fixed;z-index:1200;box-sizing:border-box;width:262px;',
      'padding:9px 10px 7px;border-radius:12px;',
      'background:var(--dsw-alias-bg-layer-1,var(--dsw-alias-bg-base,#1b1b20));color:var(--dsw-alias-label-primary,#e7e7ea);',
      'border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));',
      'box-shadow:0 10px 30px rgba(0,0,0,.36);',
      'font:12px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;user-select:none}',
      '.ogu-pop-head{display:flex;align-items:center;gap:6px;margin-bottom:6px}',
      '.ogu-btn{border:0;background:transparent;color:var(--dsw-alias-label-secondary,#9a9aa5);',
      'cursor:pointer;padding:0 3px;font-size:12px;line-height:16px;border-radius:4px}',
      '.ogu-btn:hover{color:var(--dsw-alias-label-primary,#fff);background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.08))}',
      '.ogu-row{display:grid;grid-template-columns:46px 1fr 36px;align-items:center;gap:8px;padding:1px 0}',
      '.ogu-k{color:var(--dsw-alias-label-secondary,#a9a9b3);white-space:nowrap}',
      '.ogu-bar{display:block;height:5px;border-radius:3px;background:rgba(128,128,144,.22);overflow:hidden}',
      '.ogu-fill{display:block;height:5px;border-radius:3px;background:var(--dsw-alias-state-success-primary,#3ecf8e);transition:width .35s ease}',
      '.ogu-fill.warn{background:var(--dsw-alias-state-warn-primary,#f5a524)}.ogu-fill.bad{background:var(--dsw-alias-state-error-primary,#f31260)}',
      '.ogu-p{text-align:right;font-variant-numeric:tabular-nums;font-weight:600}',
      '.ogu-reset{padding:0 0 3px 54px;color:var(--dsw-alias-label-secondary,#7f7f89);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.ogu-err{color:var(--dsw-alias-state-error-primary,#ff9db8);font-size:11px;word-break:break-word;padding:2px 0}',
      /* summary rows (session total / DeepSeek block) */
      '.ogu-div{border-top:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));margin:7px 0 5px}',
      '.ogu-ds-head{display:flex;align-items:center;gap:5px;margin-bottom:3px;font-size:11px;font-weight:600;',
      'color:var(--dsw-alias-label-secondary,#a9a9b3)}',
      '.ogu-ds-auth{flex:none;font-weight:400;font-size:10px;line-height:14px;padding:0 4px;border-radius:4px;',
      'background:rgba(128,128,144,.18);color:var(--dsw-alias-label-secondary,#a9a9b3)}',
      '.ogu-ds-model{margin-left:auto;font-weight:400;max-width:126px;overflow:hidden;text-overflow:ellipsis;',
      'white-space:nowrap;color:var(--dsw-alias-label-tertiary,#8a8a94)}',
      '.ogu-ds-row{display:flex;align-items:baseline;gap:8px;padding:0 0 1px}',
      '.ogu-ds-k{flex:none;width:86px;color:var(--dsw-alias-label-tertiary,#8a8a94);white-space:nowrap}',
      '.ogu-ds-v{flex:1;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.ogu-sum .ogu-ds-v{font-weight:600;color:var(--dsw-alias-label-primary,#e7e7ea)}',
      '.ogu-pop-title{flex:1;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.ogu-sum{padding-bottom:3px}',
      '.ogu-bal .ogu-ds-v{font-weight:600;color:var(--dsw-alias-label-primary,#e7e7ea)}',
      '.ogu-bal .ogu-ds-v.low{color:var(--dsw-alias-state-error-primary,#f31260)}',
      /* threshold settings */
      '.ogu-set{margin-top:6px;padding-top:6px;border-top:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));',
      'display:flex;flex-direction:column;gap:4px}',
      '.ogu-set-legend{display:flex;gap:8px;flex-wrap:wrap;font-size:10px;color:var(--dsw-alias-label-tertiary,#8a8a94);padding-bottom:1px}',
      '.ogu-swatch{display:inline-block;width:7px;height:7px;border-radius:2px;margin-right:3px;vertical-align:middle}',
      '.ogu-swatch.g{background:var(--dsw-alias-state-success-primary,#3ecf8e)}',
      '.ogu-swatch.o{background:var(--dsw-alias-state-warn-primary,#f5a524)}',
      '.ogu-swatch.b{background:var(--dsw-alias-state-error-primary,#f31260)}',
      '.ogu-set-row{display:flex;align-items:center;gap:8px}',
      '.ogu-set-k{flex:1;color:var(--dsw-alias-label-tertiary,#8a8a94);white-space:nowrap}',
      '.ogu-set-input{width:58px;box-sizing:border-box;background:rgba(128,128,144,.12);',
      'border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.14));border-radius:5px;',
      'color:var(--dsw-alias-label-primary,#e7e7ea);font:inherit;font-size:11px;padding:2px 5px;text-align:right}',
      '.ogu-set-input:focus{outline:1px solid var(--dsw-focus-ring-color,#4d9fff);border-color:transparent}',
      '.ogu-set-actions{display:flex;gap:6px;margin-top:2px}',
      '.ogu-set-btn{flex:1;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.14));background:transparent;',
      'color:var(--dsw-alias-label-secondary,#9a9aa5);border-radius:6px;padding:2px 0;font:inherit;font-size:11px;cursor:pointer}',
      '.ogu-set-btn:hover{color:var(--dsw-alias-label-primary,#fff)}',
      '.ogu-set-btn.primary{background:var(--dsw-alias-state-success-primary,#3ecf8e);color:#0b1f14;border-color:transparent;font-weight:600}',
      '.ogu-set-hint{font-size:10px;color:var(--dsw-alias-label-tertiary,#7f7f89)}',
    ].join('')

    /** Band classification from the user's thresholds. */
    const pctClassFor = (percent, thresholds) =>
      (percent >= thresholds.bad ? 'bad' : percent >= thresholds.warn ? 'warn' : '')

    /** Local-time label for a reset instant; time only inside the next 24h. */
    function fmtReset(iso) {
      if (!iso) return ''
      const when = new Date(iso)
      if (Number.isNaN(when.getTime())) return ''
      const pad = (n) => String(n).padStart(2, '0')
      if (when.getTime() - Date.now() < 24 * 3600_000) return `${pad(when.getHours())}:${pad(when.getMinutes())}`
      return `${pad(when.getMonth() + 1)}-${pad(when.getDate())}`
    }

    /** Compact token count: 123 / 1.2K / 14.4M. */
    function fmtTokens(value) {
      const n = typeof value === 'number' && Number.isFinite(value) ? value : 0
      if (n < 1000) return String(Math.round(n))
      if (n < 1e6) return `${(n / 1e3).toFixed(n < 1e4 ? 2 : 1)}K`
      return `${(n / 1e6).toFixed(n < 1e7 ? 2 : 1)}M`
    }

    /** CNY amount: small numbers keep four decimals, otherwise two. */
    function fmtMoney(value, digits) {
      const n = typeof value === 'number' && Number.isFinite(value) ? value : 0
      if (digits !== undefined) return n.toFixed(digits)
      if (n === 0) return '0.0000'
      if (n < 1) return n.toFixed(4)
      return n.toFixed(2)
    }

    /** Fetch a same-origin JSON endpoint, reporting a usable error string. */
    async function getJson(path) {
      const response = await fetch(path, { headers: { accept: 'application/json' } })
      const data = await response.json()
      if (data && data.ok === true) return { ok: true, data }
      return { ok: false, error: (data && data.error) || '请求失败' }
    }

    function usePlan() {
      const [state, setState] = react.useState({ status: 'loading' })
      const alive = react.useRef(true)

      const read = react.useCallback(async (force) => {
        try {
          const result = await getJson(PLAN_PATH + (force ? '?refresh=1' : ''))
          if (!alive.current) return
          if (result.ok) setState({ status: 'ready', data: result.data })
          else setState({ status: 'error', error: result.error })
        } catch (error) {
          if (alive.current) setState({ status: 'error', error: String(error && error.message ? error.message : error) })
        }
      }, [])

      react.useEffect(() => {
        alive.current = true
        const tick = () => { if (!document.hidden) void read(false) }
        tick()
        const timer = Number(setInterval(tick, POLL_MS))
        const onVisible = () => { if (!document.hidden) void read(false) }
        document.addEventListener('visibilitychange', onVisible)
        return () => {
          alive.current = false
          clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisible)
        }
      }, [read])

      return { state, read }
    }

    /** Per-session channel summary: drives both the pill content and the panel mode. */
    function useSessionSummary(sessionId) {
      const [state, setState] = react.useState({ status: 'idle' })
      const alive = react.useRef(true)

      const read = react.useCallback(async (force) => {
        if (!sessionId) return
        try {
          const query = `?session=${encodeURIComponent(sessionId)}${force ? '&refresh=1' : ''}`
          const result = await getJson(SESSION_PATH + query)
          if (!alive.current) return
          if (result.ok) setState({ status: 'ready', data: result.data })
          else setState({ status: 'error', error: result.error })
        } catch (error) {
          if (alive.current) setState({ status: 'error', error: String(error && error.message ? error.message : error) })
        }
      }, [sessionId])

      react.useEffect(() => {
        alive.current = true
        if (!sessionId) return () => { alive.current = false }
        const tick = () => { if (!document.hidden) void read(false) }
        tick()
        const timer = Number(setInterval(tick, POLL_MS))
        const onVisible = () => { if (!document.hidden) void read(false) }
        document.addEventListener('visibilitychange', onVisible)
        return () => {
          alive.current = false
          clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisible)
        }
      }, [read, sessionId])

      return { state, read }
    }

    /** Anchored popover that opens upward above the pill. */
    function Panel({ anchor, onClose, children }) {
      const popRef = react.useRef(null)
      const [pos, setPos] = react.useState(null)

      const place = react.useCallback(() => {
        const rect = anchor?.getBoundingClientRect?.()
        if (!rect) return
        const left = Math.min(Math.max(8, rect.left + rect.width / 2 - CARD_WIDTH / 2), window.innerWidth - CARD_WIDTH - 8)
        setPos({ left, bottom: Math.max(8, window.innerHeight - rect.top + 8) })
      }, [anchor])

      react.useEffect(() => {
        place()
        const onResize = () => place()
        window.addEventListener('resize', onResize)
        window.addEventListener('scroll', onResize, true)
        return () => {
          window.removeEventListener('resize', onResize)
          window.removeEventListener('scroll', onResize, true)
        }
      }, [place])

      react.useEffect(() => {
        const onDown = (event) => {
          const target = event.target
          if (popRef.current?.contains(target) || anchor?.contains?.(target)) return
          onClose()
        }
        const onKey = (event) => { if (event.key === 'Escape') onClose() }
        document.addEventListener('pointerdown', onDown, true)
        document.addEventListener('keydown', onKey)
        return () => {
          document.removeEventListener('pointerdown', onDown, true)
          document.removeEventListener('keydown', onKey)
        }
      }, [anchor, onClose])

      if (!pos) return null
      return reactDom.createPortal(
        h('div', {
          ref: popRef,
          className: 'ogu-pop',
          role: 'dialog',
          'aria-label': L.titleGo,
          style: { left: `${pos.left}px`, bottom: `${pos.bottom}px` },
        }, children),
        document.body,
      )
    }

    function UsagePill(props) {
      const sessionId = props && props.sessionId
      const pillRef = react.useRef(null)
      const [open, setOpen] = react.useState(false)
      const plan = usePlan()
      const summary = useSessionSummary(sessionId)
      const [thresholds, setThresholds] = react.useState(loadThresholds)
      const [settingsOpen, setSettingsOpen] = react.useState(false)
      const [draftWarn, setDraftWarn] = react.useState('')
      const [draftBad, setDraftBad] = react.useState('')
      const [settingsError, setSettingsError] = react.useState('')
      const pctClass = (percent) => pctClassFor(percent, thresholds)

      const openSettings = () => {
        setDraftWarn(String(thresholds.warn))
        setDraftBad(String(thresholds.bad))
        setSettingsError('')
        setSettingsOpen(true)
      }
      const saveSettings = () => {
        const warn = Number(draftWarn)
        const bad = Number(draftBad)
        if (!Number.isFinite(warn) || !Number.isFinite(bad) || warn < 1 || bad > 100 || warn >= bad) {
          setSettingsError(L.setInvalid)
          return
        }
        const next = { warn: Math.round(warn), bad: Math.round(bad) }
        setThresholds(next)
        try { localStorage.setItem(THRESHOLD_KEY, JSON.stringify(next)) } catch { /* storage may be denied */ }
        setSettingsOpen(false)
      }
      const resetSettings = () => {
        setThresholds({ ...DEFAULT_THRESHOLDS })
        try { localStorage.removeItem(THRESHOLD_KEY) } catch { /* ignore */ }
        setSettingsOpen(false)
      }

      const summaryData = summary.state.status === 'ready' ? summary.state.data : undefined
      const mode = summaryData?.mode === 'deepseek' ? 'deepseek' : 'go'
      const usage = plan.state.status === 'ready' ? plan.state.data?.usage : undefined
      const pending = summaryData?.pending === true
      const ds = mode === 'deepseek' ? summaryData : undefined
      const go = summaryData?.go

      const worst = usage ? Math.max(...WINDOWS.map((key) => (usage[key] ? usage[key].percent : 0))) : 0
      const balance = ds?.deepseek?.balance
      const balanceOk = balance && balance.ok === true && Number.isFinite(balance.total)
      const balanceLow = balanceOk && balance.total < 1

      // Pill content follows the current channel.
      const pillChildren = [h('span', { key: 'dot', className: 'ogu-dot' + (
        mode === 'deepseek'
          ? (balanceLow ? ' bad' : balanceOk ? (balance.total < 10 ? ' warn' : '') : ' off')
          : (plan.state.status === 'ready' ? ` ${pctClass(worst)}` : ' off')
      ) }), h('span', { key: 'brand', className: 'ogu-brand', children: mode === 'deepseek' ? L.pillDs : L.pillGo })]

      if (mode === 'deepseek') {
        pillChildren.push(h('span', {
          key: 'bal',
          className: 'ogu-chip',
          title: L.titleDs,
          children: balanceOk ? `¥${fmtMoney(balance.total, 2)}` : '—',
        }))
      } else {
        for (const key of WINDOWS) {
          const window_ = usage?.[key]
          if (!window_) continue
          if (pillChildren.length > 2) pillChildren.push(h('span', { key: `${key}-sep`, className: 'ogu-sep', children: '·' }))
          pillChildren.push(h('span', {
            key,
            className: `ogu-chip ${pctClass(window_.percent)}`.trim(),
            title: `${L.long[key]} ${Math.round(window_.percent)}%`,
            children: `${L.short[key]} ${Math.round(window_.percent)}%`,
          }))
        }
      }

      // A historical session's first fold is queued; poll briefly so the row
      // turns from 统计中… into numbers without waiting for the 60s tick.
      react.useEffect(() => {
        if (!open || !pending) return undefined
        let tries = 0
        let stopped = false
        const timer = Number(setInterval(() => {
          if (stopped) return
          tries += 1
          if (tries > 15) { clearInterval(timer); return }
          void summary.read(false)
        }, 2000))
        return () => { stopped = true; clearInterval(timer) }
      }, [open, pending, summary.read])

      const pill = h('button', {
        ref: pillRef,
        type: 'button',
        className: 'ogu-pill',
        'data-open': open ? '1' : '0',
        'aria-expanded': open,
        'aria-haspopup': 'dialog',
        title: mode === 'deepseek'
          ? `${L.titleDs}${balanceOk ? ` ¥${fmtMoney(balance.total, 2)}` : ''}`
          : L.titleGo,
        onClick: () => setOpen((previous) => !previous),
      }, pillChildren)

      const rows = []

      if (mode === 'deepseek' && ds) {
        const tokens = ds.deepseek?.tokens ?? {}
        const cost = ds.deepseek?.cost ?? {}
        const calls = ds.deepseek?.calls ?? 0
        rows.push(h('div', { key: 'ds-head', className: 'ogu-ds-head' }, [
          h('span', { key: 'name', children: L.titleDs }),
          h('span', {
            key: 'auth',
            className: 'ogu-ds-auth',
            title: ds.route?.provider ?? '',
            children: ds.auth === 'account' ? L.dsAcc : L.dsApi,
          }),
          h('span', {
            key: 'model',
            className: 'ogu-ds-model',
            title: `${ds.route?.model ?? ''} · ${calls} ${L.calls}`,
            children: `${ds.route?.model ?? ''} · ${calls} ${L.calls}`,
          }),
        ]))
        rows.push(h('div', { key: 'ds-in', className: 'ogu-ds-row' }, [
          h('span', { key: 'k', className: 'ogu-ds-k', children: L.dsInput }),
          h('span', { key: 'v', className: 'ogu-ds-v', children: fmtTokens(tokens.uncachedInput) }),
        ]))
        rows.push(h('div', { key: 'ds-cache', className: 'ogu-ds-row' }, [
          h('span', { key: 'k', className: 'ogu-ds-k', children: L.dsCache }),
          h('span', { key: 'v', className: 'ogu-ds-v', children: fmtTokens(tokens.cacheRead) }),
        ]))
        rows.push(h('div', { key: 'ds-out', className: 'ogu-ds-row' }, [
          h('span', { key: 'k', className: 'ogu-ds-k', children: L.dsOutput }),
          h('span', { key: 'v', className: 'ogu-ds-v', children: fmtTokens(tokens.output) }),
        ]))
        rows.push(h('div', { key: 'ds-cost', className: 'ogu-ds-row', title: L.dsCostHint }, [
          h('span', { key: 'k', className: 'ogu-ds-k', children: L.dsCost }),
          h('span', { key: 'v', className: 'ogu-ds-v', children: `¥${fmtMoney(cost.total)}` }),
        ]))
        rows.push(h('div', { key: 'ds-bal', className: `ogu-ds-row ogu-bal${balanceLow ? ' low' : ''}` }, [
          h('span', { key: 'k', className: 'ogu-ds-k', children: L.dsBalance }),
          h('span', {
            key: 'v',
            className: 'ogu-ds-v',
            children: balanceOk ? `¥${fmtMoney(balance.total, 2)}` : L.dsUnavailable,
          }),
        ]))
      } else {
        // OpenCode Go block: this session's Go-only tokens first, then the plan windows.
        const goTokens = go?.tokens?.total ?? 0
        const goCalls = go?.calls ?? 0
        rows.push(h('div', { key: 'go-session', className: 'ogu-ds-row ogu-sum' }, [
          h('span', { key: 'k', className: 'ogu-ds-k', children: L.session }),
          h('span', {
            key: 'v',
            className: 'ogu-ds-v',
            children: pending ? L.pending : `${fmtTokens(goTokens)} ${L.tok} · ${goCalls} ${L.calls}`,
          }),
        ]))
        if (plan.state.status === 'loading') {
          rows.push(h('div', { key: 'loading', className: 'ogu-reset', style: { paddingLeft: 0 }, children: L.loading }))
        } else if (plan.state.status === 'error') {
          rows.push(h('div', { key: 'err', className: 'ogu-err' }, [
            `${L.error} `,
            h('button', { key: 'retry', type: 'button', className: 'ogu-btn', onClick: () => void plan.read(true), children: L.retry }),
          ]))
        } else {
          for (const key of WINDOWS) {
            const window_ = usage?.[key]
            if (!window_) continue
            rows.push(h('div', { key, className: 'ogu-row' }, [
              h('span', { key: 'k', className: 'ogu-k', children: L.long[key] }),
              h('span', { key: 'bar', className: 'ogu-bar' }, [
                h('span', {
                  key: 'fill',
                  className: `ogu-fill ${pctClass(window_.percent)}`.trim(),
                  style: { width: `${Math.min(100, Math.max(0, window_.percent))}%` },
                }),
              ]),
              h('span', { key: 'p', className: 'ogu-p', children: `${Math.round(window_.percent)}%` }),
            ]))
            rows.push(h('div', { key: `${key}-reset`, className: 'ogu-reset', children: `${L.long[key]} ${L.reset} ${fmtReset(window_.resetsAt)}` }))
          }
        }
      }

      const panel = open
        ? h(Panel, { anchor: pillRef.current, onClose: () => setOpen(false) }, [
            h('div', { key: 'head', className: 'ogu-pop-head' }, [
              h('span', { key: 'dot', className: `ogu-dot${plan.state.status === 'ready' && mode !== 'deepseek' ? ` ${pctClass(worst)}` : ''}` }),
              h('span', { key: 'title', className: 'ogu-pop-title', children: mode === 'deepseek' ? L.titleDs : L.titleGo }),
              h('button', {
                key: 'refresh', type: 'button', className: 'ogu-btn', title: L.refresh,
                onClick: (event) => {
                  event.stopPropagation()
                  void plan.read(true)
                  void summary.read(true)
                },
                children: '↻',
              }),
              h('button', {
                key: 'settings', type: 'button', className: 'ogu-btn', title: L.setTitle,
                'data-role': 'settings',
                onClick: (event) => {
                  event.stopPropagation()
                  if (settingsOpen) setSettingsOpen(false)
                  else openSettings()
                },
                children: '⚙',
              }),
              h('button', {
                key: 'close', type: 'button', className: 'ogu-btn', title: L.close,
                onClick: (event) => { event.stopPropagation(); setOpen(false) }, children: '×',
              }),
            ]),
            ...rows,
            settingsOpen ? h('div', { key: 'settings', className: 'ogu-set' }, [
              h('div', { key: 'legend', className: 'ogu-set-legend' }, [
                h('span', { key: 'g' }, [h('span', { key: 's', className: 'ogu-swatch g' }), `0–${thresholds.warn}%`]),
                h('span', { key: 'o' }, [h('span', { key: 's', className: 'ogu-swatch o' }), `${thresholds.warn}–${thresholds.bad}%`]),
                h('span', { key: 'b' }, [h('span', { key: 's', className: 'ogu-swatch b' }), `${thresholds.bad}–100%`]),
              ]),
              h('label', { key: 'warn', className: 'ogu-set-row' }, [
                h('span', { key: 'k', className: 'ogu-set-k', children: L.setWarn }),
                h('input', {
                  key: 'i', className: 'ogu-set-input', type: 'number', min: 1, max: 100, step: 1,
                  value: draftWarn, 'data-role': 'warn',
                  onChange: (event) => setDraftWarn(event.target.value),
                }),
              ]),
              h('label', { key: 'bad', className: 'ogu-set-row' }, [
                h('span', { key: 'k', className: 'ogu-set-k', children: L.setBad }),
                h('input', {
                  key: 'i', className: 'ogu-set-input', type: 'number', min: 1, max: 100, step: 1,
                  value: draftBad, 'data-role': 'bad',
                  onChange: (event) => setDraftBad(event.target.value),
                }),
              ]),
              settingsError ? h('div', { key: 'err', className: 'ogu-err', children: settingsError }) : null,
              h('div', { key: 'actions', className: 'ogu-set-actions' }, [
                h('button', { key: 'reset', type: 'button', className: 'ogu-set-btn', 'data-role': 'reset', onClick: resetSettings, children: L.setReset }),
                h('button', { key: 'cancel', type: 'button', className: 'ogu-set-btn', onClick: () => setSettingsOpen(false), children: L.setCancel }),
                h('button', { key: 'save', type: 'button', className: 'ogu-set-btn primary', 'data-role': 'save', onClick: saveSettings, children: L.setSave }),
              ]),
              h('div', { key: 'hint', className: 'ogu-set-hint', children: L.setHint }),
            ]) : null,
            h('div', { key: 'foot', className: 'ogu-foot', children: mode === 'deepseek' ? L.tipDs : L.tipGo }),
          ])
        : null

      return h(react.Fragment, null, pill, panel)
    }

    function apply(ctx) {
      const style = document.createElement('style')
      style.dataset.plugin = 'dsh-usage-summary'
      style.textContent = CSS
      document.head.appendChild(style)
      ctx.effect(() => () => { style.remove() }, 'usage-summary: styles')
      // Left of the chat statistics pills ("N 轮 M 步 · tok/s"), which carry
      // orders 0 and 1 in this list slot.
      ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
        name: 'conversation.composer.dock',
        id: 'usage-summary',
        order: -10,
        inject: () => ({}),
      }, UsagePill))
    }

    exports.apply = apply
    exports.inject = inject
    return module.exports
  },
})

  // ==========================================================================
  // feature: cordis-set  (来自 lib/features/cordis-set/client.js，仅改写 loader 调用)
  // ==========================================================================
/**
 * dsh-cordis-set — client half.
 *
 * Adds one page to the settings dialog ("OpenCode Go 同步"): the last run's
 * summary plus a button that triggers a sync right now, so the plugin can be
 * driven without a terminal.
 *
 * Data comes from the host half's same-origin endpoints:
 *   GET  /cordis-set/v1/status
 *   POST /cordis-set/v1/sync
 */
__registerFeature({
  id: 'dsh-cordis-set',
  factory: (require) => {
    const module = { exports: {} }
    const exports = module.exports

    const react = require('react')
    const h = react.createElement

    const inject = ['slots']
    const API = '/cordis-set/v1'

    const T = {
      label: 'OpenCode Go 同步',
      title: 'OpenCode Go 同步',
      desc: '启动时自动核对线上模型清单与官方额度（优先取网关的 go.monthly_usage），把「相对折扣」写进模型名。下面的按钮会立刻跑一次，不用重启、不用命令行。',
      lastAt: '上次运行',
      lastSync: '最近同步',
      result: '结果',
      models: '模型',
      source: '额度来源',
      excluded: '排除',
      probed: '本轮探测',
      never: '还没有运行过',
      written: '已写入配置',
      diffOnly: '检测到差异，dry-run 未写入',
      unchanged: '与线上一致，无需改动',
      sync: '立即同步',
      syncing: '同步中…',
      hint: '同步会先探测配置里还没有的模型，通常几秒；结果同时写入 ~/.dsh/cache/dsh-cordis-set/。',
      dryRun: '当前为 dry-run：只出报告，不改配置。',
      auto: '当前为 auto：检测到差异会直接写回配置。',
      added: '新增',
      addedModels: (count) => `新增 ${String(count)} 个模型`,
      removed: '移除',
      failed: '同步失败',
      sourceLive: '实时抓取',
      sourceCache: '本地缓存',
      sourceStale: '缓存（页面不可用）',
      sourceGateway: 'OpenCode 网关（monthly_usage）',
      sourcePage: '官方文档页',
      sourceNone: '未取得',
    }

    const SOURCE = { live: T.sourceLive, cache: T.sourceCache, 'stale-cache': T.sourceStale }
    const LIMIT_SOURCE = { gateway: T.sourceGateway, page: T.sourcePage, cache: T.sourceCache, none: T.sourceNone }

    /** "3 分钟前" / "11-09 10:20" — the settings page never renders a raw ISO stamp. */
    function when(iso) {
      const at = Date.parse(iso)
      if (!Number.isFinite(at)) return '—'
      const delta = Date.now() - at
      if (delta < 60_000) return '刚刚'
      if (delta < 3_600_000) return `${String(Math.round(delta / 60_000))} 分钟前`
      if (delta < 86_400_000) return `${String(Math.round(delta / 3_600_000))} 小时前`
      const date = new Date(at)
      const pad = (value) => String(value).padStart(2, '0')
      return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
    }

    /** "2026-11-09 10:42:05" — wall-clock stamp for the persistent sync footer. */
    function exact(iso) {
      const at = Date.parse(iso)
      if (!Number.isFinite(at)) return '—'
      const date = new Date(at)
      const pad = (value) => String(value).padStart(2, '0')
      return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} `
        + `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
    }

    function outcome(last) {
      if (last === null || last === undefined) return T.never
      if (last.written) return T.written
      if (last.changed) return T.diffOnly
      return T.unchanged
    }

    function row(key, label, value) {
      return h('div', { className: 'dcs-row', key }, [
        h('span', { className: 'dcs-k', key: 'k' }, label),
        h('span', { className: 'dcs-v', key: 'v' }, value),
      ])
    }

    function Section() {
      const [status, setStatus] = react.useState(null)
      const [busy, setBusy] = react.useState(false)
      const [error, setError] = react.useState(null)

      const load = react.useCallback(async () => {
        try {
          const response = await fetch(`${API}/status`, { headers: { accept: 'application/json' } })
          if (!response.ok) throw new Error(`HTTP ${String(response.status)}`)
          setStatus(await response.json())
          setError(null)
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : String(reason))
        }
      }, [])

      react.useEffect(() => {
        void load()
      }, [load])

      const syncNow = react.useCallback(async () => {
        setBusy(true)
        setError(null)
        try {
          const response = await fetch(`${API}/sync`, {
            method: 'POST',
            headers: { accept: 'application/json' },
          })
          const body = await response.json()
          if (body.status !== undefined) setStatus(body.status)
          if (body.ok !== true) setError(body.error ?? T.failed)
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : String(reason))
        } finally {
          setBusy(false)
        }
      }, [])

      const last = status?.last ?? null
      const mode = status?.mode ?? 'dry-run'

      return h('div', { className: 'dcs-root' }, [
        h('div', { className: 'dcs-title', key: 'title' }, T.title),
        h('div', { className: 'dcs-desc', key: 'desc' }, T.desc),

        h('div', { className: 'dcs-card', key: 'card' }, [
          row('last', T.lastAt, last === null ? T.never : when(last.at)),
          row('result', T.result, outcome(last)),
          last === null ? null : row(
            'models',
            T.models,
            `${String(last.models)} / ${String(last.live)}${last.excluded.length > 0 ? `（排除 ${String(last.excluded.length)}）` : ''}`,
          ),
          last === null ? null : row('source', T.source, LIMIT_SOURCE[last.limitSource] ?? SOURCE[last.planSource] ?? last.planSource),
          last === null ? null : row('probed', T.probed, `${String(last.probed)} 个`),
        ]),

        last !== null && status?.mode === 'dry-run'
          ? h('div', { className: 'dcs-note', key: 'mode' }, T.dryRun)
          : status?.mode === 'auto'
            ? h('div', { className: 'dcs-note', key: 'mode' }, T.auto)
            : null,

        last === null || last.added.length === 0
          ? null
          : h('div', { className: 'dcs-group', key: 'added' }, [
              h('div', { className: 'dcs-k', key: 'k' }, `${T.added} ${String(last.added.length)}`),
              h('ul', { className: 'dcs-list', key: 'l' }, last.added.map((item) => h('li', { key: item.id }, `${item.id} → ${item.name}`))),
            ]),

        last === null || last.removed.length === 0
          ? null
          : h('div', { className: 'dcs-group', key: 'removed' }, [
              h('div', { className: 'dcs-k', key: 'k' }, `${T.removed} ${String(last.removed.length)}`),
              h('ul', { className: 'dcs-list', key: 'l' }, last.removed.map((item) => h('li', { key: item.id }, item.id))),
            ]),

        error === null ? null : h('div', { className: 'dcs-err', key: 'err' }, `${T.failed}：${error}`),

        h('div', { className: 'dcs-actions', key: 'actions' }, [
          h('button', {
            key: 'go',
            type: 'button',
            className: 'dcs-btn primary',
            disabled: busy,
            onClick: syncNow,
          }, busy ? T.syncing : T.sync),
          h('span', { key: 'hint', className: 'dcs-hint' }, T.hint),
        ]),

        h('div', { className: 'dcs-foot', key: 'foot' }, [
          h('span', { key: 'at', className: 'dcs-foot-at' }, `${T.lastSync}：${last === null ? T.never : exact(last.at)}`),
          h('span', { key: 'sep', className: 'dcs-foot-sep', 'aria-hidden': 'true' }, '·'),
          h('span', { key: 'added', className: 'dcs-foot-added' }, T.addedModels(last === null ? 0 : last.added.length)),
        ]),
      ])
    }

    const CSS = `
.dcs-root { display: flex; flex-direction: column; gap: 14px; font-size: 13px; line-height: 1.5; }
.dcs-title { font-size: 15px; font-weight: 600; }
.dcs-desc { opacity: .72; max-width: 62ch; }
.dcs-card { display: grid; gap: 8px; padding: 12px 14px; border-radius: 10px;
  border: 1px solid color-mix(in oklab, currentColor 14%, transparent); }
.dcs-row { display: grid; grid-template-columns: 76px 1fr; gap: 12px; align-items: baseline; }
.dcs-k { opacity: .6; }
.dcs-v { font-variant-numeric: tabular-nums; }
.dcs-note { opacity: .72; font-size: 12px; }
.dcs-group { display: grid; gap: 4px; }
.dcs-list { margin: 0; padding-left: 18px; }
.dcs-err { color: #e5484d; }
.dcs-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.dcs-btn { font: inherit; padding: 7px 14px; border-radius: 8px; cursor: pointer;
  color: inherit; border: 1px solid color-mix(in oklab, currentColor 22%, transparent);
  background: color-mix(in oklab, currentColor 8%, transparent); }
.dcs-btn:hover:not(:disabled) { background: color-mix(in oklab, currentColor 14%, transparent); }
.dcs-btn:disabled { opacity: .55; cursor: default; }
.dcs-btn.primary { border-color: color-mix(in oklab, #3b82f6 50%, transparent);
  background: color-mix(in oklab, #3b82f6 22%, transparent); }
.dcs-hint { opacity: .55; font-size: 12px; max-width: 52ch; }
.dcs-foot { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px;
  font-size: 12px; opacity: .62; font-variant-numeric: tabular-nums; }
.dcs-foot-sep { opacity: .6; }
`

    function apply(ctx) {
      const style = document.createElement('style')
      style.dataset.plugin = 'dsh-cordis-set'
      style.textContent = CSS
      document.head.appendChild(style)
      ctx.effect(() => () => {
        style.remove()
      }, 'cordis-set: styles')

      ctx.slots.inject('settings.section', () => ctx.slots.register({
        name: 'settings.section',
        id: 'cordis-set',
        order: 60,
        label: T.label,
      }, Section))
    }

    exports.apply = apply
    exports.inject = inject
    return module.exports
  },
})

  // ==========================================================================
  // feature: thinking-brain  (来自 lib/features/thinking-brain/client.js，仅改写 loader 调用)
  // ==========================================================================
/**
 * Thinking-effort brain seat — Client half.
 *
 * What it adds
 * ------------
 * One compact brain button in the composer tool row, immediately before the
 * shipped model selector (`conversation.input.right`, which the composer
 * renders as `[input.right …][model seat][send]`). Clicking it opens an
 * anchored card with a segmented thinking-effort slider; dragging the brain
 * thumb, clicking a stop, or pressing the arrow keys writes the same value the
 * model menu writes.
 *
 * Why it cannot drift from the shipped control
 * --------------------------------------------
 * Both surfaces read and write ONE object: `ctx.modelDirectories`
 * `directoryFor(sessionId)` → `ModelDirectory`. The seat subscribes to its
 * store (so a pick in the model menu moves this slider) and submits through
 * `directory.select()` (the exact call the model menu uses, including its
 * optimistic `pending` state, failure text, and product analytics), so this
 * feature needs no session-projection writes of its own and cannot invent an
 * effort the adapter did not advertise.
 *
 * Segments per model
 * ------------------
 * The stops are not hardcoded: they are the selected model's own
 * `reasoning.efforts` from the Host model catalog, ordered least → greatest,
 * with `defaultEffort` marked. A model with four efforts gets four segments;
 * a model that advertises no reasoning control gets a note instead of a fake
 * slider.
 *
 * Visual language
 * ---------------
 * Adapted from the reference "thinking effort slider": a recessed track whose
 * filled portion starts as the DeepSeek logo blue, grows a pixel-mosaic
 * shimmer as the level rises, and blooms into orbiting particles plus a dotted
 * starburst at the top level — with the brain thumb re-coloured along the same
 * ramp. Chrome uses theme tokens and the card listens for the body's
 * `data-ds-dark-theme` palette attribute, so light and dark both resolve
 * without preference bookkeeping. Animation respects reduced-motion.
 */

__registerFeature({
	id: 'dsh-plugin-thinking-brain',
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });

		const React = require('react');
		const { createPortal } = require('react-dom');
		const { Fragment, useCallback, useEffect, useMemo, useRef, useState } = React;
		const h = React.createElement;

		/** Dictionary namespace, shared by the locale registration and the slot seat. */
		const NS = 'thinking-brain';

		/* =========================================================================
		 * 1. Artwork — one brain silhouette, two renderings
		 * ========================================================================= */

		/** Left hemisphere (64-unit artwork space). */
		const BRAIN_LEFT = 'M29.5 13.5C25.5 11.2 19.5 13.4 18.2 18.2C14.2 19.4 11.8 23.6 13.2 27.9C10.5 31.1 10.9 36.2 14.1 39.1C13.6 43.8 17.2 48.2 21.8 48.7C23.8 52.1 28.4 52.4 30.2 49.5V15.5C30.2 14.6 29.9 13.9 29.5 13.5Z';
		/** Right hemisphere, mirrored by hand so both share one weight. */
		const BRAIN_RIGHT = 'M34.5 13.5C38.5 11.2 44.5 13.4 45.8 18.2C49.8 19.4 52.2 23.6 50.8 27.9C53.5 31.1 53.1 36.2 49.9 39.1C50.4 43.8 46.8 48.2 42.2 48.7C40.2 52.1 35.6 52.4 33.8 49.5V15.5C33.8 14.6 34.1 13.9 34.5 13.5Z';
		/** Six sulci, three per hemisphere. */
		const BRAIN_FOLDS = [
			'M24.2 19.5C21.8 20.8 21.2 23.8 23.3 25.5',
			'M18.4 29.2C21.2 28.4 23.8 29.8 24.4 32.4',
			'M19.5 39.4C22.4 38.4 24.8 39.9 25.2 42.6',
			'M39.8 19.5C42.2 20.8 42.8 23.8 40.7 25.5',
			'M45.6 29.2C42.8 28.4 40.2 29.8 39.6 32.4',
			'M44.5 39.4C41.6 38.4 39.2 39.9 38.8 42.6',
		];

		/** Monochrome composer glyph: inherits the button's ink. */
		function SeatBrainIcon() {
			return h('svg', {
				className: 'tb_seatIcon',
				viewBox: '0 0 36 36',
				fill: 'none',
				'aria-hidden': 'true',
				focusable: 'false',
			},
				h('g', { transform: 'translate(18 18) scale(0.5625) translate(-32 -31.7)' },
					h('path', { d: BRAIN_LEFT, fill: 'currentColor' }),
					h('path', { d: BRAIN_RIGHT, fill: 'currentColor' }),
					h('g', {
						stroke: 'rgba(255,255,255,0.58)',
						strokeWidth: '2.2',
						strokeLinecap: 'round',
						fill: 'none',
					}, BRAIN_FOLDS.map((d, index) => h('path', { key: index, d }))),
				),
			);
		}

		/**
		 * The slider's thumb: the same silhouette with a live gradient. Element
		 * refs are collected so the animation loop can re-tint stops without a
		 * React render per frame.
		 * @param props - gradient id and the mutable ref bucket.
		 */
		function BrainThumbArt(props) {
			const refs = props.refs;
			const bind = (key) => (node) => { refs[key] = node; };
			return h('svg', {
				className: 'tb_brain',
				viewBox: '7 7 50 50',
				fill: 'none',
				'aria-hidden': 'true',
				focusable: 'false',
			},
				h('defs', null,
					h('linearGradient', {
						id: props.gradientId,
						x1: '12',
						y1: '10',
						x2: '52',
						y2: '54',
						gradientUnits: 'userSpaceOnUse',
					},
						h('stop', { ref: bind('s1'), offset: '0%', stopColor: '#CFE0FF' }),
						h('stop', { ref: bind('s2'), offset: '52%', stopColor: '#5F7BFF' }),
						h('stop', { ref: bind('s3'), offset: '100%', stopColor: '#3550E8' }),
					),
				),
				h('g', {
					ref: bind('outline'),
					stroke: '#1B2A6B',
					fill: '#1B2A6B',
					strokeWidth: '3.6',
					strokeLinejoin: 'round',
					strokeLinecap: 'round',
				},
					h('path', { d: BRAIN_LEFT }),
					h('path', { d: BRAIN_RIGHT }),
				),
				h('path', { d: BRAIN_LEFT, fill: 'url(#' + props.gradientId + ')' }),
				h('path', { d: BRAIN_RIGHT, fill: 'url(#' + props.gradientId + ')' }),
				h('g', {
					ref: bind('folds'),
					stroke: '#22307F',
					strokeWidth: '1.9',
					strokeLinecap: 'round',
					opacity: '0.6',
				},
					BRAIN_FOLDS.map((d, index) => h('path', { key: index, d })),
				),
				h('path', { d: 'M23.5 15.8C21.2 16.5 19.8 18.3 19.4 20.4', stroke: 'rgba(255,255,255,0.45)', strokeWidth: '1.6', strokeLinecap: 'round' }),
				h('path', { d: 'M40.5 15.8C42.8 16.5 44.2 18.3 44.6 20.4', stroke: 'rgba(255,255,255,0.35)', strokeWidth: '1.6', strokeLinecap: 'round' }),
			);
		}

		/** Popover close glyph. */
		function CloseIcon() {
			return h('svg', { viewBox: '0 0 16 16', width: '12', height: '12', fill: 'none', 'aria-hidden': 'true', focusable: 'false' },
				h('path', { d: 'M4 4l8 8M12 4l-8 8', stroke: 'currentColor', strokeWidth: '1.6', strokeLinecap: 'round' }),
			);
		}

		/* =========================================================================
		 * 2. Palette + animation constants
		 * ========================================================================= */

		/** Distance the FX canvas reaches beyond the slider box, in CSS px. */
		const FX_PAD = 46;
		/** Mosaic grid: five pixel rows, sixty-four columns of seeded cells. */
		const MOSAIC_ROWS = 5;
		const MOSAIC_COLS = 64;

		/** Top-end pixel palette: brand blue through cyan, orchid, and white. */
		const PIXEL_PALETTE = [
			[77, 107, 254],
			[109, 134, 255],
			[125, 211, 252],
			[165, 180, 252],
			[196, 181, 253],
			[224, 235, 255],
		];

		/** Deterministic-ish shimmer seeds, generated once per page. */
		const CELL_SEEDS = (() => {
			const seeds = [];
			for (let row = 0; row < MOSAIC_ROWS; row += 1) {
				for (let col = 0; col < MOSAIC_COLS; col += 1) {
					seeds.push({
						r: row,
						c: col,
						phase: Math.random() * Math.PI * 2,
						speed: 1.4 + Math.random() * 2.6,
						hueRoll: Math.random(),
						threshold: Math.random(),
					});
				}
			}
			return seeds;
		})();

		/** Orbiting dust around the thumb at high effort. */
		const PARTICLES = Array.from({ length: 24 }, (_, index) => ({
			angle: (index / 24) * Math.PI * 2 + Math.random() * 0.3,
			dist: 11 + Math.random() * 22,
			speed: 0.4 + Math.random() * 0.85,
			size: 1 + Math.random() * 1.5,
			phase: Math.random() * Math.PI * 2,
			color: index % 3 === 0 ? '125, 211, 252' : index % 3 === 1 ? '196, 181, 253' : '255, 255, 255',
		}));

		/** Dotted starburst rays at the top level. */
		const RAYS = Array.from({ length: 12 }, (_, index) => ({
			baseAngle: (index / 12) * Math.PI * 2 + (index % 2 === 0 ? -0.05 : 0.08),
			length: 28 + (index % 3) * 10,
			dots: 6 + (index % 3) * 2,
			phase: Math.random() * Math.PI * 2,
			color: index % 3 === 0 ? '126, 200, 255' : index % 3 === 1 ? '196, 181, 253' : '160, 190, 255',
		}));

		/** Brain tint ramp: brand blue at rest, lavender mid, iridescent at the top. */
		const BRAIN_STOPS = [
			{ at: 0.0, c1: '#D9E6FF', c2: '#5F7BFF', c3: '#3550E8', outline: '#1B2A6B', folds: '#22307F', radius: 5, alpha: 0.3 },
			{ at: 0.58, c1: '#E3EAFF', c2: '#7A93FF', c3: '#4A66F2', outline: '#26307F', folds: '#2E3A96', radius: 8, alpha: 0.46 },
			{ at: 0.86, c1: '#ECF0FF', c2: '#AAB8FF', c3: '#868FFB', outline: '#3730A3', folds: '#4338CA', radius: 12, alpha: 0.64 },
			{ at: 1.0, c1: '#F2FAFF', c2: '#B4C2FF', c3: '#9192FF', outline: '#2B2F8F', folds: '#3730A3', radius: 16, alpha: 0.84 },
		];

		/* ---------- small math helpers ---------- */

		const clamp01 = (value) => (value < 0 ? 0 : value > 1 ? 1 : value);
		const lerp = (a, b, t) => a + (b - a) * t;

		/** Parse `#rrggbb` into channels. */
		function hexToRgb(hex) {
			const value = parseInt(hex.slice(1), 16);
			return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
		}

		/** Parse `#rgb`, `#rrggbb`, `rgb()` or `rgba()` into a channel triple, or null. */
		function parseColor(value) {
			const text = String(value === undefined || value === null ? '' : value).trim();
			if (text.length === 0) return null;
			let match = /^#([0-9a-f]{6})$/i.exec(text);
			if (match !== null) return hexToRgb('#' + match[1]);
			match = /^#([0-9a-f]{3})$/i.exec(text);
			if (match !== null) {
				const short = match[1];
				return [
					parseInt(short[0] + short[0], 16),
					parseInt(short[1] + short[1], 16),
					parseInt(short[2] + short[2], 16),
				];
			}
			match = /^rgba?\(([^)]+)\)$/i.exec(text);
			if (match !== null) {
				const parts = match[1].split(/[\s,\/]+/).filter((part) => part.length > 0).map(Number);
				if (parts.length >= 3 && parts.slice(0, 3).every((channel) => Number.isFinite(channel))) {
					return [parts[0], parts[1], parts[2]];
				}
			}
			return null;
		}

		/** Blend two channel triples. */
		function mixRgb(from, to, t) {
			return [
				Math.round(lerp(from[0], to[0], t)),
				Math.round(lerp(from[1], to[1], t)),
				Math.round(lerp(from[2], to[2], t)),
			];
		}

		/** Interpolate two `#rrggbb` colors. */
		function mixHex(from, to, t) {
			const a = hexToRgb(from);
			const b = hexToRgb(to);
			return 'rgb(' + Math.round(lerp(a[0], b[0], t)) + ', ' + Math.round(lerp(a[1], b[1], t)) + ', ' + Math.round(lerp(a[2], b[2], t)) + ')';
		}

		/** `rgba()` from a channel triple or an `"r, g, b"` string. */
		function rgba(color, alpha) {
			const channels = Array.isArray(color) ? color[0] + ', ' + color[1] + ', ' + color[2] : String(color);
			return 'rgba(' + channels + ', ' + clamp01(alpha).toFixed(3) + ')';
		}

		/** Interpolate the brain ramp at normalized effort. */
		function brainPalette(t) {
			const value = clamp01(t);
			let from = BRAIN_STOPS[0];
			let to = BRAIN_STOPS[BRAIN_STOPS.length - 1];
			for (let index = 0; index < BRAIN_STOPS.length - 1; index += 1) {
				if (value >= BRAIN_STOPS[index].at && value <= BRAIN_STOPS[index + 1].at) {
					from = BRAIN_STOPS[index];
					to = BRAIN_STOPS[index + 1];
					break;
				}
			}
			const span = to.at - from.at;
			const k = span <= 0 ? 0 : clamp01((value - from.at) / span);
			const radius = lerp(from.radius, to.radius, k);
			const alpha = lerp(from.alpha, to.alpha, k);
			let glow = 'drop-shadow(0 0 ' + radius.toFixed(1) + 'px rgba(77, 107, 254, ' + alpha.toFixed(2) + '))';
			if (value > 0.8) {
				const extra = clamp01((value - 0.8) / 0.2);
				glow += ' drop-shadow(0 0 ' + (radius * 1.8).toFixed(1) + 'px rgba(125, 211, 252, ' + (alpha * 0.75 * extra).toFixed(2) + '))';
			}
			return {
				c1: mixHex(from.c1, to.c1, k),
				c2: mixHex(from.c2, to.c2, k),
				c3: mixHex(from.c3, to.c3, k),
				outline: mixHex(from.outline, to.outline, k),
				folds: mixHex(from.folds, to.folds, k),
				glow,
			};
		}

		/* =========================================================================
		 * 3. Styles — theme tokens for chrome, palette variables for canvas
		 * ========================================================================= */

		const STYLE_KEY = 'dsh-plugin-thinking-brain/styles.css';

		const CSS = `
.tb_seat{--tb-seat-ink:var(--dsw-alias-label-secondary,#6b7280);--tb-seat-ink-hover:var(--dsw-alias-label-primary,#111827);--tb-seat-accent:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4d6bfe);--tb-seat-hover:var(--dsw-alias-interactive-bg-hover,rgba(15,23,42,.06));--tb-seat-open:rgba(65,118,230,.14);position:relative;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:28px;height:28px;margin:0;padding:0;border:0;border-radius:8px;background:transparent;color:var(--tb-seat-ink);cursor:pointer;flex:none;transition:background-color .16s ease,color .16s ease,opacity .16s ease,transform .16s ease}
body[data-ds-dark-theme] .tb_seat{--tb-seat-ink:var(--dsw-alias-label-secondary,#9ca3af);--tb-seat-ink-hover:var(--dsw-alias-label-primary,#f3f4f6);--tb-seat-accent:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#7fa0ff);--tb-seat-hover:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.09));--tb-seat-open:rgba(127,160,255,.2)}
.tb_seat:hover{background:var(--tb-seat-hover);color:var(--tb-seat-ink-hover)}
.tb_seat:active{transform:scale(.94)}
.tb_seat:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--tb-seat-accent);outline-offset:2px}
.tb_seat[data-open="true"]{background:var(--tb-seat-open);color:var(--tb-seat-accent)}
.tb_seatIcon{display:block;width:18px;height:18px;opacity:.88;transition:opacity .16s ease}
.tb_seat:hover .tb_seatIcon,.tb_seat[data-open="true"] .tb_seatIcon{opacity:1}

.tb_card{--tb-ink:var(--dsw-alias-label-primary,#111827);--tb-ink-2:var(--dsw-alias-label-secondary,#6b7280);--tb-surface:var(--dsw-menu-surface-fill,rgba(252,253,254,.78));--tb-surface-soft:var(--dsw-alias-bg-layer-2,rgba(15,23,42,.05));--tb-line:var(--dsw-alias-border-l1,rgba(15,23,42,.1));--tb-accent:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4d6bfe);--tb-accent-soft:rgba(77,107,254,.13);--tb-hover:var(--dsw-alias-interactive-bg-hover,rgba(15,23,42,.06));--tb-track-bg:rgba(15,23,42,.065);--tb-track-edge:rgba(15,23,42,.05);--tb-marker:rgba(15,23,42,.2);--tb-marker-on:rgba(255,255,255,.62);--tb-track-shadow:inset 0 1px 2px rgba(15,23,42,.16);--tb-ring:0 0 0 0 transparent;--dsw-elevation-stroke-color:var(--dsw-alias-border-l1,rgba(15,23,42,.1));position:fixed;z-index:1000;box-sizing:border-box;width:336px;max-width:calc(100vw - 24px);padding:13px 15px 12px;border:0;border-radius:var(--dsw-radius-lg,16px);background:var(--tb-surface);backdrop-filter:var(--dsw-menu-backdrop-filter,blur(18px) saturate(140%));color:var(--tb-ink);box-shadow:var(--tb-ring),var(--dsw-elevation-prominent,0 0 0 .5px rgba(15,23,42,.1),0 3px 8px rgba(0,0,0,.06),0 0 20px rgba(0,0,0,.05));font-family:inherit;font-size:13px;line-height:1.4;user-select:none;-webkit-user-select:none;overflow:hidden;animation:tb_cardIn .18s cubic-bezier(.22,1,.36,1)}
@keyframes tb_cardIn{from{opacity:0;transform:translateY(4px) scale(.985)}to{opacity:1;transform:none}}
.tb_card[data-tier="max"]{--tb-ring:0 0 0 .5px rgba(65,118,230,.3),0 0 26px rgba(65,118,230,.12)}
.tb_card[data-tier="galaxy"]{--tb-ring:0 0 0 .5px rgba(65,118,230,.42),0 0 32px rgba(65,118,230,.16)}
.tb_card *{box-sizing:border-box}
body[data-ds-dark-theme] .tb_card{--tb-ink:var(--dsw-alias-label-primary,#f3f4f6);--tb-ink-2:var(--dsw-alias-label-secondary,#9ca3af);--tb-surface:var(--dsw-menu-surface-fill,rgba(48,49,54,.72));--tb-surface-soft:var(--dsw-alias-bg-layer-2,rgba(255,255,255,.07));--tb-line:var(--dsw-alias-border-l1,rgba(255,255,255,.08));--tb-accent:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#7fa0ff);--tb-accent-soft:rgba(127,160,255,.18);--tb-hover:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.09));--tb-track-bg:rgba(255,255,255,.075);--tb-track-edge:rgba(255,255,255,.04);--tb-marker:rgba(255,255,255,.24);--tb-marker-on:rgba(255,255,255,.66);--tb-track-shadow:inset 0 1px 2px rgba(0,0,0,.5);--dsw-elevation-stroke-color:var(--dsw-alias-border-l1,rgba(255,255,255,.09))}

.tb_head{display:flex;align-items:center;gap:8px;min-height:22px}
.tb_kicker{font-size:12px;font-weight:500;letter-spacing:.01em;color:var(--tb-ink-2);white-space:nowrap}
.tb_headSpacer{flex:1}
.tb_morph{display:inline-grid;align-items:center;min-width:3.4em;overflow:hidden;height:1.5em}
.tb_morphItem{grid-area:1/1;font-size:14.5px;font-weight:600;letter-spacing:-.01em;white-space:nowrap;color:var(--tb-ink)}
.tb_morphItem[data-state="entering"]{animation:tb_morphIn .26s cubic-bezier(.22,1,.36,1) both}
.tb_morphItem[data-state="active"]{opacity:1;filter:blur(0);transform:none}
.tb_morphItem[data-state="leaving"]{opacity:0;filter:blur(8px);transform:translateY(-3px) scale(1.03);pointer-events:none;transition:opacity .22s ease,filter .26s ease,transform .26s ease}
@keyframes tb_morphIn{from{opacity:0;filter:blur(7px);transform:translateY(3px) scale(.96)}to{opacity:1;filter:blur(0);transform:none}}
.tb_close{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--tb-ink-2);cursor:pointer;flex:none;transition:background-color .15s ease,color .15s ease}
.tb_close:hover{background:var(--tb-hover);color:var(--tb-ink)}
.tb_close:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--tb-accent);outline-offset:1px}
.tb_model{display:flex;align-items:center;gap:6px;margin:3px 0 8px;min-width:0;font-size:11.5px;line-height:16px;color:var(--tb-ink-2)}
.tb_modelText{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tb_chip{flex:none;padding:0 6px;border-radius:999px;font-size:10px;line-height:15px;background:var(--tb-surface-soft);border:.5px solid var(--tb-line);color:var(--tb-ink-2)}
.tb_sliderBlock{margin-top:2px}
.tb_slider{position:relative;display:flex;align-items:center;height:38px;margin:0 -2px;outline:none;cursor:pointer;touch-action:none}
.tb_slider[aria-disabled="true"]{cursor:default}
.tb_fx{position:absolute;left:-46px;top:-46px;width:calc(100% + 92px);height:calc(100% + 92px);pointer-events:none;z-index:4}
.tb_track{position:relative;width:100%;height:28px;border-radius:9px;background:var(--tb-track-bg);box-shadow:var(--tb-track-shadow),inset 0 0 0 .5px var(--tb-track-edge);overflow:hidden}
.tb_trackCanvas{position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none}
.tb_markers{position:absolute;inset:0;pointer-events:none;z-index:2}
.tb_marker{position:absolute;top:50%;width:3px;height:3px;border-radius:999px;background:var(--tb-marker);transform:translate(-50%,-50%);transition:background-color .25s ease,height .25s ease}
.tb_marker[data-default="true"]{width:3px;height:11px;border-radius:999px}
.tb_marker[data-passed="true"]{background:var(--tb-marker-on)}
.tb_thumb{position:absolute;top:50%;left:0;width:30px;height:30px;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:5;will-change:left,filter}
.tb_thumbInner{width:29px;height:29px;display:flex;align-items:center;justify-content:center;transition:transform .18s cubic-bezier(.22,1,.36,1)}
.tb_slider[data-dragging="true"] .tb_thumbInner{transform:scale(1.09)}
.tb_slider:not([aria-disabled="true"]):hover .tb_thumbInner{transform:scale(1.04)}
.tb_slider[data-dragging="true"]:hover .tb_thumbInner{transform:scale(1.12)}
.tb_slider:focus-visible .tb_track{box-shadow:var(--tb-track-shadow),0 0 0 2px var(--tb-accent)}
.tb_brain{width:100%;height:100%;display:block;overflow:visible}
.tb_ticks{position:relative;height:17px;margin-top:1px}
.tb_tick{position:absolute;top:0;font-size:10.5px;line-height:16px;letter-spacing:.01em;color:var(--tb-ink-2);white-space:nowrap;max-width:7.6em;overflow:hidden;text-overflow:ellipsis;transition:color .22s ease,opacity .22s ease}
.tb_tick[data-active="true"]{color:var(--tb-accent);font-weight:600}
.tb_foot{margin-top:2px}
.tb_desc{display:flex;align-items:center;gap:6px;min-height:17px;font-size:11.5px;line-height:16px;color:var(--tb-ink-2);overflow:hidden}
.tb_descText{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tb_error{margin-top:3px;font-size:11px;line-height:15px;color:var(--dsw-alias-state-error-primary,#dc2626);overflow:hidden;text-overflow:ellipsis}
.tb_tickFlag{margin-left:4px;padding:0 4px;border-radius:999px;font-size:9px;line-height:13px;background:var(--tb-accent-soft);color:var(--tb-accent);vertical-align:1px}
.tb_empty{padding:10px 2px 4px;font-size:12px;line-height:18px;color:var(--tb-ink-2)}

@media (prefers-reduced-motion: reduce){.tb_card{animation:none}.tb_morphItem[data-state="entering"]{animation:none}.tb_morphItem[data-state="leaving"]{transition:none}.tb_thumbInner{transition:none}}
`;

		/** Mount the stylesheet once; removing the returned disposer cleans it up. */
		function installStyles() {
			if (typeof document === 'undefined') return () => {};
			const selector = 'style[data-plugin-css="' + STYLE_KEY + '"]';
			if (document.querySelector(selector) !== null) return () => {};
			const tag = document.createElement('style');
			tag.dataset.plugin = 'dsh-plugin-thinking-brain';
			tag.dataset.pluginCss = STYLE_KEY;
			tag.textContent = CSS;
			document.head.appendChild(tag);
			return () => { tag.remove(); };
		}

		/* =========================================================================
		 * 4. Copy
		 * ========================================================================= */

		const ZH = {
			'seat': '思考强度',
			'seatAria': '打开思考强度滑块',
			'title': '思考强度',
			'aria': '思考和推理强度',
			'close': '关闭',
			'levels': '{count} 档',
			'defaults': '默认',
			'loading': '正在读取模型…',
			'unavailable': '当前模型暂不可调节',
			'noLevels': '这个模型没有可调节的思考档位。',
			'singleLevel': '这个模型只有一个思考档位，无需调节。',
			'hint': '拖动滑块或点击轨道调节，也可用 ← → 键',
			'providerDefault': 'Default',
			'providerDefaultHint': '跟随服务商默认强度，不写入具体档位。',
			'error': '设置失败：{message}',
		};

		const EN = {
			'seat': 'Thinking effort',
			'seatAria': 'Open the thinking effort slider',
			'title': 'Thinking effort',
			'aria': 'Thinking and reasoning effort',
			'close': 'Close',
			'levels': '{count} levels',
			'defaults': 'Default',
			'loading': 'Reading the model…',
			'unavailable': 'This model cannot be adjusted right now',
			'noLevels': 'This model has no adjustable reasoning levels.',
			'singleLevel': 'This model has a single reasoning level, so there is nothing to adjust.',
			'hint': 'Drag the thumb or click the track; ← → also work',
			'providerDefault': 'Default',
			'providerDefaultHint': 'Follow the provider default; no explicit level is sent.',
			'error': 'Could not change it: {message}',
		};

		/* =========================================================================
		 * 5. Shared state helpers
		 * ========================================================================= */

		const EMPTY_STATE = Object.freeze({
			current: null,
			retainedEffort: undefined,
			routable: null,
			groups: [],
			failures: [],
			status: 'idle',
			pending: null,
			error: null,
		});

		/** Observable used only when the session's directory cannot be resolved. */
		const EMPTY_OBSERVABLE = Object.freeze({
			getSnapshot: () => EMPTY_STATE,
			subscribe: () => () => {},
		});

		/**
		 * Project one directory snapshot onto everything the card renders.
		 *
		 * The shipped model menu has one subtlety this card must mirror: a model
		 * whose adapter declares no `defaultEffort` offers a "provider default"
		 * choice that sends NO explicit effort, listed before the real levels.
		 * That is exactly the `Default` in the composer caption, so the slider
		 * carries the same stop instead of pretending the first level is selected.
		 *
		 * @param state - `ModelDirectoryState` snapshot (or undefined while unbound).
		 */
		function deriveModelInfo(state) {
			const empty = {
				status: 'loading',
				mode: 'loading',
				modelName: '',
				providerName: '',
				stops: [],
				index: 0,
				defaultIndex: -1,
				current: null,
				supported: false,
			};
			if (state === undefined || state === null) return empty;
			const current = state.current;
			if (current === null || current === undefined) {
				const failing = state.status === 'error';
				return { ...empty, status: failing ? 'error' : 'loading', mode: failing ? 'error' : 'loading' };
			}
			const groups = Array.isArray(state.groups) ? state.groups : [];
			const group = groups.find((entry) => entry.id === current.provider);
			const model = group !== undefined && Array.isArray(group.models)
				? group.models.find((entry) => entry.id === current.model)
				: undefined;
			if (model === undefined) {
				// A saved selection kept out of the catalog is not the same thing as a
				// model without reasoning levels; say so instead of offering a fake note.
				const unavailable = state.status === 'ready' || state.status === 'error' || state.routable === false;
				return {
					...empty,
					status: unavailable ? 'unavailable' : 'loading',
					mode: unavailable ? 'unavailable' : 'loading',
					modelName: current.model,
					current,
				};
			}
			const reasoning = model.reasoning;
			const efforts = reasoning !== undefined && Array.isArray(reasoning.efforts) ? reasoning.efforts : [];
			const defaultEffort = reasoning !== undefined ? reasoning.defaultEffort : undefined;
			// No declared default + advertised levels = the provider-default choice.
			const providerDefault = efforts.length > 0 && defaultEffort === undefined;
			const stopOf = (entry) => ({
				id: entry.id,
				name: entry.name,
				description: entry.description,
				providerDefault: false,
			});
			const stops = providerDefault
				? [{ id: undefined, name: undefined, description: undefined, providerDefault: true }, ...efforts.map(stopOf)]
				: efforts.map(stopOf);
			let index = 0;
			if (providerDefault) {
				const found = current.reasoningEffort === undefined
					? -1
					: efforts.findIndex((entry) => entry.id === current.reasoningEffort);
				index = found < 0 ? 0 : found + 1;
			} else {
				const effective = current.reasoningEffort === undefined ? defaultEffort : current.reasoningEffort;
				let found = stops.findIndex((entry) => entry.id === effective);
				if (found < 0) found = stops.findIndex((entry) => entry.id === defaultEffort);
				index = found < 0 ? 0 : found;
			}
			const defaultIndex = defaultEffort === undefined ? -1 : stops.findIndex((entry) => entry.id === defaultEffort);
			return {
				status: 'ready',
				mode: stops.length > 1 ? 'levels' : stops.length === 1 ? 'single' : 'no-levels',
				modelName: typeof model.name === 'string' ? model.name : current.model,
				providerName: typeof group.name === 'string' ? group.name : current.provider,
				stops,
				index,
				defaultIndex,
				current,
				supported: stops.length > 1,
			};
		}

		/* =========================================================================
		 * 6. Small display pieces
		 * ========================================================================= */

		/**
		 * One line of the blur-morph label. Mounts hidden, then flips to active on
		 * the next pair of frames so the CSS transition actually runs.
		 */
		function MorphItem(props) {
			const leaving = props.leaving === true;
			const [settled, setSettled] = useState(leaving);
			useEffect(() => {
				if (leaving) return undefined;
				// The entrance is a CSS animation (so a starved frame budget can never
				// leave the label invisible); the timer only retires the animation class.
				const timer = setTimeout(() => setSettled(true), 280);
				return () => clearTimeout(timer);
			}, [leaving]);
			const phase = leaving ? 'leaving' : settled ? 'active' : 'entering';
			return h('span', { className: 'tb_morphItem', 'data-state': phase }, props.text);
		}

		/**
		 * Blur-morph value label: the outgoing text blurs up, the incoming one
		 * blurs in from below, mirroring the reference animation.
		 */
		function MorphLabel(props) {
			const text = props.text === undefined || props.text === null ? '' : String(props.text);
			const [pair, setPair] = useState(() => ({ current: text, previous: null }));
			const last = useRef(text);
			useEffect(() => {
				if (text === last.current) return undefined;
				const previous = last.current;
				last.current = text;
				setPair({ current: text, previous });
				const timer = setTimeout(() => {
					setPair((now) => (now.current === text ? { current: now.current, previous: null } : now));
				}, 340);
				return () => clearTimeout(timer);
			}, [text]);
			return h('span', { className: 'tb_morph' },
				pair.previous === null ? null : h(MorphItem, { key: 'prev', text: pair.previous, leaving: true }),
				h(MorphItem, { key: pair.current, text: pair.current }),
			);
		}

		/* =========================================================================
		 * 7. The segmented effort slider
		 * ========================================================================= */

		/**
		 * Recessed segmented track + canvas engine + draggable brain thumb.
		 *
		 * The component keeps its own drag preview locally (`dragIndex`) and
		 * reports it upward so the header label follows the thumb before the
		 * selection round-trips. Key repeats stage locally and commit once the
		 * user stops moving, so a held arrow key cannot flood the Host with
		 * selections. Everything that must survive an async Host selection
		 * lives in the parent; this component only renders and calls back.
		 *
		 * @param props - stops, committed index, callbacks, copy.
		 */
		function EffortSlider(props) {
			const { t, stops, index, committedIndex, onPreview, onCommit } = props;
			const count = stops.length;
			const maxIndex = Math.max(0, count - 1);
			const disabled = maxIndex <= 0;

			const stageRef = useRef(null);
			const trackRef = useRef(null);
			const trackCanvasRef = useRef(null);
			const fxCanvasRef = useRef(null);
			const thumbRef = useRef(null);
			const thumbInnerRef = useRef(null);
			const brainRef = useRef({});
			const gradientIdRef = useRef(null);
			if (gradientIdRef.current === null) gradientIdRef.current = 'tbBrainGrad' + Math.round(Math.random() * 1e6);

			const metricsRef = useRef({ w: 300, h: 28, pad: 14, usable: 272, stageW: 300, stageH: 38 });
			const paletteRef = useRef(null);
			const animRef = useRef({ targetT: 0, visualT: 0, dragging: false, drawnT: -1 });
			const dragRef = useRef(null);
			const keyTimerRef = useRef(0);
			const keyTargetRef = useRef(null);
			const maxIndexRef = useRef(maxIndex);
			maxIndexRef.current = maxIndex;

			const [metrics, setMetrics] = useState({ w: 300, h: 28, pad: 14, usable: 272 });
			const [dragIndex, setDragIndex] = useState(null);
			const [dragging, setDragging] = useState(false);

			/** Normalized position of one stop. */
			const tOf = useCallback((value) => (maxIndex <= 0 ? 0 : clamp01(value / maxIndex)), [maxIndex]);
			/** Display name: the provider-default stop has no catalog name. */
			const labelOf = useCallback((stop) => {
				if (stop === undefined) return '';
				if (stop.providerDefault === true) return t('providerDefault');
				return typeof stop.name === 'string' && stop.name.length > 0 ? stop.name : String(stop.id);
			}, [t]);

			const shown = dragIndex === null ? index : dragIndex;
			const activeStop = stops[shown];

			/* ---------- animation engine (one mount-scoped loop) ---------- */

			useEffect(() => {
				const stage = stageRef.current;
				const track = trackRef.current;
				const trackCanvas = trackCanvasRef.current;
				const fxCanvas = fxCanvasRef.current;
				if (stage === null || track === null || trackCanvas === null || fxCanvas === null) return undefined;

				let alive = true;
				let raf = 0;
				const reduced = typeof window.matchMedia === 'function'
					&& window.matchMedia('(prefers-reduced-motion: reduce)').matches;

				const readPalette = () => {
					const card = stage.closest('.tb_card');
					const computed = getComputedStyle(card === null ? stage : card);
					const read = (name, fallback) => {
						const value = computed.getPropertyValue(name).trim();
						return value.length > 0 ? value : fallback;
					};
					const dark = document.body.hasAttribute('data-ds-dark-theme');
					// The whole fill is derived from the product accent, so the track
					// reads as DeepSeek blue in every theme and follows a theme override.
					const blue = parseColor(read('--tb-accent', '#4d6bfe')) ?? [77, 107, 254];
					paletteRef.current = {
						dark,
						fill1: mixRgb(blue, dark ? [16, 24, 74] : [30, 44, 132], dark ? 0.3 : 0.42),
						fill2: blue,
						fill3: mixRgb(blue, dark ? [176, 210, 255] : [190, 216, 255], dark ? 0.55 : 0.42),
					};
				};

				const measure = () => {
					const width = Math.max(1, track.clientWidth);
					const height = Math.max(1, track.clientHeight);
					const pad = Math.min(14, width * 0.06);
					const next = {
						w: width,
						h: height,
						pad,
						usable: Math.max(1, width - pad * 2),
						stageW: Math.max(1, stage.clientWidth),
						stageH: Math.max(1, stage.clientHeight),
					};
					const previous = metricsRef.current;
					metricsRef.current = next;
					if (previous.w !== next.w || previous.h !== next.h || Math.abs(previous.pad - next.pad) > 0.01) {
						setMetrics({ w: next.w, h: next.h, pad: next.pad, usable: next.usable });
					}
				};

				const sizeCanvases = () => {
					const dpr = Math.min(window.devicePixelRatio || 1, 2);
					const { w, h, stageW, stageH } = metricsRef.current;
					const trackW = Math.max(1, Math.round(w * dpr));
					const trackH = Math.max(1, Math.round(h * dpr));
					if (trackCanvas.width !== trackW) trackCanvas.width = trackW;
					if (trackCanvas.height !== trackH) trackCanvas.height = trackH;
					const fxW = Math.max(1, Math.round((stageW + FX_PAD * 2) * dpr));
					const fxH = Math.max(1, Math.round((stageH + FX_PAD * 2) * dpr));
					if (fxCanvas.width !== fxW) fxCanvas.width = fxW;
					if (fxCanvas.height !== fxH) fxCanvas.height = fxH;
				};

				const drawTrack = (t, now) => {
					const context = trackCanvas.getContext('2d');
					if (context === null) return;
					const { w, h, pad, usable } = metricsRef.current;
					const palette = paletteRef.current;
					if (palette === null) return;
					const dpr = trackCanvas.width / Math.max(1, w);
					context.setTransform(dpr, 0, 0, dpr, 0, 0);
					context.clearRect(0, 0, w, h);
					const thumbX = pad + t * usable;
					if (thumbX <= 0.5) return;

					// 1) Brand-blue fill: solid DeepSeek blue growing into a lighter edge.
					const fill = context.createLinearGradient(0, 0, thumbX, 0);
					fill.addColorStop(0, rgba(palette.fill1, 0.32 + t * 0.28));
					fill.addColorStop(0.5, rgba(palette.fill2, 0.58 + t * 0.26));
					fill.addColorStop(1, rgba(palette.fill3, 0.86 + t * 0.12));
					context.fillStyle = fill;
					context.fillRect(0, 0, thumbX, h);
					context.fillStyle = rgba(palette.fill3, 0.92);
					context.fillRect(Math.max(0, thumbX - 1.4), 0, 1.4, h);

					// 2) Pixel mosaic shimmer, only once the effort is high enough.
					const mosaic = clamp01((t - 0.55) / 0.3);
					if (mosaic < 0.01) return;
					const cell = 4.2;
					const gap = 1.4;
					const pitch = cell + gap;
					const rows = MOSAIC_ROWS;
					const yOffset = (h - (rows * pitch - gap)) * 0.5;
					const columns = Math.ceil(thumbX / pitch);
					const time = now * 0.001;
					for (let seedIndex = 0; seedIndex < CELL_SEEDS.length; seedIndex += 1) {
						const seed = CELL_SEEDS[seedIndex];
						if (seed.c >= columns) continue;
						const x = 2 + seed.c * pitch;
						if (x > thumbX - 2) continue;
						const progress = clamp01(x / Math.max(1, thumbX));
						const density = Math.pow(progress, 1.6);
						const twinkle = 0.5 + 0.5 * Math.sin(time * seed.speed + seed.phase);
						if (seed.threshold > density * 0.92 + twinkle * 0.28) continue;
						const y = yOffset + seed.r * pitch;
						const paletteIndex = Math.min(
							PIXEL_PALETTE.length - 1,
							Math.floor(((seed.hueRoll + progress * 0.45 + twinkle * 0.22) % 1) * PIXEL_PALETTE.length),
						);
						const color = PIXEL_PALETTE[paletteIndex];
						const alpha = clamp01((0.16 + density * 0.7) * (0.4 + twinkle * 0.7) * mosaic);
						context.fillStyle = 'rgba(' + color[0] + ', ' + color[1] + ', ' + color[2] + ', ' + alpha.toFixed(3) + ')';
						context.fillRect(x, y, cell, cell);
					}
				};

				const drawFx = (t, now) => {
					const context = fxCanvas.getContext('2d');
					if (context === null) return;
					const { stageW, stageH, pad, usable } = metricsRef.current;
					const palette = paletteRef.current;
					if (palette === null) return;
					const dpr = fxCanvas.width / Math.max(1, stageW + FX_PAD * 2);
					context.setTransform(dpr, 0, 0, dpr, 0, 0);
					const width = stageW + FX_PAD * 2;
					const height = stageH + FX_PAD * 2;
					context.clearRect(0, 0, width, height);

					const thumbX = pad + t * usable;
					const cx = FX_PAD + thumbX;
					const cy = FX_PAD + stageH / 2;
					const glow = clamp01((t - 0.58) / 0.24);
					const galaxy = clamp01((t - 0.88) / 0.12);
					const time = now * 0.001;
					// Light surfaces wash out under a big halo, so it stays lower there.
					const strength = palette.dark ? 1 : 0.66;

					if (glow > 0.01) {
						const radius = 24 + glow * 12 + Math.sin(time * 2.4) * 2.5;
						const halo = context.createRadialGradient(cx, cy, 3, cx, cy, radius);
						if (galaxy > 0.2) {
							halo.addColorStop(0, 'rgba(186, 230, 253, ' + (0.4 * glow * strength).toFixed(3) + ')');
							halo.addColorStop(0.45, 'rgba(109, 134, 255, ' + (0.28 * glow * strength).toFixed(3) + ')');
							halo.addColorStop(1, 'rgba(77, 107, 254, 0)');
						} else {
							halo.addColorStop(0, 'rgba(206, 219, 255, ' + (0.38 * glow * strength).toFixed(3) + ')');
							halo.addColorStop(0.5, 'rgba(109, 134, 255, ' + (0.22 * glow * strength).toFixed(3) + ')');
							halo.addColorStop(1, 'rgba(77, 107, 254, 0)');
						}
						context.fillStyle = halo;
						context.beginPath();
						context.arc(cx, cy, radius, 0, Math.PI * 2);
						context.fill();

						for (let particleIndex = 0; particleIndex < PARTICLES.length; particleIndex += 1) {
							const particle = PARTICLES[particleIndex];
							const cycle = (time * particle.speed + particle.phase) % 1;
							const radiusNow = 12 + cycle * (21 + galaxy * 12);
							const px = cx + Math.cos(particle.angle + time * 0.25) * radiusNow;
							const py = cy + Math.sin(particle.angle + time * 0.25) * radiusNow;
							const alpha = Math.sin(cycle * Math.PI) * glow * 0.85;
							if (alpha <= 0.02) continue;
							context.globalAlpha = alpha;
							context.fillStyle = 'rgb(' + particle.color + ')';
							context.beginPath();
							context.arc(px, py, particle.size * (0.7 + 0.3 * galaxy), 0, Math.PI * 2);
							context.fill();
						}
						context.globalAlpha = 1;
					}

					if (galaxy > 0.02) {
						for (let rayIndex = 0; rayIndex < RAYS.length; rayIndex += 1) {
							const ray = RAYS[rayIndex];
							const angle = ray.baseAngle + Math.sin(time * 0.6 + ray.phase) * 0.03;
							const pulse = 0.65 + 0.35 * Math.sin(time * 2.8 + ray.phase);
							for (let dot = 0; dot < ray.dots; dot += 1) {
								const frac = (dot + 1) / ray.dots;
								const distance = 15 + frac * ray.length * (0.85 + 0.15 * galaxy);
								const rx = cx + Math.cos(angle) * distance;
								const ry = cy + Math.sin(angle) * distance;
								const alpha = (1 - frac * 0.82) * pulse * galaxy * 0.85 * strength;
								const radius = lerp(1.35, 0.55, frac);
								context.fillStyle = 'rgba(' + ray.color + ', ' + alpha.toFixed(3) + ')';
								context.beginPath();
								context.arc(rx, ry, radius, 0, Math.PI * 2);
								context.fill();
							}
						}
					}
				};

				const applyBrain = (t) => {
					const refs = brainRef.current;
					const tint = brainPalette(t);
					if (refs.s1 !== undefined && refs.s1 !== null) refs.s1.setAttribute('stop-color', tint.c1);
					if (refs.s2 !== undefined && refs.s2 !== null) refs.s2.setAttribute('stop-color', tint.c2);
					if (refs.s3 !== undefined && refs.s3 !== null) refs.s3.setAttribute('stop-color', tint.c3);
					if (refs.outline !== undefined && refs.outline !== null) {
						refs.outline.setAttribute('stroke', tint.outline);
						refs.outline.setAttribute('fill', tint.outline);
					}
					if (refs.folds !== undefined && refs.folds !== null) refs.folds.setAttribute('stroke', tint.folds);
					if (thumbInnerRef.current !== null) thumbInnerRef.current.style.filter = tint.glow;
				};

				const draw = (now) => {
					const anim = animRef.current;
					const t = clamp01(anim.visualT);
					const { pad, usable } = metricsRef.current;
					if (thumbRef.current !== null) thumbRef.current.style.left = (pad + t * usable).toFixed(2) + 'px';
					applyBrain(t);
					drawTrack(t, now);
					drawFx(t, now);
					anim.drawnT = t;
				};

				const sync = () => {
					measure();
					sizeCanvases();
					readPalette();
					animRef.current.drawnT = -1;
				};

				sync();

				const onResize = () => { sync(); };
				const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(onResize) : null;
				if (resizeObserver !== null) {
					resizeObserver.observe(stage);
					resizeObserver.observe(track);
				}
				window.addEventListener('resize', onResize);

				const attributeObserver = typeof MutationObserver === 'function' ? new MutationObserver((records) => {
					if (records.some((record) => record.attributeName === 'data-ds-dark-theme')) {
						readPalette();
						animRef.current.drawnT = -1;
					}
				}) : null;
				if (attributeObserver !== null) {
					attributeObserver.observe(document.body, { attributes: true, attributeFilter: ['data-ds-dark-theme'] });
				}

				const loop = (now) => {
					if (!alive) return;
					const anim = animRef.current;
					const target = anim.targetT;
					if (reduced) {
						anim.visualT = target;
					} else {
						const diff = target - anim.visualT;
						if (Math.abs(diff) > 0.0004) {
							anim.visualT += diff * (anim.dragging ? 0.42 : 0.22);
							if (Math.abs(target - anim.visualT) < 0.0008) anim.visualT = target;
						} else {
							anim.visualT = target;
						}
					}
					// Below the mosaic threshold nothing animates once settled; the
					// loop keeps running so a later change (or a theme switch, which
					// resets drawnT) still repaints immediately.
					const settled = anim.visualT === target && !anim.dragging;
					const animating = !settled || anim.visualT > 0.55;
					if (!reduced && !animating && anim.drawnT === anim.visualT) {
						raf = requestAnimationFrame(loop);
						return;
					}
					if (!reduced || anim.drawnT !== anim.visualT) draw(now);
					raf = requestAnimationFrame(loop);
				};
				raf = requestAnimationFrame(loop);

				return () => {
					alive = false;
					cancelAnimationFrame(raf);
					window.removeEventListener('resize', onResize);
					if (resizeObserver !== null) resizeObserver.disconnect();
					if (attributeObserver !== null) attributeObserver.disconnect();
				};
			}, []);

			/* ---------- follow the committed index ---------- */

			useEffect(() => {
				animRef.current.targetT = tOf(index);
			}, [index, tOf]);

			/* ---------- pointer + keyboard ---------- */

			const indexFromClientX = useCallback((clientX) => {
				const track = trackRef.current;
				if (track === null) return 0;
				const rect = track.getBoundingClientRect();
				const { pad, usable } = metricsRef.current;
				const raw = (clientX - rect.left - pad) / Math.max(1, usable);
				return Math.round(clamp01(raw) * maxIndexRef.current);
			}, []);

			const startDrag = useCallback((event) => {
				if (disabled) return;
				if (event.button !== undefined && event.button !== 0) return;
				event.preventDefault();
				animRef.current.dragging = true;
				setDragging(true);
				const next = indexFromClientX(event.clientX);
				animRef.current.targetT = tOf(next);
				dragRef.current = next;
				setDragIndex(next);
				onPreview(next);
				try {
					event.currentTarget.setPointerCapture(event.pointerId);
				} catch (error) {
					/* capture is an optimization; the handlers still work */
				}
			}, [disabled, indexFromClientX, onPreview, tOf]);

			const moveDrag = useCallback((event) => {
				if (!animRef.current.dragging) return;
				const next = indexFromClientX(event.clientX);
				if (dragRef.current === next) return;
				dragRef.current = next;
				setDragIndex(next);
				onPreview(next);
				animRef.current.targetT = tOf(next);
			}, [indexFromClientX, onPreview, tOf]);

			const endDrag = useCallback((cancelled) => {
				if (!animRef.current.dragging) return;
				animRef.current.dragging = false;
				setDragging(false);
				const finalIndex = dragRef.current;
				dragRef.current = null;
				setDragIndex(null);
				onPreview(null);
				// Compare against the CONFIRMED index: `index` is the preview-inclusive
				// display value, so comparing it here would always look unchanged.
				if (!cancelled && finalIndex !== null && finalIndex !== committedIndex) onCommit(finalIndex);
			}, [committedIndex, onCommit, onPreview]);

			// Key repeats stage locally; the trailing commit keeps one gesture to one
			// selection instead of one per repeat.
			const flushKeyCommit = useCallback(() => {
				keyTimerRef.current = 0;
				const target = keyTargetRef.current;
				keyTargetRef.current = null;
				if (target === null || target === committedIndex) {
					onPreview(null);
					return;
				}
				onCommit(target);
				onPreview(null);
			}, [committedIndex, onCommit, onPreview]);

			const onKeyDown = useCallback((event) => {
				if (disabled) return;
				const current = keyTargetRef.current !== null ? keyTargetRef.current : dragIndex === null ? index : dragIndex;
				let next = null;
				if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = Math.min(maxIndex, current + 1);
				else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = Math.max(0, current - 1);
				else if (event.key === 'Home') next = 0;
				else if (event.key === 'End') next = maxIndex;
				if (next === null) return;
				event.preventDefault();
				if (next === current) return;
				keyTargetRef.current = next;
				onPreview(next);
				window.clearTimeout(keyTimerRef.current);
				keyTimerRef.current = window.setTimeout(flushKeyCommit, 180);
			}, [disabled, dragIndex, flushKeyCommit, index, maxIndex, onPreview]);

			useEffect(() => () => { window.clearTimeout(keyTimerRef.current); }, []);

			/* ---------- rendering ---------- */

			const markerItems = useMemo(() => {
				const width = Math.max(1, metrics.w);
				return stops.map((stop, stopIndex) => {
					const position = (metrics.pad + tOf(stopIndex) * metrics.usable) / width * 100;
					return h('span', {
						key: 'marker-' + String(stop.id === undefined ? 'default' : stop.id),
						className: 'tb_marker',
						'data-default': stopIndex === props.defaultIndex ? 'true' : 'false',
						'data-passed': stopIndex <= shown ? 'true' : 'false',
						style: { left: position + '%' },
					});
				});
			}, [metrics, props.defaultIndex, shown, stops, tOf]);

			// Long effort lists (a pi-ai model can advertise seven levels plus the
			// provider default) would collide, so only the reached stop keeps a
			// caption; the header already carries the value.
			const tickItems = useMemo(() => {
				const width = Math.max(1, metrics.w);
				const crowded = stops.length > 5;
				const indexes = crowded ? (stops.length === 0 ? [] : [shown]) : stops.map((stop, stopIndex) => stopIndex);
				return indexes.map((stopIndex) => {
					const stop = stops[stopIndex];
					const position = (metrics.pad + tOf(stopIndex) * metrics.usable) / width * 100;
					let alignment = 'translateX(-50%)';
					if (!crowded) {
						if (stopIndex === 0) alignment = 'none';
						else if (stopIndex === stops.length - 1) alignment = 'translateX(-100%)';
					} else if (position < 12) alignment = 'none';
					else if (position > 88) alignment = 'translateX(-100%)';
					return h('span', {
						key: 'tick-' + String(stop.id === undefined ? 'default' : stop.id),
						className: 'tb_tick',
						'data-active': stopIndex === shown ? 'true' : 'false',
						style: { left: position + '%', transform: alignment },
					},
						labelOf(stop),
						// The tall marker means "the model's declared default"; label it
						// where it is instead of spending a second text line on it.
						stopIndex === props.defaultIndex ? h('span', { className: 'tb_tickFlag' }, t('defaults')) : null,
					);
				});
			}, [labelOf, metrics, props.defaultIndex, shown, stops, t, tOf]);

			return h('div', { className: 'tb_sliderBlock' },
				h('div', {
					ref: stageRef,
					className: 'tb_slider',
					role: 'slider',
					tabIndex: disabled ? -1 : 0,
					'aria-label': t('aria'),
					'aria-valuemin': '0',
					'aria-valuemax': String(maxIndex),
					'aria-valuenow': String(shown),
					'aria-valuetext': labelOf(activeStop),
					'aria-disabled': disabled ? 'true' : undefined,
					'data-dragging': dragging ? 'true' : 'false',
					onPointerDown: startDrag,
					onPointerMove: moveDrag,
					onPointerUp: () => endDrag(false),
					onPointerCancel: () => endDrag(true),
					onKeyDown,
				},
					h('canvas', { ref: fxCanvasRef, className: 'tb_fx', 'aria-hidden': 'true' }),
					h('div', { ref: trackRef, className: 'tb_track', 'aria-hidden': 'true' },
						h('canvas', { ref: trackCanvasRef, className: 'tb_trackCanvas' }),
						h('div', { className: 'tb_markers' }, markerItems),
					),
					h('div', { ref: thumbRef, className: 'tb_thumb', 'aria-hidden': 'true' },
						h('div', { ref: thumbInnerRef, className: 'tb_thumbInner' },
							h(BrainThumbArt, { gradientId: gradientIdRef.current, refs: brainRef.current }),
						),
					),
				),
				h('div', { className: 'tb_ticks', 'aria-hidden': 'true' }, tickItems),
			);
		}

		/* =========================================================================
		 * 8. The anchored card
		 * ========================================================================= */

		/**
		 * The popover: header with the morphing level name, the model context,
		 * the slider, and the level description. It owns the optimistic index so
		 * the UI moves on the same frame the user acts, then reconciles with the
		 * shared directory snapshot (and surfaces a failed selection instead of
		 * silently snapping back).
		 *
		 * @param props - copy, projected model info, anchor rect, close/select.
		 */
		function EffortPopover(props) {
			const { t, info, anchor, anchorRef, onClose, select, error } = props;
			const cardRef = useRef(null);
			const [optimistic, setOptimistic] = useState(null);
			const [preview, setPreview] = useState(null);
			const settleTimer = useRef(0);
			const stops = info.stops;
			const index = info.index;

			const labelOf = useCallback((stop) => {
				if (stop === undefined) return '';
				if (stop.providerDefault === true) return t('providerDefault');
				return typeof stop.name === 'string' && stop.name.length > 0 ? stop.name : String(stop.id);
			}, [t]);

			// A store-driven change settles whatever we predicted locally.
			useEffect(() => {
				setOptimistic(null);
				window.clearTimeout(settleTimer.current);
			}, [index]);

			// A refused selection clears the prediction at once; the message is shown
			// from the store's own error text.
			useEffect(() => {
				if (error === undefined || error === null || error === '') return;
				setOptimistic(null);
				window.clearTimeout(settleTimer.current);
			}, [error]);

			useEffect(() => () => { window.clearTimeout(settleTimer.current); }, []);

			const commit = useCallback((nextIndex) => {
				const stop = stops[nextIndex];
				const current = info.current;
				if (stop === undefined || current === null) return;
				if (nextIndex === info.index) return;
				setOptimistic(nextIndex);
				window.clearTimeout(settleTimer.current);
				settleTimer.current = window.setTimeout(() => setOptimistic(null), 1800);
				const selection = { provider: current.provider, model: current.model };
				// The provider-default stop must OMIT the field, not send a level.
				if (stop.id !== undefined) selection.reasoningEffort = stop.id;
				try {
					const outcome = select(selection);
					if (outcome !== undefined && outcome !== null && typeof outcome.catch === 'function') outcome.catch(() => {});
				} catch (selectionError) {
					setOptimistic(null);
				}
			}, [info, select, stops]);

			// Dismiss on outside press / Escape; keep the trigger's own click working.
			useEffect(() => {
				const onPointerDown = (event) => {
					const card = cardRef.current;
					const target = event.target;
					if (card !== null && target instanceof Node && card.contains(target)) return;
					const trigger = anchorRef !== undefined && anchorRef !== null ? anchorRef.current : null;
					if (trigger !== null && target instanceof Node && trigger.contains(target)) return;
					// Do not pull focus back: the user is clicking somewhere else on purpose.
					onClose(false);
				};
				const onKeyDown = (event) => {
					if (event.key !== 'Escape') return;
					event.preventDefault();
					event.stopPropagation();
					onClose(true);
				};
				document.addEventListener('pointerdown', onPointerDown, true);
				document.addEventListener('keydown', onKeyDown, true);
				return () => {
					document.removeEventListener('pointerdown', onPointerDown, true);
					document.removeEventListener('keydown', onKeyDown, true);
				};
			}, [anchorRef, onClose]);

			// Move focus into the card so the keyboard reaches the slider at once.
			useEffect(() => {
				const frame = requestAnimationFrame(() => {
					const slider = cardRef.current === null ? null : cardRef.current.querySelector('.tb_slider');
					if (slider instanceof HTMLElement) slider.focus();
				});
				return () => cancelAnimationFrame(frame);
			}, []);

			const displayIndex = preview !== null ? preview : optimistic !== null ? optimistic : index;
			const safeIndex = stops.length === 0 ? 0 : Math.max(0, Math.min(displayIndex, stops.length - 1));
			const activeStop = stops[safeIndex];
			const level = stops.length <= 1 ? 0 : safeIndex / (stops.length - 1);

			const cardWidth = Math.min(336, Math.max(240, window.innerWidth - 24));
			const left = Math.max(12, Math.min(anchor.left + anchor.width / 2 - cardWidth / 2, window.innerWidth - cardWidth - 12));
			const bottom = Math.max(12, window.innerHeight - anchor.top + 10);
			const tier = activeStop !== undefined && activeStop.providerDefault === true
				? 'normal'
				: level > 0.9 ? 'galaxy' : level > 0.6 ? 'max' : 'normal';

			let body;
			if (info.mode === 'levels') {
				const described = activeStop !== undefined && typeof activeStop.description === 'string'
					? activeStop.description.trim()
					: '';
				const description = activeStop !== undefined && activeStop.providerDefault === true
					? t('providerDefaultHint')
					: described.length > 0 ? described : t('hint');
				body = h(Fragment, null,
					h(EffortSlider, {
						t,
						stops,
						index: safeIndex,
						committedIndex: index,
						defaultIndex: info.defaultIndex,
						onPreview: setPreview,
						onCommit: commit,
					}),
					h('div', { className: 'tb_foot' },
						h('div', { className: 'tb_desc' },
							h('span', { className: 'tb_descText' }, description),
						),
						error !== undefined && error !== null && error !== ''
							? h('div', { className: 'tb_error', role: 'status' }, t('error', { message: error }))
							: null,
					),
				);
			} else if (info.mode === 'single') {
				body = h('div', { className: 'tb_empty' }, t('singleLevel'));
			} else if (info.mode === 'no-levels') {
				body = h('div', { className: 'tb_empty' }, t('noLevels'));
			} else if (info.mode === 'error' || info.mode === 'unavailable') {
				body = h('div', { className: 'tb_empty' }, t('unavailable'));
			} else {
				body = h('div', { className: 'tb_empty' }, t('loading'));
			}

			return h('div', {
				ref: cardRef,
				className: 'tb_card',
				role: 'dialog',
				'aria-modal': 'false',
				'aria-label': t('title'),
				'data-tier': tier,
				style: { left: left + 'px', bottom: bottom + 'px' },
			},
				h('div', { className: 'tb_head' },
					h('span', { className: 'tb_kicker' }, t('title')),
					h(MorphLabel, { text: activeStop !== undefined ? labelOf(activeStop) : '' }),
					h('span', { className: 'tb_headSpacer' }),
					h('button', {
						type: 'button',
						className: 'tb_close',
						onClick: () => onClose(true),
						title: t('close'),
						'aria-label': t('close'),
					}, h(CloseIcon)),
				),
				h('div', { className: 'tb_model' },
					h('span', { className: 'tb_modelText' }, info.modelName.length > 0 ? info.modelName : t('loading')),
					stops.length > 1 ? h('span', { className: 'tb_chip' }, t('levels', { count: stops.length })) : null,
				),
				body,
			);
		}

		/* =========================================================================
		 * 9. The composer seat
		 * ========================================================================= */

		/**
		 * Composer seat: brain button plus its portal card. It resolves nothing
		 * itself — the registration injects the session's shared directory store
		 * and select call, so this component stays a pure view of that store.
		 *
		 * @param props - injected face + locale seat.
		 */
		function ThinkingBrain(props) {
			const { t, useModelState, select, load } = props;
			const state = useModelState((snapshot) => snapshot);
			const [open, setOpen] = useState(false);
			const [anchor, setAnchor] = useState(null);
			const seatRef = useRef(null);
			const info = useMemo(() => deriveModelInfo(state), [state]);
			const error = state === undefined || state === null || state.error === undefined ? null : state.error;

			// The model menu owns the catalog load; ask once anyway so a seat
			// rendered before that menu still resolves its own data.
			useEffect(() => {
				if (typeof load !== 'function') return;
				try {
					const outcome = load();
					if (outcome !== undefined && outcome !== null && typeof outcome.catch === 'function') outcome.catch(() => {});
				} catch (loadError) {
					/* unavailable sessions surface through the store instead */
				}
			}, [load]);

			const readAnchor = useCallback(() => {
				const element = seatRef.current;
				if (element === null || element.isConnected === false) return null;
				const rect = element.getBoundingClientRect();
				// A hidden composer collapses the trigger; keep the card from jumping.
				if (rect.width <= 0 && rect.height <= 0) return null;
				return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
			}, []);

			const close = useCallback((restoreFocus = true) => {
				setOpen(false);
				if (restoreFocus !== true) return;
				const element = seatRef.current;
				if (element !== null) requestAnimationFrame(() => element.focus());
			}, []);

			// The composer can grow or the card move while the popover is open;
			// poll the trigger's own rect so the card keeps hugging it.
			useEffect(() => {
				if (!open) return undefined;
				let timer = 0;
				let last = '';
				setAnchor(readAnchor());
				const tick = () => {
					const next = readAnchor();
					if (next === null) {
						close(false);
						return;
					}
					const key = Math.round(next.left * 2) + ':' + Math.round(next.top * 2) + ':' + Math.round(next.width * 2);
					if (key !== last) {
						last = key;
						setAnchor(next);
					}
					timer = window.setTimeout(tick, 180);
				};
				timer = window.setTimeout(tick, 180);
				const onResize = () => {
					const next = readAnchor();
					if (next === null) close(false);
					else setAnchor(next);
				};
				window.addEventListener('resize', onResize);
				return () => {
					window.clearTimeout(timer);
					window.removeEventListener('resize', onResize);
				};
			}, [close, open, readAnchor]);

			return h(Fragment, null,
				h('button', {
					ref: seatRef,
					type: 'button',
					className: 'tb_seat',
					'data-open': open ? 'true' : 'false',
					'aria-label': t('seatAria'),
					'aria-haspopup': 'dialog',
					'aria-expanded': open ? 'true' : 'false',
					title: t('seat'),
					onClick: () => { setOpen((value) => !value); },
				}, h(SeatBrainIcon)),
				open && anchor !== null
					? createPortal(
						h(EffortPopover, {
							t,
							info,
							anchor,
							anchorRef: seatRef,
							onClose: close,
							select,
							error,
						}),
						document.body,
					)
					: null,
			);
		}

		/* =========================================================================
		 * 10. Registration
		 * ========================================================================= */

		const inject = ['slots', 'locale'];

		/**
		 * @param ctx - Client cordis context.
		 */
		function apply(ctx) {
			ctx.effect(() => installStyles(), 'thinking-brain: stylesheet');
			ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'thinking-brain: dictionaries');

			// The seat rides on the model-selection service: without it there is no
			// shared directory to control, so the whole seat stays absent instead of
			// rendering a control that cannot work.
			ctx.inject(['slots', 'modelDirectories'], (scope) => {
				const seats = scope.slots;
				const directories = scope.modelDirectories;
				seats.inject('conversation.input.right', () => seats.register({
					name: 'conversation.input.right',
					id: 'thinking-brain',
					order: 40,
					locale: NS,
					inject: (sessionId) => {
						try {
							const directory = directories.directoryFor(sessionId);
							return {
								hooks: { modelState: directory.store },
								load: () => directory.load(),
								select: (selection) => directory.select(selection),
							};
						} catch (error) {
							return { hooks: { modelState: EMPTY_OBSERVABLE } };
						}
					},
				}, ThinkingBrain));
			});
		}

		exports.apply = apply;
		exports.inject = inject;
		exports.ThinkingBrain = ThinkingBrain;
		return module.exports;
	},
});

  // ==========================================================================
  // dsh-toolkit 的合并入口：物化四个 feature，再逐个等待各自的服务依赖并启动
  // ==========================================================================
  window.__ModuleLoader__.load({
    id: 'dsh-toolkit',
    factory: (require) => {
      const module = { exports: {} }
      const exports = module.exports

      // 每个 feature 的 exports：{ apply, inject, … }
      const built = {}
      for (const definition of __features) built[definition.id] = definition.factory(require)

      const features = [
        { name: 'token-board', built: built['dsh-token-board'], deps: ["slots","layout"] },
        { name: 'usage-summary', built: built['dsh-usage-summary'], deps: ["slots"] },
        { name: 'cordis-set', built: built['dsh-cordis-set'], deps: ["slots"] },
        { name: 'thinking-brain', built: built['dsh-plugin-thinking-brain'], deps: ["slots","locale"] },
      ]

      const report = (level, message) => {
        try {
          const target = typeof console !== 'undefined' ? console : undefined
          target?.[level]?.(message)
        } catch {}
      }

      exports.apply = (ctx) => {
        for (const feature of features) {
          const run = (scope) => {
            try {
              feature.built.apply(scope)
            } catch (error) {
              report('error', '[dsh-toolkit] ' + feature.name + ' failed to apply: ' + (error instanceof Error ? (error.stack || error.message) : String(error)))
            }
          }
          // 每个 feature 自己等依赖：缺一个服务只跳过该功能，不拖垮整个插件。
          if (typeof ctx.inject === 'function') ctx.inject(feature.deps, run)
          else run(ctx)
        }
      }

      // 不在这里声明必需服务：各 feature 通过 ctx.inject(自己的依赖) 各自等待。
      exports.inject = []

      return module.exports
    },
  })
})()
