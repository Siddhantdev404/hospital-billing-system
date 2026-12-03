import { api } from './api.js';
import { renderNav, toast, formatDate, formatTime, formatMoney, escapeHtml, showTableLoading, clearTableLoading } from './ui.js';

renderNav('reports');
const main = document.getElementById('page-content');
const reportDefinitions = [
  { name: 'appointment-details', title: 'Appointment Details Report', filters: [['from','From','date'],['to','To','date'],['status','Status','status'],['dept_id','Department','department'],['doctor_id','Doctor','doctor']] },
  { name: 'department-revenue', title: 'Department Revenue Summary', filters: [['from','From','date'],['to','To','date'],['payment_status','Payment status','payment_status'],['min_revenue','Minimum revenue','number']] },
  { name: 'doctor-workload', title: 'Doctor Workload', filters: [['dept_id','Department','department'],['from','From','date'],['to','To','date'],['status','Status','status']] },
  { name: 'monthly-billing', title: 'Monthly Billing Summary', filters: [['from','From','date'],['to','To','date'],['payment_mode','Payment mode','payment_mode'],['payment_status','Payment status','payment_status']] },
  { name: 'unpaid-bills', title: 'Unpaid Bills', filters: [['from','From','date'],['to','To','date']] },
  { name: 'medicine-usage', title: 'Medicine Usage', filters: [['from','Issued from','date'],['to','Issued to','date'],['min_quantity','Minimum quantity','integer']] },
  { name: 'patient-summary', title: 'Patient Summary', filters: [['gender','Gender','gender'],['blood_group','Blood group','blood_group'],['limit','Row limit','integer']] },
  { name: 'dashboard', title: 'Dashboard Totals', filters: [] }
];
const labels = {
  appointment_id:'Appointment ID', appointment_date:'Appointment date', time_slot:'Time', status:'Status', reason:'Reason',
  patient_id:'Patient ID', patient_name:'Patient', phone:'Phone', patient_phone:'Patient phone', doctor_id:'Doctor ID', doctor_name:'Doctor',
  specialization:'Specialization', dept_id:'Department ID', dept_name:'Department', consultation_fee:'Consultation fee', total_appointments:'Appointments',
  completed_count:'Completed', cancelled_count:'Cancelled', scheduled_count:'Scheduled', avg_bill:'Average bill', completed:'Completed', cancelled:'Cancelled', scheduled:'Scheduled', average_fee:'Average fee',
  total_bills:'Bills', total_revenue:'Total revenue', average_bill:'Average bill', bill_month:'Month', total_billed:'Total billed', total_paid:'Paid total', total_pending:'Pending total',
  bill_id:'Bill ID', bill_date:'Bill date', consultation_charge:'Consultation charge', medicine_charge:'Medicine charge', total_amount:'Total amount',
  medicine_id:'Medicine ID', medicine_name:'Medicine', unit_price:'Unit price', times_prescribed:'Times prescribed', total_quantity:'Quantity', total_value:'Total value',
  gender:'Gender', blood_group:'Blood group', total_visits:'Visits', total_spent:'Total spent', average_spent:'Average spent',
  total_patients:'Patients', total_doctors:'Doctors', total_departments:'Departments', todays_appointments:"Today's appointments", scheduled_appointments:'Scheduled appointments', pending_bills:'Pending bills', pending_amount:'Pending amount', revenue_collected:'Revenue collected'
};
const moneyFields = new Set(['consultation_fee','avg_bill','average_fee','total_revenue','average_bill','total_billed','total_paid','total_pending','consultation_charge','medicine_charge','total_amount','unit_price','total_value','total_spent','average_spent','pending_amount','revenue_collected']);
const dateFields = new Set(['appointment_date','bill_date','issued_on','joining_date','dob']);
let currentReport = 'appointment-details';
let currentData = [];
let departments = [];
let doctors = [];

main.innerHTML = `<section class="no-print rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><h2 class="mb-3 font-semibold">Choose a report</h2><div id="report-tabs" class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"></div><form id="report-filters" class="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"></form><div class="mt-4 flex flex-wrap gap-2"><button id="run-report" class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">Run report</button><button id="clear-report" class="rounded-lg border border-slate-300 px-4 py-2">Clear filters</button></div></section>
  <section class="mt-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><div class="flex flex-wrap items-center justify-between gap-3"><div><h2 id="report-title" class="text-xl font-bold">Report results</h2><p id="row-count" class="mt-1 text-sm text-slate-600">Run a report to see results.</p></div><div class="no-print flex gap-2"><button id="download-csv" class="rounded-lg border border-slate-300 px-3 py-2 text-sm">Download CSV</button><button id="print-report" class="rounded-lg border border-slate-300 px-3 py-2 text-sm">Print</button></div></div>
    <div id="summary-cards" class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"></div><div class="mt-4 overflow-x-auto"><table class="min-w-full text-left text-sm"><thead id="result-head" class="bg-slate-100 text-slate-700"></thead><tbody id="result-rows"></tbody></table></div><p id="empty-state" class="hidden p-6 text-center text-slate-500">No records match your filters.</p>
    <details class="no-print mt-5 rounded-lg border border-slate-200 p-3"><summary class="cursor-pointer font-medium">View SQL</summary><p class="mt-3 text-sm font-medium">SQL</p><pre id="sql-text" class="mt-1 overflow-x-auto rounded bg-slate-900 p-3 text-xs text-white"></pre><p class="mt-3 text-sm font-medium">Parameters</p><pre id="sql-params" class="mt-1 overflow-x-auto rounded bg-slate-100 p-3 text-xs"></pre></details>
  </section>`;

