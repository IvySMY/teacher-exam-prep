/* Teacher Exam Prep V8 · Application Core */
(() => {
'use strict';

/* =========================================================
   1. FSRS-LITE SCHEDULER (MIT)
   ========================================================= */
const FSRS = {
  schedule(card, rating, now = Date.now()) {
    const DAY = 86400000;
    let s = card.stability || 0, d = card.difficulty || 5.0, reps = card.reps || 0, lapses = card.lapses || 0, intervalDays = 0;
    if (reps === 0) {
      const initS = { 1: 0.007, 2: 0.5, 3: 1.5, 4: 4.0 };
      s = initS[rating]; d = Math.min(10, Math.max(1, 5.5 - (rating - 3) * 1.1));
      intervalDays = rating === 1 ? 0.007 : Math.max(1, Math.round(s));
      if (rating === 1) lapses += 1; else reps += 1;
    } else {
      d = Math.min(10, Math.max(1, d - 0.6 * (rating - 3)));
      if (rating === 1) { lapses += 1; s = Math.max(0.4, s * 0.35); intervalDays = 0.007; }
      else {
        reps += 1;
        const factor = rating === 2 ? 1.25 : rating === 3 ? (2.2 - (d - 1) * 0.08) : (3.1 - (d - 1) * 0.1);
        s = Math.max(1, s * Math.max(1.15, factor));
        intervalDays = Math.min(90, Math.max(1, Math.round(s)));
      }
    }
    return {
      stability: Number(s.toFixed(2)), difficulty: Number(d.toFixed(2)), reps, lapses,
      due: now + intervalDays * DAY, lastReviewed: now, updatedAt: now,
      intervalLabel: intervalDays < 0.1 ? '10分钟后' : `${intervalDays}天后`
    };
  },
  preview(card, rating) { return this.schedule({ ...card }, rating).intervalLabel; }
};

/* =========================================================
   2. DATE & SCHEDULE CONSTANTS
   ========================================================= */
const DOW_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
function getMondayOf(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));
  return d;
}
function fmtISO(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function addDays(d, n) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function timeToMin(t) { const [h, m] = (t || '00:00').split(':').map(Number); return h * 60 + m; }
function fmtDur(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const TODAY = new Date();
const TODAY_ISO = fmtISO(TODAY);
const BASE_MONDAY = getMondayOf(TODAY);
const INITIAL_WEEK_KEY = fmtISO(BASE_MONDAY);
const NEXT_WEEK_KEY = fmtISO(addDays(BASE_MONDAY, 7));
const THIRD_WEEK_KEY = fmtISO(addDays(BASE_MONDAY, 14));

const WORK_SCHEDULE = [
  { id:'w-m0', day:0, start:'06:50', end:'07:20', title:'早自习', cat:'work' },
  { id:'w-t0', day:1, start:'06:50', end:'07:20', title:'早自习', cat:'work' },
  { id:'w-w0', day:2, start:'06:50', end:'07:20', title:'早自习', cat:'work' },
  { id:'w-th0', day:3, start:'06:50', end:'07:20', title:'早自习', cat:'work' },
  { id:'w-f0', day:4, start:'06:50', end:'07:20', title:'早自习', cat:'work' },
  { id:'w-s0', day:5, start:'06:50', end:'07:20', title:'早自习', cat:'work' },
  { id:'w-m1', day:0, start:'09:00', end:'10:30', title:'上午课程', cat:'work' },
  { id:'w-t1', day:1, start:'07:50', end:'09:40', title:'上午课程', cat:'work' },
  { id:'w-t2', day:1, start:'15:10', end:'16:45', title:'下午课程', cat:'work' },
  { id:'w-t3', day:1, start:'18:30', end:'22:00', title:'晚自习值班', cat:'work' },
  { id:'w-w1', day:2, start:'09:50', end:'12:10', title:'上午课程', cat:'work' },
  { id:'w-w2', day:2, start:'12:50', end:'13:10', title:'查寝', cat:'work' },
  { id:'w-w3', day:2, start:'16:55', end:'17:35', title:'单周研习', cat:'work', parity:'odd' },
  { id:'w-th1', day:3, start:'07:50', end:'08:30', title:'上午课程', cat:'work' },
  { id:'w-th2', day:3, start:'09:50', end:'10:30', title:'上午课程', cat:'work' },
  { id:'w-f1', day:4, start:'09:50', end:'12:10', title:'上午课程', cat:'work' },
  { id:'w-f2', day:4, start:'12:50', end:'13:10', title:'查寝', cat:'work' },
  { id:'w-f3', day:4, start:'16:55', end:'17:35', title:'单周研习', cat:'work', parity:'odd' },
  { id:'w-f4', day:4, start:'18:30', end:'22:00', title:'晚自习值班', cat:'work' },
  { id:'w-s1', day:5, start:'07:50', end:'09:40', title:'周六课程', cat:'work' },
];

const PRIVATE_SCHEDULE_CACHE = 'tep-private-schedule-v1';
let privateSchedule = (() => { try { return JSON.parse(localStorage.getItem(PRIVATE_SCHEDULE_CACHE) || 'null'); } catch { return null; } })();
const DEFAULT_STUDY_EVENTS = [];

const DEFAULT_DAILY_TODOS = [];

const ROADMAP_PHASES = [
  { date:'阶段一 · 单模块打底', status:'进行中', badgeClass:'tag-blue', current:true, title:'资料分析连续课程路线（45–90 分钟/次）', desc:'集中一个模块、一套主讲讲义连续推进：先打通速算底座与增长核心四讲，再前移拿下比重、平均数与倍数，最后补齐高频进阶与综合分析，避免碎片化与过早跨模块。' },
  { date:'阶段二 · 分层验收', status:'核心校验', badgeClass:'tag-purple', title:'精选事业单位真题限时验收与错题归因', desc:'完成核心路线后以精选事业单位原题限时检验正确率与平均耗时，并按找数、口径、列式、速算、审题分类归档错题，再安排未见卷诊断。' },
  { date:'阶段三 · 模块扩展', status:'按需接入', badgeClass:'tag-green', title:'按诊断短板逐步扩展综应中学与其他职测模块', desc:'待资料分析形成稳定手感和节奏后，再按同一连续学习方式依次推进综应中学核心题型、判断推理薄弱专题与数量高频送分模型。' },
  { date:'阶段四 · 真题提速', status:'考前攻坚', badgeClass:'tag-amber', title:'历年真题成套计时与考场取舍', desc:'按考场时间要求连续刷近 5 年联考真题，固化答题顺序、涂卡节奏与跳题策略，同步完善综应手写速度。' },
  { date:'阶段五 · 全真冲刺', status:'临门一脚', badgeClass:'tag-red', title:'210 分钟全真连考与错题回炉', desc:'考前两周不再盲目刷偏题难题，专注回炉错题本与高频必考点，保持规律作息与最佳身心状态进考场。' }
];

const MODULES_ORDER = ['常识判断', '言语理解', '数量关系', '判断推理', '资料分析', '策略选择'];

/* =========================================================
   3. STATE, PERSISTENCE & PER-ITEM MERGE
   ========================================================= */
const STORE_KEY = 'ivy_workspace_v4';
const CLOUD_KEY = 'ivy_cloud_sync_cfg_v2';
const LEGACY_CLOUD_KEY = 'ivy_cloud_sync_cfg_v1';
// Cache only versioned, self-contained exam data. Never store a token or drafts here.
async function bankCache(repo, snapshot) {
  if (!repo || typeof indexedDB === 'undefined') return;
  return new Promise(resolve => {
    const req = indexedDB.open('ivy-exam-bank', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('snapshots');
    req.onerror = req.onblocked = () => resolve();
    req.onsuccess = () => {
      const db = req.result;
      try {
        const tx = db.transaction('snapshots', snapshot ? 'readwrite' : 'readonly');
        const store = tx.objectStore('snapshots');
        const op = snapshot ? store.put(snapshot, repo) : store.get(repo);
        tx.oncomplete = () => resolve(op.result);
        tx.onabort = tx.onerror = () => resolve();
      } catch { resolve(); } finally { db.close(); }
    };
  });
}

function resolveReadings(questions) {
  const byId = new Map(questions.map(q => [q.id, q]));
  for (const q of questions) {
    if (q.readingRef) {
      const ref = byId.get(q.readingRef);
      if (!ref?.reading?.length || ref.groupId !== q.groupId || ref.paper !== q.paper || ref.readingRef) throw new Error('共用材料关联错误');
      q.reading = ref.reading;
    }
    if (q.unavailable) continue;
    const invalid = !q.stem?.trim() || q.opts?.length !== 4 || q.opts.some(opt => !opt.trim()) ||
      ((q.groupId || q.module === '资料分析') && !q.reading?.length) ||
      (q.lettersOnly && !q.facsimile?.length && !q.figures?.length) ||
      (q.kp === '逻辑填空' && !/_{2,}/.test(q.stem)) ||
      (q.reading || []).some(r => r.rows ? !r.rows.length || r.rows.some(row => row.length !== r.head.length) : !r.slice && !r.text);
    if (invalid) throw new Error(q.id + ' 题干、选项或材料不完整');
    const figures = [...(q.figures || []), ...(q.facsimile || []), ...(q.reading || []).flatMap(r => r.slice ? [r.slice] : [])];
    if (q.matImages?.length || figures.some(s => !s[0]?.startsWith('data:image/jpeg;base64,'))) throw new Error('题图版本不完整，请重试同步');
  }
}
const SYNC_FILENAME = 'teacher-exam-prep-sync.json';

let defaultCards = [];
let demoQuestions = [];
let privateManifest = null;
let privateQuestions = [];
let privateAnswers = {};
let privateZongying = [];
let privateLessons = [];
let latestSecretaryReport = null;
const privImgCache = new Map();
const etagCache = {};

function ensurePracticeStruct(s) {
  if (!s.practice || typeof s.practice !== 'object') {
    s.practice = { activeSessionId: null, sessions: [], qStats: {} };
  }
  if (!Array.isArray(s.practice.sessions)) s.practice.sessions = [];
  if (!s.practice.qStats || typeof s.practice.qStats !== 'object') s.practice.qStats = {};
  if (!Array.isArray(s.unsealedPapers)) s.unsealedPapers = [];
  if (!Array.isArray(s.studyLog)) s.studyLog = [];
}

function recomputeQStats(s) {
  const stats = {};
  const ordered = [...(s.practice.sessions || [])]
    .filter(sess => sess.submitted && !sess._deleted)
    .sort((a, b) => (a.endedAt || a.startedAt || 0) - (b.endedAt || b.startedAt || 0));
  const allMap = new Map(getAllQuestions(true).map(q => [q.id, q]));
  ordered.forEach(sess => {
    (sess.qIds || []).forEach(qId => {
      const ua = sess.answers?.[qId];
      if (ua === undefined || ua === null) return;
      const q = allMap.get(qId);
      const ans = q?.ans ?? privateAnswers[qId]?.ans;
      if (ans === undefined) return;
      if (!stats[qId]) stats[qId] = { seen: 0, right: 0, wrong: 0, lastAns: ua, lastAt: 0, totalSec: 0, avgSec: 0 };
      const st = stats[qId];
      st.seen += 1;
      if (ua === ans) st.right += 1; else st.wrong += 1;
      st.lastAns = ua;
      st.lastAt = sess.endedAt || sess.startedAt || Date.now();
      st.totalSec += (sess.timeSec?.[qId] || 0);
      st.avgSec = Math.round(st.totalSec / st.seen);
    });
  });
  s.practice.qStats = stats;
}

function mergeDefaultCards(existingCards) {
  const byId = new Map();
  (existingCards || []).forEach(c => { if (c && c.id) byId.set(c.id, c); });
  const merged = defaultCards.map(def => {
    const old = byId.get(def.id);
    if (old) {
      byId.delete(def.id);
      return {
        ...def,
        reps: old.reps || 0, lapses: old.lapses || 0,
        stability: old.stability || 0, difficulty: old.difficulty || 5,
        due: old.due || 0, lastReviewed: old.lastReviewed || 0,
        updatedAt: old.updatedAt || 0
      };
    }
    return { ...def, reps: 0, lapses: 0, stability: 0, difficulty: 5, due: 0, updatedAt: 0 };
  });
  byId.forEach(c => { if (!c._deleted) merged.push(c); });
  return merged;
}

function mergeFutureWeekPlans(s) {
  if (!Array.isArray(s.events)) s.events = [];
  if (!Array.isArray(s.dailyTodos)) s.dailyTodos = [];
  [NEXT_WEEK_KEY, THIRD_WEEK_KEY].forEach(wk => {
    if (!s.events.some(e => e.weekKey === wk)) {
      DEFAULT_STUDY_EVENTS.filter(e => e.weekKey === wk && !s.events.some(v => v.id === e.id)).forEach(e => s.events.push({ ...e, updatedAt: 1 }));
    }
    if (!s.dailyTodos.some(t => t.weekKey === wk)) {
      DEFAULT_DAILY_TODOS.filter(t => t.weekKey === wk && !s.dailyTodos.some(v => v.id === t.id)).forEach(t => s.dailyTodos.push({ ...t, updatedAt: 1 }));
    }
  });
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (!s.dailyTodos) s.dailyTodos = DEFAULT_DAILY_TODOS.map(t => ({ ...t, updatedAt: 1 }));
      if (!s.targetDate) s.targetDate = '2027-03-29';
      if (!s.targetName) s.targetName = '目标笔试';
      if (!Array.isArray(s.customQuestions)) s.customQuestions = [];
      if (!s.mistakes) s.mistakes = {};
      if (!s.drafts) s.drafts = {};
      if (!s.aiConfig) s.aiConfig = { provider:'deepseek', apiKey:'', endpoint:'https://api.deepseek.com/chat/completions', model:'deepseek-chat' };
      (s.events || []).forEach(e => { if (!e.weekKey) e.weekKey = INITIAL_WEEK_KEY; });
      mergeFutureWeekPlans(s);
      ensurePracticeStruct(s);
      return s;
    }
  } catch (e) {}
  const fresh = {
    showWork: true, selectedDay: Math.max(0, (TODAY.getDay() + 6) % 7),
    targetDate: '2027-03-29', targetName: '目标笔试',
    events: DEFAULT_STUDY_EVENTS.map(e => ({ ...e, updatedAt: 1 })),
    dailyTodos: DEFAULT_DAILY_TODOS.map(t => ({ ...t, updatedAt: 1 })),
    cards: [],
    customQuestions: [],
    reviewedToday: 0, reviewedDate: new Date().toDateString(),
    drafts: {}, mistakes: {}, unsealedPapers: [],
    practice: { activeSessionId: null, sessions: [], qStats: {} },
    aiConfig: { provider:'deepseek', apiKey:'', endpoint:'https://api.deepseek.com/chat/completions', model:'deepseek-chat' }
  };
  return fresh;
}

let state = loadState();
if (state.reviewedDate !== new Date().toDateString()) {
  state.reviewedToday = 0; state.reviewedDate = new Date().toDateString();
}

function saveState(skipCloud = false) {
  state.updatedAt = Date.now();
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { console.warn('saveState error', e); }
  updateBadges();
  if (!skipCloud) scheduleCloudPush();
}

function mergeById(localArr = [], remoteArr = []) {
  const map = new Map();
  localArr.forEach(item => { if (item && item.id) map.set(item.id, item); });
  remoteArr.forEach(item => {
    if (!item || !item.id) return;
    const cur = map.get(item.id);
    if (!cur || (item.updatedAt || 0) > (cur.updatedAt || 0)) map.set(item.id, item);
  });
  return [...map.values()];
}

function mergeSessions(localArr = [], remoteArr = []) {
  const map = new Map();
  localArr.forEach(s => { if (s && s.id) map.set(s.id, s); });
  remoteArr.forEach(r => {
    if (!r || !r.id) return;
    const l = map.get(r.id);
    if (!l) { map.set(r.id, r); return; }
    if (r.submitted && !l.submitted) { map.set(r.id, r); return; }
    if (l.submitted && !r.submitted) return;
    const lTs = l.updatedAt || l.endedAt || l.startedAt || 0;
    const rTs = r.updatedAt || r.endedAt || r.startedAt || 0;
    if (rTs > lTs) map.set(r.id, r);
  });
  return [...map.values()].sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
}

function mergeStates(local, remote) {
  const merged = {
    ...local,
    showWork: (remote.updatedAt || 0) > (local.updatedAt || 0) ? (remote.showWork ?? local.showWork) : local.showWork,
    targetDate: (remote.updatedAt || 0) > (local.updatedAt || 0) ? (remote.targetDate || local.targetDate) : local.targetDate,
    targetName: (remote.updatedAt || 0) > (local.updatedAt || 0) ? (remote.targetName || local.targetName) : local.targetName,
    events: mergeById(local.events, remote.events),
    dailyTodos: mergeById(local.dailyTodos, remote.dailyTodos),
    studyLog: mergeById(local.studyLog, remote.studyLog),
    cards: mergeById(local.cards, remote.cards),
    customQuestions: mergeById(local.customQuestions, remote.customQuestions),
    unsealedPapers: [...new Set([...(local.unsealedPapers || []), ...(remote.unsealedPapers || [])])],
    mistakes: { ...(local.mistakes || {}) },
    practice: {
      activeSessionId: (remote.updatedAt || 0) > (local.updatedAt || 0)
        ? (remote.practice?.activeSessionId ?? local.practice?.activeSessionId)
        : local.practice?.activeSessionId,
      sessions: mergeSessions(local.practice?.sessions, remote.practice?.sessions),
      qStats: {}
    },
    reviewedToday: remote.reviewedDate === local.reviewedDate
      ? Math.max(local.reviewedToday || 0, remote.reviewedToday || 0)
      : ((remote.updatedAt || 0) > (local.updatedAt || 0) ? (remote.reviewedToday || 0) : (local.reviewedToday || 0)),
    reviewedDate: (remote.updatedAt || 0) > (local.updatedAt || 0) ? (remote.reviewedDate || local.reviewedDate) : local.reviewedDate,
    aiConfig: local.aiConfig,
    updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0)
  };
  Object.entries(remote.mistakes || {}).forEach(([k, rm]) => {
    const lm = merged.mistakes[k];
    if (!lm || (rm.updatedAt || 0) > (lm.updatedAt || 0)) merged.mistakes[k] = rm;
  });
  if (remote.drafts && typeof remote.drafts === 'object') {
    merged.drafts = { ...(local.drafts || {}), ...remote.drafts };
    for (const id of pendingInk.keys()) merged.drafts[id] = local.drafts[id] || [];
  }
  // Exact routes are curriculum metadata, independent of the latest check mark on this device.
  const routes = new Map([...(remote.dailyTodos || []), ...(remote.events || [])].filter(t => t.link?.cardIds).map(t => [t.id,t.link]));
  for (const t of [...merged.dailyTodos,...merged.events]) {
    if (routes.has(t.id) && !t.link?.cardIds) t.link = routes.get(t.id);
  }
  merged.cards = mergeDefaultCards(merged.cards);
  recomputeQStats(merged);
  return merged;
}

/* =========================================================
   4. UI HELPERS & NAVIGATION
   ========================================================= */
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(window._t); window._t = setTimeout(() => el.classList.remove('show'), 2500);
}
const modal = document.getElementById('modal'), modalBody = document.getElementById('modal-body');
function openModal(html) { modalBody.innerHTML = html; modal.classList.add('open'); }
function closeModal() { modal.classList.remove('open'); }
window.closeModal = closeModal;
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });

const TAB_TITLES = { planner:'动态规划', practice:'刷题训练', memo:'挖空背书', history:'做题记录', mistakes:'错题复盘' };
function switchTab(tab) {
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.view-section').forEach(s => s.classList.toggle('active', s.id === 'view-' + tab));
  document.getElementById('topbar-title').textContent = TAB_TITLES[tab] || '备考工作台';
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (tab === 'planner') renderCalendar();
  if (tab === 'practice') renderPracticeHome();
  if (tab === 'memo') renderMemo();
  if (tab === 'history') renderHistory();
  if (tab === 'mistakes') renderMistakes();
}
document.querySelectorAll('.nav-item').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

const MOTTOS = ['细水长流就是最快，保护好精力与节奏。', '每一次错题复盘，都在离目标更近一步。', '先保证休息与睡眠，再稳步推进。'];
document.getElementById('brand-logo').addEventListener('click', () => toast(MOTTOS[Math.floor(Math.random() * MOTTOS.length)]));

function updateCountdown() {
  const target = new Date((state.targetDate || '2027-03-29') + 'T08:30:00+08:00');
  const days = Math.max(0, Math.ceil((target - new Date()) / 86400000));
  document.getElementById('countdown-chip').textContent = `距${state.targetName || '目标笔试'} ${days} 天`;
}
document.getElementById('countdown-chip').addEventListener('click', () => {
  openModal(`<div class="card-title" style="margin-bottom:12px;">设置目标考试倒计时</div>
    <div class="form-row"><label>目标名称</label><input class="form-input" id="cd-name" value="${escHtml(state.targetName||'目标笔试')}"></div>
    <div class="form-row"><label>目标日期</label><input class="form-input" id="cd-date" type="date" value="${escHtml(state.targetDate||'2027-03-29')}"></div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="cd-save">保存</button></div>`);
  document.getElementById('cd-save').addEventListener('click', () => {
    state.targetName = document.getElementById('cd-name').value.trim() || '目标笔试';
    state.targetDate = document.getElementById('cd-date').value || '2027-03-29';
    saveState(); updateCountdown(); closeModal(); toast('倒计时已更新');
  });
});

function updateBadges() {
  const now = Date.now();
  const due = getActiveCards().filter(c => isCardDue(c, now)).length;
  const bd = document.getElementById('badge-due');
  bd.textContent = due; bd.classList.toggle('hidden', due === 0);
  const mc = Object.values(state.mistakes || {}).filter(m => !m._deleted && !m.displayIssue).length;
  const bm = document.getElementById('badge-mistakes');
  bm.textContent = mc; bm.classList.toggle('hidden', mc === 0);
  document.getElementById('ai-status-lbl').textContent = state.aiConfig?.apiKey
    ? `已接入 ${state.aiConfig.provider === 'deepseek' ? 'DeepSeek' : state.aiConfig.provider === 'gemini' ? 'Gemini' : '自定义'} (${state.aiConfig.model})`
    : '未配置 API Key';
}

/* =========================================================
   5. PLANNER: TODAY CARD + 3-DAY / 7-DAY CALENDAR
   ========================================================= */
let calSpan = window.innerWidth <= 900 ? 3 : 7;
let calAnchorDate = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate());

function syncCalSpanBtns() {
  document.querySelectorAll('#cal-span-mode .seg-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.span) === calSpan));
}
document.querySelectorAll('#cal-span-mode .seg-btn').forEach(b => b.addEventListener('click', () => {
  calSpan = Number(b.dataset.span);
  syncCalSpanBtns();
  renderCalendar();
}));
document.getElementById('btn-prev-range').addEventListener('click', () => {
  calAnchorDate = addDays(calAnchorDate, calSpan === 7 ? -7 : -3); renderCalendar();
});
document.getElementById('btn-next-range').addEventListener('click', () => {
  calAnchorDate = addDays(calAnchorDate, calSpan === 7 ? 7 : 3); renderCalendar();
});
document.getElementById('btn-this-week').addEventListener('click', () => {
  calAnchorDate = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate()); renderCalendar();
});
document.getElementById('btn-toggle-work').addEventListener('click', e => {
  state.showWork = !state.showWork;
  e.target.textContent = state.showWork ? '隐藏课表' : '显示课表';
  saveState(); renderCalendar();
});

function getParityForDate(dt) {
  const mon = getMondayOf(dt);
  const diffWeeks = Math.round((mon - new Date('2026-12-07T00:00:00')) / (7 * 86400000));
  return Math.abs(diffWeeks) % 2 === 0 ? 'odd' : 'even';
}

function getVisibleDays() {
  const start = calSpan === 7 ? getMondayOf(calAnchorDate) : addDays(calAnchorDate, -1);
  return Array.from({ length: calSpan }, (_, i) => {
    const dt = addDays(start, i);
    const mon = getMondayOf(dt);
    const dowIdx = (dt.getDay() + 6) % 7;
    const iso = fmtISO(dt);
    return { dt, iso, weekKey: fmtISO(mon), day: dowIdx, dow: DOW_NAMES[dowIdx], md: `${dt.getMonth()+1}/${dt.getDate()}`, dom: dt.getDate(), today: iso === TODAY_ISO, parity: getParityForDate(dt) };
  });
}

