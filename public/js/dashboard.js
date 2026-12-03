import { api } from './api.js';
import { renderNav, toast, formatDate, formatTime, formatMoney, statusBadge, escapeHtml, showTableLoading, clearTableLoading } from './ui.js';

renderNav('dashboard');
const main = document.getElementById('page-content');
main.innerHTML = `<div class="no-print mb-6 flex flex-wrap gap-3"><a href="/pages/appointments.html" class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">Book appointment</a><a href="/pages/patients.html" class="rounded-lg border border-blue-300 px-4 py-2 font-semibold text-blue-800">Add patient</a><a href="/pages/reports.html" class="rounded-lg border border-slate-300 px-4 py-2 font-semibold">Reports</a></div><section id="dashboard-cards" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"></section><section class="mt-8 rounded-xl border border-slate-200 bg-white shadow-sm"><div class="border-b border-slate-200 p-4"><h2 class="text-xl font-bold">Upcoming scheduled appointments</h2><p id="upcoming-count" class="mt-1 text-sm text-slate-600"></p></div><div class="overflow-x-auto"><table class="min-w-full text-left text-sm"><thead class="bg-slate-100 text-slate-700"><tr><th class="p-3">Date and time</th><th class="p-3">Patient</th><th class="p-3">Doctor</th><th class="p-3">Department</th><th class="p-3">Status</th></tr></thead><tbody id="upcoming-rows"></tbody></table></div><p id="empty-upcoming" class="hidden p-6 text-center text-slate-500">No records match your search.</p></section>`;

const cardFields = [
  ['total_patients','Patients','number'], ['total_doctors','Doctors','number'], ['total_departments','Departments','number'],
  ['todays_appointments',"Today's appointments",'number'], ['scheduled_appointments','Scheduled appointments','number'],
  ['pending_bills','Pending bills','number'], ['pending_amount','Pending amount','money'], ['revenue_collected','Revenue collected','money']
];

async function init() {
  const upcomingRows = document.getElementById('upcoming-rows');
  showTableLoading(upcomingRows, 'Loading dashboard…');
  try {
    const [report, appointments] = await Promise.all([
      api.get('/api/reports/dashboard'),
      api.get('/api/appointments', { status: 'Scheduled', sort: 'appointment_date', order: 'asc' })
    ]);
    const totals = report.data?.[0] || {};
    const destinations = {
      total_patients: '/pages/patients.html', total_doctors: '/pages/doctors.html', total_departments: '/pages/departments.html',
      todays_appointments: '/pages/appointments.html?status=Scheduled', scheduled_appointments: '/pages/appointments.html?status=Scheduled',
      pending_bills: '/pages/bills.html?payment_status=Pending', pending_amount: '/pages/bills.html?payment_status=Pending',
      revenue_collected: '/pages/bills.html?payment_status=Paid'
    };
    document.getElementById('dashboard-cards').innerHTML = cardFields.map(([key,label,type]) => `<a href="${destinations[key]}" class="dashboard-card rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><span class="text-sm text-slate-600">${escapeHtml(label)}</span><span class="mt-2 block text-2xl font-bold">${escapeHtml(type === 'money' ? formatMoney(totals[key]) : new Intl.NumberFormat('en-IN').format(Number(totals[key]) || 0))}</span><span class="mt-3 block text-xs font-semibold text-blue-700">View details <span aria-hidden="true">→</span></span></a>`).join('');
    const upcoming = appointments.slice(0, 10);
    document.getElementById('upcoming-count').textContent = `Showing ${upcoming.length} of ${appointments.length} scheduled appointments`;
    const today = new Date();
    const todayText = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    upcomingRows.innerHTML = upcoming.map((item) => {
      const isToday = String(item.appointment_date).slice(0, 10) === todayText;
      return `<tr class="border-t border-slate-100${isToday ? ' is-today' : ''}"><td class="whitespace-nowrap p-3">${escapeHtml(formatDate(item.appointment_date))} ${escapeHtml(formatTime(item.time_slot))}</td><td class="p-3">${escapeHtml(item.patient_name)}</td><td class="p-3">${escapeHtml(item.doctor_name)}</td><td class="p-3">${escapeHtml(item.dept_name)}</td><td class="p-3">${statusBadge(item.status)}</td></tr>`;
    }).join('');
    document.getElementById('empty-upcoming').classList.toggle('hidden', upcoming.length > 0);
  } catch (error) { clearTableLoading(upcomingRows); toast(error.message, 'error'); }
}

init();
