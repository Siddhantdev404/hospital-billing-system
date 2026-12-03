import { allRecords } from '../api.js';
import { chartMarkup, destroyCharts, formatMonth, legend, seriesChart } from '../components/charts.js';
import { dateFilters, fieldHTML, numFilter, selectField } from '../components/forms.js';
import { dataTable, emptyState, errorState, pagination, skeleton } from '../components/table.js';
import { appointmentStatuses, badge, bloodGroups, currency, downloadCSV, formatDate, genders, icon, loadMessage, number, optionsOf,
  paymentModes, paymentStatuses, printDocument, queryValues, recordOptions, refreshIcons, show, validateRanges } from '../utils.js';
import { pageHeading } from './records.js';

const col = (key, label, format) => ({ key, label, ...(format ? { render: row => format(row[key]) } : {}) });
const status = () => selectField('status', 'Appointment status', optionsOf(appointmentStatuses), { placeholder: 'All statuses' });
const payStatus = () => selectField('payment_status', 'Payment status', optionsOf(paymentStatuses), { placeholder: 'All statuses' });
const depart = lookups => selectField('dept_id', 'Department', lookups.departments, { placeholder: 'All departments' });
const doctor = lookups => selectField('doctor_id', 'Doctor', lookups.doctors, { placeholder: 'All doctors' });
const chart = (label, key, value, money = false, formatLabel) => ({ label, key, value, money, formatLabel });
const summary = (key, label, format = number) => ({ key, label, format });

const reports = [
  {
    slug: 'appointment-details', name: 'Appointment Details', symbol: 'calendar-days',
    description: 'Review appointment activity by department, doctor and status.',
    lookups: ['departments', 'doctors'], filters: lookup => [...dateFilters, status(), depart(lookup), doctor(lookup)],
    columns: [col('patient_name', 'Patient'), col('doctor_name', 'Doctor'), col('dept_name', 'Department'),
      col('appointment_date', 'Appointment date', formatDate), col('status', 'Status', badge)],
    summary: [summary('total_appointments', 'Total appointments')],
    chart: chart('Appointments by status', '', 'total_appointments')
  },
  {
    slug: 'department-revenue', name: 'Department Revenue Summary', symbol: 'building-2',
    description: 'Compare billed amounts across departments and filter by minimum revenue.',
    filters: () => [...dateFilters, payStatus(), numFilter('min_revenue', 'Minimum revenue (₹)')],
    columns: [col('dept_name', 'Department'), col('bill_count', 'Bills', number), col('total_revenue', 'Total revenue', currency),
      col('average_bill_amount', 'Average bill amount', currency)],
    summary: [summary('department_count', 'Departments'), summary('bill_count', 'Bills'), summary('total_revenue', 'Total revenue', currency)],
    chart: chart('Revenue by department', 'dept_name', 'total_revenue', true)
  },
  {
    slug: 'doctor-workload', name: 'Doctor Workload', symbol: 'stethoscope',
    description: 'See appointment volumes and outcomes for each doctor.',
    lookups: ['departments'], filters: lookup => [depart(lookup), ...dateFilters, status()],
    columns: [col('doctor_name', 'Doctor'), col('dept_name', 'Department'), col('total_appointments', 'Total', number),
      col('completed_appointments', 'Completed', number), col('cancelled_appointments', 'Cancelled', number),
      col('average_consultation_fee', 'Average consultation fee', currency)],
    summary: [summary('doctor_count', 'Doctors'), summary('total_appointments', 'Total appointments'), summary('completed_appointments', 'Completed')],
    chart: chart('Appointment volume by doctor', 'doctor_name', 'total_appointments', false)
  },
  {
    slug: 'monthly-billing', name: 'Monthly Billing Summary', symbol: 'calendar-range',
    description: 'Compare total billed, paid and pending amounts by month.',
    filters: () => [{ key: 'month', label: 'Month', type: 'month' },
      selectField('payment_mode', 'Payment mode', optionsOf(paymentModes), { placeholder: 'All modes' }), payStatus()],
    columns: [col('month', 'Month', formatMonth), col('total_billed', 'Billed', currency), col('total_paid', 'Paid', currency),
      col('total_pending', 'Pending', currency), col('average_bill_amount', 'Average bill amount', currency)],
    summary: [summary('total_billed', 'Total billed', currency), summary('total_paid', 'Total paid', currency),
      summary('total_pending', 'Total pending', currency), summary('average_bill_amount', 'Average bill amount', currency)],
    chart: chart('Monthly billing totals', 'month', 'total_billed', true, formatMonth)
  },
  {
    slug: 'unpaid-bills', name: 'Unpaid Bills', symbol: 'receipt-text',
    description: 'Review unpaid invoices and the total outstanding balance.',
    filters: () => dateFilters,
    columns: [col('bill_id', 'Bill ID'), col('patient_name', 'Patient'), col('patient_phone', 'Phone'), col('patient_address', 'Address'),
      col('bill_date', 'Bill date', formatDate), col('total_amount', 'Outstanding', currency)],
    summary: [summary('pending_bills', 'Pending bills'), summary('total_outstanding', 'Total outstanding', currency)]
  },
  {
    slug: 'medicine-usage', name: 'Medicine Usage', symbol: 'pill',
    description: 'See prescribing frequency, quantities and medicine values.',
    filters: () => [...dateFilters, numFilter('min_quantity', 'Minimum quantity', '1')],
    columns: [col('medicine_name', 'Medicine'), col('times_prescribed', 'Times prescribed', number),
      col('total_quantity', 'Total quantity', number), col('total_value', 'Total value', currency)],
    summary: [summary('medicine_count', 'Medicines'), summary('total_quantity', 'Total quantity'), summary('total_value', 'Total value', currency)],
    chart: chart('Quantity prescribed by medicine', 'medicine_name', 'total_quantity')
  },
  {
    slug: 'patient-summary', name: 'Patient Summary', symbol: 'users-round',
    description: 'Review completed visits and patient spending, ranked by total billed.',
    filters: () => [selectField('gender', 'Gender', optionsOf(genders), { placeholder: 'All genders' }),
      selectField('blood_group', 'Blood group', optionsOf(bloodGroups), { placeholder: 'All blood groups' }),
      { ...numFilter('top_limit', 'Top patients', '1', 1), placeholder: '10' }],
    columns: [col('patient_name', 'Patient'), col('visit_count', 'Visits', number), col('total_spent', 'Total spent', currency),
      col('average_spent', 'Average spent', currency)],
    summary: [summary('patient_count', 'Patients'), summary('total_visits', 'Total visits'), summary('total_spent', 'Total spent', currency)],
    chart: chart('Top patients by billed amount', 'patient_name', 'total_spent', true)
  },
  {
    slug: 'dashboard-totals', name: 'Dashboard Totals', symbol: 'layout-dashboard',
    description: 'View current counts for patients, doctors, today’s appointments and pending bills.',
    filters: () => [],
    columns: [col('total_patients', 'Total patients', number), col('total_doctors', 'Total doctors', number),
      col('today_appointments', 'Today’s appointments', number), col('pending_bills', 'Pending bills', number)],
    summary: [summary('total_patients', 'Total patients'), summary('total_doctors', 'Total doctors'),
      summary('today_appointments', 'Today’s appointments'), summary('pending_bills', 'Pending bills')]
  }
];

