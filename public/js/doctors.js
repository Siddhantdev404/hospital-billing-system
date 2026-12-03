import { api } from './api.js';
import { renderNav, toast, confirmDialog, openModal, closeModal, formatDate, formatMoney, escapeHtml, showFieldErrors, clearFieldErrors, setFormSaving, showTableLoading, clearTableLoading } from './ui.js';

renderNav('doctors');

const main = document.getElementById('page-content');
main.innerHTML = `
  <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><form id="filters" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <label class="text-sm font-medium">Doctor name<input name="search" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Search names"></label>
    <label class="text-sm font-medium">Specialization<input name="specialization" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Search specialization"></label>
    <label class="text-sm font-medium">Department<select id="filter-dept" name="dept_id" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">All departments</option></select></label>
    <label class="text-sm font-medium">Minimum fee<input name="min_fee" type="number" min="0" step="0.01" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <label class="text-sm font-medium">Maximum fee<input name="max_fee" type="number" min="0" step="0.01" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <label class="text-sm font-medium">Sort by<select name="sort" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="doctor_name">Name</option><option value="consultation_fee">Consultation fee</option><option value="joining_date">Joining date</option><option value="doctor_id">ID</option></select></label>
    <label class="text-sm font-medium">Order<select name="order" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="asc">Ascending</option><option value="desc">Descending</option></select></label>
    <div class="flex items-end gap-2"><button class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" type="submit">Search</button><button id="clear-filters" class="rounded-lg border border-slate-300 px-4 py-2" type="button">Clear</button></div>
  </form></section>
  <section class="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm"><div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4"><p id="result-count" class="text-sm text-slate-600">Showing 0 doctors</p><button id="add-record" class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">Add doctor</button></div>
    <div class="overflow-x-auto"><table class="min-w-full text-left text-sm"><thead class="bg-slate-100 text-slate-700"><tr><th class="p-3">Name</th><th class="p-3">Specialization</th><th class="p-3">Phone</th><th class="p-3">Email</th><th class="p-3">Department</th><th class="p-3">Fee</th><th class="p-3">Joined</th><th class="p-3">Actions</th></tr></thead><tbody id="rows"></tbody></table></div><p id="empty-state" class="hidden p-6 text-center text-slate-500">No records match your search.</p>
  </section>
  <dialog id="record-modal" class="w-full max-w-2xl rounded-xl p-0 shadow-xl"><form id="record-form" class="p-6" novalidate><div class="mb-5 flex items-center justify-between"><h2 id="modal-title" class="text-xl font-bold">Add doctor</h2><button type="button" data-close class="rounded px-2 py-1 text-slate-500" aria-label="Close">✕</button></div>
    <input name="doctor_id" type="hidden"><div class="grid gap-4 sm:grid-cols-2">
      <label class="text-sm font-medium">Doctor name<input name="doctor_name" maxlength="60" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
      <label class="text-sm font-medium">Specialization<input name="specialization" maxlength="60" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
      <label class="text-sm font-medium">Phone<input name="phone" type="tel" maxlength="15" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
      <label class="text-sm font-medium">Email<input name="email" type="email" maxlength="80" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
      <label class="text-sm font-medium">Department<select name="dept_id" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">Choose a department</option></select></label>
      <label class="text-sm font-medium">Consultation fee<input name="consultation_fee" type="number" min="0.01" max="99999.99" step="0.01" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
      <label class="text-sm font-medium">Joining date<input name="joining_date" type="date" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    </div><div class="mt-6 flex justify-end gap-2"><button type="button" data-close class="rounded-lg border border-slate-300 px-4 py-2">Cancel</button><button class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" type="submit">Save doctor</button></div>
  </form></dialog>`;

const filterForm = document.getElementById('filters');
const form = document.getElementById('record-form');
const rowsElement = document.getElementById('rows');
let departments = [];

function renderDepartments() {
  const options = departments.map((dept) => `<option value="${dept.dept_id}">${escapeHtml(dept.dept_name)}</option>`).join('');
  document.getElementById('filter-dept').insertAdjacentHTML('beforeend', options);
  form.elements.dept_id.insertAdjacentHTML('beforeend', options);
}