function getEventsForDayObj(dObj) {
  const schedule = [...WORK_SCHEDULE, ...(privateSchedule?.restSchedule || [])];
  const work = schedule.filter(e => e.day === dObj.day && (!e.parity || e.parity === dObj.parity) && (state.showWork || e.cat === 'rest'));
  const userEvs = (state.events || []).filter(e => !e._deleted && (e.weekKey || INITIAL_WEEK_KEY) === dObj.weekKey && e.day === dObj.day);
  return [...work, ...userEvs];
}

function getTodosForDayObj(dObj) {
  return (state.dailyTodos || []).filter(t => !t._deleted && (t.weekKey || INITIAL_WEEK_KEY) === dObj.weekKey && t.day === dObj.day).sort((a,b) => (b.pinOrder || 0) - (a.pinOrder || 0));
}

function getLinkBtnLabel(link) {
  if (!link) return '';
  if (link.type === 'continuous') return '继续学习';
  if (link.type === 'drill') return `开始这 ${(link.qIds || []).length || 5} 题`;
  if (link.type === 'paper') return '进入整卷';
  if (link.type === 'miniLesson') return '打开讲练';
  if (link.type === 'lesson') return lessonHasPdf(link) ? '打开讲义' : '查看讲义';
  if (link.type === 'essay') return '开始手写';
  if (link.type === 'memo') return link.cardIds?.length ? '背 ' + link.cardIds.length + ' 张' : '去背卡';
  return '去完成';
}

function recordStudyLog(entry) {
  if (!Array.isArray(state.studyLog)) state.studyLog = [];
  state.studyLog.push({ id: 'SL-' + Date.now() + '-' + Math.floor(Math.random() * 999), date: TODAY_ISO, doneAt: Date.now(), updatedAt: Date.now(), ...entry });
}

function copyTextWithToast(txt, label = '路径') {
  if (!txt) return;
  navigator.clipboard?.writeText(txt).then(() => toast(`已复制${label}`)).catch(() => {
    prompt(`请手动复制${label}：`, txt);
  });
}

function openMiniLesson(link, ctx) {
  const task = state.dailyTodos.find(t => t.id === ctx.todoId);
  openModal(`<div class="mini-lesson">
    <span class="tag tag-blue">${escHtml(link.subtitle)}</span>
    <h2>${escHtml(link.title)}</h2>
    <p>${escHtml(link.intro)}</p>
    ${(link.steps || []).map(step => `<section>
      <b>${escHtml(step.label)}</b>
      <p>${escHtml(step.question)}</p>
      <details><summary>${escHtml(step.action || '核对思路')}</summary>
        <p>${escHtml(step.explanation)}</p>
      </details>
    </section>`).join('')}
    <div class="mini-footer">
      <button class="btn btn-sm" id="leave-mini">关闭</button>
      <button class="btn btn-sm btn-primary" id="finish-mini" ${task?.done ? 'disabled' : ''}>${task?.done ? '已完成' : '完成这节练习'}</button>
    </div></div>`);
  modalBody.scrollTop = 0;
  modalBody.querySelector('#leave-mini').onclick = closeModal;
  modalBody.querySelector('#finish-mini').onclick = () => {
    const current = state.dailyTodos.find(t => t.id === ctx.todoId);
    if (current && !current.done) {
      current.done = true; current.updatedAt = Date.now();
      recordStudyLog({type:'lesson', todoId:current.id, title:link.title, module:link.module, kp:link.kp});
      saveState(); renderCalendar();
    }
    closeModal();
  };
}

function launchTaskLink(link, ctx = {}) {
  if (link?.type === "miniLesson") return openMiniLesson(link, ctx);
  if (link?.type === "continuous") return openContinuousRoute(ctx);
  if (!link) return;
  if (link.type === 'drill') {
    const allMap = new Map(getAllQuestions(true).map(q => [q.id, q]));
    const validIds = (link.qIds || []).filter(id => allMap.has(id));
    if (!validIds.length) {
      return toast('请先点击右上角「私有同步」拉取历年真题库，再直达这组真题');
    }
    switchTab('practice');
    createAndOpenSession({
      title: link.label || `定向刷题（${validIds.length}题）`,
      mode: link.mode || 'exam',
      scope: { linkedEventId: ctx.eventId || null, linkedTodoId: ctx.todoId || null, drillLabel: link.label || '' },
      qIds: validIds
    });
  } else if (link.type === 'paper') {
    const pool = getAllQuestions(true).filter(q => q.paper === link.paperId);
    if (!pool.length) return toast('请先点击右上角「私有同步」拉取历年真题库');
    switchTab('practice');
    createAndOpenSession({
      title: link.label || `${pool[0].source || link.paperId}（${pool.length}题）`,
      mode: link.mode || 'exam',
      scope: { paper: link.paperId, linkedEventId: ctx.eventId || null, linkedTodoId: ctx.todoId || null },
      qIds: pool.map(q => q.id)
    });
  } else if (link.type === 'lesson') {
    openLessonModal(link, ctx);
  } else if (link.type === 'essay') {
    openEssayTaskModal(link, ctx);
  } else if (link.type === 'memo') {
    if (link.cardIds?.length) {
      memoFilter = { type:'ids', ids:link.cardIds, label:link.label || '本次背诵' };
      memoQMode = 'all';
    } else if (link.cat) memoFilter = { type: 'cat', value: link.cat, label: link.cat };
    else if (link.group) memoFilter = { type: 'group', value: link.group, label: link.group };
    memoIdx = 0;
    switchTab('memo');
    requestAnimationFrame(() => document.getElementById('memo-stage').scrollIntoView({block:'start'}));
  }
}

// Use the existing repository credential only in the GitHub request.
// The reader and download link receive a temporary PDF blob, never a token.
function lessonHasPdf(link) {
  return link?.type === 'lesson' && privateLessons.some(l => l.id === link.lessonId && l.pdfAsset);
}

let lessonBlobUrl = '';
async function openPrivatePdf(lec, panel) {
  const { path, page, sha256 } = lec.pdfAsset;
  const status = panel.querySelector('[role="status"]');
  const actions = panel.querySelector('.pdf-actions');
  const retry = panel.querySelector('button');
  const { repo, token, mode } = cloudCfg;
  if (mode !== 'repo' || !token || !repo) {
    status.textContent = '请先在这台设备的「私有同步」中连接题库仓库，再打开讲义。';
    return;
  }
  retry.hidden = true;
  status.textContent = '正在读取私有讲义…';
  // Reserve a tab inside the tap gesture, before Safari loses user activation.
  let tab;
  try {
    tab = window.open('about:blank', '_blank');
    if (tab) {
      tab.opener = null;
      tab.document.title = lec.lesson;
      tab.document.body.textContent = status.textContent;
    }
  } catch { tab?.close(); tab = null; }
  const ctl = new AbortController();
  const timeout = setTimeout(() => ctl.abort(), 25000);
  let problem = '讲义暂时无法加载，请检查网络后重试。';
  try {
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !/^assets\/(?:[\w-]+\/)*[\w-]+\.pdf$/i.test(path) ||
        !Number.isInteger(page) || page < 1 || !/^[a-f0-9]{64}$/.test(sha256)) {
      problem = '讲义目录有误，请先在「私有同步」中立即拉取。';
      throw new Error();
    }
    const res = await fetch('https://api.github.com/repos/' + repo + '/contents/' + path, {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github.raw+json' },
      cache: 'no-store', redirect: 'error', signal: ctl.signal
    });
    if (!res.ok) {
      if ([401, 403, 404].includes(res.status)) problem = '未能读取私有讲义，请检查「私有同步」的仓库与读取权限。';
      throw new Error();
    }
    const bytes = await res.arrayBuffer();
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    if (String.fromCharCode(...new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 5))) !== '%PDF-' ||
        Array.from(digest, x => x.toString(16).padStart(2, '0')).join('') !== sha256) {
      problem = '讲义文件与目录不一致，请在「私有同步」中立即拉取后重试。';
      throw new Error();
    }
    if (token !== cloudCfg.token || repo !== cloudCfg.repo || !panel.isConnected || !modal.classList.contains('open')) {
      tab?.close();
      return;
    }
    if (lessonBlobUrl) URL.revokeObjectURL(lessonBlobUrl);
    lessonBlobUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const reader = panel.querySelector('[data-pdf-open]');
    reader.href = lessonBlobUrl + '#page=' + page;
    const download = panel.querySelector('[download]');
    download.href = lessonBlobUrl;
    download.download = lec.pdf?.split('/').pop() || '讲义.pdf';
    actions.hidden = false;
    status.textContent = '本次从第 ' + page + ' 页开始。若浏览器未跳页，请手动翻到该页。';
    if (tab && !tab.closed) {
      try { tab.location.replace(reader.href); } catch { tab.close(); }
    }
  } catch {
    tab?.close();
    status.textContent = problem;
    retry.hidden = false;
  } finally {
    clearTimeout(timeout);
  }
}

function getContinuousRouteLessons() {
  return (privateLessons || [])
    .filter(l => l && l.track === 'da-continuous' && Number.isFinite(Number(l.routeOrder)))
    .sort((a, b) => Number(a.routeOrder) - Number(b.routeOrder));
}

function isRouteLessonDone(lessonId) {
  if (!lessonId) return false;
  if ((state.studyLog || []).some(l => !l._deleted && l.lessonId === lessonId && l.type === 'lesson')) return true;
  return false;
}

function getRouteProgress(lessonId) {
  return (state.studyLog || []).filter(l => !l._deleted && l.type === 'route-progress' && l.lessonId === lessonId).sort((a,b)=>(b.doneAt || b.updatedAt || 0)-(a.doneAt || a.updatedAt || 0))[0] || null;
}
function openContinuousRoute(ctx = {}) {
  const route = getContinuousRouteLessons();
  const next = route.find(l => !isRouteLessonDone(l.id)) || route[route.length - 1];
  if (!next) return toast('请先点「私有同步」→「立即拉取」载入连续课程路线');
  return openLessonModal({type:'lesson',lessonId:next.id},ctx);
}
function findLinkedEventForLesson(lessonId) {
  if (!lessonId) return null;
  const matches = (state.events || [])
    .filter(e => !e._deleted && !e.flexible && e.link?.lessonId === lessonId)
    .sort((a, b) => String(a.weekKey || '').localeCompare(String(b.weekKey || '')) || (a.day - b.day));
  return matches.find(e => !e.done) || matches[0] || null;
}

function openLessonModal(link, ctx = {}) {
  const lec = privateLessons.find(l => l.id === link.lessonId);
  if (!lec) {
    openModal(`<div class="card-title" style="margin-bottom:8px;">课程讲义定位</div>
      <div style="font-size:13.5px;color:var(--text-2);margin-bottom:14px;">尚未同步课程目录（lessons.json）。请先点右上角「私有同步」→「立即拉取」。</div>
      <div style="display:flex;justify-content:flex-end;"><button class="btn btn-primary" onclick="closeModal()">知道了</button></div>`);
    return;
  }
  const practiceQIds = (Array.isArray(link.practiceQIds) && link.practiceQIds.length)
    ? link.practiceQIds
    : (Array.isArray(lec.practiceQIds) ? lec.practiceQIds : []);
  const practiceLabel = link.practiceLabel || lec.practiceLabel || `${lec.lesson} 课后验收`;
  const hasPractice = practiceQIds.length > 0;
  const alreadyDone = isRouteLessonDone(lec.id);
  const isContinuous = lec.track === 'da-continuous';
  const priorProgress = isContinuous ? getRouteProgress(lec.id) : null;
  const hasStruct = Array.isArray(lec.mustLearn) || Array.isArray(lec.mustDoExamples) || Array.isArray(lec.skipNotes) || lec.acceptance;

  const structHtml = hasStruct ? `
    ${lec.mustLearn?.length ? `<div class="lesson-struct-box"><div style="font-weight:700;color:var(--blue);">必学知识点</div><ul class="lesson-struct-list">${lec.mustLearn.map(x => `<li>${escHtml(x)}</li>`).join('')}</ul></div>` : ''}
    ${lec.mustDoExamples?.length ? `<div class="lesson-struct-box"><div style="font-weight:700;color:var(--text);">必须跟做的例题</div><ul class="lesson-struct-list">${lec.mustDoExamples.map(x => `<li>${escHtml(x)}</li>`).join('')}</ul></div>` : ''}
    ${lec.skipNotes?.length ? `<div class="lesson-struct-box"><div style="font-weight:700;color:var(--text-2);">可以跳过的重复 / 低频内容</div><ul class="lesson-struct-list">${lec.skipNotes.map(x => `<li>${escHtml(x)}</li>`).join('')}</ul></div>` : ''}
    ${lec.acceptance ? `<div class="lesson-struct-box" style="border-color:#c6dafc;background:#f5f9ff;"><div style="font-weight:700;color:var(--blue);">课后验收标准</div><div style="margin-top:4px;">${escHtml(lec.acceptance)}</div></div>` : ''}
  ` : `<div style="font-size:12.5px;font-weight:700;color:var(--text-2);margin-bottom:4px;">讲义主要内容</div>
    <div style="background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:10px 12px;font-size:13.5px;line-height:1.65;margin-bottom:12px;">${escHtml(lec.summary)}</div>`;

  openModal(`<div class="card-title" style="margin-bottom:6px;">${escHtml(lec.lesson)}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
      <span class="tag tag-blue">${escHtml(lec.routeStage || lec.module)}</span>
      <span class="tag">${escHtml(lec.teacher)}</span>
      ${lec.durationRange ? `<span class="tag tag-green">建议 ${escHtml(lec.durationRange)}</span>` : ''}
      ${alreadyDone ? '<span class="tag tag-green">已完成打卡</span>' : ''}
    </div>
    <div style="font-size:12.5px;color:var(--text-2);margin-bottom:10px;"><b>讲义页码：</b>${escHtml(lec.pages)}</div>
    ${lec.pdfAsset ? `<div class="lesson-pdf">
      <div role="status" aria-live="polite"></div>
      <div class="pdf-actions" hidden>
        <a class="btn btn-primary" data-pdf-open target="_blank" rel="noopener noreferrer">打开讲义 PDF</a>
        <a class="btn btn-tonal" download>下载 PDF</a>
      </div>
      <button type="button" class="btn btn-sm btn-tonal" hidden>重新读取</button>
    </div>` : `<div style="font-size:12.5px;font-weight:700;color:var(--text-2);margin-bottom:4px;">讲义目录位置（在 iPad「文件」App 或 Goodnotes 打开）</div>
    <div class="path-copy-box" style="margin-bottom:12px;">
      <span>${escHtml(lec.pdf || '未登记路径')}</span>
      <button class="btn btn-xs btn-tonal" id="btn-copy-pdf">复制路径</button>
    </div>`}
    ${structHtml}
    <div style="font-size:12.5px;font-weight:700;color:var(--text-2);margin-bottom:4px;">${lec.pdfAsset ? '需要帮助时' : '配套视频位置'}</div>
    <div class="path-copy-box" style="margin-bottom:6px;">
      <span style="word-break:break-all;">${escHtml(lec.video || '未登记视频')}</span>
      ${lec.videoFile ? '<button class="btn btn-xs btn-tonal" id="btn-copy-video">复制文件名</button>' : ''}
    </div>
    ${lec.videoDuration ? `<div style="font-size:12px;color:var(--amber);margin-bottom:10px;">视频时长：${escHtml(lec.videoDuration)}</div>` : ''}
    ${lec.videoAnchors?.length ? `<div class="lesson-struct-box"><b>实际核实的章节锚点（约略位置）</b><ul class="lesson-struct-list">${lec.videoAnchors.map(x=>`<li>${escHtml(x)}</li>`).join('')}</ul></div>` : ''}
    ${isContinuous ? `<div class="lesson-struct-box">
      <b>记录本次实际进度（不代表整课掌握）</b>
      ${priorProgress ? `<div style="margin:5px 0;color:var(--text-2);">上次停在：${escHtml(priorProgress.position)} ${escHtml(priorProgress.notes || '')}</div>` : ''}
      <div class="form-row"><label>本次停在哪（播放位置或讲义页码）</label><input class="form-input" id="route-position" placeholder="例如 00:40:30 / P14" value="${escHtml(priorProgress?.position || '')}"></div>
      <div class="form-row"><label>实际学习分钟（可不填）</label><input class="form-input" id="route-minutes" type="number" min="1" max="600" placeholder="不估算"></div>
      <div class="form-row"><label>已掌握 / 还卡在哪（可选）</label><textarea class="form-textarea" id="route-notes" placeholder="下次从这里继续"></textarea></div>
      <button class="btn btn-sm btn-primary" id="btn-route-progress">保存实际停课位置</button>
    </div>` : ''}
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
      <button class="btn btn-sm" onclick="closeModal()">关闭</button>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-sm btn-tonal" id="btn-lesson-done">${isContinuous ? (alreadyDone ? '已验收，可复盘' : '本课理解且会做题，确认掌握') : (alreadyDone ? '再次打卡记录' : '本课学完打卡')}</button>
        ${hasPractice ? `<button class="btn btn-sm btn-primary" id="btn-lesson-drill">去做课后验收 ${practiceQIds.length} 题</button>` : ''}
      </div>
    </div>`);
  if (lec.pdfAsset) {
    const panel = modalBody.querySelector('.lesson-pdf');
    panel.querySelector('button').addEventListener('click', () => openPrivatePdf(lec, panel));
    openPrivatePdf(lec, panel);
  }
  document.getElementById('btn-copy-pdf')?.addEventListener('click', () => copyTextWithToast(lec.pdf, '讲义路径'));
  document.getElementById('btn-copy-video')?.addEventListener('click', () => copyTextWithToast(lec.videoFile, '视频文件名'));
  function readActualMinutes() {
    const raw = document.getElementById('route-minutes')?.value;
    const value = Number(raw);
    return raw && Number.isFinite(value) && value > 0 && value <= 600 ? value : null;
  }
  document.getElementById('btn-route-progress')?.addEventListener('click', () => {
    const position = document.getElementById('route-position').value.trim();
    if (!position) return toast('请填写实际停止的播放位置或讲义页码');
    const minutes = readActualMinutes();
    const notes = document.getElementById('route-notes').value.trim();
    recordStudyLog({type:'route-progress', eventId:ctx.eventId || '', module:lec.module, kp:lec.kp, lessonId:lec.id, title:lec.lesson, position, notes, ...(minutes !== null ? {minutes} : {})});
    const ev = state.events.find(e => e.id === ctx.eventId);
    if (ev?.flexible) { ev.done = true; ev.updatedAt = Date.now(); }
    saveState(); renderCalendar(); closeModal(); toast('已保存实际停课位置，下次从这里继续');
  });
  document.getElementById('btn-lesson-done').addEventListener('click', () => {
    if (isContinuous && alreadyDone) return closeModal();
    const targetEvId = ctx.eventId || (!isContinuous ? findLinkedEventForLesson(lec.id)?.id : '') || '';
    if (targetEvId) {
      const ev = state.events.find(e => e.id === targetEvId);
      if (ev && !ev.done) { ev.done = true; ev.updatedAt = Date.now(); }
    }
    const actualMinutes = isContinuous ? readActualMinutes() : null;
    recordStudyLog({ type: 'lesson', eventId: targetEvId, module: lec.module, kp: lec.kp, lessonId: lec.id, title: lec.lesson, ...(actualMinutes !== null ? {minutes:actualMinutes} : {}) });
    saveState(); renderCalendar();
    if (document.getElementById('planner-roadmap-wrap')?.style.display === 'block') renderRoadmap();
    closeModal(); toast(`已打卡：${lec.lesson}`);
  });
  document.getElementById('btn-lesson-drill')?.addEventListener('click', () => {
    closeModal();
    launchTaskLink({ type: 'drill', qIds: practiceQIds, label: practiceLabel, mode: 'exam' }, ctx);
  });
}

function openEssayTaskModal(link, ctx = {}) {
  let remain = (link.durationMin || 40) * 60, running = false, handle = null;
  openModal(`<div class="card-title" style="margin-bottom:6px;">综应手写任务 · ${escHtml(link.part || '案例分析')}</div>
    <div style="display:flex;align-items:center;gap:10px;margin:10px 0 12px;">
      <span class="timer-pill" id="es-clock">${fmtDur(remain)}</span>
      <button class="btn btn-sm btn-primary" id="es-start">开始 ${link.durationMin || 40}m 计时</button>
      <span class="tag tag-purple">${escHtml(link.pages || '见题卷')}</span>
    </div>
    <div style="font-size:12.5px;font-weight:700;color:var(--text-2);margin-bottom:4px;">原题 PDF 目录位置</div>
    <div class="path-copy-box" style="margin-bottom:12px;">
      <span>${escHtml(link.pdf || '见 02_综应中学/整卷真题与模考/')}</span>
      <button class="btn btn-xs btn-tonal" id="btn-copy-es">复制路径</button>
    </div>
    <div style="font-size:12.5px;color:var(--text-2);margin-bottom:14px;">写完后将拍照或 Goodnotes 导出 PDF 放到 <code>02_学习资料/综应/</code> 对应板块，交给答疑辅导老师估分。</div>
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
      <button class="btn btn-sm" id="es-close">关闭</button>
      <button class="btn btn-sm btn-primary" id="es-done">手写完成（打卡）</button>
    </div>`);
  document.getElementById('btn-copy-es').addEventListener('click', () => copyTextWithToast(link.pdf, 'PDF路径'));
  document.getElementById('es-close').addEventListener('click', () => { clearInterval(handle); closeModal(); });
  document.getElementById('es-start').addEventListener('click', e => {
    running = !running; e.target.textContent = running ? '暂停计时' : '继续计时';
    clearInterval(handle);
    if (running) handle = setInterval(() => {
      if (remain > 0) remain -= 1;
      const el = document.getElementById('es-clock');
      if (el) el.textContent = fmtDur(remain); else clearInterval(handle);
    }, 1000);
  });
  document.getElementById('es-done').addEventListener('click', () => {
    clearInterval(handle);
    if (ctx.eventId) {
      const ev = state.events.find(e => e.id === ctx.eventId);
      if (ev) { ev.done = true; ev.updatedAt = Date.now(); }
    }
    recordStudyLog({ type: 'essay', eventId: ctx.eventId || '', module: '综应中学', kp: link.part || '案例分析', paperId: link.paperId || '', minutes: link.durationMin || 40 });
    saveState(); renderCalendar(); closeModal(); toast('已打卡综应手写任务');
  });
}

function renderSecretaryReport() {
  const el = document.getElementById('secretary-report-card');
  if (!el) return;
  if (!latestSecretaryReport) {
    if (cloudCfg.token && cloudCfg.mode === 'repo') {
      el.style.display = 'block';
      el.innerHTML = `<div class="report-banner-top">
        <div class="report-banner-title"><span>每日学习小秘</span><span class="tag tag-blue">00:35 自动运行</span></div>
        <span style="font-size:12px;color:var(--text-2);">已接入云端自动复盘，明早将在此展示首份日报与日历微调</span>
      </div>`;
    } else {
      el.style.display = 'none';
    }
    return;
  }
  const rep = latestSecretaryReport;
  const hasAdj = Array.isArray(rep.adjustments) && rep.adjustments.length > 0;
  const canUndo = hasAdj && !rep.undone && Array.isArray(rep.undoSnapshot) && rep.undoSnapshot.length > 0;
  el.style.display = 'block';
  el.innerHTML = `<div class="report-banner-top">
      <div class="report-banner-title">
        <span>学习小秘日报 · ${escHtml(rep.date)}</span>
        ${rep.polishedByAI ? '<span class="tag tag-purple">DeepSeek 润色</span>' : '<span class="tag tag-blue">自动生成</span>'}
        ${hasAdj ? `<span class="tag tag-amber">已调整 ${rep.adjustments.length} 项日程</span>` : ''}
      </div>
      <div style="display:flex;gap:6px;align-items:center;">
        ${canUndo ? '<button class="btn btn-xs btn-danger" id="btn-undo-sec">一键撤销调整</button>' : (rep.undone ? '<span class="tag">已撤销调整</span>' : '')}
      </div>
    </div>
    <div class="report-banner-body">${escHtml(rep.summaryText)}</div>`;
  document.getElementById('btn-undo-sec')?.addEventListener('click', () => {
    if (!confirm('确认撤销小秘昨晚的日历调整，恢复原日程吗？')) return;
    const nowTs = Date.now();
    (rep.undoSnapshot || []).forEach(snap => {
      const idx = state.events.findIndex(e => e.id === snap.id);
      const restored = { ...snap, updatedAt: nowTs };
      if (idx >= 0) state.events[idx] = restored; else state.events.push(restored);
    });
    rep.undone = true;
    saveState();
    renderCalendar();
    toast('已撤销小秘调整并恢复原日程');
  });
}

