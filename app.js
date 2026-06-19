(() => {
  // ---------- Constants ----------
  const STORAGE_KEY = 'attendly.v2';
  const THEME_KEY = 'attendly.theme';

  const STATUS_LABELS = {
    present: 'Présent',
    absent:  'Absent',
    sick:    'Maladie',
    leave:   'Congé',
    remote:  'Télétravail',
    late:    'Retard',
  };

  const STATUS_KEYS = Object.keys(STATUS_LABELS);

  const DEFAULT_EMPLOYEES = [
    { name: 'Sophie Martin',    dept: 'Direction' },
    { name: 'Lucas Bernard',    dept: 'Commercial' },
    { name: 'Emma Dubois',      dept: 'Commercial' },
    { name: 'Hugo Petit',       dept: 'Production' },
    { name: 'Léa Robert',       dept: 'Production' },
    { name: 'Nathan Richard',   dept: 'Production' },
    { name: 'Camille Moreau',   dept: 'Marketing' },
    { name: 'Antoine Simon',    dept: 'Technique' },
    { name: 'Manon Laurent',    dept: 'Technique' },
    { name: 'Théo Michel',      dept: 'Support' },
  ];

  // ---------- Storage / migration ----------
  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.employees && d.records) return d;
      }
      // migrate from v1
      const oldRaw = localStorage.getItem('attendance.v1');
      if (oldRaw) {
        const old = JSON.parse(oldRaw);
        const migrated = {
          employees: (old.employees || []).map(e => ({ ...e, dept: e.dept || '' })),
          records: old.records || {},
        };
        save(migrated);
        return migrated;
      }
    } catch {}
    return seed();
  }

  function seed() {
    const data = {
      employees: DEFAULT_EMPLOYEES.map((e, i) => ({ id: 'e' + (i + 1), name: e.name, dept: e.dept })),
      records: {},
    };
    save(data);
    return data;
  }

  function save(d) { localStorage.setItem(STORAGE_KEY, JSON.stringify(d)); }

  let state = loadData();

  // ---------- Theme ----------
  function applyTheme(mode) {
    const effective = mode === 'auto'
      ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : mode;
    document.documentElement.setAttribute('data-theme', effective);
    document.querySelectorAll('#theme-segment button').forEach(b => {
      b.classList.toggle('active', b.dataset.theme === mode);
    });
  }
  function setTheme(mode) {
    localStorage.setItem(THEME_KEY, mode);
    applyTheme(mode);
  }
  const savedTheme = localStorage.getItem(THEME_KEY) || 'auto';
  applyTheme(savedTheme);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if ((localStorage.getItem(THEME_KEY) || 'auto') === 'auto') applyTheme('auto');
  });

  document.getElementById('theme-toggle').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    setTheme(cur === 'dark' ? 'light' : 'dark');
  });
  document.querySelectorAll('#theme-segment button').forEach(b => {
    b.addEventListener('click', () => setTheme(b.dataset.theme));
  });

  // ---------- Utilities ----------
  const todayISO = () => {
    const d = new Date();
    return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };
  const shiftDate = (iso, days) => {
    const d = new Date(iso + 'T00:00:00');
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };
  const monthRange = (iso) => {
    const [y, m] = iso.split('-').map(Number);
    const from = `${y}-${String(m).padStart(2,'0')}-01`;
    const last = new Date(y, m, 0).getDate();
    const to = `${y}-${String(m).padStart(2,'0')}-${String(last).padStart(2,'0')}`;
    return { from, to };
  };
  const initials = (n) => n.trim().split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase();
  const uid = () => 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

  const FRENCH_DATE = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const FRENCH_DATE_SHORT = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: '2-digit', month: 'short' });
  const fmtDate = (iso) => FRENCH_DATE.format(new Date(iso + 'T00:00:00'));
  const fmtDateShort = (iso) => FRENCH_DATE_SHORT.format(new Date(iso + 'T00:00:00'));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  // Stable gradient per name
  const GRADIENTS = [
    'linear-gradient(135deg,#6366f1,#8b5cf6)',
    'linear-gradient(135deg,#06b6d4,#3b82f6)',
    'linear-gradient(135deg,#10b981,#06b6d4)',
    'linear-gradient(135deg,#f59e0b,#ef4444)',
    'linear-gradient(135deg,#ec4899,#8b5cf6)',
    'linear-gradient(135deg,#14b8a6,#22c55e)',
    'linear-gradient(135deg,#f97316,#ec4899)',
    'linear-gradient(135deg,#8b5cf6,#ec4899)',
    'linear-gradient(135deg,#3b82f6,#10b981)',
    'linear-gradient(135deg,#a855f7,#3b82f6)',
  ];
  const gradientFor = (s) => {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return GRADIENTS[Math.abs(h) % GRADIENTS.length];
  };

  const getRecord = (date, id) => state.records[date]?.[id] || { status: '', note: '' };

  function setRecord(date, id, status, note) {
    if (!state.records[date]) state.records[date] = {};
    if (!status && !note) {
      delete state.records[date][id];
      if (!Object.keys(state.records[date]).length) delete state.records[date];
    } else {
      state.records[date][id] = { status, note: note || '' };
    }
    save(state);
  }

  // ---------- Toast ----------
  function toast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    const icon = type === 'success'
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';
    el.innerHTML = `<div class="toast-icon">${icon}</div><span></span>`;
    el.querySelector('span').textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.classList.add('leaving');
      setTimeout(() => el.remove(), 250);
    }, 2400);
  }

  // ---------- Navigation ----------
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => switchScreen(btn.dataset.screen));
  });

  function switchScreen(name) {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.screen === name));
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + name));
    if (name === 'dashboard') renderDashboard();
    if (name === 'today') renderToday();
    if (name === 'team') renderTeam();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------- Header subtitle (date) ----------
  document.getElementById('today-label').textContent = cap(fmtDate(todayISO()));

  // ---------- Dashboard ----------
  function renderDashboard() {
    const today = todayISO();
    const dayRec = state.records[today] || {};

    const counts = { present:0, absent:0, sick:0, leave:0, remote:0, late:0 };
    state.employees.forEach(e => {
      const r = dayRec[e.id];
      if (r?.status) counts[r.status]++;
    });
    const accounted = Object.values(counts).reduce((a,b)=>a+b, 0);
    const pending = state.employees.length - accounted;

    document.getElementById('stat-present').textContent = counts.present + counts.remote;
    document.getElementById('stat-absent').textContent = counts.absent + counts.sick + counts.leave;
    document.getElementById('stat-pending').textContent = pending;

    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Bonjour' : (hour < 18 ? 'Bon après-midi' : 'Bonsoir');
    document.getElementById('greeting-text').textContent = greet + ' 👋';
    document.getElementById('greeting-sub').textContent =
      `${state.employees.length} employé${state.employees.length>1?'s':''} • ${cap(fmtDate(today))}`;

    renderChart();
  }

  function renderChart() {
    const today = todayISO();
    const days = 14;
    const data = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = shiftDate(today, -i);
      const recs = state.records[d] || {};
      let p = 0, total = state.employees.length;
      state.employees.forEach(e => {
        const r = recs[e.id];
        if (r?.status === 'present' || r?.status === 'remote') p++;
      });
      data.push({ date: d, rate: total ? p / total : 0, present: p });
    }

    const W = 320, H = 120, pad = 8;
    const innerW = W - pad*2, innerH = H - pad*2;
    const stepX = innerW / (days - 1);

    const points = data.map((d, i) => {
      const x = pad + i * stepX;
      const y = pad + innerH * (1 - d.rate);
      return [x, y];
    });

    const linePath = points.map((p,i) => (i === 0 ? 'M' : 'L') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
    const areaPath = linePath + ` L${points[points.length-1][0].toFixed(1)},${H-pad} L${points[0][0].toFixed(1)},${H-pad} Z`;

    const svg = document.getElementById('chart');
    svg.innerHTML = `
      <defs>
        <linearGradient id="g-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--primary)" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="var(--primary)" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="g-stroke" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#6366f1"/>
          <stop offset="100%" stop-color="#a78bfa"/>
        </linearGradient>
      </defs>
      <path d="${areaPath}" fill="url(#g-fill)" />
      <path d="${linePath}" fill="none" stroke="url(#g-stroke)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      ${points.map((p,i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === points.length-1 ? 3.5 : 0}" fill="var(--primary)" />`).join('')}
    `;

    const axis = document.getElementById('chart-axis');
    axis.innerHTML = '';
    data.forEach((d, i) => {
      if (i === 0 || i === Math.floor(days/2) || i === days - 1) {
        const sp = document.createElement('span');
        sp.textContent = fmtDateShort(d.date);
        axis.appendChild(sp);
      } else {
        const sp = document.createElement('span');
        sp.style.opacity = 0;
        axis.appendChild(sp);
      }
    });

    const avg = data.reduce((s, d) => s + d.rate, 0) / data.length;
    document.getElementById('rate-big').textContent = state.employees.length ? Math.round(avg * 100) + '%' : '—';
  }

  // ---------- Today screen ----------
  const dateInput = document.getElementById('current-date');
  const todayList = document.getElementById('today-list');
  const todaySummary = document.getElementById('today-summary');
  const dateText = document.getElementById('date-text');
  const searchToday = document.getElementById('search-today');
  const dayStrip = document.getElementById('day-strip');
  const monthLabelEl = document.getElementById('day-nav-month');
  const todayBtn = document.getElementById('today-btn');
  const MONTH_FMT = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });

  dateInput.value = todayISO();
  updateDateText();
  buildDayStrip();

  function updateDateText() {
    dateText.textContent = cap(fmtDate(dateInput.value));
    monthLabelEl.textContent = cap(MONTH_FMT.format(new Date(dateInput.value + 'T00:00:00')));
    todayBtn.hidden = (dateInput.value === todayISO());
  }

  function startOfWeek(iso) {
    const d = new Date(iso + 'T00:00:00');
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d.toISOString().slice(0, 10);
  }

  function buildDayStrip() {
    const selected = dateInput.value;
    const weekStart = startOfWeek(selected);
    const today = todayISO();
    const selMonth = selected.slice(0, 7);
    const dow = ['lun','mar','mer','jeu','ven','sam','dim'];
    dayStrip.innerHTML = '';
    for (let i = 0; i < 7; i++) {
      const iso = shiftDate(weekStart, i);
      const date = new Date(iso + 'T00:00:00');
      const classes = ['day-cell'];
      if (iso === today) classes.push('today');
      if (iso === selected) classes.push('selected');
      if (state.records[iso]) classes.push('has-data');
      if (iso.slice(0, 7) !== selMonth) classes.push('other-month');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = classes.join(' ');
      btn.dataset.date = iso;
      btn.innerHTML = `<span class="dow">${dow[i]}</span><span class="num">${date.getDate()}</span>`;
      btn.addEventListener('click', () => selectDate(iso));
      dayStrip.appendChild(btn);
    }
  }

  function selectDate(iso) {
    dateInput.value = iso;
    updateDateText();
    buildDayStrip();
    renderToday();
  }

  dateInput.addEventListener('change', () => selectDate(dateInput.value));
  document.getElementById('prev-day').addEventListener('click', () => selectDate(shiftDate(dateInput.value, -1)));
  document.getElementById('next-day').addEventListener('click', () => selectDate(shiftDate(dateInput.value, 1)));
  document.getElementById('prev-week').addEventListener('click', () => selectDate(shiftDate(dateInput.value, -7)));
  document.getElementById('next-week').addEventListener('click', () => selectDate(shiftDate(dateInput.value, 7)));
  todayBtn.addEventListener('click', () => selectDate(todayISO()));
  searchToday.addEventListener('input', renderToday);

  // Swipe gestures on day strip
  let touchStart = null;
  dayStrip.addEventListener('touchstart', e => {
    touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  dayStrip.addEventListener('touchend', e => {
    if (!touchStart) return;
    const dx = e.changedTouches[0].clientX - touchStart.x;
    const dy = e.changedTouches[0].clientY - touchStart.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      selectDate(shiftDate(dateInput.value, dx < 0 ? 7 : -7));
    }
    touchStart = null;
  }, { passive: true });

  function renderToday() {
    const date = dateInput.value;
    const q = searchToday.value.trim().toLowerCase();
    todayList.innerHTML = '';
    const counts = { present:0, absent:0, sick:0, leave:0, remote:0, late:0, none:0 };

    const filtered = state.employees.filter(e =>
      !q || e.name.toLowerCase().includes(q) || (e.dept || '').toLowerCase().includes(q)
    );

    if (!state.employees.length) {
      todayList.innerHTML = emptyEmployees();
      todaySummary.innerHTML = '';
      return;
    }

    state.employees.forEach(emp => {
      const r = getRecord(date, emp.id);
      if (r.status) counts[r.status]++; else counts.none++;
    });

    if (!filtered.length) {
      todayList.innerHTML = `<li class="empty-state">
        <div class="empty-state-title">Aucun résultat</div>
        Aucun employé ne correspond à "${escapeHtml(q)}"</li>`;
    } else {
      filtered.forEach(emp => {
        const r = getRecord(date, emp.id);
        const li = document.createElement('li');
        li.className = 'person';
        li.tabIndex = 0;
        li.innerHTML = personMarkup(emp, r);
        li.addEventListener('click', () => openStatusModal(emp, date));
        todayList.appendChild(li);
      });
    }

    todaySummary.innerHTML = '';
    const order = ['present','absent','sick','leave','remote','late','none'];
    order.forEach(k => {
      if (!counts[k]) return;
      const pill = document.createElement('span');
      pill.className = 'summary-pill';
      pill.style.setProperty('--c', k === 'none' ? 'var(--muted)' : `var(--${k})`);
      pill.textContent = (k === 'none' ? 'Non renseigné' : STATUS_LABELS[k]) + ' · ' + counts[k];
      todaySummary.appendChild(pill);
    });
  }

  function personMarkup(emp, r) {
    const av = `<div class="avatar" style="background:${gradientFor(emp.id)}">${initials(emp.name)}</div>`;
    const meta = emp.dept ? `<div class="person-meta">${escapeHtml(emp.dept)}${r.note ? ' · ' + escapeHtml(r.note) : ''}</div>` :
                            (r.note ? `<div class="person-meta">${escapeHtml(r.note)}</div>` : '');
    const pill = r.status
      ? `<span class="status-pill s-${r.status}">${STATUS_LABELS[r.status]}</span>`
      : `<span class="status-pill empty">Non renseigné</span>`;
    return `${av}<div class="person-main"><div class="person-name">${escapeHtml(emp.name)}</div>${meta}</div>${pill}`;
  }

  function emptyEmployees() {
    return `<li class="empty-state">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
      <div class="empty-state-title">Aucun employé</div>
      <div>Ajoute ta première personne depuis l'onglet Équipe</div>
    </li>`;
  }

  // ---------- Bulk: mark all present ----------
  document.querySelectorAll('[data-action="mark-all-present"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const date = dateInput.value || todayISO();
      if (!state.employees.length) { toast('Aucun employé', 'error'); return; }
      let changed = 0;
      state.employees.forEach(e => {
        const r = getRecord(date, e.id);
        if (r.status !== 'present') {
          setRecord(date, e.id, 'present', r.note);
          changed++;
        }
      });
      toast(`${changed} statut${changed>1?'s':''} mis à jour`, 'success');
      renderToday();
      buildDayStrip();
      renderDashboard();
    });
  });

  document.querySelector('[data-action="go-today"]').addEventListener('click', () => {
    dateInput.value = todayISO();
    updateDateText();
    switchScreen('today');
  });

  document.querySelector('[data-action="export-month"]').addEventListener('click', () => {
    const { from, to } = monthRange(todayISO());
    exportCSV(from, to);
  });

  // ---------- Status modal ----------
  const statusModal = document.getElementById('status-modal');
  let modalCtx = { id: null, date: null, status: '' };

  function openStatusModal(emp, date) {
    const r = getRecord(date, emp.id);
    modalCtx = { id: emp.id, date, status: r.status };
    document.getElementById('sheet-title').textContent = emp.name;
    document.getElementById('sheet-sub').textContent =
      (emp.dept ? emp.dept + ' • ' : '') + cap(fmtDate(date));
    const av = document.getElementById('sheet-avatar');
    av.style.background = gradientFor(emp.id);
    av.textContent = initials(emp.name);
    document.getElementById('modal-note').value = r.note || '';
    document.querySelectorAll('#status-grid .status-card').forEach(b => {
      b.classList.toggle('selected', b.dataset.status === r.status);
    });
    openModal(statusModal);
  }

  document.querySelectorAll('#status-grid .status-card').forEach(b => {
    b.addEventListener('click', () => {
      modalCtx.status = b.dataset.status;
      document.querySelectorAll('#status-grid .status-card').forEach(x =>
        x.classList.toggle('selected', x === b)
      );
    });
  });

  document.getElementById('modal-clear').addEventListener('click', () => {
    modalCtx.status = '';
    document.getElementById('modal-note').value = '';
    document.querySelectorAll('#status-grid .status-card').forEach(x => x.classList.remove('selected'));
  });

  document.getElementById('modal-save').addEventListener('click', () => {
    setRecord(modalCtx.date, modalCtx.id, modalCtx.status, document.getElementById('modal-note').value.trim());
    closeModal(statusModal);
    renderToday();
    buildDayStrip();
    renderDashboard();
    toast('Statut enregistré', 'success');
  });

  // ---------- Modal helpers ----------
  function openModal(m) {
    m.classList.remove('hidden');
    m.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeModal(m) {
    m.classList.add('hidden');
    m.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }
  document.querySelectorAll('[data-close]').forEach(el => {
    el.addEventListener('click', () => {
      const m = el.closest('.modal');
      if (m) closeModal(m);
    });
  });

  // ---------- Team ----------
  const teamList = document.getElementById('team-list');
  const teamCount = document.getElementById('team-count');
  const searchTeam = document.getElementById('search-team');

  document.getElementById('add-form').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('new-emp-name').value.trim();
    const dept = document.getElementById('new-emp-dept').value.trim();
    if (!name) return;
    state.employees.push({ id: uid(), name, dept });
    save(state);
    e.target.reset();
    renderTeam();
    renderToday();
    renderDashboard();
    toast(`${name} ajouté(e)`, 'success');
  });

  searchTeam.addEventListener('input', renderTeam);

  function renderTeam() {
    const q = searchTeam.value.trim().toLowerCase();
    teamCount.textContent = state.employees.length;
    teamList.innerHTML = '';

    if (!state.employees.length) {
      teamList.innerHTML = emptyEmployees();
      return;
    }
    const filtered = state.employees.filter(e =>
      !q || e.name.toLowerCase().includes(q) || (e.dept || '').toLowerCase().includes(q)
    );
    if (!filtered.length) {
      teamList.innerHTML = `<li class="empty-state"><div class="empty-state-title">Aucun résultat</div></li>`;
      return;
    }
    filtered.forEach(emp => {
      const li = document.createElement('li');
      li.className = 'person';
      const av = `<div class="avatar" style="background:${gradientFor(emp.id)}">${initials(emp.name)}</div>`;
      const meta = emp.dept ? `<div class="person-meta">${escapeHtml(emp.dept)}</div>` : '';
      li.innerHTML = `${av}<div class="person-main"><div class="person-name">${escapeHtml(emp.name)}</div>${meta}</div>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:18px;height:18px;color:var(--muted)"><path d="M9 18l6-6-6-6"/></svg>`;
      li.addEventListener('click', () => openDetail(emp));
      teamList.appendChild(li);
    });
  }

  // ---------- Detail modal ----------
  const detailModal = document.getElementById('detail-modal');
  let detailEmpId = null;

  function openDetail(emp) {
    detailEmpId = emp.id;
    document.getElementById('detail-title').textContent = emp.name;
    document.getElementById('detail-sub').textContent = emp.dept || 'Aucun service';
    const av = document.getElementById('detail-avatar');
    av.style.background = gradientFor(emp.id);
    av.textContent = initials(emp.name);

    // Stats over last 30 days
    const tally = { present:0, absent:0, sick:0, leave:0, remote:0, late:0 };
    const recent = [];
    const today = todayISO();
    for (let i = 0; i < 30; i++) {
      const d = shiftDate(today, -i);
      const r = state.records[d]?.[emp.id];
      if (r?.status) {
        tally[r.status]++;
        if (recent.length < 15) recent.push({ date: d, ...r });
      }
    }

    document.getElementById('detail-stats').innerHTML = `
      <div class="detail-stat"><div class="n" style="color:var(--present)">${tally.present + tally.remote}</div><div class="l">Présents</div></div>
      <div class="detail-stat"><div class="n" style="color:var(--absent)">${tally.absent + tally.sick}</div><div class="l">Absences</div></div>
      <div class="detail-stat"><div class="n" style="color:var(--late)">${tally.late}</div><div class="l">Retards</div></div>
    `;

    const histEl = document.getElementById('detail-history');
    if (!recent.length) {
      histEl.innerHTML = `<li class="empty-state" style="padding:20px">Aucun historique sur les 30 derniers jours</li>`;
    } else {
      histEl.innerHTML = recent.map(r => `
        <li>
          <span class="date">${fmtDateShort(r.date)}</span>
          <span class="status-pill s-${r.status}">${STATUS_LABELS[r.status]}</span>
        </li>
      `).join('');
    }

    openModal(detailModal);
  }

  document.getElementById('detail-rename').addEventListener('click', () => {
    const emp = state.employees.find(e => e.id === detailEmpId);
    if (!emp) return;
    const name = prompt('Nouveau nom', emp.name);
    if (!name || !name.trim()) return;
    emp.name = name.trim();
    const dept = prompt('Service (laisser vide pour aucun)', emp.dept || '');
    if (dept !== null) emp.dept = dept.trim();
    save(state);
    renderTeam();
    renderToday();
    renderDashboard();
    closeModal(detailModal);
    toast('Modifications enregistrées', 'success');
  });

  document.getElementById('detail-delete').addEventListener('click', () => {
    const emp = state.employees.find(e => e.id === detailEmpId);
    if (!emp) return;
    if (!confirm(`Supprimer ${emp.name} ?`)) return;
    state.employees = state.employees.filter(e => e.id !== emp.id);
    save(state);
    renderTeam();
    renderToday();
    renderDashboard();
    closeModal(detailModal);
    toast('Employé supprimé', 'success');
  });

  // ---------- Settings: backup/restore ----------
  document.getElementById('backup-export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendly-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Sauvegarde téléchargée', 'success');
  });

  document.getElementById('backup-import').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const d = JSON.parse(text);
      if (!d.employees || !d.records) throw new Error('Format invalide');
      if (!confirm('Importer remplacera les données actuelles. Continuer ?')) {
        e.target.value = '';
        return;
      }
      state = d;
      save(state);
      renderDashboard(); renderToday(); buildDayStrip(); renderTeam();
      toast('Sauvegarde restaurée', 'success');
    } catch (err) {
      toast('Fichier invalide', 'error');
    }
    e.target.value = '';
  });

  document.getElementById('reset-data').addEventListener('click', () => {
    if (!confirm('Effacer TOUTES les données (employés et historique) ?')) return;
    localStorage.removeItem(STORAGE_KEY);
    state = loadData();
    renderDashboard(); renderToday(); buildDayStrip(); renderTeam();
    toast('Données effacées', 'success');
  });

  // ---------- CSV export ----------
  const csvModal = document.getElementById('csv-modal');
  const csvFrom = document.getElementById('csv-from');
  const csvTo = document.getElementById('csv-to');

  document.getElementById('open-csv-export').addEventListener('click', () => {
    csvTo.value = todayISO();
    csvFrom.value = shiftDate(todayISO(), -29);
    openModal(csvModal);
  });

  document.getElementById('csv-confirm').addEventListener('click', () => {
    if (!csvFrom.value || !csvTo.value || csvFrom.value > csvTo.value) {
      toast('Plage de dates invalide', 'error');
      return;
    }
    exportCSV(csvFrom.value, csvTo.value);
    closeModal(csvModal);
  });

  function exportCSV(from, to) {
    const rows = [['Date', 'Employé', 'Service', 'Statut', 'Note']];
    let d = from;
    while (d <= to) {
      state.employees.forEach(e => {
        const r = state.records[d]?.[e.id];
        if (r?.status || r?.note) {
          rows.push([d, e.name, e.dept || '', STATUS_LABELS[r.status] || '', r.note || '']);
        }
      });
      d = shiftDate(d, 1);
    }
    const csv = rows.map(r => r.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendly_${from}_${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast(`Export CSV (${rows.length - 1} lignes)`, 'success');
  }

  function csvCell(v) {
    const s = String(v ?? '');
    if (/[",\r\n;]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  // ---------- Misc ----------
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  // ---------- Service worker ----------
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  // ---------- Initial render ----------
  renderDashboard();
  renderToday();
  renderTeam();
})();