const toolsMarkup = '<div class="flex items-center gap-2"><button type="button" class="button secondary compact" data-print-report>' +
  icon('printer') + ' Print</button><button type="button" class="button secondary compact" data-export-report>' + icon('download') + ' Export CSV</button></div>';

export async function reportsPage({ api, root, isActive, action }) {
  const selected = reports.find(report => report.slug === action) || reports[0];
  let currentReport;
  let currentFilters = {};
  let fields = [];
  let currentPage = 1;
  let sequence = 0;
  const pageSize = 15;
  const tabs = reports.map((report, index) => '<a href="#reports/' + report.slug + '"' +
    (selected === report ? ' class="active" aria-current="page"' : '') + '>' + icon(report.symbol) +
    '<span>' + show(report.name) + '</span><small>R' + (index + 1) + '</small></a>').join('');
  root.innerHTML = pageHeading('Reports', 'Generate, print and export clinical and financial reports.') +
    '<div class="reports-layout"><nav class="panel report-nav" aria-label="Available reports"><h2>Available reports</h2>' + tabs +
    '</nav><section class="report-main"><div class="panel report-filter"><header class="section-heading"><div><h2>' +
    show(selected.name) + '</h2><p>' + show(selected.description) + '</p></div></header><div data-report-form>' + skeleton(2) +
    '</div></div><div data-report-results></div></section></div>';
  refreshIcons();

  const formArea = root.querySelector('[data-report-form]');
  const resultArea = root.querySelector('[data-report-results]');
  const summaryMarkup = () => '<div class="report-stats">' + selected.summary.map(metric => '<div><span>' + show(metric.label) +
    '</span><strong>' + metric.format(currentReport.summary[metric.key]) + '</strong></div>').join('') + '</div>';

  function filterMarkup() {
    const list = fields.filter(field => currentFilters[field.key]).map(field => {
      const value = currentFilters[field.key];
      const display = field.options?.find(item => String(item.value) === value)?.label || value;
      return show(field.label) + ' · ' + show(display);
    });
    return list.length ? '<p class="print-filters">' + list.join(' &nbsp; | &nbsp; ') + '</p>' : '';
  }

  function chartData() {
    if (!selected.chart || !currentReport.rows.length) return null;
    const { key, value, formatLabel } = selected.chart;
    if (selected.slug === 'appointment-details') {
      const counts = currentReport.summary.status_counts;
      return counts ? { labels: appointmentStatuses, datasets: [{ label: 'Appointments', data: appointmentStatuses.map(item => counts[item] || 0) }] } : null;
    }
    const rows = currentReport.rows.slice(0, selected.slug === 'monthly-billing' ? 12 : 8);
    const labels = rows.map(row => formatLabel ? formatLabel(row[key]) : String(row[key] ?? ''));
    const keys = selected.slug === 'monthly-billing' ? [['Billed', 'total_billed'], ['Paid', 'total_paid'], ['Pending', 'total_pending']] :
      [[selected.columns.find(column => column.key === value)?.label || selected.name, value]];
    return { labels, datasets: keys.map(([label, field]) => ({ label, data: rows.map(row => row[field]) })) };
  }

  function render() {
    const rows = currentReport.rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    const chart = chartData();
    destroyCharts(resultArea);
    resultArea.innerHTML = '<section class="panel report-results"><header class="section-heading"><div><h2>Report results</h2><p>' +
      number(currentReport.rows.length) + (currentReport.rows.length === 1 ? ' row returned' : ' rows returned') + '</p></div>' + toolsMarkup +
      '</header>' + summaryMarkup() + (rows.length ? dataTable(selected.columns, rows, { label: selected.name }) +
      (currentReport.rows.length > pageSize ? pagination(currentPage, currentReport.rows.length, pageSize) : '') :
      emptyState({ title: 'No matching results', message: 'Change the filters and generate the report again.' })) + '</section>' +
      (chart ? '<section class="panel chart-panel report-chart"><header class="section-heading"><div><h2>' + show(selected.chart.label) +
        '</h2></div></header><div class="chart-body">' + (chart.datasets.length > 1 ? legend(chart.datasets) : '') +
        chartMarkup('report-chart-canvas', selected.chart.label + '. Full values are in the results table.') + '</div></section>' : '');
    if (chart) seriesChart(resultArea.querySelector('canvas'), { ...chart, money: selected.chart.money });
    refreshIcons();
  }

  async function generate(filters) {
    const current = ++sequence;
    destroyCharts(resultArea);
    resultArea.innerHTML = '<div class="panel">' + skeleton() + '</div>';
    try {
      const report = await api.report(selected.slug, filters);
      if (!isActive() || current !== sequence) return;
      currentReport = report;
      currentFilters = filters;
      currentPage = 1;
      render();
    } catch (error) {
      if (!isActive() || current !== sequence) return;
      resultArea.innerHTML = '<div class="panel">' + errorState(loadMessage(error)) + '</div>';
      resultArea.querySelector('[data-retry]').onclick = () => generate(filters);
      refreshIcons();
    }
  }

  resultArea.onclick = event => {
    const button = event.target.closest('button');
    if (!button || !currentReport) return;
    if (button.dataset.page) {
      currentPage = Number(button.dataset.page);
      render();
    }
    if (button.hasAttribute('data-export-report')) downloadCSV('medaxis-' + selected.slug, selected.columns, currentReport.rows);
    if (button.hasAttribute('data-print-report')) printDocument(selected.name, filterMarkup() + summaryMarkup() +
      (currentReport.rows.length ? dataTable(selected.columns, currentReport.rows, { label: selected.name }) : '<p>No matching results.</p>'));
  };

  async function init() {
    try {
      const lookups = Object.fromEntries(await Promise.all((selected.lookups || []).map(async resource => {
        const key = resource === 'doctors' ? 'doctor' : 'dept';
        return [resource, recordOptions(await allRecords(api, resource), key + '_id', key + '_name')];
      })));
      if (!isActive()) return;
      fields = selected.filters(lookups);
      formArea.innerHTML = '<form class="report-form">' + (fields.length ? '<div class="filter-grid">' +
        fields.map(field => fieldHTML(field, {}, 'report-')).join('') + '</div>' : '') +
        '<div class="filter-actions"><p class="form-alert" role="alert" hidden></p><button type="reset" class="button secondary">Reset</button>' +
        '<button type="submit" class="button primary">' + icon('chart-no-axes-column-increasing') + ' Generate Report</button></div></form>';
      const form = formArea.querySelector('form');
      const alert = form.querySelector('.form-alert');
      form.onsubmit = event => {
        event.preventDefault();
        const values = queryValues(form);
        alert.hidden = true;
        try {
          validateRanges(values);
          generate(values);
        } catch (error) {
          alert.textContent = error.message;
          alert.hidden = false;
        }
      };
      form.onreset = () => {
        alert.hidden = true;
        generate({});
      };
      refreshIcons();
      await generate({});
    } catch (error) {
      if (!isActive()) return;
      formArea.innerHTML = errorState(loadMessage(error));
      formArea.querySelector('[data-retry]').onclick = init;
      refreshIcons();
    }
  }

  await init();
}
