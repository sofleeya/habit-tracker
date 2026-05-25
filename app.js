/* ═══════════════════════════════════════════════════
   HABITUAL — Habit Tracker  |  app.js
═══════════════════════════════════════════════════ */

// ── STATE ─────────────────────────────────────────
let state = {
  habits: [],
  completions: {},    // { "YYYY-MM-DD": { habitId: true } }
  calendarMonth: new Date(),
  calendarHabitFilter: 'all',
  editingId: null,
  selectedEmoji: '🏃',
  selectedColor: '#F59E0B',
};

// ── UTILS ─────────────────────────────────────────
const $ = id => document.getElementById(id);
const today = () => fmtDate(new Date());

function fmtDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function uid() {
  return Math.random().toString(36).slice(2,9);
}

function showToast(msg) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

// ── PERSIST ───────────────────────────────────────
function save() {
  localStorage.setItem('habitual_habits', JSON.stringify(state.habits));
  localStorage.setItem('habitual_completions', JSON.stringify(state.completions));
}
function load() {
  try {
    const h = localStorage.getItem('habitual_habits');
    const c = localStorage.getItem('habitual_completions');
    if (h) state.habits = JSON.parse(h);
    if (c) state.completions = JSON.parse(c);
  } catch(e) { console.error(e); }
}

// ── HABIT CRUD ────────────────────────────────────
function addOrUpdateHabit() {
  const name = $('habit-name-input').value.trim();
  if (!name) { $('habit-name-input').focus(); return; }

  if (state.editingId) {
    const h = state.habits.find(h => h.id === state.editingId);
    if (h) { h.name = name; h.emoji = state.selectedEmoji; h.color = state.selectedColor; }
  } else {
    state.habits.push({ id: uid(), name, emoji: state.selectedEmoji, color: state.selectedColor, createdAt: today() });
  }
  save();
  closeModal();
  renderAll();
  showToast(state.editingId ? '✏️ Habit updated!' : '✅ Habit added!');
}

function deleteHabit(id, e) {
  if (e) e.stopPropagation();
  if (!confirm('Delete this habit and all its history?')) return;
  state.habits = state.habits.filter(h => h.id !== id);
  Object.keys(state.completions).forEach(date => { delete state.completions[date][id]; });
  save();
  renderAll();
  showToast('🗑️ Habit deleted');
}

function editHabit(id, e) {
  if (e) e.stopPropagation();
  const h = state.habits.find(h => h.id === id);
  if (!h) return;
  state.editingId = id;
  openAddModal(h);
}

// ── COMPLETIONS ───────────────────────────────────
function toggleCompletion(habitId, date = today()) {
  if (!state.completions[date]) state.completions[date] = {};
  if (state.completions[date][habitId]) {
    delete state.completions[date][habitId];
  } else {
    state.completions[date][habitId] = true;
  }
  save();
  renderAll();
}

function isCompleted(habitId, date = today()) {
  return !!(state.completions[date] && state.completions[date][habitId]);
}

function getStreak(habitId) {
  let streak = 0;
  const d = new Date();
  // If not completed today, start from yesterday
  if (!isCompleted(habitId, fmtDate(d))) d.setDate(d.getDate() - 1);
  while (true) {
    if (isCompleted(habitId, fmtDate(d))) { streak++; d.setDate(d.getDate()-1); }
    else break;
  }
  return streak;
}

function getMonthCompletion(habitId, year, month) {
  const daysInMonth = new Date(year, month+1, 0).getDate();
  const todayFmt = today();
  let done = 0, total = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    if (key > todayFmt) break;
    const habit = state.habits.find(h => h.id === habitId);
    if (!habit || key < habit.createdAt) continue;
    total++;
    if (state.completions[key] && state.completions[key][habitId]) done++;
  }
  return total === 0 ? 0 : Math.round((done/total)*100);
}

