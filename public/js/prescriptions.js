import { api } from './api.js';
import { renderNav, toast, confirmDialog, openModal, closeModal, formatDate, formatMoney, escapeHtml, showFieldErrors, clearFieldErrors, setFormSaving, showTableLoading, clearTableLoading } from './ui.js';

renderNav('prescriptions');
const main = document.getElementById('page-content');
main.innerHTML = `
  <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><form id="filters" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <label class="text-sm font-medium">Patient name<input name="patient" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Search patient"></label>
    <label class="text-sm font-medium">Issued from<input name="from" type="date" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <label class="text-sm font-medium">Issued to<input name="to" type="date" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <div class="flex items-end gap-2"><button class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" type="submit">Search</button><button id="clear-filters" class="rounded-lg border border-slate-300 px-4 py-2" type="button">Clear</button></div>
  </form></section>
  <section class="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm"><div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4"><p id="result-count" class="text-sm text-slate-600">Showing 0 prescriptions</p><button id="add-record" class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">New prescription</button></div>
    <div class="overflow-x-auto"><table class="min-w-full text-left text-sm"><thead class="bg-slate-100 text-slate-700"><tr><th class="p-3">Patient</th><th class="p-3">Doctor</th><th class="p-3">Date</th><th class="p-3">Diagnosis</th><th class="p-3">Items</th><th class="p-3">Items total</th><th class="p-3">Actions</th></tr></thead><tbody id="rows"></tbody></table></div><p id="empty-state" class="hidden p-6 text-center text-slate-500">No records match your search.</p>
  </section>
  <dialog id="prescription-modal" class="w-full max-w-3xl rounded-xl p-0 shadow-xl"><form id="prescription-form" class="p-6" novalidate><div class="mb-5 flex items-center justify-between"><h2 id="modal-title" class="text-xl font-bold">New prescription</h2><button type="button" data-close-form class="rounded px-2 py-1 text-slate-500" aria-label="Close">✕</button></div>
    <input name="prescription_id" type="hidden"><div id="form-error" class="mb-3 text-sm text-red-700" role="alert"></div>
    <label class="block text-sm font-medium">Completed appointment without a prescription<select name="appointment_id" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">Choose appointment</option></select></label>
    <label class="mt-4 block text-sm font-medium">Diagnosis<input name="diagnosis" maxlength="150" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <div class="mt-5 flex items-center justify-between"><h3 class="font-semibold">Medicines</h3><button id="add-item" type="button" class="rounded-lg border border-blue-300 px-3 py-2 text-sm text-blue-700">Add medicine</button></div>
    <div id="item-list" class="mt-3 space-y-3"></div><p class="mt-3 text-right font-semibold">Prescription total: <span id="grand-total">₹0.00</span></p>
    <div class="mt-6 flex justify-end gap-2"><button type="button" data-close-form class="rounded-lg border border-slate-300 px-4 py-2">Cancel</button><button class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" type="submit">Save prescription</button></div>
  </form></dialog>
  <dialog id="view-modal" class="w-full max-w-2xl rounded-xl p-0 shadow-xl"><div class="p-6"><div class="mb-5 flex items-center justify-between"><h2 class="text-xl font-bold">Prescription details</h2><button type="button" data-close-view class="rounded px-2 py-1 text-slate-500" aria-label="Close">✕</button></div><div id="view-content"></div><div class="mt-6 flex justify-end"><button type="button" data-close-view class="rounded-lg border border-slate-300 px-4 py-2">Close</button></div></div></dialog>`;

const filterForm = document.getElementById('filters');
const form = document.getElementById('prescription-form');
const rowsElement = document.getElementById('rows');
const itemList = document.getElementById('item-list');
let medicines = [];
let completedAppointments = [];

function renderRows(records) {
  rowsElement.innerHTML = records.map((item) => `<tr class="border-t border-slate-100 hover:bg-slate-50"><td class="p-3 font-medium">${escapeHtml(item.patient_name)}</td><td class="p-3">${escapeHtml(item.doctor_name)}</td><td class="whitespace-nowrap p-3">${escapeHtml(formatDate(item.appointment_date))}</td><td class="p-3">${escapeHtml(item.diagnosis)}</td><td class="p-3">${Number(item.item_count) || 0}</td><td class="whitespace-nowrap p-3">${escapeHtml(formatMoney(item.items_total))}</td><td class="whitespace-nowrap p-3"><button class="mr-2 text-blue-700 hover:underline" data-view="${item.prescription_id}">View</button><button class="mr-2 text-blue-700 hover:underline" data-edit="${item.prescription_id}">Edit</button><button class="text-red-700 hover:underline" data-delete="${item.prescription_id}">Delete</button></td></tr>`).join('');
  document.getElementById('result-count').textContent = `Showing ${records.length} prescriptions`;
  document.getElementById('empty-state').classList.toggle('hidden', records.length > 0);
}

