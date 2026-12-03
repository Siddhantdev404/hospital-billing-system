import { api } from './api.js';
import { renderNav, toast, confirmDialog, openModal, closeModal, formatDate, formatTime, statusBadge, escapeHtml, clearFieldErrors, showFieldErrors, setFormSaving, showTableLoading, clearTableLoading } from './ui.js';

renderNav('appointments');
const main = document.getElementById('page-content');
main.innerHTML = `
  <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><form id="filters" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <label class="text-sm font-medium">Patient name<input name="patient" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Search patient"></label>
    <label class="text-sm font-medium">Department<select name="dept_id" id="filter-dept" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">All departments</option></select></label>
    <label class="text-sm font-medium">Doctor<select name="doctor_id" id="filter-doctor" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">All doctors</option></select></label>
    <label class="text-sm font-medium">Status<select name="status" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">All statuses</option><option>Scheduled</option><option>Completed</option><option>Cancelled</option></select></label>
    <label class="text-sm font-medium">From<input name="from" type="date" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <label class="text-sm font-medium">To<input name="to" type="date" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <div class="flex items-end gap-2"><button class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" type="submit">Search</button><button id="clear-filters" class="rounded-lg border border-slate-300 px-4 py-2" type="button">Clear</button></div>
  </form></section>
  <section class="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm"><div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4"><p id="result-count" class="text-sm text-slate-600">Showing 0 appointments</p><button id="book-button" class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">Book appointment</button></div>
    <div class="overflow-x-auto"><table class="min-w-full text-left text-sm"><thead class="bg-slate-100 text-slate-700"><tr><th class="p-3">Date and time</th><th class="p-3">Patient</th><th class="p-3">Doctor</th><th class="p-3">Department</th><th class="p-3">Status</th><th class="p-3">Reason</th><th class="p-3">Actions</th></tr></thead><tbody id="rows"></tbody></table></div><p id="empty-state" class="hidden p-6 text-center text-slate-500">No records match your search.</p>
  </section>
  <dialog id="appointment-modal" class="w-full max-w-2xl rounded-xl p-0 shadow-xl"><form id="appointment-form" class="p-6" novalidate><div class="mb-5 flex items-center justify-between"><h2 id="modal-title" class="text-xl font-bold">Book appointment</h2><button type="button" data-close class="rounded px-2 py-1 text-slate-500" aria-label="Close">✕</button></div>
    <input name="appointment_id" type="hidden"><div class="grid gap-4 sm:grid-cols-2">
      <label id="patient-wrap" class="text-sm font-medium">Patient<select name="patient_id" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">Choose patient</option></select></label>
      <label id="department-wrap" class="text-sm font-medium">Department<select name="dept_id" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">Choose department</option></select></label>
      <label id="doctor-wrap" class="text-sm font-medium">Doctor<select name="doctor_id" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">Choose doctor</option></select></label>
      <label class="text-sm font-medium">Appointment date<input name="appointment_date" type="date" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    </div>
    <fieldset class="mt-4"><legend class="text-sm font-medium">Available time slots</legend><input name="time_slot" type="hidden" required><p id="slot-help" class="mt-1 text-sm text-slate-500">Choose a doctor and date to see available slots.</p><div id="slot-list" class="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6"></div></fieldset>
    <label class="mt-4 block text-sm font-medium">Reason (optional)<textarea name="reason" maxlength="150" rows="2" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></textarea></label>
    <div class="mt-6 flex justify-end gap-2"><button type="button" data-close class="rounded-lg border border-slate-300 px-4 py-2">Cancel</button><button class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" type="submit">Save appointment</button></div>
  </form></dialog>`;

const filterForm = document.getElementById('filters');
const form = document.getElementById('appointment-form');
const rowsElement = document.getElementById('rows');
let allDoctors = [];
let originalSlot = '';

function fillSelect(select, records, idKey, label) {
  const first = select.options[0];
  select.replaceChildren(first);
  records.forEach((record) => {
    const option = document.createElement('option');
    option.value = record[idKey];
    option.textContent = label(record);
    select.append(option);
  });
}

async function loadLookups() {
  const [patients, departments, doctors] = await Promise.all([api.get('/api/patients'), api.get('/api/departments'), api.get('/api/doctors')]);
  allDoctors = doctors;
  fillSelect(form.elements.patient_id, patients, 'patient_id', (row) => `${row.patient_name} · ${row.phone}`);
  fillSelect(form.elements.dept_id, departments, 'dept_id', (row) => row.dept_name);
  fillSelect(document.getElementById('filter-dept'), departments, 'dept_id', (row) => row.dept_name);
  fillSelect(form.elements.doctor_id, [], 'doctor_id', (row) => row.doctor_name);
  fillSelect(document.getElementById('filter-doctor'), doctors, 'doctor_id', (row) => row.doctor_name);
}

