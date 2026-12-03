import { api } from './api.js';
import { renderNav, toast, confirmDialog, openModal, closeModal, formatDate, formatMoney, paymentBadge, escapeHtml, setFormSaving, showTableLoading, clearTableLoading } from './ui.js';

renderNav('bills');
const main = document.getElementById('page-content');
main.innerHTML = `
  <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><form id="filters" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <label class="text-sm font-medium">Payment status<select name="payment_status" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">All statuses</option><option>Pending</option><option>Paid</option></select></label>
    <label class="text-sm font-medium">Payment mode<select name="payment_mode" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">All modes</option><option>Cash</option><option>Card</option><option>UPI</option></select></label>
    <label class="text-sm font-medium">Patient<input name="patient" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Search patient"></label>
    <label class="text-sm font-medium">From<input name="from" type="date" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <label class="text-sm font-medium">To<input name="to" type="date" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <label class="text-sm font-medium">Minimum amount<input name="min_amount" type="number" min="0" step="0.01" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <label class="text-sm font-medium">Maximum amount<input name="max_amount" type="number" min="0" step="0.01" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></label>
    <div class="flex items-end gap-2"><button class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" type="submit">Search</button><button id="clear-filters" class="rounded-lg border border-slate-300 px-4 py-2" type="button">Clear</button></div>
  </form></section>
  <section class="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm"><div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4"><div><p id="result-count" class="text-sm text-slate-600">Showing 0 bills</p><p id="summary-total" class="mt-1 font-semibold">Total amount: ₹0.00</p></div></div>
    <div class="overflow-x-auto"><table class="min-w-full text-left text-sm"><thead class="bg-slate-100 text-slate-700"><tr><th class="p-3">Bill</th><th class="p-3">Patient</th><th class="p-3">Doctor</th><th class="p-3">Appointment</th><th class="p-3">Total</th><th class="p-3">Payment</th><th class="p-3">Mode</th><th class="p-3">Actions</th></tr></thead><tbody id="rows"></tbody></table></div><p id="empty-state" class="hidden p-6 text-center text-slate-500">No records match your search.</p>
  </section>
  <dialog id="view-modal" class="w-full max-w-2xl rounded-xl p-0 shadow-xl"><div class="p-6"><div class="mb-5 flex items-center justify-between"><h2 class="text-xl font-bold">Bill details</h2><button type="button" data-close-view class="rounded px-2 py-1 text-slate-500" aria-label="Close">✕</button></div><div id="bill-receipt"><p class="receipt-brand">Hospital Appointment and Billing System</p><div id="view-content"></div></div><div class="no-print mt-6 flex justify-end gap-2"><button id="print-bill" type="button" class="rounded-lg border border-blue-300 px-4 py-2 font-semibold text-blue-800">Print bill</button><button type="button" data-close-view class="rounded-lg border border-slate-300 px-4 py-2">Close</button></div></div></dialog>
  <dialog id="pay-modal" class="w-full max-w-md rounded-xl p-0 shadow-xl"><form id="pay-form" class="p-6"><div class="mb-5 flex items-center justify-between"><h2 class="text-xl font-bold">Mark bill as paid</h2><button type="button" data-close-pay class="rounded px-2 py-1 text-slate-500" aria-label="Close">✕</button></div><input name="bill_id" type="hidden"><label class="block text-sm font-medium">Payment mode<select name="payment_mode" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">Choose mode</option><option>Cash</option><option>Card</option><option>UPI</option></select></label><div class="mt-6 flex justify-end gap-2"><button type="button" data-close-pay class="rounded-lg border border-slate-300 px-4 py-2">Cancel</button><button class="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" type="submit">Confirm payment</button></div></form></dialog>`;

const filterForm = document.getElementById('filters');
const rowsElement = document.getElementById('rows');
const payForm = document.getElementById('pay-form');

function renderRows(records) {
  rowsElement.innerHTML = records.map((bill) => `<tr class="border-t border-slate-100 hover:bg-slate-50"><td class="p-3">#${Number(bill.bill_id)}</td><td class="p-3 font-medium">${escapeHtml(bill.patient_name)}</td><td class="p-3">${escapeHtml(bill.doctor_name)}</td><td class="whitespace-nowrap p-3">${escapeHtml(formatDate(bill.appointment_date))}</td><td class="whitespace-nowrap p-3 font-semibold">${escapeHtml(formatMoney(bill.total_amount))}</td><td class="p-3">${paymentBadge(bill.payment_status)}</td><td class="p-3">${escapeHtml(bill.payment_mode || '—')}</td><td class="whitespace-nowrap p-3"><button class="mr-2 text-blue-700 hover:underline" data-view="${bill.bill_id}">View</button>${bill.payment_status === 'Pending' ? `<button class="mr-2 text-emerald-700 hover:underline" data-pay="${bill.bill_id}">Mark as paid</button>` : ''}<button class="text-red-700 hover:underline" data-delete="${bill.bill_id}">Delete</button></td></tr>`).join('');
  document.getElementById('result-count').textContent = `Showing ${records.length} bills`;
  document.getElementById('summary-total').textContent = `Total amount: ${formatMoney(records.reduce((sum, bill) => sum + Number(bill.total_amount || 0), 0))}`;
  document.getElementById('empty-state').classList.toggle('hidden', records.length > 0);
}

