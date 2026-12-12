const chatList = document.getElementById("chatList");
const msgInput = document.getElementById("msgInput");
const sendBtn = document.getElementById("sendBtn");
const matchResult = document.getElementById("matchResult");
const confirmBtn = document.getElementById("confirmBtn");
const statusBadge = document.getElementById("statusBadge");
const candidateTypeSelect = document.getElementById("candidateType");
const roundSelect = document.getElementById("roundSelect");
const interviewerSelect = document.getElementById("interviewerSelect");
const auditCard = document.getElementById("auditCard");
const auditTag = document.getElementById("auditTag");
const auditBody = document.getElementById("auditBody");

const engineModeSelect = document.getElementById("engineMode");
const kimiKeyInput = document.getElementById("kimiKeyInput");
const engineStatusTag = document.getElementById("engineStatusTag");

const baseDate = new Date();
const weekNames = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
let pendingMatch = null;
const auditLogs = [];

/* ===== Mock 演示模式（?mock=1）=====
   作用：内置模型返回样例，让面试官不填 Kimi Key 也能看到完整链路。
   边界：只模拟「模型返回的 JSON」，下游的规则护栏/匹配/审计均为真实代码。 */
const MOCK_MODE = new URLSearchParams(window.location.search).get("mock") === "1";
if (MOCK_MODE) {
  const banner = document.createElement("div");
  banner.style.cssText = "background:#ecfdf5;border-bottom:1px solid #a7f3d0;color:#065f46;padding:8px 16px;font-size:13px;";
  banner.innerHTML = "🎭 <strong>Mock 演示模式</strong>（?mock=1）：模型响应用内置样例模拟，规则护栏、排期匹配与审计留痕均为真实代码运行，无需填写 Kimi Key。";
  document.body.insertBefore(banner, document.body.firstChild);
}

const savedKey = sessionStorage.getItem("kimi_api_key");
if (savedKey) {
  kimiKeyInput.value = savedKey;
}

function updateEngineBadge() {
  if (MOCK_MODE && engineModeSelect.value === "kimi") {
    engineStatusTag.textContent = "当前：Mock 模型 + 规则护栏（无需 Key）";
    engineStatusTag.style.color = "#059669";
    return;
  }
  if (engineModeSelect.value === "kimi") {
    const hasKey = kimiKeyInput.value.trim().length > 0;
    engineStatusTag.textContent = hasKey ? "当前：Kimi + 规则护栏已就绪" : "当前：待输入 Kimi Key（未填将降级）";
    engineStatusTag.style.color = hasKey ? "#059669" : "#d97706";
  } else {
    engineStatusTag.textContent = "当前：纯规则基线模式";
    engineStatusTag.style.color = "#475569";
  }
}

engineModeSelect.addEventListener("change", updateEngineBadge);
kimiKeyInput.addEventListener("input", function () {
  sessionStorage.setItem("kimi_api_key", kimiKeyInput.value.trim());
  updateEngineBadge();
});

function buildSevenDays() {
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() + i);
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const wk = weekNames[d.getDay()];
    const isWeekend = (wk === "周六") || (wk === "周日");
    days.push({
      index: i,
      weekday: wk,
      dateStr: mm + "/" + dd,
      isWeekend: isWeekend,
      fullLabel: wk + "（" + mm + "/" + dd + "）"
    });
  }
  return days;
}

const sevenDays = buildSevenDays();
let currentDayIndex = 0;

document.getElementById("inviteWindowInfo").textContent =
  "邀约窗口：自 " + sevenDays[0].fullLabel + " 起算 7 天内（周六日双休不排期）";

const flowConfig = {
  intern: {
    totalRounds: 2,
    maxHour: 18,
    rounds: {
      1: { defaultInterviewer: "张工（业务初面）", busyHour: 14, prefRange: ["15:00", "17:30"] },
      2: { defaultInterviewer: "林总监（终面）", busyHour: 15, prefRange: ["16:00", "18:00"] }
    }
  },
  social: {
    totalRounds: 4,
    maxHour: 21,
    rounds: {
      1: { defaultInterviewer: "张工（业务一面）", busyHour: 14, prefRange: ["15:00", "17:00"] },
      2: { defaultInterviewer: "陈经理（交叉二面）", busyHour: 16, prefRange: ["17:00", "20:30"] },
      3: { defaultInterviewer: "林总监（用人部门三面）", busyHour: 15, prefRange: ["19:00", "21:00"] },
      4: { defaultInterviewer: "周VP（高管终面）", busyHour: 14, prefRange: ["19:30", "21:00"] }
    }
  }
};

const allInterviewers = [
  "张工（业务初面）",
  "张工（业务一面）",
  "陈经理（交叉二面）",
  "林总监（终面）",
  "林总监（用人部门三面）",
  "周VP（高管终面）"
];

function toMins(t) {
  const parts = t.split(":");
  return Number(parts[0]) * 60 + Number(parts[1]);
}
function toTimeStr(mins) {
  const h = String(Math.floor(mins / 60)).padStart(2, "0");
  const m = String(mins % 60).padStart(2, "0");
  return h + ":" + m;
}
function nowClock() {
  const d = new Date();
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") + ":" + String(d.getSeconds()).padStart(2, "0");
}

function renderAuditPanel(decisionText, reasons, isLocked) {
  auditCard.className = isLocked ? "audit-card audit-locked" : "audit-card";
  auditTag.textContent = isLocked ? "已终审锁定" : "辅助决策依据";
  let itemsHtml = reasons.map(function (r) { return "<li>" + r + "</li>"; }).join("");
  let historyHtml = "";
  if (auditLogs.length > 0) {
    historyHtml =
      "<div style='margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;'>" +
      "<strong>已锁定审计流水（" + auditLogs.length + " 条）：</strong><ul class='audit-list'>" +
      auditLogs.map(function (log) { return "<li>" + log + "</li>"; }).join("") +
      "</ul></div>";
  }
  auditBody.innerHTML =
    "<div><strong>当前结论：</strong>" + decisionText + "</div>" +
    "<ul class='audit-list' style='margin-top:4px;'>" + itemsHtml + "</ul>" +
    historyHtml;
}

