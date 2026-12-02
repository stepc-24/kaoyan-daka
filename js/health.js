/* ============================================================
   health.js — 健康页（喝水 / 饮食 / 健身）
   ============================================================ */

const BODY_PARTS = ['胸', '背', '腿', '肩', '手臂', '核心', '臀', '有氧', '其他'];
const WATER_TARGET = 8;

let hrec = null;       // 今天这条记录副本（编辑中）
let hrecDate = '';

function hpersist() {
  STATE.records[hrecDate] = hrec;
  saveState();
}
const hsaveToast = debounce(() => toast('已保存 ✓'), 500);

function fmtW(w) {
  const n = Number(w);
  return (isNaN(n) || n <= 0) ? '—' : ((Math.round(n * 10) / 10) + ' kg');
}

function renderHealth() {
  hrecDate = todayStr();
  hrec = getDayRecord(hrecDate);
  const h = hrec.health;
  const water = h.water;
  const exs = h.workout.exercises;

  const view = document.getElementById('view');
  view.innerHTML = `
    <section class="hero">
      <div class="health-head">
        <div class="health-title">今日健康</div>
        <div class="health-sub">${hrecDate} · 喝水 · 饮食 · 健身，坚持每一天 💪</div>
      </div>
    </section>

    <section class="card">
      <div class="card-title">喝水 <span class="sub">目标 ${WATER_TARGET} 杯</span></div>
      <div class="water-row">
        <button class="water-btn" id="waterMinus" aria-label="少一杯">−</button>
        <div class="water-num"><div class="big" id="waterNum">${water}</div><div class="unit">杯</div></div>
        <button class="water-btn" id="waterPlus" aria-label="多一杯">+</button>
      </div>
      <div class="water-bar"><div class="fill${water >= WATER_TARGET ? ' full' : ''}" id="waterFill" style="width:${Math.min(100, Math.round(water / WATER_TARGET * 100))}%"></div></div>
      <div class="water-hint" id="waterHint">${water >= WATER_TARGET ? '✅ 今日已达标，继续保持' : '还差 ' + (WATER_TARGET - water) + ' 杯达标'}</div>
    </section>

    <section class="card">
      <div class="card-title">每日饮食</div>
      <div class="meal-list">
        ${[['breakfast', '🌅 早餐'], ['lunch', '☀️ 午餐'], ['dinner', '🌙 晚餐'], ['snack', '🍎 加餐']].map(([k, label]) => `
          <div class="meal-row">
            <span class="meal-label">${label}</span>
            <input type="text" class="meal-input" data-meal="${k}" placeholder="记下吃了什么…" maxlength="80" value="${esc(h.meals[k] || '')}" />
          </div>`).join('')}
      </div>
    </section>

    <section class="card">
      <div class="card-title">今日健身</div>
      <div class="meal-row">
        <span class="meal-label">🏋️ 训练前</span>
        <input type="text" class="meal-input" id="beforeMeal" placeholder="训练前吃了什么…" maxlength="80" value="${esc(h.workout.beforeMeal || '')}" />
      </div>
      <div class="meal-row" style="margin-bottom:6px">
        <span class="meal-label">🥤 训练后</span>
        <input type="text" class="meal-input" id="afterMeal" placeholder="训练后吃了什么…" maxlength="80" value="${esc(h.workout.afterMeal || '')}" />
      </div>

      <div class="ex-head"><span>动作记录</span><span class="sub" id="exCount">共 ${exs.length} 个</span></div>
      <div class="ex-list" id="exList">${renderExList()}</div>
      <button class="btn primary block" id="addEx">＋ 添加动作</button>
    </section>
  `;

  bindHealthEvents(view);
}

function renderExList() {
  const exs = hrec.health.workout.exercises;
  if (!exs.length) return '<div class="empty"><div class="big">🏋️</div>还没有动作，点下方「添加动作」开始</div>';
  return exs.map((e, i) => `
    <div class="ex-item" data-i="${i}">
      <div class="ex-row1">
        <select class="ex-part" data-f="part">${BODY_PARTS.map(p => `<option${e.part === p ? ' selected' : ''}>${p}</option>`).join('')}</select>
        <input class="ex-name" data-f="name" placeholder="动作名，如卧推" maxlength="12" value="${esc(e.name)}" />
        <button class="ex-del" data-del="${i}" aria-label="删除动作">
          <svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
        </button>
      </div>
      <div class="ex-nums">
        <label>重量(kg)<input class="ex-w" data-f="weight" type="number" min="0" step="0.5" value="${e.weight == null ? '' : e.weight}" placeholder="kg" inputmode="decimal" /></label>
        <label>组数<input class="ex-s" data-f="sets" type="number" min="0" step="1" value="${e.sets == null ? '' : e.sets}" placeholder="组" inputmode="numeric" /></label>
        <label>每组次数<input class="ex-r" data-f="reps" type="number" min="0" step="1" value="${e.reps == null ? '' : e.reps}" placeholder="次" inputmode="numeric" /></label>
      </div>
      <div class="ex-cmp hint" data-cmp="${i}"></div>
    </div>`).join('');
}

