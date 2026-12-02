/* ============================================================
   settings.js — 设置页（主题、日期、科目、提醒、备份）
   ============================================================ */

function renderSettings() {
  const s = STATE.settings;
  const view = document.getElementById('view');
  view.innerHTML = `
    <section class="card">
      <div class="card-title">外观</div>
      <div class="setting-row">
        <div class="grow"><div class="t">深色模式</div><div class="d">切换深色 / 浅色主题</div></div>
        <label class="switch"><input type="checkbox" id="themeSwitch" ${s.theme === 'dark' ? 'checked' : ''}><span class="track"></span><span class="thumb"></span></label>
      </div>
    </section>

    <section class="card">
      <div class="card-title">考研目标</div>
      <div class="setting-row">
        <div class="grow"><div class="t">考研初试日期</div><div class="d">用于首页倒计时</div></div>
        <input type="date" id="examDate" value="${esc(s.examDate)}" />
      </div>
    </section>

    <section class="card">
      <div class="card-title">学习目标</div>
      <div class="setting-row">
        <div class="grow"><div class="t">每日目标时长</div><div class="d">用于首页「今日学习目标」达成率</div></div>
        <input type="number" id="dailyGoalHours" min="0" step="0.5" value="${esc(s.dailyGoalHours)}" style="width:90px" />
      </div>
    </section>

    <section class="card">
      <div class="card-title">学习科目</div>
      <div class="subjects-list" id="subjectsList"></div>
      <div class="task-add" style="margin-top:12px">
        <input type="text" id="newSubject" placeholder="添加新科目…" maxlength="8" />
        <button class="btn primary" id="addSubject">添加</button>
      </div>
    </section>

    <section class="card">
      <div class="card-title">每日提醒</div>
      <div class="setting-row">
        <div class="grow"><div class="t">开启提醒</div><div class="d">每天定时提醒你打卡</div></div>
        <label class="switch"><input type="checkbox" id="reminderOn" ${s.reminderOn ? 'checked' : ''}><span class="track"></span><span class="thumb"></span></label>
      </div>
      <div class="setting-row">
        <div class="grow"><div class="t">提醒时间</div><div class="d">到点未打卡时发送通知</div></div>
        <input type="time" id="reminderTime" value="${esc(s.reminderTime)}" />
      </div>
      <div style="margin-top:12px">
        <button class="btn sm" id="testReminder">发送测试提醒</button>
      </div>
    </section>

    <section class="card">
      <div class="card-title">数据备份</div>
      <div class="setting-row">
        <div class="grow"><div class="t">导出数据</div><div class="d">下载 JSON 备份文件</div></div>
        <button class="btn sm" id="exportBtn">导出</button>
      </div>
      <div class="setting-row">
        <div class="grow"><div class="t">导入数据</div><div class="d">从备份文件恢复（覆盖当前）</div></div>
        <button class="btn sm" id="importBtn">导入</button>
      </div>
      <div class="setting-row">
        <div class="grow"><div class="t">清除所有数据</div><div class="d">不可恢复</div></div>
        <button class="btn sm danger" id="clearBtn">清除</button>
      </div>
      <input type="file" id="importFile" accept="application/json,.json" hidden />
    </section>

    <div style="text-align:center;color:var(--faint);font-size:12px;padding:8px 0 4px">28考研 · 每日打卡 v1.0 · 数据仅存于本机浏览器</div>
  `;

  renderSubjectsList();
  bindSettingsEvents();
}

function renderSubjectsList() {
  const box = document.getElementById('subjectsList');
  if (!box) return;
  box.innerHTML = STATE.settings.subjects.map(s => `
    <div class="srow">
      <input type="text" value="${esc(s)}" data-subject="${esc(s)}" maxlength="8" />
      <button class="del" data-del="${esc(s)}" aria-label="删除科目">
        <svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
      </button>
    </div>`).join('');
}