function getOverallStreak() {
  if (!state.habits.length) return 0;
  let streak = 0;
  const d = new Date();
  while (true) {
    const key = fmtDate(d);
    if (key > today()) { d.setDate(d.getDate()-1); continue; }
    const completedAll = state.habits.every(h => isCompleted(h.id, key) || key < h.createdAt);
    if (completedAll && state.habits.some(h => key >= h.createdAt)) { streak++; d.setDate(d.getDate()-1); }
    else break;
    if (streak > 365) break;
  }
  return streak;
}

// ── MOTIVATIONAL MESSAGES ─────────────────────────
function getMotivation(pct) {
  if (pct === 100) return '🏆 Perfect day!';
  if (pct >= 75)  return '🔥 Almost there!';
  if (pct >= 50)  return '💪 Good momentum!';
  if (pct >= 25)  return '🌅 Keep going!';
  if (pct > 0)    return '🌱 Great start!';
  return '☀️ Start your day!';
}

// ── RENDER: TODAY ─────────────────────────────────
function renderToday() {
  const grid   = $('today-habits-grid');
  const empty  = $('today-empty');
  const todayKey = today();

  // Update date title
  const now = new Date();
  $('today-date-title').textContent = now.toLocaleDateString('en-US', { weekday:'long', day:'numeric', month:'long' });

  if (!state.habits.length) {
    grid.classList.add('hidden');
    empty.classList.remove('hidden');
    $('sum-done').textContent = '0';
    $('sum-total').textContent = '0';
    $('sum-pct').textContent = '0%';
    $('summary-bar').style.width = '0%';
    $('motivational-badge').textContent = getMotivation(0);
    return;
  }
  grid.classList.remove('hidden');
  empty.classList.add('hidden');

  const done = state.habits.filter(h => isCompleted(h.id, todayKey)).length;
  const total = state.habits.length;
  const pct = total ? Math.round((done/total)*100) : 0;

  $('sum-done').textContent = done;
  $('sum-total').textContent = total;
  $('sum-pct').textContent = `${pct}%`;
  $('summary-bar').style.width = `${pct}%`;
  $('motivational-badge').textContent = getMotivation(pct);

  grid.innerHTML = state.habits.map(h => {
    const completed = isCompleted(h.id, todayKey);
    const streak = getStreak(h.id);
    return `
      <div class="habit-card ${completed ? 'completed' : ''}"
           style="--card-color:${h.color}"
           onclick="toggleCompletion('${h.id}')">
        <div class="color-stripe"></div>
        <div class="habit-card-emoji">${h.emoji}</div>
        <div class="habit-card-info">
          <div class="habit-card-name">${escHtml(h.name)}</div>
          <div class="habit-card-streak">
            ${streak > 0 ? `<span class="streak-fire">🔥</span> ${streak} day streak` : 'No streak yet'}
          </div>
        </div>
        <div class="habit-check">✓</div>
      </div>`;
  }).join('');
}

// ── RENDER: SIDEBAR ───────────────────────────────
function renderSidebar() {
  const list = $('habit-list-sidebar');
  if (!state.habits.length) { list.innerHTML = ''; return; }
  list.innerHTML = state.habits.map(h => `
    <div class="sidebar-habit-item">
      <span class="sidebar-habit-dot" style="background:${h.color}"></span>
      <span class="sidebar-habit-name">${escHtml(h.name)}</span>
      <div class="sidebar-habit-actions">
        <button class="edit-btn" onclick="editHabit('${h.id}', event)" title="Edit">✎</button>
        <button onclick="deleteHabit('${h.id}', event)" title="Delete">✕</button>
      </div>
    </div>`).join('');
}