function switchPlannerMode(mode) {
  document.querySelectorAll('#planner-mode .seg-btn').forEach(x => x.classList.toggle('active', x.dataset.pmode === mode));
  const isCal = mode === 'cal';
  document.getElementById('planner-week-wrap').style.display = isCal ? 'block' : 'none';
  document.getElementById('week-controls').style.display = isCal ? 'flex' : 'none';
  document.getElementById('week-nav-bar').style.display = isCal ? 'flex' : 'none';
  document.getElementById('cal-span-mode').style.display = isCal ? 'inline-flex' : 'none';
  document.getElementById('planner-roadmap-wrap').style.display = isCal ? 'none' : 'block';
  if (!isCal) renderRoadmap();
}

function renderContinueLearningCard() {
  const el = document.getElementById('continue-learning-card');
  if (!el) return;
  const route = getContinuousRouteLessons();
  if (!route.length) {
    el.style.display = 'block';
    el.innerHTML = `<div class="continue-top" style="margin-bottom:0;">
      <div class="continue-title"><span>继续学习入口</span><span class="tag tag-blue">单模块连续路线</span></div>
      <div class="continue-actions">
        <span style="font-size:12.5px;color:var(--text-2);">连接「私有同步」后加载个人课程路线与讲义页码</span>
        <button class="btn btn-sm btn-primary" id="btn-cont-sync">打开私有同步</button>
      </div>
    </div>`;
    document.getElementById('btn-cont-sync')?.addEventListener('click', () => document.getElementById('btn-cloud-sync')?.click());
    return;
  }
  const doneCnt = route.filter(l => isRouteLessonDone(l.id)).length;
  const pct = Math.round((doneCnt / route.length) * 100);
  const nextLec = route.find(l => !isRouteLessonDone(l.id)) || route[route.length - 1];
  const allDone = doneCnt === route.length;
  const linkedEv = (state.events || []).find(e => !e._deleted && !e.done && e.flexible && e.weekKey === INITIAL_WEEK_KEY && e.day === (TODAY.getDay()+6)%7) || null;
  const prior = getRouteProgress(nextLec.id);
  const schedHint = linkedEv && !linkedEv.done ? `已排期：${linkedEv.weekKey} ${DOW_NAMES[linkedEv.day]} ${linkedEv.start}–${linkedEv.end}` : '可随时从此处连续进入，不依赖当天是否有日程';

  el.style.display = 'block';
  el.innerHTML = `<div class="continue-top">
      <div class="continue-title">
        <span>继续学习 · 资料分析连续路线</span>
        <span class="tag tag-blue">已完成 ${doneCnt} / ${route.length} 课</span>
        <span class="tag">${escHtml(nextLec.routeStage || '核心主线')}</span>
      </div>
      <span style="font-size:12px;color:var(--text-2);">每次 45–90 分钟 · 暂不跨模块</span>
    </div>
    <div class="continue-progress"><span style="width:${pct}%;"></span></div>
    <div class="continue-next-box">
      <div class="continue-next-info">
        <div class="continue-next-name">${allDone ? '🎉 已完成全部 15 课，可复盘或进入整卷诊断' : `下一节：${escHtml(nextLec.lesson)}`}</div>
        <div class="continue-next-meta">
          <div>讲义：${escHtml(nextLec.pages)}</div>
          <div>视频：${escHtml(nextLec.videoFile || nextLec.video)} · <span style="color:var(--amber);">${escHtml(nextLec.videoDuration || "时长未核实")}</span></div>
          ${prior ? `<div>上次停在：${escHtml(prior.position)} ${escHtml(prior.notes || "")}</div>` : "<div>未记录停课位置，从完整方法开始。</div>"}
          <div>${escHtml(schedHint)}</div>
        </div>
      </div>
      <div class="continue-actions">
        <button class="btn btn-sm btn-tonal" id="btn-cont-route">查看全部 ${route.length} 课</button>
        <button class="btn btn-sm btn-primary" id="btn-cont-go">${allDone ? '复看总收口' : '继续学习 →'}</button>
      </div>
    </div>`;
  document.getElementById('btn-cont-go')?.addEventListener('click', () => {
    openLessonModal({ type: 'lesson', lessonId: nextLec.id, practiceQIds: nextLec.practiceQIds, practiceLabel: nextLec.practiceLabel }, linkedEv ? { eventId: linkedEv.id } : {});
  });
  document.getElementById('btn-cont-route')?.addEventListener('click', () => switchPlannerMode('roadmap'));
}

function renderTodayCard() {
  renderSecretaryReport();
  renderContinueLearningCard();
  const todayObj = { dt: TODAY, iso: TODAY_ISO, weekKey: INITIAL_WEEK_KEY, day: (TODAY.getDay() + 6) % 7, dow: DOW_NAMES[(TODAY.getDay() + 6) % 7], parity: getParityForDate(TODAY) };
  const userEvs = (state.events || []).filter(e => !e._deleted && (e.weekKey || INITIAL_WEEK_KEY) === todayObj.weekKey && e.day === todayObj.day).sort((a,b) => timeToMin(a.start) - timeToMin(b.start));
  const todos = getTodosForDayObj(todayObj);
  const items = [
    ...userEvs.map(e => ({ kind:'ev', id:e.id, text:`${e.start}–${e.end} ${e.title}`, done:e.done, tag:e.cat==='essay'?'综应':e.cat==='health'?'运动':'职测', link:e.link || null, score:e.scoreSummary || '' })),
    ...todos.map(t => ({ kind:'td', id:t.id, pinOrder:t.pinOrder, text:t.text, done:t.done, tag:'待办', link:t.link || null, score:'' }))
  ];
  const core = items.sort((a,b) => (b.pinOrder || 0) - (a.pinOrder || 0)).slice(0, 3);
  const extraCount = Math.max(0, items.length - 3);
  const doneCnt = items.filter(x => x.done).length;
  const box = document.getElementById('today-summary-card');
  box.innerHTML = `<div class="today-card-top">
      <div class="today-title">
        <span>今日聚焦 · ${TODAY.getMonth()+1}月${TODAY.getDate()}日 ${todayObj.dow}（${todayObj.parity==='odd'?'单周':'双周'}）</span>
        <span class="tag tag-blue">${userEvs.some(e=>e.flexible) ? "弹性学习时段" : `已完成 ${doneCnt}/${items.length}`}</span>
      </div>
      <div style="font-size:12px;color:var(--text-2);">午休按实际，醒来再学习；22:00 后休息</div>
    </div>
    ${core.length ? `<div class="today-tasks">${core.map((it, idx) => `
      <div class="today-task-item ${it.done?'done':''}" data-tkind="${it.kind}" data-tid="${it.id}">
        ${lessonHasPdf(it.link) || ['continuous','lesson'].includes(it.link?.type) || it.link?.type === 'miniLesson' || it.link?.cardIds?.length
          ? `<button class="mini-box" aria-label="标记完成" aria-pressed="${!!it.done}">${it.done?'✓':''}</button>`
          : `<span class="mini-box">${it.done?'✓':''}</span>`}
        <div style="flex:1;min-width:0;">
          <div style="font-size:13.5px;font-weight:600;line-height:1.4;">${escHtml(it.text)}</div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:5px;">
            <span class="tag">${it.tag}</span>
            ${it.score ? `<span class="tag tag-green">${escHtml(it.score)}</span>` : ''}
            ${it.link ? `<button class="task-launch-btn" data-tlaunch="${idx}">${escHtml(getLinkBtnLabel(it.link))} →</button>` : ''}
          </div>
        </div>
      </div>`).join('')}</div>` : '<div style="font-size:13px;color:var(--text-2);">今天没有固定学习任务，可自由安排或休息。</div>'}
    <div class="today-meta">
      ${extraCount ? `<span>其余可选/待办：${extraCount} 项（见下方日程表）</span>` : ''}
      <span>自由缓冲：午休与晚间 22:00 后默认留白</span>
    </div>`;
  box.querySelectorAll('.today-task-item').forEach((el, idx) => el.addEventListener('click', e => {
    if ((lessonHasPdf(core[idx].link) || ['continuous','lesson'].includes(core[idx].link?.type) || core[idx].link?.type === 'miniLesson' || core[idx].link?.cardIds?.length) && !e.target.closest('.mini-box')) {
      launchTaskLink(core[idx].link, core[idx].kind === 'ev' ? { eventId: core[idx].id } : { todoId: core[idx].id });
      return;
    }
    if (el.dataset.tkind === 'ev') toggleStudyEvent(el.dataset.tid);
    else toggleDailyTodo(el.dataset.tid);
  }));
  box.querySelectorAll('[data-tlaunch]').forEach(btn => btn.addEventListener('click', e => {
    e.stopPropagation();
    const it = core[Number(btn.dataset.tlaunch)];
    if (it && it.link) launchTaskLink(it.link, it.kind === 'ev' ? { eventId: it.id } : { todoId: it.id });
  }));
}

function renderCalendar() {
  syncCalSpanBtns();
  renderTodayCard();
  const days = getVisibleDays();
  const shell = document.getElementById('cal-shell');
  shell.style.setProperty('--cal-cols', days.length);
  const parityLabel = days[Math.floor(days.length / 2)].parity === 'odd' ? '单周' : '双周';
  document.getElementById('week-range-lbl').textContent = `${days[0].md} – ${days[days.length - 1].md}（${parityLabel}）`;
  document.getElementById('btn-toggle-work').textContent = state.showWork ? '隐藏课表' : '显示课表';

  document.getElementById('cal-header').innerHTML = '<div></div>' + days.map(d => `
    <div class="cal-day-head ${d.today?'today':''}">
      <div class="dow">${d.dow}</div>
      <div class="dom">${d.dom}</div>
    </div>`).join('');

  let alldayHtml = '<div class="cal-allday-lbl">当日<br>待办</div>';
  days.forEach((d, idx) => {
    const dayTodos = getTodosForDayObj(d);
    alldayHtml += `<div class="cal-allday-cell">
      ${dayTodos.map(t => `<div class="cal-check-chip ${t.done?'done':''}" data-todo="${t.id}">
        <span class="mini-box">${t.done?'✓':''}</span>
        <div style="flex:1;min-width:0;">
          <div style="word-break:break-word;">${escHtml(t.text)}</div>
          ${t.link ? `<button class="ev-launch-pill" style="color:var(--blue);border-color:#aecbfa;" data-tdlaunch="${t.id}">${escHtml(getLinkBtnLabel(t.link))} →</button>` : ''}
        </div>
      </div>`).join('')}
      <button class="add-day-todo" data-addidx="${idx}">+ 待办</button>
    </div>`;
  });
  const alldayRow = document.getElementById('cal-allday-row');
  alldayRow.innerHTML = alldayHtml;
  alldayRow.querySelectorAll('.cal-check-chip').forEach(el => el.addEventListener('click', e => {
    const td = state.dailyTodos.find(t => t.id === el.dataset.todo);
    if (td?.link?.cardIds?.length && !e.target.closest('.mini-box')) return launchTaskLink(td.link, {todoId:td.id});
    toggleDailyTodo(el.dataset.todo);
  }));
  alldayRow.querySelectorAll('[data-tdlaunch]').forEach(btn => btn.addEventListener('click', e => {
    e.stopPropagation();
    const td = (state.dailyTodos || []).find(t => t.id === btn.dataset.tdlaunch);
    if (td && td.link) launchTaskLink(td.link, { todoId: td.id });
  }));
  alldayRow.querySelectorAll('.add-day-todo').forEach(btn => btn.addEventListener('click', () => openAddTodoModal(days[Number(btn.dataset.addidx)])));

  const startBase = 6 * 60, topOffset = 8, pxPerHour = 44;
  let timesHtml = '<div class="cal-times">';
  for (let h = 6; h <= 22; h++) timesHtml += `<div class="cal-time-label" style="top:${topOffset + (h - 6) * pxPerHour}px">${String(h).padStart(2,'0')}:00</div>`;
  timesHtml += '</div>';

  let colsHtml = '';
  days.forEach(d => {
    const evs = getEventsForDayObj(d);
    const evHtml = evs.map(e => {
      const dur = Math.max(15, timeToMin(e.end) - timeToMin(e.start));
      const top = topOffset + Math.max(0, (timeToMin(e.start) - startBase) / 60 * pxPerHour);
      const isUser = !e.id.startsWith('w-') && !e.id.startsWith('r-');
      const rawH = dur / 60 * pxPerHour - 2;
      const height = isUser ? Math.max(52, rawH) : Math.max(20, rawH);
      if (!isUser) {
        return `<div class="cal-event is-work ev-${e.cat}" style="top:${top}px;height:${height}px;">
          <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${e.start} ${escHtml(e.title)}</div>
        </div>`;
      }
      return `<div class="cal-event is-user ev-${e.cat} ${e.done?'done':''}" style="top:${top}px;min-height:${height}px;" data-evid="${e.id}">
        <button class="ev-check-hit" data-evcheck="${e.id}" title="标记完成"><span class="ev-check-box"></span></button>
        <div class="ev-body" data-evdetail="${e.id}">
          <div class="ev-time">${e.start}–${e.end}</div>
          <div class="ev-title">${escHtml(e.title)}</div>
          ${e.scoreSummary ? `<div class="ev-score-badge">${escHtml(e.scoreSummary)}</div>` : ''}
          ${e.link ? `<button class="ev-launch-pill" data-evlaunch="${e.id}">${escHtml(getLinkBtnLabel(e.link))} →</button>` : ''}
        </div>
      </div>`;
    }).join('');
    colsHtml += `<div class="cal-col">${evHtml}</div>`;
  });
  const body = document.getElementById('cal-body');
  body.innerHTML = timesHtml + colsHtml;
  body.querySelectorAll('[data-evcheck]').forEach(btn => btn.addEventListener('click', e => {
    e.stopPropagation(); toggleStudyEvent(btn.dataset.evcheck);
  }));
  body.querySelectorAll('[data-evlaunch]').forEach(btn => btn.addEventListener('click', e => {
    e.stopPropagation();
    const ev = (state.events || []).find(x => x.id === btn.dataset.evlaunch);
    if (ev && ev.link) launchTaskLink(ev.link, { eventId: ev.id });
  }));
  body.querySelectorAll('[data-evdetail]').forEach(el => el.addEventListener('click', () => openEventDetailModal(el.dataset.evdetail)));
}

function toggleStudyEvent(id) {
  const ev = (state.events || []).find(e => e.id === id); if (!ev) return;
  ev.done = !ev.done; ev.updatedAt = Date.now();
  saveState(); renderCalendar();
  toast(ev.done ? (ev.flexible ? '已记录本次安排，课程掌握需单独确认' : `已完成：${ev.title}`) : '已取消完成');
}
function toggleDailyTodo(id) {
  const t = (state.dailyTodos || []).find(x => x.id === id); if (!t) return;
  t.done = !t.done; t.updatedAt = Date.now();
  saveState(); renderCalendar();
}

function openEventDetailModal(id) {
  const ev = (state.events || []).find(e => e.id === id); if (!ev) return;
  openModal(`<div class="card-title" style="margin-bottom:8px;">${escHtml(ev.title)}</div>
    <div style="font-size:13px;color:var(--text-2);margin-bottom:12px;">${DOW_NAMES[ev.day]} ${ev.start}–${ev.end} · 状态：${ev.flexible ? (ev.done?'已记录':'弹性时段') : (ev.done?'已完成':'待完成')}${ev.scoreSummary ? ` · 成绩：${escHtml(ev.scoreSummary)}` : ''}</div>
    ${ev.detail ? `<div class="lesson-struct-box">${escHtml(ev.detail)}</div>` : ""}
    ${ev.link ? `<div style="margin-bottom:14px;"><button class="btn btn-primary" id="ed-launch" style="width:100%;">${escHtml(getLinkBtnLabel(ev.link))} →</button></div>` : ''}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
      <div class="form-row"><label>开始时间</label><input class="form-input" id="ed-start" type="time" value="${ev.start}"></div>
      <div class="form-row"><label>结束时间</label><input class="form-input" id="ed-end" type="time" value="${ev.end}"></div>
    </div>
    <div class="form-row"><label>星期</label><select class="form-select" id="ed-day">${DOW_NAMES.map((n,i)=>`<option value="${i}" ${ev.day===i?'selected':''}>${n}</option>`).join('')}</select></div>
    <div class="form-row"><label>标题</label><input class="form-input" id="ed-title" value="${escHtml(ev.title)}"></div>
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:14px;">
      <button class="btn btn-sm btn-danger" id="ed-del">删除</button>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-sm btn-tonal" id="ed-toggle">${ev.done?'标为未完成':'标记完成'}</button>
        <button class="btn btn-sm btn-primary" id="ed-save">保存修改</button>
      </div>
    </div>`);
  document.getElementById('ed-launch')?.addEventListener('click', () => { closeModal(); launchTaskLink(ev.link, { eventId: ev.id }); });
  document.getElementById('ed-toggle').addEventListener('click', () => { toggleStudyEvent(id); closeModal(); });
  document.getElementById('ed-del').addEventListener('click', () => { ev._deleted = true; ev.updatedAt = Date.now(); saveState(); renderCalendar(); closeModal(); toast('已删除日程'); });
  document.getElementById('ed-save').addEventListener('click', () => {
    ev.start = document.getElementById('ed-start').value || ev.start;
    ev.end = document.getElementById('ed-end').value || ev.end;
    ev.day = Number(document.getElementById('ed-day').value);
    ev.title = document.getElementById('ed-title').value.trim() || ev.title;
    ev.updatedAt = Date.now(); saveState(); renderCalendar(); closeModal(); toast('日程已更新');
  });
}

function openAddTodoModal(dObj) {
  openModal(`<div class="card-title" style="margin-bottom:12px;">添加当日待办（${dObj.dow} ${dObj.md}）</div>
    <div class="form-row"><label>待办内容</label><input class="form-input" id="nt-text" placeholder="例如：背 10 分钟百化分 / 刷 10 道资料分析"></div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="nt-save">添加</button></div>`);
  document.getElementById('nt-save').addEventListener('click', () => {
    const text = document.getElementById('nt-text').value.trim(); if (!text) return toast('请填写内容');
    state.dailyTodos.push({ id:'td-' + Date.now(), weekKey:dObj.weekKey, day:dObj.day, text, done:false, updatedAt:Date.now() });
    saveState(); renderCalendar(); closeModal(); toast('已添加到日历待办');
  });
}

document.getElementById('btn-add-event').addEventListener('click', () => {
  const days = getVisibleDays();
  openModal(`<div class="card-title" style="margin-bottom:14px;">添加学习日程</div>
    <div class="form-row"><label>日期</label><select class="form-select" id="ne-day">${days.map((d,i)=>`<option value="${i}" ${d.today?'selected':''}>${d.dow} (${d.md})</option>`).join('')}</select></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;"><div class="form-row"><label>开始</label><input class="form-input" id="ne-start" type="time" value="19:30"></div><div class="form-row"><label>结束</label><input class="form-input" id="ne-end" type="time" value="20:30"></div></div>
    <div class="form-row"><label>类型</label><select class="form-select" id="ne-cat"><option value="study">职测学习（蓝）</option><option value="essay">综应纸笔（紫）</option><option value="health">运动健康（绿）</option></select></div>
    <div class="form-row"><label>标题</label><input class="form-input" id="ne-title" placeholder="例如：资料分析专题练习"></div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="ne-save">保存</button></div>`);
  document.getElementById('ne-save').addEventListener('click', () => {
    const title = document.getElementById('ne-title').value.trim(); if (!title) return toast('请填写标题');
    const dObj = days[Number(document.getElementById('ne-day').value)];
    state.events.push({ id:'s-' + Date.now(), weekKey:dObj.weekKey, day:dObj.day, start:document.getElementById('ne-start').value, end:document.getElementById('ne-end').value, cat:document.getElementById('ne-cat').value, title, done:false, updatedAt:Date.now() });
    saveState(); renderCalendar(); closeModal(); toast('已添加到日程表');
  });
});

function renderRoadmap() {
  const route = getContinuousRouteLessons();
  let routeHtml = '';
  if (route.length) {
    const firstUndoneId = route.find(l => !isRouteLessonDone(l.id))?.id || '';
    const groups = [];
    const byStage = new Map();
    route.forEach(l => {
      const st = l.routeStage || '连续课程';
      if (!byStage.has(st)) { const arr = []; byStage.set(st, arr); groups.push([st, arr]); }
      byStage.get(st).push(l);
    });
    const doneCnt = route.filter(l => isRouteLessonDone(l.id)).length;
    routeHtml = `<div class="route-stage-box" style="border-color:#c6dafc;background:linear-gradient(180deg,#f7faff 0%,var(--surface) 100%);">
      <div class="route-stage-head">
        <div>
          <div style="font-size:15.5px;font-weight:700;">${escHtml(route[0]?.course || '资料分析连续课程路线')}</div>
          <div style="font-size:12.5px;color:var(--text-2);margin-top:2px;">每次 45–90 分钟连续听练，点击任意课次查看必学页码、例题、跳过项与验收标准；视频时长和章节锚点以核实的实际画面为准。</div>
        </div>
        <span class="tag tag-blue">总进度 ${doneCnt} / ${route.length}</span>
      </div>
      ${groups.map(([stage, list]) => `
        <div style="font-size:12.5px;font-weight:700;color:var(--text-2);margin:12px 0 6px;">${escHtml(stage)}（${list.filter(x => isRouteLessonDone(x.id)).length}/${list.length}）</div>
        <div class="route-lesson-list">
          ${list.map(l => {
            const done = isRouteLessonDone(l.id);
            const isNext = !done && l.id === firstUndoneId;
            return `<div class="route-lesson-row ${done ? 'is-done' : ''} ${isNext ? 'is-next' : ''}" data-route-lec="${escHtml(l.id)}">
              <div class="route-lesson-main">
                <div class="route-lesson-title">${escHtml(l.lesson)}</div>
                <div class="route-lesson-sub">${escHtml(l.pages)} · 建议 ${escHtml(l.durationRange || `${l.estMin || 60} 分钟`)}</div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                ${done ? '<span class="tag tag-green">已完成</span>' : (isNext ? '<span class="tag tag-blue">下一节</span>' : '<span class="tag">待学</span>')}
                <span style="font-size:12px;color:var(--blue);font-weight:600;">打开 ›</span>
              </div>
            </div>`;
          }).join('')}
        </div>`).join('')}
    </div>`;
  }
  const phasesHtml = ROADMAP_PHASES.map(p => `<div class="phase-card ${p.current?'current':''}">
    <div><div class="phase-date">${p.date}</div><span class="tag ${p.badgeClass}">${p.status}</span></div>
    <div><div style="font-size:15.5px;font-weight:700;margin-bottom:4px;">${p.title}</div><div style="font-size:13.5px;color:var(--text-2);line-height:1.65;">${p.desc}</div></div></div>`).join('');
  const wrap = document.getElementById('roadmap-list');
  wrap.innerHTML = routeHtml + phasesHtml;
  wrap.querySelectorAll('[data-route-lec]').forEach(row => row.addEventListener('click', () => {
    const id = row.dataset.routeLec;
    const lec = privateLessons.find(l => l.id === id);
    const ev = findLinkedEventForLesson(id);
    if (lec) openLessonModal({ type: 'lesson', lessonId: lec.id, practiceQIds: lec.practiceQIds, practiceLabel: lec.practiceLabel }, ev ? { eventId: ev.id } : {});
  }));
}
document.querySelectorAll('#planner-mode .seg-btn').forEach(b => b.addEventListener('click', () => {
  switchPlannerMode(b.dataset.pmode);
}));

/* =========================================================
   6. MEMO (FSRS CLOZE CARDS)
   ========================================================= */