function bindHealthEvents(view) {
  /* 喝水 */
  const setWater = v => {
    v = Math.max(0, Math.min(30, Math.round(v)));
    hrec.health.water = v;
    const num = view.querySelector('#waterNum');
    const fill = view.querySelector('#waterFill');
    const hint = view.querySelector('#waterHint');
    num.textContent = v;
    const pct = Math.min(100, Math.round(v / WATER_TARGET * 100));
    fill.style.width = pct + '%';
    fill.classList.toggle('full', v >= WATER_TARGET);
    hint.textContent = v >= WATER_TARGET ? '✅ 今日已达标，继续保持' : ('还差 ' + (WATER_TARGET - v) + ' 杯达标');
    hpersist(); hsaveToast();
  };
  view.querySelector('#waterPlus').addEventListener('click', () => setWater((hrec.health.water || 0) + 1));
  view.querySelector('#waterMinus').addEventListener('click', () => setWater((hrec.health.water || 0) - 1));

  /* 每日饮食 */
  view.querySelectorAll('.meal-input[data-meal]').forEach(inp => {
    inp.addEventListener('input', debounce(() => {
      hrec.health.meals[inp.dataset.meal] = inp.value;
      hpersist(); hsaveToast();
    }, 400));
  });

  /* 训练前后饮食 */
  const before = view.querySelector('#beforeMeal');
  const after = view.querySelector('#afterMeal');
  before.addEventListener('input', debounce(() => { hrec.health.workout.beforeMeal = before.value; hpersist(); hsaveToast(); }, 400));
  after.addEventListener('input', debounce(() => { hrec.health.workout.afterMeal = after.value; hpersist(); hsaveToast(); }, 400));

  /* 添加动作 */
  view.querySelector('#addEx').addEventListener('click', () => {
    hrec.health.workout.exercises.push({ id: uid(), part: '胸', name: '', weight: '', sets: '', reps: '' });
    view.querySelector('#exList').innerHTML = renderExList();
    updateExCount(view);
    bindExList(view);
    hpersist(); hsaveToast();
  });

  bindExList(view);
}

function updateExCount(view) {
  const c = view.querySelector('#exCount');
  if (c) c.textContent = '共 ' + hrec.health.workout.exercises.length + ' 个';
}

function bindExList(view) {
  const list = view.querySelector('#exList');
  list.querySelectorAll('.ex-item').forEach(item => {
    const i = Number(item.dataset.i);
    const ex = hrec.health.workout.exercises[i];
    if (!ex) return;

    const refreshCmp = () => updateExCmp(item);

    item.querySelectorAll('[data-f]').forEach(field => {
      const f = field.dataset.f;
      field.addEventListener('change', () => {
        const val = field.value;
        if (f === 'part' || f === 'name') ex[f] = val;
        else ex[f] = val === '' ? '' : Number(val);
        refreshCmp();
        hpersist(); hsaveToast();
      });
      if (f === 'name' || f === 'weight' || f === 'reps') {
        field.addEventListener('input', refreshCmp);
      }
    });

    item.querySelector('[data-del]').addEventListener('click', () => {
      hrec.health.workout.exercises.splice(i, 1);
      list.innerHTML = renderExList();
      updateExCount(view);
      bindExList(view);
      hpersist(); hsaveToast();
    });

    refreshCmp();
  });
}

function normName(n) { return String(n || '').trim().replace(/\s+/g, '').toLowerCase(); }

function lastExercise(name) {
  const key = normName(name);
  if (!key) return null;
  const dates = Object.keys(STATE.records).filter(d => d < hrecDate).sort().reverse();
  for (const d of dates) {
    const rec = getRecord(d);
    const exs = (rec && rec.health && rec.health.workout && rec.health.workout.exercises) || [];
    for (let i = exs.length - 1; i >= 0; i--) {
      if (normName(exs[i].name) === key) return Object.assign({ date: d }, exs[i]);
    }
  }
  return null;
}

function updateExCmp(item) {
  const cmp = item.querySelector('.ex-cmp');
  if (!cmp) return;
  const name = item.querySelector('[data-f="name"]').value;
  const weight = item.querySelector('[data-f="weight"]').value;
  const reps = item.querySelector('[data-f="reps"]').value;
  const prev = lastExercise(name);
  if (!prev) {
    cmp.textContent = '首次记录「' + (name || '该动作') + '」，保存后作为下次对比基准';
    cmp.className = 'ex-cmp hint';
    return;
  }
  const w = Number(weight) || 0;
  const r = Number(reps) || 0;
  const up = w > (Number(prev.weight) || 0) || r > (Number(prev.reps) || 0);
  cmp.textContent = (up ? '✓ 已超上次' : '⚠ 比上次轻/少') + ' · 上次(' + String(prev.date || '').slice(5) + ')：' + fmtW(prev.weight) + ' × ' + prev.reps + ' 次';
  cmp.className = 'ex-cmp ' + (up ? 'ok' : 'warn');
}