// ── RENDER: CALENDAR ──────────────────────────────
function renderCalendar() {
  const d = state.calendarMonth;
  const year = d.getFullYear();
  const month = d.getMonth();
  const todayFmt = today();

  $('cal-month-title').textContent = d.toLocaleDateString('en-US', { month:'long', year:'numeric' });

  // Filter pills
  const bar = $('habit-filter-bar');
  bar.innerHTML = `<button class="filter-pill ${state.calendarHabitFilter==='all'?'active':''}"
      onclick="setCalFilter('all')">All habits</button>`
    + state.habits.map(h =>
      `<button class="filter-pill ${state.calendarHabitFilter===h.id?'active':''}"
          style="--pill-color:${h.color}"
          onclick="setCalFilter('${h.id}')">${h.emoji} ${escHtml(h.name)}</button>`
    ).join('');

  // Determine which habits to show
  const filteredHabits = state.calendarHabitFilter === 'all'
    ? state.habits
    : state.habits.filter(h => h.id === state.calendarHabitFilter);

  // Build grid
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month+1, 0).getDate();
  const grid = $('calendar-grid');
  let html = '';

  for (let i = 0; i < firstDay; i++) html += '<div class="cal-day empty"></div>';

  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
    const isFuture = key > todayFmt;
    const isToday  = key === todayFmt;

    let doneCount = 0;
    let relevantHabits = filteredHabits.filter(h => key >= h.createdAt);

    relevantHabits.forEach(h => {
      if (state.completions[key] && state.completions[key][h.id]) doneCount++;
    });

    const total = relevantHabits.length;
    const allDone = total > 0 && doneCount === total;
    const partial = doneCount > 0 && !allDone;

    const dots = relevantHabits.slice(0,6).map(h => {
      const done = state.completions[key] && state.completions[key][h.id];
      return `<span class="cal-dot" style="background:${done ? h.color : 'var(--surface-3)'}"></span>`;
    }).join('');

    html += `<div class="cal-day ${isToday?'today':''} ${isFuture?'future':''} ${allDone&&!isFuture?'all-done':''} ${partial&&!isFuture?'partial':''}"
      ${!isFuture ? `onclick="openCalDayModal('${key}')"` : ''}>
      <span class="cal-day-num">${day}</span>
      ${!isFuture && total > 0 ? `<div class="cal-day-dots">${dots}</div>` : ''}
    </div>`;
  }
  grid.innerHTML = html;
}

function setCalFilter(id) {
  state.calendarHabitFilter = id;
  renderCalendar();
}

function openCalDayModal(dateKey) {
  if (!state.habits.length) return;
  // Quick toggle all habits for that day (clicking opens a tooltip)
  // For simplicity: show toast of completion status
  const date = new Date(dateKey + 'T00:00:00');
  const label = date.toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric' });
  const done = state.habits.filter(h => isCompleted(h.id, dateKey)).length;
  showToast(`${label}: ${done}/${state.habits.length} habits completed`);
}

// ── RENDER: STATS ─────────────────────────────────
function renderStats() {
  const todayKey = today();
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  // Aggregate stats
  const totalHabits = state.habits.length;
  const overallStreak = getOverallStreak();
  const todayDone = state.habits.filter(h => isCompleted(h.id, todayKey)).length;
  const monthlyPct = totalHabits ? Math.round(
    state.habits.reduce((acc, h) => acc + getMonthCompletion(h.id, year, month), 0) / totalHabits
  ) : 0;

  $('stats-grid').innerHTML = `
    <div class="stat-card" style="--card-color:#F59E0B">
      <div class="stat-label">TOTAL HABITS</div>
      <div class="stat-value">${totalHabits}</div>
    </div>
    <div class="stat-card" style="--card-color:#10B981">
      <div class="stat-label">BEST STREAK</div>
      <div class="stat-value">${overallStreak}<span style="font-size:16px">d</span></div>
      <div class="stat-sub">consecutive days all done</div>
    </div>
    <div class="stat-card" style="--card-color:#3B82F6">
      <div class="stat-label">TODAY</div>
      <div class="stat-value">${totalHabits ? Math.round((todayDone/totalHabits)*100) : 0}%</div>
      <div class="stat-sub">${todayDone} of ${totalHabits} habits</div>
    </div>
    <div class="stat-card" style="--card-color:#8B5CF6">
      <div class="stat-label">THIS MONTH</div>
      <div class="stat-value">${monthlyPct}%</div>
      <div class="stat-sub">average completion</div>
    </div>
  `;

  // Per-habit rows
  const habitRows = state.habits.map(h => {
    const pct = getMonthCompletion(h.id, year, month);
    const streak = getStreak(h.id);
    return `
      <div class="habit-stat-row">
        <div class="habit-stat-emoji">${h.emoji}</div>
        <div class="habit-stat-info">
          <div class="habit-stat-name">${escHtml(h.name)}</div>
          ${streak > 0 ? `<div class="habit-stat-streak">🔥 ${streak} day streak</div>` : ''}
        </div>
        <div class="habit-stat-bar-wrap">
          <div class="habit-stat-bar">
            <div class="habit-stat-fill" style="width:${pct}%; background:${h.color}"></div>
          </div>
        </div>
        <div class="habit-stat-pct" style="color:${h.color}">${pct}%</div>
      </div>`;
  }).join('');

  if (totalHabits) {
    $('stats-grid').insertAdjacentHTML('afterend',
      `<h3 class="section-title" style="margin-bottom:12px">This Month by Habit</h3>
       <div class="habit-stats-list">${habitRows}</div>`
    );
  }

  renderHeatmap();
  renderBarChart();
}

