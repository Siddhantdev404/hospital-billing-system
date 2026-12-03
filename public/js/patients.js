import { api } from './api.js';
import { renderNav, toast, confirmDialog, openModal, closeModal, formatDate, escapeHtml, showFieldErrors, clearFieldErrors, setFormSaving, showTableLoading, clearTableLoading } from './ui.js';

renderNav('patients');

const main = document.getElementById('page-content');
main.innerHTML = `
  <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <form id="filters" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="search">
      <label class="text-sm font-medium">Name or phone<input name="search" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Search patients"></label>
      <label class="text-sm font-medium">Gender<select name="gender" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">All genders</option><option>Male</option><option>Female</option><option>Other</option></select></label>
      <label class="text-sm font-medium">Blood group<select name="blood_group" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">All groups</option>${['A+','A-','B+','B-','AB+','AB-','O+','O-'].map((v) => `<option value="${v}">${v}</option>`).join('')}</select></label>
      <label class="text-sm font-medium">Registered from<input name="from" type="date" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
      <label class="text-sm font-medium">Registered to<input name="to" type="date" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
      <label class="text-sm font-medium">Sort by<select name="sort" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="patient_name">Name</option><option value="registered_on">Registration date</option><option value="dob">Date of birth</option><option value="patient_id">ID</option></select></label>
      <label class="text-sm font-medium">Order<select name="order" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="asc">Ascending</option><option value="desc">Descending</option></select></label>
      <div class="flex items-end gap-2"><button class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" type="submit">Search</button><button id="clear-filters" class="rounded-lg border border-slate-300 px-4 py-2" type="button">Clear</button></div>
    </form>
  </section>
  <section class="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm">
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4"><p id="result-count" class="text-sm text-slate-600">Showing 0 patients</p><button id="add-record" class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">Add patient</button></div>
    <div class="overflow-x-auto"><table class="min-w-full text-left text-sm"><thead class="bg-slate-100 text-slate-700"><tr><th class="p-3">Name</th><th class="p-3">Gender</th><th class="p-3">Date of birth</th><th class="p-3">Phone</th><th class="p-3">Address</th><th class="p-3">Blood group</th><th class="p-3">Registered</th><th class="p-3">Actions</th></tr></thead><tbody id="rows"></tbody></table></div>
    <p id="empty-state" class="hidden p-6 text-center text-slate-500">No records match your search.</p>
  </section>
  <dialog id="record-modal" class="w-full max-w-xl rounded-xl p-0 shadow-xl"><form id="record-form" class="p-6" novalidate><div class="mb-5 flex items-center justify-between"><h2 id="modal-title" class="text-xl font-bold">Add patient</h2><button type="button" data-close class="rounded px-2 py-1 text-slate-500" aria-label="Close">✕</button></div>
    <input name="patient_id" type="hidden">
    <div class="grid gap-4 sm:grid-cols-2">
      <label class="text-sm font-medium">Patient name<input name="patient_name" maxlength="60" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
      <label class="text-sm font-medium">Gender<select name="gender" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">Choose</option><option>Male</option><option>Female</option><option>Other</option></select></label>
      <label class="text-sm font-medium">Date of birth<input name="dob" type="date" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
      <label class="text-sm font-medium">Phone<input name="phone" type="tel" maxlength="15" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
      <label class="text-sm font-medium">Address<input name="address" maxlength="120" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
      <label class="text-sm font-medium">Blood group<select name="blood_group" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">Not specified</option>${['A+','A-','B+','B-','AB+','AB-','O+','O-'].map((v) => `<option value="${v}">${v}</option>`).join('')}</select></label>
    </div>
    <div class="mt-6 flex justify-end gap-2"><button type="button" data-close class="rounded-lg border border-slate-300 px-4 py-2">Cancel</button><button class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" type="submit">Save patient</button></div>
  </form></dialog>`;

const filterForm = document.getElementById('filters');
const form = document.getElementById('record-form');
const rowsElement = document.getElementById('rows');

function ageFromDob(value) {
  const dob = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return '';
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  if (today.getMonth() < dob.getMonth() || (today.getMonth() === dob.getMonth() && today.getDate() < dob.getDate())) age -= 1;
  return `${age} years`;
}

function isRealDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function renderRows(records) {
  rowsElement.innerHTML = records.map((patient) => `<tr class="border-t border-slate-100 hover:bg-slate-50">
    <td class="p-3 font-medium">${escapeHtml(patient.patient_name)}</td><td class="p-3">${escapeHtml(patient.gender)}</td>
    <td class="p-3">${escapeHtml(formatDate(patient.dob))} <span class="text-slate-500">(${escapeHtml(ageFromDob(patient.dob))})</span></td>
    <td class="p-3">${escapeHtml(patient.phone)}</td><td class="p-3">${escapeHtml(patient.address || '—')}</td>
    <td class="p-3">${escapeHtml(patient.blood_group || '—')}</td><td class="p-3">${escapeHtml(formatDate(patient.registered_on))}</td>
    <td class="whitespace-nowrap p-3"><button class="mr-2 text-blue-700 hover:underline" data-edit="${patient.patient_id}">Edit</button><button class="text-red-700 hover:underline" data-delete="${patient.patient_id}">Delete</button></td></tr>`).join('');
  document.getElementById('result-count').textContent = `Showing ${records.length} patients`;
  document.getElementById('empty-state').classList.toggle('hidden', records.length > 0);
}

async function loadPatients() {
  const params = Object.fromEntries(new FormData(filterForm).entries());
  showTableLoading(rowsElement, 'Loading patients…');
  try { renderRows(await api.get('/api/patients', params)); }
  catch (error) { clearTableLoading(rowsElement); toast(error.message, 'error'); }
}

function patientValidation(body) {
  const errors = {};
  if (!body.patient_name || body.patient_name.length > 60) errors.patient_name = 'Required; maximum 60 characters';
  if (!['Male', 'Female', 'Other'].includes(body.gender)) errors.gender = 'Choose Male, Female or Other';
  if (!isRealDate(body.dob)) errors.dob = 'Enter a valid date';
  else if (body.dob > new Date().toISOString().slice(0, 10)) errors.dob = 'Date of birth cannot be in the future';
  if (!/^\d{10,15}$/.test(body.phone)) errors.phone = 'Enter 10 to 15 digits';
  if (body.address.length > 120) errors.address = 'Maximum 120 characters';
  if (body.blood_group && !['A+','A-','B+','B-','AB+','AB-','O+','O-'].includes(body.blood_group)) errors.blood_group = 'Choose a valid blood group';
  return errors;
}

function resetForm() {
  form.reset();
  clearFieldErrors(form);
  document.getElementById('modal-title').textContent = 'Add patient';
}

document.getElementById('add-record').addEventListener('click', () => { resetForm(); openModal('record-modal'); });
document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => closeModal('record-modal')));
filterForm.addEventListener('submit', (event) => { event.preventDefault(); loadPatients(); });
document.getElementById('clear-filters').addEventListener('click', () => { filterForm.reset(); loadPatients(); });

rowsElement.addEventListener('click', async (event) => {
  const editId = event.target.closest('[data-edit]')?.dataset.edit;
  const deleteId = event.target.closest('[data-delete]')?.dataset.delete;
  if (editId) {
    try {
      const patient = await api.get(`/api/patients/${editId}`);
      resetForm();
      Object.entries(patient).forEach(([key, value]) => { if (form.elements[key]) form.elements[key].value = value ?? ''; });
      document.getElementById('modal-title').textContent = 'Edit patient';
      openModal('record-modal');
    } catch (error) { toast(error.message, 'error'); }
  }
  if (deleteId && await confirmDialog('Delete this patient?')) {
    try { await api.del(`/api/patients/${deleteId}`); toast('Patient deleted'); await loadPatients(); }
    catch (error) { toast(error.message, 'error'); }
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearFieldErrors(form);
  const body = {
    patient_name: form.elements.patient_name.value.trim(), gender: form.elements.gender.value,
    dob: form.elements.dob.value, phone: form.elements.phone.value.trim(),
    address: form.elements.address.value.trim(), blood_group: form.elements.blood_group.value
  };
  const errors = patientValidation(body);
  if (Object.keys(errors).length) { showFieldErrors(form, errors); return; }
  const id = form.elements.patient_id.value;
  setFormSaving(form, true);
  try {
    if (id) await api.put(`/api/patients/${id}`, body); else await api.post('/api/patients', body);
    closeModal('record-modal'); toast(id ? 'Patient updated' : 'Patient added'); await loadPatients();
  } catch (error) {
    if (error.details) showFieldErrors(form, error.details);
    toast(error.message, 'error');
  } finally { setFormSaving(form, false); }
});

loadPatients();