async function loadBills() {
  showTableLoading(rowsElement, 'Loading bills…');
  try { renderRows(await api.get('/api/bills', Object.fromEntries(new FormData(filterForm).entries()))); }
  catch (error) { clearTableLoading(rowsElement); toast(error.message, 'error'); }
}

async function viewBill(id) {
  try {
    const bill = await api.get(`/api/bills/${id}`);
    const items = bill.items.length ? bill.items.map((item) => `<tr class="border-t"><td class="p-2">${escapeHtml(item.medicine_name)}</td><td class="p-2">${Number(item.quantity)}</td><td class="p-2">${escapeHtml(formatMoney(item.unit_price))}</td><td class="p-2">${escapeHtml(formatMoney(item.line_total))}</td></tr>`).join('') : '<tr><td colspan="4" class="p-3 text-slate-500">No prescription items.</td></tr>';
    document.getElementById('view-content').innerHTML = `<div class="mb-4 grid gap-2 text-sm sm:grid-cols-2"><p><strong>Bill:</strong> #${Number(bill.bill_id)}</p><p><strong>Patient:</strong> ${escapeHtml(bill.patient_name)}</p><p><strong>Doctor:</strong> ${escapeHtml(bill.doctor_name)}</p><p><strong>Bill date:</strong> ${escapeHtml(formatDate(bill.bill_date))}</p><p><strong>Consultation:</strong> ${escapeHtml(formatMoney(bill.consultation_charge))}</p><p><strong>Medicine charge:</strong> ${escapeHtml(formatMoney(bill.medicine_charge))}</p><p><strong>Status:</strong> ${paymentBadge(bill.payment_status)}</p><p><strong>Mode:</strong> ${escapeHtml(bill.payment_mode || '—')}</p></div><div class="overflow-x-auto"><table class="min-w-full text-left text-sm"><thead class="bg-slate-100"><tr><th class="p-2">Medicine</th><th class="p-2">Qty</th><th class="p-2">Unit price</th><th class="p-2">Line total</th></tr></thead><tbody>${items}</tbody></table></div><p class="mt-4 text-right text-lg font-bold">Total: ${escapeHtml(formatMoney(bill.total_amount))}</p>`;
    openModal('view-modal');
  } catch (error) { toast(error.message, 'error'); }
}

document.querySelectorAll('[data-close-view]').forEach((button) => button.addEventListener('click', () => closeModal('view-modal')));
document.querySelectorAll('[data-close-pay]').forEach((button) => button.addEventListener('click', () => closeModal('pay-modal')));
document.getElementById('print-bill').addEventListener('click', () => {
  document.body.classList.add('printing-bill');
  window.addEventListener('afterprint', () => document.body.classList.remove('printing-bill'), { once: true });
  window.print();
});
filterForm.addEventListener('submit', (event) => { event.preventDefault(); loadBills(); });
document.getElementById('clear-filters').addEventListener('click', () => { filterForm.reset(); loadBills(); });

rowsElement.addEventListener('click', async (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.view) await viewBill(button.dataset.view);
  if (button.dataset.pay) { payForm.reset(); payForm.elements.bill_id.value = button.dataset.pay; openModal('pay-modal'); }
  if (button.dataset.delete && await confirmDialog('Delete this bill?')) {
    try { await api.del(`/api/bills/${button.dataset.delete}`); toast('Bill deleted'); await loadBills(); }
    catch (error) { toast(error.message, 'error'); }
  }
});

payForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const id = payForm.elements.bill_id.value;
  const mode = payForm.elements.payment_mode.value;
  if (!['Cash', 'Card', 'UPI'].includes(mode)) { toast('Choose Cash, Card or UPI', 'error'); return; }
  setFormSaving(payForm, true);
  try { await api.put(`/api/bills/${id}/pay`, { payment_mode: mode }); closeModal('pay-modal'); toast('Bill marked as paid'); await loadBills(); }
  catch (error) { toast(error.message, 'error'); }
  finally { setFormSaving(payForm, false); }
});

async function init() {
  const query = new URLSearchParams(window.location.search);
  for (const name of ['payment_status', 'payment_mode', 'patient', 'from', 'to', 'min_amount', 'max_amount']) {
    if (query.has(name) && filterForm.elements[name]) filterForm.elements[name].value = query.get(name);
  }
  await loadBills();
  const billId = query.get('bill');
  if (billId) await viewBill(billId);
}
init();