function updateDoctors(select, deptId, selectedId = '') {
  const source = deptId ? allDoctors.filter((doctor) => String(doctor.dept_id) === String(deptId)) : allDoctors;
  fillSelect(select, source, 'doctor_id', (doctor) => doctor.doctor_name);
  if (selectedId) select.value = String(selectedId);
}

function renderRows(records) {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  rowsElement.innerHTML = records.map((item) => {
    const actions = [];
    if (item.status === 'Scheduled') {
      actions.push(`<button class="mr-2 text-green-700 hover:underline" data-status="Completed" data-id="${item.appointment_id}">Complete</button>`);
      actions.push(`<button class="mr-2 text-amber-700 hover:underline" data-status="Cancelled" data-id="${item.appointment_id}">Cancel</button>`);
      actions.push(`<button class="mr-2 text-blue-700 hover:underline" data-reschedule="${item.appointment_id}">Reschedule</button>`);
    } else if (item.status === 'Completed') {
      if (!Number(item.has_prescription)) actions.push(`<a class="mr-2 text-blue-700 hover:underline" href="/pages/prescriptions.html?appointment=${encodeURIComponent(item.appointment_id)}">Add prescription</a>`);
      if (item.bill_id) actions.push(`<a class="mr-2 text-blue-700 hover:underline" href="/pages/bills.html?bill=${encodeURIComponent(item.bill_id)}">View bill</a>`);
    }
    actions.push(`<button class="text-red-700 hover:underline" data-delete="${item.appointment_id}">Delete</button>`);
    const isToday = String(item.appointment_date).slice(0, 10) === today;
    return `<tr class="border-t border-slate-100 hover:bg-slate-50${isToday ? ' is-today' : ''}"><td class="whitespace-nowrap p-3">${escapeHtml(formatDate(item.appointment_date))} ${escapeHtml(formatTime(item.time_slot))}</td><td class="p-3"><div class="font-medium">${escapeHtml(item.patient_name)}</div><div class="text-xs text-slate-500">${escapeHtml(item.patient_phone)}</div></td><td class="p-3">${escapeHtml(item.doctor_name)}<div class="text-xs text-slate-500">${escapeHtml(item.specialization)}</div></td><td class="p-3">${escapeHtml(item.dept_name)}</td><td class="p-3">${statusBadge(item.status)}</td><td class="p-3">${escapeHtml(item.reason || '—')}</td><td class="min-w-56 p-3">${actions.join(' ')}</td></tr>`;
  }).join('');
  document.getElementById('result-count').textContent = `Showing ${records.length} appointments`;
  document.getElementById('empty-state').classList.toggle('hidden', records.length > 0);
}

async function loadAppointments() {
  showTableLoading(rowsElement, 'Loading appointments…');
  try { renderRows(await api.get('/api/appointments', Object.fromEntries(new FormData(filterForm).entries()))); }
  catch (error) { clearTableLoading(rowsElement); toast(error.message, 'error'); }
}

function clearSlots(message = 'Choose a doctor and date to see available slots.') {
  form.elements.time_slot.value = '';
  document.getElementById('slot-list').replaceChildren();
  document.getElementById('slot-help').textContent = message;
}

async function loadSlots() {
  const doctorId = form.elements.doctor_id.value;
  const date = form.elements.appointment_date.value;
  if (!doctorId || !date) { clearSlots(); return; }
  try {
    const result = await api.get(`/api/doctors/${doctorId}/slots`, { date });
    const list = document.getElementById('slot-list');
    list.replaceChildren();
    document.getElementById('slot-help').textContent = 'Select an available time.';
    result.slots.forEach((slot) => {
      const available = slot.available || slot.time === originalSlot;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = slot.time;
      button.disabled = !available;
      button.className = `rounded-lg border px-2 py-2 text-sm ${available ? 'border-blue-300 hover:bg-blue-50' : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'}`;
      if (slot.time === originalSlot) button.classList.add('ring-2', 'ring-blue-600');
      button.addEventListener('click', () => {
        form.elements.time_slot.value = slot.time;
        list.querySelectorAll('button').forEach((entry) => entry.classList.remove('ring-2', 'ring-blue-600'));
        button.classList.add('ring-2', 'ring-blue-600');
      });
      list.append(button);
    });
  } catch (error) { clearSlots(error.message); toast(error.message, 'error'); }
}

