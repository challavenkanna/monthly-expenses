
// Monthly Expenses App - LocalStorage + Charts
// ——————— CONFIG ———————
const DEFAULT_FIXED_KEYS = [
  'mortgage', 'deluxeRent', 'studioRent', 'utilities', 'insurance', 'subscriptions'
];
const CATEGORY_COLORS = {
  'Mortgage': '#ef4444',
  'Deluxe Flat Rent': '#f59e0b',
  'Studio Apartment Rent': '#f97316',
  'Utilities': '#22d3ee',
  'Insurance': '#a78bfa',
  'Subscriptions': '#14b8a6',
  'Groceries': '#22c55e',
  'Transport': '#0ea5e9',
  'Dining': '#eab308',
  'Healthcare': '#f43f5e',
  'Entertainment': '#8b5cf6',
  'Education': '#10b981',
  'Misc': '#94a3b8'
};

// Optional cloud sync (Google Apps Script)
// Set your Web App URL here to enable sync on Save.
const WEB_APP_URL = ''; // e.g., 'https://script.google.com/macros/s/AKfycbx.../exec'

// ——————— STATE ———————
let state = {
  month: '', // 'YYYY-MM'
  income: 0,
  fixed: {
    mortgage: 0,
    deluxeRent: 0,
    studioRent: 0,
    utilities: 0,
    insurance: 0,
    subscriptions: 0
  },
  variables: [] // { date, category, amount, notes }
};

let pieChart, barChart;