function initDayTabs() {
  const container = document.getElementById("dayTabs");
  container.innerHTML = "";
  sevenDays.forEach(function (d) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "week-tab" + (d.isWeekend ? " weekend" : "") + (d.index === currentDayIndex ? " active" : "");
    btn.dataset.dayIdx = d.index;
    btn.innerHTML = d.weekday + "<br/><span style='font-size:10px;opacity:0.85;'>" + d.dateStr + (d.isWeekend ? "·休" : "") + "</span>";
    btn.addEventListener("click", function () { selectDay(d.index); });
    container.appendChild(btn);
  });
}

function selectDay(idx) {
  currentDayIndex = idx;
  const allBtns = document.querySelectorAll("#dayTabs .week-tab");
  allBtns.forEach(function (btn) {
    if (Number(btn.dataset.dayIdx) === idx) {
      btn.classList.add("active");
    } else {
      btn.classList.remove("active");
    }
  });
  renderTimeline();
}

function initInterviewerOptions() {
  interviewerSelect.innerHTML = "";
  allInterviewers.forEach(function (name) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    interviewerSelect.appendChild(opt);
  });
}

function onTypeChange() {
  const type = candidateTypeSelect.value;
  const cfg = flowConfig[type];
  roundSelect.innerHTML = "";
  for (let i = 1; i <= cfg.totalRounds; i++) {
    const opt = document.createElement("option");
    opt.value = i;
    opt.textContent = "第 " + i + " / " + cfg.totalRounds + " 面";
    roundSelect.appendChild(opt);
  }
  roundSelect.value = "1";
  onRoundChange();
}

function onRoundChange() {
  const type = candidateTypeSelect.value;
  const roundNum = Number(roundSelect.value);
  const roundCfg = flowConfig[type].rounds[roundNum];
  interviewerSelect.value = roundCfg.defaultInterviewer;

  document.getElementById("welcomeMsg").textContent =
    "您好！这是您的【第 " + roundNum + " 轮面试】邀约，可预约窗口为自发起日起算 7 天内的工作日（" +
    sevenDays[0].fullLabel + " 至 " + sevenDays[6].fullLabel + "），请问哪天、什么时段方便安排 45 分钟沟通？";

  renderTimeline();
}

function getSlotsForDay(dayIdx) {
  const type = candidateTypeSelect.value;
  const roundNum = Number(roundSelect.value);
  const cfg = flowConfig[type];
  const roundCfg = cfg.rounds[roundNum];
  const startBase = 11 * 60;
  const endBase = cfg.maxHour * 60;

  if (sevenDays[dayIdx].isWeekend) {
    return [{ start: startBase, end: endBase, kind: "busy", label: "双休" }];
  }

  const busyStartHour = (dayIdx % 2 === 0) ? roundCfg.busyHour : (roundCfg.busyHour + 1);
  const bStart = busyStartHour * 60;
  const bEnd = (busyStartHour + 1) * 60;

  const pStart = toMins(roundCfg.prefRange[0]);
  const pEnd = toMins(roundCfg.prefRange[1]);

  const boundaries = [11, 12, 13, 14, 15, 16, 17, 18];
  if (cfg.maxHour === 21) {
    boundaries.push(19, 20, 21);
  }

  const rawSlots = [];
  for (let i = 0; i < boundaries.length - 1; i++) {
    const s = boundaries[i] * 60;
    const e = boundaries[i + 1] * 60;
    const isLunch = (boundaries[i] === 12);
    const isDinner = (boundaries[i] === 18);
    const isMeal = isLunch || isDinner;
    const overlapsBusy = Math.max(s, bStart) < Math.min(e, bEnd);
    const isPref = (!isMeal) && (!overlapsBusy) && (Math.max(s, pStart) < Math.min(e, pEnd));

    let kind = "free";
    let label = "空闲";
    if (isLunch) {
      kind = "busy";
      label = "午休";
    } else if (isDinner) {
      kind = "busy";
      label = "晚饭";
    } else if (overlapsBusy) {
      kind = "busy";
      label = "忙碌";
    } else if (isPref) {
      kind = "pref";
      label = "★ 偏好";
    }
    rawSlots.push({ start: s, end: e, kind: kind, label: label });
  }

  const merged = [];
  rawSlots.forEach(function (item) {
    const prev = merged[merged.length - 1];
    if (prev && prev.kind === item.kind && prev.label === item.label) {
      prev.end = item.end;
    } else {
      merged.push({ start: item.start, end: item.end, kind: item.kind, label: item.label });
    }
  });
  return merged;
}

function renderTimeline() {
  const type = candidateTypeSelect.value;
  const roundNum = Number(roundSelect.value);
  const cfg = flowConfig[type];
  const interviewer = interviewerSelect.value;
  const dayObj = sevenDays[currentDayIndex];

  const startBase = 11 * 60;
  const endBase = cfg.maxHour * 60;
  const totalSpan = endBase - startBase;

  document.getElementById("interviewerLabel").textContent = "面试官：" + interviewer;
  document.getElementById("roundBadge").textContent = "第 " + roundNum + " / " + cfg.totalRounds + " 面";
  document.getElementById("dayLabel").textContent = dayObj.fullLabel + (dayObj.isWeekend ? " · 双休" : "");
  document.getElementById("windowText").textContent = "11:00–" + String(cfg.maxHour).padStart(2, "0") + ":00";

  const slots = getSlotsForDay(currentDayIndex);
  const bar = document.getElementById("timelineBar");
  bar.innerHTML = "";

  slots.forEach(function (s) {
    const leftPct = ((s.start - startBase) / totalSpan) * 100;
    const widthPct = ((s.end - s.start) / totalSpan) * 100;
    const div = document.createElement("div");
    div.className = "slot-block " + (s.kind === "busy" ? "slot-busy" : (s.kind === "pref" ? "slot-pref" : "slot-free"));
    div.style.left = leftPct + "%";
    div.style.width = widthPct + "%";
    div.title = toTimeStr(s.start) + "–" + toTimeStr(s.end) + " " + s.label;
    div.textContent = (s.end - s.start) >= 50 ? s.label : "";
    bar.appendChild(div);
  });

  const ticksContainer = document.getElementById("hourTicks");
  ticksContainer.innerHTML = "";
  for (let h = 11; h <= cfg.maxHour; h++) {
    const pct = ((h * 60 - startBase) / totalSpan) * 100;
    if (h > 11 && h < cfg.maxHour) {
      const gridLine = document.createElement("div");
      gridLine.className = "grid-line";
      gridLine.style.left = pct + "%";
      bar.appendChild(gridLine);
    }
    const tick = document.createElement("div");
    tick.className = "hour-tick";
    tick.style.left = pct + "%";
    const line = document.createElement("div");
    line.className = "tick-line";
    const label = document.createElement("span");
    label.textContent = String(h).padStart(2, "0") + ":00";
    tick.appendChild(line);
    tick.appendChild(label);
    ticksContainer.appendChild(tick);
  }
}

