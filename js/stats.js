/* ============================================================
   stats.js — 统计页（热力图、占比、趋势、明细）
   ============================================================ */

let trendRange = 30;

function renderStats() {
  const streak = currentStreak();
  const totalAll = totalHoursAll();
  const totalDays = totalCheckedDays();
  const mH = monthHours();

  const view = document.getElementById('view');
  view.innerHTML = `
    <section class="hero">
      <div class="countdown">
        <span class="label">当前连续打卡</span>
        <div class="days">${streak}<small> 天</small></div>
        <div class="meta">${streak >= 1 ? '每一次坚持都算数 ✊' : '今天还没打卡，去记录一下吧'}</div>
      </div>
    </section>

    <div class="kpi-grid">
      <div class="kpi accent"><div class="v">${fmtHours(totalAll)}</div><div class="l">累计学习时长</div></div>
      <div class="kpi"><div class="v">${totalDays}</div><div class="l">累计打卡天数</div></div>
      <div class="kpi"><div class="v">${fmtHours(mH)}</div><div class="l">本月时长</div></div>
    </div>

    <section class="card solid">
      <div class="card-title">打卡热力图 <span class="sub">近 26 周</span></div>
      <div class="heatmap" id="heatmap"></div>
    </section>

    <section class="card solid">
      <div class="card-title">各科时长占比 <span class="sub">累计</span></div>
      <div id="subjectShare"></div>
    </section>

    <section class="card solid">
      <div class="card-title">学习时长趋势
        <span class="range-tabs" id="trendTabs" style="margin:0">
          ${[7, 30, 90].map(n => `<button class="chip ${n === trendRange ? 'active' : ''}" data-range="${n}">${n} 天</button>`).join('')}
        </span>
      </div>
      <div class="chart-box" id="trendChart"></div>
    </section>

    <section class="card">
      <div class="card-title">记录明细 <span class="sub">最近 14 天</span></div>
      <div id="detailTable"></div>
    </section>
  `;

  renderHeatmap();
  renderSubjectShare();
  renderTrend();
  renderDetail();

  view.querySelector('#trendTabs').addEventListener('click', e => {
    const btn = e.target.closest('[data-range]');
    if (!btn) return;
    trendRange = Number(btn.dataset.range);
    renderStats();
  });
}

/* ---------------- 热力图 ---------------- */

function renderHeatmap() {
  const box = document.getElementById('heatmap');
  const weeks = buildHeatmapWeeks(26);
  const today = todayStr();

  const dow = '<div class="hm-dow">' + ['一', '二', '三', '四', '五', '六', '日'].map(w => `<span>${w}</span>`).join('') + '</div>';
  const cols = weeks.map(wk => `
    <div class="hm-week">${wk.map(d => {
      const lv = heatLevel(d);
      const cls = ['hm-cell', lv < 0 ? 'future' : '', d === today ? 'today' : ''].join(' ').trim();
      return `<div class="${cls}" data-date="${d}" data-level="${lv}" style="background:${heatColor(lv)}"></div>`;
    }).join('')}</div>`).join('');

  box.innerHTML = `<div class="heatmap-body">${dow}<div class="hm-weeks">${cols}</div></div>
    <div class="legend"><span style="margin-right:4px">少</span>${[1, 2, 3, 4].map(l => `<span class="sw" style="background:${heatColor(l)}"></span>`).join('')}<span style="margin-left:4px">多</span></div>`;

  box.querySelectorAll('.hm-cell[data-date]').forEach(cell => {
    const d = cell.dataset.date;
    const show = (e) => {
      const r = getRecord(d);
      const h = totalHours(r);
      const tasks = r ? r.tasks : [];
      const done = tasks.filter(t => t.done).length;
      const html = `<b>${d}</b><br>${h > 0 ? fmtHours(h) : '未打卡'}` +
        (tasks.length ? `<br>任务 ${done}/${tasks.length}` : '');
      const rect = cell.getBoundingClientRect();
      showTooltip(rect.left + rect.width / 2, rect.top, html);
    };
    cell.addEventListener('mouseenter', show);
    cell.addEventListener('click', show);
    cell.addEventListener('mouseleave', hideTooltip);
  });
}

/* ---------------- 各科占比（高分段条） ---------------- */

function renderSubjectShare() {
  const box = document.getElementById('subjectShare');
  const records = Object.values(STATE.records);
  const totals = subjectTotals(records);
  const entries = STATE.settings.subjects
    .map(name => ({ name, hours: totals[name] || 0 }))
    .filter(e => e.hours > 0);
  const sum = entries.reduce((a, e) => a + e.hours, 0);

  if (sum <= 0) {
    box.innerHTML = '<div class="empty"><div class="big">📊</div>还没有学习时长记录，先记录几天吧</div>';
    return;
  }

  const segTextColor = name => {
    const i = STATE.settings.subjects.indexOf(name);
    return (i % 4) === 3 ? '#0b0b0b' : '#ffffff';
  };

  const segs = entries.map(e => {
    const share = e.hours / sum;
    const label = share >= 0.14 ? Math.round(share * 100) + '%' : '';
    return `<div class="seg" style="flex:${e.hours};background:${subjectColorVar(e.name)};color:${segTextColor(e.name)}">${label}</div>`;
  }).join('');

  const legend = entries.map(e => `
    <div class="row">
      <span class="sw" style="background:${subjectColorVar(e.name)}"></span>
      <span class="nm">${esc(e.name)}</span>
      <span class="val">${fmtHours(e.hours)} · ${Math.round(e.hours / sum * 100)}%</span>
    </div>`).join('');

  box.innerHTML = `<div class="segbar">${segs}</div><div class="seg-legend">${legend}</div>`;
}

