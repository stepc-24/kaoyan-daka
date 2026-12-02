/* ============================================================
   record.js — 今日记录页（核心）
   ============================================================ */

const MOODS = [
  { value: 1, emoji: '😞', label: '很差' },
  { value: 2, emoji: '😕', label: '一般' },
  { value: 3, emoji: '😐', label: '还行' },
  { value: 4, emoji: '🙂', label: '不错' },
  { value: 5, emoji: '😄', label: '超棒' }
];

let rec = null;       // 今天这条记录的副本（编辑中）
let recDate = '';

function fmtNum(h) { return (Math.round(h * 10) / 10).toString(); }

function renderRecord() {
  recDate = todayStr();
  rec = getDayRecord(recDate);
  const subjects = STATE.settings.subjects;
  const examDate = STATE.settings.examDate;
  const remain = daysBetween(recDate, examDate);
  const checked = isCheckedIn(rec);

  const view = document.getElementById('view');
  view.innerHTML = `
    <section class="hero">
      ${checked ? '<span class="badge-checkin">✓ 今日已打卡</span>' : ''}
      <div class="countdown">
        <span class="label">距离考研初试还有</span>
        <div class="days">${remain >= 0 ? remain : 0}<small> 天</small></div>
        <div class="meta">${recDate} · 目标 ${esc(examDate)}</div>
      </div>
    </section>

    <section class="card">
      <div class="card-title">分科目学习时长 <span class="sub" id="hoursTotal">今日共 ${fmtHours(totalHours(rec))}</span></div>
      <div class="subject-hours" id="subjectHours">
        ${subjects.map(s => `
          <div class="subject-hour" data-subject="${esc(s)}">
            <span class="dot" style="background:${subjectColorVar(s)}"></span>
            <span class="name">${esc(s)}</span>
            <div class="stepper">
              <button data-act="minus" aria-label="减少">−</button>
              <input class="val" type="number" min="0" step="0.5" value="${fmtNum(rec.subjectHours[s] || 0)}" inputmode="decimal" />
              <button data-act="plus" aria-label="增加">+</button>
            </div>
          </div>`).join('')}
      </div>
    </section>

    <section class="card">
      <div class="card-title">今日任务 <span class="sub" id="taskCount"></span></div>
      <div class="task-add">
        <input type="text" id="taskInput" placeholder="添加今天的学习任务…" maxlength="120" />
        <button class="btn primary" id="taskAdd">添加</button>
      </div>
      <div class="task-list" id="taskList">${renderTaskList()}</div>
    </section>

    <section class="card">
      <div class="card-title">心情状态</div>
      <div class="mood-row" id="moodRow">
        ${MOODS.map(m => `
          <button class="mood ${rec.mood === m.value ? 'active' : ''}" data-mood="${m.value}" aria-label="${m.label}">
            <span class="emoji">${m.emoji}</span><span>${m.label}</span>
          </button>`).join('')}
      </div>
    </section>

    <section class="card">
      <div class="card-title">今日反思</div>
      <textarea id="reflection" rows="3" placeholder="写一句今天的反思或总结，比如「今天状态不错，数学卡在积分」…">${esc(rec.reflection)}</textarea>
    </section>

    <section class="card">
      <div class="card-title">复习进度 <span class="sub">整体掌握程度</span></div>
      <div class="progress-list" id="progressList">
        ${subjects.map(s => `
          <div class="progress-item">
            <div class="top"><span>${esc(s)}</span><span class="pct" data-pct="${esc(s)}">${rec.subjectProgress[s] || 0}%</span></div>
            <input type="range" min="0" max="100" step="5" value="${rec.subjectProgress[s] || 0}" data-subject="${esc(s)}" />
          </div>`).join('')}
      </div>
    </section>
  `;

  updateTaskCount();
  bindRecordEvents(view);
}

function renderTaskList() {
  if (!rec.tasks.length) return '<div class="empty"><div class="big">📝</div>还没有任务，添加一个开始今天吧</div>';
  return rec.tasks.map(t => `
    <div class="task ${t.done ? 'done' : ''}" data-id="${t.id}">
      <label class="box">
        <input type="checkbox" ${t.done ? 'checked' : ''} />
        <svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>
      </label>
      <span class="text">${esc(t.text)}</span>
      <button class="del" data-act="del" aria-label="删除任务">
        <svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
      </button>
    </div>`).join('');
}