const tabs = document.getElementById('report-tabs');
const filterForm = document.getElementById('report-filters');
const reportByName = new Map(reportDefinitions.map((report) => [report.name, report]));

function renderTabs() {
  tabs.innerHTML = reportDefinitions.map((report) => `<button type="button" data-report="${escapeHtml(report.name)}" class="rounded-lg border px-3 py-2 text-left text-sm font-medium ${report.name === currentReport ? 'border-blue-700 bg-blue-50 text-blue-800' : 'border-slate-200 hover:bg-slate-50'}">${escapeHtml(report.title)}</button>`).join('');
}

function selectOptions(type) {
  const values = {
    status: [['Scheduled','Scheduled'],['Completed','Completed'],['Cancelled','Cancelled']],
    payment_status: [['Pending','Pending'],['Paid','Paid']], payment_mode: [['Cash','Cash'],['Card','Card'],['UPI','UPI']],
    gender: [['Male','Male'],['Female','Female'],['Other','Other']],
    blood_group: ['A+','A-','B+','B-','AB+','AB-','O+','O-'].map((value) => [value,value]),
    department: departments.map((item) => [item.dept_id,item.dept_name]),
    doctor: doctors.map((item) => [item.doctor_id,item.doctor_name])
  };
  return `<option value="">All</option>${(values[type] || []).map(([value,label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`).join('')}`;
}

function renderFilters() {
  const definition = reportByName.get(currentReport);
  filterForm.innerHTML = definition.filters.map(([name,label,type]) => {
    const control = ['status','payment_status','payment_mode','gender','blood_group','department','doctor'].includes(type)
      ? `<select name="${escapeHtml(name)}" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">${selectOptions(type)}</select>`
      : `<input name="${escapeHtml(name)}" type="${type === 'date' ? 'date' : 'number'}"${type === 'integer' ? ' min="1" step="1"' : ' min="0" step="0.01"'} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">`;
    return `<label class="text-sm font-medium">${escapeHtml(label)}${control}</label>`;
  }).join('');
  document.getElementById('report-title').textContent = definition.title;
}

function formattedValue(key, value) {
  if (value === null || value === undefined || value === '') return '—';
  if (moneyFields.has(key)) return formatMoney(value);
  if (dateFields.has(key)) return formatDate(value);
  if (key === 'time_slot') return formatTime(value);
  return String(value);
}

function renderResults(result) {
  currentData = result.data || [];
  const summary = result.summary || {};
  const summaryEntries = Object.entries(summary);
  document.getElementById('summary-cards').innerHTML = summaryEntries.map(([key,value]) => {
    const formatted = moneyFields.has(key) ? formatMoney(value) : new Intl.NumberFormat('en-IN').format(Number(value) || 0);
    return `<div class="rounded-lg bg-blue-50 p-4"><p class="text-sm text-slate-600">${escapeHtml(labels[key] || key.replaceAll('_',' '))}</p><p class="mt-1 text-xl font-bold">${escapeHtml(formatted)}</p></div>`;
  }).join('');
  const columns = currentData.length ? Object.keys(currentData[0]) : (result.report === 'dashboard' ? Object.keys(result.data[0] || {}) : []);
  document.getElementById('result-head').innerHTML = columns.length ? `<tr>${columns.map((key) => `<th class="whitespace-nowrap p-3">${escapeHtml(labels[key] || key.replaceAll('_',' '))}</th>`).join('')}</tr>` : '';
  document.getElementById('result-rows').innerHTML = currentData.map((row) => `<tr class="border-t border-slate-100">${columns.map((key) => `<td class="whitespace-nowrap p-3">${escapeHtml(formattedValue(key, row[key]))}</td>`).join('')}</tr>`).join('');
  document.getElementById('row-count').textContent = `${result.count} ${result.count === 1 ? 'row' : 'rows'}`;
  document.getElementById('empty-state').classList.toggle('hidden', currentData.length > 0);
  document.getElementById('sql-text').textContent = result.sql || '';
  document.getElementById('sql-params').textContent = JSON.stringify(result.params || [], null, 2);
}

async function runReport() {
  const params = Object.fromEntries(new FormData(filterForm).entries());
  showTableLoading(document.getElementById('result-rows'), 'Loading report…');
  try { renderResults(await api.get(`/api/reports/${currentReport}`, params)); }
  catch (error) { clearTableLoading(document.getElementById('result-rows')); toast(error.message, 'error'); }
}

function csvCell(value) {
  const text = value == null ? '' : String(value);
  return `"${text.replaceAll('"','""')}"`;
}

function downloadCsv() {
  if (!currentData.length) { toast('There is no report data to download', 'error'); return; }
  const columns = Object.keys(currentData[0]);
  const csv = [columns.map(csvCell).join(','), ...currentData.map((row) => columns.map((key) => csvCell(row[key])).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = `${currentReport}.csv`; link.click(); URL.revokeObjectURL(url);
}

tabs.addEventListener('click', (event) => {
  const button = event.target.closest('[data-report]');
  if (!button) return;
  currentReport = button.dataset.report;
  renderTabs(); renderFilters(); runReport();
});
document.getElementById('run-report').addEventListener('click', runReport);
document.getElementById('clear-report').addEventListener('click', () => { filterForm.reset(); runReport(); });
document.getElementById('download-csv').addEventListener('click', downloadCsv);
document.getElementById('print-report').addEventListener('click', () => window.print());

async function init() {
  try {
    [departments, doctors] = await Promise.all([api.get('/api/departments'), api.get('/api/doctors')]);
    renderTabs(); renderFilters(); await runReport();
  } catch (error) { toast(error.message, 'error'); }
}
init();