function renderHeatmap() {
  const heatmap = $('heatmap');
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - 364);

  // Build 52 cols x 7 rows
  const cols = [];
  const cur = new Date(start);
  // Advance to Sunday
  while (cur.getDay() !== 0) cur.setDate(cur.getDate()+1);

  while (cur <= end) {
    let colHtml = '<div class="heatmap-col">';
    for (let r = 0; r < 7; r++) {
      const key = fmtDate(cur);
      const isFuture = key > today();
      let level = 0;
      if (!isFuture && state.habits.length) {
        const done = state.habits.filter(h => isCompleted(h.id, key)).length;
        const ratio = done / state.habits.length;
        if (ratio >= 1) level = 4;
        else if (ratio >= 0.75) level = 3;
        else if (ratio >= 0.4) level = 2;
        else if (ratio > 0) level = 1;
      }
      const title = `${key}: ${level > 0 ? level*25+'%+' : 'none'}`;
      colHtml += `<div class="heatmap-cell level-${level}" title="${title}"></div>`;
      cur.setDate(cur.getDate()+1);
    }
    colHtml += '</div>';
    cols.push(colHtml);
  }
  heatmap.innerHTML = cols.join('');
}

function renderBarChart() {
  const chart = $('bar-chart');
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate()-i);
    const key = fmtDate(d);
    const label = d.toLocaleDateString('en-US', { weekday:'short' });
    const done = state.habits.filter(h => isCompleted(h.id, key)).length;
    const total = state.habits.length;
    const pct = total ? Math.round((done/total)*100) : 0;
    days.push({ label, pct });
  }
  chart.innerHTML = days.map(d => `
    <div class="bar-col">
      <div class="bar-pct">${d.pct ? d.pct+'%' : ''}</div>
      <div class="bar-fill-wrap">
        <div class="bar-fill" style="height:${d.pct}%"></div>
      </div>
      <div class="bar-label">${d.label}</div>
    </div>`).join('');
}

// ── RENDER ALL ────────────────────────────────────
function renderAll() {
  renderSidebar();
  renderToday();
  const activeView = document.querySelector('.view.active');
  if (activeView) {
    if (activeView.id === 'view-calendar') renderCalendar();
    if (activeView.id === 'view-stats') {
      // Clear injected per-habit list before re-render
      document.querySelectorAll('.habit-stats-list, .section-title:not(.heatmap-section .section-title):not(.chart-section .section-title)').forEach(el => el.remove());
      renderStats();
    }
  }
}

// ── MODAL ─────────────────────────────────────────
function openAddModal(habit = null) {
  state.editingId = habit ? habit.id : null;
  $('modal-title').textContent = habit ? 'Edit Habit' : 'New Habit';
  $('habit-name-input').value = habit ? habit.name : '';
  state.selectedEmoji = habit ? habit.emoji : '🏃';
  state.selectedColor = habit ? habit.color : '#F59E0B';
  updateEmojiSelection();
  updateColorSelection();
  $('modal-overlay').classList.remove('hidden');
  setTimeout(() => $('habit-name-input').focus(), 50);
}
function closeModal() {
  $('modal-overlay').classList.add('hidden');
  state.editingId = null;
}

