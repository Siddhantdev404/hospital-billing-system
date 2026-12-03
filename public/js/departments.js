import { api } from './api.js';
import { renderNav, toast, confirmDialog, openModal, closeModal, escapeHtml, showFieldErrors, clearFieldErrors, setFormSaving, showTableLoading, clearTableLoading } from './ui.js';

renderNav('departments');
const main = document.getElementById('page-content');
main.innerHTML = `
  <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><form id="filters" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <label class="text-sm font-medium">Name or location<input name="search" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Search departments"></label>
    <label class="text-sm font-medium">Sort by<select name="sort" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="dept_name">Name</option><option value="dept_id">ID</option></select></label>
    <label class="text-sm font-medium">Order<select name="order" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="asc">Ascending</option><option value="desc">Descending</option></select></label>
    <div class="flex items-end gap-2"><button class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" type="submit">Search</button><button id="clear-filters" class="rounded-lg border border-slate-300 px-4 py-2" type="button">Clear</button></div>
  </form></section>
  <section class="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm"><div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4"><p id="result-count" class="text-sm text-slate-600">Showing 0 departments</p><button id="add-record" class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">Add department</button></div>
    <div class="overflow-x-auto"><table class="min-w-full text-left text-sm"><thead class="bg-slate-100 text-slate-700"><tr><th class="p-3">Department</th><th class="p-3">Location</th><th class="p-3">Doctors</th><th class="p-3">Actions</th></tr></thead><tbody id="rows"></tbody></table></div><p id="empty-state" class="hidden p-6 text-center text-slate-500">No records match your search.</p>
  </section>
  <dialog id="record-modal" class="w-full max-w-lg rounded-xl p-0 shadow-xl"><form id="record-form" class="p-6" novalidate><div class="mb-5 flex items-center justify-between"><h2 id="modal-title" class="text-xl font-bold">Add department</h2><button type="button" data-close class="rounded px-2 py-1 text-slate-500" aria-label="Close">✕</button></div>
    <input name="dept_id" type="hidden"><label class="block text-sm font-medium">Department name<input name="dept_name" maxlength="50" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <label class="mt-4 block text-sm font-medium">Location<input name="location" maxlength="50" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <div class="mt-6 flex justify-end gap-2"><button type="button" data-close class="rounded-lg border border-slate-300 px-4 py-2">Cancel</button><button class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" type="submit">Save department</button></div>
  </form></dialog>`;

const filterForm = document.getElementById('filters');
const form = document.getElementById('record-form');
const rowsElement = document.getElementById('rows');

function renderRows(records) {
  rowsElement.innerHTML = records.map((department) => `<tr class="border-t border-slate-100 hover:bg-slate-50"><td class="p-3 font-medium">${escapeHtml(department.dept_name)}</td><td class="p-3">${escapeHtml(department.location || '—')}</td><td class="p-3">${Number(department.doctor_count) || 0}</td><td class="whitespace-nowrap p-3"><button class="mr-2 text-blue-700 hover:underline" data-edit="${department.dept_id}">Edit</button><button class="text-red-700 hover:underline" data-delete="${department.dept_id}">Delete</button></td></tr>`).join('');
  document.getElementById('result-count').textContent = `Showing ${records.length} departments`;
  document.getElementById('empty-state').classList.toggle('hidden', records.length > 0);
}

async function loadDepartments() {
  showTableLoading(rowsElement, 'Loading departments…');
  try { renderRows(await api.get('/api/departments', Object.fromEntries(new FormData(filterForm).entries()))); }
  catch (error) { clearTableLoading(rowsElement); toast(error.message, 'error'); }
}

function resetForm() { form.reset(); clearFieldErrors(form); document.getElementById('modal-title').textContent = 'Add department'; }
document.getElementById('add-record').addEventListener('click', () => { resetForm(); openModal('record-modal'); });
document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => closeModal('record-modal')));
filterForm.addEventListener('submit', (event) => { event.preventDefault(); loadDepartments(); });
document.getElementById('clear-filters').addEventListener('click', () => { filterForm.reset(); loadDepartments(); });

rowsElement.addEventListener('click', async (event) => {
  const editId = event.target.closest('[data-edit]')?.dataset.edit;
  const deleteId = event.target.closest('[data-delete]')?.dataset.delete;
  if (editId) {
    try { const item = await api.get(`/api/departments/${editId}`); resetForm(); form.elements.dept_id.value = item.dept_id; form.elements.dept_name.value = item.dept_name; form.elements.location.value = item.location || ''; document.getElementById('modal-title').textContent = 'Edit department'; openModal('record-modal'); }
    catch (error) { toast(error.message, 'error'); }
  }
  if (deleteId && await confirmDialog('Delete this department?')) {
    try { await api.del(`/api/departments/${deleteId}`); toast('Department deleted'); await loadDepartments(); }
    catch (error) { toast(error.message, 'error'); }
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault(); clearFieldErrors(form);
  const body = { dept_name: form.elements.dept_name.value.trim(), location: form.elements.location.value.trim() };
  const errors = {};
  if (!body.dept_name || body.dept_name.length > 50) errors.dept_name = 'Required; maximum 50 characters';
  if (body.location.length > 50) errors.location = 'Maximum 50 characters';
  if (Object.keys(errors).length) { showFieldErrors(form, errors); return; }
  const id = form.elements.dept_id.value;
  setFormSaving(form, true);
  try { if (id) await api.put(`/api/departments/${id}`, body); else await api.post('/api/departments', body); closeModal('record-modal'); toast(id ? 'Department updated' : 'Department added'); await loadDepartments(); }
  catch (error) { if (error.details) showFieldErrors(form, error.details); toast(error.message, 'error'); }
  finally { setFormSaving(form, false); }
});

loadDepartments();