let memoFilter = { type:'all', value:'全部', label:'全部知识点' }, memoQMode = 'due', memoIdx = 0;
function isCardDue(c, now) {
  return (!c.optIn || c.reps > 0) && (!c.due || c.due <= now);
}
function getActiveCards() {
  const cards = (state.cards || []).filter(c => !c._deleted);
  const retired = new Set(cards.flatMap(c => c.supersedes || []));
  return cards.filter(c => !retired.has(c.id));
}
function getMemoFiltered() {
  if (memoFilter.type === 'ids') {
    const cards = new Map(getActiveCards().map(c => [c.id,c]));
    return memoFilter.ids.map(id => cards.get(id)).filter(Boolean);
  }
  const now = Date.now();
  return getActiveCards().filter(c => (memoFilter.type === 'all' || (memoFilter.type === 'group' && (c.group || '其他') === memoFilter.value) || (memoFilter.type === 'cat' && c.cat === memoFilter.value)) && (memoQMode !== 'due' || isCardDue(c, now)));
}
function renderMemoNav() {
  const active = getActiveCards();
  const groups = {};
  active.forEach(c => { const g = c.group || '其他'; if (!groups[g]) groups[g] = {}; groups[g][c.cat] = (groups[g][c.cat] || 0) + 1; });
  let navHtml = `<div class="side-group-title">总览</div><button class="side-link ${memoFilter.type==='all'?'active':''}" data-mtype="all" data-mval="全部" data-mlbl="全部知识点"><span>全部背诵卡</span><span class="side-count">${active.length}</span></button>`;
  let optHtml = `<option value="all|全部|全部知识点" ${memoFilter.type==='all'?'selected':''}>全部背诵卡 (${active.length})</option>`;
  Object.entries(groups).forEach(([gName, cats]) => {
    const gTotal = Object.values(cats).reduce((a, b) => a + b, 0);
    navHtml += `<div class="side-group-title">${escHtml(gName)}</div><button class="side-link ${memoFilter.type==='group'&&memoFilter.value===gName?'active':''}" data-mtype="group" data-mval="${escHtml(gName)}" data-mlbl="${escHtml(gName)}（全部）"><span>全部${escHtml(gName.split(' ')[0])}</span><span class="side-count">${gTotal}</span></button>`;
    optHtml += `<optgroup label="${escHtml(gName)}">`;
    Object.entries(cats).forEach(([cat, cnt]) => {
      const isAct = memoFilter.type === 'cat' && memoFilter.value === cat;
      navHtml += `<button class="side-link ${isAct?'active':''}" data-mtype="cat" data-mval="${escHtml(cat)}" data-mlbl="${escHtml(cat)}"><span>${escHtml(cat)}</span><span class="side-count">${cnt}</span></button>`;
      optHtml += `<option value="cat|${escHtml(cat)}|${escHtml(cat)}" ${isAct?'selected':''}>${escHtml(cat)} (${cnt})</option>`;
    });
    optHtml += `</optgroup>`;
  });
  const nav = document.getElementById('memo-side-nav'); nav.innerHTML = navHtml;
  nav.querySelectorAll('.side-link').forEach(b => b.addEventListener('click', () => { memoFilter = { type:b.dataset.mtype, value:b.dataset.mval, label:b.dataset.mlbl }; memoIdx = 0; renderMemo(); }));
  const msel = document.getElementById('memo-mobile-select'); msel.innerHTML = (memoFilter.type === 'ids' ? '<option disabled selected>日程指定卡片</option>' : '') + optHtml;
  msel.onchange = () => { const [type, value, label] = msel.value.split('|'); memoFilter = { type, value, label }; memoIdx = 0; renderMemo(); };
}
function renderClozeLines(rawText) {
  const lines = String(rawText || '').split('\n').map(l => l.trim()).filter(Boolean);
  const fmt = s => escHtml(s).replace(/\{\{(.*?)\}\}/g, '<span class="cloze" tabindex="0">$1</span>');
  return lines.length <= 1 ? `<div>${fmt(rawText)}</div>` : `<ul class="fc-list">${lines.map(l => `<li>${fmt(l)}</li>`).join('')}</ul>`;
}
function renderMemo() {
  const now = Date.now(), active = getActiveCards();
  document.getElementById('st-due').textContent = active.filter(c => isCardDue(c, now)).length;
  document.getElementById('st-mastered').textContent = active.filter(c => (c.stability || 0) >= 6).length;
  document.getElementById('st-total').textContent = active.length;
  document.getElementById('st-reviewed').textContent = state.reviewedToday;
  document.getElementById('memo-cur-heading').textContent = memoFilter.label;

  renderMemoNav();
  const queue = getMemoFiltered(), stage = document.getElementById('memo-stage');
  const direct = memoFilter.type === 'ids';
  document.querySelectorAll('#memo-queue-mode .seg-btn').forEach(x => x.classList.toggle('active', !direct && x.dataset.qmode === memoQMode));
  if (direct && queue.length !== memoFilter.ids.length) {
    stage.innerHTML = '<div class="flashcard">正在等待指定卡片。若未出现，请用「私有同步」重新拉取。<button class="btn" id="memo-back">回日历</button></div>';
    stage.querySelector('#memo-back').onclick = () => switchTab('planner');
    return;
  }
  if (!queue.length) {
    stage.innerHTML = `<div class="flashcard" style="text-align:center;padding:40px 24px;"><div style="font-size:17px;font-weight:700;margin-bottom:14px;">当前没有到期卡片</div><button class="btn btn-tonal" id="btn-switch-all">浏览本组全部卡片</button></div>`;
    document.getElementById('btn-switch-all').addEventListener('click', () => { memoQMode = 'all'; document.querySelectorAll('#memo-queue-mode .seg-btn').forEach(x => x.classList.toggle('active', x.dataset.qmode === 'all')); renderMemo(); });
    return;
  }
  if (memoIdx >= queue.length) memoIdx = 0;
  const card = queue[memoIdx];
  stage.innerHTML = `<div class="flashcard" data-card-id="${escHtml(card.id)}">
    <div class="fc-top">
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;"><span class="tag ${(card.group||'').includes('职测')?'tag-blue':'tag-purple'}">${escHtml(card.cat)}</span><span class="tag">${escHtml(card.source)}</span><span class="tag">${memoIdx+1} / ${queue.length}</span></div>
      <div style="display:flex;gap:6px;"><button class="btn btn-sm" id="btn-toggle-hint">${card.mnemonic ? "怎么用" : "提示"}</button><button class="btn btn-sm btn-tonal" id="btn-reveal-all">全部揭示</button></div>
    </div>
    <div class="fc-title">${escHtml(card.title)}</div>
    ${card.prompt ? `<div class="fc-prompt"><div class="fc-prompt-lbl">原题 / 材料情境</div>${escHtml(card.prompt)}</div>` : ''}
    <div class="fc-body">${renderClozeLines(card.text)}</div>
    ${card.mnemonic ? `<div class="fc-cue"><b>记法</b> ${escHtml(card.mnemonic)}</div>` : ''}
    <div class="fc-hint" id="fc-hint"><b>${card.mnemonic ? "试一试　" : "记忆提示　"}</b>${escHtml(card.hint || '结合真题巩固记忆。')}</div>
    <div class="fsrs-row">
      <button class="fsrs-btn fsrs-again" data-rate="1"><div class="f-lbl">忘了</div><div class="f-int">${FSRS.preview(card,1)}</div></button>
      <button class="fsrs-btn fsrs-hard" data-rate="2"><div class="f-lbl">模糊</div><div class="f-int">${FSRS.preview(card,2)}</div></button>
      <button class="fsrs-btn fsrs-good" data-rate="3"><div class="f-lbl">记住</div><div class="f-int">${FSRS.preview(card,3)}</div></button>
      <button class="fsrs-btn fsrs-easy" data-rate="4"><div class="f-lbl">极熟</div><div class="f-int">${FSRS.preview(card,4)}</div></button>
    </div></div>`;
  if (direct || queue.length > 1) {
    stage.insertAdjacentHTML('beforeend', `<div class="fc-step">
      <button class="btn btn-sm" id="memo-prev" ${memoIdx ? '' : 'disabled'}>上一张</button>
      ${direct ? '<button class="btn btn-tonal" id="memo-back">回日历</button>' : ''}
      <button class="btn btn-sm" id="memo-next" ${memoIdx + 1 >= queue.length ? 'disabled' : ''}>下一张</button></div>`);
    stage.querySelector('#memo-prev').onclick = () => { memoIdx--; renderMemo(); };
    stage.querySelector('#memo-next').onclick = () => { memoIdx++; renderMemo(); };
    if (direct) stage.querySelector('#memo-back').onclick = () => switchTab('planner');
  }
  stage.querySelectorAll('.cloze').forEach(sp => sp.addEventListener('click', () => sp.classList.toggle('revealed')));
  document.getElementById('btn-reveal-all').addEventListener('click', () => { const cs = stage.querySelectorAll('.cloze'); const allOpen = [...cs].every(c => c.classList.contains('revealed')); cs.forEach(c => c.classList.toggle('revealed', !allOpen)); });
  document.getElementById('btn-toggle-hint').addEventListener('click', () => document.getElementById('fc-hint').classList.toggle('show'));
  stage.querySelectorAll('.fsrs-btn').forEach(btn => btn.addEventListener('click', () => {
    const res = FSRS.schedule(card, Number(btn.dataset.rate));
    Object.assign(card, res); state.reviewedToday += 1; saveState();
    if (direct && memoIdx + 1 === queue.length) {
      toast('已到本组最后一张，可回日历勾选完成');
      renderMemo(); return;
    }
    if (memoQMode === 'all') memoIdx = (memoIdx + 1) % queue.length;
    toast(`${res.intervalLabel}复习`); renderMemo();
  }));
}
document.querySelectorAll('#memo-queue-mode .seg-btn').forEach(b => b.addEventListener('click', () => {
  if (memoFilter.type === 'ids') memoFilter = {type:'all',value:'全部',label:'全部知识点'};
  memoQMode = b.dataset.qmode; memoIdx = 0;
  document.querySelectorAll('#memo-queue-mode .seg-btn').forEach(x => x.classList.toggle('active', x === b)); renderMemo();
}));
document.getElementById('btn-import-cards').addEventListener('click', () => {
  openModal(`<div class="card-title" style="margin-bottom:8px;">导入挖空题卡（JSON）</div>
    <textarea class="form-textarea" id="imp-json" placeholder='[{"group":"职测 · 公式与口诀","cat":"资料分析","source":"笔记","title":"标题","text":"要点1{{挖空}}\\n要点2{{挖空}}","hint":"提示"}]'></textarea>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="imp-save">导入</button></div>`);
  document.getElementById('imp-save').addEventListener('click', () => {
    try {
      const arr = JSON.parse(document.getElementById('imp-json').value); if (!Array.isArray(arr)) throw 0;
      arr.forEach((c, i) => state.cards.push({ id:'imp-' + Date.now() + '-' + i, group:c.group || '综应中学 · 必背理论', cat:c.cat || '补充', source:c.source || '导入', title:c.title || '未命名', text:c.text || '', hint:c.hint || '', reps:0, lapses:0, stability:0, difficulty:5, due:0, updatedAt:Date.now() }));
      saveState(); renderMemo(); closeModal(); toast(`已导入 ${arr.length} 张题卡`);
    } catch { toast('JSON 格式有误'); }
  });
});

/* =========================================================
   7. QUESTION BANK ACCESS & FENBI PRACTICE HOME
   ========================================================= */
function isPaperSealed(paperId) {
  if (!paperId) return false;
  if ((state.unsealedPapers || []).includes(paperId)) return false;
  const meta = privateManifest?.papers?.find(p => p.id === paperId);
  return !!(meta && meta.sealed);
}

function getAllQuestions(includeSealed = false) {
  const custom = (state.customQuestions || []).filter(q => !q._deleted);
  const all = [...privateQuestions.filter(q => !q.unavailable), ...demoQuestions, ...custom];
  if (includeSealed) return all;
  return all.filter(q => !q.sealed || (state.unsealedPapers || []).includes(q.paper));
}

function getMasteryLevel(qList) {
  const stats = state.practice.qStats || {};
  let right = 0, total = 0;
  qList.forEach(q => {
    const st = stats[q.id];
    if (st && st.seen > 0) { right += st.right; total += st.seen; }
  });
  if (!total) return 0;
  const acc = right / total;
  if (acc >= 0.9) return 5;
  if (acc >= 0.78) return 4;
  if (acc >= 0.65) return 3;
  if (acc >= 0.45) return 2;
  return 1;
}

function renderMasteryDots(level) {
  return `<span class="mastery-dots">${[1,2,3,4,5].map(i => `<span class="m-dot ${i<=level?'on':''}"></span>`).join('')}</span>`;
}

let pracHomeTab = 'zhice';
const expandedModules = new Set(['资料分析']);

document.querySelectorAll('#prac-subject-tabs .seg-btn').forEach(b => b.addEventListener('click', () => {
  pracHomeTab = b.dataset.subj;
  document.querySelectorAll('#prac-subject-tabs .seg-btn').forEach(x => x.classList.toggle('active', x === b));
  renderPracticeHome();
}));

function renderPracticeHome() {
  const unsealedAll = drillPool(false);
  const totalAll = getAllQuestions(true).length;
  const tag = document.getElementById('bank-status-tag');
  if (privateQuestions.length > 0) {
    tag.textContent = `V12 · D 类真题 ${privateQuestions.filter(q => !q.unavailable).length} 题`;
    tag.className = 'tag tag-green';
  } else {
    tag.textContent = cloudCfg.token && cloudCfg.mode === 'repo' ? '等待 D 类题库 · 若未加载请重新拉取' : `演示模式 · ${totalAll} 题（配置私有同步后解锁历年真题）`;
    tag.className = 'tag tag-amber';
  }

  // Active unfinished session banner
  const activeSess = state.practice.sessions.find(s => s.id === state.practice.activeSessionId && !s.submitted && !s._deleted);
  const resumeSlot = document.getElementById('prac-resume-slot');
  if (activeSess) {
    const answered = Object.keys(activeSess.answers || {}).length;
    resumeSlot.innerHTML = `<div class="resume-banner">
      <div>
        <div style="font-weight:700;font-size:14.5px;color:var(--blue);">未完成题组：${escHtml(activeSess.title)}</div>
        <div style="font-size:12.5px;color:var(--text-2);margin-top:2px;">已答 ${answered} / ${activeSess.qIds.length} 题 · 已用时 ${fmtDur(activeSess.totalSec || 0)}</div>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-sm" id="btn-discard-active">放弃</button>
        <button class="btn btn-sm btn-primary" id="btn-resume-active">继续上次</button>
      </div>
    </div>`;
    document.getElementById('btn-resume-active').addEventListener('click', () => openPracticeSession(activeSess.id));
    document.getElementById('btn-discard-active').addEventListener('click', () => {
      activeSess._deleted = true; activeSess.updatedAt = Date.now();
      state.practice.activeSessionId = null; saveState(); renderPracticeHome();
    });
  } else {
    resumeSlot.innerHTML = '';
  }

  const box = document.getElementById('prac-home-content');
  const qStats = state.practice.qStats || {};

  if (pracHomeTab === 'zhice') {
    let html = '<div class="tree-card">';
    MODULES_ORDER.forEach(mod => {
      const mList = unsealedAll.filter(q => q.module === mod);
      const doneCnt = mList.filter(q => (qStats[q.id]?.seen || 0) > 0).length;
      const lvl = getMasteryLevel(mList);
      const isOpen = expandedModules.has(mod);
      const kpMap = new Map();
      mList.forEach(q => {
        const kp = q.kp || '综合考点';
        if (!kpMap.has(kp)) kpMap.set(kp, []);
        kpMap.get(kp).push(q);
      });
      const hasChildren = kpMap.size > 1;
      html += `<div class="tree-row" data-mod-row="${mod}">
        <div class="tree-left">
          <button class="tree-toggle" data-mod-toggle="${mod}" aria-label="展开">${hasChildren ? (isOpen ? '−' : '+') : '·'}</button>
          <div>
            <div class="tree-name">${mod}</div>
            <div class="tree-sub">${renderMasteryDots(lvl)}<span>${doneCnt}/${mList.length}</span></div>
          </div>
        </div>
        <div class="tree-actions">
          <button class="btn btn-xs btn-tonal" data-start-mod="${mod}">开始 10 题</button>
        </div>
      </div>`;
      if (isOpen && hasChildren) {
        [...kpMap.entries()].sort((a, b) => b[1].length - a[1].length).forEach(([kp, kList]) => {
          const kDone = kList.filter(q => (qStats[q.id]?.seen || 0) > 0).length;
          const kLvl = getMasteryLevel(kList);
          html += `<div class="tree-row child" data-start-kp="${mod}|${escHtml(kp)}">
            <div class="tree-left">
              <span class="tree-toggle">·</span>
              <div>
                <div class="tree-name">${escHtml(kp)}</div>
                <div class="tree-sub">${renderMasteryDots(kLvl)}<span>${kDone}/${kList.length}</span></div>
              </div>
            </div>
            <div class="tree-actions"><span style="font-size:12px;color:var(--blue);font-weight:600;">练习 ›</span></div>
          </div>`;
        });
      }
    });
    html += '</div>';
    box.innerHTML = html;
    box.querySelectorAll('[data-mod-toggle]').forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation();
      const mod = btn.dataset.modToggle;
      if (expandedModules.has(mod)) expandedModules.delete(mod); else expandedModules.add(mod);
      renderPracticeHome();
    }));
    box.querySelectorAll('[data-mod-row]').forEach(row => row.addEventListener('click', () => {
      const mod = row.dataset.modRow;
      if (expandedModules.has(mod)) expandedModules.delete(mod); else expandedModules.add(mod);
      renderPracticeHome();
    }));
    box.querySelectorAll('[data-start-mod]').forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation();
      startQuickDrill({ module: btn.dataset.startMod, count: 10 });
    }));
    box.querySelectorAll('[data-start-kp]').forEach(row => row.addEventListener('click', () => {
      const [mod, kp] = row.dataset.startKp.split('|');
      startQuickDrill({ module: mod, kp, count: 10 });
    }));
  } else if (pracHomeTab === 'papers') {
    const allWithSealed = drillPool(true);
    const paperMap = new Map();
    allWithSealed.forEach(q => {
      if (!paperMap.has(q.paper)) paperMap.set(q.paper, { id: q.paper, name: q.source || q.paper, year: q.year || 0, qs: [], sealed: isPaperSealed(q.paper) });
      paperMap.get(q.paper).qs.push(q);
    });
    const papers = [...paperMap.values()].sort((a, b) => (b.year - a.year) || b.id.localeCompare(a.id));
    box.innerHTML = `<div class="paper-grid">${papers.map(p => {
      const doneCnt = p.qs.filter(q => (qStats[q.id]?.seen || 0) > 0).length;
      return `<div class="paper-card ${p.sealed?'sealed':''}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <div style="font-weight:700;font-size:15px;">${escHtml(p.name)}</div>
          ${p.sealed ? '<span class="tag tag-amber">封存 · 留作模考</span>' : `<span class="tag">${p.qs.length} 题</span>`}
        </div>
        <div style="font-size:12.5px;color:var(--text-2);">已做 ${doneCnt} / ${p.qs.length} 题${p.sealed ? ' · 不进专项题池，答案交卷后才加载' : ''}</div>
        <div style="display:flex;gap:8px;margin-top:auto;">
          <button class="btn btn-sm btn-primary" data-paper-full="${p.id}">${p.sealed ? '开始计时模考' : '整卷练习'}</button>
          ${p.sealed ? `<button class="btn btn-sm" data-paper-unseal="${p.id}">解封</button>` : `<button class="btn btn-sm btn-tonal" data-paper-pick="${p.id}">抽 15 题</button>`}
        </div>
      </div>`;
    }).join('')}</div>`;
    box.querySelectorAll('[data-paper-full]').forEach(btn => btn.addEventListener('click', () => startPaperSession(btn.dataset.paperFull, 999)));
    box.querySelectorAll('[data-paper-pick]').forEach(btn => btn.addEventListener('click', () => startPaperSession(btn.dataset.paperPick, 15)));
    box.querySelectorAll('[data-paper-unseal]').forEach(btn => btn.addEventListener('click', () => {
      const pid = btn.dataset.paperUnseal;
      if (!confirm('确认解封该诊断卷？解封后该卷题目将进入专项练习题池。')) return;
      if (!state.unsealedPapers.includes(pid)) state.unsealedPapers.push(pid);
      saveState(); renderPracticeHome(); toast('已解封');
    }));
  } else {
    // Zongying D-class handwriting view
    const zyList = privateZongying.length ? privateZongying : [
      { id:'zy-2026-03', title:'2026年3月29日 综应D类（中学）未见诊断卷', sealed: !state.unsealedPapers.includes('zy-2026-03'), durationMin: 120, prompts:['请在纸质/Goodnotes中独立计时 120 分钟手写作答，完成后将拍照或导出 PDF 放入 02_学习资料/综应/整卷真题与模考/，交给助教对照评分点估分。'] }
    ];
    box.innerHTML = `<div class="card" style="margin-bottom:12px;font-size:13.5px;color:var(--text-2);">
      综应 D 类中学坚持 120 分钟手写作答，不做网页自动判分。完成手写后将拍照或 Goodnotes PDF 放到 <code>02_学习资料/综应/&lt;板块&gt;/</code>，交给助教对照参考答案与评分点做诊断估分。
    </div>
    <div class="paper-grid">${zyList.map(z => `<div class="paper-card ${z.sealed?'sealed':''}">
      <div style="display:flex;justify-content:space-between;gap:8px;">
        <div style="font-weight:700;font-size:15px;">${escHtml(z.title)}</div>
        ${z.sealed ? '<span class="tag tag-amber">封存 · 留作模考</span>' : '<span class="tag tag-purple">120分钟手写</span>'}
      </div>
      <div style="font-size:12.5px;color:var(--text-2);">${escHtml((z.prompts || [])[0] || '')}</div>
      <button class="btn btn-sm btn-primary" data-zy-open="${z.id}">打开计时与题目</button>
    </div>`).join('')}</div>`;
    box.querySelectorAll('[data-zy-open]').forEach(btn => btn.addEventListener('click', () => {
      const item = zyList.find(x => x.id === btn.dataset.zyOpen); if (!item) return;
      openZongyingModal(item);
    }));
  }
}

function openZongyingModal(item) {
  let remain = (item.durationMin || 120) * 60, running = false, handle = null;
  openModal(`<div class="card-title" style="margin-bottom:8px;">${escHtml(item.title)}</div>
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;">
      <span class="timer-pill" id="zy-clock">${fmtDur(remain)}</span>
      <button class="btn btn-sm btn-primary" id="zy-start">开始 120m 计时</button>
    </div>
    <div style="font-size:14px;line-height:1.75;white-space:pre-wrap;background:var(--bg);padding:12px;border-radius:10px;max-height:42vh;overflow-y:auto;">${escHtml((item.prompts || []).join('\n\n'))}</div>
    ${item.reference ? `<details style="margin-top:12px;"><summary style="cursor:pointer;font-weight:600;color:var(--purple);">参考答案与评分要点（手写完成后再展开）</summary><div style="margin-top:8px;font-size:13.5px;line-height:1.7;white-space:pre-wrap;">${escHtml(item.reference)}</div></details>` : ''}
    <div style="font-size:12.5px;color:var(--text-2);margin-top:12px;">写完后请拍照或导出 PDF 放到 <code>02_学习资料/综应/整卷真题与模考/</code>，再交给助教估分。</div>
    <div style="display:flex;justify-content:flex-end;margin-top:14px;"><button class="btn" id="zy-close">关闭</button></div>`);
  const stop = () => { clearInterval(handle); closeModal(); };
  document.getElementById('zy-close').addEventListener('click', stop);
  document.getElementById('zy-start').addEventListener('click', e => {
    running = !running; e.target.textContent = running ? '暂停计时' : '继续计时';
    clearInterval(handle);
    if (running) handle = setInterval(() => {
      if (remain > 0) remain -= 1;
      const el = document.getElementById('zy-clock');
      if (el) el.textContent = fmtDur(remain); else clearInterval(handle);
    }, 1000);
  });
}

