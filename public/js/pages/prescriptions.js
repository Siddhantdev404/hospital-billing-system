import { allRecords } from '../api.js';
import { actionModal, detailList, openModal } from '../components/modal.js';
import { bindComboboxes, dateFilters, fieldHTML, formFields, readFields, searchField, selectField, selectOptions } from '../components/forms.js';
import { dataTable } from '../components/table.js';
import { recordsPage } from './records.js';
import { currency, formatDate, icon, person, printDocument, recordOptions, refreshIcons, sameId, show } from '../utils.js';

const itemColumns = [
  { key: 'medicine_name', label: 'Medicine' }, { key: 'quantity', label: 'Quantity' }, { key: 'dosage', label: 'Dosage' }, { key: 'days', label: 'Days' }
];
const itemFields = [
  { key: 'quantity', label: 'Quantity', type: 'number', min: 1, max: 2147483647, step: 1, required: true },
  { key: 'dosage', label: 'Dosage', maxlength: 40, placeholder: 'e.g. As directed' },
  { key: 'days', label: 'Days', type: 'number', min: 1, max: 2147483647, step: 1 }
];

async function view({ api, row, isActive }) {
  const [items, bills] = await Promise.all([api.prescriptionItems(row.prescription_id), api.list('bills', { appointment_id: row.appointment_id, limit: 1 })]);
  if (!isActive()) return;
  const bill = bills.rows.find(record => sameId(record.appointment_id, row.appointment_id));
  const details = detailList([
    ['Patient', show(row.patient_name)], ['Doctor', show(row.doctor_name)], ['Department', show(row.dept_name)],
    ['Issued on', formatDate(row.issued_on)], ['Appointment ID', show(row.appointment_id)], ['Diagnosis', show(row.diagnosis)]
  ]);
  const content = details + '<h3 class="subheading">Prescribed medicines</h3>' +
    (items.length ? dataTable(itemColumns, items, { label: 'Prescribed medicines' }) : '<p>No medicines on this prescription.</p>');
  const billInfo = bill ? '<div class="total-box"><span>Medicine charge on bill</span><strong>' + currency(bill.medicine_charge) +
    '</strong><span>Final bill amount</span><strong>' + currency(bill.total_amount) + '</strong></div>' : '';
  const modal = openModal({
    title: 'Prescription RX-' + row.prescription_id, content: content + billInfo, wide: true,
    footer: '<button type="button" class="button secondary" data-close>Close</button><button type="button" class="button primary" data-print>' +
      icon('printer') + ' Print prescription</button>'
  });
  modal.querySelector('[data-print]').onclick = () => printDocument('Prescription RX-' + row.prescription_id, content);
}