function bindSettingsEvents() {
  const view = document.getElementById('view');

  view.querySelector('#themeSwitch').addEventListener('change', e => {
    STATE.settings.theme = e.target.checked ? 'dark' : 'light';
    saveState();
    applyTheme(STATE.settings.theme);
  });

  view.querySelector('#examDate').addEventListener('change', e => {
    if (!e.target.value) return;
    STATE.settings.examDate = e.target.value;
    saveState();
    toast('已更新考研日期');
  });

  view.querySelector('#dailyGoalHours').addEventListener('change', e => {
    let v = Number(e.target.value);
    if (isNaN(v) || v < 0) v = 0;
    v = Math.round(v * 10) / 10;
    STATE.settings.dailyGoalHours = v;
    saveState();
    e.target.value = v;
    toast('已更新每日目标时长');
  });

  /* 科目 */
  view.querySelector('#addSubject').addEventListener('click', () => {
    const input = view.querySelector('#newSubject');
    const name = input.value.trim();
    if (!name) { toast('请输入科目名称'); return; }
    if (STATE.settings.subjects.includes(name)) { toast('该科目已存在'); return; }
    STATE.settings.subjects.push(name);
    saveState();
    input.value = '';
    renderSubjectsList();
    bindSubjectListEvents();
    toast('已添加「' + name + '」');
  });
  view.querySelector('#newSubject').addEventListener('keydown', e => {
    if (e.key === 'Enter') view.querySelector('#addSubject').click();
  });
  bindSubjectListEvents();

  /* 提醒 */
  view.querySelector('#reminderOn').addEventListener('change', e => {
    STATE.settings.reminderOn = e.target.checked;
    saveState();
    if (e.target.checked) requestNotification();
  });
  view.querySelector('#reminderTime').addEventListener('change', e => {
    if (e.target.value) { STATE.settings.reminderTime = e.target.value; saveState(); }
  });
  view.querySelector('#testReminder').addEventListener('click', () => {
    requestNotification();
    setTimeout(() => notify('测试提醒 ✅', '通知正常，每天 ' + STATE.settings.reminderTime + ' 会提醒你打卡'), 300);
    toast('已尝试发送通知');
  });

  /* 备份 */
  view.querySelector('#exportBtn').addEventListener('click', () => {
    const blob = new Blob([exportJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kaoyan28-backup-' + todayStr() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('已导出备份 ✓');
  });

  view.querySelector('#importBtn').addEventListener('click', () => view.querySelector('#importFile').click());
  view.querySelector('#importFile').addEventListener('change', e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (!confirm('导入将覆盖当前所有数据，确定继续？')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importState(reader.result);
      toast(res.ok ? '导入成功 ✓' : res.error);
      if (res.ok) renderSettings();
    };
    reader.onerror = () => toast('读取文件失败');
    reader.readAsText(f);
  });

  view.querySelector('#clearBtn').addEventListener('click', () => {
    if (!confirm('确定清除所有数据？此操作不可恢复！')) return;
    if (!confirm('再次确认：所有打卡记录都将被删除')) return;
    resetState();
    renderSettings();
    toast('已清除所有数据');
  });
}

function bindSubjectListEvents() {
  document.querySelectorAll('#subjectsList .srow input').forEach(input => {
    input.addEventListener('change', () => {
      const old = input.dataset.subject;
      const newName = input.value.trim();
      if (!newName) { input.value = old; return; }
      if (newName === old) return;
      if (STATE.settings.subjects.includes(newName)) { toast('科目已存在'); input.value = old; return; }
      const idx = STATE.settings.subjects.indexOf(old);
      STATE.settings.subjects[idx] = newName;
      Object.values(STATE.records).forEach(r => {
        if (r.subjectHours && old in r.subjectHours) {
          r.subjectHours[newName] = Math.round(((r.subjectHours[newName] || 0) + r.subjectHours[old]) * 100) / 100;
          delete r.subjectHours[old];
        }
        if (r.subjectProgress && old in r.subjectProgress) {
          r.subjectProgress[newName] = r.subjectProgress[old];
          delete r.subjectProgress[old];
        }
      });
      saveState();
      input.dataset.subject = newName;
      toast('已重命名为「' + newName + '」');
    });
  });

  document.querySelectorAll('#subjectsList .srow .del').forEach(btn => {
    btn.addEventListener('click', () => {
      const subject = btn.dataset.del;
      if (STATE.settings.subjects.length <= 1) { toast('至少保留一个科目'); return; }
      if (!confirm('删除科目「' + subject + '」？其历史时长与进度数据也会一并移除。')) return;
      STATE.settings.subjects = STATE.settings.subjects.filter(s => s !== subject);
      Object.values(STATE.records).forEach(r => {
        if (r.subjectHours) delete r.subjectHours[subject];
        if (r.subjectProgress) delete r.subjectProgress[subject];
      });
      saveState();
      renderSubjectsList();
      bindSubjectListEvents();
      toast('已删除「' + subject + '」');
    });
  });
}