/* Custom Drill Modal */
function openCustomDrillModal() {
  openModal(`<div class="card-title" style="margin-bottom:14px;">自定义刷题</div>
    <div class="form-row"><label>出题模式</label>
      <select class="form-select" id="cd-mode">
        <option value="exam" selected>做题模式（交卷后统一判，默认）</option>
        <option value="instant">练习模式（选完立即判对错）</option>
        <option value="recite">背题模式（直接显示答案与解析）</option>
      </select>
    </div>
    <div class="form-row"><label>模块范围</label>
      <select class="form-select" id="cd-mod">
        <option value="all">全部职测模块</option>
        ${MODULES_ORDER.map(m => `<option value="${m}">${m}</option>`).join('')}
      </select>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
      <div class="form-row"><label>年份</label>
        <select class="form-select" id="cd-year">
          <option value="all">不限</option><option value="3">近 3 年</option><option value="5">近 5 年</option>
        </select>
      </div>
      <div class="form-row"><label>题源</label>
        <select class="form-select" id="cd-src">
          <option value="all">全部题源</option><option value="real" ${privateQuestions.length || cloudCfg.token ? 'selected' : ''}>事业单位 D 类真题</option><option value="mock">模拟与自编</option><option value="ai">AI 题库</option>
        </select>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
      <div class="form-row"><label>作答状态</label>
        <select class="form-select" id="cd-status">
          <option value="unseen_first">优先未做题</option><option value="unseen">只看未做</option><option value="wrong">只看做错过</option><option value="right">只看做对过</option><option value="all">不限</option>
        </select>
      </div>
      <div class="form-row"><label>每组题量</label>
        <select class="form-select" id="cd-count">
          <option value="5">5 题</option><option value="10" selected>10 题</option><option value="15">15 题</option><option value="20">20 题</option><option value="999">全部符合</option>
        </select>
      </div>
    </div>
    <label style="display:flex;align-items:center;gap:6px;font-size:13px;color:var(--text-2);margin:8px 0 14px;cursor:pointer;">
      <input type="checkbox" id="cd-exclude-sealed" checked> 排除封存模考卷（保护未见诊断卷）
    </label>
    <div style="display:flex;justify-content:flex-end;gap:8px;">
      <button class="btn" onclick="closeModal()">取消</button>
      <button class="btn btn-primary" id="cd-go">开始刷题</button>
    </div>`);
  document.getElementById('cd-go').addEventListener('click', () => {
    const opts = {
      mode: document.getElementById('cd-mode').value,
      module: document.getElementById('cd-mod').value,
      year: document.getElementById('cd-year').value,
      src: document.getElementById('cd-src').value,
      status: document.getElementById('cd-status').value,
      count: Number(document.getElementById('cd-count').value),
      excludeSealed: document.getElementById('cd-exclude-sealed').checked
    };
    closeModal();
    startQuickDrill(opts);
  });
}
document.getElementById('btn-custom-drill').addEventListener('click', openCustomDrillModal);
document.getElementById('btn-custom-drill-bottom').addEventListener('click', openCustomDrillModal);

function drillPool(includeSealed) {
  if (!cloudCfg.token && !privateQuestions.length) return getAllQuestions(includeSealed);
  return privateQuestions.filter(q => !q.unavailable && (includeSealed || !q.sealed || state.unsealedPapers?.includes(q.paper)));
}

function startQuickDrill(opts = {}) {
  const excludeSealed = opts.excludeSealed !== false;
  let pool = opts.src && opts.src !== 'real' ? getAllQuestions(!excludeSealed) : drillPool(!excludeSealed);
  if (opts.module && opts.module !== 'all') pool = pool.filter(q => q.module === opts.module);
  if (opts.kp) pool = pool.filter(q => (q.kp || '综合考点') === opts.kp);
  if (opts.year && opts.year !== 'all') {
    const minY = 2026 - Number(opts.year) + 1;
    pool = pool.filter(q => (q.year || 2025) >= minY);
  }
  if (opts.src === 'real') pool = pool.filter(q => String(q.paper || '').startsWith('real'));
  else if (opts.src === 'mock') pool = pool.filter(q => q.paper === 'mock1');
  else if (opts.src === 'ai') pool = pool.filter(q => q.paper === 'ai_bank');

  const qStats = state.practice.qStats || {};
  const status = opts.status || 'unseen_first';
  if (status === 'unseen') pool = pool.filter(q => !(qStats[q.id]?.seen > 0));
  else if (status === 'wrong') pool = pool.filter(q => (qStats[q.id]?.wrong || 0) > 0);
  else if (status === 'right') pool = pool.filter(q => (qStats[q.id]?.right || 0) > 0);
  else if (status === 'unseen_first') {
    pool = [...pool].sort((a, b) => (qStats[a.id]?.seen || 0) - (qStats[b.id]?.seen || 0));
  }

  if (!pool.length) return toast('当前筛选条件下暂无可用题目');
  const chosen = pool.slice(0, opts.count || 10);
  const title = opts.kp ? `专项练习（${opts.module}·${opts.kp}）` : (opts.module && opts.module !== 'all' ? `专项练习（${opts.module}）` : '自定义刷题');
  createAndOpenSession({ title: `${title}（${chosen.length}题）`, mode: opts.mode || 'exam', scope: opts, qIds: chosen.map(q => q.id) });
}

function startPaperSession(paperId, limit = 999) {
  const pool = getAllQuestions(true).filter(q => q.paper === paperId);
  if (!pool.length) return toast('该套卷暂无题目');
  const chosen = pool.slice(0, limit);
  const name = pool[0].source || paperId;
  createAndOpenSession({ title: `${name}（${chosen.length}题）`, mode: 'exam', scope: { paper: paperId }, qIds: chosen.map(q => q.id) });
}

function createAndOpenSession({ title, mode = 'exam', scope = {}, qIds = [] }) {
  const id = 'S-' + fmtISO(new Date()).replace(/-/g, '') + '-' + Date.now() + '-' + Math.random().toString(36).slice(2,7);
  const sess = {
    id, title, mode, scope, qIds, layoutVersion: 12,
    answers: {}, timeSec: {}, marks: {},
    startedAt: Date.now(), endedAt: null, updatedAt: Date.now(),
    totalSec: 0, submitted: mode === 'recite', correct: 0, total: qIds.length,
    device: /iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 ? 'iPad' : (/iPhone/.test(navigator.userAgent) ? 'iPhone' : 'Mac')
  };
  state.practice.sessions.unshift(sess);
  if (mode !== 'recite') state.practice.activeSessionId = id;
  saveState();
  openPracticeSession(id);
}

/* =========================================================
   8. CONTINUOUS SCROLL SESSION + PER-CARD PENCIL DRAFT
   ========================================================= */
let curSessionId = null;
let sessTimerRunning = true;
let sessTimerHandle = null;
let activeVisibleQId = null;
let inkTarget = null, inkObserver = null;
const pendingInk = new Map((state.unsyncedInk || []).map(id => [id, Symbol()]));
function storeInkQueue() { state.unsyncedInk = Array.from(pendingInk.keys()); }
let cardObserver = null;
let reviewOnlyWrong = false;

const isTouchDevice = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
let draftMode = false, penColor = '#d93025', penWidth = 2.4, penAlpha = 1, isEraser = false, penOnly = isTouchDevice;
const sessionFeed = document.getElementById('sess-feed');
const foldMaterial = document.getElementById('btn-fold-material');
const layoutOffsets = new WeakMap();
let popped = null;

function popMaterial(group, offsets) {
  finishLine();
  if (popped && popped !== group) foldPanel(false);
  const box = group.querySelector('.mat-box');
  const questions = group.querySelector('.mat-questions');
  const saved = offsets || layoutOffsets.get(group);
  box.classList.remove('collapsed');
  popped = group;
  group.classList.add('popped');
  document.body.classList.add('material-open');
  foldMaterial.hidden = false;
  box.scrollTop = saved?.left || 0;
  questions.scrollTop = saved?.right || 0;
  activeVisibleQId = topQuestion()?.dataset.qid;
  queueInk();
}

function topQuestion() {
  if (!popped) return null;
  const pane = popped.querySelector('.mat-questions');
  const top = pane.getBoundingClientRect().top;
  return [...pane.children].find(el => el.getBoundingClientRect().bottom > top + 38) || pane.lastElementChild;
}

function panelPosition() {
  return popped && {
    id: popped.querySelector('.mat-box').id,
    left:popped.querySelector('.mat-box').scrollTop,
    right:popped.querySelector('.mat-questions').scrollTop
  };
}

function foldPanel(restore = true) {
  if (!popped) return;
  finishLine();
  const current = topQuestion();
  const panel = popped;
  layoutOffsets.set(panel, panelPosition());
  panel.classList.remove('popped');
  popped = null;
  document.body.classList.remove('material-open');
  foldMaterial.hidden = true;
  if (restore) (current || panel).scrollIntoView({block:'start'});
  queueInk();
}

function jumpQuestion(id, auto = false) {
  const card = document.getElementById('qcard-' + id);
  if (!card) return;
  const group = card.closest('.mat-group');
  if (popped && popped !== group) {
    foldPanel(false);
    if (group) popMaterial(group);
  }
  const target = !popped && auto && group?.querySelector('.q-card') === card ? group : card;
  target.scrollIntoView({block:'start', behavior:'smooth'});
}
foldMaterial.onclick = () => foldPanel();
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !curSessionId || document.querySelector('.sheet-drawer-backdrop.open')) return;
  if (draftMode) setDraftMode(false);
  else if (popped) foldPanel();
});



function getCurSession() {
  return state.practice.sessions.find(s => s.id === curSessionId) || null;
}

