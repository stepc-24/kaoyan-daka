/* ============================================================
   storage.js — 本地存储、默认值、导入导出、校验
   ============================================================ */

const STORAGE_KEY = 'kaoyan28';
const DEFAULT_SUBJECTS = ['数学', '英语', '政治', '专业课'];
const DEFAULTS = {
  settings: {
    examDate: '2027-12-25',
    subjects: DEFAULT_SUBJECTS.slice(),
    dailyGoalHours: 6,
    reminderTime: '21:00',
    reminderOn: true,
    theme: 'dark'
  },
  records: {}
};

function normalize(data) {
  const out = JSON.parse(JSON.stringify(DEFAULTS));
  const s = data && data.settings;
  if (s && typeof s === 'object') {
    if (s.examDate) out.settings.examDate = s.examDate;
    if (Array.isArray(s.subjects) && s.subjects.length) out.settings.subjects = s.subjects;
    if (typeof s.dailyGoalHours === 'number' && s.dailyGoalHours >= 0) out.settings.dailyGoalHours = s.dailyGoalHours;
    if (s.reminderTime) out.settings.reminderTime = s.reminderTime;
    if (typeof s.reminderOn === 'boolean') out.settings.reminderOn = s.reminderOn;
    if (s.theme === 'light' || s.theme === 'dark') out.settings.theme = s.theme;
  }
  if (data && data.records && typeof data.records === 'object' && !Array.isArray(data.records)) {
    out.records = data.records;
  }
  return out;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return JSON.parse(JSON.stringify(DEFAULTS));
    return normalize(JSON.parse(raw));
  } catch (e) {
    return JSON.parse(JSON.stringify(DEFAULTS));
  }
}

var STATE = loadState();

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(STATE));
    return true;
  } catch (e) {
    toast('保存失败：浏览器存储不可用');
    return false;
  }
}

function resetState() {
  STATE = JSON.parse(JSON.stringify(DEFAULTS));
  return saveState();
}

function exportJSON() {
  return JSON.stringify(STATE, null, 2);
}

function importState(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { ok: false, error: 'JSON 解析失败，文件可能已损坏' };
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, error: '数据格式不正确' };
  }
  if (data.records === undefined && data.settings === undefined) {
    return { ok: false, error: '未找到有效的数据（缺少 records/settings）' };
  }
  STATE = normalize(data);
  const saved = saveState();
  return { ok: saved, error: saved ? '' : '保存失败' };
}