/* ---------------- 趋势折线 ---------------- */

function niceCeil(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / p;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nice * p;
}

function renderTrend() {
  const box = document.getElementById('trendChart');
  const days = lastNDays(trendRange);
  const vals = days.map(d => totalHours(getRecord(d)));

  const W = 500, H = 210, L = 34, R = 12, T = 14, B = 24;
  const iw = W - L - R, ih = H - T - B;
  const n = vals.length;
  const maxV = Math.max(...vals, 0);
  const niceMax = niceCeil(maxV);
  const step = niceMax <= 5 ? 1 : niceMax <= 12 ? 2 : niceMax <= 20 ? 4 : Math.round(niceMax / 4);
  const x = i => L + (n === 1 ? iw / 2 : iw * i / (n - 1));
  const y = v => T + ih - (v / niceMax) * ih;

  const linePath = vals.map((v, i) => (i === 0 ? 'M' : 'L') + x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ');
  const areaPath = `M${x(0).toFixed(1)},${y(vals[0]).toFixed(1)} ` +
    vals.slice(1).map((v, i) => `L${x(i + 1).toFixed(1)},${y(v).toFixed(1)}`).join(' ') +
    ` L${x(n - 1).toFixed(1)},${T + ih} L${x(0).toFixed(1)},${T + ih} Z`;

  let yTicks = '';
  for (let v = 0; v <= niceMax + 1e-6; v += step) {
    const yy = y(v).toFixed(1);
    yTicks += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="var(--viz-grid)" stroke-width="1"/>
      <text x="${L - 6}" y="${(Number(yy) + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--viz-ink-2)">${v}</text>`;
  }

  let xTicks = '';
  const xIdx = sparseIndices(n, 6);
  xIdx.forEach(i => {
    xTicks += `<text x="${x(i).toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="10" fill="var(--viz-ink-2)">${days[i].slice(5)}</text>`;
  });

  box.innerHTML = `
    <svg class="chart-svg" viewBox="0 0 ${W} ${H}">
      ${yTicks}${xTicks}
      <path d="${areaPath}" fill="var(--accent)" opacity="0.10"/>
      <path d="${linePath}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <line id="cross" y1="${T}" y2="${T + ih}" x1="0" x2="0" stroke="var(--viz-axis)" stroke-width="1" style="display:none"/>
      <circle id="hoverDot" r="4.5" fill="var(--accent)" stroke="var(--viz-surface)" stroke-width="2" style="display:none"/>
    </svg>`;

  const svg = box.querySelector('svg');
  const cross = box.querySelector('#cross');
  const dot = box.querySelector('#hoverDot');

  const move = (clientX) => {
    const rect = svg.getBoundingClientRect();
    const mx = (clientX - rect.left) * (W / rect.width);
    let idx = Math.round((mx - L) / (iw / (n - 1)));
    idx = Math.max(0, Math.min(n - 1, idx));
    const px = x(idx), py = y(vals[idx]);
    cross.setAttribute('x1', px); cross.setAttribute('x2', px);
    cross.style.display = '';
    dot.setAttribute('cx', px); dot.setAttribute('cy', py);
    dot.style.display = '';
    const v = vals[idx];
    const r = getRecord(days[idx]);
    const html = `<b>${days[idx]}</b><br>${v > 0 ? fmtHours(v) : '未打卡'}` +
      (r && r.tasks && r.tasks.length ? `<br>任务 ${r.tasks.filter(t => t.done).length}/${r.tasks.length}` : '');
    showTooltip(rect.left + px * rect.width / W, rect.top + py * rect.height / H, html);
  };

  svg.addEventListener('mousemove', e => move(e.clientX));
  svg.addEventListener('click', e => move(e.clientX));
  svg.addEventListener('mouseleave', () => { cross.style.display = 'none'; dot.style.display = 'none'; hideTooltip(); });
}

function sparseIndices(n, max) {
  if (n <= max) { const a = []; for (let i = 0; i < n; i++) a.push(i); return a; }
  const a = [];
  for (let k = 0; k < max; k++) a.push(Math.round(k * (n - 1) / (max - 1)));
  return a;
}

/* ---------------- 明细表 ---------------- */

function renderDetail() {
  const box = document.getElementById('detailTable');
  const dates = Object.keys(STATE.records).sort().reverse().slice(0, 14);
  if (!dates.length) {
    box.innerHTML = '<div class="empty"><div class="big">🗓</div>还没有任何记录</div>';
    return;
  }
  const rows = dates.map(d => {
    const r = getRecord(d);
    const mood = MOODS.find(m => m.value === r.mood);
    const done = r.tasks.filter(t => t.done).length;
    const refl = (r.reflection || '').trim();
    return `<tr>
      <td>${d.slice(5)}</td>
      <td>${fmtHours(totalHours(r))}</td>
      <td>${r.tasks.length ? `${done}/${r.tasks.length}` : '<span class="dim">—</span>'}</td>
      <td>${mood ? mood.emoji : '<span class="dim">—</span>'}</td>
      <td class="dim">${refl ? esc(refl.length > 12 ? refl.slice(0, 12) + '…' : refl) : '—'}</td>
    </tr>`;
  }).join('');
  box.innerHTML = `<table class="table"><thead><tr><th>日期</th><th>时长</th><th>任务</th><th>心情</th><th>反思</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/* ---------------- 通用 tooltip ---------------- */

function showTooltip(x, y, html) {
  const t = document.getElementById('tooltip');
  t.innerHTML = html;
  t.hidden = false;
  t.style.left = x + 'px';
  t.style.top = y + 'px';
}
function hideTooltip() {
  document.getElementById('tooltip').hidden = true;
}