function openPracticeSession(sessionId, { onlyWrong = false } = {}) {
  foldPanel(false);
  resetInk();
  curSessionId = sessionId;
  reviewOnlyWrong = onlyWrong;
  const sess = getCurSession();
  if (!sess) return toast('未找到该做题记录');
  if (!document.getElementById('view-practice').classList.contains('active')) switchTab('practice');
  document.body.classList.add('in-session');
  document.getElementById('practice-home-view').style.display = 'none';
  document.getElementById('practice-session-view').classList.add('active');
  document.getElementById('sess-title').textContent = sess.title;
  sessTimerRunning = !sess.submitted;
  document.getElementById('btn-sess-submit').style.display = sess.submitted ? 'none' : 'inline-flex';
  document.getElementById('sess-timer-txt').textContent = fmtDur(sess.totalSec || 0);
  setDraftMode(false);
  renderSessionFeed();
  startSessTimer();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function closePracticeSession() {
  foldPanel(false);
  resetInk();
  inkLayer.width = inkLayer.height = 1;
  regions = [];
  clearInterval(sessTimerHandle);
  inkObserver?.disconnect();
  if (cardObserver) { cardObserver.disconnect(); cardObserver = null; }
  setDraftMode(false);
  const sess = getCurSession();
  if (sess && !sess.submitted) { sess.updatedAt = Date.now(); saveState(); }
  curSessionId = null;
  document.body.classList.remove('in-session');
  document.getElementById('practice-session-view').classList.remove('active');
  document.getElementById('practice-home-view').style.display = 'block';
  renderPracticeHome();
}
document.getElementById('btn-sess-exit').addEventListener('click', closePracticeSession);

function startSessTimer() {
  clearInterval(sessTimerHandle);
  sessTimerHandle = setInterval(() => {
    const sess = getCurSession();
    if (!sess || sess.submitted || !sessTimerRunning) return;
    sess.totalSec = (sess.totalSec || 0) + 1;
    if (activeVisibleQId) sess.timeSec[activeVisibleQId] = (sess.timeSec[activeVisibleQId] || 0) + 1;
    document.getElementById('sess-timer-txt').textContent = fmtDur(sess.totalSec);
  }, 1000);
}
document.getElementById('btn-sess-timer').addEventListener('click', () => {
  const sess = getCurSession(); if (!sess || sess.submitted) return;
  sessTimerRunning = !sessTimerRunning;
  toast(sessTimerRunning ? '计时继续' : '计时已暂停');
});

function getQuestionWithAnswer(q) {
  const ansRec = privateAnswers[q.id];
  if (ansRec) return { ...q, ans: ansRec.ans, explain: ansRec.explain || q.explain };
  return q;
}

function examTextHtml(text) {
  let n = 0;
  return escHtml(text).replace(/_{2,}|[（(][ \u3000]*[）)]/g, () =>
    '<span class="exam-gap" role="img" aria-label="填空 ' + (++n) + '"><small>' + n + '</small></span>');
}

function paperSlice(s, alt) {
  const [path, x, y, width, height, ratio] = s;
  if (![x,y,width,height,ratio].every(Number.isFinite) || width <= 0 || height <= 0) return '';
  if (path.startsWith('data:image/jpeg;base64,') && !x && !y && width === 100 && height === 100) {
    return `<div class="paper-slice"><img class="exam-graphic" src="${path}" alt="${escHtml(typeof alt === 'string' ? alt : '原卷局部')}" draggable="false"></div>`;
  }
  return `<div class="paper-slice" style="aspect-ratio:${ratio}">
    <img ${path.startsWith('data:image/jpeg;base64,') ? 'src' : 'data-priv-src'}="${escHtml(path)}" draggable="false" alt="原卷局部" style="width:${10000/width}%;left:${-100*x/width}%;top:${-100*y/height}%">
  </div>`;
}
function readingHtml(item) {
  if (item.text) return '<p class="reading-text">' + escHtml(item.text) + '</p>';
  if (item.slice) return paperSlice(item.slice, item.alt);
  if (!item.rows) return '';
  const head = item.head.map(x => '<th scope="col">' + escHtml(x) + '</th>').join('');
  const body = item.rows.map(r => '<tr>' + r.map((x,i) => i ?
    '<td>' + escHtml(x) + '</td>' : '<th scope="row">' + escHtml(x) + '</th>').join('') + '</tr>').join('');
  return `<table class="reading-table"><caption>${escHtml(item.caption)}</caption><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}
function materialBlocks(b) {
  const q = b.items[0].q;
  const sections = q.reading?.length ? q.reading.flatMap(item => item.dataTable ? [readingHtml(item), readingHtml(item.dataTable)] : [readingHtml(item)]) :
    [b.material, ...b.matImages.map(src => `<img draggable="false" data-priv-src="${escHtml(src)}" alt="材料原图">`)].filter(Boolean);
  const group = String(q.groupId || q.id).replace(/[^\w-]/g, '_');
  return sections.map((html,i) => {
    const key = 'mat-' + group + '-' + (q.reading?.[i]?.inkId ?? i);
    return `<div class="mat-ink" data-qid="${key}">${html}</div>`;
  }).join('') + `<div class="mat-ink mat-room" data-qid="mat-${group}-room" aria-label="材料下方草稿区"></div>`;
}

function needsLayoutRetry(sess, q) {
  return !!(sess.submitted && !sess.layoutVersion && q?.recheckLayout && sess.answers?.[q.id] == null);
}

function buildQuestionCardHtml(q, idx, sess) {
  const letters = ['A', 'B', 'C', 'D'];
  const ua = sess.answers?.[q.id];
  const showResult = sess.submitted || sess.mode === 'recite' || (sess.mode === 'instant' && ua !== undefined);
  const fullQ = getQuestionWithAnswer(q);
  const isMarked = !!sess.marks?.[q.id];
  const isStarred = !!(state.mistakes[q.id] && !state.mistakes[q.id]._deleted && !state.mistakes[q.id].displayIssue);
  const st = state.practice.qStats?.[q.id];

  return `<article class="q-card" id="qcard-${q.id}" data-qid="${q.id}">
    <div class="q-card-head">
      <div class="q-card-num">
        <span>${idx + 1}.</span>
        <span class="tag tag-blue">${q.page && /^REAL.*-\d+$/.test(q.id) ? '原卷 ' + Number(q.id.split('-').pop()) : '单选题'}</span>
        <span class="tag">${escHtml(q.module)}</span>
        ${q.kp ? `<span class="tag">${escHtml(q.kp)}</span>` : ''}
      </div>
      <div class="q-card-tools">
        <button class="q-tool-btn ${isMarked?'active':''}" data-qmark="${q.id}" title="标记不确定">
          <svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
        </button>
        <button class="q-tool-btn" data-qdraft="${q.id}" title="开启/关闭草稿">
          <svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
        </button>
        <button class="q-tool-btn ${isStarred?'starred':''}" data-qstar="${q.id}" title="收藏错题">
          <svg class="icon icon-sm" viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        </button>
      </div>
    </div>
    ${q.groupId ? '<button type="button" class="btn btn-xs btn-ghost" data-read-again>↑ 回看材料</button>' : ''}
    ${q.facsimile?.length ? q.facsimile.map(paperSlice).join('') : '<div class="q-stem">' + (q.module === '言语理解' ? examTextHtml(q.stem) : escHtml(q.stem)) + '</div>'}
    ${(q.figures || []).map(paperSlice).join('')}
    ${Array.isArray(q.images) && q.images.length ? `<div class="q-images">${q.images.map(src => `<img data-priv-src="${escHtml(src)}" alt="题图">`).join('')}</div>` : ''}
    <div class="opt-list${q.lettersOnly ? ' compact' : ''}">
      ${(q.opts || []).map((opt, oi) => {
        let cls = '';
        if (showResult && !needsLayoutRetry(sess, q) && fullQ.ans !== undefined) {
          if (oi === fullQ.ans) cls = 'correct';
          else if (ua === oi) cls = 'wrong';
        } else if (ua === oi) cls = 'selected';
        return `<button class="opt-btn ${cls}" data-qid="${q.id}" data-oi="${oi}" data-qidx="${idx}">
          <span class="opt-letter">${letters[oi] || oi}</span>
          ${q.lettersOnly ? '' : '<span>' + escHtml(opt) + '</span>'}
        </button>`;
      }).join('')}
    </div>
    ${needsLayoutRetry(sess, q) ? '<p>旧版缺空未答，已隐藏答案。可在上方重做缺空题。</p>' : showResult ? `<div class="q-explain-box">
      <div class="q-explain-meta">
        <span><b>正确答案：</b><span style="color:var(--green);font-weight:700;">${fullQ.ans !== undefined ? letters[fullQ.ans] : '待加载'}</span></span>
        <span><b>我的答案：</b><span style="color:${ua===fullQ.ans?'var(--green)':'var(--red)'};font-weight:700;">${ua !== undefined ? letters[ua] : '未作答'}</span></span>
        <span><b>本题耗时：</b>${sess.timeSec?.[q.id] || 0} 秒</span>
        ${st ? `<span><b>历史作答：</b>${st.seen} 次（对 ${st.right}）</span>` : ''}
      </div>
      <div style="color:var(--text-2);">${escHtml(fullQ.explain || '暂无解析')}</div>
    </div>` : ''}
  </article>`;
}

function renderSessionFeed() {
  finishLine();
  const offsets = panelPosition();
  const sess = getCurSession(); if (!sess) return;
  const allMap = new Map(getAllQuestions(true).map(q => [q.id, q]));
  let qList = sess.qIds.map(id => allMap.get(id)).filter(Boolean);
  const feed = document.getElementById('sess-feed');
  const waiting = qList.length !== sess.qIds.length;
  document.getElementById('btn-sess-submit').disabled = waiting;
  if (waiting) {
    sessTimerRunning = false;
    feed.innerHTML = '<div class="card">正在等待题库，已暂停计时。<button class="btn" id="bank-retry">重新加载题库</button></div>';
    feed.querySelector('#bank-retry').onclick = () => loadPrivateBank(true);
    return;
  }
  if (feed.querySelector('#bank-retry')) sessTimerRunning = !sess.submitted;

  const retryIds = qList.filter(q => needsLayoutRetry(sess, q)).map(q => q.id);
  let reportHtml = '';
  if (sess.submitted && sess.mode !== 'recite') {
    const acc = sess.total ? Math.round((sess.correct / sess.total) * 100) : 0;
    const avg = sess.total ? Math.round((sess.totalSec || 0) / sess.total) : 0;
    const wrongIds = qList.filter(q => {
      const fq = getQuestionWithAnswer(q);
      return !needsLayoutRetry(sess, q) && sess.answers?.[q.id] !== fq.ans;
    }).map(q => q.id);
    const maxT = Math.max(30, ...qList.map(q => sess.timeSec?.[q.id] || 0));
    reportHtml = `<div class="report-card">
      <div class="card-header">
        <div>
          <div style="font-size:20px;font-weight:800;">正确率 <span style="color:${acc>=80?'var(--green)':'var(--blue)'};">${acc}%</span>（${sess.correct}/${sess.total}）</div>
          <div style="font-size:13px;color:var(--text-2);margin-top:3px;">总用时 ${fmtDur(sess.totalSec)} · 平均 ${avg} 秒/题 · 错题 ${wrongIds.length} 题${retryIds.length ? ' · 缺空未答 ' + retryIds.length + ' 题（保留原成绩）' : ''}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-sm ${reviewOnlyWrong?'btn-primary':''}" id="btn-toggle-only-wrong">${reviewOnlyWrong?'显示全部':'只看错题'}</button>
          ${retryIds.length ? '<button class="btn btn-sm btn-primary" id="retry-layout">重做缺空题（' + retryIds.length + '）</button>' : ''}
          ${wrongIds.length ? '<button class="btn btn-sm btn-tonal" id="btn-retry-wrong">错题重练</button>' : ''}
          <button class="btn btn-sm" id="btn-back-home">返回刷题首页</button>
        </div>
      </div>
      <div style="font-size:12px;color:var(--text-2);margin-top:10px;">每题耗时分布（超过 90 秒标红）</div>
      <div class="time-bars">
        ${qList.map((q, i) => {
          const sec = sess.timeSec?.[q.id] || 0;
          const h = Math.max(6, Math.round((sec / maxT) * 64));
          return `<div class="time-bar-col" title="第${i+1}题：${sec}秒"><div class="time-bar ${sec>90?'slow':''}" style="height:${h}px;"></div><div class="time-bar-lbl">${i+1}</div></div>`;
        }).join('')}
      </div>
    </div>`;
    if (reviewOnlyWrong) qList = qList.filter(q => wrongIds.includes(q.id));
  }

  // Group adjacent questions with same material / groupId
  const blocks = [];
  let hasMat = false;
  qList.forEach(q => {
    const idx = sess.qIds.indexOf(q.id);
    const key = q.groupId || (q.material ? q.material.slice(0, 80) : '');
    const prev = blocks[blocks.length - 1];
    if (key && prev && prev.matKey === key) {
      prev.items.push({ q, idx });
    } else if (key) {
      hasMat = true;
      blocks.push({ matKey: key, material: q.material || '', matImages: q.matImages || [], items: [{ q, idx }] });
    } else {
      blocks.push({ matKey: '', items: [{ q, idx }] });
    }
  });
  feed.classList.toggle('has-mat', hasMat);

  let html = reportHtml;
  blocks.forEach((b, bi) => {
    if (!b.matKey) {
      html += buildQuestionCardHtml(b.items[0].q, b.items[0].idx, sess);
    } else {
      html += `<div class="mat-group">
        <div class="mat-box" id="mat-box-${bi}">
          <div class="mat-box-head">
            <span>共用材料 · ${b.items.length} 题</span>
            <button class="btn btn-xs btn-ghost" data-jump-back hidden>回到原题 ↓</button>
            <button class="btn btn-xs btn-tonal" data-write-mat>在材料上写</button>
            <button class="btn btn-xs btn-ghost" data-mat-toggle="${bi}">折叠</button>
            <button class="btn btn-sm btn-tonal" data-pop-mat><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M12 4v16"/></svg>弹出材料</button>
          </div>
          <div class="mat-box-body">
            ${materialBlocks(b)}
          </div>
        </div>
        <div class="mat-questions">
          ${b.items.map(it => buildQuestionCardHtml(it.q, it.idx, sess)).join('')}
        </div>
      </div>`;
    }
  });
  feed.innerHTML = html;
  if (offsets) {
    const group = document.getElementById(offsets.id)?.closest('.mat-group');
    if (group) { popped = null; popMaterial(group,offsets); }
    else foldPanel(false);
  }
  feed.querySelectorAll('[data-pop-mat]').forEach(btn => {
    btn.onclick = () => popMaterial(btn.closest('.mat-group'));
  });

  feed.querySelector('#retry-layout')?.addEventListener('click', () => {
    createAndOpenSession({ title: '缺空题补练', mode: 'exam', scope: { retryOf: sess.id }, qIds: retryIds });
  });
  feed.querySelectorAll('[data-read-again]').forEach(btn => btn.onclick = () => {
    const box = btn.closest('.mat-group')?.querySelector('.mat-box');
    const jump = box?.querySelector('[data-jump-back]');
    if (jump) {
      jump.hidden = false;
      jump.onclick = () => btn.closest('.q-card').scrollIntoView({block:'start'});
    }
    box?.classList.remove('collapsed');
    if (box) box.querySelector('[data-mat-toggle]').textContent='折叠';
    box?.scrollIntoView({block:'start'});
  });
  feed.querySelectorAll('[data-write-mat]').forEach(btn => btn.onclick = () => {
    btn.closest('.mat-box').classList.remove('collapsed');
    btn.closest('.mat-box').querySelector('[data-mat-toggle]').textContent='折叠';
    setDraftMode(true);
    toast(penOnly ? '用笔圈画，手指滑动或选答案' : '在材料或题目上圈画，关闭手写后选答案');
  });

  // Bind report buttons
  document.getElementById('btn-toggle-only-wrong')?.addEventListener('click', () => { reviewOnlyWrong = !reviewOnlyWrong; renderSessionFeed(); });
  document.getElementById('btn-back-home')?.addEventListener('click', closePracticeSession);
  document.getElementById('btn-retry-wrong')?.addEventListener('click', () => {
    const allM = new Map(getAllQuestions(true).map(q => [q.id, q]));
    const wIds = sess.qIds.filter(id => { const q = allM.get(id); return q && !needsLayoutRetry(sess, q) && sess.answers?.[id] !== getQuestionWithAnswer(q).ans; });
    if (wIds.length) createAndOpenSession({ title: `错题重练（${wIds.length}题）`, mode: 'exam', scope: { retryOf: sess.id }, qIds: wIds });
  });

  // Material collapse buttons
  feed.querySelectorAll('[data-mat-toggle]').forEach(btn => btn.addEventListener('click', () => {
    const hidden = document.getElementById('mat-box-' + btn.dataset.matToggle).classList.toggle('collapsed');
    btn.textContent = hidden ? '展开' : '折叠';
    queueInk();
  }));

  // Option clicks -> immediate save!
  if (!sess.submitted) {
    feed.querySelectorAll('.opt-btn').forEach(btn => btn.addEventListener('click', e => {
      if (liveLine || (draftMode && (!penOnly || e.pointerType === 'pen' || e.pointerType === 'mouse'))) return;
      const qId = btn.dataset.qid, oi = Number(btn.dataset.oi), qIdx = Number(btn.dataset.qidx);
      sess.answers[qId] = oi;
      sess.updatedAt = Date.now();
      saveState();
      if (sess.mode === 'instant') {
        renderSessionFeed();
      } else {
        const card = document.getElementById('qcard-' + qId);
        card?.querySelectorAll('.opt-btn').forEach(b => b.classList.toggle('selected', Number(b.dataset.oi) === oi));
        updateSheetAndProgress();
        if (document.getElementById('chk-auto-scroll').checked) {
          const nextId = sess.qIds[qIdx + 1];
          if (nextId) {
            setTimeout(() => {
              if (getCurSession() === sess && !sess.submitted && !liveLine) jumpQuestion(nextId,true);
            }, 180);
          }
        }
      }
    }));
  }

  // Card tools: mark / draft / star
  feed.querySelectorAll('[data-qmark]').forEach(btn => btn.addEventListener('click', () => {
    const qId = btn.dataset.qmark;
    sess.marks[qId] = !sess.marks[qId]; sess.updatedAt = Date.now();
    btn.classList.toggle('active', !!sess.marks[qId]);
    saveState(); updateSheetAndProgress();
  }));
  feed.querySelectorAll('[data-qdraft]').forEach(btn => btn.addEventListener('click', () => setDraftMode(!draftMode)));
  feed.querySelectorAll('[data-qstar]').forEach(btn => btn.addEventListener('click', () => {
    const qId = btn.dataset.qstar;
    const exists = state.mistakes[qId] && !state.mistakes[qId]._deleted && !state.mistakes[qId].displayIssue;
    if (exists) { state.mistakes[qId]._deleted = true; state.mistakes[qId].updatedAt = Date.now(); btn.classList.remove('starred'); toast('已移出错题本'); }
    else { state.mistakes[qId] = { qId, userAns: sess.answers?.[qId], reason: '待复盘', savedAt: TODAY_ISO, timeSec: sess.timeSec?.[qId] || 0, updatedAt: Date.now() }; btn.classList.add('starred'); toast('已收藏到错题本'); }
    saveState();
  }));

  updateSheetAndProgress();
  hydratePrivateImages(feed);
  initCardCanvases();
  initCardObserver();
}

function updateSheetAndProgress() {
  const sess = getCurSession(); if (!sess) return;
  const answered = Object.keys(sess.answers || {}).length;
  document.getElementById('sess-answered-lbl').textContent = `已答 ${answered} / ${sess.qIds.length}`;
  const allMap = new Map(getAllQuestions(true).map(q => [q.id, q]));
  const sheet = document.getElementById('answer-sheet');
  sheet.innerHTML = sess.qIds.map((qId, i) => {
    let cls = '';
    if (sess.marks?.[qId]) cls += ' marked';
    if (sess.submitted) {
      const q = allMap.get(qId);
      const fq = q ? getQuestionWithAnswer(q) : null;
      if (!needsLayoutRetry(sess, q)) cls += (fq && sess.answers?.[qId] === fq.ans) ? ' is-correct' : ' is-wrong';
    } else if (sess.answers?.[qId] !== undefined) {
      cls += ' answered';
    }
    return `<button class="sheet-num ${cls}" data-jump="${qId}">${i + 1}</button>`;
  }).join('');
  sheet.querySelectorAll('[data-jump]').forEach(b => b.addEventListener('click', () => {
    document.getElementById('sheet-drawer-backdrop').classList.remove('open');
    jumpQuestion(b.dataset.jump);
  }));
}

document.getElementById('btn-open-sheet').addEventListener('click', () => document.getElementById('sheet-drawer-backdrop').classList.add('open'));
document.getElementById('btn-close-sheet').addEventListener('click', () => document.getElementById('sheet-drawer-backdrop').classList.remove('open'));
document.getElementById('sheet-drawer-backdrop').addEventListener('click', e => { if (e.target.id === 'sheet-drawer-backdrop') e.target.classList.remove('open'); });

document.getElementById('btn-sess-submit').addEventListener('click', async () => {
  const sess = getCurSession(); if (!sess || sess.submitted) return;
  const unanswered = sess.qIds.length - Object.keys(sess.answers || {}).length;
  if (unanswered > 0 && !confirm(`还有 ${unanswered} 题未作答，确定现在交卷吗？`)) return;

  // If sealed paper, fetch its separated answers file now
  const sealedPaperId = sess.scope?.paper;
  if (sealedPaperId && isPaperSealed(sealedPaperId)) {
    toast('正在加载封存卷参考答案…');
    await loadSealedAnswers(sealedPaperId);
  }

  const allMap = new Map(getAllQuestions(true).map(q => [q.id, q]));
  let correct = 0;
  sess.qIds.forEach(qId => {
    const q = allMap.get(qId); if (!q) return;
    const fq = getQuestionWithAnswer(q);
    if (sess.answers?.[qId] === fq.ans) {
      correct += 1;
    } else {
      const existing = state.mistakes[qId];
      if (!existing || existing._deleted || existing.displayIssue) {
        state.mistakes[qId] = { qId, userAns: sess.answers?.[qId], reason: '待归因', savedAt: TODAY_ISO, timeSec: sess.timeSec?.[qId] || 0, updatedAt: Date.now() };
      }
    }
  });
  foldPanel(false);
  setDraftMode(false);
  sess.submitted = true;
  sess.correct = correct;
  sess.total = sess.qIds.length;
  sess.endedAt = Date.now();
  sess.updatedAt = Date.now();
  if (state.practice.activeSessionId === sess.id) state.practice.activeSessionId = null;

  // V9: Auto-check linked calendar event/todo and record studyLog
  const scoreTxt = `${correct}/${sess.total} · ${fmtDur(sess.totalSec)}`;
  if (sess.scope?.linkedEventId) {
    const ev = (state.events || []).find(e => e.id === sess.scope.linkedEventId);
    if (ev) { ev.done = true; ev.scoreSummary = scoreTxt; ev.updatedAt = Date.now(); }
  }
  if (sess.scope?.linkedTodoId) {
    const td = (state.dailyTodos || []).find(t => t.id === sess.scope.linkedTodoId);
    if (td) { td.done = true; td.updatedAt = Date.now(); }
  }
  const firstQ = allMap.get(sess.qIds[0]);
  recordStudyLog({
    type: 'drill', eventId: sess.scope?.linkedEventId || '',
    module: firstQ?.module || '职测', kp: firstQ?.kp || '',
    sessionId: sess.id, title: sess.title,
    minutes: Math.max(1, Math.round((sess.totalSec || 0) / 60))
  });

  recomputeQStats(state);
  saveState();
  document.getElementById('btn-sess-submit').style.display = 'none';
  renderSessionFeed();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  toast(`交卷完成：${correct}/${sess.total}（${Math.round(correct/sess.total*100)}%）`);
});

function initCardObserver() {
  if (cardObserver) cardObserver.disconnect();
  const cards = document.querySelectorAll('#sess-feed .q-card');
  if (!cards.length) return;
  activeVisibleQId = (topQuestion() || cards[0]).dataset.qid;
  cardObserver = new IntersectionObserver(entries => {
    let best = null;
    entries.forEach(en => { if (en.isIntersecting && (!best || en.intersectionRatio > best.intersectionRatio)) best = en; });
    if (best) activeVisibleQId = best.target.dataset.qid;
  }, { threshold: [0.3, 0.6] });
  cards.forEach(c => cardObserver.observe(c));
}

/* Per-Card Segmented Draft Engine (Pencil writes, Finger scrolls & taps) */
function drawStrokeOnCtx(ctx, s) {
  if (!s.points || s.points.length < 2) return;
  ctx.save();
  ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
  ctx.strokeStyle = s.color; ctx.globalAlpha = s.alpha; ctx.lineWidth = s.width;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(s.points[0][0], s.points[0][1]);
  for (let i = 1; i < s.points.length - 1; i++) {
    ctx.quadraticCurveTo(s.points[i][0], s.points[i][1], (s.points[i][0] + s.points[i + 1][0]) / 2, (s.points[i][1] + s.points[i + 1][1]) / 2);
  }
  const last = s.points[s.points.length - 1];
  ctx.lineTo(last[0], last[1]); ctx.stroke(); ctx.restore();
}

// One viewport-sized surface. Persist points with the content that was under the pen.
const inkLayer = document.getElementById('session-ink');
const inkUndo = [], inkRedo = [];
let inkFrame = 0, liveLine = null, regions = [];
function queueInk() {
  if (!inkFrame) inkFrame = requestAnimationFrame(paintInk);
}
function initCardCanvases() {
  inkObserver?.disconnect();
  inkObserver = new ResizeObserver(queueInk);
  regions = Array.from(sessionFeed.querySelectorAll('.q-card, .mat-ink'));
  for (const el of regions) {
    if (el.classList.contains('mat-room')) el.classList.toggle('written', !!state.drafts[el.dataset.qid]?.length);
    inkObserver.observe(el);
  }
  inkObserver.observe(sessionFeed);
  queueInk();
}
function inkPlanes() {
  if (!popped) {
    const top = Math.max(...Array.from(document.querySelectorAll('.sess-topbar, .draft-bar.show'), el => el.getBoundingClientRect().bottom));
    const bottom = document.getElementById('sess-bottom-bar').getBoundingClientRect().top;
    return [{left:0, right:innerWidth, top, bottom, el:sessionFeed}];
  }
  const [a,b] = Array.from(popped.children, el => {
    const {left,right,top,bottom} = el.getBoundingClientRect();
    return {left,right,top,bottom,el};
  });
  if (b.left > a.left) a.right = b.left;
  else a.bottom = b.top;
  return [a,b];
}
function inside(p,x,y) {
  return x >= p.left && x < p.right && y >= p.top && y < p.bottom;
}
function anchorBox(el, sub) {
  const node = sub && /^(?:\.q-stem|\.q-explain-box|\.opt-btn\[data-oi="[0-9]+"\])$/.test(sub) && el.querySelector(sub);
  return (node || el).getBoundingClientRect();
}
function paintInk() {
  inkFrame = 0;
  if (!curSessionId || !document.body.classList.contains('in-session')) return;
  if (!liveLine && !regions.some(el => state.drafts[el.dataset.qid]?.length)) {
    if (inkLayer.width > 1) inkLayer.width = inkLayer.height = 1;
    return;
  }
  const w = inkLayer.clientWidth, h = inkLayer.clientHeight;
  if (!w || !h) return;
  const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5000000 / (w*h)));
  if (inkLayer.width !== Math.round(w*ratio) || inkLayer.height !== Math.round(h*ratio)) {
    inkLayer.width = Math.round(w*ratio); inkLayer.height = Math.round(h*ratio);
  }
  const ctx = inkLayer.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  for (const p of inkPlanes()) {
    const visible = [];
    for (const el of regions) {
      const id = el.dataset.qid;
      const strokes = state.drafts[id];
      if (!strokes?.length || !p.el.contains(el)) continue;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height || rect.bottom < p.top-h || rect.top > p.bottom+h) continue;
      const boxes = new Map();
      for (const s of strokes) {
        if (!boxes.has(s.part)) boxes.set(s.part, anchorBox(el,s.part));
        visible.push({s, rect:boxes.get(s.part)});
      }
    }
    if (liveLine) for (const {s,el} of liveLine.parts) {
      if (p.el.contains(el)) visible.push({s,rect:anchorBox(el,s.part)});
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(p.left,p.top,p.right-p.left,p.bottom-p.top); ctx.clip();
    visible.sort((a,b) => (a.s.at || 0) - (b.s.at || 0));
    for (const {s,rect:r} of visible) {
      ctx.save();
      ctx.translate(r.left,r.top);
      if (s.w && s.h) ctx.scale(r.width/s.w,r.height/s.h);
      drawStrokeOnCtx(ctx,s);
      ctx.restore();
    }
    ctx.restore();
  }
}
function addSegment(plane,x,y) {
  // Bind each independent half of a crossing stroke to its own scroll container.
  let el = null, dist = Infinity;
  for (const item of regions) {
    if (!plane.el.contains(item)) continue;
    const r = item.getBoundingClientRect();
    if (!r.height || !r.width) continue;
    const gap = Math.max(r.top-y, y-r.bottom, 0);
    if (gap < dist) { el = item; dist = gap; }
    if (gap === 0) break;
  }
  if (!el) return;
  let part;
  if (el.classList.contains('q-card')) {
    for (const node of el.querySelectorAll('.q-stem, .opt-btn, .q-explain-box')) {
      if (!inside(node.getBoundingClientRect(),x,y)) continue;
      part = node.matches('.opt-btn') ? '.opt-btn[data-oi="' + node.dataset.oi + '"]' : node.matches('.q-stem') ? '.q-stem' : '.q-explain-box';
      break;
    }
    activeVisibleQId = el.dataset.qid;
  }
  const r = anchorBox(el,part);
  const s = {...liveLine.style, part, w:r.width, h:r.height, points:[]};
  const segment = {el, plane, r, s};
  liveLine.parts.push(segment);
  pushPoint(segment,x,y);
}
function pushPoint(seg,x,y) {
  const a = Math.round((x-seg.r.left)*2)/2, b = Math.round((y-seg.r.top)*2)/2;
  const old = seg.s.points.at(-1);
  if (!old || a !== old[0] || b !== old[1]) seg.s.points.push([a,b]);
}
function moveInk(e) {
  if (liveLine?.pointer !== e.pointerId) return;
  const x=e.clientX, y=e.clientY, {planes, lastX, lastY} = liveLine;
  const prev = liveLine.parts.at(-1);
  const plane = planes.find(p=>inside(p,x,y));
  if (plane && prev && plane !== prev.plane) {
    const horizontal = planes[1].left > planes[0].left;
    const frac = horizontal ? (planes[1].left-lastX)/(x-lastX) : (planes[1].top-lastY)/(y-lastY);
    const t = Number.isFinite(frac) ? Math.max(0,Math.min(1,frac)) : 1;
    const midX = lastX+(x-lastX)*t, midY = lastY+(y-lastY)*t;
    pushPoint(prev,midX,midY);
    addSegment(plane,midX,midY);
  }
  const seg = liveLine.parts.at(-1);
  if (seg) pushPoint(seg,x,y);
  liveLine.lastX=x; liveLine.lastY=y;
  queueInk();
}
function recordInk(entries) {
  if (!entries.length) return;
  inkUndo.push(entries);
  if (inkUndo.length > 100) inkUndo.shift();
  inkRedo.length = 0;
  applyInk(entries,true);
}
function applyInk(entries,forward) {
  for (const {id,before,after} of entries) {
    state.drafts[id] = forward ? after : before;
    pendingInk.set(id,Symbol());
    inkTarget=id;
    for (const el of regions) if (el.dataset.qid === id && el.classList.contains('mat-room')) {
      el.classList.toggle('written', !!state.drafts[id].length);
    }
  }
  storeInkQueue();
  saveState();
  queueInk();
}
function finishLine(e) {
  if (!liveLine || (e && liveLine.pointer !== e.pointerId)) return;
  if (e?.type === 'pointerup') moveInk(e);
  const entries = new Map();
  for (const {s,el} of liveLine.parts) {
    if (s.points.length === 1) s.points.push([s.points[0][0]+.1,s.points[0][1]+.1]);
    const id=el.dataset.qid;
    if (!entries.has(id)) {
      const before=state.drafts[id] || [];
      entries.set(id,{id,before,after:[...before]});
    }
    entries.get(id).after.push(s);
  }
  liveLine=null;
  recordInk([...entries.values()]);
}
function resetInk() {
  finishLine();
  inkUndo.length=inkRedo.length=0;
  inkTarget=null;
}
function inkHit(target) {
  return draftMode && curSessionId && !target.closest('.sess-topbar, .draft-bar, .sess-bottom-bar, .sheet-drawer-backdrop, .modal-backdrop, .q-tool-btn, .paper-fail, button:not(.opt-btn), a, input, select, textarea')
    && (target.closest('#practice-session-view') || target === document.body || target.closest('.main-wrap'));
}
document.addEventListener('touchstart', e => {
  if (!inkHit(e.target)) return;
  const t = e.changedTouches?.[0];
  if (!penOnly || t?.touchType === 'stylus' || liveLine) e.preventDefault();
}, {capture:true, passive:false});
document.addEventListener('pointerdown', e => {
  if (!inkHit(e.target) || (penOnly && e.pointerType === 'touch') || e.button !== 0 || liveLine) return;
  const planes = inkPlanes();
  const plane = planes.find(p=>inside(p,e.clientX,e.clientY));
  if (!plane) return;
  e.preventDefault();
  const pressure = e.pressure > 0 ? .72+e.pressure*.55 : 1;
  liveLine = { pointer:e.pointerId, planes, parts:[], lastX:e.clientX, lastY:e.clientY,
    style:{ color:penColor, width:isEraser?24:Number((penWidth*pressure).toFixed(2)), alpha:isEraser?1:penAlpha, erase:isEraser, at:Date.now() } };
  addSegment(plane,e.clientX,e.clientY);
  try { sessionFeed.setPointerCapture(e.pointerId); } catch {}
},true);
document.addEventListener('pointermove',e=>{
  if (liveLine?.pointer !== e.pointerId) return;
  e.preventDefault();
  const samples=e.getCoalescedEvents?.();
  if (samples?.length) samples.forEach(moveInk);
  else moveInk(e);
},{capture:true, passive:false});
for (const name of ['pointerup','pointercancel','lostpointercapture']) document.addEventListener(name,finishLine,true);
window.addEventListener('blur',()=>finishLine());
window.addEventListener('resize',()=>{ finishLine(); queueInk(); });
document.addEventListener('scroll',()=>{ if(curSessionId) queueInk(); },true);

function syncDraftClasses() {
  document.body.classList.toggle('draft-on', draftMode);
  document.body.classList.toggle('draft-pen-only', draftMode && penOnly);
  document.body.classList.toggle('draft-finger', draftMode && !penOnly);
  const b = document.getElementById('btn-pen-only');
  if (b) { b.textContent = `${penOnly ? '笔写 · 手指滑动' : '手指也能写'}`; b.classList.toggle('active', penOnly); }
}
function setDraftMode(on) {
  finishLine();
  draftMode = on;
  document.getElementById('draft-toolbar').classList.toggle('show', on);
  document.getElementById('btn-sess-draft').classList.toggle('btn-tonal', on);
  syncDraftClasses();
  queueInk();
}
document.getElementById('btn-sess-draft').addEventListener('click', () => setDraftMode(!draftMode));
document.getElementById('btn-close-draft').addEventListener('click', () => setDraftMode(false));
document.querySelectorAll('.pen-swatch').forEach(sw => sw.addEventListener('click', () => {
  isEraser = false; document.getElementById('btn-eraser').classList.remove('active');
  document.querySelectorAll('.pen-swatch').forEach(x => x.classList.toggle('active', x === sw));
  penColor = sw.dataset.color; penWidth = Number(sw.dataset.width); penAlpha = Number(sw.dataset.alpha);
}));
document.getElementById('btn-eraser').addEventListener('click', e => { isEraser = !isEraser; e.target.classList.toggle('active', isEraser); });
document.getElementById('btn-pen-only').addEventListener('click', () => { penOnly = !penOnly; syncDraftClasses(); });
document.getElementById('btn-undo-stroke').onclick = () => {
  finishLine();
  let item = inkUndo.pop();
  if (!item) {
    const id = inkTarget || activeVisibleQId;
    const after = state.drafts[id];
    if (!after?.length) return;
    item = [{id, before:after.slice(0,-1), after}];
  }
  inkRedo.push(item); applyInk(item,false);
};
document.getElementById('btn-redo-stroke').onclick = () => {
  const item = inkRedo.pop();
  if (item) { inkUndo.push(item); applyInk(item,true); }
};
document.getElementById('btn-clear-draft').onclick = () => {
  finishLine();
  const id = inkTarget || activeVisibleQId;
  if (state.drafts[id]?.length) recordInk([{id,before:state.drafts[id],after:[]}]);
};

/* =========================================================
   9. HISTORY TAB (RECORDS + MODULE STATS + EXPORT)
   ========================================================= */
function computeModuleStats() {
  const allMap = new Map(getAllQuestions(true).map(q => [q.id, q]));
  const mods = {};
  MODULES_ORDER.forEach(m => mods[m] = { seen: 0, right: 0, totalSec: 0 });
  Object.entries(state.practice.qStats || {}).forEach(([qId, st]) => {
    const q = allMap.get(qId); if (!q) return;
    const m = mods[q.module] || (mods[q.module] = { seen: 0, right: 0, totalSec: 0 });
    m.seen += st.seen; m.right += st.right; m.totalSec += (st.totalSec || 0);
  });
  return mods;
}

function renderHistory() {
  const sessions = (state.practice.sessions || []).filter(s => s.submitted && !s._deleted);
  const totalQ = sessions.reduce((a, s) => a + (s.total || 0), 0);
  const totalRight = sessions.reduce((a, s) => a + (s.correct || 0), 0);
  const totalSec = sessions.reduce((a, s) => a + (s.totalSec || 0), 0);
  const acc = totalQ ? Math.round((totalRight / totalQ) * 100) : 0;
  const avgSec = totalQ ? Math.round(totalSec / totalQ) : 0;
  const modStats = computeModuleStats();

  document.getElementById('history-summary-box').innerHTML = `
    <div class="memo-stats">
      <div class="stat-box"><div class="stat-val" style="color:var(--blue);">${sessions.length}</div><div class="stat-lbl">已完成题组</div></div>
      <div class="stat-box"><div class="stat-val">${totalQ}</div><div class="stat-lbl">累计做题数</div></div>
      <div class="stat-box"><div class="stat-val" style="color:var(--green);">${acc}%</div><div class="stat-lbl">综合正确率</div></div>
      <div class="stat-box"><div class="stat-val" style="color:var(--purple);">${avgSec}s</div><div class="stat-lbl">平均每题用时</div></div>
    </div>
    <div class="card">
      <div style="font-weight:700;font-size:14px;">各模块掌握度汇总</div>
      <table class="mod-table">
        <thead><tr><th>模块</th><th>累计作答</th><th>正确率</th><th>平均耗时</th></tr></thead>
        <tbody>
          ${MODULES_ORDER.map(m => {
            const d = modStats[m];
            const ma = d.seen ? Math.round((d.right / d.seen) * 100) + '%' : '—';
            const ms = d.seen ? Math.round(d.totalSec / d.seen) + ' 秒' : '—';
            return `<tr><td><b>${m}</b></td><td>${d.seen} 题</td><td>${ma}</td><td>${ms}</td></tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;

  const listEl = document.getElementById('history-list');
  if (!sessions.length) {
    listEl.innerHTML = `<div class="card" style="text-align:center;padding:36px 20px;color:var(--text-2);">暂无已交卷的做题记录。完成一组职测练习后，全对也会完整保留在这里。</div>`;
    return;
  }
  listEl.innerHTML = sessions.map(s => {
    const sa = s.total ? Math.round((s.correct / s.total) * 100) : 0;
    const avg = s.total ? Math.round((s.totalSec || 0) / s.total) : 0;
    const dt = new Date(s.endedAt || s.startedAt);
    const dtStr = `${dt.getMonth()+1}/${dt.getDate()} ${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}`;
    return `<div class="hist-row" data-open-sess="${s.id}">
      <div>
        <div style="font-weight:700;font-size:15px;">${escHtml(s.title)}</div>
        <div style="font-size:12.5px;color:var(--text-2);margin-top:3px;">${dtStr} · ${s.device || ''} · 用时 ${fmtDur(s.totalSec)}（均 ${avg}s/题）</div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="tag ${sa>=80?'tag-green':sa>=60?'tag-blue':'tag-red'}">${sa}% (${s.correct}/${s.total})</span>
        <span style="font-size:12.5px;color:var(--blue);font-weight:600;">回看解析 ›</span>
      </div>
    </div>`;
  }).join('');
  listEl.querySelectorAll('[data-open-sess]').forEach(el => el.addEventListener('click', () => openPracticeSession(el.dataset.openSess)));
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
document.getElementById('btn-export-history-json').addEventListener('click', () => {
  const payload = { exportedAt: new Date().toISOString(), sessions: state.practice.sessions.filter(s => !s._deleted), qStats: state.practice.qStats };
  downloadFile(`${TODAY_ISO}_做题记录.json`, JSON.stringify(payload, null, 2), 'application/json');
  toast('已导出 JSON（可存到 iCloud 01_学习计划/做题记录/）');
});
document.getElementById('btn-export-history-csv').addEventListener('click', () => {
  const rows = [['id','日期','标题','模式','设备','题数','答对','正确率','总秒数','均秒']];
  state.practice.sessions.filter(s => s.submitted && !s._deleted).forEach(s => {
    const dt = fmtISO(new Date(s.endedAt || s.startedAt));
    const acc = s.total ? Math.round(s.correct / s.total * 100) + '%' : '0%';
    const avg = s.total ? Math.round((s.totalSec || 0) / s.total) : 0;
    rows.push([s.id, dt, `"${String(s.title).replace(/"/g,'""')}"`, s.mode, s.device||'', s.total, s.correct, acc, s.totalSec||0, avg]);
  });
  downloadFile(`${TODAY_ISO}_做题记录.csv`, '\uFEFF' + rows.map(r => r.join(',')).join('\n'), 'text/csv;charset=utf-8');
  toast('已导出 CSV');
});