function updateEmojiSelection() {
  document.querySelectorAll('.emoji-opt').forEach(el => {
    el.classList.toggle('selected', el.dataset.emoji === state.selectedEmoji);
  });
}
function updateColorSelection() {
  document.querySelectorAll('.color-opt').forEach(el => {
    el.classList.toggle('selected', el.dataset.color === state.selectedColor);
  });
}

// ── VIEWS ─────────────────────────────────────────
function switchView(viewId, btn) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  $(`view-${viewId}`).classList.add('active');
  btn.classList.add('active');

  if (viewId === 'calendar') renderCalendar();
  if (viewId === 'stats') {
    document.querySelectorAll('.habit-stats-list, main > h3.section-title').forEach(el => el.remove());
    renderStats();
  }
  // Close sidebar on mobile
  if (window.innerWidth <= 768) document.getElementById('sidebar').classList.remove('open');
}

// ── SIDEBAR MOBILE ────────────────────────────────
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ── THEME ─────────────────────────────────────────
function applyTheme() {
  const theme = localStorage.getItem('habitual_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', theme);
  $('theme-icon').textContent = theme === 'dark' ? '☀️' : '🌙';
}
function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  localStorage.setItem('habitual_theme', next);
  applyTheme();
}

// ── EXPORT CSV ────────────────────────────────────
function exportCSV() {
  if (!state.habits.length) { showToast('No habits to export'); return; }
  const rows = [['Date', ...state.habits.map(h => h.name)]];
  const dates = Object.keys(state.completions).sort();
  dates.forEach(date => {
    const row = [date, ...state.habits.map(h => (state.completions[date][h.id] ? '1' : '0'))];
    rows.push(row);
  });
  const csv = rows.map(r => r.map(v => `"${v}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `habitual-export-${today()}.csv`;
  a.click();
  showToast('📥 CSV exported!');
}

// ── ESCAPE HTML ───────────────────────────────────
function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── INIT ──────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  load();
  applyTheme();
  renderAll();

  // Modal
  $('open-add-modal').onclick  = () => openAddModal();
  $('modal-close').onclick     = closeModal;
  $('modal-cancel').onclick    = closeModal;
  $('modal-save').onclick      = addOrUpdateHabit;
  $('modal-overlay').addEventListener('click', e => { if (e.target === $('modal-overlay')) closeModal(); });

  // Enter to save
  $('habit-name-input').addEventListener('keydown', e => { if (e.key === 'Enter') addOrUpdateHabit(); });

  // Emoji picker
  document.querySelectorAll('.emoji-opt').forEach(el => {
    el.onclick = () => {
      state.selectedEmoji = el.dataset.emoji;
      updateEmojiSelection();
    };
  });

  // Color picker
  document.querySelectorAll('.color-opt').forEach(el => {
    el.onclick = () => {
      state.selectedColor = el.dataset.color;
      updateColorSelection();
    };
  });

  // Calendar nav
  $('cal-prev').onclick = () => {
    state.calendarMonth.setMonth(state.calendarMonth.getMonth()-1);
    renderCalendar();
  };
  $('cal-next').onclick = () => {
    state.calendarMonth.setMonth(state.calendarMonth.getMonth()+1);
    renderCalendar();
  };

  // Theme + export
  $('theme-toggle').onclick = toggleTheme;
  $('export-btn').onclick   = exportCSV;

  // Seed example habits for first-timers
  if (!state.habits.length) {
    state.habits = [
      { id: uid(), name: 'Morning run', emoji: '🏃', color: '#F59E0B', createdAt: today() },
      { id: uid(), name: 'Read 30 min', emoji: '📚', color: '#3B82F6', createdAt: today() },
      { id: uid(), name: 'Drink 8 glasses', emoji: '💧', color: '#06B6D4', createdAt: today() },
    ];
    save();
    renderAll();
  }
});