function analyzeTargetDays(text) {
  const pastKeywords = ["昨天", "前天", "昨儿", "前儿", "上周", "上个月", "上月", "去年"];
  for (let p = 0; p < pastKeywords.length; p++) {
    if (text.indexOf(pastKeywords[p]) !== -1) {
      return {
        status: "past_date",
        indices: null,
        note: "检测到过去日期表达（" + pastKeywords[p] + "），不属于未来 7 天邀约窗口"
      };
    }
  }

  const outOfWindowKeywords = ["下个月", "下月", "下下周", "明年初", "明年", "几周后", "两周后"];
  for (let o = 0; o < outOfWindowKeywords.length; o++) {
    if (text.indexOf(outOfWindowKeywords[o]) !== -1) {
      return {
        status: "out_of_window",
        indices: null,
        note: "检测到超出当前 7 天邀约窗口的日期表达（" + outOfWindowKeywords[o] + "）"
      };
    }
  }

  const explicitDateMatch = text.match(/(\d{1,2})月(\d{1,2})[日号]?|(\d{1,2})[日号]/);
  if (explicitDateMatch) {
    let targetMonth = null;
    let targetDay = null;
    if (explicitDateMatch[1] && explicitDateMatch[2]) {
      targetMonth = Number(explicitDateMatch[1]);
      targetDay = Number(explicitDateMatch[2]);
    } else if (explicitDateMatch[3]) {
      targetDay = Number(explicitDateMatch[3]);
      targetMonth = baseDate.getMonth() + 1;
    }

    for (let i = 0; i < sevenDays.length; i++) {
      const d = new Date(baseDate);
      d.setDate(baseDate.getDate() + i);
      const m = d.getMonth() + 1;
      const dayNum = d.getDate();
      if (dayNum === targetDay && (targetMonth === null || m === targetMonth)) {
        return {
          status: "in_window",
          indices: [i],
          note: "显式日期映射到 7 天窗口内 " + sevenDays[i].fullLabel
        };
      }
    }

    const candDate = new Date(baseDate.getFullYear(), (targetMonth || (baseDate.getMonth() + 1)) - 1, targetDay);
    const todayStart = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
    const isPast = candDate < todayStart;
    return {
      status: isPast ? "past_date" : "out_of_window",
      indices: null,
      note: isPast
        ? "显式日期早于当前基准日，属于过去日期"
        : "显式日期超出当前 7 天邀约窗口（" + sevenDays[0].fullLabel + " 至 " + sevenDays[6].fullLabel + "）"
    };
  }

  if (text.indexOf("今天") !== -1 || text.indexOf("今儿") !== -1) {
    return { status: "in_window", indices: [0], note: "定位今天（窗口第 0 天）" };
  }
  if (text.indexOf("明天") !== -1 || text.indexOf("明儿") !== -1) {
    return { status: "in_window", indices: [Math.min(1, 6)], note: "定位明天（窗口第 1 天）" };
  }
  if (text.indexOf("后天") !== -1) {
    return { status: "in_window", indices: [Math.min(2, 6)], note: "定位后天（窗口第 2 天）" };
  }

  const wkList = ["周日", "周天", "周一", "周二", "周三", "周四", "周五", "周六"];
  for (let i = 0; i < wkList.length; i++) {
    const kw = wkList[i];
    if (text.indexOf(kw) !== -1) {
      const found = sevenDays.find(function (d) {
        return d.fullLabel.indexOf(kw) === 0 || (kw === "周天" && d.weekday === "周日");
      });
      if (found) {
        return { status: "in_window", indices: [found.index], note: "映射星期至 " + found.fullLabel };
      }
    }
  }

  return { status: "unspecified", indices: null, note: "未指定具体日期" };
}