async function editor({ api, row, action, isActive, refresh }) {
  const editing = action === 'edit';
  const [appointments, medicines, prescriptions, items] = await Promise.all([
    allRecords(api, 'appointments', { status: 'Completed' }),
    allRecords(api, 'medicines'),
    allRecords(api, 'prescriptions'),
    editing ? api.prescriptionItems(row.prescription_id) : []
  ]);
  if (!isActive()) return;
  const reserved = new Set(prescriptions.filter(record => !sameId(record.prescription_id, row?.prescription_id)).map(record => String(record.appointment_id)));
  const eligible = appointments.filter(record => !reserved.has(String(record.appointment_id)));
  if (!eligible.length || !medicines.length) {
    openModal({
      title: editing ? 'Edit prescription' : 'New prescription',
      content: '<p class="confirmation-copy">' + (eligible.length ? 'Add a medicine before creating a prescription.' :
        'A completed appointment without an existing prescription is required.') + '</p>',
      footer: '<button type="button" class="button secondary" data-close>Close</button>'
    });
    return;
  }
  const fields = [
    { key: 'appointment_id', label: 'Completed appointment', type: 'searchselect', full: true, numeric: true, required: true,
      options: recordOptions(eligible, 'appointment_id', item => item.patient_name + ' · ' + item.doctor_name + ' · ' + formatDate(item.appointment_date)) },
    { key: 'diagnosis', label: 'Diagnosis', type: 'textarea', full: true, required: true, maxlength: 150 }
  ];
  const choices = recordOptions(medicines, 'medicine_id', 'medicine_name');
  const editorContent = formFields(fields.slice(0, 1), row) + '<div class="selection-info" data-appointment-info hidden></div>' +
    formFields(fields.slice(1), row) + '<div class="prescription-heading"><h3>Medicines</h3><button type="button" class="button secondary" data-add-item>' +
    icon('pill') + ' Add medicine</button></div><div data-item-rows></div>' +
    '<div class="total-box"><span>Estimated medicine cost</span><strong data-estimate>—</strong></div>';
  const { form } = actionModal({
    title: editing ? 'Edit prescription' : 'New prescription',
    subtitle: 'Choose a completed appointment and enter the prescribed medicines.',
    wide: true, content: editorContent, label: editing ? 'Save changes' : 'Create prescription',
    submit: form => {
      const values = readFields(form, fields);
      const items = rows().map(entry => ({
        medicine_id: Number(entry.querySelector('[data-medicine]').value),
        quantity: Number(entry.querySelector('[name="quantity"]').value),
        dosage: entry.querySelector('[name="dosage"]').value.trim() || null,
        days: entry.querySelector('[name="days"]').valueAsNumber || null
      }));
      if (!items.length || items.some(item => !item.medicine_id)) throw new Error('Choose a medicine on each row.');
      if (new Set(items.map(item => item.medicine_id)).size !== items.length) throw new Error('Select each medicine only once.');
      const chargeInPaise = items.reduce((sum, item) => {
        const medicine = medicines.find(record => sameId(record.medicine_id, item.medicine_id));
        return sum + item.quantity * Math.round(Number(medicine.unit_price) * 100);
      }, 0);
      if (chargeInPaise > 99999999) throw new Error('Medicine charges must be INR 999,999.99 or less.');
      return editing ? api.update('prescriptions', row.prescription_id, { ...values, items }) : api.create('prescriptions', { ...values, items });
    },
    success: editing ? 'Prescription updated.' : 'Prescription created.', after: refresh
  });

  const container = form.querySelector('[data-item-rows]');
  const addButton = form.querySelector('[data-add-item]');
  const rows = () => [...container.querySelectorAll('.prescription-row')];
  let next = 0;

  function estimate() {
    const activeRows = rows();
    const selects = activeRows.map(entry => entry.querySelector('[data-medicine]'));
    const selected = new Set(selects.map(select => select.value).filter(Boolean));
    let amount = 0;
    for (const entry of activeRows) {
      const select = entry.querySelector('[data-medicine]');
      for (const option of select.options) option.disabled = option.value !== select.value && selected.has(option.value);
      const medicine = medicines.find(item => sameId(item.medicine_id, select.value));
      const quantity = Number(entry.querySelector('[name="quantity"]').value);
      if (medicine && quantity > 0) amount += Number(medicine.unit_price) * quantity;
      entry.querySelector('[data-remove-item]').disabled = activeRows.length === 1;
    }
    addButton.disabled = activeRows.length >= medicines.length;
    form.querySelector('[data-estimate]').textContent = currency(amount);
  }

  function addRow(item = {}) {
    next += 1;
    const id = 'medicine-row-' + next;
    const entry = document.createElement('div');
    entry.className = 'prescription-row';
    entry.innerHTML = '<div class="field"><label for="' + id + '">Medicine <span class="required" aria-hidden="true">*</span></label><select id="' + id +
      '" data-medicine required>' + selectOptions(choices, item.medicine_id, 'Select medicine') + '</select></div>' +
      itemFields.map(field => fieldHTML(field, item, id + '-')).join('') +
      '<button type="button" class="button icon-button destructive" data-remove-item aria-label="Remove medicine" title="Remove medicine">' + icon('trash-2') + '</button>';
    container.append(entry);
    entry.querySelector('[data-remove-item]').onclick = () => { entry.remove(); estimate(); };
    estimate();
    refreshIcons();
    return entry.querySelector('select');
  }

  function appointmentInfo() {
    const appointment = eligible.find(item => sameId(item.appointment_id, form.elements.appointment_id.value));
    const info = form.querySelector('[data-appointment-info]');
    info.hidden = !appointment;
    if (appointment) {
      info.innerHTML = '<span><strong>Patient</strong> ' + show(appointment.patient_name) + '</span><span><strong>Doctor</strong> ' +
        show(appointment.doctor_name) + '</span><span><strong>Date</strong> ' + formatDate(appointment.appointment_date) + '</span>';
    }
  }

  bindComboboxes(form, fields);
  form.elements.appointment_id.onchange = appointmentInfo;
  container.oninput = estimate;
  container.onchange = estimate;
  addButton.onclick = () => addRow().focus();
  if (items.length) items.forEach(addRow);
  else addRow();
  appointmentInfo();
}

export function prescriptionsPage(ctx) {
  return recordsPage(ctx, {
    resource: 'prescriptions', key: 'prescription_id', title: 'Prescriptions', singular: 'Prescription',
    description: 'Record diagnoses and medicines for completed consultations.',
    createLabel: 'New Prescription', sortDefault: 'issued_on', view, editor,
    columns: [
      { key: 'patient_name', label: 'Patient', render: row => person(row.patient_name, 'RX-' + row.prescription_id) },
      { key: 'doctor_name', label: 'Doctor' }, { key: 'diagnosis', label: 'Diagnosis' },
      { key: 'issued_on', label: 'Issued on', sortable: true, render: row => formatDate(row.issued_on) }
    ],
    lookups: async api => ({ doctors: await allRecords(api, 'doctors') }),
    filters: ({ doctors }) => [searchField('patient_name', 'Patient name', 'Search by patient'),
      selectField('doctor_id', 'Doctor', recordOptions(doctors, 'doctor_id', 'doctor_name'), { placeholder: 'All doctors' }), ...dateFilters]
  });
}