async function loadPrescriptions() {
  showTableLoading(rowsElement, 'Loading prescriptions…');
  try { renderRows(await api.get('/api/prescriptions', Object.fromEntries(new FormData(filterForm).entries()))); }
  catch (error) { clearTableLoading(rowsElement); toast(error.message, 'error'); }
}

function fillAppointmentOptions(selected = '') {
  const select = form.elements.appointment_id;
  const first = select.options[0]; select.replaceChildren(first);
  completedAppointments.forEach((appointment) => {
    const option = document.createElement('option'); option.value = appointment.appointment_id;
    option.textContent = `#${appointment.appointment_id} · ${appointment.patient_name} · ${formatDate(appointment.appointment_date)} · ${appointment.doctor_name}`;
    select.append(option);
  });
  if (selected) select.value = String(selected);
}

function addMedicineRow(item = {}) {
  const row = document.createElement('div');
  row.className = 'medicine-row grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-6';
  const options = medicines.map((medicine) => `<option value="${medicine.medicine_id}"${Number(item.medicine_id) === Number(medicine.medicine_id) ? ' selected' : ''}>${escapeHtml(medicine.medicine_name)} · ${escapeHtml(formatMoney(medicine.unit_price))}</option>`).join('');
  row.innerHTML = `<label class="text-xs font-medium sm:col-span-2">Medicine<select name="medicine_id" required class="mt-1 w-full rounded border border-slate-300 px-2 py-2"><option value="">Choose medicine</option>${options}</select></label>
    <label class="text-xs font-medium">Quantity<input name="quantity" type="number" min="1" step="1" value="${escapeHtml(item.quantity ?? 1)}" required class="mt-1 w-full rounded border border-slate-300 px-2 py-2"></label>
    <label class="text-xs font-medium">Dosage<input name="dosage" maxlength="40" value="${escapeHtml(item.dosage || '')}" class="mt-1 w-full rounded border border-slate-300 px-2 py-2"></label>
    <label class="text-xs font-medium">Days<input name="days" type="number" min="1" step="1" value="${escapeHtml(item.days ?? '')}" class="mt-1 w-full rounded border border-slate-300 px-2 py-2"></label>
    <div class="flex items-end justify-between gap-2"><span class="line-total pb-2 text-xs font-semibold">₹0.00</span><button type="button" class="remove-item mb-1 rounded px-2 py-1 text-red-700" aria-label="Remove medicine">Remove</button></div>`;
  row.addEventListener('input', updateTotals);
  row.addEventListener('change', updateTotals);
  row.querySelector('.remove-item').addEventListener('click', () => { row.remove(); updateTotals(); });
  itemList.append(row); updateTotals();
}

function updateTotals() {
  let grand = 0;
  itemList.querySelectorAll('.medicine-row').forEach((row) => {
    const medicine = medicines.find((entry) => String(entry.medicine_id) === row.querySelector('[name="medicine_id"]').value);
    const quantity = Number(row.querySelector('[name="quantity"]').value) || 0;
    const amount = medicine ? Number(medicine.unit_price) * quantity : 0;
    grand += amount;
    row.querySelector('.line-total').textContent = formatMoney(amount);
  });
  document.getElementById('grand-total').textContent = formatMoney(grand);
}

function resetForm() {
  form.reset(); clearFieldErrors(form); itemList.replaceChildren();
  form.elements.appointment_id.disabled = false;
  document.getElementById('form-error').textContent = '';
  document.getElementById('modal-title').textContent = 'New prescription';
  fillAppointmentOptions(); addMedicineRow();
}

async function prepareForm() {
  const [appointments, list] = await Promise.all([
    api.get('/api/appointments', { status: 'Completed', has_prescription: 0 }),
    api.get('/api/medicines')
  ]);
  completedAppointments = appointments; medicines = list;
}

function gatherItems() {
  return [...itemList.querySelectorAll('.medicine-row')].map((row) => ({
    medicine_id: Number(row.querySelector('[name="medicine_id"]').value),
    quantity: Number(row.querySelector('[name="quantity"]').value),
    dosage: row.querySelector('[name="dosage"]').value.trim() || null,
    days: row.querySelector('[name="days"]').value ? Number(row.querySelector('[name="days"]').value) : null
  }));
}

async function openNewPrescription(selectedAppointment = '') {
  try {
    await prepareForm(); resetForm(); fillAppointmentOptions(selectedAppointment);
    openModal('prescription-modal');
  } catch (error) { toast(error.message, 'error'); }
}

