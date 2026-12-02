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
let mistakeSubject = '';

function fmtNum(h) { return (Math.round(h * 10) / 10).toString(); }

function renderRecord() {
  recDate = todayStr();
  rec = getDayRecord(recDate);
  const subjects = STATE.settings.subjects;
  const examDate = STATE.settings.examDate;
  const remain = daysBetween(recDate, examDate);
  const checked = isCheckedIn(rec);
  mistakeSubject = subjects[0] || '';
  const goal = Number(STATE.settings.dailyGoalHours) || 0;
  const hoursToday = totalHours(rec);
  const goalPct = goal > 0 ? Math.min(100, Math.round(hoursToday / goal * 100)) : 0;

  const view = document.getElementById('view');
  view.innerHTML = `
    <section class="hero">
      ${checked ? '<span class="badge-checkin">✓ 今日已打卡</span>' : ''}
      <div class="countdown">
        <span class="label">距离考研初试还有</span>
        <div class="days">${remain >= 0 ? remain : 0}<small> 天</small></div>
        <div class="meta">${recDate} · 目标 ${esc(examDate)}</div>
        <div class="goal-wrap">
          <div class="goal-top"><span>今日学习目标</span><span id="goalText">${goal > 0 ? fmtHours(hoursToday) + ' / ' + fmtHours(goal) + (goalPct >= 100 ? ' ✓ 达标' : '') : '未设置目标'}</span></div>
          <div class="goal-bar"><div class="goal-fill${goalPct >= 100 ? ' full' : ''}" id="goalFill" style="width:${goalPct}%"></div></div>
        </div>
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
      <div class="card-title">今日三只青蛙 <span class="sub" id="top3Count">${rec.top3.length}/3</span></div>
      <div class="task-add">
        <input type="text" id="top3Input" placeholder="写下今天最重要的 3 件事…" maxlength="80" />
        <button class="btn primary" id="top3Add">添加</button>
      </div>
      <div class="task-list" id="top3List">${renderTop3List()}</div>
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
      <div class="card-title">刷题 · 背诵</div>
      <div class="sub-label">刷题量（今日做了几道题）</div>
      <div class="subject-hours" id="problemHours">
        ${subjects.map(s => `
          <div class="subject-hour" data-subject="${esc(s)}">
            <span class="dot" style="background:${subjectColorVar(s)}"></span>
            <span class="name">${esc(s)}</span>
            <div class="stepper">
              <button data-act="minus" aria-label="减少">−</button>
              <input class="val" type="number" min="0" step="1" value="${rec.problemCounts[s] || 0}" inputmode="numeric" />
              <button data-act="plus" aria-label="增加">+</button>
            </div>
          </div>`).join('')}
      </div>
      <div class="recite-row">
        <div class="grow">
          <div class="sub-label">单词 / 背诵（今日数量）</div>
          <div class="recite-hint" id="reciteHint">🔥 连续 ${reciteStreak()} 天</div>
        </div>
        <div class="stepper">
          <button id="reciteMinus" aria-label="减少">−</button>
          <input id="reciteVal" class="val" type="number" min="0" step="10" value="${rec.reciteCount || 0}" inputmode="numeric" />
          <button id="recitePlus" aria-label="增加">+</button>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="card-title">错题 · 薄弱点</div>
      <div class="chip-row" id="mistakeSubject" style="margin-bottom:10px">
        ${subjects.map((s, i) => `<button class="chip ${i === 0 ? 'active' : ''}" data-subject="${esc(s)}">${esc(s)}</button>`).join('')}
      </div>
      <div class="task-add">
        <input type="text" id="mistakeInput" placeholder="记下错题或薄弱知识点…" maxlength="120" />
        <button class="btn primary" id="mistakeAdd">添加</button>
      </div>
      <div class="task-list" id="mistakeList">${renderMistakeList()}</div>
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

function renderTop3List() {
  if (!rec.top3.length) return '<div class="empty"><div class="big">🐸</div>先写下今天最重要的 3 件事</div>';
  return rec.top3.map(t => `
    <div class="task ${t.done ? 'done' : ''}" data-id="${t.id}">
      <label class="box">
        <input type="checkbox" ${t.done ? 'checked' : ''} />
        <svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>
      </label>
      <span class="text">${esc(t.text)}</span>
      <button class="del" data-act="del" aria-label="删除">
        <svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
      </button>
    </div>`).join('');
}

function updateTop3Count() {
  const el = document.getElementById('top3Count');
  if (el) el.textContent = rec.top3.length + '/3';
}

function renderMistakeList() {
  const items = [];
  STATE.settings.subjects.forEach(s => {
    (rec.mistakes[s] || []).forEach(m => items.push({ s, m }));
  });
  if (!items.length) return '<div class="empty"><div class="big">📌</div>还没有记录，把卡住的错题记下来吧</div>';
  return items.map(({ s, m }) => `
    <div class="task mistake" data-subject="${esc(s)}" data-text="${esc(m)}">
      <span class="mistake-tag" style="background:${subjectColorVar(s)}">${esc(s)}</span>
      <span class="text">${esc(m)}</span>
      <button class="del" data-act="del" aria-label="删除">
        <svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
      </button>
    </div>`).join('');
}

function persist() {
  STATE.records[recDate] = rec;
  saveState();
  updateHeroBadge();
  const total = document.getElementById('hoursTotal');
  if (total) total.textContent = '今日共 ' + fmtHours(totalHours(rec));
  updateGoalUI();
}

function updateGoalUI() {
  const text = document.getElementById('goalText');
  if (!text) return;
  const goal = Number(STATE.settings.dailyGoalHours) || 0;
  const h = totalHours(rec);
  const fill = document.getElementById('goalFill');
  if (goal <= 0) {
    text.textContent = '未设置目标';
    if (fill) { fill.style.width = '0%'; fill.classList.remove('full'); }
    return;
  }
  const pct = Math.min(100, Math.round(h / goal * 100));
  text.textContent = fmtHours(h) + ' / ' + fmtHours(goal) + (pct >= 100 ? ' ✓ 达标' : '');
  if (fill) { fill.style.width = pct + '%'; fill.classList.toggle('full', pct >= 100); }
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
  view.querySelectorAll('#subjectHours .subject-hour').forEach(row => {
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

  /* 三只青蛙 */
  const top3Input = view.querySelector('#top3Input');
  const addTop3 = () => {
    const text = top3Input.value.trim();
    if (!text) return;
    if (rec.top3.length >= 3) { toast('最多 3 只青蛙'); return; }
    rec.top3.push({ id: uid(), text, done: false });
    top3Input.value = '';
    view.querySelector('#top3List').innerHTML = renderTop3List();
    updateTop3Count();
    persist(); saveToast();
    bindTop3List(view);
  };
  view.querySelector('#top3Add').addEventListener('click', addTop3);
  top3Input.addEventListener('keydown', e => { if (e.key === 'Enter') addTop3(); });
  bindTop3List(view);

  /* 刷题量 */
  view.querySelectorAll('#problemHours .subject-hour').forEach(row => {
    const subject = row.dataset.subject;
    const input = row.querySelector('input.val');
    row.querySelector('[data-act="plus"]').addEventListener('click', () => {
      rec.problemCounts[subject] = (Number(rec.problemCounts[subject]) || 0) + 1;
      input.value = rec.problemCounts[subject];
      persist(); saveToast();
    });
    row.querySelector('[data-act="minus"]').addEventListener('click', () => {
      rec.problemCounts[subject] = Math.max(0, (Number(rec.problemCounts[subject]) || 0) - 1);
      input.value = rec.problemCounts[subject];
      persist(); saveToast();
    });
    input.addEventListener('change', () => {
      let v = Number(input.value);
      if (isNaN(v) || v < 0) v = 0;
      v = Math.round(v);
      rec.problemCounts[subject] = v;
      input.value = v;
      persist(); saveToast();
    });
  });

  /* 单词 / 背诵 */
  const reciteVal = view.querySelector('#reciteVal');
  const setRecite = v => {
    v = Math.max(0, Math.round(Number(v) || 0));
    rec.reciteCount = v;
    reciteVal.value = v;
    const hint = document.getElementById('reciteHint');
    if (hint) hint.textContent = '🔥 连续 ' + reciteStreak() + ' 天';
    persist(); saveToast();
  };
  view.querySelector('#recitePlus').addEventListener('click', () => setRecite((rec.reciteCount || 0) + 10));
  view.querySelector('#reciteMinus').addEventListener('click', () => setRecite((rec.reciteCount || 0) - 10));
  reciteVal.addEventListener('change', () => setRecite(reciteVal.value));

  /* 错题 / 薄弱点 */
  view.querySelectorAll('#mistakeSubject .chip').forEach(chip => {
    chip.addEventListener('click', () => {
      mistakeSubject = chip.dataset.subject;
      view.querySelectorAll('#mistakeSubject .chip').forEach(c => c.classList.toggle('active', c === chip));
    });
  });
  const mistakeInput = view.querySelector('#mistakeInput');
  const addMistake = () => {
    const text = mistakeInput.value.trim();
    if (!text) return;
    (rec.mistakes[mistakeSubject] = rec.mistakes[mistakeSubject] || []).push(text);
    mistakeInput.value = '';
    view.querySelector('#mistakeList').innerHTML = renderMistakeList();
    persist(); saveToast();
    bindMistakeList(view);
  };
  view.querySelector('#mistakeAdd').addEventListener('click', addMistake);
  mistakeInput.addEventListener('keydown', e => { if (e.key === 'Enter') addMistake(); });
  bindMistakeList(view);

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

function bindTop3List(view) {
  const list = view.querySelector('#top3List');
  list.querySelectorAll('.task').forEach(task => {
    task.querySelector('input[type="checkbox"]').addEventListener('change', e => {
      const id = task.dataset.id;
      const t = rec.top3.find(x => x.id === id);
      if (t) t.done = e.target.checked;
      task.classList.toggle('done', e.target.checked);
      persist(); saveToast();
    });
    task.querySelector('[data-act="del"]').addEventListener('click', () => {
      const id = task.dataset.id;
      rec.top3 = rec.top3.filter(x => x.id !== id);
      list.innerHTML = renderTop3List();
      updateTop3Count();
      persist(); saveToast();
      bindTop3List(view);
    });
  });
}

function bindMistakeList(view) {
  const list = view.querySelector('#mistakeList');
  list.querySelectorAll('.task.mistake').forEach(task => {
    task.querySelector('[data-act="del"]').addEventListener('click', () => {
      const s = task.dataset.subject;
      const m = task.dataset.text;
      rec.mistakes[s] = (rec.mistakes[s] || []).filter(x => x !== m);
      list.innerHTML = renderMistakeList();
      persist(); saveToast();
      bindMistakeList(view);
    });
  });
}