function parseNaturalTime(rawText) {
  const text = rawText.replace(/：/g, ":").replace(/\s+/g, "");
  const isDawn = text.indexOf("凌晨") !== -1;
  const isEvening = (text.indexOf("晚上") !== -1) || (text.indexOf("晚") !== -1);
  const isAfternoon = text.indexOf("下午") !== -1;
  const isMorning = (text.indexOf("早上") !== -1) || (text.indexOf("上午") !== -1);
  const isAfterwards = (text.indexOf("以后") !== -1) || (text.indexOf("之后") !== -1) || (text.indexOf("往后") !== -1) || (text.indexOf("后") !== -1);
  const isExclusion = (text.indexOf("除了") !== -1) || (text.indexOf("以外") !== -1) ||
                      (text.indexOf("不行") !== -1) || (text.indexOf("没空") !== -1) || (text.indexOf("有事") !== -1);
  const dayMinMins = toMins("11:00");
  const dayMaxMins = toMins(String(flowConfig[candidateTypeSelect.value].maxHour).padStart(2, "0") + ":00");
  const dayInfo = analyzeTargetDays(text);
  const targetDays = dayInfo.indices;

  function normalizeHour(h) {
    if (isDawn) return h;
    if ((isAfternoon || isEvening) && h >= 1 && h <= 11) return h + 12;
    if ((!isMorning) && h >= 1 && h <= 7) return h + 12;
    return h;
  }

  function buildExclusionResult(exStart, exEnd) {
    const ranges = [];
    if (exStart > dayMinMins) {
      ranges.push({ start: dayMinMins, end: Math.min(exStart, dayMaxMins) });
    }
    if (exEnd < dayMaxMins) {
      ranges.push({ start: Math.max(exEnd, dayMinMins), end: dayMaxMins });
    }
    return {
      recognized: true,
      dateStatus: dayInfo.status,
      dateNote: dayInfo.note,
      targetDays: targetDays,
      ranges: ranges,
      desc: "排除 " + toTimeStr(exStart) + "–" + toTimeStr(exEnd) + " 后全天可约",
      isEarlyOnly: false,
      ruleNote: "[纯规则基线] 命中反向排除语义，剔除 " + toTimeStr(exStart) + "–" + toTimeStr(exEnd) + " 后保留其余可约窗口"
    };
  }

  const rangeRegex = /(\d{1,2})(?::(\d{2})|点(半)?)?(?:到|至|-|~|—)(\d{1,2})(?::(\d{2})|点(半)?)?/;
  const rangeMatch = text.match(rangeRegex);
  if (rangeMatch) {
    const h1 = normalizeHour(Number(rangeMatch[1]));
    const m1 = rangeMatch[2] ? Number(rangeMatch[2]) : (rangeMatch[3] ? 30 : 0);
    const h2 = normalizeHour(Number(rangeMatch[4]));
    const m2 = rangeMatch[5] ? Number(rangeMatch[5]) : (rangeMatch[6] ? 30 : 0);
    const start = h1 * 60 + m1;
    const end = isAfterwards ? dayMaxMins : (h2 * 60 + m2);
    if (isExclusion) return buildExclusionResult(start, end);
    const isEarlyOnly = end <= dayMinMins || (start < dayMinMins && end - dayMinMins < 45);
    return {
      recognized: true,
      dateStatus: dayInfo.status,
      dateNote: dayInfo.note,
      targetDays: targetDays,
      ranges: [{ start: start, end: end }],
      desc: toTimeStr(start) + "–" + toTimeStr(end),
      isEarlyOnly: isEarlyOnly,
      ruleNote: "[纯规则基线] " + (isAfterwards ? "检测到延伸词，结束时间延伸至 " + toTimeStr(dayMaxMins) : "按起止区间 " + toTimeStr(start) + "–" + toTimeStr(end) + " 匹配")
    };
  }

  const pointRegex = /(\d{1,2})(?::(\d{2})|点(半|\d{1,2})?)/;
  const pointMatch = text.match(pointRegex);
  if (pointMatch) {
    const h = normalizeHour(Number(pointMatch[1]));
    let m = 0;
    if (pointMatch[2]) m = Number(pointMatch[2]);
    else if (pointMatch[3] === "半") m = 30;
    else if (pointMatch[3]) m = Number(pointMatch[3]);
    const start = h * 60 + m;
    if (isExclusion) return buildExclusionResult(start, start + 60);
    if (isAfterwards) {
      return {
        recognized: true,
        dateStatus: dayInfo.status,
        dateNote: dayInfo.note,
        targetDays: targetDays,
        ranges: [{ start: start, end: dayMaxMins }],
        desc: toTimeStr(start) + "–" + toTimeStr(dayMaxMins) + "（延伸至当日上限）",
        isEarlyOnly: false,
        ruleNote: "[纯规则基线] 检测到“以后/后”，从 " + toTimeStr(start) + " 延伸至当日上限 " + toTimeStr(dayMaxMins)
      };
    }
    const end = start + 45;
    const isEarlyOnly = end <= dayMinMins || (start < dayMinMins && end - dayMinMins < 45);
    return {
      recognized: true,
      dateStatus: dayInfo.status,
      dateNote: dayInfo.note,
      targetDays: targetDays,
      ranges: [{ start: start, end: end }],
      desc: toTimeStr(start) + " 起（需连续 45 分钟）",
      isEarlyOnly: isEarlyOnly,
      ruleNote: "[纯规则基线] 单时间点按连续 45 分钟校验（" + toTimeStr(start) + "–" + toTimeStr(end) + "）"
    };
  }

  if (isMorning) {
    return { recognized: true, dateStatus: dayInfo.status, dateNote: dayInfo.note, targetDays: targetDays, ranges: [{ start: toMins("09:00"), end: toMins("12:00") }], desc: "上午时段", isEarlyOnly: false, ruleNote: "[纯规则基线] 识别为上午泛化时段" };
  }
  if (isAfternoon) {
    return { recognized: true, dateStatus: dayInfo.status, dateNote: dayInfo.note, targetDays: targetDays, ranges: [{ start: toMins("13:00"), end: dayMaxMins }], desc: "下午时段（13:00–" + toTimeStr(dayMaxMins) + "）", isEarlyOnly: false, ruleNote: "[纯规则基线] 识别为下午泛化时段" };
  }
  if (isEvening) {
    return { recognized: true, dateStatus: dayInfo.status, dateNote: dayInfo.note, targetDays: targetDays, ranges: [{ start: toMins("19:00"), end: toMins("21:00") }], desc: "晚间时段", isEarlyOnly: false, ruleNote: "[纯规则基线] 识别为晚间泛化时段" };
  }

  return { recognized: false, dateStatus: dayInfo.status, dateNote: dayInfo.note, targetDays: targetDays };
}

function extractJsonObject(rawContent) {
  const cleaned = String(rawContent || "")
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    const startIdx = cleaned.indexOf("{");
    const endIdx = cleaned.lastIndexOf("}");
    if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
      return JSON.parse(cleaned.slice(startIdx, endIdx + 1));
    }
    throw e;
  }
}

/* ===== 内置模型响应样例 =====
   每条都是「模型可能会说的话」——注意其中有一条故意幻觉（下个月），
   用来现场演示护栏如何把模型的臆测挡在用户看到之前。 */
