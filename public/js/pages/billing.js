import { allRecords } from '../api.js';
import { actionModal, detailList, openModal } from '../components/modal.js';
import { dateFilters, formFields, numFilter, readFields, searchField, selectField } from '../components/forms.js';
import { recordsPage } from './records.js';
import { badge, currency, formatDate, icon, optionsOf, paymentModes, paymentStatuses, person, printDocument, recordOptions, show } from '../utils.js';

const charges = row => '<div class="total-box invoice-totals"><span>Consultation charge</span><strong>' + currency(row.consultation_charge) +
  '</strong><span>Medicine charge</span><strong>' + currency(row.medicine_charge) +
  '</strong><span>Total amount</span><strong>' + currency(row.total_amount) + '</strong></div>';

function invoice(row) {
  const header = detailList([
    ['Patient', show(row.patient_name)], ['Doctor', show(row.doctor_name)], ['Department', show(row.dept_name)],
    ['Bill date', formatDate(row.bill_date)], ['Appointment ID', show(row.appointment_id)], ['Payment status', badge(row.payment_status)],
    ['Payment mode', show(row.payment_mode)]
  ]);
  return header + charges(row);
}

async function view({ row }) {
  const title = 'Invoice BILL-' + row.bill_id;
  const content = invoice(row);
  const modal = openModal({
    title, content, footer: '<button type="button" class="button secondary" data-close>Close</button>' +
      '<button type="button" class="button primary" data-print>' + icon('printer') + ' Print invoice</button>'
  });
  modal.querySelector('[data-print]').onclick = () => printDocument(title, content);
}

async function onAction({ api, row, action, refresh }) {
  if (action === 'print') {
    printDocument('Invoice BILL-' + row.bill_id, invoice(row));
    return;
  }
  const fields = [selectField('payment_mode', 'Payment mode', optionsOf(paymentModes), { required: true, placeholder: 'Select payment mode', full: true })];
  actionModal({
    title: 'Record payment', subtitle: 'BILL-' + row.bill_id + ' · ' + row.patient_name,
    content: charges(row) + formFields(fields), label: 'Record payment',
    submit: form => api.pay(row.bill_id, readFields(form, fields).payment_mode),
    success: 'Payment recorded.', after: refresh
  });
}

export function billingPage(ctx) {
  return recordsPage(ctx, {
    resource: 'bills', key: 'bill_id', title: 'Billing', singular: 'Bill', listTitle: 'Patient bills',
    description: 'Review generated bills, record payments and print invoices.',
    emptyMessage: 'Bills appear here after an appointment is completed.',
    sortDefault: 'bill_date', view, onAction,
    columns: [
      { key: 'patient_name', label: 'Patient', render: row => person(row.patient_name, 'BILL-' + row.bill_id) },
      { key: 'doctor_name', label: 'Doctor' },
      { key: 'bill_date', label: 'Bill date', sortable: true, render: row => formatDate(row.bill_date) },
      { key: 'consultation_charge', label: 'Consultation', render: row => currency(row.consultation_charge) },
      { key: 'medicine_charge', label: 'Medicines', render: row => currency(row.medicine_charge) },
      { key: 'total_amount', label: 'Total amount', sortable: true, render: row => '<strong>' + currency(row.total_amount) + '</strong>' },
      { key: 'payment_status', label: 'Status', sortable: true, render: row => badge(row.payment_status) },
      { key: 'payment_mode', label: 'Mode' }
    ],
    lookups: async api => ({ doctors: await allRecords(api, 'doctors') }),
    filters: ({ doctors }) => [searchField('patient_name', 'Patient name', 'Search by patient'),
      selectField('doctor_id', 'Doctor', recordOptions(doctors, 'doctor_id', 'doctor_name'), { placeholder: 'All doctors' }),
      selectField('payment_mode', 'Payment mode', optionsOf(paymentModes), { placeholder: 'All modes' }),
      selectField('payment_status', 'Payment status', optionsOf(paymentStatuses), { placeholder: 'All statuses' }), ...dateFilters,
      numFilter('min_amount', 'Minimum amount'), numFilter('max_amount', 'Maximum amount')],
    actions: row => [['view', 'View bill', 'eye'], ...(row.payment_status === 'Pending' ? [['pay', 'Record payment', 'wallet', 'positive']] : []),
      ['print', 'Print invoice', 'printer'], ['delete', 'Delete bill', 'trash-2', 'destructive']]
  });
}
