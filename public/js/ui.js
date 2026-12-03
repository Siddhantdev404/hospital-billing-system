const navigation = [
  { id: 'dashboard', label: 'Dashboard', href: '/index.html' },
  { id: 'patients', label: 'Patients', href: '/pages/patients.html' },
  { id: 'doctors', label: 'Doctors', href: '/pages/doctors.html' },
  { id: 'departments', label: 'Departments', href: '/pages/departments.html' },
  { id: 'medicines', label: 'Medicines', href: '/pages/medicines.html' },
  { id: 'appointments', label: 'Appointments', href: '/pages/appointments.html' },
  { id: 'prescriptions', label: 'Prescriptions', href: '/pages/prescriptions.html' },
  { id: 'bills', label: 'Bills', href: '/pages/bills.html' },
  { id: 'reports', label: 'Reports', href: '/pages/reports.html' }
];

export function escapeHtml(value) {
  const element = document.createElement('span');
  element.textContent = value == null ? '' : String(value);
  return element.innerHTML;
}

export function renderNav(activePage) {
  const container = document.getElementById('nav-container');
  if (!container) return;
  const links = navigation.map((item) => {
    const active = item.id === activePage;
    return `<a href="${escapeHtml(item.href)}" class="block rounded-lg px-3 py-2 text-sm font-medium ${active ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-slate-100'}"${active ? ' aria-current="page"' : ''}>${escapeHtml(item.label)}</a>`;
  }).join('');
  container.innerHTML = `<nav class="border-b border-slate-200 bg-white" aria-label="Main navigation">
    <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
      <a class="text-lg font-bold text-blue-800" href="/index.html">Hospital Billing</a>
      <button id="nav-menu-button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm md:hidden" type="button" aria-expanded="false" aria-controls="nav-links">Menu</button>
      <div id="nav-links" class="hidden w-full gap-1 md:flex md:w-auto md:flex-wrap">${links}</div>
    </div>
  </nav>`;
  const button = container.querySelector('#nav-menu-button');
  const navLinks = container.querySelector('#nav-links');
  button?.addEventListener('click', () => {
    const expanded = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!expanded));
    navLinks?.classList.toggle('hidden', expanded);
    navLinks?.classList.toggle('flex', !expanded);
  });
}

export function toast(message, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'fixed right-4 top-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2';
    container.setAttribute('aria-live', 'polite');
    document.body.append(container);
  }
  const item = document.createElement('div');
  item.className = `rounded-lg px-4 py-3 text-sm text-white shadow-lg ${type === 'error' ? 'bg-red-700' : 'bg-emerald-700'}`;
  item.textContent = message == null ? '' : String(message);
  container.append(item);
  window.setTimeout(() => item.remove(), 4000);
}

export function confirmDialog(message) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'app-confirm-dialog rounded-xl p-0 shadow-2xl';
    const panel = document.createElement('div');
    panel.className = 'w-[min(28rem,calc(100vw-2rem))] p-6';
    const text = document.createElement('p');
    text.className = 'mb-6 text-slate-800';
    text.textContent = message == null ? '' : String(message);
    const actions = document.createElement('div');
    actions.className = 'flex justify-end gap-3';
    const cancel = document.createElement('button');
    cancel.className = 'rounded-lg border border-slate-300 px-4 py-2';
    cancel.type = 'button';
    cancel.textContent = 'Cancel';
    const remove = document.createElement('button');
    remove.className = 'rounded-lg bg-red-700 px-4 py-2 text-white';
    remove.type = 'button';
    remove.textContent = 'Delete';
    actions.append(cancel, remove);
    panel.append(text, actions);
    dialog.append(panel);
    document.body.append(dialog);
    let settled = false;
    const finish = (answer) => {
      if (settled) return;
      settled = true;
      dialog.close();
      dialog.remove();
      resolve(answer);
    };
    cancel.addEventListener('click', () => finish(false));
    remove.addEventListener('click', () => finish(true));
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); finish(false); });
    dialog.addEventListener('click', (event) => { if (event.target === dialog) finish(false); });
    dialog.showModal();
  });
}

export function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  if (modal instanceof HTMLDialogElement) {
    if (!modal.open) modal.showModal();
  } else modal.hidden = false;
  window.requestAnimationFrame(() => {
    modal.querySelector('input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled)')?.focus();
  });
}

export function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  if (modal instanceof HTMLDialogElement) modal.close();
  else modal.hidden = true;
}

export function setFormSaving(form, saving) {
  const button = form.querySelector('[type="submit"]');
  if (!button) return;
  if (saving) {
    if (!button.dataset.idleLabel) button.dataset.idleLabel = button.textContent;
    button.disabled = true;
    button.textContent = 'Saving…';
    form.setAttribute('aria-busy', 'true');
  } else {
    button.disabled = false;
    button.textContent = button.dataset.idleLabel || button.textContent;
    form.removeAttribute('aria-busy');
  }
}

export function showTableLoading(tbody, message = 'Loading records…') {
  if (!tbody) return;
  const columnCount = tbody.closest('table')?.querySelectorAll('thead th').length || 1;
  tbody.innerHTML = `<tr><td colspan="${columnCount}" class="p-8 text-center text-slate-500"><span class="spinner mx-auto mb-3" role="status" aria-label="Loading"></span>${escapeHtml(message)}</td></tr>`;
}

export function clearTableLoading(tbody) {
  if (tbody) tbody.replaceChildren();
}

export function formatDate(value) {
  if (!value) return '';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
}

export function formatTime(value) {
  return value ? String(value).slice(0, 5) : '';
}

export function formatMoney(value) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value) || 0);
}

export function statusBadge(status) {
  const colors = { Scheduled: 'bg-blue-100 text-blue-800', Completed: 'bg-green-100 text-green-800', Cancelled: 'bg-gray-100 text-gray-700' };
  const style = colors[status] || 'bg-slate-100 text-slate-700';
  return `<span class="inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${style}">${escapeHtml(status)}</span>`;
}

export function paymentBadge(status) {
  const colors = { Pending: 'bg-amber-100 text-amber-900', Paid: 'bg-green-100 text-green-800' };
  const style = colors[status] || 'bg-slate-100 text-slate-700';
  return `<span class="inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${style}">${escapeHtml(status)}</span>`;
}

export function debounce(fn, ms = 250) {
  let timer;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), ms);
  };
}

export function clearFieldErrors(formElement) {
  formElement?.querySelectorAll('[data-field-error]').forEach((element) => element.remove());
  formElement?.querySelectorAll('[aria-invalid="true"]').forEach((element) => element.removeAttribute('aria-invalid'));
}

export function showFieldErrors(formElement, details = {}) {
  clearFieldErrors(formElement);
  if (!formElement || !details) return;
  Object.entries(details).forEach(([name, message]) => {
    const input = [...formElement.querySelectorAll('[name]')].find((element) => element.name === name);
    if (!input) return;
    input.setAttribute('aria-invalid', 'true');
    let error = [...formElement.querySelectorAll('[data-field-error]')].find((element) => element.dataset.fieldError === name);
    if (!error) {
      error = document.createElement('p');
      error.dataset.fieldError = name;
      error.className = 'mt-1 text-sm text-red-700';
      input.insertAdjacentElement('afterend', error);
    }
    error.textContent = String(message);
  });
}