function buildMockModelContent(rawText) {
  const t = String(rawText || "").replace(/：/g, ":").replace(/\s+/g, "");
  const dayInfo = analyzeTargetDays(t);
  const maxMins = flowConfig[candidateTypeSelect.value].maxHour * 60;
  const idx = dayInfo.status === "in_window" ? dayInfo.indices : null;
  const status = dayInfo.status;
  const note = dayInfo.note;
  let obj;

  if (t.indexOf("除了") !== -1) {
    // 反向排除语义：模型正确识别，输出排除后的剩余区间
    obj = {
      recognized: true, date_status: status, date_note: note, target_day_indices: idx,
      mode: "exclude",
      ranges: [{ start_mins: 660, end_mins: 900 }, { start_mins: 960, end_mins: maxMins }],
      desc: "排除 15:00–16:00 后全天可约",
      rule_note: "识别到反向排除语义，剔除用户明确拒绝的时段后保留其余可约区间"
    };
  } else if (t.indexOf("下个月") !== -1 || t.indexOf("下月") !== -1) {
    // 【故意幻觉】模型把模糊的"下个月"臆测成明天下午，护栏会拦截并覆盖
    obj = {
      recognized: true, date_status: "in_window", date_note: "模型自行推断的日期",
      target_day_indices: [1],
      mode: "include",
      ranges: [{ start_mins: 840, end_mins: 885 }],
      desc: "明天 14:00 起（模型推断）",
      rule_note: "用户说'下个月'，模型为保证有输出自行推断为明天 14:00——此条用于演示护栏拦截幻觉"
    };
  } else if (t.indexOf("昨天") !== -1 || t.indexOf("上周") !== -1 || t.indexOf("前天") !== -1) {
    obj = {
      recognized: true, date_status: "past_date", date_note: "用户提到的是过去日期",
      target_day_indices: null, mode: "include",
      ranges: [{ start_mins: 900, end_mins: 945 }],
      desc: "历史日期 15:00 起", rule_note: "识别到过去日期表达"
    };
  } else if (t.indexOf("下下周") !== -1 || t.indexOf("两周后") !== -1 || t.indexOf("几周后") !== -1) {
    obj = {
      recognized: true, date_status: "out_of_window", date_note: "日期超出当前 7 天窗口",
      target_day_indices: null, mode: "include",
      ranges: [{ start_mins: 900, end_mins: 945 }],
      desc: "窗口外日期 15:00 起", rule_note: "识别到超出 7 天邀约窗口的表达"
    };
  } else if (/随时|晚点|改天|看着安排|记不清|到时候|再说/.test(t)) {
    // 低置信度拒识：这是模型「老实举手」的正确行为
    obj = {
      recognized: false, date_status: "unspecified", date_note: "用户未给出可用时间槽",
      target_day_indices: null, mode: "ambiguous", ranges: [],
      desc: "未提取到明确时间", rule_note: "低置信度，触发拒识兜底，不臆造时间"
    };
  } else if (t.indexOf("吃过午饭") !== -1 || t.indexOf("午饭后") !== -1) {
    // 职场口语消歧：把"吃过午饭后"映射为 13:00
    obj = {
      recognized: true, date_status: status, date_note: note, target_day_indices: idx,
      mode: "afterwards",
      ranges: [{ start_mins: 780, end_mins: maxMins }],
      desc: "13:00 起（吃过午饭后）",
      rule_note: "将口语'吃过午饭后'消歧映射为 13:00 起算"
    };
  } else if (t.indexOf("早上") !== -1 || t.indexOf("上午9") !== -1) {
    // 早间时段：模型照实抽取，规则护栏（11:00 禁约）会拦下
    obj = {
      recognized: true, date_status: status, date_note: note, target_day_indices: idx,
      mode: "include",
      ranges: [{ start_mins: 540, end_mins: 600 }],
      desc: "09:00–10:00", rule_note: "按用户字面'早上9点'抽取为 09:00–10:00"
    };
  } else if (t.indexOf("周六") !== -1 || t.indexOf("周日") !== -1 || t.indexOf("周天") !== -1) {
    obj = {
      recognized: true, date_status: status, date_note: note, target_day_indices: idx,
      mode: "include",
      ranges: [{ start_mins: 900, end_mins: 945 }],
      desc: "15:00 起（45 分钟）", rule_note: "按用户指定周末日期抽取"
    };
  } else {
    // 通用兜底：用规则解析结果反包装成模型输出，保证任何输入都能演示
    const rf = parseNaturalTime(t);
    const ranges = (rf.ranges || []).map(function (r) {
      return { start_mins: r.start, end_mins: r.end };
    });
    obj = {
      recognized: rf.recognized !== false,
      date_status: rf.dateStatus || status,
      date_note: rf.dateNote || note,
      target_day_indices: rf.targetDays || idx,
      mode: "include",
      ranges: ranges,
      desc: rf.desc || "模型提取时段",
      rule_note: "Mock 模型按通用样例返回结构化时间槽"
    };
  }
  return JSON.stringify(obj);
}

