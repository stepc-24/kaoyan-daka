/* ============================================================
   timer.js — 专注计时器（正计时 / 番茄钟）
   ============================================================ */

const FOCUS_SEC = 25 * 60;
const BREAK_SEC = 5 * 60;
const RING_R = 120;
const RING_C = 2 * Math.PI * RING_R;

let tState = {
  running: false,
  mode: 'pomodoro',      // 'pomodoro' | 'countup'
  phase: 'focus',        // 'focus' | 'break'
  seconds: 0,
  subject: null,
  completed: 0
};
let timerInterval = null;

function addHoursToToday(subject, hours) {
  const d = todayStr();
  const r = getDayRecord(d);
  r.subjectHours[subject] = Math.round(((Number(r.subjectHours[subject]) || 0) + hours) * 100) / 100;
  STATE.records[d] = r;
  saveState();
}

function ensureTimerLoop() {
  if (timerInterval) return;
  timerInterval = setInterval(() => {
    if (!tState.running) return;
    tState.seconds++;
    if (tState.mode === 'pomodoro') {
      const limit = tState.phase === 'focus' ? FOCUS_SEC : BREAK_SEC;
      if (tState.seconds >= limit) phaseComplete();
    }
    updateTimerUI();
  }, 1000);
}

function phaseComplete() {
  if (tState.phase === 'focus') {
    addHoursToToday(tState.subject, FOCUS_SEC / 3600);
    tState.completed++;
    toast(`🍅 番茄钟完成，已计入「${tState.subject}」`);
    notify('番茄钟完成 🍅', `已为「${tState.subject}」记录 25 分钟，休息一下吧`);
    if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
    tState.phase = 'break';
    tState.seconds = 0;
  } else {
    toast('休息结束，继续专注吧 💪');
    notify('休息结束', '该回到书本前了');
    tState.phase = 'focus';
    tState.seconds = 0;
  }
}

function renderTimer() {
  const subjects = STATE.settings.subjects;
  if (!subjects.includes(tState.subject)) tState.subject = subjects[0] || '科目';
  if (!tState.subject) tState.subject = '科目';

  const view = document.getElementById('view');
  view.innerHTML = `
    <section class="card solid timer-wrap">
      <div class="card-title" style="width:100%">选择科目</div>
      <div class="chip-row timer-subject" id="timerSubjects" style="margin-bottom:20px">
        ${subjects.map(s => `<button class="chip ${s === tState.subject ? 'active' : ''}" data-subject="${esc(s)}">${esc(s)}</button>`).join('')}
      </div>

      <div class="ring-box ${tState.running ? 'running' : ''}" id="ringBox">
        <svg viewBox="0 0 260 260">
          <circle class="ring-track" cx="130" cy="130" r="${RING_R}"/>
          <circle class="ring-bar" id="ringBar" cx="130" cy="130" r="${RING_R}"/>
        </svg>
        <div class="ring-center">
          <div class="time" id="timerTime">25:00</div>
          <div class="hint" id="timerHint">专注 · ${esc(tState.subject)}</div>
        </div>
      </div>

      <div class="range-tabs" id="modeTabs">
        <button class="chip ${tState.mode === 'pomodoro' ? 'active' : ''}" data-mode="pomodoro">🍅 番茄钟</button>
        <button class="chip ${tState.mode === 'countup' ? 'active' : ''}" data-mode="countup">⏱ 正计时</button>
      </div>

      <div class="timer-controls">
        <button class="btn ghost" id="timerReset">重置</button>
        <button class="btn primary" id="timerStart">开始</button>
      </div>
      <div style="margin-top:16px;font-size:12px;color:var(--faint);text-align:center">
        ${tState.mode === 'pomodoro' ? '每 25 分钟专注后自动计入所选科目' : '暂停时自动把本次时长计入所选科目'}
      </div>
    </section>
  `;

  const view2 = view;
  view2.querySelector('#timerSubjects').addEventListener('click', e => {
    const btn = e.target.closest('[data-subject]');
    if (!btn) return;
    tState.subject = btn.dataset.subject;
    view2.querySelectorAll('#timerSubjects .chip').forEach(c => c.classList.toggle('active', c === btn));
    updateTimerUI();
  });

  view2.querySelector('#modeTabs').addEventListener('click', e => {
    const btn = e.target.closest('[data-mode]');
    if (!btn) return;
    tState.mode = btn.dataset.mode;
    tState.running = false;
    tState.seconds = 0;
    tState.phase = 'focus';
    view2.querySelectorAll('#modeTabs .chip').forEach(c => c.classList.toggle('active', c === btn));
    updateTimerUI();
  });

  view2.querySelector('#timerStart').addEventListener('click', () => {
    tState.running = !tState.running;
    if (tState.running) {
      ensureTimerLoop();
    } else if (tState.mode === 'countup' && tState.seconds > 0) {
      addHoursToToday(tState.subject, tState.seconds / 3600);
      toast(`已计入「${tState.subject}」${fmtDur(tState.seconds)}`);
      tState.seconds = 0;
    }
    view2.querySelector('#ringBox').classList.toggle('running', tState.running);
    updateTimerUI();
  });

  view2.querySelector('#timerReset').addEventListener('click', () => {
    tState.running = false;
    tState.seconds = 0;
    tState.phase = 'focus';
    view2.querySelector('#ringBox').classList.remove('running');
    updateTimerUI();
  });

  updateTimerUI();
}

function updateTimerUI() {
  const timeEl = document.getElementById('timerTime');
  if (!timeEl) return; // 计时页未显示
  const hintEl = document.getElementById('timerHint');
  const bar = document.getElementById('ringBar');
  const startBtn = document.getElementById('timerStart');
  const box = document.getElementById('ringBox');

  let display, progress, color = 'var(--accent)';
  if (tState.mode === 'countup') {
    display = fmtDur(tState.seconds);
    progress = 1; // 满环
    hintEl.textContent = '正计时 · ' + tState.subject;
  } else {
    const limit = tState.phase === 'focus' ? FOCUS_SEC : BREAK_SEC;
    display = fmtDur(Math.max(0, limit - tState.seconds));
    progress = tState.seconds / limit;
    if (tState.phase === 'break') color = 'var(--good)';
    hintEl.textContent = (tState.phase === 'focus' ? '专注中 · ' : '休息中 · ') + tState.subject;
  }

  timeEl.textContent = display;
  bar.style.strokeDasharray = RING_C;
  bar.style.strokeDashoffset = RING_C * (1 - progress);
  bar.style.stroke = color;
  bar.style.filter = tState.running ? `drop-shadow(0 0 10px ${color})` : 'none';
  if (startBtn) startBtn.textContent = tState.running ? '暂停' : '开始';
  if (box) box.classList.toggle('running', tState.running);
}