/* =========================================================
   10. MISTAKES TAB
   ========================================================= */
function renderMistakes() {
  const box = document.getElementById('mistakes-list');
  const entries = Object.entries(state.mistakes || {}).filter(([, m]) => m && !m._deleted && !m.displayIssue);
  if (!entries.length) { box.innerHTML = `<div class="card" style="text-align:center;padding:40px 20px;color:var(--text-2);">暂无错题记录</div>`; return; }
  const letters = ['A', 'B', 'C', 'D'], reasons = ['待归因', '知识缺口', '读题失误', '计算误差', '时间不够'];
  const allMap = new Map(getAllQuestions(true).map(q => [q.id, q]));
  box.innerHTML = entries.map(([k, m]) => {
    const q = allMap.get(k); if (!q) return '';
    const fq = getQuestionWithAnswer(q);
    return `<div class="card" style="margin-bottom:12px;">
      <div class="card-header" style="margin-bottom:8px;">
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;"><span class="tag tag-red">${escHtml(q.module)}</span><span class="tag">${escHtml(q.source)}</span>${(state.drafts[k]||[]).length?'<span class="tag tag-blue">含草稿</span>':''}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;"><button class="btn btn-sm btn-tonal" data-aidiag="${k}">AI 分析</button><button class="btn btn-sm" data-delm="${k}">移出</button></div>
      </div>
      ${q.reading?.length ? '<details class="review-reading"><summary>查看共用材料</summary>' + q.reading.map(r => readingHtml(r) + (r.dataTable ? readingHtml(r.dataTable) : '')).join('') + '</details>' : ''}
      <div style="font-weight:600;margin-bottom:8px;">${q.facsimile?.length ? q.facsimile.map(paperSlice).join('') : q.module === '言语理解' ? examTextHtml(q.stem) : escHtml(q.stem)}</div>
      ${(q.figures || []).map(paperSlice).join('')}
      ${!q.lettersOnly ? q.opts.map((opt,i) => '<div style="margin:4px 0">' + letters[i] + '　' + escHtml(opt) + '</div>').join('') : ''}
      <div style="font-size:13.5px;margin-bottom:10px;">你的选择：<b style="color:var(--red);">${m.userAns!==undefined?letters[m.userAns]:'未作答'}</b> · 正确答案：<b style="color:var(--green);">${fq.ans!==undefined?letters[fq.ans]:'—'}</b><br><span style="color:var(--text-2);">${escHtml(fq.explain || '')}</span></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;"><span style="font-size:12.5px;color:var(--text-2);">错因：</span>${reasons.map(r => `<button class="chip ${m.reason===r?'active':''}" style="padding:3px 10px;font-size:12px;" data-mk="${k}" data-r="${r}">${r}</button>`).join('')}</div>
    </div>`;
  }).join('');
  box.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => { state.mistakes[b.dataset.mk].reason = b.dataset.r; state.mistakes[b.dataset.mk].updatedAt = Date.now(); saveState(); renderMistakes(); }));
  box.querySelectorAll('[data-delm]').forEach(b => b.addEventListener('click', () => { state.mistakes[b.dataset.delm]._deleted = true; state.mistakes[b.dataset.delm].updatedAt = Date.now(); saveState(); renderMistakes(); }));
  box.querySelectorAll('[data-aidiag]').forEach(b => b.addEventListener('click', () => {
    const q = allMap.get(b.dataset.aidiag), m = state.mistakes[b.dataset.aidiag]; if (!q) return;
    openAIDrawer();
    sendAIMessage(`请帮我分析这道职测错题的易错陷阱和速解思路：\n【题干】${q.stem}\n【解析】${getQuestionWithAnswer(q).explain || ''}\n【错因】${m.reason}`);
  }));
}
document.getElementById('btn-drill-mistakes').addEventListener('click', () => {
  const ids = Object.entries(state.mistakes || {}).filter(([, m]) => m && !m._deleted && !m.displayIssue).map(([k]) => k);
  if (!ids.length) return toast('错题本为空');
  createAndOpenSession({ title: `错题本专项重练（${Math.min(15, ids.length)}题）`, mode: 'exam', scope: { fromMistakes: true }, qIds: ids.slice(0, 15) });
});
document.getElementById('btn-export-mistakes').addEventListener('click', () => {
  const active = Object.fromEntries(Object.entries(state.mistakes || {}).filter(([, m]) => m && !m._deleted && !m.displayIssue));
  navigator.clipboard?.writeText(JSON.stringify(active, null, 2)).then(() => toast('已复制错题 JSON'));
});

/* =========================================================
   11. AI ASSISTANT (WITH PRACTICE SUMMARY & MULTI-TURN MEMORY)
   ========================================================= */
const aiDrawer = document.getElementById('ai-drawer');
let aiHistory = []; // Last 8 turns [{role:'user'|'assistant', content:'...'}]

function openAIDrawer() { aiDrawer.classList.add('open'); }
document.getElementById('btn-open-ai').addEventListener('click', openAIDrawer);
document.getElementById('btn-close-ai').addEventListener('click', () => aiDrawer.classList.remove('open'));
document.getElementById('btn-ai-clear').addEventListener('click', () => {
  aiHistory = [];
  document.getElementById('ai-msgs').innerHTML = '<div class="ai-bubble bot">对话已清空。你可以随时让我分析最近的做题记录或调整日程。</div>';
});

function appendAIBubble(role, text) {
  const box = document.getElementById('ai-msgs'), div = document.createElement('div');
  div.className = 'ai-bubble ' + role; div.textContent = text; box.appendChild(div); box.scrollTop = box.scrollHeight; return div;
}

function buildPracticeSummaryForAI() {
  const now = Date.now(), days14 = 14 * 86400000;
  const recent = (state.practice.sessions || [])
    .filter(s => s.submitted && !s._deleted && (now - (s.endedAt || s.startedAt || 0)) <= days14)
    .slice(0, 10);
  const sessLines = recent.map(s => {
    const dt = fmtISO(new Date(s.endedAt || s.startedAt));
    const acc = s.total ? Math.round(s.correct / s.total * 100) : 0;
    return `${dt} ${s.title}: ${s.correct}/${s.total}(${acc}%), 用时${fmtDur(s.totalSec)}`;
  }).join('；') || '近14天暂无已交卷记录';

  const mods = computeModuleStats();
  const modLines = MODULES_ORDER.map(m => {
    const d = mods[m];
    return d.seen ? `${m}:${Math.round(d.right/d.seen*100)}%(${d.seen}题,均${Math.round(d.totalSec/d.seen)}s)` : null;
  }).filter(Boolean).join('；') || '暂无模块统计';

  const allMap = new Map(getAllQuestions(true).map(q => [q.id, q]));
  const wrongLines = Object.entries(state.mistakes || {})
    .filter(([, m]) => m && !m._deleted && !m.displayIssue).slice(0, 15)
    .map(([k, m]) => { const q = allMap.get(k); return `${k}(${q?.module||''},错因:${m.reason||'待归因'})`; }).join('、') || '无';

  const active = state.practice.sessions.find(s => s.id === state.practice.activeSessionId && !s.submitted && !s._deleted);
  const activeLine = active ? `${active.title}(已答${Object.keys(active.answers||{}).length}/${active.qIds.length})` : '无';

  return `- 近14天做题记录（只读）：${sessLines}\n- 各模块正确率与均时：${modLines}\n- 最近错题（最多15道）：${wrongLines}\n- 进行中未交卷题组：${activeLine}`.slice(0, 1500);
}

function extractAIActions(reply) {
  const blocks = [...reply.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)];
  const actions = [];
  for (const m of blocks) {
    try {
      const parsed = JSON.parse(m[1].trim());
      if (Array.isArray(parsed)) {
        if (parsed[0]?.text) actions.push({ action: 'add_cards', cards: parsed });
        else if (parsed[0]?.stem && parsed[0]?.opts) actions.push({ action: 'add_questions', questions: parsed });
        else if (parsed[0]?.action) parsed.forEach(a => actions.push(a));
      } else if (parsed && Array.isArray(parsed.actions)) parsed.actions.forEach(a => actions.push(a));
      else if (parsed && parsed.action) actions.push(parsed);
    } catch {}
  }
  return actions;
}
function summarizeAIActions(actions) {
  const parts = [];
  actions.forEach(a => {
    if (a.action === 'update_calendar' && Array.isArray(a.ops)) parts.push(`日历修改 ${a.ops.length} 项`);
    if (a.action === 'add_cards' && Array.isArray(a.cards)) parts.push(`新增背诵卡 ${a.cards.length} 张`);
    if (a.action === 'add_questions' && Array.isArray(a.questions)) parts.push(`导入职测题 ${a.questions.length} 道`);
  });
  return parts.join(' · ') || '工作台操作';
}
function executeAIActions(actions) {
  const curWk = INITIAL_WEEK_KEY;
  let calCnt = 0, cardCnt = 0, qCnt = 0;
  actions.forEach(act => {
    if (act.action === 'update_calendar' && Array.isArray(act.ops)) {
      act.ops.forEach((op, idx) => {
        const wk = op.weekKey || curWk;
        if (op.op === 'add_event' && op.title) {
          state.events.push({ id:'ai-ev-' + Date.now() + '-' + idx, weekKey:wk, day:Math.min(6, Math.max(0, Number(op.day ?? 0))), start:op.start || '19:30', end:op.end || '20:30', cat:['study','essay','health','rest'].includes(op.cat) ? op.cat : 'study', title:String(op.title), done:false, updatedAt:Date.now() });
          calCnt += 1;
        } else if (op.op === 'update_event') {
          const ev = state.events.find(e => !e._deleted && ((op.id && e.id === op.id) || (op.matchTitle && (e.weekKey || INITIAL_WEEK_KEY) === wk && e.title.includes(op.matchTitle))));
          if (ev) {
            if (op.day !== undefined) ev.day = Math.min(6, Math.max(0, Number(op.day)));
            if (op.start) ev.start = op.start; if (op.end) ev.end = op.end;
            if (op.title) ev.title = String(op.title); if (op.cat) ev.cat = op.cat;
            if (op.done !== undefined) ev.done = !!op.done;
            ev.updatedAt = Date.now(); calCnt += 1;
          }
        } else if (op.op === 'delete_event') {
          state.events.forEach(e => {
            if (!e._deleted && ((op.id && e.id === op.id) || (op.matchTitle && (e.weekKey || INITIAL_WEEK_KEY) === wk && e.title.includes(op.matchTitle)))) { e._deleted = true; e.updatedAt = Date.now(); calCnt += 1; }
          });
        } else if (op.op === 'add_todo' && op.text) {
          state.dailyTodos.push({ id:'ai-td-' + Date.now() + '-' + idx, weekKey:wk, day:Math.min(6, Math.max(0, Number(op.day ?? 0))), text:String(op.text), done:false, updatedAt:Date.now() });
          calCnt += 1;
        } else if (op.op === 'toggle_todo') {
          const td = state.dailyTodos.find(t => !t._deleted && ((op.id && t.id === op.id) || (op.matchText && (t.weekKey || INITIAL_WEEK_KEY) === wk && t.text.includes(op.matchText))));
          if (td) { td.done = op.done !== undefined ? !!op.done : !td.done; td.updatedAt = Date.now(); calCnt += 1; }
        }
      });
    } else if (act.action === 'add_cards' && Array.isArray(act.cards)) {
      act.cards.forEach((c, i) => {
        if (!c || !c.text) return;
        state.cards.push({ id:'ai-c-' + Date.now() + '-' + i, group:c.group || '综应中学 · 必背理论', cat:c.cat || 'AI生成', source:c.source || 'AI助教', title:c.title || '新考点', prompt:c.prompt || '', text:String(c.text), hint:c.hint || '', reps:0, lapses:0, stability:0, difficulty:5, due:0, updatedAt:Date.now() });
        cardCnt += 1;
      });
    } else if (act.action === 'add_questions' && Array.isArray(act.questions)) {
      act.questions.forEach((q, i) => {
        if (!q || !q.stem || !Array.isArray(q.opts) || q.opts.length < 2) return;
        state.customQuestions.push({ id:'AIQ-' + Date.now() + '-' + i, paper:'ai_bank', year:2026, type:'single', source:q.source || 'AI 导入题库', module:MODULES_ORDER.includes(q.module) ? q.module : '资料分析', kp:q.kp || 'AI专项', material:q.material || '', stem:String(q.stem), opts:q.opts.slice(0, 4).map(String), ans:Math.min(3, Math.max(0, Number(q.ans ?? 0))), explain:q.explain || '解析由 AI 助教生成。', updatedAt:Date.now() });
        qCnt += 1;
      });
    }
  });
  saveState(); renderCalendar();
  if (cardCnt) renderMemo();
  if (qCnt) renderPracticeHome();
  const doneMsg = [calCnt ? `更新日历 ${calCnt} 项` : '', cardCnt ? `导入背诵卡 ${cardCnt} 张` : '', qCnt ? `导入职测题 ${qCnt} 道` : ''].filter(Boolean).join('，');
  toast(doneMsg ? `已执行：${doneMsg}` : '未匹配到可变更项');
  return doneMsg;
}

async function sendAIMessage(promptText) {
  const msg = (promptText || document.getElementById('ai-input').value).trim(); if (!msg) return;
  if (!promptText) document.getElementById('ai-input').value = '';
  appendAIBubble('user', msg);
  const cfg = state.aiConfig;
  if (!cfg?.apiKey) { appendAIBubble('bot', '请先点右上角「配置API」填入 DeepSeek 或 Gemini API Key。'); return; }
  const thinking = appendAIBubble('bot', '正在结合你的做题记录与日程分析...');
  const wkEvs = (state.events || []).filter(e => !e._deleted && (e.weekKey || INITIAL_WEEK_KEY) === INITIAL_WEEK_KEY);
  const wkTodos = (state.dailyTodos || []).filter(t => !t._deleted && (t.weekKey || INITIAL_WEEK_KEY) === INITIAL_WEEK_KEY);
  const evSummary = wkEvs.map(e => `{id:"${e.id}",day:${e.day}(${DOW_NAMES[e.day]}),${e.start}-${e.end},"${e.title}",done:${e.done}}`).join('; ') || '无';
  const tdSummary = wkTodos.map(t => `{id:"${t.id}",day:${t.day}(${DOW_NAMES[t.day]}),"${t.text}",done:${t.done}}`).join('; ') || '无';

  const sysContext = `你是专业的武汉事业单位 D 类中学教师编制考试备考助教。原则：科学规划、保护午休与22:00后休息、不叠加无上限欠账。
当前日期：${TODAY_ISO}（本周一 ${INITIAL_WEEK_KEY}，day 0=周一...6=周日）
【日程】
- 定时日程：${evSummary}
- 当日待办：${tdSummary}
- 记忆库：共 ${getActiveCards().length} 张卡，今日已背 ${state.reviewedToday} 张
【刷题与诊断数据（只读，不可篡改）】
${buildPracticeSummaryForAI()}

【工作台直接操作协议】
当用户需要「修改/新增/删减日历日程或待办」「新增挖空背诵卡」「导入职测选择题」时，在说明后附带标准 \`\`\`json ... \`\`\` 代码块（支持 update_calendar / add_cards / add_questions，不可修改做题记录）。`;

  aiHistory.push({ role: 'user', content: msg });
  if (aiHistory.length > 16) aiHistory = aiHistory.slice(-16); // Keep last 8 turns

  try {
    let reply = '';
    if (cfg.provider === 'gemini') {
      const contents = aiHistory.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${cfg.model || 'gemini-2.5-flash'}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sysContext }] }, contents })
      });
      const data = await res.json(); if (!res.ok) throw new Error(data.error?.message || '请求失败');
      reply = data.candidates?.[0]?.content?.parts?.[0]?.text || '未返回内容';
    } else {
      const res = await fetch(cfg.endpoint || 'https://api.deepseek.com/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.apiKey },
        body: JSON.stringify({ model: cfg.model || 'deepseek-chat', messages: [{ role: 'system', content: sysContext }, ...aiHistory] })
      });
      const data = await res.json(); if (!res.ok) throw new Error(data.error?.message || '请求失败');
      reply = data.choices?.[0]?.message?.content || '未返回内容';
    }
    aiHistory.push({ role: 'assistant', content: reply });
    const actions = extractAIActions(reply);
    const cleanText = actions.length ? reply.replace(/```(?:json)?\s*[\s\S]*?```/gi, '').trim() : reply;
    thinking.textContent = cleanText || '已为你准备好工作台修改方案：';
    if (actions.length) {
      const box = document.createElement('div'); box.className = 'ai-action-card';
      box.innerHTML = `<div style="font-size:12.5px;">检测到可执行操作：<b>${summarizeAIActions(actions)}</b></div>`;
      const btn = document.createElement('button'); btn.className = 'btn btn-sm btn-primary';
      btn.textContent = '一键执行到工作台';
      btn.onclick = () => { const resTxt = executeAIActions(actions); btn.disabled = true; btn.textContent = resTxt ? `已执行（${resTxt}）` : '已执行'; };
      box.appendChild(btn); thinking.appendChild(box);
      document.getElementById('ai-msgs').scrollTop = document.getElementById('ai-msgs').scrollHeight;
    }
  } catch (err) { thinking.textContent = `调用失败：${err.message}`; }
}
document.getElementById('btn-ai-send').addEventListener('click', () => sendAIMessage());
document.querySelectorAll('[data-qprompt]').forEach(b => b.addEventListener('click', () => sendAIMessage(b.dataset.qprompt)));
document.getElementById('btn-ai-settings').addEventListener('click', () => {
  const c = state.aiConfig;
  openModal(`<div class="card-title" style="margin-bottom:12px;">配置 AI 智能模型</div>
    <div class="form-row"><label>服务商</label><select class="form-select" id="ai-prov"><option value="deepseek" ${c.provider==='deepseek'?'selected':''}>DeepSeek</option><option value="gemini" ${c.provider==='gemini'?'selected':''}>Google Gemini</option><option value="custom" ${c.provider==='custom'?'selected':''}>OpenAI 兼容接口</option></select></div>
    <div class="form-row"><label>API Key（仅存于本设备本地）</label><input class="form-input" id="ai-key" type="password" value="${escHtml(c.apiKey)}" placeholder="sk-... 或 AIza..."></div>
    <div class="form-row"><label>模型</label><input class="form-input" id="ai-model" value="${escHtml(c.model)}"></div>
    <div class="form-row"><label>接口地址</label><input class="form-input" id="ai-ep" value="${escHtml(c.endpoint)}"></div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="ai-save">保存</button></div>`);
  const prov = document.getElementById('ai-prov');
  prov.addEventListener('change', () => {
    if (prov.value === 'deepseek') { document.getElementById('ai-model').value = 'deepseek-chat'; document.getElementById('ai-ep').value = 'https://api.deepseek.com/chat/completions'; }
    else if (prov.value === 'gemini') { document.getElementById('ai-model').value = 'gemini-2.5-flash'; document.getElementById('ai-ep').value = ''; }
  });
  document.getElementById('ai-save').addEventListener('click', () => {
    state.aiConfig = { provider: prov.value, apiKey: document.getElementById('ai-key').value.trim(), model: document.getElementById('ai-model').value.trim(), endpoint: document.getElementById('ai-ep').value.trim() };
    saveState(true); closeModal(); toast('API 配置已保存');
  });
});

/* =========================================================
   12. PRIVATE GITHUB REPO DATA LOADER + PER-ITEM MERGE SYNC
   ========================================================= */
let cloudCfg = (() => {
  try {
    const v2 = JSON.parse(localStorage.getItem(CLOUD_KEY) || 'null');
    if (v2) return v2;
    const v1 = JSON.parse(localStorage.getItem(LEGACY_CLOUD_KEY) || 'null');
    if (v1 && v1.token) return { mode: 'gist', repo: 'IvySMY/teacher-exam-prep-data', token: v1.token, gistId: v1.gistId || '', lastSync: v1.lastSync || 0 };
  } catch {}
  return { mode: 'repo', repo: 'IvySMY/teacher-exam-prep-data', token: '', gistId: '', lastSync: 0 };
})();
let cloudPushTimer = null, cloudBusy = false;

function saveCloudCfg() { localStorage.setItem(CLOUD_KEY, JSON.stringify(cloudCfg)); updateCloudBtn(); }
function updateCloudBtn(txt) {
  const lbl = document.getElementById('cloud-sync-lbl');
  const btn = document.getElementById('btn-cloud-sync');
  if (!lbl || !btn) return;
  if (txt) { lbl.textContent = txt; return; }
  if (cloudCfg.token) {
    const tStr = cloudCfg.lastSync ? new Date(cloudCfg.lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    lbl.textContent = tStr ? `已同步 ${tStr}` : '已连接';
    btn.classList.add('btn-tonal');
  } else {
    lbl.textContent = '私有同步';
    btn.classList.remove('btn-tonal');
  }
}

function getSyncStatePayload() {
  return {
    schemaVersion: 9,
    updatedAt: state.updatedAt || Date.now(),
    showWork: state.showWork, targetDate: state.targetDate, targetName: state.targetName,
    events: state.events, dailyTodos: state.dailyTodos, studyLog: state.studyLog || [],
    cards: state.cards,
    customQuestions: state.customQuestions || [],
    unsealedPapers: state.unsealedPapers || [],
    reviewedToday: state.reviewedToday, reviewedDate: state.reviewedDate,
    mistakes: state.mistakes, practice: state.practice
  };
}
function getTrimmedDrafts() {
  const entries = Object.entries(state.drafts || {}).filter(([, strokes]) => Array.isArray(strokes));
  return Object.fromEntries(entries);
}

function b64EncodeUnicode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach(b => bin += String.fromCharCode(b));
  return btoa(bin);
}