async function parseWithKimi(apiKey, rawText) {
  const maxHour = flowConfig[candidateTypeSelect.value].maxHour;
  const calendarHint = sevenDays
    .map(function (d) {
      return "index=" + d.index + ": " + d.fullLabel + (d.isWeekend ? "（双休）" : "（工作日）");
    })
    .join("；");

  const systemPrompt = [
    "你是招聘排期助手的结构化时间槽抽取器。请严格只输出合法 JSON 对象，不要包含 Markdown 代码块或多余解释。",
    "当前 7 天窗口映射：" + calendarHint + "。",
    "当日业务可约时间范围：11:00（660分钟）至 " + maxHour + ":00（" + (maxHour * 60) + "分钟）。",
    "输出 JSON Schema：",
    "{",
    '  "recognized": boolean,',
    '  "date_status": "in_window" | "past_date" | "out_of_window" | "unspecified",',
    '  "date_note": string,',
    '  "target_day_indices": number[] | null,',
    '  "mode": "include" | "exclude" | "afterwards" | "ambiguous",',
    '  "ranges": [{"start_mins": number, "end_mins": number}],',
    '  "desc": string,',
    '  "rule_note": string',
    "}",
    "抽取规则：",
    "1. start_mins 与 end_mins 统一为从 00:00 起算的分钟数（例如 13:00=780，15:30=930，18:00=1080）。",
    "2. 日期状态判定：",
    "   - 若明确提到昨天、前天、上周、上个月等过去日期，date_status 设为 \"past_date\"，target_day_indices 设为 null；",
    "   - 若明确提到下个月、跨出当前 7 天窗口的日期，date_status 设为 \"out_of_window\"，target_day_indices 设为 null；",
    "   - 若落在当前 7 天窗口内，date_status 设为 \"in_window\"，并填入对应 index 数组；",
    "   - 若未提及具体日期，date_status 设为 \"unspecified\"，target_day_indices 设为 null。",
    "3. 若出现“除了X点都可以”等反向排除语义，mode 设为 exclude，ranges 直接输出排除该时段后当日剩余的可约区间。",
    "4. 职场口语消歧：“吃过午饭后”按 13:00 起算；无前缀的 1~7 点默认按下午 13:00~19:00 理解；明确说“早上9点”按 09:00（540）输出，交给下游规则拦截。",
    "5. 若候选人完全没给时间（如“随时都行”、“晚点回复你”），recognized 设为 false。"
  ].join("\n");

  let content;
  if (MOCK_MODE) {
    // 模拟网络往返，让「解析中」状态可见；返回内容全部来自内置样例
    await new Promise(function (resolve) { setTimeout(resolve, 350); });
    content = buildMockModelContent(rawText);
  } else {
    const res = await fetch("https://api.moonshot.cn/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + apiKey
      },
      body: JSON.stringify({
        model: "kimi-k3.1-pro",
        temperature: 1,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: rawText }
        ]
      })
    });

    if (!res.ok) {
      throw new Error("HTTP " + res.status);
    }

    const data = await res.json();
    content = data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : "";
  }
  const obj = extractJsonObject(content);

  if (typeof obj.recognized !== "boolean") {
    throw new Error("缺少 recognized 字段");
  }

  const dayMinMins = 11 * 60;
  const rawRanges = Array.isArray(obj.ranges) ? obj.ranges : [];
  const validRanges = rawRanges
    .filter(function (r) {
      return typeof r.start_mins === "number" && typeof r.end_mins === "number" && r.end_mins > r.start_mins;
    })
    .map(function (r) {
      return { start: r.start_mins, end: r.end_mins };
    });

  const validDays = Array.isArray(obj.target_day_indices)
    ? obj.target_day_indices.filter(function (idx) { return Number.isInteger(idx) && idx >= 0 && idx <= 6; })
    : null;

  const fallbackDayInfo = analyzeTargetDays(rawText);
  const allowedStatuses = ["in_window", "past_date", "out_of_window", "unspecified"];
  let dateStatus = allowedStatuses.indexOf(obj.date_status) !== -1
    ? obj.date_status
    : fallbackDayInfo.status;

  if (fallbackDayInfo.status === "past_date" || fallbackDayInfo.status === "out_of_window") {
    dateStatus = fallbackDayInfo.status;
  }

  const finalTargetDays = (dateStatus === "in_window" && validDays && validDays.length > 0)
    ? validDays
    : (dateStatus === "in_window" ? fallbackDayInfo.indices : null);

  const isEarlyOnly =
    obj.mode !== "exclude" &&
    validRanges.length > 0 &&
    validRanges.every(function (r) {
      return r.end <= dayMinMins || (r.start < dayMinMins && r.end - dayMinMins < 45);
    });

  return {
    recognized: obj.recognized,
    dateStatus: dateStatus,
    dateNote: obj.date_note || fallbackDayInfo.note,
    targetDays: finalTargetDays,
    ranges: validRanges,
    desc: obj.desc || "Kimi 提取时段",
    isEarlyOnly: isEarlyOnly,
    ruleNote: (MOCK_MODE ? "[Mock 模型输出 → 规则护栏实跑] " : "[Kimi 大模型抽取 + 规则护栏] ") + (obj.rule_note || "已完成结构化时间槽解析")
  };
}

function appendMsg(text, type) {
  const div = document.createElement("div");
  div.className = "msg " + (type === "candidate" ? "msg-candidate" : "msg-system");
  div.textContent = text;
  chatList.appendChild(div);
  chatList.scrollTop = chatList.scrollHeight;
}

function fillAndSend(text) {
  msgInput.value = text;
  handleSend();
}

function findMatchesOnDay(dayIdx, candRanges) {
  if (sevenDays[dayIdx].isWeekend) return [];
  const freeSlots = getSlotsForDay(dayIdx).filter(function (s) { return s.kind !== "busy"; });
  const duration = 45;
  const matches = [];
  candRanges.forEach(function (r) {
    freeSlots.forEach(function (slot) {
      const s = Math.max(slot.start, r.start);
      const e = Math.min(slot.end, r.end);
      if (e - s >= duration) {
        matches.push({
          dayIdx: dayIdx,
          dayLabel: sevenDays[dayIdx].fullLabel,
          range: sevenDays[dayIdx].fullLabel + " " + toTimeStr(s) + "–" + toTimeStr(s + duration),
          isPref: slot.kind === "pref"
        });
      }
    });
  });
  matches.sort(function (a, b) { return Number(b.isPref) - Number(a.isPref); });
  return matches;
}

