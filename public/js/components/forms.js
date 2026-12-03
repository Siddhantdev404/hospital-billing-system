import { dateOnly, escapeHTML, icon, queryValues, show } from '../utils.js';

function attributes(field) {
  return Object.entries({ min: field.min, max: field.max, step: field.step, maxlength: field.maxlength,
    minlength: field.minlength, pattern: field.pattern, inputmode: field.inputmode }).filter(([, value]) => value !== undefined)
    .map(([key, value]) => ' ' + key + '="' + escapeHTML(value) + '"').join('') + (field.required ? ' required' : '');
}

export function selectOptions(options = [], value, prompt = 'Select an option') {
  return '<option value="">' + show(prompt) + '</option>' + options.map(item => {
    const selected = String(item.value) === String(value ?? '');
    return '<option value="' + escapeHTML(item.value) + '"' + (selected ? ' selected' : '') + '>' + show(item.label) + '</option>';
  }).join('');
}

export function fieldHTML(field, values = {}, prefix = '') {
  const { key, label, type = 'text' } = field;
  const id = prefix + key;
  let value = values[key] ?? '';
  if (type === 'date') value = dateOnly(value);
  if (type === 'time') value = String(value);
  const attr = ' id="' + escapeHTML(id) + '" name="' + escapeHTML(key) + '"' + attributes(field) +
    (field.help ? ' aria-describedby="' + id + '-help"' : '');
  const placeholder = field.placeholder ? ' placeholder="' + escapeHTML(field.placeholder) + '"' : '';
  let control;
  if (type === 'select') {
    control = '<select' + attr + '>' + selectOptions(field.options, value, field.placeholder) + '</select>';
  } else if (type === 'textarea') {
    control = '<textarea' + attr + placeholder + ' rows="3">' + escapeHTML(value) + '</textarea>';
  } else if (type === 'searchselect') {
    const choice = field.options.find(item => String(item.value) === String(value));
    control = '<div class="combobox" data-combo="' + escapeHTML(key) + '"><input id="' + id + '" value="' + escapeHTML(choice?.label) +
      '" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="' + id + '-options" autocomplete="off"' +
      (field.required ? ' required' : '') + ' placeholder="' + escapeHTML(field.placeholder || 'Type to search') + '"><input type="hidden" name="' +
      key + '" value="' + escapeHTML(choice ? value : '') + '"><div class="combo-options" role="listbox" id="' + id + '-options" hidden></div></div>';
  } else {
    control = '<input type="' + type + '"' + attr + placeholder + ' value="' + escapeHTML(value) + '">';
  }
  const searchIcon = type === 'search' ? '<span class="input-icon">' + icon('search') + '</span>' : '';
  return '<div class="field' + (field.full ? ' full' : '') + (searchIcon ? ' has-icon' : '') + '"><label for="' + id + '">' +
    show(label) + (field.required ? ' <span class="required" aria-hidden="true">*</span>' : '') + '</label><div class="field-control">' +
    searchIcon + control + '</div>' + (field.help ? '<small id="' + id + '-help">' + show(field.help) + '</small>' : '') + '</div>';
}

export const formFields = (fields, values) => '<div class="form-grid">' + fields.map(field => fieldHTML(field, values, 'form-')).join('') + '</div>';

export function readFields(form, fields) {
  const values = queryValues(form);
  const result = {};
  for (const field of fields) {
    const value = values[field.key];
    if (!value && field.required) throw new Error('Enter ' + field.label.toLowerCase() + '.');
    if (field.type === 'number' && value !== undefined) result[field.key] = Number(value);
    else if ((field.type === 'select' || field.type === 'searchselect') && field.numeric && value !== undefined) result[field.key] = Number(value);
    else result[field.key] = value ?? null;
  }
  return result;
}

export function bindComboboxes(form, fields) {
  for (const field of fields.filter(item => item.type === 'searchselect')) {
    const combo = form.querySelector('[data-combo="' + field.key + '"]');
    const input = combo.querySelector('[role="combobox"]');
    const hidden = combo.querySelector('input[type="hidden"]');
    const list = combo.querySelector('[role="listbox"]');
    let cursor = -1;
    let matches = [];
    function close() {
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }
    function fill(all = false) {
      const term = input.value.trim().toLowerCase();
      matches = field.options.filter(item => all || item.label.toLowerCase().includes(term)).slice(0, 25);
      cursor = -1;
      list.innerHTML = matches.length ? matches.map((item, index) => '<div role="option" aria-selected="false" id="' +
        input.id + '-choice-' + index + '" data-choice="' + index + '">' + show(item.label) + '</div>').join('') :
        '<p class="combo-empty">No matching records</p>';
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      input.removeAttribute('aria-activedescendant');
    }
    function select(index) {
      const choice = matches[index];
      if (!choice) return;
      input.value = choice.label;
      hidden.value = choice.value;
      input.setCustomValidity('');
      close();
      hidden.dispatchEvent(new Event('change', { bubbles: true }));
    }
    input.onfocus = () => fill(Boolean(hidden.value));
    input.onclick = () => { if (list.hidden) fill(Boolean(hidden.value)); };
    input.oninput = () => {
      hidden.value = '';
      input.setCustomValidity(input.value ? 'Choose a record from the results.' : '');
      fill();
      hidden.dispatchEvent(new Event('change', { bubbles: true }));
    };
    input.onblur = close;
    input.onkeydown = event => {
      if (event.key === 'Escape' && !list.hidden) {
        event.preventDefault();
        close();
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (list.hidden) fill(Boolean(hidden.value));
        if (!matches.length) return;
        cursor = event.key === 'ArrowDown' ? Math.min(cursor + 1, matches.length - 1) : Math.max(cursor - 1, 0);
        for (const row of list.children) row.setAttribute('aria-selected', String(Number(row.dataset.choice) === cursor));
        const point = list.children[cursor];
        input.setAttribute('aria-activedescendant', point.id);
        point.scrollIntoView({ block: 'nearest' });
      }
      if (event.key === 'Enter' && !list.hidden && cursor >= 0) {
        event.preventDefault();
        select(cursor);
      }
    };
    list.onmousedown = event => event.preventDefault();
    list.onclick = event => {
      const target = event.target.closest('[data-choice]');
      if (target) select(Number(target.dataset.choice));
    };
  }
}

export const dateFilters = [
  { key: 'date_from', label: 'From date', type: 'date' }, { key: 'date_to', label: 'To date', type: 'date' }
];
export const searchField = (key, label, placeholder) => ({ key, label, type: 'search', placeholder });
export const selectField = (key, label, options, extra = {}) => ({ key, label, type: 'select', options, placeholder: 'All ' + label.toLowerCase(), ...extra });
export const numFilter = (key, label, step = '0.01', min = 0) => ({ key, label, type: 'number', step, min, placeholder: 'Any' });
