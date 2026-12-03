import { api } from './api.js';
import { renderNav, toast, formatDate, formatTime, formatMoney, statusBadge, escapeHtml } from './ui.js';

renderNav('dashboard');
const main = document.getElementById('page-content');
main.innerHTML = `<div class="no-print mb-6 flex flex-wrap gap-3"><a href="/pages/appointments.html" class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">Book appointment</a><a href="/pages/patients.html" class="rounded-lg border border-blue-300 px-4 py-2 font-semibold text-blue-800">Add patient</a><a href="/pages/reports.html" class="rounded-lg border border-slate-300 px-4 py-2 font-semibold">Reports</a></div><section id="dashboard-cards" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"></section><section class="mt-8 rounded-xl border border-slate-200 bg-white shadow-sm"><div class="border-b border-slate-200 p-4"><h2 class="text-xl font-bold">Upcoming scheduled appointments</h2><p id="upcoming-count" class="mt-1 text-sm text-slate-600"></p></div><div class="overflow-x-auto"><table class="min-w-full text-left text-sm"><thead class="bg-slate-100 text-slate-700"><tr><th class="p-3">Date and time</th><th class="p-3">Patient</th><th class="p-3">Doctor</th><th class="p-3">Department</th><th class="p-3">Status</th></tr></thead><tbody id="upcoming-rows"></tbody></table></div><p id="empty-upcoming" class="hidden p-6 text-center text-slate-500">No records match your search.</p></section>`;

const cardFields = [
  ['total_patients','Patients','number'], ['total_doctors','Doctors','number'], ['total_departments','Departments','number'],
  ['todays_appointments',"Today's appointments",'number'], ['scheduled_appointments','Scheduled appointments','number'],
  ['pending_bills','Pending bills','number'], ['pending_amount','Pending amount','money'], ['revenue_collected','Revenue collected','money']
];

async function init() {
  try {
    const [report, appointments] = await Promise.all([
      api.get('/api/reports/dashboard'),
      api.get('/api/appointments', { status: 'Scheduled', sort: 'appointment_date', order: 'asc' })
    ]);
    const totals = report.data?.[0] || {};
    document.getElementById('dashboard-cards').innerHTML = cardFields.map(([key,label,type]) => `<article class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p class="text-sm text-slate-600">${escapeHtml(label)}</p><p class="mt-2 text-2xl font-bold">${escapeHtml(type === 'money' ? formatMoney(totals[key]) : new Intl.NumberFormat('en-IN').format(Number(totals[key]) || 0))}</p></article>`).join('');
    const upcoming = appointments.slice(0, 10);
    document.getElementById('upcoming-count').textContent = `Showing ${upcoming.length} of ${appointments.length} scheduled appointments`;
    document.getElementById('upcoming-rows').innerHTML = upcoming.map((item) => `<tr class="border-t border-slate-100"><td class="whitespace-nowrap p-3">${escapeHtml(formatDate(item.appointment_date))} ${escapeHtml(formatTime(item.time_slot))}</td><td class="p-3">${escapeHtml(item.patient_name)}</td><td class="p-3">${escapeHtml(item.doctor_name)}</td><td class="p-3">${escapeHtml(item.dept_name)}</td><td class="p-3">${statusBadge(item.status)}</td></tr>`).join('');
    document.getElementById('empty-upcoming').classList.toggle('hidden', upcoming.length > 0);
  } catch (error) { toast(error.message, 'error'); }
}

init();
