import { allRecords } from '../api.js';
import { dateFilters, searchField, selectField } from '../components/forms.js';
import { confirmAction } from '../components/modal.js';
import { recordsPage } from './records.js';
import { appointmentStatuses, badge, formatDate, formatTime, localDate, optionsOf, person, recordOptions, show } from '../utils.js';

export const appointmentColumns = [
  { key: 'patient_name', label: 'Patient', render: row => person(row.patient_name, 'PT-' + row.patient_id) },
  { key: 'doctor_name', label: 'Doctor', render: row => '<span class="stacked"><strong>' + show(row.doctor_name) + '</strong><small>' + show(row.dept_name) + '</small></span>' },
  { key: 'appointment_date', label: 'Date', sortable: true, render: row => formatDate(row.appointment_date) },
  { key: 'time_slot', label: 'Time', sortable: true, render: row => formatTime(row.time_slot) },
  { key: 'status', label: 'Status', sortable: true, render: row => badge(row.status) }
];

async function changeStatus({ row, action, api, refresh }) {
  const completing = action === 'complete';
  const appointmentLabel = row.patient_name + '’s appointment';
  confirmAction({
    title: completing ? 'Complete appointment' : 'Cancel appointment',
    message: completing ? 'Mark ' + appointmentLabel + ' as completed and request the automatic bill?' :
      'Cancel ' + appointmentLabel + '? This will release the doctor’s time slot.',
    label: completing ? 'Complete appointment' : 'Cancel appointment', danger: !completing,
    submit: () => api.appointmentStatus(row.appointment_id, completing ? 'Completed' : 'Cancelled'),
    success: completing ? 'Appointment completed. Check Billing for the generated bill.' : 'Appointment cancelled.',
    after: refresh
  });
}

export function appointmentsPage(ctx) {
  return recordsPage(ctx, {
    resource: 'appointments', key: 'appointment_id', title: 'Appointments', singular: 'Appointment',
    description: 'Book consultations, manage schedules and track visit status.',
    createLabel: 'Book Appointment', editLabel: 'Reschedule appointment', createdMessage: 'Appointment booked.',
    sortDefault: 'appointment_date', columns: appointmentColumns,
    lookups: async api => {
      const [doctors, departments] = await Promise.all([allRecords(api, 'doctors'), allRecords(api, 'departments')]);
      return { doctors, departments };
    },
    formLookups: async api => {
      const [patients, doctors] = await Promise.all([allRecords(api, 'patients'), allRecords(api, 'doctors')]);
      return { patients, doctors };
    },
    filters: ({ doctors, departments }) => [searchField('patient_name', 'Patient name', 'Search by patient'),
      selectField('doctor_id', 'Doctor', recordOptions(doctors, 'doctor_id', 'doctor_name'), { placeholder: 'All doctors' }),
      selectField('dept_id', 'Department', recordOptions(departments, 'dept_id', 'dept_name'), { placeholder: 'All departments' }),
      { key: 'time_slot', label: 'Time slot', type: 'time', min: '09:00', max: '17:30', step: 1 }, ...dateFilters,
      selectField('status', 'Status', optionsOf(appointmentStatuses), { placeholder: 'All statuses' })],
    fields: ({ patients, doctors }) => [
      { key: 'patient_id', label: 'Patient', type: 'searchselect', required: true, numeric: true,
        options: recordOptions(patients, 'patient_id', row => row.patient_name + ' · ' + row.phone) },
      { key: 'doctor_id', label: 'Doctor', type: 'searchselect', required: true, numeric: true,
        options: recordOptions(doctors, 'doctor_id', row => row.doctor_name + (row.dept_name ? ' · ' + row.dept_name : '')) },
      { key: 'appointment_date', label: 'Appointment date', type: 'date', min: localDate(), max: '9999-12-31', required: true },
      { key: 'time_slot', label: 'Time slot', type: 'time', min: '09:00', max: '17:30', step: 1, required: true, help: 'Choose 9:00 AM through 5:30 PM.' },
      { key: 'reason', label: 'Reason for visit', type: 'textarea', full: true, maxlength: 150 }
    ],
    details: row => [['Patient', show(row.patient_name)], ['Doctor', show(row.doctor_name)], ['Department', show(row.dept_name)],
      ['Appointment ID', show(row.appointment_id)], ['Date', formatDate(row.appointment_date)], ['Time slot', formatTime(row.time_slot)],
      ['Status', badge(row.status)], ['Reason for visit', show(row.reason)]],
    actions: row => [
      ['view', 'View details', 'eye'],
      ...(row.status === 'Scheduled' ? [['edit', 'Reschedule appointment', 'calendar-clock'], ['complete', 'Mark completed', 'circle-check', 'positive'],
        ['cancel', 'Cancel appointment', 'ban', 'destructive']] : []),
      ['delete', 'Delete appointment', 'trash-2', 'destructive']
    ],
    deleteMessage: () => 'Delete this appointment and its linked prescription, medicine lines and bill?',
    onAction: changeStatus
  });
}