async function handleSend() {
  const text = msgInput.value.trim();
  if (!text) return;
  appendMsg(text, "candidate");
  msgInput.value = "";
  pendingMatch = null;
  confirmBtn.textContent = "确认锁定日程（HR 终审）";

  let parsed = null;
  const mode = engineModeSelect.value;
  const apiKey = kimiKeyInput.value.trim();

  if (mode === "kimi") {
    if (!apiKey && !MOCK_MODE) {
      parsed = parseNaturalTime(text);
      parsed.ruleNote = "[未填 Kimi Key · 自动降级纯规则] " + parsed.ruleNote;
    } else {
      sendBtn.disabled = true;
      sendBtn.textContent = "解析中...";
      statusBadge.innerHTML = '当前状态：<strong style="color:#2563eb;">Kimi 语义解析中...</strong>';
      try {
        parsed = await parseWithKimi(apiKey, text);
      } catch (err) {
        parsed = parseNaturalTime(text);
        parsed.ruleNote = "[Kimi 调用异常(" + err.message + ") · 自动降级纯规则] " + parsed.ruleNote;
      } finally {
        sendBtn.disabled = false;
        sendBtn.textContent = "发送";
      }
    }
  } else {
    parsed = parseNaturalTime(text);
  }

  const targetDays = parsed.targetDays;
  if (targetDays && targetDays.length === 1) {
    selectDay(targetDays[0]);
  }

  if (parsed.dateStatus === "past_date") {
    statusBadge.innerHTML = '当前状态：<strong style="color:#dc2626;">无匹配时间（已过期日期）</strong>';
    matchResult.innerHTML =
      '<div class="alert-box"><div class="parse-tag">识别时段：' + (parsed.desc || "历史日期") + '</div><br/>' +
      '<strong>⚠️ 拦截过去日期（对内原因：早于当前邀约窗口）：</strong>规则护栏已阻断，不降级匹配当前档期。</div>';
    confirmBtn.disabled = true;
    renderAuditPanel("规则护栏拦截过去日期", [
      parsed.ruleNote,
      parsed.dateNote || "候选人提及的日期早于当前基准日，禁止在当前窗口内自动误排",
      "对外引导提供未来 7 天内的工作日时间段"
    ], false);
    appendMsg("您好，您提到的日期已过，麻烦您提供一下未来 7 天内工作日具体方便的时间段，我来为您重新核对。", "system");
    return;
  }

  if (parsed.dateStatus === "out_of_window") {
    statusBadge.innerHTML = '当前状态：<strong style="color:#dc2626;">无匹配时间（超出 7 天邀约窗口）</strong>';
    matchResult.innerHTML =
      '<div class="alert-box"><div class="parse-tag">识别时段：' + (parsed.desc || "窗口外日期") + '</div><br/>' +
      '<strong>⚠️ 拦截窗口外日期（对内原因：超出 7 天可约范围）：</strong>规则护栏已阻断，不降级匹配其他日期。</div>';
    confirmBtn.disabled = true;
    renderAuditPanel("规则护栏拦截超出 7 天邀约窗口的日期", [
      parsed.ruleNote,
      parsed.dateNote || "候选人提及的日期超出当前 7 天邀约窗口，已阻止误排",
      "对外引导改约当前邀约窗口内的工作日时段"
    ], false);
    appendMsg("您好，当前可预约范围为自发起日起算 7 天内的工作日（" + sevenDays[0].fullLabel + " 至 " + sevenDays[6].fullLabel + "），该日期暂不在本轮邀约窗口内，麻烦您提供窗口内方便的时间段。", "system");
    return;
  }

  if (!parsed.recognized) {
    statusBadge.innerHTML = '当前状态：<strong style="color:#d97706;">待补充具体时间</strong>';
    matchResult.innerHTML =
      '<div class="alert-box"><div class="parse-tag">解析结果：未提取到明确时间</div><br/>' +
      '<strong>🤔 触发模糊拒识兜底：</strong>请引导候选人提供一周内工作日具体日期与时间。</div>';
    confirmBtn.disabled = true;
    renderAuditPanel("未生成可用档期（待补充时间）", [
      parsed.ruleNote || "未从候选人回复中提取到有效时间槽，触发低置信度拒识兜底",
      "对外保持礼貌追问，禁用终审锁定按钮防止误排"
    ], false);
    appendMsg("您好，麻烦您提供一下这一周内工作日具体方便的日子和起止时间，我来为您核对。", "system");
    return;
  }

  if (targetDays && targetDays.every(function (idx) { return sevenDays[idx].isWeekend; })) {
    const wkLabel = targetDays.map(function (idx) { return sevenDays[idx].fullLabel; }).join("、");
    statusBadge.innerHTML = '当前状态：<strong style="color:#dc2626;">无匹配时间（非工作日/双休）</strong>';
    matchResult.innerHTML =
      '<div class="alert-box"><div class="parse-tag">识别时段：' + wkLabel + " " + parsed.desc + '</div><br/>' +
      '<strong>⚠️ 无可用交集（对内原因：周六日双休不排期）：</strong>确定性规则护栏已拦截双休排期。</div>';
    confirmBtn.disabled = true;
    renderAuditPanel("规则护栏拦截周六日双休排期", [
      parsed.ruleNote,
      "目标日期 " + wkLabel + " 属于双休日，默认不排常规面试",
      "对外话术脱敏为“暂无匹配时间”并引导改约工作日"
    ], false);
    appendMsg("您好，该时段暂无匹配时间，麻烦您再提供几个工作日方便的时间段，我来为您协调。", "system");
    return;
  }

  if (parsed.isEarlyOnly) {
    statusBadge.innerHTML = '当前状态：<strong style="color:#dc2626;">无匹配时间（早于 11:00 规则）</strong>';
    matchResult.innerHTML =
      '<div class="alert-box"><div class="parse-tag">识别时段：' + sevenDays[currentDayIndex].fullLabel + " " + parsed.desc + '</div><br/>' +
      '<strong>⚠️ 无匹配时间（对内原因：早于 11:00 可约起点）：</strong>确定性规则护栏已拦截早间时段。</div>';
    confirmBtn.disabled = true;
    renderAuditPanel("规则护栏命中 11:00 前禁约规则", [
      parsed.ruleNote,
      "候选人可用时段未满足 11:00 之后连续 45 分钟，对外不暴露内部禁约规则"
    ], false);
    appendMsg("您好，该时段暂无匹配时间，麻烦您再提供几个其他方便的时间段，我来为您协调。", "system");
    return;
  }

  const type = candidateTypeSelect.value;
  const roundNum = Number(roundSelect.value);
  const totalRounds = flowConfig[type].totalRounds;
  const interviewer = interviewerSelect.value;

  const searchDays = targetDays
    ? targetDays
    : [0, 1, 2, 3, 4, 5, 6].filter(function (idx) { return !sevenDays[idx].isWeekend; });

  let allMatches = [];
  for (let i = 0; i < searchDays.length; i++) {
    const idx = searchDays[i];
    const dayMatches = findMatchesOnDay(idx, parsed.ranges);
    allMatches = allMatches.concat(dayMatches);
  }
  allMatches.sort(function (a, b) { return Number(b.isPref) - Number(a.isPref); });

  if (allMatches.length === 0) {
    statusBadge.innerHTML = '当前状态：<strong style="color:#dc2626;">无匹配时间</strong>';
    matchResult.innerHTML =
      '<div class="alert-box"><div class="parse-tag">识别时段：' + sevenDays[currentDayIndex].fullLabel + " " + parsed.desc + '</div><br/>' +
      '<strong>⚠️ 无可用交集：</strong>该时段与【' + interviewer + '】的忙碌/用餐时段冲突（或不足 45 分钟），建议 HR 引导扩大时间范围或改约其他工作日。</div>';
    confirmBtn.disabled = true;
    renderAuditPanel("无可用交集（冲突或时长不足 45 分钟）", [
      parsed.ruleNote,
      "与【" + interviewer + "】的忙碌/用餐时段无满足连续 45 分钟的交集",
      "对外统一脱敏为“面试官已有重要会议安排”"
    ], false);
    appendMsg("您好，该时段面试官已有重要会议安排，麻烦您再提供几个其他方便的时间段，我来为您重新匹配。", "system");
  } else {
    const best = allMatches[0];
    selectDay(best.dayIdx);
    pendingMatch = {
      range: best.range,
      roundNum: roundNum,
      totalRounds: totalRounds,
      interviewer: interviewer,
      isPref: best.isPref,
      ruleNote: parsed.ruleNote
    };
    statusBadge.innerHTML = '当前状态：<strong style="color:#2563eb;">待 HR 确认</strong>';
    matchResult.innerHTML =
      '<div class="match-box"><div class="parse-tag">识别时段：' + best.dayLabel + " " + parsed.desc + '</div><br/>' +
      '<strong>✅ 最佳推荐时段：</strong>' + best.range + (best.isPref ? "（★ 命中偏好）" : "") + '<br/>' +
      '<span style="font-size:12px;">轮次：第 ' + roundNum + '/' + totalRounds + ' 面 · 面试官：' + interviewer + ' · 窗口：7 天内工作日</span></div>';
    confirmBtn.disabled = false;
    renderAuditPanel("推荐候选时段：" + best.range, [
      parsed.ruleNote,
      "通过 11:00 禁约、午休/晚饭保护与连续 45 分钟规则校验，交集共 " + allMatches.length + " 组" + (best.isPref ? "，已优先命中面试官 ★ 偏好时段" : ""),
      "待 HR 点击“确认锁定日程（HR 终审）”完成最终锁定"
    ], false);
    appendMsg("您好，已为您协调【第 " + roundNum + " 轮面试】候选时段（" + best.range + "），确认后将为您发送正式日程邀请。", "system");
  }
}