async function ghGetRaw(repoPath) {
  const res = await fetch(`https://api.github.com/repos/${cloudCfg.repo}/contents/${repoPath}?t=${Date.now()}`, {
    headers: { 'Authorization': 'Bearer ' + cloudCfg.token, 'Accept': 'application/vnd.github.raw+json' },
    cache: 'no-store'
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`读取 ${repoPath} 失败 (${res.status})`);
  return res.text();
}

async function ghGetSha(repoPath) {
  const res = await fetch(`https://api.github.com/repos/${cloudCfg.repo}/contents/${repoPath}`, {
    headers: { 'Authorization': 'Bearer ' + cloudCfg.token, 'Accept': 'application/vnd.github+json' },
    cache: 'no-store'
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`获取元数据失败 (${res.status})`);
  const d = await res.json();
  return d.sha || null;
}

async function ghPutJson(repoPath, obj, msg) {
  const sha = await ghGetSha(repoPath);
  const body = { message: msg, content: b64EncodeUnicode(JSON.stringify(obj)) };
  if (sha) body.sha = sha;
  const res = await fetch(`https://api.github.com/repos/${cloudCfg.repo}/contents/${repoPath}`, {
    method: 'PUT',
    headers: { 'Authorization': 'Bearer ' + cloudCfg.token, 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error(`写入 ${repoPath} 失败 (${res.status})`);
}

async function ghGetWithMeta(repoPath, useEtag = false) {
  const headers = { 'Authorization': 'Bearer ' + cloudCfg.token, 'Accept': 'application/vnd.github+json' };
  if (useEtag && etagCache[repoPath]) headers['If-None-Match'] = etagCache[repoPath];
  const res = await fetch(`https://api.github.com/repos/${cloudCfg.repo}/contents/${repoPath}`, { headers, cache: 'no-store' });
  if (res.status === 304) return { notModified: true };
  if (res.status === 404) return { missing: true, sha: null, content: null };
  if (!res.ok) throw new Error(`读取 ${repoPath} 失败 (${res.status})`);
  const etag = res.headers.get('etag');
  if (etag) etagCache[repoPath] = etag;
  const d = await res.json();
  let text = '';
  if (d.content) {
    const bin = atob(d.content.replace(/\s/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    text = new TextDecoder().decode(bytes);
  }
  return { notModified: false, missing: false, sha: d.sha || null, text };
}

async function ghPutJsonSafe(repoPath, mergeFn, msg, attempt = 0) {
  const cur = await ghGetWithMeta(repoPath, false);
  if (!cur.missing && !cur.text) {
    cur.text = await ghGetRaw(repoPath);
    if (!cur.text) throw new Error('云端文件未读完整，已暂停写入');
  }
  const remoteObj = (!cur.missing && cur.text) ? JSON.parse(cur.text) : null;
  const finalObj = mergeFn(remoteObj);
  const body = { message: msg, content: b64EncodeUnicode(JSON.stringify(finalObj)) };
  if (cur.sha) body.sha = cur.sha;
  const res = await fetch(`https://api.github.com/repos/${cloudCfg.repo}/contents/${repoPath}`, {
    method: 'PUT',
    headers: { 'Authorization': 'Bearer ' + cloudCfg.token, 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (res.status === 409 && attempt < 2) {
    return ghPutJsonSafe(repoPath, mergeFn, msg, attempt + 1);
  }
  if (!res.ok) throw new Error(`写入 ${repoPath} 失败 (${res.status})`);
  return finalObj;
}

function mergePlanFilesIntoState(plans = []) {
  let changed = false;
  plans.forEach(p => {
    (p.events || []).forEach(pe => {
      const idx = state.events.findIndex(e => e.id === pe.id);
      if (idx < 0) {
        state.events.push({ ...pe, updatedAt: pe.updatedAt || 1 });
        changed = true;
      } else {
        const cur = state.events[idx];
        // Never overwrite user-completed history; apply newer plan revisions only to undone events
        if (!cur.done && ((cur.updatedAt || 0) <= 1 || (pe.updatedAt || 0) > (cur.updatedAt || 0))) {
          state.events[idx] = { ...pe, updatedAt: pe.updatedAt || 1 };
          changed = true;
        } else {
          if (pe.link && !cur.link) { cur.link = pe.link; changed = true; }
          if (pe.priority && !cur.priority) { cur.priority = pe.priority; changed = true; }
        }
      }
    });
    (p.dailyTodos || []).forEach(pt => {
      const idx = state.dailyTodos.findIndex(t => t.id === pt.id);
      if (idx < 0) {
        state.dailyTodos.push({ ...pt, updatedAt: pt.updatedAt || 1 });
        changed = true;
      } else {
        const cur = state.dailyTodos[idx];
        if (!cur.done && ((cur.updatedAt || 0) <= 1 || (pt.updatedAt || 0) > (cur.updatedAt || 0))) {
          state.dailyTodos[idx] = { ...pt, updatedAt: pt.updatedAt || 1 };
          changed = true;
        } else if (pt.link && (!cur.link || (pt.link.cardIds && !cur.link.cardIds))) {
          cur.link = pt.link; changed = true;
        }
      }
    });
  });
  if (changed) saveState(true);
}

async function loadPrivateSchedule(useEtag = false) {
  if (!cloudCfg.token || cloudCfg.mode !== 'repo' || !cloudCfg.repo) return false;
  try {
    const res = await ghGetWithMeta('plan/schedule-settings.json', useEtag);
    if (res.notModified || res.missing || !res.text) return false;
    const cfg = JSON.parse(res.text);
    if (!Array.isArray(cfg.restSchedule) || !cfg.restSchedule.every(e => e && Number.isInteger(e.day) && e.day >= 0 && e.day <= 6 && /^\d{2}:\d{2}$/.test(e.start) && /^\d{2}:\d{2}$/.test(e.end) && e.cat === 'rest')) return false;
    privateSchedule = cfg;
    try { localStorage.setItem(PRIVATE_SCHEDULE_CACHE, JSON.stringify(cfg)); } catch {}
    renderCalendar(); return true;
  } catch { return false; }
}
async function fetchLatestReport(useEtag = false) {
  if (!cloudCfg.token || cloudCfg.mode !== 'repo' || !cloudCfg.repo) return false;
  try {
    const res = await ghGetWithMeta('sync/reports/latest.json', useEtag);
    if (res.notModified || res.missing || !res.text) return false;
    const rep = JSON.parse(res.text);
    const isNew = !latestSecretaryReport || latestSecretaryReport.id !== rep.id || latestSecretaryReport.generatedAt !== rep.generatedAt;
    latestSecretaryReport = rep;
    renderSecretaryReport();
    return isNew;
  } catch { return false; }
}

async function loadPrivateBank(force = false) {
  if (!force) {
    try {
      const cached = cloudCfg.token && cloudCfg.mode === 'repo' && await bankCache(cloudCfg.repo);
      if (cached?.manifest?.embeddedFigures === 1) {
        resolveReadings(cached.questions);
        privateManifest = cached.manifest;
        privateQuestions = cached.questions || [];
        privateZongying = cached.zongying || [];
        privateLessons = cached.lessons || [];
        if (cached.plans) mergePlanFilesIntoState(cached.plans);
        renderCalendar();
        if (curSessionId) renderSessionFeed(); else renderPracticeHome();
        recomputeQStats(state);
      }
    } catch {}
  }
  if (!cloudCfg.token || cloudCfg.mode !== 'repo' || !cloudCfg.repo) return;
  try {
    const mRaw = await ghGetRaw('manifest.json');
    if (!mRaw) throw new Error('找不到私有题库清单');
    const manifest = JSON.parse(mRaw);
    if (manifest.embeddedFigures !== 1) throw new Error('题库尚未更新，请稍后重新拉取');
    if (!force && privateManifest && privateManifest.version === manifest.version &&
        JSON.stringify(privateManifest.papers) === JSON.stringify(manifest.papers) && privateQuestions.length > 0 && privateLessons.length > 0) return;
    const sameBank = privateManifest && JSON.stringify(privateManifest.papers) === JSON.stringify(manifest.papers) && privateQuestions.length === manifest.totalQuestions;
    const banks = sameBank ? [privateQuestions] : await Promise.all((manifest.papers || []).map(async p => {
      const pRaw = await ghGetRaw(p.file);
      if (!pRaw) throw new Error('试卷下载不完整，保留原题库');
      if (!p.sha256) throw new Error('缺少试卷校验信息');
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pRaw));
      const actual = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
      if (actual !== p.sha256) throw new Error('试卷与已核对的版本不一致，请重新拉取');
      const qs = JSON.parse(pRaw);
      return qs.map(q => ({ ...q, paper: p.id, source: q.source || p.name, year: q.year || p.year, sealed: !!p.sealed }));
    }));
    const allQs = banks.flat();
    resolveReadings(allQs);
    if (manifest.totalQuestions && allQs.length !== manifest.totalQuestions) throw new Error('题量不匹配，保留原题库');
    let zy = [], lessons = [], plans = [];
    if (manifest.zongyingFile) {
      const zRaw = await ghGetRaw(manifest.zongyingFile);
      if (zRaw) zy = JSON.parse(zRaw);
    }
    if (manifest.lessonsFile) {
      const lRaw = await ghGetRaw(manifest.lessonsFile);
      if (lRaw) lessons = JSON.parse(lRaw);
    }
    for (const wk of (manifest.planWeeks || [])) {
      const plRaw = await ghGetRaw(`plan/week-${wk}.json`);
      if (plRaw) plans.push(JSON.parse(plRaw));
    }
    state.events = state.events.filter(e => e.id !== 'demo-s-1');
    privateManifest = manifest;
    privateQuestions = allQs;
    privateZongying = zy;
    privateLessons = lessons;
    mergePlanFilesIntoState(plans);
    void bankCache(cloudCfg.repo, { manifest, questions: allQs, zongying: zy, lessons, plans }).catch(() => {});
    recomputeQStats(state);
    renderCalendar();
    if (curSessionId) renderSessionFeed(); else renderPracticeHome();
    if (document.getElementById('view-mistakes').classList.contains('active')) renderMistakes();
    if (force) toast(`已同步私有题库：${allQs.filter(q => !q.unavailable).length} 题 · ${lessons.length} 节课程`);
  } catch (e) {
    if (force || !privateQuestions.length) toast('私有题库拉取失败：' + e.message);
  }
}

async function loadSealedAnswers(paperId) {
  if (!cloudCfg.token || cloudCfg.mode !== 'repo') return;
  const meta = privateManifest?.papers?.find(p => p.id === paperId);
  if (!meta?.answersFile) return;
  try {
    const raw = await ghGetRaw(meta.answersFile);
    if (raw) Object.assign(privateAnswers, JSON.parse(raw));
  } catch (e) { toast('答案加载失败：' + e.message); }
}

async function hydratePrivateImages(container) {
  if (!cloudCfg.token || cloudCfg.mode !== 'repo') return;
  const imgs = container.querySelectorAll('img[data-priv-src]');
  for (const img of imgs) {
    const p = img.dataset.privSrc;
    if (!p) continue;
    const failed = () => {
      if (!img.isConnected || !img.parentElement || img.parentElement.querySelector('.paper-fail')) return;
      const retry = document.createElement('button');
      retry.className = 'btn paper-fail';
      retry.textContent = '原图加载失败，点此重试';
      retry.onclick = () => { retry.remove(); privImgCache.delete(p); hydratePrivateImages(img.parentElement); };
      img.after(retry);
    };
    img.onerror = failed;
    if (privImgCache.has(p)) { img.src = privImgCache.get(p); continue; }
    try {
      const res = await fetch(`https://api.github.com/repos/${cloudCfg.repo}/contents/${p}`, {
        headers: { 'Authorization': 'Bearer ' + cloudCfg.token, 'Accept': 'application/vnd.github.raw+json' }
      });
      if (!res.ok) { failed(); continue; }
      const url = URL.createObjectURL(await res.blob());
      privImgCache.set(p, url);
      img.src = url;
    } catch { failed(); }
  }
}

async function cloudPush(silent = true) {
  if (!cloudCfg.token || cloudBusy) return;
  cloudBusy = true; updateCloudBtn('同步中…');
  try {
    if (cloudCfg.mode === 'repo') {
      // V9 safe push: fetch latest remote -> per-item merge -> PUT with sha (retry on 409)
      const mergedPayload = await ghPutJsonSafe('sync/state.json', remote => {
        if (remote) {
          state = mergeStates(state, remote);
          saveState(true);
        }
        return getSyncStatePayload();
      }, `Sync state ${new Date().toISOString()}`);
      if (mergedPayload) renderCalendar();
      const pending = new Map(pendingInk);
      if (pending.size) {
        await ghPutJsonSafe('sync/drafts.json', remote => {
          const merged = { ...getTrimmedDrafts(), ...(remote || {}) };
          for (const id of pending.keys()) merged[id] = state.drafts[id] || [];
          return merged;
        }, 'Sync annotated sections ' + new Date().toISOString());
        for (const [id, flag] of pending) if (pendingInk.get(id) === flag) pendingInk.delete(id);
        storeInkQueue(); saveState(true);
      }
    } else {
      await gistPush();
    }
    cloudCfg.lastSync = Date.now(); saveCloudCfg();
    if (!silent) toast('已合并并同步到私有云端');
  } catch (e) {
    updateCloudBtn('同步失败'); if (!silent) toast('同步失败：' + e.message);
  } finally { cloudBusy = false; }
}

async function cloudPull(force = false) {
  if (!cloudCfg.token || cloudBusy) return;
  await loadPrivateSchedule(false);
  cloudBusy = true; updateCloudBtn('拉取中…');
  try {
    let remote = null, remoteDrafts = null;
    if (cloudCfg.mode === 'repo') {
      const raw = await ghGetRaw('sync/state.json');
      if (raw) remote = JSON.parse(raw);
      const dRaw = await ghGetRaw('sync/drafts.json');
      if (dRaw) remoteDrafts = JSON.parse(dRaw);
    } else {
      remote = await gistPullRaw();
    }
    if (remote) {
      if (remoteDrafts) remote.drafts = remoteDrafts;
      const beforeTs = state.updatedAt || 0;
      state = mergeStates(state, remote);
      saveState(true);
      updateCountdown(); renderCalendar();
      if (curSessionId && remoteDrafts) initCardCanvases();
      if (document.getElementById('view-memo').classList.contains('active')) renderMemo();
      if (document.getElementById('view-practice').classList.contains('active') && !curSessionId) renderPracticeHome();
      if (document.getElementById('view-history').classList.contains('active')) renderHistory();
      if (document.getElementById('view-mistakes').classList.contains('active')) renderMistakes();
      if (beforeTs > (remote.updatedAt || 0)) { cloudBusy = false; await cloudPush(true); return; }
      if (force) toast('已按条合并最新云端进度');
    } else {
      cloudBusy = false; await cloudPush(true); return;
    }
    cloudCfg.lastSync = Date.now(); saveCloudCfg();
  } catch (e) {
    updateCloudBtn('拉取失败'); if (force) toast('拉取失败：' + e.message);
  } finally { cloudBusy = false; }
}

/* Legacy Gist Fallback */
async function findOrCreateSyncGist() {
  const headers = { 'Authorization': 'Bearer ' + cloudCfg.token, 'Accept': 'application/vnd.github+json' };
  if (cloudCfg.gistId) return cloudCfg.gistId;
  const listRes = await fetch('https://api.github.com/gists?per_page=30', { headers });
  if (!listRes.ok) throw new Error('Token 无效或缺少 gist 权限');
  const gists = await listRes.json();
  const found = gists.find(g => g.files && g.files[SYNC_FILENAME]);
  if (found) { cloudCfg.gistId = found.id; saveCloudCfg(); return found.id; }
  const createRes = await fetch('https://api.github.com/gists', {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ description: 'Teacher Exam Prep Cloud Sync (Private)', public: false, files: { [SYNC_FILENAME]: { content: JSON.stringify(getSyncStatePayload()) } } })
  });
  if (!createRes.ok) throw new Error('创建 Gist 失败');
  const created = await createRes.json();
  cloudCfg.gistId = created.id; saveCloudCfg(); return created.id;
}
async function gistPush() {
  const id = await findOrCreateSyncGist();
  const res = await fetch(`https://api.github.com/gists/${id}`, {
    method: 'PATCH',
    headers: { 'Authorization': 'Bearer ' + cloudCfg.token, 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ files: { [SYNC_FILENAME]: { content: JSON.stringify(getSyncStatePayload()) }, 'drafts.json': { content: JSON.stringify(getTrimmedDrafts()) } } })
  });
  if (!res.ok) throw new Error('Gist 推送失败');
}
async function gistPullRaw() {
  const id = await findOrCreateSyncGist();
  const res = await fetch(`https://api.github.com/gists/${id}`, { headers: { 'Authorization': 'Bearer ' + cloudCfg.token, 'Accept': 'application/vnd.github+json' }, cache: 'no-store' });
  if (!res.ok) throw new Error('Gist 拉取失败');
  const data = await res.json();
  const raw = data.files?.[SYNC_FILENAME]?.content;
  const parsed = raw ? JSON.parse(raw) : null;
  if (parsed && data.files?.['drafts.json']?.content) parsed.drafts = JSON.parse(data.files['drafts.json'].content);
  return parsed;
}

function scheduleCloudPush() {
  if (!cloudCfg.token) return;
  clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(() => cloudPush(true), 1600);
}

document.getElementById('btn-sync-bank').addEventListener('click', () => {
  if (!cloudCfg.token || cloudCfg.mode !== 'repo') return document.getElementById('btn-cloud-sync').click();
  loadPrivateBank(true);
});

document.getElementById('btn-cloud-sync').addEventListener('click', () => {
  const lastStr = cloudCfg.lastSync ? new Date(cloudCfg.lastSync).toLocaleTimeString() : '尚未同步';
  openModal(`<div class="card-title" style="margin-bottom:8px;">私有题库与多设备同步</div>
    <div style="font-size:12.5px;color:var(--text-2);margin-bottom:12px;">公开网址仅保留程序壳子，历年真题、图表与做题记录全部存放在你的免费私有 GitHub 仓库，多设备输入一次 Token 即可自动同步。</div>
    <div class="form-row"><label>同步模式</label>
      <select class="form-select" id="cs-mode">
        <option value="repo" ${cloudCfg.mode==='repo'?'selected':''}>私有 GitHub 仓库（推荐：支持真题题库+图表+记录）</option>
        <option value="gist" ${cloudCfg.mode==='gist'?'selected':''}>旧版私有 Gist（仅同步进度）</option>
      </select>
    </div>
    <div class="form-row" id="cs-repo-row"><label>私有数据仓库（格式：用户名/仓库名）</label><input class="form-input" id="cs-repo" value="${escHtml(cloudCfg.repo || 'IvySMY/teacher-exam-prep-data')}"></div>
    <div class="form-row"><label>GitHub Fine-grained Token（仅勾选该私有仓库的 Contents: Read &amp; Write）</label><input class="form-input" id="cs-token" type="password" value="${escHtml(cloudCfg.token)}" placeholder="github_pat_... 或 ghp_..."></div>
    <div style="font-size:12px;color:var(--text-2);margin-bottom:12px;">状态：${cloudCfg.token ? `已配置（上次同步 ${lastStr}）` : '未配置'} · <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" style="color:var(--blue);font-weight:600;">生成细粒度 Token →</a></div>
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:14px;">
      <div style="display:flex;gap:6px;">${cloudCfg.token ? '<button class="btn btn-sm" id="cs-pull">立即拉取</button><button class="btn btn-sm" id="cs-push">立即推送</button>' : ''}</div>
      <div style="display:flex;gap:8px;"><button class="btn" onclick="closeModal()">关闭</button><button class="btn btn-primary" id="cs-save">保存并同步</button></div>
    </div>`);
  const modeSel = document.getElementById('cs-mode');
  const syncRepoRow = () => { document.getElementById('cs-repo-row').style.display = modeSel.value === 'repo' ? 'block' : 'none'; };
  syncRepoRow(); modeSel.addEventListener('change', syncRepoRow);
  document.getElementById('cs-save').addEventListener('click', async () => {
    const tk = document.getElementById('cs-token').value.trim();
    if (lessonBlobUrl) { URL.revokeObjectURL(lessonBlobUrl); lessonBlobUrl = ''; }
    cloudCfg.mode = modeSel.value;
    cloudCfg.repo = document.getElementById('cs-repo').value.trim() || 'IvySMY/teacher-exam-prep-data';
    if (!tk) { cloudCfg.token = ''; cloudCfg.gistId = ''; saveCloudCfg(); closeModal(); toast('已关闭云同步'); return; }
    cloudCfg.token = tk; saveCloudCfg(); closeModal();
    await loadPrivateBank(true);
    await cloudPull(true);
  });
  document.getElementById('cs-pull')?.addEventListener('click', async () => { closeModal(); await loadPrivateBank(true); await cloudPull(true); });
  document.getElementById('cs-push')?.addEventListener('click', async () => { closeModal(); await cloudPush(false); });
});

document.getElementById('btn-backup').addEventListener('click', () => {
  const safeCopy = { ...state, aiConfig: { ...state.aiConfig, apiKey: '' } };
  openModal(`<div class="card-title" style="margin-bottom:8px;">本地进度备份 / 恢复</div>
    <textarea class="form-textarea" id="bk-json">${escHtml(JSON.stringify(safeCopy))}</textarea>
    <div style="display:flex;justify-content:space-between;gap:8px;margin-top:12px;flex-wrap:wrap;">
      <button class="btn btn-sm btn-danger" id="bk-reset">重置默认</button>
      <div style="display:flex;gap:8px;"><button class="btn btn-tonal" id="bk-copy">复制</button><button class="btn btn-primary" id="bk-restore">恢复</button></div>
    </div>`);
  document.getElementById('bk-copy').addEventListener('click', () => navigator.clipboard?.writeText(document.getElementById('bk-json').value).then(() => toast('已复制备份')));
  document.getElementById('bk-restore').addEventListener('click', () => {
    try { const oldKey = state.aiConfig.apiKey; state = JSON.parse(document.getElementById('bk-json').value); if (!state.aiConfig) state.aiConfig = {}; if (!state.aiConfig.apiKey) state.aiConfig.apiKey = oldKey; ensurePracticeStruct(state); saveState(); location.reload(); } catch { toast('JSON 格式有误'); }
  });
  document.getElementById('bk-reset').addEventListener('click', () => { if (confirm('确定恢复初始预设数据吗？')) { localStorage.removeItem(STORE_KEY); location.reload(); } });
});

async function pollCloudUpdates() {
  if (!cloudCfg.token || cloudCfg.mode !== 'repo' || cloudBusy) return;
  try {
    await loadPrivateSchedule(true);
    const repUpdated = await fetchLatestReport(true);
    const stRes = await ghGetWithMeta('sync/state.json', true);
    if (!stRes.notModified && !stRes.missing && stRes.text) {
      const remote = JSON.parse(stRes.text);
      // Per-item merge even if local aggregate timestamp is newer.
      {
        state = mergeStates(state, remote);
        saveState(true);
        updateCountdown(); renderCalendar();
        if (document.getElementById('view-history').classList.contains('active')) renderHistory();
        if (document.getElementById('view-mistakes').classList.contains('active')) renderMistakes();
        toast(repUpdated ? '学习小秘已生成日报并更新日程' : '已自动同步最新日程与进度');
        return;
      }
    }
    if (repUpdated) toast('学习小秘已送达最新日报');
  } catch {}
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && cloudCfg.token) pollCloudUpdates();
});
setInterval(() => {
  if (document.visibilityState === 'visible' && cloudCfg.token && !curSessionId) pollCloudUpdates();
}, 180000);

/* =========================================================
   13. BOOTSTRAP
   ========================================================= */
async function bootstrap() {
  try {
    const [cardsRes, demoRes] = await Promise.all([
      fetch('data/default-cards.json').then(r => r.ok ? r.json() : []).catch(() => []),
      fetch('data/demo-bank.json').then(r => r.ok ? r.json() : []).catch(() => [])
    ]);
    defaultCards = cardsRes;
    demoQuestions = demoRes;
    state.cards = mergeDefaultCards(state.cards);
    recomputeQStats(state);
  } catch (e) { console.warn('Local data load skipped:', e); }

  updateCountdown();
  updateBadges();
  updateCloudBtn();
  renderCalendar();
  await loadPrivateSchedule(false);
  await loadPrivateBank(false);
  if (cloudCfg.token) {
    await fetchLatestReport(false);
    await cloudPull(false);
  }
}

bootstrap();
})();
