import { config } from '../config.js';
import { actionModal, confirmAction, detailList, openModal } from '../components/modal.js';
import { bindComboboxes, fieldHTML, formFields, readFields } from '../components/forms.js';
import { dataTable, emptyState, errorState, pagination, rowButton, skeleton } from '../components/table.js';
import { icon, loadMessage, number, queryValues, refreshIcons, show, validateRanges } from '../utils.js';
import { toast } from '../components/toast.js';

export function pageHeading(title, description, actions = '') {
  return '<section class="page-heading"><div><h1>' + show(title) + '</h1><p>' + show(description) + '</p></div>' +
    (actions ? '<div class="heading-actions">' + actions + '</div>' : '') + '</section>';
}

const addButton = label => label ? '<button type="button" class="button primary" data-create>' + icon('square-pen') + ' ' + show(label) + '</button>' : '';

export async function recordsPage(ctx, definition) {
  const { root, api, isActive } = ctx;
  const { resource, key, title, description, singular, createLabel, columns, sortDefault = key } = definition;
  const orderDefault = definition.orderDefault || 'desc';
  let listData;
  let lookups = {};
  let filters = {};
  let order = orderDefault;
  let sort = sortDefault;
  let page = 1;
  let requestId = 0;
  let initialAction = ctx.action;
  let opening = false;

  const refresh = async () => {
    if (!isActive()) return;
    if (definition.refreshFiltersOnMutation) await start();
    else await load();
  };

  function tableActions(row) {
    if (definition.actions) return definition.actions(row);
    return [['view', 'View details', 'eye'], ['edit', 'Edit ' + singular.toLowerCase(), 'pencil'], ['delete', 'Delete ' + singular.toLowerCase(), 'trash-2', 'destructive']];
  }

  function renderResults() {
    if (!isActive()) return;
    const area = root.querySelector('[data-results]');
    const actions = {
      label: 'Actions', key: 'actions', render: row => '<div class="row-actions">' + tableActions(row).map(([action, label, symbol, tone]) =>
        rowButton(action, label, symbol, row[key], tone)).join('') + '</div>'
    };
    root.querySelector('[data-count]').textContent = number(listData.total) + (listData.total === 1 ? ' record' : ' records');
    area.innerHTML = listData.rows.length ? dataTable([...columns, actions], listData.rows, { label: title, sort, order }) +
      pagination(page, listData.total, config.pageSize) : emptyState(Object.keys(filters).length ? {} : {
      title: 'No ' + title.toLowerCase() + ' yet',
      message: createLabel ? 'Add a record to get started.' : definition.emptyMessage,
      button: addButton(createLabel)
    });
    refreshIcons();
  }

  async function load() {
    const current = ++requestId;
    const area = root.querySelector('[data-results]');
    area.innerHTML = skeleton();
    try {
      const result = await api.list(resource, { ...filters, page, limit: config.pageSize, sort_by: sort, sort_order: order });
      if (!isActive() || current !== requestId) return;
      listData = result;
      if (!result.rows.length && page > 1) {
        page = Math.max(1, Math.min(page - 1, Math.ceil(result.total / config.pageSize)));
        return load();
      }
      renderResults();
    } catch (error) {
      if (!isActive() || current !== requestId) return;
      root.querySelector('[data-count]').textContent = '';
      area.innerHTML = errorState(loadMessage(error));
      refreshIcons();
    }
  }

  async function open(action, id) {
    if (opening) return;
    opening = true;
    let row = listData?.rows.find(item => String(item[key]) === String(id));
    try {
      if (action === 'delete') {
        confirmAction({
          title: 'Delete ' + singular.toLowerCase(),
          message: definition.deleteMessage?.(row) || 'Delete this ' + singular.toLowerCase() + '? This will permanently remove the record.',
          label: 'Delete ' + singular.toLowerCase(), danger: true, submit: () => api.remove(resource, id),
          success: singular + ' deleted.', after: refresh
        });
        return;
      }
      if (definition.detailEndpoint && ['view', 'edit'].includes(action)) row = await api.get(resource, id);
      if (!isActive()) return;
      if (action === 'view' && !definition.view) {
        openModal({ title: definition.detailTitle?.(row) || singular + ' details', content: detailList(definition.details(row)),
          footer: '<button class="button secondary" type="button" data-close>Close</button>' });
      } else if (action === 'view') {
        await definition.view({ ...ctx, row, refresh });
      } else if (action === 'create' || action === 'edit') {
        if (definition.editor) {
          await definition.editor({ ...ctx, row, action, refresh });
          return;
        }
        const formLookups = definition.formLookups ? await definition.formLookups(api) : lookups;
        if (!isActive()) return;
        const fields = definition.fields(formLookups);
        const edit = action === 'edit';
        const dialog = actionModal({
          title: edit ? definition.editLabel || 'Edit ' + singular.toLowerCase() : createLabel,
          content: formFields(fields, row), label: edit ? 'Save changes' : definition.submitLabel || createLabel,
          submit: form => {
            const values = readFields(form, fields);
            definition.validate?.(values);
            return edit ? api.update(resource, id, values) : api.create(resource, values);
          },
          success: edit ? singular + ' updated.' : definition.createdMessage || singular + ' added.', after: refresh
        });
        bindComboboxes(dialog.form, fields);
      } else {
        await definition.onAction?.({ ...ctx, row, action, refresh });
      }
    } catch (error) {
      if (isActive()) toast(loadMessage(error), 'error');
    } finally {
      opening = false;
    }
  }

  function filterControls(fields) {
    if (!fields.length) return '';
    return '<details class="panel filters" open><summary>' + icon('sliders-horizontal') + '<span>Search &amp; filters</span>' + icon('chevron-down') +
      '</summary><form data-filters><div class="filter-grid">' + fields.map(field => fieldHTML(field, filters, 'filter-')).join('') +
      '</div><div class="filter-actions"><p class="form-alert" role="alert" hidden></p><button type="reset" class="button secondary">Reset</button>' +
      '<button type="submit" class="button primary">' + icon('search') + ' Apply filters</button></div></form></details>';
  }

  async function start() {
    root.innerHTML = pageHeading(title, description, addButton(createLabel)) + '<div class="panel">' + skeleton() + '</div>';
    refreshIcons();
    try {
      lookups = definition.lookups ? await definition.lookups(api) : {};
    } catch (error) {
      if (isActive()) {
        root.innerHTML = pageHeading(title, description) + '<div class="panel">' + errorState(loadMessage(error)) + '</div>';
        root.querySelector('[data-retry]').onclick = start;
        refreshIcons();
      }
      return;
    }
    if (!isActive()) return;
    const fields = definition.filters?.(lookups) || [];
    root.innerHTML = pageHeading(title, description, addButton(createLabel)) + filterControls(fields) +
      '<section class="panel records-panel"><header class="section-heading"><h2>' + show(definition.listTitle || title) +
      '</h2><span class="record-count" data-count></span></header><div data-results></div></section>';
    const form = root.querySelector('[data-filters]');
    if (form) {
      form.onsubmit = event => {
        event.preventDefault();
        const values = queryValues(form);
        const error = form.querySelector('.form-alert');
        error.hidden = true;
        try {
          validateRanges(values);
          filters = values;
          page = 1;
          load();
        } catch (failure) {
          error.textContent = failure.message;
          error.hidden = false;
        }
      };
      form.onreset = () => {
        filters = {};
        page = 1;
        form.querySelector('.form-alert').hidden = true;
        load();
      };
    }
    root.onclick = event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      const { action, id, page: next, sort: sortBy, create, retry } = button.dataset;
      if (action) open(action, id);
      if (create !== undefined) open('create');
      if (retry !== undefined) load();
      if (next) { page = Number(next); load(); }
      if (sortBy) {
        order = sort === sortBy && order === 'asc' ? 'desc' : 'asc';
        sort = sortBy;
        page = 1;
        load();
      }
    };
    await load();
    if (initialAction === 'new' && createLabel && isActive()) {
      initialAction = '';
      await open('create');
    }
  }

  await start();
}
