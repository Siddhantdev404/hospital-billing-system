import { escapeHTML, number } from '../utils.js';

// Canvas needs resolved color values from the same theme used by the HTML legends.
const styles = getComputedStyle(document.documentElement);
const theme = name => styles.getPropertyValue('--' + name).trim();
const palette = [1, 2, 3].map(index => theme('chart-' + index));
const monthLabels = new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit' });

export function formatMonth(value) {
  if (!/^\d{4}-\d{2}$/.test(String(value))) return escapeHTML(value);
  const date = new Date(value + '-01T00:00:00');
  return Number.isNaN(date.getTime()) ? escapeHTML(value) : monthLabels.format(date);
}

function setup(element, data, options, type) {
  const Chart = globalThis.Chart;
  if (!element || !Chart) return;
  Chart.getChart(element)?.destroy();
  return new Chart(element, {
    type, data,
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      layout: { padding: { right: 5, top: 4 } },
      plugins: { legend: { display: false }, tooltip: { usePointStyle: true, padding: 11, boxPadding: 4,
        backgroundColor: theme('text'), titleFont: { family: 'Inter' }, bodyFont: { family: 'Inter' } } },
      ...options
    }
  });
}

const axisText = { color: theme('muted'), font: { size: 12, family: 'Inter' } };
const moneyTick = value => '₹' + (value >= 1000 ? number(value / 1000) + 'k' : number(value));

export function seriesChart(element, { labels, datasets, money = false, type = 'bar' }) {
  const data = {
    labels, datasets: datasets.map((dataset, index) => ({
      ...dataset, data: dataset.data.map(value => value === null ? null : Number(value)),
      borderColor: palette[index], backgroundColor: palette[index],
      pointRadius: 2.5, pointHoverRadius: 4.5, borderWidth: type === 'line' ? 2.7 : 0, borderRadius: 5,
      maxBarThickness: 44, tension: 0.34, fill: false, spanGaps: true
    }))
  };
  return setup(element, data, {
    interaction: { mode: 'index', intersect: false },
    scales: {
      x: { border: { display: false }, grid: { display: false }, ticks: { ...axisText, maxRotation: 0, autoSkip: true } },
      y: { min: 0, beginAtZero: true, grid: { color: theme('line'), drawTicks: false }, border: { display: false, dash: [4, 4] },
        ticks: { ...axisText, maxTicksLimit: 5, padding: 8, ...(money ? { callback: moneyTick } : { precision: 0 }) } }
    }
  }, type);
}

export function doughnut(element, values, labels) {
  return setup(element, { labels, datasets: [{ data: values, backgroundColor: palette, borderWidth: 3,
    borderColor: theme('panel'), hoverOffset: 3, borderRadius: 4 }] }, { cutout: '76%' }, 'doughnut');
}

export function horizontalBars(element, labels, values) {
  return setup(element, { labels, datasets: [{ label: 'Revenue', data: values, backgroundColor: palette[0],
    borderRadius: 5, maxBarThickness: 24 }] }, {
    indexAxis: 'y',
    scales: {
      x: { grid: { color: theme('line') }, border: { display: false }, ticks: { ...axisText, maxTicksLimit: 5, callback: moneyTick } },
      y: { grid: { display: false }, border: { display: false }, ticks: axisText }
    }
  }, 'bar');
}

export function legend(items) {
  return '<ul class="chart-legend">' + items.map((item, index) => '<li><span class="chart-dot chart-color-' + index +
    '"></span><span>' + escapeHTML(item.label) + '</span>' +
    (item.value !== undefined ? '<strong>' + number(item.value) + '</strong>' : '') + '</li>').join('') + '</ul>';
}

export function chartMarkup(id, label, className = '') {
  return '<div class="chart-frame ' + className + '"><canvas id="' + id + '" role="img" aria-label="' + escapeHTML(label) + '">' + escapeHTML(label) + '</canvas></div>';
}

export function destroyCharts(root) {
  for (const canvas of root.querySelectorAll('canvas')) globalThis.Chart?.getChart(canvas)?.destroy();
}