async function viewPrescription(id) {
  try {
    const item = await api.get(`/api/prescriptions/${id}`);
    const items = item.items.map((medicine) => `<tr class="border-t"><td class="p-2">${escapeHtml(medicine.medicine_name)}</td><td class="p-2">${Number(medicine.quantity)}</td><td class="p-2">${escapeHtml(medicine.dosage || '—')}</td><td class="p-2">${escapeHtml(medicine.days ?? '—')}</td><td class="p-2">${escapeHtml(formatMoney(medicine.line_total))}</td></tr>`).join('');
    document.getElementById('view-content').innerHTML = `<p class="mb-2 text-sm text-slate-600">${escapeHtml(item.patient_name)} · ${escapeHtml(item.doctor_name)} · ${escapeHtml(formatDate(item.appointment_date))}</p><p class="mb-4"><strong>Diagnosis:</strong> ${escapeHtml(item.diagnosis)}</p><div class="overflow-x-auto"><table class="min-w-full text-left text-sm"><thead class="bg-slate-100"><tr><th class="p-2">Medicine</th><th class="p-2">Qty</th><th class="p-2">Dosage</th><th class="p-2">Days</th><th class="p-2">Line total</th></tr></thead><tbody>${items}</tbody></table></div><p class="mt-3 text-right font-semibold">Items total: ${escapeHtml(formatMoney(item.items_total))}</p>`;
    openModal('view-modal');
  } catch (error) { toast(error.message, 'error'); }
}

async function editPrescription(id) {
  try {
    const item = await api.get(`/api/prescriptions/${id}`);
    await prepareForm(); resetForm();
    form.elements.prescription_id.value = item.prescription_id;
    form.elements.appointment_id.value = item.appointment_id;
    form.elements.diagnosis.value = item.diagnosis;
    form.elements.appointment_id.disabled = true;
    itemList.replaceChildren(); item.items.forEach(addMedicineRow);
    document.getElementById('modal-title').textContent = 'Edit prescription';
    openModal('prescription-modal');
  } catch (error) { toast(error.message, 'error'); }
}

document.getElementById('add-record').addEventListener('click', () => openNewPrescription());
document.getElementById('add-item').addEventListener('click', () => addMedicineRow());
document.querySelectorAll('[data-close-form]').forEach((button) => button.addEventListener('click', () => closeModal('prescription-modal')));
document.querySelectorAll('[data-close-view]').forEach((button) => button.addEventListener('click', () => closeModal('view-modal')));
filterForm.addEventListener('submit', (event) => { event.preventDefault(); loadPrescriptions(); });
document.getElementById('clear-filters').addEventListener('click', () => { filterForm.reset(); loadPrescriptions(); });

rowsElement.addEventListener('click', async (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.view) await viewPrescription(button.dataset.view);
  if (button.dataset.edit) await editPrescription(button.dataset.edit);
  if (button.dataset.delete && await confirmDialog('Delete this prescription?')) {
    try { await api.del(`/api/prescriptions/${button.dataset.delete}`); toast('Prescription deleted'); await loadPrescriptions(); }
    catch (error) { toast(error.message, 'error'); }
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault(); clearFieldErrors(form);
  const id = form.elements.prescription_id.value;
  const items = gatherItems();
  const errors = {};
  if (!form.elements.diagnosis.value.trim()) errors.diagnosis = 'Diagnosis is required';
  if (!id && !form.elements.appointment_id.value) errors.appointment_id = 'Choose a completed appointment';
  if (!items.length) errors.items = 'Add at least one medicine';
  items.forEach((item, index) => { if (!item.medicine_id) errors.items = `Choose a medicine for row ${index + 1}`; if (!Number.isInteger(item.quantity) || item.quantity <= 0) errors.items = `Enter a positive whole quantity for row ${index + 1}`; });
  const medicineIds = items.map((item) => item.medicine_id).filter(Boolean);
  if (new Set(medicineIds).size !== medicineIds.length) errors.items = 'A medicine can appear only once';
  if (Object.keys(errors).length) { showFieldErrors(form, errors); return; }
  const body = { diagnosis: form.elements.diagnosis.value.trim(), items };
  if (!id) body.appointment_id = Number(form.elements.appointment_id.value);
  setFormSaving(form, true);
  try {
    if (id) await api.put(`/api/prescriptions/${id}`, body); else await api.post('/api/prescriptions', body);
    closeModal('prescription-modal'); toast(id ? 'Prescription updated' : 'Prescription created'); await loadPrescriptions();
  } catch (error) {
    if (error.details) { document.getElementById('form-error').textContent = Object.values(error.details).join(' '); showFieldErrors(form, error.details); }
    toast(error.message, 'error');
  } finally { setFormSaving(form, false); }
});

async function init() {
  await loadPrescriptions();
  const appointmentId = new URLSearchParams(window.location.search).get('appointment');
  if (appointmentId) await openNewPrescription(appointmentId);
}
init();
