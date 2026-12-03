import { config } from './config.js';
import { createLiveApi } from './api.js';
import { destroyCharts } from './components/charts.js';
import { closeModal, confirmAction } from './components/modal.js';
import { pageNames, sidebar } from './components/sidebar.js';
import { errorState } from './components/table.js';
import { appointmentsPage } from './pages/appointments.js';
import { billingPage } from './pages/billing.js';
import { dashboardPage } from './pages/dashboard.js';
import { masterPage } from './pages/masters.js';
import { prescriptionsPage } from './pages/prescriptions.js';
import { reportsPage } from './pages/reports.js';
import { icon, loadMessage, refreshIcons } from './utils.js';

const root = document.querySelector('#main-content');
const layout = document.querySelector('#layout');
const aside = document.querySelector('#sidebar');
const backdrop = document.querySelector('#sidebar-backdrop');
const toggle = document.querySelector('#nav-toggle');
const mobile = matchMedia('(max-width: 900px)');
const renderers = {
  dashboard: dashboardPage, patients: ctx => masterPage(ctx, 'patients'), doctors: ctx => masterPage(ctx, 'doctors'),
  departments: ctx => masterPage(ctx, 'departments'), medicines: ctx => masterPage(ctx, 'medicines'),
  appointments: appointmentsPage, prescriptions: prescriptionsPage, billing: billingPage, reports: reportsPage
};
let navigation = 0;
let api;

function setNavigation(expanded) {
  layout.classList.toggle('mobile-open', mobile.matches && expanded);
  if (!mobile.matches) layout.classList.toggle('nav-collapsed', !expanded);
  aside.inert = mobile.matches && !expanded;
  backdrop.hidden = !mobile.matches || !expanded;
  toggle.setAttribute('aria-expanded', String(expanded));
}

toggle.onclick = () => setNavigation(toggle.getAttribute('aria-expanded') !== 'true');
backdrop.onclick = () => { setNavigation(false); toggle.focus(); };
mobile.addEventListener('change', () => setNavigation(!mobile.matches && !layout.classList.contains('nav-collapsed')));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && layout.classList.contains('mobile-open') && !document.querySelector('#dialog').open) {
    setNavigation(false);
    toggle.focus();
  }
});
setNavigation(!mobile.matches);
document.querySelector('#mode-tag').hidden = !config.demoMode;

function showDate() {
  const date = new Date();
  const node = document.querySelector('#topbar-date');
  node.innerHTML = icon('calendar-days') + '<span class="date-full"></span><span class="date-compact"></span>';
  node.querySelector('.date-full').textContent = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
  }).format(date);
  node.querySelector('.date-compact').textContent = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(date);
}

async function navigate(moveFocus = false) {
  const [candidate, action] = location.hash.slice(1).split('/');
  if (candidate === 'main-content') return;
  const page = Object.hasOwn(renderers, candidate) ? candidate : 'dashboard';
  const current = ++navigation;
  closeModal();
  destroyCharts(root);
  root.onclick = null;
  if (mobile.matches) setNavigation(false);
  aside.innerHTML = sidebar(page, config.demoMode);
  aside.onclick = event => {
    const link = event.target.closest('a[href]');
    if (!mobile.matches || link?.hash !== location.hash) return;
    setNavigation(false);
    toggle.focus();
  };
  aside.querySelector('#reset-demo')?.addEventListener('click', () => confirmAction({
    title: 'Reset demo data', message: 'Restore the original fictional data? Changes made in this browser will be lost.',
    label: 'Reset demo data', danger: true, submit: () => api.reset(), success: 'Demo data reset.', after: () => navigate(true)
  }));
  document.querySelector('#topbar-title').textContent = pageNames[page];
  document.title = pageNames[page] + ' | MedAxis';
  if (moveFocus) {
    window.scrollTo(0, 0);
    root.focus({ preventScroll: true });
  }
  showDate();
  refreshIcons();
  try {
    await renderers[page]({ root, api, action, isActive: () => current === navigation });
    refreshIcons();
  } catch (error) {
    if (current !== navigation) return;
    root.innerHTML = '<section class="panel">' + errorState(loadMessage(error)) + '</section>';
    root.querySelector('[data-retry]').onclick = () => navigate();
    refreshIcons();
  }
}

try {
  api = config.demoMode ? (await import('./mock-api.js')).createMockApi() : createLiveApi(config);
  window.addEventListener('hashchange', () => navigate(true));
  navigate();
} catch (error) {
  root.innerHTML = '<section class="panel">' + errorState(loadMessage(error)) + '</section>';
  root.querySelector('[data-retry]').onclick = () => location.reload();
  refreshIcons();
}