// ——————— UTIL ———————
function fmt(n) { return `$${Number(n || 0).toFixed(2)}`; }
function storageGet() {
  try {
    return JSON.parse(localStorage.getItem('monthlyBudgetData') || '{}');
  } catch { return {}; }
}
function storageSet(obj) {
  localStorage.setItem('monthlyBudgetData', JSON.stringify(obj));
}
function monthKey(d) {
  const year = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${m}`;
}
function todayISO() {
  const d = new Date();
  return d.toISOString().slice(0,10);
}

// ——————— INIT ———————
document.addEventListener('DOMContentLoaded', () => {
  const monthInput = document.getElementById('monthInput');
  const incomeInput = document.getElementById('incomeInput');
  const mortgageInput = document.getElementById('mortgageInput');
  const deluxeRentInput = document.getElementById('deluxeRentInput');
  const studioRentInput = document.getElementById('studioRentInput');
  const utilitiesInput = document.getElementById('utilitiesInput');
  const insuranceInput = document.getElementById('insuranceInput');
  const subscriptionsInput = document.getElementById('subscriptionsInput');
  const addExpenseForm = document.getElementById('addExpenseForm');
  const expensesTableBody = document.querySelector('#expensesTable tbody');
  const variableTotalCell = document.getElementById('variableTotalCell');

  // default month is current
  monthInput.value = monthKey(new Date());
  loadMonth(monthInput.value);

  monthInput.addEventListener('change', () => loadMonth(monthInput.value));

  document.getElementById('saveBtn').addEventListener('click', async () => {
    collectState();
    persistState();
    await syncCloud();
    setStatus('✅ Saved');
    renderAll();
  });

  document.getElementById('exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(storageGet(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'monthly-expenses-export.json';
    a.click();
  });

  document.getElementById('importFile').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        storageSet(data);
        setStatus('✅ Imported data');
        loadMonth(monthInput.value);
        renderAll();
      } catch(err) {
        setStatus('❌ Import failed: ' + err);
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('resetMonthBtn').addEventListener('click', () => {
    if (!confirm('Clear all data for this month?')) return;
    const all = storageGet();
    delete all[state.month];
    storageSet(all);
    loadMonth(monthInput.value);
    setStatus('🗑️ Month cleared');
    renderAll();
  });

  addExpenseForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const category = document.getElementById('categorySelect').value;
    const amount = parseFloat(document.getElementById('amountInput').value || '0');
    const notes = document.getElementById('notesInput').value.trim();
    if (!category || amount <= 0) return;
    state.variables.push({ date: todayISO(), category, amount, notes });
    persistState();
    renderTable();
    renderSummary();
    renderCharts();
    addExpenseForm.reset();
  });

  function collectState() {
    state.income = parseFloat(incomeInput.value || '0');
    state.fixed.mortgage = parseFloat(mortgageInput.value || '0');
    state.fixed.deluxeRent = parseFloat(deluxeRentInput.value || '0');
    state.fixed.studioRent = parseFloat(studioRentInput.value || '0');
    state.fixed.utilities = parseFloat(utilitiesInput.value || '0');
    state.fixed.insurance = parseFloat(insuranceInput.value || '0');
    state.fixed.subscriptions = parseFloat(subscriptionsInput.value || '0');
  }

  function loadMonth(mKey) {
    state.month = mKey;
    const all = storageGet();
    const m = all[mKey] || {
      income: 0,
      fixed: { mortgage: 0, deluxeRent: 0, studioRent: 0, utilities: 0, insurance: 0, subscriptions: 0 },
      variables: []
    };
    state.income = m.income || 0;
    state.fixed = Object.assign({ mortgage:0, deluxeRent:0, studioRent:0, utilities:0, insurance:0, subscriptions:0 }, m.fixed || {});
    state.variables = Array.isArray(m.variables) ? m.variables : [];

    incomeInput.value = state.income || '';
    mortgageInput.value = state.fixed.mortgage || '';
    deluxeRentInput.value = state.fixed.deluxeRent || '';
    studioRentInput.value = state.fixed.studioRent || '';
    utilitiesInput.value = state.fixed.utilities || '';
    insuranceInput.value = state.fixed.insurance || '';
    subscriptionsInput.value = state.fixed.subscriptions || '';

    renderAll();
  }

  function persistState() {
    const all = storageGet();
    all[state.month] = { income: state.income, fixed: state.fixed, variables: state.variables };
    storageSet(all);
  }

  async function syncCloud() {
    if (!WEB_APP_URL) return; // noop if not configured
    try {
      const payload = { month: state.month, ...storageGet()[state.month] };
      const resp = await fetch(WEB_APP_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
      });
      const data = await resp.json();
      if (!data.ok) setStatus('Cloud sync error: ' + (data.error || 'unknown'));
    } catch(err) { setStatus('Cloud sync failed: ' + err); }
  }

  function setStatus(msg) {
    const el = document.getElementById('statusMsg');
    el.textContent = msg;
    setTimeout(() => { if (el.textContent === msg) el.textContent = ''; }, 4000);
  }

  function renderTable() {
    expensesTableBody.innerHTML = '';
    let variableTotal = 0;
    state.variables.forEach((item, idx) => {
      variableTotal += item.amount;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${item.date}</td>
        <td>${item.category}</td>
        <td>${fmt(item.amount)}</td>
        <td>${item.notes || ''}</td>
        <td><button data-idx="${idx}" class="del-btn">Delete</button></td>`;
      expensesTableBody.appendChild(tr);
    });
    variableTotalCell.textContent = variableTotal.toFixed(2);

    // delete handlers
    expensesTableBody.querySelectorAll('.del-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-idx'), 10);
        state.variables.splice(idx, 1);
        persistState();
        renderTable();
        renderSummary();
        renderCharts();
      });
    });
  }

  function renderSummary() {
    const fixedTotal = DEFAULT_FIXED_KEYS.reduce((sum, k) => sum + (Number(state.fixed[k]) || 0), 0);
    const variableTotal = state.variables.reduce((sum, v) => sum + (Number(v.amount) || 0), 0);
    document.getElementById('incomeTotal').textContent = fmt(state.income);
    document.getElementById('fixedTotal').textContent = fmt(fixedTotal);
    document.getElementById('variableTotal').textContent = fmt(variableTotal);
    document.getElementById('leftoverTotal').textContent = fmt(state.income - fixedTotal - variableTotal);
  }

  function renderCharts() {
    // Pie: categories
    const catSums = {};
    // include fixed categories as named
    catSums['Mortgage'] = Number(state.fixed.mortgage || 0);
    catSums['Deluxe Flat Rent'] = Number(state.fixed.deluxeRent || 0);
    catSums['Studio Apartment Rent'] = Number(state.fixed.studioRent || 0);
    catSums['Utilities'] = Number(state.fixed.utilities || 0);
    catSums['Insurance'] = Number(state.fixed.insurance || 0);
    catSums['Subscriptions'] = Number(state.fixed.subscriptions || 0);
    // variable categories
    state.variables.forEach(v => {
      catSums[v.category] = (catSums[v.category] || 0) + Number(v.amount || 0);
    });
    const labels = Object.keys(catSums).filter(k => catSums[k] > 0);
    const data = labels.map(l => catSums[l]);
    const colors = labels.map(l => CATEGORY_COLORS[l] || '#64748b');

    const pieCtx = document.getElementById('pieChart');
    if (pieChart) pieChart.destroy();
    pieChart = new Chart(pieCtx, {
      type: 'pie',
      data: { labels, datasets: [{ data, backgroundColor: colors }] },
      options: { plugins: { legend: { position: 'bottom' } } }
    });

    // Bar: last 6 months total expenses
    const all = storageGet();
    const months = Object.keys(all).sort();
    const recent = months.slice(-6);
    const barLabels = recent.length ? recent : [state.month];
    const barData = barLabels.map(m => {
      const d = all[m];
      if (!d) return 0;
      const f = DEFAULT_FIXED_KEYS.reduce((sum, k) => sum + (Number(d.fixed?.[k]) || 0), 0);
      const v = (d.variables || []).reduce((sum, x) => sum + (Number(x.amount) || 0), 0);
      return f + v;
    });
    const barCtx = document.getElementById('barChart');
    if (barChart) barChart.destroy();
    barChart = new Chart(barCtx, {
      type: 'bar',
      data: {
        labels: barLabels,
        datasets: [{ label: 'Total Expenses', data: barData, backgroundColor: '#0ea5e9' }]
      },
      options: {
        plugins: { legend: { display: false } },
        scales: { y: { ticks: { callback: v => '$' + v } } }
      }
    });
  }

  function renderAll() {
    renderTable();
    renderSummary();
    renderCharts();
  }
});
