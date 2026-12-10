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

const baseDate = new Date();
const weekNames = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
let pendingMatch = null;
const auditLogs = [];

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
  let itemsHtml = reasons.map(function(r) { return "<li>" + r + "</li>"; }).join("");
  let historyHtml = "";
  if (auditLogs.length > 0) {
    historyHtml =
      "<div style='margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;'>" +
      "<strong>已锁定审计流水（" + auditLogs.length + " 条）：</strong><ul class='audit-list'>" +
      auditLogs.map(function(log) { return "<li>" + log + "</li>"; }).join("") +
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
  sevenDays.forEach(function(d) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "week-tab" + (d.isWeekend ? " weekend" : "") + (d.index === currentDayIndex ? " active" : "");
    btn.dataset.dayIdx = d.index;
    btn.innerHTML = d.weekday + "<br/><span style='font-size:10px;opacity:0.85;'>" + d.dateStr + (d.isWeekend ? "·休" : "") + "</span>";
    btn.addEventListener("click", function() { selectDay(d.index); });
    container.appendChild(btn);
  });
}

function selectDay(idx) {
  currentDayIndex = idx;
  const allBtns = document.querySelectorAll("#dayTabs .week-tab");
  allBtns.forEach(function(btn) {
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
  allInterviewers.forEach(function(name) {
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
  rawSlots.forEach(function(item) {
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

  slots.forEach(function(s) {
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

function parseTargetDays(text) {
  if (text.indexOf("今天") !== -1) return [0];
  if (text.indexOf("明天") !== -1) return [Math.min(1, 6)];
  if (text.indexOf("后天") !== -1) return [Math.min(2, 6)];

  const wkList = ["周日", "周天", "周一", "周二", "周三", "周四", "周五", "周六"];
  for (let i = 0; i < wkList.length; i++) {
    const kw = wkList[i];
    if (text.indexOf(kw) !== -1) {
      const found = sevenDays.find(function(d) {
        return d.fullLabel.indexOf(kw) === 0 || (kw === "周天" && d.weekday === "周日");
      });
      if (found) return [found.index];
    }
  }
  return null;
}

function parseNaturalTime(rawText) {
  const text = rawText.replace(/：/g, ":").replace(/\s+/g, "");
  const isDawn = text.indexOf("凌晨") !== -1;
  const isEvening = (text.indexOf("晚上") !== -1) || (text.indexOf("晚") !== -1);
  const isAfternoon = text.indexOf("下午") !== -1;
  const isMorning = (text.indexOf("早上") !== -1) || (text.indexOf("上午") !== -1);
  const isAfterwards = (text.indexOf("以后") !== -1) || (text.indexOf("之后") !== -1) || (text.indexOf("往后") !== -1);
  const isExclusion = (text.indexOf("除了") !== -1) || (text.indexOf("以外") !== -1) ||
                      (text.indexOf("不行") !== -1) || (text.indexOf("没空") !== -1) || (text.indexOf("有事") !== -1);
  const dayMinMins = toMins("11:00");
  const dayMaxMins = toMins(String(flowConfig[candidateTypeSelect.value].maxHour).padStart(2, "0") + ":00");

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
      ranges: ranges,
      desc: "排除 " + toTimeStr(exStart) + "–" + toTimeStr(exEnd) + " 后全天可约",
      isEarlyOnly: false,
      ruleNote: "命中反向排除语义，剔除 " + toTimeStr(exStart) + "–" + toTimeStr(exEnd) + " 后保留其余可约窗口"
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
      ranges: [{ start: start, end: end }],
      desc: toTimeStr(start) + "–" + toTimeStr(end),
      isEarlyOnly: isEarlyOnly,
      ruleNote: isAfterwards ? "检测到“以后/之后/往后”，结束时间延伸至当日上限 " + toTimeStr(dayMaxMins) : "按明确起止区间 " + toTimeStr(start) + "–" + toTimeStr(end) + " 匹配"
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
        ranges: [{ start: start, end: dayMaxMins }],
        desc: toTimeStr(start) + "–" + toTimeStr(dayMaxMins) + "（“以后”延伸至当日上限）",
        isEarlyOnly: false,
        ruleNote: "检测到“以后/之后/往后”，从 " + toTimeStr(start) + " 延伸至当日上限 " + toTimeStr(dayMaxMins)
      };
    }
    const end = start + 45;
    const isEarlyOnly = end <= dayMinMins || (start < dayMinMins && end - dayMinMins < 45);
    return {
      recognized: true,
      ranges: [{ start: start, end: end }],
      desc: toTimeStr(start) + " 起（需连续 45 分钟）",
      isEarlyOnly: isEarlyOnly,
      ruleNote: "单时间点按连续 45 分钟时长校验（" + toTimeStr(start) + "–" + toTimeStr(end) + "）"
    };
  }

  if (isMorning) {
    return { recognized: true, ranges: [{ start: toMins("09:00"), end: toMins("12:00") }], desc: "上午时段", isEarlyOnly: false, ruleNote: "识别为上午泛化时段，需结合 11:00 可约起点校验" };
  }
  if (isAfternoon) {
    return { recognized: true, ranges: [{ start: toMins("13:00"), end: dayMaxMins }], desc: "下午时段（13:00–" + toTimeStr(dayMaxMins) + "）", isEarlyOnly: false, ruleNote: "识别为下午泛化时段（13:00 至当日上限）" };
  }
  if (isEvening) {
    return { recognized: true, ranges: [{ start: toMins("19:00"), end: toMins("21:00") }], desc: "晚间时段", isEarlyOnly: false, ruleNote: "识别为晚间泛化时段（19:00–21:00）" };
  }

  return { recognized: false };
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
  const freeSlots = getSlotsForDay(dayIdx).filter(function(s) { return s.kind !== "busy"; });
  const duration = 45;
  const matches = [];
  candRanges.forEach(function(r) {
    freeSlots.forEach(function(slot) {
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
  matches.sort(function(a, b) { return Number(b.isPref) - Number(a.isPref); });
  return matches;
}

function handleSend() {
  const text = msgInput.value.trim();
  if (!text) return;
  appendMsg(text, "candidate");
  msgInput.value = "";
  pendingMatch = null;
  confirmBtn.textContent = "确认锁定日程（HR 终审）";

  const targetDays = parseTargetDays(text);
  if (targetDays && targetDays.length === 1) {
    selectDay(targetDays[0]);
  }

  const parsed = parseNaturalTime(text);

  if (!parsed.recognized) {
    statusBadge.innerHTML = '当前状态：<strong style="color:#d97706;">待补充具体时间</strong>';
    matchResult.innerHTML =
      '<div class="alert-box"><div class="parse-tag">解析结果：未提取到明确时间</div><br/>' +
      '<strong>🤔 触发模糊拒识兜底：</strong>请引导候选人提供一周内工作日的具体日期与时间。</div>';
    confirmBtn.disabled = true;
    renderAuditPanel("未生成可用档期（待补充时间）", [
      "未从候选人回复中提取到日期或起止时间，触发低置信度拒识兜底",
      "对外保持礼貌追问，禁用终审锁定按钮防止误排"
    ], false);
    appendMsg("您好，麻烦您提供一下这一周内工作日具体方便的日子和起止时间，我来为您核对。", "system");
    return;
  }

  if (targetDays && targetDays.length === 1 && sevenDays[targetDays[0]].isWeekend) {
    statusBadge.innerHTML = '当前状态：<strong style="color:#dc2626;">无匹配时间（非工作日/双休）</strong>';
    matchResult.innerHTML =
      '<div class="alert-box"><div class="parse-tag">识别时段：' + sevenDays[targetDays[0]].fullLabel + " " + parsed.desc + '</div><br/>' +
      '<strong>⚠️ 无可用交集（对内原因：周六日双休不排期）：</strong>建议引导候选人改约工作日。</div>';
    confirmBtn.disabled = true;
    renderAuditPanel("拦截周六日双休排期", [
      "目标日期 " + sevenDays[targetDays[0]].fullLabel + " 属于双休日，默认不排常规面试",
      "对外话术脱敏为“暂无匹配时间”并引导改约工作日，对内标明双休原因"
    ], false);
    appendMsg("您好，该时段暂无匹配时间，麻烦您再提供几个工作日方便的时间段，我来为您协调。", "system");
    return;
  }

  if (parsed.isEarlyOnly) {
    statusBadge.innerHTML = '当前状态：<strong style="color:#dc2626;">无匹配时间（早于 11:00 规则）</strong>';
    matchResult.innerHTML =
      '<div class="alert-box"><div class="parse-tag">识别时段：' + sevenDays[currentDayIndex].fullLabel + " " + parsed.desc + '</div><br/>' +
      '<strong>⚠️ 无匹配时间（对内原因：早于 11:00 可约起点）：</strong>建议引导候选人提供 11:00 之后的时段。</div>';
    confirmBtn.disabled = true;
    renderAuditPanel("命中 11:00 前禁约规则", [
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
    : [0, 1, 2, 3, 4, 5, 6].filter(function(idx) { return !sevenDays[idx].isWeekend; });

  let allMatches = [];
  for (let i = 0; i < searchDays.length; i++) {
    const idx = searchDays[i];
    const dayMatches = findMatchesOnDay(idx, parsed.ranges);
    allMatches = allMatches.concat(dayMatches);
  }
  allMatches.sort(function(a, b) { return Number(b.isPref) - Number(a.isPref); });

  if (allMatches.length === 0) {
    statusBadge.innerHTML = '当前状态：<strong style="color:#dc2626;">无匹配时间</strong>';
    matchResult.innerHTML =
      '<div class="alert-box"><div class="parse-tag">识别时段：' + sevenDays[currentDayIndex].fullLabel + " " + parsed.desc + '</div><br/>' +
      '<strong>⚠️ 无可用交集：</strong>该时段与【' + interviewer + '】的忙碌/用餐时段冲突（或不足 45 分钟），建议 HR 引导扩大时间范围或改约其他工作日。</div>';
    confirmBtn.disabled = true;
    renderAuditPanel("无可用交集（冲突或时长不足 45 分钟）", [
      parsed.ruleNote,
      "与【" + interviewer + "】的忙碌/用餐时段或 7 天窗口规则无满足连续 45 分钟的交集",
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
      "满足连续 45 分钟时长与工作日排期规则，交集共 " + allMatches.length + " 组" + (best.isPref ? "，已优先命中面试官 ★ 偏好时段" : ""),
      "待 HR 点击“确认锁定日程（HR 终审）”完成最终锁定"
    ], false);
    appendMsg("您好，已为您协调【第 " + roundNum + " 轮面试】候选时段（" + best.range + "），确认后将为您发送正式日程邀请。", "system");
  }
}

confirmBtn.addEventListener("click", function() {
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

document.getElementById("qBtn1").addEventListener("click", function() { fillAndSend("周四下午3点半以后可以"); });
document.getElementById("qBtn2").addEventListener("click", function() { fillAndSend("未来几天下午4点以后都行"); });

document.getElementById("bcBtn1").addEventListener("click", function() { fillAndSend("我下周二下午除了3到4点都可以"); });
document.getElementById("bcBtn2").addEventListener("click", function() { fillAndSend("周六下午3点方便"); });
document.getElementById("bcBtn3").addEventListener("click", function() { fillAndSend("下午5点可以"); });
document.getElementById("bcBtn4").addEventListener("click", function() { fillAndSend("早上9点方便"); });

sendBtn.addEventListener("click", handleSend);
msgInput.addEventListener("keydown", function(e) { if (e.key === "Enter") handleSend(); });

candidateTypeSelect.addEventListener("change", onTypeChange);
roundSelect.addEventListener("change", onRoundChange);
interviewerSelect.addEventListener("change", renderTimeline);

initDayTabs();
initInterviewerOptions();
onTypeChange();
