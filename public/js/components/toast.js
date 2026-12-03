import { icon, refreshIcons } from '../utils.js';

export function toast(message, tone = 'success') {
  const node = document.createElement('div');
  node.className = 'toast ' + tone;
  node.setAttribute('role', tone === 'error' ? 'alert' : 'status');
  node.innerHTML = icon(tone === 'error' ? 'circle-alert' : 'circle-check') + '<span></span><button type="button" aria-label="Dismiss notification">' + icon('x') + '</button>';
  node.querySelector('span').textContent = message;
  document.querySelector('#toasts').append(node);
  const timer = setTimeout(() => node.remove(), 5500);
  node.querySelector('button').onclick = () => {
    clearTimeout(timer);
    node.remove();
  };
  refreshIcons();
}
