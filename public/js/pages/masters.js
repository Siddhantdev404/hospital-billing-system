import { allRecords } from '../api.js';
import { dateFilters, numFilter, searchField, selectField } from '../components/forms.js';
import { recordsPage } from './records.js';
import { badge, bloodGroups, currency, formatDate, genders, localDate, optionsOf, person, recordOptions, show } from '../utils.js';

const column = (key, label, render, sortable = true) => ({ key, label, render, sortable });
const phone = { key: 'phone', label: 'Phone number', type: 'tel', required: true, maxlength: 15, placeholder: 'Phone number' };
const text = (key, label, maxlength, extra = {}) => ({ key, label, required: true, maxlength, ...extra });
const price = (key, label, min) => ({ key, label, required: true, type: 'number', min, max: 999999.99, step: '0.01' });
const date = (key, label, min) => ({ key, label, required: true, type: 'date', min, max: localDate() });
const bloodChoices = optionsOf(bloodGroups);
const genderChoices = optionsOf(genders);
const personColumn = (key, label, id, prefix) => column(key, label, row => person(row[key], prefix + row[id]));
const deptOptions = rows => recordOptions(rows, 'dept_id', 'dept_name');

const masters = {
  patients: {
    key: 'patient_id', title: 'Patients', singular: 'Patient', description: 'Manage patient records and contact information.',
    createLabel: 'Add Patient', listTitle: 'Registered patients',
    columns: [personColumn('patient_name', 'Patient', 'patient_id', 'PT-'), column('gender', 'Gender'),
      column('phone', 'Phone'), column('blood_group', 'Blood group', row => badge(row.blood_group)),
      column('registered_on', 'Registered on', row => formatDate(row.registered_on))],
    filters: () => [searchField('patient_name', 'Patient name', 'Search by name'), searchField('phone', 'Phone', 'Search by phone'),
      selectField('gender', 'Gender', genderChoices, { placeholder: 'All genders' }),
      selectField('blood_group', 'Blood group', bloodChoices, { placeholder: 'All blood groups' }), ...dateFilters],
    fields: () => [text('patient_name', 'Full name', 60), selectField('gender', 'Gender', genderChoices, { required: true, placeholder: 'Select gender' }),
      date('dob', 'Date of birth', '1000-01-01'), phone,
      selectField('blood_group', 'Blood group', bloodChoices, { placeholder: 'Select blood group' }),
      text('address', 'Address', 120, { type: 'textarea', full: true, required: false })],
    details: row => [['Patient name', show(row.patient_name)], ['Patient ID', show(row.patient_id)], ['Gender', show(row.gender)],
      ['Date of birth', formatDate(row.dob)], ['Phone', show(row.phone)], ['Blood group', badge(row.blood_group)],
      ['Address', show(row.address)], ['Registered on', formatDate(row.registered_on)]],
    detailTitle: row => row.patient_name
  },
  doctors: {
    key: 'doctor_id', title: 'Doctors', singular: 'Doctor', description: 'Manage doctors, specializations and consultation fees.',
    createLabel: 'Add Doctor', refreshFiltersOnMutation: true,
    columns: [personColumn('doctor_name', 'Doctor', 'doctor_id', 'DR-'), column('specialization', 'Specialization'),
      column('dept_name', 'Department', undefined, false), column('phone', 'Phone'),
      column('consultation_fee', 'Consultation fee', row => currency(row.consultation_fee))],
    lookups: async api => {
      const [departments, doctors] = await Promise.all([allRecords(api, 'departments'), allRecords(api, 'doctors')]);
      return { departments, specializations: [...new Set(doctors.map(row => row.specialization).filter(Boolean))].sort() };
    },
    formLookups: async api => ({ departments: await allRecords(api, 'departments') }),
    filters: lookups => [searchField('doctor_name', 'Doctor name', 'Search by name'),
      selectField('specialization', 'Specialization', optionsOf(lookups.specializations), { placeholder: 'All specializations' }),
      selectField('dept_id', 'Department', deptOptions(lookups.departments), { placeholder: 'All departments' }),
      numFilter('min_fee', 'Minimum fee'), numFilter('max_fee', 'Maximum fee')],
    fields: ({ departments }) => [text('doctor_name', 'Doctor name', 60), text('specialization', 'Specialization', 60), phone,
      text('email', 'Email', 80, { type: 'email', required: false }),
      selectField('dept_id', 'Department', deptOptions(departments), { required: true, numeric: true, placeholder: 'Select department' }),
      price('consultation_fee', 'Consultation fee (₹)', 0.01), { key: 'joining_date', label: 'Joining date', type: 'date', min: '1000-01-01', max: '9999-12-31' }],
    details: row => [['Doctor name', show(row.doctor_name)], ['Doctor ID', show(row.doctor_id)], ['Specialization', show(row.specialization)],
      ['Department', show(row.dept_name)], ['Phone', show(row.phone)], ['Email', show(row.email)],
      ['Consultation fee', currency(row.consultation_fee)], ['Joining date', formatDate(row.joining_date)]],
    detailTitle: row => row.doctor_name
  },
  departments: {
    key: 'dept_id', title: 'Departments', singular: 'Department', description: 'Manage hospital departments and their locations.',
    createLabel: 'Add Department', sortDefault: 'dept_name', orderDefault: 'asc',
    columns: [column('dept_name', 'Department', row => '<strong>' + show(row.dept_name) + '</strong>'),
      column('location', 'Location'), column('dept_id', 'Department ID')],
    filters: () => [searchField('dept_name', 'Department name', 'Search departments')],
    fields: () => [text('dept_name', 'Department name', 50), text('location', 'Location', 50, { required: false })],
    details: row => [['Department name', show(row.dept_name)], ['Department ID', show(row.dept_id)], ['Location', show(row.location)]],
    detailTitle: row => row.dept_name
  },
  medicines: {
    key: 'medicine_id', title: 'Medicines', singular: 'Medicine', description: 'Manage medicines and the unit prices used in billing.',
    createLabel: 'Add Medicine', sortDefault: 'medicine_name', orderDefault: 'asc',
    columns: [column('medicine_name', 'Medicine', row => '<strong>' + show(row.medicine_name) + '</strong>'),
      column('unit_price', 'Unit price', row => currency(row.unit_price)), column('medicine_id', 'Medicine ID')],
    filters: () => [searchField('medicine_name', 'Medicine name', 'Search medicines'),
      numFilter('min_price', 'Minimum price'), numFilter('max_price', 'Maximum price')],
    fields: () => [text('medicine_name', 'Medicine name', 60), price('unit_price', 'Unit price (₹)', 0)],
    details: row => [['Medicine name', show(row.medicine_name)], ['Medicine ID', show(row.medicine_id)], ['Unit price', currency(row.unit_price)]],
    detailTitle: row => row.medicine_name
  }
};

export const masterPage = (ctx, resource) => recordsPage(ctx, { resource, detailEndpoint: true, ...masters[resource] });
