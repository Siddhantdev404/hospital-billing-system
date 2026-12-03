import { escapeHTML, icon, loadMessage, refreshIcons, show } from '../utils.js';
import { toast } from './toast.js';

const dialog = () => document.querySelector('#dialog');

export function closeModal() {
  if (dialog().open) dialog().close();
}

export function openModal({ title, subtitle = '', content, footer = '', wide = false }) {
  const node = dialog();
  node.classList.toggle('wide', wide);
  node.innerHTML = '<header class="dialog-header"><div><h2 id="dialog-title">' + show(title) + '</h2>' +
    (subtitle ? '<p>' + show(subtitle) + '</p>' : '') + '</div><button type="button" data-close class="button icon-button" aria-label="Close dialog">' +
    icon('x') + '</button></header><div class="dialog-body">' + content + '</div>' + (footer ? '<footer class="dialog-footer">' + footer + '</footer>' : '');
  node.querySelectorAll('[data-close]').forEach(button => button.onclick = closeModal);
  node.oncancel = event => {
    if (node.dataset.busy === 'true') event.preventDefault();
  };
  if (!node.open) node.showModal();
  refreshIcons();
  return node;
}

const formFooter = (label = 'Save changes', danger = false) =>
  '<button type="button" data-close class="button secondary">Cancel</button><button class="button ' + (danger ? 'danger' : 'primary') +
  '" type="submit" form="modal-form">' + escapeHTML(label) + '</button>';

export function actionModal({ title, subtitle, content, label, danger, wide, submit, success, after }) {
  const node = openModal({ title, subtitle, wide, footer: formFooter(label, danger),
    content: '<form id="modal-form"><div class="form-alert" role="alert" hidden></div>' + content + '</form>' });
  const form = node.querySelector('form');
  const feedback = form.querySelector('.form-alert');
  let busy = false;
  form.onsubmit = async event => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    feedback.hidden = true;
    const controls = [...node.querySelectorAll('[data-close], button[type="submit"]')];
    controls.forEach(button => { button.disabled = true; });
    form.setAttribute('aria-busy', 'true');
    node.dataset.busy = 'true';
    try {
      await submit(form);
      closeModal();
      if (success) toast(success);
    } catch (error) {
      feedback.textContent = loadMessage(error);
      feedback.hidden = false;
      feedback.tabIndex = -1;
      feedback.focus();
      toast(feedback.textContent, 'error');
      return;
    } finally {
      busy = false;
      node.dataset.busy = 'false';
      controls.forEach(button => { button.disabled = false; });
      form.removeAttribute('aria-busy');
    }
    try {
      await after?.();
    } catch (error) {
      toast(loadMessage(error), 'error');
    }
  };
  return { node, form };
}

export function confirmAction({ title, message, label, danger = false, submit, success, after }) {
  return actionModal({ title, content: '<p class="confirmation-copy">' + show(message) + '</p>',
    label, danger, submit, success, after });
}

export function detailList(fields) {
  return '<dl class="detail-grid">' + fields.map(([label, value]) => '<div><dt>' + show(label) + '</dt><dd>' + value + '</dd></div>').join('') + '</dl>';
}
