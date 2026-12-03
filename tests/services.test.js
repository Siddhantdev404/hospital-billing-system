import assert from 'node:assert/strict';
import test from 'node:test';
import { allRecords, createLiveApi } from '../public/js/api.js';
import { createMockApi } from '../public/js/mock-api.js';
import { dateOffset, localDate } from '../public/js/utils.js';

function fixture() {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  return { api: createMockApi(storage), storage };
}

test('demo lists support combined filters, pagination and persistent mutations', async () => {
  const { api, storage } = fixture();
  const before = await api.list('patients', { page: 1, limit: 4, sort_by: 'patient_id', sort_order: 'asc' });
  assert.deepEqual(before.rows.map(row => row.patient_id), [1, 2, 3, 4]);
  assert.equal(before.total, 128);

  const row = await api.create('patients', {
    patient_name: 'Fictional Test Patient', gender: 'Other', dob: '1995-05-07', phone: '9876554321',
    address: 'Test address', blood_group: 'AB+'
  });
  const reopened = createMockApi(storage);
  const matching = await reopened.list('patients', {
    patient_name: 'test patient', phone: '5432', gender: 'Other', blood_group: 'AB+', date_from: localDate()
  });
  assert.equal(matching.total, 1);
  assert.equal(matching.rows[0].patient_id, row.patient_id);
  await assert.rejects(() => reopened.create('patients', row), { code: 'DUPLICATE_RECORD' });
  await assert.rejects(() => reopened.remove('departments', 1), { code: 'FOREIGN_KEY_CONSTRAINT' });
  await reopened.remove('patients', row.patient_id);
  await assert.rejects(() => reopened.get('patients', row.patient_id), { status: 404 });
  await reopened.reset();
  assert.equal((await reopened.report('dashboard-totals')).summary.total_patients, before.total);
});

test('booking and prescription operations preserve appointment and bill relationships', async () => {
  const { api } = fixture();
  const body = { patient_id: 1, doctor_id: 1, appointment_date: dateOffset(2), time_slot: '15:05', reason: 'Test visit' };
  await assert.rejects(() => api.create('appointments', { ...body, appointment_date: dateOffset(-1) }), { status: 422 });
  const first = await api.create('appointments', body);
  await assert.rejects(() => api.create('appointments', { ...body, patient_id: 2 }), { code: 'DOCTOR_DOUBLE_BOOKED' });
  const rescheduled = await api.update('appointments', first.appointment_id, { ...body, time_slot: '16:00' });
  assert.equal(rescheduled.time_slot, '16:00');
  const second = await api.create('appointments', body);
  await api.appointmentStatus(second.appointment_id, 'Cancelled');
  const third = await api.create('appointments', body);
  await api.remove('appointments', third.appointment_id);

  await Promise.all([api.appointmentStatus(first.appointment_id, 'Completed'), api.appointmentStatus(first.appointment_id, 'Completed')]);
  const findBills = () => api.list('bills', { appointment_id: first.appointment_id });
  const generated = await findBills();
  assert.equal(generated.total, 1);
  assert.equal(generated.rows[0].payment_status, 'Pending');

  const items = [{ medicine_id: 1, quantity: 2, dosage: 'As directed', days: 1 },
    { medicine_id: 2, quantity: 3, dosage: 'As directed', days: 2 }];
  await assert.rejects(() => api.create('prescriptions', {
    appointment_id: first.appointment_id, diagnosis: 'Test', items: [items[0], items[0]]
  }), { status: 422 });
  const prescription = await api.create('prescriptions', { appointment_id: first.appointment_id, diagnosis: 'Test', items });
  assert.equal((await api.prescriptionItems(prescription.prescription_id)).length, 2);
  assert.equal((await findBills()).rows[0].medicine_charge, 52);
  await api.update('prescriptions', prescription.prescription_id, {
    appointment_id: first.appointment_id, diagnosis: 'Updated test', items: [{ ...items[0], quantity: 3 }]
  });
  const bill = (await findBills()).rows[0];
  assert.equal(bill.total_amount, bill.consultation_charge + 37.5);
  assert.equal((await api.pay(bill.bill_id, 'UPI')).payment_mode, 'UPI');
  await assert.rejects(() => api.pay(bill.bill_id, 'Cash'), { code: 'DUPLICATE_PAYMENT' });
  await api.update('prescriptions', prescription.prescription_id, {
    appointment_id: first.appointment_id, diagnosis: 'Follow-up', items: [{ ...items[0], quantity: 1, days: null, dosage: null }]
  });
  assert.equal((await findBills()).rows[0].medicine_charge, 37.5);
  await api.remove('appointments', first.appointment_id);
  assert.equal((await findBills()).total, 0);
  await assert.rejects(() => api.get('prescriptions', prescription.prescription_id), { status: 404 });
  assert.equal((await api.report('patient-summary')).rows.length, 10);
});

