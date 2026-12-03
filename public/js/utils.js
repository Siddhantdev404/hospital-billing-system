const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const currencyFormat = new Intl.NumberFormat('en-IN', { currency: 'INR', style: 'currency' });
const numberFormat = new Intl.NumberFormat('en-IN');

export const genders = ['Male', 'Female', 'Other'];
export const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const appointmentStatuses = ['Scheduled', 'Completed', 'Cancelled'];
export const paymentStatuses = ['Pending', 'Paid'];
export const paymentModes = ['Cash', 'Card', 'UPI'];

export function escapeHTML(value = '') {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

export const show = value => escapeHTML(value === null || value === undefined || value === '' ? '—' : value);
export const currency = value => value === null || value === undefined || value === '' ? '—' : currencyFormat.format(Number(value));
export const number = value => value === null || value === undefined || value === '' ? '—' : numberFormat.format(Number(value));
const initials = value => String(value || '').replace(/^Dr\.\s*/i, '').trim().split(/\s+/).slice(0, 2).map(word => word[0] || '').join('').toUpperCase();
export const sameId = (left, right) => left !== null && left !== undefined && right !== null && right !== undefined && String(left) === String(right);
export const localDate = (date = new Date()) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
export function dateOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localDate(date);
}
export const dateOnly = value => String(value ?? '').slice(0, 10);
export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(dateOnly(value) + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? '—' : dateFormat.format(date);
}
export function formatTime(value) {
  if (!value) return '—';
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(value);
  if (!match) return show(value);
  const hours = Number(match[1]);
  return (hours % 12 || 12) + ':' + match[2] + (match[3] && match[3] !== '00' ? ':' + match[3] : '') + (hours < 12 ? ' AM' : ' PM');
}
export const icon = name => '<i data-lucide="' + name + '" aria-hidden="true"></i>';
export const refreshIcons = () => globalThis.lucide?.createIcons({ attrs: { 'stroke-width': 1.75 } });
export function badge(value) {
  const tones = { Scheduled: 'blue', Completed: 'green', Cancelled: 'red', Pending: 'amber', Paid: 'green' };
  return '<span class="badge ' + (tones[value] || 'neutral') + '"><span></span>' + show(value) + '</span>';
}
export function person(name, secondary = '') {
  return '<span class="person"><span aria-hidden="true" class="avatar">' + show(initials(name)) +
    '</span><span><strong>' + show(name) + '</strong>' + (secondary ? '<small>' + show(secondary) + '</small>' : '') + '</span></span>';
}
const option = (value, label = value) => ({ value, label });
export const optionsOf = values => values.map(value => option(value));
export const recordOptions = (rows, key, label) => rows.map(row => option(row[key], typeof label === 'function' ? label(row) : row[label]));
export const queryValues = form => Object.fromEntries([...new FormData(form)].filter(([, value]) => String(value).trim() !== '').map(([key, value]) => [key, String(value).trim()]));

export function validateRanges(filters) {
  for (const [minimum, maximum, message] of [
    ['date_from', 'date_to', 'The end date must be on or after the start date.'],
    ['min_fee', 'max_fee', 'The maximum fee must be at least the minimum fee.'],
    ['min_price', 'max_price', 'The maximum price must be at least the minimum price.'],
    ['min_amount', 'max_amount', 'The maximum amount must be at least the minimum amount.']
  ]) {
    if (!filters[minimum] || !filters[maximum]) continue;
    const ordered = minimum === 'date_from' ? filters[minimum] <= filters[maximum] : Number(filters[minimum]) <= Number(filters[maximum]);
    if (!ordered) throw new Error(message);
  }
}

export function loadMessage(error) {
  return error?.message || 'Something went wrong. Try again.';
}

export function downloadCSV(filename, columns, rows) {
  const quote = value => {
    let cell = String(value ?? '');
    if (typeof value === 'string' && /^[\s]*[=+\-@\t\r\n]/.test(cell)) cell = "'" + cell;
    return '"' + cell.replaceAll('"', '""') + '"';
  };
  const lines = [columns.map(column => quote(column.label)).join(',')];
  for (const row of rows) lines.push(columns.map(column => quote(row[column.key])).join(','));
  const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function printDocument(title, content) {
  document.querySelector('#print-sheet').innerHTML = '<div class="print-brand"><strong><img src="./assets/medaxis-heart.svg" alt="">MedAxis</strong><span>Hospital Appointment &amp; Billing System</span><small>Connected Care. Simplified Management.</small></div><h1>' +
    show(title) + '</h1>' + content;
  window.print();
}
