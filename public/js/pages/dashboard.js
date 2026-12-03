import { chartMarkup, destroyCharts, doughnut, formatMonth, horizontalBars, legend, seriesChart } from '../components/charts.js';
import { dataTable, emptyState, errorState, skeleton } from '../components/table.js';
import { appointmentStatuses, currency, icon, loadMessage, localDate, number, refreshIcons } from '../utils.js';
import { appointmentColumns } from './appointments.js';
import { pageHeading } from './records.js';

const stats = [
  ['total_patients', 'Total patients', 'users-round', 'patients', 'Browse patient records'],
  ['total_doctors', 'Total doctors', 'stethoscope', 'doctors', 'Browse doctors'],
  ['today_appointments', 'Today’s appointments', 'calendar-days', 'appointments', 'Open appointments'],
  ['pending_bills', 'Pending bills', 'receipt', 'billing', 'Review billing']
];
const quickActions = '<a class="button secondary" href="#billing">' + icon('receipt-text') + ' View Bills</a>' +
  '<a class="button secondary" href="#patients/new">' + icon('user-round') + ' Add Patient</a>' +
  '<a class="button primary" href="#appointments/new">' + icon('calendar-clock') + ' Book Appointment</a>';
const axisMonth = new Intl.DateTimeFormat('en-IN', { month: 'short' });

function monthKeys(count) {
  const current = new Date();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(current.getFullYear(), current.getMonth() - count + index + 1, 1);
    return { key: localDate(date).slice(0, 7), label: axisMonth.format(date) };
  });
}

function renderStats(summary) {
  return stats.map(([key, title, symbol, route, linkLabel]) => '<a class="panel stat-card" href="#' + route + '"><span class="stat-icon">' +
    icon(symbol) + '</span><h2>' + title + '</h2><strong>' + number(summary[key]) + '</strong><small>' + linkLabel + '</small></a>').join('');
}

function billingPanel(period) {
  return '<article class="panel chart-panel"><header class="section-heading"><div><h2>Monthly billing overview</h2>' +
    '<p>Billed and paid amounts (₹)</p></div><label class="visually-hidden" for="billing-period">Billing period</label>' +
    '<select id="billing-period" class="period-select"><option value="3"' + (period === 3 ? ' selected' : '') + '>Last 3 months</option>' +
    '<option value="6"' + (period === 6 ? ' selected' : '') + '>Last 6 months</option>' +
    '<option value="12"' + (period === 12 ? ' selected' : '') + '>Last 12 months</option></select></header><div class="chart-body" id="billing-chart"></div></article>';
}

function statusPanel(counts) {
  const values = appointmentStatuses.map(status => Number(counts[status] || 0));
  const total = values.reduce((sum, value) => sum + value, 0);
  return '<article class="panel chart-panel status-panel"><header class="section-heading"><div><h2>Appointment status</h2><p>This month’s appointments</p>' +
    '</div><span class="chart-header-icon">' + icon('chart-pie') + '</span></header><div class="chart-body">' +
    (total ? '<div class="donut-wrap">' + chartMarkup('status-chart', appointmentStatuses.map((status, index) => status + ': ' + values[index]).join(', ')) +
      '<div class="donut-center"><strong>' + number(total) + '</strong><span>Appointments</span></div></div>' +
      legend(appointmentStatuses.map((status, index) => ({ label: status, value: values[index] }))) :
      emptyState({ title: 'No appointments this month', message: 'New appointments will appear here.' })) + '</div></article>';
}

function recentPanel(rows) {
  return '<section class="panel recent-panel"><header class="section-heading"><div><h2>Recent appointments</h2><p>Latest appointments through today</p></div>' +
    '<a class="button secondary compact" href="#appointments">View appointments</a></header>' +
    (rows.length ? dataTable(appointmentColumns.map(column => ({ ...column, sortable: false })), rows, { label: 'Recent appointments' }) :
      emptyState({ title: 'No recent appointments', message: 'Book an appointment to get started.' })) + '</section>';
}