function resetAppointmentForm() {
  form.reset(); clearFieldErrors(form); originalSlot = ''; clearSlots();
  form.elements.appointment_date.min = new Date().toISOString().slice(0, 10);
  document.getElementById('modal-title').textContent = 'Book appointment';
  document.getElementById('patient-wrap').classList.remove('hidden');
  document.getElementById('department-wrap').classList.remove('hidden');
  document.getElementById('doctor-wrap').classList.remove('hidden');
  form.elements.patient_id.disabled = false; form.elements.dept_id.disabled = false; form.elements.doctor_id.disabled = false;
  updateDoctors(form.elements.doctor_id, '');
}

async function openBookModal() {
  try { await loadLookups(); resetAppointmentForm(); openModal('appointment-modal'); }
  catch (error) { toast(error.message, 'error'); }
}

async function openReschedule(id) {
  try {
    const item = await api.get(`/api/appointments/${id}`);
    await loadLookups(); resetAppointmentForm();
    form.elements.appointment_id.value = item.appointment_id;
    form.elements.patient_id.value = item.patient_id;
    form.elements.doctor_id.value = item.doctor_id;
    form.elements.dept_id.value = item.dept_id;
    updateDoctors(form.elements.doctor_id, item.dept_id, item.doctor_id);
    form.elements.appointment_date.value = item.appointment_date;
    form.elements.reason.value = item.reason || '';
    originalSlot = formatTime(item.time_slot);
    form.elements.time_slot.value = originalSlot;
    form.elements.patient_id.disabled = true; form.elements.dept_id.disabled = true; form.elements.doctor_id.disabled = true;
    document.getElementById('patient-wrap').classList.add('hidden');
    document.getElementById('department-wrap').classList.add('hidden');
    document.getElementById('doctor-wrap').classList.add('hidden');
    document.getElementById('modal-title').textContent = 'Reschedule appointment';
    await loadSlots(); openModal('appointment-modal');
  } catch (error) { toast(error.message, 'error'); }
}

document.getElementById('book-button').addEventListener('click', openBookModal);
document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => closeModal('appointment-modal')));
filterForm.addEventListener('submit', (event) => { event.preventDefault(); loadAppointments(); });
document.getElementById('clear-filters').addEventListener('click', () => { filterForm.reset(); loadAppointments(); });
form.elements.dept_id.addEventListener('change', () => { updateDoctors(form.elements.doctor_id, form.elements.dept_id.value); clearSlots(); });
form.elements.doctor_id.addEventListener('change', loadSlots);
form.elements.appointment_date.addEventListener('change', loadSlots);

rowsElement.addEventListener('click', async (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const id = button.dataset.id || button.dataset.delete || button.dataset.reschedule;
  if (button.dataset.reschedule) { await openReschedule(id); return; }
  if (button.dataset.status) {
    try { await api.put(`/api/appointments/${id}/status`, { status: button.dataset.status }); toast(`Appointment ${button.dataset.status.toLowerCase()}`); await loadAppointments(); }
    catch (error) { toast(error.message, 'error'); }
  } else if (button.dataset.delete && await confirmDialog('Delete this appointment and its prescription and bill?')) {
    try { await api.del(`/api/appointments/${id}`); toast('Appointment deleted'); await loadAppointments(); }
    catch (error) { toast(error.message, 'error'); }
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault(); clearFieldErrors(form);
  const id = form.elements.appointment_id.value;
  const body = { appointment_date: form.elements.appointment_date.value, time_slot: form.elements.time_slot.value, reason: form.elements.reason.value.trim() };
  if (!id) { body.patient_id = Number(form.elements.patient_id.value); body.doctor_id = Number(form.elements.doctor_id.value); }
  const errors = {};
  if (!body.appointment_date) errors.appointment_date = 'Choose a date';
  if (!body.time_slot) errors.time_slot = 'Choose a time slot';
  if (body.reason.length > 150) errors.reason = 'Maximum 150 characters';
  if (!id && !body.patient_id) errors.patient_id = 'Choose a patient';
  if (!id && !body.doctor_id) errors.doctor_id = 'Choose a doctor';
  if (Object.keys(errors).length) { showFieldErrors(form, errors); return; }
  setFormSaving(form, true);
  try {
    if (id) await api.put(`/api/appointments/${id}`, body); else await api.post('/api/appointments', body);
    closeModal('appointment-modal'); toast(id ? 'Appointment rescheduled' : 'Appointment booked'); await loadAppointments();
  } catch (error) { if (error.details) showFieldErrors(form, error.details); toast(error.message, 'error'); }
  finally { setFormSaving(form, false); }
});

async function init() {
  try {
    await loadLookups();
    const query = new URLSearchParams(window.location.search);
    for (const name of ['patient', 'dept_id', 'doctor_id', 'status', 'from', 'to']) {
      if (query.has(name) && filterForm.elements[name]) filterForm.elements[name].value = query.get(name);
    }
    await loadAppointments();
  }
  catch (error) { toast(error.message, 'error'); }
}
init();
