import { escapeHTML, icon, number, show } from '../utils.js';

export function emptyState({ title = 'No records found', message = 'Try changing or resetting your filters.', symbol = 'inbox', button = '' } = {}) {
  return '<div class="empty-state"><span class="state-icon">' + icon(symbol) + '</span><h3>' + show(title) + '</h3><p>' + show(message) + '</p>' + button + '</div>';
}

export const errorState = message => emptyState({
  title: 'Unable to load data', message, symbol: 'triangle-alert',
  button: '<button type="button" class="button secondary" data-retry>' + icon('rotate-cw') + ' Try again</button>'
});

export function skeleton(rows = 5) {
  return '<div class="skeleton-rows" aria-busy="true" aria-label="Loading records">' + '<div><span></span><span></span><span></span></div>'.repeat(rows) + '</div>';
}

export function dataTable(columns, rows, { label, sort, order } = {}) {
  const header = columns.map(column => {
    const current = column.key === sort;
    const sortAttr = current ? ' aria-sort="' + (order === 'asc' ? 'ascending' : 'descending') + '"' : '';
    return '<th scope="col"' + sortAttr + '>' + (column.sortable ?
      '<button class="sort-button" type="button" data-sort="' + escapeHTML(column.key) + '">' + show(column.label) +
      icon(current ? order === 'asc' ? 'arrow-up' : 'arrow-down' : 'chevrons-up-down') + '</button>' : show(column.label)) + '</th>';
  }).join('');
  return '<div class="table-scroll" tabindex="0" role="region" aria-label="' + escapeHTML(label || 'Data table') + '"><table><thead><tr>' +
    header + '</tr></thead><tbody>' + rows.map(row => '<tr>' + columns.map(column => '<td>' +
      (column.render ? column.render(row) : show(row[column.key])) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
}

export function pagination(page, total, pageSize) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const start = total ? (page - 1) * pageSize + 1 : 0;
  const last = Math.min(total, page * pageSize);
  return '<div class="table-footer"><span>Showing ' + number(start) + '–' + number(last) + ' of ' + number(total) +
    '</span><div class="flex items-center gap-2"><button type="button" class="button icon-button secondary" data-page="' +
    (page - 1) + '" aria-label="Previous page"' + (page <= 1 ? ' disabled' : '') + '>' + icon('chevron-left') +
    '</button><span>Page ' + page + ' of ' + pages + '</span><button type="button" class="button icon-button secondary" data-page="' +
    (page + 1) + '" aria-label="Next page"' + (page >= pages ? ' disabled' : '') + '>' + icon('chevron-right') + '</button></div></div>';
}

export const rowButton = (action, label, symbol, id, tone = '') => '<button type="button" class="button icon-button row-action ' + tone +
  '" data-action="' + escapeHTML(action) + '" data-id="' + escapeHTML(id) + '" title="' + escapeHTML(label) + '" aria-label="' +
  escapeHTML(label) + '">' + icon(symbol) + '</button>';