function revenuePanel(rows) {
  return '<article class="panel chart-panel revenue-panel"><header class="section-heading"><div><h2>Department revenue</h2><p>Paid bills by department</p></div>' +
    '<a class="button secondary compact" href="#reports/department-revenue">View report</a></header><div class="chart-body">' +
    (rows.length ? chartMarkup('dept-chart', rows.map(row => row.dept_name + ': ' + currency(row.total_revenue)).join(', ')) :
      emptyState({ title: 'No department revenue', message: 'Paid bills will appear here.' })) + '</div></article>';
}

export async function dashboardPage({ api, root, isActive }) {
  const today = localDate();
  const monthStart = today.slice(0, 7) + '-01';
  const heading = pageHeading('Dashboard', 'Monitor appointments, patient activity and hospital billing.', quickActions);
  let period = 6;
  let chartSequence = 0;
  root.innerHTML = heading + '<div class="panel">' + skeleton(7) + '</div>';
  refreshIcons();

  async function loadBilling() {
    const current = ++chartSequence;
    const target = root.querySelector('#billing-chart');
    destroyCharts(target);
    target.innerHTML = skeleton(3);
    try {
      const keys = monthKeys(period);
      const report = await api.report('monthly-billing', { date_from: keys[0].key + '-01', date_to: today });
      if (!isActive() || current !== chartSequence) return;
      if (!report.rows.length) {
        target.innerHTML = emptyState({ title: 'No bills for this period', message: 'Choose another period to see billing totals.' });
        refreshIcons();
        return;
      }
      const lookup = new Map(report.rows.map(row => [row.month, row]));
      const billed = keys.map(month => lookup.get(month.key)?.total_billed ?? 0);
      const paid = keys.map(month => lookup.get(month.key)?.total_paid ?? 0);
      const axis = keys.map(month => month.label);
      const accessible = keys.map(({ key }, index) => formatMonth(key) + ': billed ' + currency(billed[index]) + ', paid ' + currency(paid[index])).join('; ');
      target.innerHTML = legend([{ label: 'Total billed' }, { label: 'Total paid' }]) +
        chartMarkup('billing-canvas', accessible, 'billing-canvas');
      seriesChart(target.querySelector('canvas'), { labels: axis, money: true, type: 'line', datasets: [
        { label: 'Total billed', data: billed },
        { label: 'Total paid', data: paid }
      ] });
    } catch (error) {
      if (!isActive() || current !== chartSequence) return;
      target.innerHTML = errorState(loadMessage(error));
      target.querySelector('[data-retry]').onclick = loadBilling;
      refreshIcons();
    }
  }

  async function load() {
    try {
      const [totals, recent, distribution, revenue] = await Promise.all([
        api.report('dashboard-totals'), api.list('appointments', { date_to: today, limit: 5, page: 1, sort_by: 'appointment_date', sort_order: 'desc' }),
        api.report('appointment-details', { date_from: monthStart, date_to: today }),
        api.report('department-revenue', { payment_status: 'Paid' })
      ]);
      if (!isActive()) return;
      const counts = distribution.summary.status_counts;
      if (!counts) throw new Error('Appointment details must include status counts for the dashboard.');
      root.innerHTML = heading + '<div class="stats-grid">' + renderStats(totals.summary) + '</div>' +
        '<div class="dashboard-charts">' + billingPanel(period) + statusPanel(counts) + '</div>' +
        '<div class="dashboard-lower">' + recentPanel(recent.rows.slice(0, 5)) + revenuePanel(revenue.rows) + '</div>';
      const canvas = root.querySelector('#status-chart');
      if (canvas) doughnut(canvas, appointmentStatuses.map(status => Number(counts[status] || 0)), appointmentStatuses);
      horizontalBars(root.querySelector('#dept-chart'), revenue.rows.map(row => row.dept_name), revenue.rows.map(row => row.total_revenue));
      root.querySelector('#billing-period').onchange = event => { period = Number(event.target.value); loadBilling(); };
      refreshIcons();
      await loadBilling();
    } catch (error) {
      if (!isActive()) return;
      root.innerHTML = heading + '<div class="panel">' + errorState(loadMessage(error)) + '</div>';
      root.querySelector('[data-retry]').onclick = () => {
        root.innerHTML = heading + '<div class="panel">' + skeleton(7) + '</div>';
        load();
      };
      refreshIcons();
    }
  }

  await load();
}
