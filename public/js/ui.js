const navigation = [
  { id: 'dashboard', label: 'Dashboard', href: '/index.html', icon: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>' },
  { id: 'patients', label: 'Patients', href: '/pages/patients.html', icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 8v6m3-3h-6"/>' },
  { id: 'doctors', label: 'Doctors', href: '/pages/doctors.html', icon: '<path d="M8 3v3m8-3v3"/><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 11h16m-8 3v5m-2-2h4"/>' },
  { id: 'departments', label: 'Departments', href: '/pages/departments.html', icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 21V9h6v12M9 12h.01M9 15h.01M9 18h.01m6-6h.01m-.01 3h.01m-.01 3h.01"/>' },
  { id: 'medicines', label: 'Medicines', href: '/pages/medicines.html', icon: '<path d="m10.5 20.5 10-10a4.95 4.95 0 0 0-7-7l-10 10a4.95 4.95 0 0 0 7 7Z"/><path d="m8.5 8.5 7 7"/>' },
  { id: 'appointments', label: 'Appointments', href: '/pages/appointments.html', icon: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18m-12 4h.01M12 15h.01M15 15h.01"/>' },
  { id: 'prescriptions', label: 'Prescriptions', href: '/pages/prescriptions.html', icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6m-11 5h6m-6 4h6"/>' },
  { id: 'bills', label: 'Bills', href: '/pages/bills.html', icon: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M8 9h8m-8 4h8m-8 4h5"/>' },
  { id: 'reports', label: 'Reports', href: '/pages/reports.html', icon: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-5 5"/>' }
];

const heartPulse = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/><path d="M3.5 12h4l2-3 3 6 2-3h5"/></svg>';

export function escapeHtml(value) {
  const element = document.createElement('span');
  element.textContent = value == null ? '' : String(value);
  return element.innerHTML;
}

export function renderNav(activePage) {
  const container = document.getElementById('nav-container');
  if (!container) return;
  document.body.classList.add('medaxis-shell');
  const links = navigation.map((item) => {
    const active = item.id === activePage;
    return `<a href="${escapeHtml(item.href)}" class="sidebar-link${active ? ' is-active' : ''}"${active ? ' aria-current="page"' : ''} title="${escapeHtml(item.label)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${item.icon}</svg><span>${escapeHtml(item.label)}</span></a>`;
  }).join('');
  container.innerHTML = `<aside id="app-sidebar" class="app-sidebar" aria-label="Primary">
    <a class="brand-lockup" href="/index.html" aria-label="MedAxis dashboard">
      <span class="brand-mark">${heartPulse}</span>
      <span class="brand-copy"><strong>MedAxis</strong><small>Hospital Appointment<br>&amp; Billing System</small></span>
    </a>
    <p class="sidebar-section-label">Workspace</p>
    <nav class="sidebar-links" aria-label="Main navigation">${links}</nav>
    <div class="sidebar-note"><span class="sidebar-note-mark">${heartPulse}</span><span><strong>Care, in sync.</strong><small>One workspace for your team</small></span></div>
  </aside>
  <button id="sidebar-scrim" class="sidebar-scrim" type="button" aria-label="Close navigation" tabindex="-1"></button>
  <div class="app-topbar">
    <button id="nav-menu-button" class="sidebar-toggle" type="button" aria-expanded="false" aria-controls="app-sidebar" aria-label="Open navigation"><span></span><span></span><span></span></button>
    <div class="topbar-context"><span class="topbar-kicker">MEDAXIS WORKSPACE</span><span>Hospital Appointment &amp; Billing System</span></div>
    <div class="topbar-profile" aria-label="MedAxis workspace"><span class="topbar-avatar">M</span><span><strong>Care team</strong><small>Administrator</small></span></div>
  </div>`;
  const button = container.querySelector('#nav-menu-button');
  const sidebar = container.querySelector('#app-sidebar');
  const scrim = container.querySelector('#sidebar-scrim');
  const mobile = window.matchMedia('(max-width: 900px)');

  function syncSidebar() {
    if (mobile.matches) {
      const open = document.body.classList.contains('sidebar-open');
      sidebar.inert = !open;
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    } else {
      const expanded = !document.body.classList.contains('sidebar-collapsed');
      sidebar.inert = false;
      button.setAttribute('aria-expanded', String(expanded));
      button.setAttribute('aria-label', expanded ? 'Collapse navigation' : 'Expand navigation');
    }
  }

  const setMobileOpen = (open) => {
    if (!open && sidebar.contains(document.activeElement)) button.focus();
    document.body.classList.toggle('sidebar-open', open);
    syncSidebar();
    if (open) sidebar.querySelector('[aria-current="page"]')?.focus();
  };
  const closeMobile = () => {
    if (document.body.classList.contains('sidebar-open')) setMobileOpen(false);
  };

  button.addEventListener('click', () => {
    if (mobile.matches) {
      setMobileOpen(!document.body.classList.contains('sidebar-open'));
    } else {
      document.body.classList.toggle('sidebar-collapsed');
      syncSidebar();
    }
  });
  scrim.addEventListener('click', closeMobile);
  sidebar.querySelectorAll('.sidebar-link').forEach((link) => link.addEventListener('click', closeMobile));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMobile();
  });
  mobile.addEventListener('change', () => {
    document.body.classList.remove('sidebar-collapsed');
    closeMobile();
    syncSidebar();
  });
  syncSidebar();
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
  item.className = `toast-message ${type === 'error' ? 'toast-error' : 'toast-success'}`;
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