function updateTaskCount() {
  const el = document.getElementById('taskCount');
  if (!el) return;
  const done = rec.tasks.filter(t => t.done).length;
  el.textContent = rec.tasks.length ? `${done}/${rec.tasks.length} 完成` : '';
}

function persist() {
  STATE.records[recDate] = rec;
  saveState();
  updateHeroBadge();
  const total = document.getElementById('hoursTotal');
  if (total) total.textContent = '今日共 ' + fmtHours(totalHours(rec));
}

const saveToast = debounce(() => toast('已保存 ✓'), 500);

function updateHeroBadge() {
  const hero = document.querySelector('.hero');
  if (!hero) return;
  const checked = isCheckedIn(rec);
  let badge = hero.querySelector('.badge-checkin');
  if (checked && !badge) {
    badge = document.createElement('span');
    badge.className = 'badge-checkin';
    badge.textContent = '✓ 今日已打卡';
    hero.appendChild(badge);
  } else if (!checked && badge) {
    badge.remove();
  }
}

function bindRecordEvents(view) {
  /* 科目时长 */
  view.querySelectorAll('.subject-hour').forEach(row => {
    const subject = row.dataset.subject;
    const input = row.querySelector('input.val');
    row.querySelector('[data-act="plus"]').addEventListener('click', () => {
      rec.subjectHours[subject] = Math.round(((Number(rec.subjectHours[subject]) || 0) + 0.5) * 10) / 10;
      input.value = fmtNum(rec.subjectHours[subject]);
      persist(); saveToast();
    });
    row.querySelector('[data-act="minus"]').addEventListener('click', () => {
      rec.subjectHours[subject] = Math.max(0, Math.round(((Number(rec.subjectHours[subject]) || 0) - 0.5) * 10) / 10);
      input.value = fmtNum(rec.subjectHours[subject]);
      persist(); saveToast();
    });
    input.addEventListener('change', () => {
      let v = Number(input.value);
      if (isNaN(v) || v < 0) v = 0;
      v = Math.round(v * 10) / 10;
      rec.subjectHours[subject] = v;
      input.value = fmtNum(v);
      persist(); saveToast();
    });
  });

  /* 任务 */
  const taskInput = view.querySelector('#taskInput');
  const addTask = () => {
    const text = taskInput.value.trim();
    if (!text) return;
    rec.tasks.push({ id: uid(), text, done: false });
    taskInput.value = '';
    view.querySelector('#taskList').innerHTML = renderTaskList();
    updateTaskCount();
    persist(); saveToast();
    bindTaskList(view);
  };
  view.querySelector('#taskAdd').addEventListener('click', addTask);
  taskInput.addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });
  bindTaskList(view);

  /* 心情 */
  view.querySelectorAll('.mood').forEach(btn => {
    btn.addEventListener('click', () => {
      rec.mood = Number(btn.dataset.mood);
      view.querySelectorAll('.mood').forEach(b => b.classList.toggle('active', b === btn));
      persist(); saveToast();
    });
  });

  /* 反思 */
  const reflection = view.querySelector('#reflection');
  reflection.addEventListener('input', debounce(() => {
    rec.reflection = reflection.value;
    persist(); saveToast();
  }, 400));

  /* 复习进度 */
  view.querySelectorAll('.progress-item').forEach(item => {
    const slider = item.querySelector('input[type="range"]');
    const pct = item.querySelector('.pct');
    slider.addEventListener('input', () => {
      const subject = slider.dataset.subject;
      rec.subjectProgress[subject] = Number(slider.value);
      pct.textContent = slider.value + '%';
      persist(); saveToast();
    });
  });
}

function bindTaskList(view) {
  const list = view.querySelector('#taskList');
  list.querySelectorAll('.task').forEach(task => {
    task.querySelector('input[type="checkbox"]').addEventListener('change', e => {
      const id = task.dataset.id;
      const t = rec.tasks.find(x => x.id === id);
      if (t) t.done = e.target.checked;
      task.classList.toggle('done', e.target.checked);
      updateTaskCount();
      persist(); saveToast();
    });
    task.querySelector('[data-act="del"]').addEventListener('click', () => {
      const id = task.dataset.id;
      rec.tasks = rec.tasks.filter(x => x.id !== id);
      list.innerHTML = renderTaskList();
      updateTaskCount();
      persist(); saveToast();
      bindTaskList(view);
    });
  });
}
