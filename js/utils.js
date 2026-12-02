/* ============================================================
   utils.js — 日期、格式化、统计计算等通用工具
   ============================================================ */

function pad(n) { return n < 10 ? '0' + n : '' + n; }

function dateStr(d) {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
function todayStr() { return dateStr(new Date()); }

function parseDate(s) {
  const p = s.split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2]);
}
function addDays(s, n) {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return dateStr(d);
}
function daysBetween(a, b) {
  return Math.round((parseDate(b) - parseDate(a)) / 86400000);
}
function mondayOf(s) {
  const d = parseDate(s);
  const dow = (d.getDay() + 6) % 7; // 周一=0
  d.setDate(d.getDate() - dow);
  return dateStr(d);
}
function weekdayLabel(i) { return ['一', '二', '三', '四', '五', '六', '日'][i]; }
function monthLabel(s) { return (parseDate(s).getMonth() + 1) + '月'; }

/* ---------------- 记录 ---------------- */

function emptyRecord() {
  return {
    subjectHours: {}, tasks: [], mood: null, reflection: '', subjectProgress: {},
    top3: [], problemCounts: {}, mistakes: {}, reciteCount: 0,
    health: {
      water: 0,
      meals: { breakfast: '', lunch: '', dinner: '', snack: '' },
      workout: { beforeMeal: '', afterMeal: '', exercises: [] }
    }
  };
}
function normalizeHealth(h) {
  const base = emptyRecord().health;
  const meals = Object.assign({}, base.meals, (h && h.meals) || {});
  const workout = Object.assign({}, base.workout, (h && h.workout) || {});
  workout.exercises = Array.isArray(workout.exercises) ? workout.exercises : [];
  return {
    water: (h && typeof h.water === 'number' && isFinite(h.water)) ? h.water : 0,
    meals,
    workout
  };
}
function getRecord(date) {
  return (typeof STATE !== 'undefined' && STATE.records[date]) || null;
}
function getDayRecord(date) {
  const r = getRecord(date);
  if (!r) return emptyRecord();
  const rec = Object.assign(emptyRecord(), JSON.parse(JSON.stringify(r)));
  rec.health = normalizeHealth(rec.health);
  return rec;
}

function isCheckedIn(r) {
  if (!r) return false;
  return Object.keys(r.subjectHours || {}).some(k => Number(r.subjectHours[k]) > 0)
    || (r.tasks || []).length > 0
    || (r.top3 || []).length > 0
    || Object.keys(r.problemCounts || {}).some(k => Number(r.problemCounts[k]) > 0)
    || Object.keys(r.mistakes || {}).some(k => (r.mistakes[k] || []).length > 0)
    || Number(r.reciteCount || 0) > 0
    || r.mood != null
    || (r.reflection || '').trim() !== ''
    || Object.keys(r.subjectProgress || {}).length > 0;
}

function totalHours(r) {
  if (!r || !r.subjectHours) return 0;
  return Object.values(r.subjectHours).reduce((a, b) => a + (Number(b) || 0), 0);
}

function fmtHours(h) {
  h = Math.round(h * 100) / 100;
  const m = Math.round(h * 60);
  if (m <= 0) return '0 h';
  if (m < 60) return m + ' 分钟';
  const hh = Math.floor(m / 60), mm = m % 60;
  return mm ? hh + ' h ' + mm + ' m' : hh + ' h';
}
function fmtDur(sec) {
  sec = Math.max(0, Math.floor(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return pad(m) + ':' + pad(s);
}

/* ---------------- 统计 ---------------- */

function currentStreak() {
  let end = todayStr();
  if (!isCheckedIn(getRecord(end))) end = addDays(end, -1);
  let n = 0, cur = end;
  while (isCheckedIn(getRecord(cur))) { n++; cur = addDays(cur, -1); }
  return n;
}
function totalCheckedDays() {
  return Object.values(STATE.records).filter(isCheckedIn).length;
}
function recitedOn(date) {
  const r = getRecord(date);
  return !!(r && Number(r.reciteCount || 0) > 0);
}
function reciteStreak() {
  let end = todayStr();
  if (!recitedOn(end)) end = addDays(end, -1);
  let n = 0, d = end;
  while (recitedOn(d)) { n++; d = addDays(d, -1); }
  return n;
}
function totalHoursAll() {
  return Object.values(STATE.records).reduce((a, r) => a + totalHours(r), 0);
}
function subjectTotals(records) {
  const acc = {};
  STATE.settings.subjects.forEach(s => acc[s] = 0);
  records.forEach(r => {
    Object.keys(r.subjectHours || {}).forEach(k => acc[k] = (acc[k] || 0) + Number(r.subjectHours[k]));
  });
  return acc;
}
function weekHours() {
  const mon = mondayOf(todayStr());
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += totalHours(getRecord(addDays(mon, i)));
  return sum;
}
function monthHours() {
  const t = todayStr();
  const prefix = t.slice(0, 7);
  return Object.entries(STATE.records)
    .filter(([k]) => k.startsWith(prefix))
    .reduce((a, [, r]) => a + totalHours(r), 0);
}
function lastNDays(n) {
  const t = todayStr();
  const arr = [];
  for (let i = n - 1; i >= 0; i--) arr.push(addDays(t, -i));
  return arr;
}

/* ---------------- 热力图 ---------------- */

function buildHeatmapWeeks(weekCount) {
  const today = todayStr();
  const start = mondayOf(addDays(today, -(weekCount - 1) * 7));
  const weeks = [];
  for (let w = 0; w < weekCount; w++) {
    const wk = [];
    for (let d = 0; d < 7; d++) wk.push(addDays(start, w * 7 + d));
    weeks.push(wk);
  }
  return weeks;
}
function heatLevel(date) {
  if (date > todayStr()) return -1; // 未来
  const r = getRecord(date);
  if (!r || !isCheckedIn(r)) return 0;
  const h = totalHours(r);
  return h >= 6 ? 4 : h >= 4 ? 3 : h >= 2 ? 2 : 1;
}
function heatColor(level) {
  if (level <= 0) return 'var(--card-solid-2)';
  return 'var(--hm' + level + ')';
}

/* ---------------- 杂项 ---------------- */

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

function debounce(fn, ms) {
  let t;
  return function () {
    const args = arguments, self = this;
    clearTimeout(t);
    t = setTimeout(() => fn.apply(self, args), ms);
  };
}

function getTheme() {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

const CAT_COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)'];
function subjectColorVar(subject) {
  const i = STATE.settings.subjects.indexOf(subject);
  return CAT_COLORS[(i < 0 ? 0 : i) % CAT_COLORS.length];
}