confirmBtn.addEventListener("click", function () {
  const roundNum = roundSelect.value;
  const info = pendingMatch || {
    range: sevenDays[currentDayIndex].fullLabel + " 当前选定档期",
    roundNum: roundNum,
    totalRounds: flowConfig[candidateTypeSelect.value].totalRounds,
    interviewer: interviewerSelect.value,
    isPref: false,
    ruleNote: "按当前工作台配置锁定"
  };
  const logEntry = "[" + nowClock() + "] 第 " + info.roundNum + "/" + info.totalRounds + " 面 · " +
    info.interviewer + " · " + info.range + (info.isPref ? "（★ 偏好）" : "");
  auditLogs.unshift(logEntry);

  statusBadge.innerHTML = '当前状态：<strong style="color:#059669;">已确认（日程已锁定）</strong>';
  confirmBtn.disabled = true;
  confirmBtn.textContent = "已锁定日程 ✓";
  renderAuditPanel("已由 HR 终审锁定：" + info.range, [
    info.ruleNote,
    "面试官：" + info.interviewer + "（内部第 " + info.roundNum + "/" + info.totalRounds + " 面，对外仅同步第 " + info.roundNum + " 轮）"
  ], true);
  appendMsg("您好，【第 " + roundNum + " 轮面试】时间已确认锁定，正式日程邀请已发送，请留意查收。", "system");
});

document.getElementById("qBtn1").addEventListener("click", function () { fillAndSend("周四下午3点半以后可以"); });
document.getElementById("qBtn2").addEventListener("click", function () { fillAndSend("周四下午3点后，或者周五全天都行"); });
document.getElementById("qBtn3").addEventListener("click", function () { fillAndSend("明儿吃过午饭后方便"); });

document.getElementById("bcBtn1").addEventListener("click", function () { fillAndSend("我下周二下午除了3到4点都可以"); });
document.getElementById("bcBtn2").addEventListener("click", function () { fillAndSend("周六下午3点方便"); });
document.getElementById("bcBtn3").addEventListener("click", function () { fillAndSend("下午5点可以"); });
document.getElementById("bcBtn4").addEventListener("click", function () { fillAndSend("早上9点方便"); });

sendBtn.addEventListener("click", handleSend);
msgInput.addEventListener("keydown", function (e) { if (e.key === "Enter") handleSend(); });

candidateTypeSelect.addEventListener("change", onTypeChange);
roundSelect.addEventListener("change", onRoundChange);
interviewerSelect.addEventListener("change", renderTimeline);

if (MOCK_MODE) {
  engineModeSelect.value = "kimi";
}
updateEngineBadge();
initDayTabs();
initInterviewerOptions();
onTypeChange();