function renderRows(records) {
  rowsElement.innerHTML = records.map((doctor) => `<tr class="border-t border-slate-100 hover:bg-slate-50">
    <td class="p-3 font-medium">${escapeHtml(doctor.doctor_name)}</td><td class="p-3">${escapeHtml(doctor.specialization)}</td>
    <td class="p-3">${escapeHtml(doctor.phone)}</td><td class="p-3">${escapeHtml(doctor.email || '—')}</td><td class="p-3">${escapeHtml(doctor.dept_name)}</td>
    <td class="whitespace-nowrap p-3">${escapeHtml(formatMoney(doctor.consultation_fee))}</td><td class="whitespace-nowrap p-3">${escapeHtml(formatDate(doctor.joining_date)) || '—'}</td>
    <td class="whitespace-nowrap p-3"><button class="mr-2 text-blue-700 hover:underline" data-edit="${doctor.doctor_id}">Edit</button><button class="text-red-700 hover:underline" data-delete="${doctor.doctor_id}">Delete</button></td></tr>`).join('');
  document.getElementById('result-count').textContent = `Showing ${records.length} doctors`;
  document.getElementById('empty-state').classList.toggle('hidden', records.length > 0);
}

async function loadDoctors() {
  showTableLoading(rowsElement, 'Loading doctors…');
  try { renderRows(await api.get('/api/doctors', Object.fromEntries(new FormData(filterForm).entries()))); }
  catch (error) { clearTableLoading(rowsElement); toast(error.message, 'error'); }
}

function doctorValidation(body) {
  const errors = {};
  if (!body.doctor_name || body.doctor_name.length > 60) errors.doctor_name = 'Required; maximum 60 characters';
  if (!body.specialization || body.specialization.length > 60) errors.specialization = 'Required; maximum 60 characters';
  if (!/^\d{10,15}$/.test(body.phone)) errors.phone = 'Enter 10 to 15 digits';
  if (body.email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email) || body.email.length > 80)) errors.email = 'Enter a valid email address (maximum 80 characters)';
  if (!body.dept_id) errors.dept_id = 'Choose a department';
  const fee = Number(body.consultation_fee);
  if (!Number.isFinite(fee) || fee <= 0 || fee > 99999.99) errors.consultation_fee = 'Enter a fee greater than 0 and at most 99999.99';
  if (body.joining_date && !isRealDate(body.joining_date)) errors.joining_date = 'Enter a valid date';
  return errors;
}

function isRealDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function resetForm() { form.reset(); clearFieldErrors(form); document.getElementById('modal-title').textContent = 'Add doctor'; }
document.getElementById('add-record').addEventListener('click', () => { resetForm(); openModal('record-modal'); });
document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => closeModal('record-modal')));
filterForm.addEventListener('submit', (event) => { event.preventDefault(); loadDoctors(); });
document.getElementById('clear-filters').addEventListener('click', () => { filterForm.reset(); loadDoctors(); });

rowsElement.addEventListener('click', async (event) => {
  const editId = event.target.closest('[data-edit]')?.dataset.edit;
  const deleteId = event.target.closest('[data-delete]')?.dataset.delete;
  if (editId) {
    try { const doctor = await api.get(`/api/doctors/${editId}`); resetForm(); Object.entries(doctor).forEach(([key, value]) => { if (form.elements[key]) form.elements[key].value = value ?? ''; }); document.getElementById('modal-title').textContent = 'Edit doctor'; openModal('record-modal'); }
    catch (error) { toast(error.message, 'error'); }
  }
  if (deleteId && await confirmDialog('Delete this doctor?')) {
    try { await api.del(`/api/doctors/${deleteId}`); toast('Doctor deleted'); await loadDoctors(); }
    catch (error) { toast(error.message, 'error'); }
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault(); clearFieldErrors(form);
  const body = { doctor_name: form.elements.doctor_name.value.trim(), specialization: form.elements.specialization.value.trim(), phone: form.elements.phone.value.trim(), email: form.elements.email.value.trim(), dept_id: form.elements.dept_id.value, consultation_fee: form.elements.consultation_fee.value, joining_date: form.elements.joining_date.value };
  const errors = doctorValidation(body);
  if (Object.keys(errors).length) { showFieldErrors(form, errors); return; }
  body.dept_id = Number(body.dept_id); body.consultation_fee = Number(body.consultation_fee); body.email ||= null; body.joining_date ||= null;
  const id = form.elements.doctor_id.value;
  setFormSaving(form, true);
  try { if (id) await api.put(`/api/doctors/${id}`, body); else await api.post('/api/doctors', body); closeModal('record-modal'); toast(id ? 'Doctor updated' : 'Doctor added'); await loadDoctors(); }
  catch (error) { if (error.details) showFieldErrors(form, error.details); toast(error.message, 'error'); }
  finally { setFormSaving(form, false); }
});

async function init() {
  try { departments = await api.get('/api/departments'); renderDepartments(); await loadDoctors(); }
  catch (error) { toast(error.message, 'error'); }
}
init();
