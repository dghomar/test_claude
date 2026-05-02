(() => {
  const STORAGE_KEY = 'attendance.v1';

  const STATUS_LABELS = {
    present: 'Présent',
    absent:  'Absent',
    sick:    'Maladie',
    leave:   'Congé',
    remote:  'Télétravail',
    late:    'Retard',
  };

  const STATUS_EMOJI = {
    present: '✅', absent: '❌', sick: '🤒',
    leave: '🏖️', remote: '🏠', late: '⏰',
  };

  const DEFAULT_EMPLOYEES = [
    'Employé 1','Employé 2','Employé 3','Employé 4','Employé 5',
    'Employé 6','Employé 7','Employé 8','Employé 9','Employé 10',
  ];

  // ---------- Data layer ----------
  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return seedData();
      const data = JSON.parse(raw);
      if (!data.employees || !data.records) return seedData();
      return data;
    } catch {
      return seedData();
    }
  }

  function seedData() {
    const data = {
      employees: DEFAULT_EMPLOYEES.map((name, i) => ({ id: 'e' + (i + 1), name })),
      records: {}, // { 'YYYY-MM-DD': { employeeId: { status, note } } }
    };
    saveData(data);
    return data;
  }

  function saveData(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  let state = loadData();

  // ---------- Helpers ----------
  function todayISO() {
    const d = new Date();
    const tz = d.getTimezoneOffset() * 60000;
    return new Date(d - tz).toISOString().slice(0, 10);
  }

  function shiftDate(iso, days) {
    const d = new Date(iso + 'T00:00:00');
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function initials(name) {
    return name.trim().split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase();
  }

  function getRecord(dateISO, empId) {
    return state.records[dateISO]?.[empId] || { status: '', note: '' };
  }

  function setRecord(dateISO, empId, status, note) {
    if (!state.records[dateISO]) state.records[dateISO] = {};
    if (!status && !note) {
      delete state.records[dateISO][empId];
      if (!Object.keys(state.records[dateISO]).length) delete state.records[dateISO];
    } else {
      state.records[dateISO][empId] = { status, note: note || '' };
    }
    saveData(state);
  }

  function uid() {
    return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  // ---------- Tabs ----------
  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const target = document.getElementById('tab-' + btn.dataset.tab);
      target.classList.add('active');
      if (btn.dataset.tab === 'history') renderHistory();
      if (btn.dataset.tab === 'employees') renderEmployeeAdmin();
    });
  });

  // ---------- Today view ----------
  const dateInput = document.getElementById('current-date');
  const empList = document.getElementById('employee-list');
  const summaryEl = document.getElementById('summary');

  dateInput.value = todayISO();
  dateInput.addEventListener('change', renderToday);
  document.getElementById('prev-day').addEventListener('click', () => {
    dateInput.value = shiftDate(dateInput.value, -1);
    renderToday();
  });
  document.getElementById('next-day').addEventListener('click', () => {
    dateInput.value = shiftDate(dateInput.value, 1);
    renderToday();
  });

  function renderToday() {
    const date = dateInput.value;
    empList.innerHTML = '';
    const counts = { present:0, absent:0, sick:0, leave:0, remote:0, late:0, none:0 };

    state.employees.forEach(emp => {
      const rec = getRecord(date, emp.id);
      if (rec.status) counts[rec.status]++; else counts.none++;

      const li = document.createElement('li');
      li.className = 'emp-card';
      li.innerHTML = `
        <div class="emp-avatar">${initials(emp.name)}</div>
        <div class="emp-main">
          <div class="emp-name"></div>
          ${rec.note ? `<div class="emp-note"></div>` : ''}
        </div>
        <div class="emp-status ${rec.status ? 'status-' + rec.status : 'status-empty'}">
          ${rec.status ? STATUS_EMOJI[rec.status] + ' ' + STATUS_LABELS[rec.status] : '—'}
        </div>
      `;
      li.querySelector('.emp-name').textContent = emp.name;
      if (rec.note) li.querySelector('.emp-note').textContent = rec.note;
      li.addEventListener('click', () => openModal(emp, date));
      empList.appendChild(li);
    });

    summaryEl.innerHTML = '';
    const order = ['present','absent','sick','leave','remote','late','none'];
    order.forEach(k => {
      if (counts[k] === 0) return;
      const label = k === 'none' ? 'Non renseigné' : STATUS_LABELS[k];
      const pill = document.createElement('span');
      pill.className = 'pill';
      pill.textContent = `${label}: ${counts[k]}`;
      summaryEl.appendChild(pill);
    });
  }

  // ---------- Modal ----------
  const modal = document.getElementById('status-modal');
  const modalTitle = document.getElementById('modal-title');
  const modalNote = document.getElementById('modal-note');
  let modalCtx = { empId: null, date: null, status: '' };

  function openModal(emp, date) {
    const rec = getRecord(date, emp.id);
    modalCtx = { empId: emp.id, date, status: rec.status };
    modalTitle.textContent = `${emp.name} — ${date}`;
    modalNote.value = rec.note || '';
    document.querySelectorAll('.status-choice').forEach(b => {
      b.classList.toggle('selected', b.dataset.status === rec.status);
    });
    modal.classList.remove('hidden');
  }

  function closeModal() { modal.classList.add('hidden'); }

  document.querySelectorAll('.status-choice').forEach(btn => {
    btn.addEventListener('click', () => {
      modalCtx.status = btn.dataset.status;
      document.querySelectorAll('.status-choice').forEach(b =>
        b.classList.toggle('selected', b === btn)
      );
    });
  });

  document.getElementById('modal-cancel').addEventListener('click', closeModal);
  document.getElementById('modal-save').addEventListener('click', () => {
    setRecord(modalCtx.date, modalCtx.empId, modalCtx.status, modalNote.value.trim());
    closeModal();
    renderToday();
  });
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });

  // ---------- Employee admin ----------
  const empAdminList = document.getElementById('employee-admin-list');
  const newEmpInput = document.getElementById('new-emp-name');

  document.getElementById('add-emp').addEventListener('click', () => {
    const name = newEmpInput.value.trim();
    if (!name) return;
    state.employees.push({ id: uid(), name });
    saveData(state);
    newEmpInput.value = '';
    renderEmployeeAdmin();
    renderToday();
  });

  newEmpInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('add-emp').click();
  });

  function renderEmployeeAdmin() {
    empAdminList.innerHTML = '';
    state.employees.forEach(emp => {
      const li = document.createElement('li');
      li.className = 'emp-card';
      li.innerHTML = `
        <div class="emp-avatar">${initials(emp.name)}</div>
        <div class="emp-main"><div class="emp-name"></div></div>
        <div class="emp-admin-actions">
          <button data-act="rename">Renommer</button>
          <button data-act="delete">Supprimer</button>
        </div>
      `;
      li.querySelector('.emp-name').textContent = emp.name;
      li.querySelector('[data-act="rename"]').addEventListener('click', () => {
        const newName = prompt('Nouveau nom', emp.name);
        if (newName && newName.trim()) {
          emp.name = newName.trim();
          saveData(state);
          renderEmployeeAdmin();
          renderToday();
        }
      });
      li.querySelector('[data-act="delete"]').addEventListener('click', () => {
        if (!confirm(`Supprimer ${emp.name} ? L'historique le concernant sera conservé mais orphelin.`)) return;
        state.employees = state.employees.filter(e => e.id !== emp.id);
        saveData(state);
        renderEmployeeAdmin();
        renderToday();
      });
      empAdminList.appendChild(li);
    });
  }

  document.getElementById('reset-data').addEventListener('click', () => {
    if (!confirm('Effacer TOUTES les données (employés et historique) ?')) return;
    localStorage.removeItem(STORAGE_KEY);
    state = loadData();
    renderToday();
    renderEmployeeAdmin();
  });

  // ---------- History ----------
  const fromInput = document.getElementById('from-date');
  const toInput = document.getElementById('to-date');
  const historyStats = document.getElementById('history-stats');
  const historyWrap = document.getElementById('history-table-wrap');

  toInput.value = todayISO();
  fromInput.value = shiftDate(todayISO(), -13);
  fromInput.addEventListener('change', renderHistory);
  toInput.addEventListener('change', renderHistory);

  function datesInRange(from, to) {
    const out = [];
    let cur = from;
    while (cur <= to) { out.push(cur); cur = shiftDate(cur, 1); }
    return out;
  }

  function renderHistory() {
    const from = fromInput.value, to = toInput.value;
    if (!from || !to || from > to) {
      historyWrap.innerHTML = '<p style="padding:16px;color:var(--muted)">Plage de dates invalide.</p>';
      historyStats.innerHTML = '';
      return;
    }
    const dates = datesInRange(from, to);
    const totals = { present:0, absent:0, sick:0, leave:0, remote:0, late:0 };

    let html = '<table class="history"><thead><tr><th>Date</th>';
    state.employees.forEach(emp => {
      html += `<th>${escapeHtml(emp.name)}</th>`;
    });
    html += '</tr></thead><tbody>';

    dates.forEach(d => {
      html += `<tr><td>${d}</td>`;
      state.employees.forEach(emp => {
        const r = getRecord(d, emp.id);
        if (r.status) totals[r.status]++;
        const cls = r.status ? 'status-' + r.status : 'status-empty';
        const txt = r.status ? STATUS_EMOJI[r.status] : '—';
        const title = r.note ? ` title="${escapeAttr(r.note)}"` : '';
        html += `<td class="${cls}"${title}>${txt}</td>`;
      });
      html += '</tr>';
    });
    html += '</tbody></table>';
    historyWrap.innerHTML = html;

    historyStats.innerHTML = '';
    Object.keys(totals).forEach(k => {
      if (!totals[k]) return;
      const pill = document.createElement('span');
      pill.className = 'pill';
      pill.textContent = `${STATUS_LABELS[k]}: ${totals[k]}`;
      historyStats.appendChild(pill);
    });
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }
  function escapeAttr(s) { return escapeHtml(s); }

  // ---------- Export CSV ----------
  document.getElementById('export-csv').addEventListener('click', () => {
    const from = fromInput.value, to = toInput.value;
    if (!from || !to || from > to) { alert('Plage invalide'); return; }
    const dates = datesInRange(from, to);

    const rows = [['Date', 'Employé', 'Statut', 'Note']];
    dates.forEach(d => {
      state.employees.forEach(emp => {
        const r = getRecord(d, emp.id);
        if (r.status || r.note) {
          rows.push([d, emp.name, STATUS_LABELS[r.status] || '', r.note || '']);
        }
      });
    });

    const csv = rows.map(r => r.map(csvCell).join(',')).join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `presences_${from}_${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });

  function csvCell(v) {
    const s = String(v ?? '');
    if (/[",\n;]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  // ---------- Service worker ----------
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  // ---------- Initial render ----------
  renderToday();
})();