test('all eight demo reports use relational data and return their declared aggregates', async () => {
  const { api } = fixture();
  const appointment = await api.report('appointment-details', { status: 'Completed', date_to: localDate() });
  assert.equal(appointment.summary.status_counts.Completed, appointment.rows.length);
  assert.ok(appointment.rows.every(row => row.patient_name && row.doctor_name && row.dept_name && row.status === 'Completed'));
  const department = await api.report('department-revenue', { payment_status: 'Paid', min_revenue: 5000 });
  assert.ok(department.rows.length && department.rows.every(row => row.total_revenue >= 5000));
  const workload = await api.report('doctor-workload', { dept_id: 1 });
  assert.ok(workload.rows.length && workload.rows.every(row => row.dept_name === 'Cardiology'));
  const monthly = await api.report('monthly-billing', { month: localDate().slice(0, 7) });
  assert.equal(monthly.rows.length, 1);
  assert.equal(monthly.summary.total_billed, monthly.summary.total_paid + monthly.summary.total_pending);
  const unpaid = await api.report('unpaid-bills');
  assert.ok(unpaid.rows.every(row => row.patient_phone && row.payment_status === 'Pending'));
  const medicines = await api.report('medicine-usage', { min_quantity: 20 });
  assert.ok(medicines.rows.length && medicines.rows.every(row => row.total_quantity >= 20));
  const patients = await api.report('patient-summary', { gender: 'Male', top_limit: 3 });
  assert.equal(patients.rows.length, 3);
  assert.ok(patients.rows[0].total_spent >= patients.rows[1].total_spent);
  const totals = await api.report('dashboard-totals');
  assert.equal(totals.summary.total_patients, 128);
  assert.equal(totals.summary.pending_bills, unpaid.summary.pending_bills);
});

test('Fetch adapter sends the proposed contract and preserves API errors', async ctx => {
  const calls = [];
  const fetchStub = ctx.mock.method(globalThis, 'fetch', async (path, options) => {
    calls.push({ path, options });
    if (path.endsWith('/status')) return new Response(JSON.stringify({ error: { code: 'DOCTOR_DOUBLE_BOOKED' } }), { status: 409 });
    if (path.endsWith('/pay')) return new Response(null, { status: 204 });
    if (path.includes('/reports/')) return Response.json({ data: { rows: [], summary: { total_appointments: 0 } } });
    if (path.includes('page=1')) return Response.json({ data: [{ patient_id: 1 }], pagination: { total: 2 } });
    if (path.includes('page=2')) return Response.json({ data: [{ patient_id: 2 }], pagination: { total: 2 } });
    return Response.json([{ patient_id: 1 }, { patient_id: 2 }]);
  });
  const api = createLiveApi({ apiBaseUrl: '/api/', requestTimeoutMs: 500 });
  const list = await allRecords(api, 'patients', { patient_name: 'A & B', phone: '', min_price: 0 });
  assert.deepEqual(list.map(row => row.patient_id), [1, 2]);
  const sent = new URL(calls[0].path, 'http://127.0.0.1');
  assert.equal(sent.pathname, '/api/patients');
  assert.equal(sent.searchParams.get('patient_name'), 'A & B');
  assert.equal(sent.searchParams.has('phone'), false);
  assert.equal(sent.searchParams.get('min_price'), '0');
  assert.equal((await api.list('patients', { limit: 1 })).total, 2);
  assert.deepEqual(await api.report('appointment-details'), { rows: [], summary: { total_appointments: 0 } });
  await assert.rejects(() => api.appointmentStatus(1, 'Completed'), { status: 409, code: 'DOCTOR_DOUBLE_BOOKED' });
  assert.equal(await api.pay(5, 'Card'), null);
  assert.deepEqual(JSON.parse(calls.at(-1).options.body), { payment_mode: 'Card' });
  assert.equal(calls.at(-1).options.method, 'PUT');

  fetchStub.mock.mockImplementation(async () => { throw new TypeError('network down'); });
  await assert.rejects(() => api.list('patients'), /Unable to reach the hospital API/);
  fetchStub.mock.mockImplementation(async () => new Response('<p>HTML fallback</p>'));
  await assert.rejects(() => api.list('patients'), /unexpected response/);
});

test('appointment time boundaries match the MySQL TIME check on booking and rescheduling', async () => {
  const { api } = fixture();
  const body = { patient_id: 1, doctor_id: 1, appointment_date: dateOffset(10), time_slot: '09:00' };
  const row = await api.create('appointments', body);
  await api.update('appointments', row.appointment_id, { ...body, time_slot: '17:30:00' });
  for (const time_slot of ['08:59:59', '17:30:01', '10:60', '']) {
    await assert.rejects(() => api.create('appointments', { ...body, time_slot }), { status: 422 });
    await assert.rejects(() => api.update('appointments', row.appointment_id, { ...body, time_slot }), { status: 422 });
  }
});
