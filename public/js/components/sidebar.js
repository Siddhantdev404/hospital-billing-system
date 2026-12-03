import { icon } from '../utils.js';

const groups = [
  ['Overview', [['dashboard', 'Dashboard', 'layout-dashboard']]],
  ['Hospital Management', [['patients', 'Patients', 'users-round'], ['doctors', 'Doctors', 'stethoscope'],
    ['departments', 'Departments', 'building-2'], ['medicines', 'Medicines', 'pill']]],
  ['Clinical Operations', [['appointments', 'Appointments', 'calendar-days'], ['prescriptions', 'Prescriptions', 'clipboard-list']]],
  ['Finance & Analytics', [['billing', 'Billing', 'receipt-text'], ['reports', 'Reports', 'chart-no-axes-column-increasing']]]
];
export const pageNames = Object.fromEntries(groups.flatMap(([, links]) => links.map(([key, name]) => [key, name])));

export function sidebar(active, demoMode) {
  return '<a href="#dashboard" class="brand" aria-label="MedAxis dashboard"><img class="brand-mark" src="./assets/medaxis-heart.svg" width="44" height="44" alt="">' +
    '<span class="brand-copy"><strong>Med<span>Axis</span></strong><small>Hospital Appointment<br>&amp; Billing System</small></span></a>' +
    '<nav aria-label="Main navigation">' + groups.map(([label, links]) => '<section class="nav-group"><h2>' + label + '</h2><ul>' +
      links.map(([key, name, symbol]) => '<li><a href="#' + key + '" title="' + name + '"' +
        (active === key ? ' class="active" aria-current="page"' : '') + '>' + icon(symbol) +
        '<span>' + name + '</span></a></li>').join('') + '</ul></section>').join('') + '</nav>' +
    (demoMode ? '<div class="sidebar-footer"><button type="button" id="reset-demo" title="Reset demo data">' + icon('rotate-ccw') +
      '<span>Reset demo data</span></button></div>' : '');
}
