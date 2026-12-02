/* ============================================================
   app.js — 应用入口、导航、主题、提醒
   ============================================================ */

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#eef1f7' : '#0a0c10');
}

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('show'), 1900);
}

function notify(title, body) {
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      const n = new Notification(title, { body, tag: 'kaoyan28', icon: 'icons/icon.svg' });
      setTimeout(() => n.close(), 8000);
    }
  } catch (e) { /* 静默降级 */ }
}

function requestNotification() {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'default') Notification.requestPermission();
}

const TABS = { record: renderRecord, timer: renderTimer, stats: renderStats, health: renderHealth, settings: renderSettings };

function switchTab(tab) {
  if (!TABS[tab]) return;
  document.querySelectorAll('.tab').forEach(b => {
    const active = b.dataset.tab === tab;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  TABS[tab]();
  window.scrollTo(0, 0);
}

function initTabbar() {
  document.getElementById('tabbar').addEventListener('click', e => {
    const btn = e.target.closest('.tab');
    if (btn) switchTab(btn.dataset.tab);
  });
}

/* ---------------- 每日提醒 ---------------- */

let lastRemindedDate = '';

function checkReminder() {
  if (!STATE.settings.reminderOn) return;
  const now = new Date();
  const hm = pad(now.getHours()) + ':' + pad(now.getMinutes());
  const today = todayStr();
  if (hm !== STATE.settings.reminderTime) return;
  if (lastRemindedDate === today) return;
  if (isCheckedIn(getRecord(today))) return;
  lastRemindedDate = today;
  notify('该打卡啦 ✍️', '今天的考研学习记录还没填哦');
  toast('提醒：记得打卡今天的学习 📌');
}

/* ---------------- 启动 ---------------- */

function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  const secure = location.protocol === 'https:' ||
    location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (!secure) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

function init() {
  applyTheme(STATE.settings.theme);
  initTabbar();
  switchTab('record');
  requestNotification();
  registerSW();
  setInterval(checkReminder, 30000);
}

document.addEventListener('DOMContentLoaded', init);
