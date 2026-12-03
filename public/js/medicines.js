import { api } from './api.js';
import { renderNav, toast, confirmDialog, openModal, closeModal, formatMoney, escapeHtml, showFieldErrors, clearFieldErrors, setFormSaving, showTableLoading, clearTableLoading } from './ui.js';

renderNav('medicines');
const main = document.getElementById('page-content');
main.innerHTML = `
  <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><form id="filters" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <label class="text-sm font-medium">Medicine name<input name="search" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Search medicines"></label>
    <label class="text-sm font-medium">Minimum price<input name="min_price" type="number" min="0" step="0.01" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <label class="text-sm font-medium">Maximum price<input name="max_price" type="number" min="0" step="0.01" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <label class="text-sm font-medium">Sort by<select name="sort" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="medicine_name">Name</option><option value="unit_price">Unit price</option></select></label>
    <label class="text-sm font-medium">Order<select name="order" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="asc">Ascending</option><option value="desc">Descending</option></select></label>
    <div class="flex items-end gap-2"><button class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" type="submit">Search</button><button id="clear-filters" class="rounded-lg border border-slate-300 px-4 py-2" type="button">Clear</button></div>
  </form></section>
  <section class="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm"><div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4"><p id="result-count" class="text-sm text-slate-600">Showing 0 medicines</p><button id="add-record" class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">Add medicine</button></div>
    <div class="overflow-x-auto"><table class="min-w-full text-left text-sm"><thead class="bg-slate-100 text-slate-700"><tr><th class="p-3">Medicine</th><th class="p-3">Unit price</th><th class="p-3">Actions</th></tr></thead><tbody id="rows"></tbody></table></div><p id="empty-state" class="hidden p-6 text-center text-slate-500">No records match your search.</p>
  </section>
  <dialog id="record-modal" class="w-full max-w-lg rounded-xl p-0 shadow-xl"><form id="record-form" class="p-6" novalidate><div class="mb-5 flex items-center justify-between"><h2 id="modal-title" class="text-xl font-bold">Add medicine</h2><button type="button" data-close class="rounded px-2 py-1 text-slate-500" aria-label="Close">✕</button></div>
    <input name="medicine_id" type="hidden"><label class="block text-sm font-medium">Medicine name<input name="medicine_name" maxlength="60" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <label class="mt-4 block text-sm font-medium">Unit price<input name="unit_price" type="number" min="0" max="99999.99" step="0.01" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <div class="mt-6 flex justify-end gap-2"><button type="button" data-close class="rounded-lg border border-slate-300 px-4 py-2">Cancel</button><button class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" type="submit">Save medicine</button></div>
  </form></dialog>`;

const filterForm = document.getElementById('filters');
const form = document.getElementById('record-form');
const rowsElement = document.getElementById('rows');

function renderRows(records) {
  rowsElement.innerHTML = records.map((medicine) => `<tr class="border-t border-slate-100 hover:bg-slate-50"><td class="p-3 font-medium">${escapeHtml(medicine.medicine_name)}</td><td class="p-3">${escapeHtml(formatMoney(medicine.unit_price))}</td><td class="whitespace-nowrap p-3"><button class="mr-2 text-blue-700 hover:underline" data-edit="${medicine.medicine_id}">Edit</button><button class="text-red-700 hover:underline" data-delete="${medicine.medicine_id}">Delete</button></td></tr>`).join('');
  document.getElementById('result-count').textContent = `Showing ${records.length} medicines`;
  document.getElementById('empty-state').classList.toggle('hidden', records.length > 0);
}

async function loadMedicines() {
  showTableLoading(rowsElement, 'Loading medicines…');
  try { renderRows(await api.get('/api/medicines', Object.fromEntries(new FormData(filterForm).entries()))); }
  catch (error) { clearTableLoading(rowsElement); toast(error.message, 'error'); }
}

function resetForm() { form.reset(); clearFieldErrors(form); document.getElementById('modal-title').textContent = 'Add medicine'; }
document.getElementById('add-record').addEventListener('click', () => { resetForm(); openModal('record-modal'); });
document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => closeModal('record-modal')));
filterForm.addEventListener('submit', (event) => { event.preventDefault(); loadMedicines(); });
document.getElementById('clear-filters').addEventListener('click', () => { filterForm.reset(); loadMedicines(); });

rowsElement.addEventListener('click', async (event) => {
  const editId = event.target.closest('[data-edit]')?.dataset.edit;
  const deleteId = event.target.closest('[data-delete]')?.dataset.delete;
  if (editId) {
    try { const item = await api.get(`/api/medicines/${editId}`); resetForm(); form.elements.medicine_id.value = item.medicine_id; form.elements.medicine_name.value = item.medicine_name; form.elements.unit_price.value = item.unit_price; document.getElementById('modal-title').textContent = 'Edit medicine'; openModal('record-modal'); }
    catch (error) { toast(error.message, 'error'); }
  }
  if (deleteId && await confirmDialog('Delete this medicine?')) {
    try { await api.del(`/api/medicines/${deleteId}`); toast('Medicine deleted'); await loadMedicines(); }
    catch (error) { toast(error.message, 'error'); }
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault(); clearFieldErrors(form);
  const body = { medicine_name: form.elements.medicine_name.value.trim(), unit_price: Number(form.elements.unit_price.value) };
  const errors = {};
  if (!body.medicine_name || body.medicine_name.length > 60) errors.medicine_name = 'Required; maximum 60 characters';
  if (!form.elements.unit_price.value || !Number.isFinite(body.unit_price) || body.unit_price < 0 || body.unit_price > 99999.99) errors.unit_price = 'Enter a price from 0 to 99999.99';
  if (Object.keys(errors).length) { showFieldErrors(form, errors); return; }
  const id = form.elements.medicine_id.value;
  setFormSaving(form, true);
  try { if (id) await api.put(`/api/medicines/${id}`, body); else await api.post('/api/medicines', body); closeModal('record-modal'); toast(id ? 'Medicine updated' : 'Medicine added'); await loadMedicines(); }
  catch (error) { if (error.details) showFieldErrors(form, error.details); toast(error.message, 'error'); }
  finally { setFormSaving(form, false); }
});

loadMedicines();
