import { ApiError } from './api.js';
import { seedDatabase } from './mock-data.js';
import { demoReport } from './mock-reports.js';
import { appointmentStatuses, dateOnly, localDate, paymentModes, sameId } from './utils.js';

// Keep the original storage key so existing appointments and bills stay available.
const storageKey = 'medora-demo-v1';
const keys = {
  patients: 'patient_id', doctors: 'doctor_id', departments: 'dept_id', medicines: 'medicine_id',
  appointments: 'appointment_id', prescriptions: 'prescription_id', bills: 'bill_id'
};
const contains = (value, query) => !query || String(value ?? '').toLowerCase().includes(query.toLowerCase());
const equals = (value, query) => !query || sameId(value, query);
const range = (value, from, to) => (from === undefined || value >= from) && (to === undefined || value <= to);
const numeric = value => value === undefined || value === '' ? undefined : Number(value);
const dates = (value, q) => range(dateOnly(value), q.date_from, q.date_to);
const slot = value => value?.length === 5 ? value + ':00' : String(value ?? '');
const round = amount => Math.round((amount + Number.EPSILON) * 100) / 100;
const positiveInt = value => Number.isInteger(value) && value > 0 && value <= 2147483647;
const conflict = (message, code = 'FOREIGN_KEY_CONSTRAINT') => new ApiError(message, 409, code);

export function createMockApi(storage = globalThis.localStorage) {
  let checkedBranding = false;
  function fresh() {
    const db = seedDatabase();
    db.next = Object.fromEntries(Object.entries(keys).map(([resource, key]) =>
      [resource, Math.max(0, ...db[resource].map(row => row[key])) + 1]));
    return db;
  }

  const write = db => storage.setItem(storageKey, JSON.stringify(db));
  function read() {
    const current = storage.getItem(storageKey);
    if (current) {
      const db = JSON.parse(current);
      if (!checkedBranding) {
        checkedBranding = true;
        if (db.doctors.some(doctor => doctor.email?.endsWith('@medora.example'))) {
          // Update only an original fictional address. Respect edited and user-added records.
          const defaults = seedDatabase().doctors;
          let changed = false;
          for (const doctor of db.doctors) {
            const original = defaults.find(record => sameId(record.doctor_id, doctor.doctor_id));
            if (original && doctor.email === original.email.replace('@medaxis.example', '@medora.example') &&
              !db.doctors.some(record => record.email?.toLowerCase() === original.email)) {
              doctor.email = original.email;
              changed = true;
            }
          }
          if (changed) write(db);
        }
      }
      return db;
    }
    const db = fresh();
    write(db);
    return db;
  }

  const find = (db, resource, id) => db[resource].find(row => sameId(row[keys[resource]], id));
  function requireRow(db, resource, id) {
    const row = find(db, resource, id);
    if (!row) throw new ApiError('This record no longer exists.', 404);
    return row;
  }

  function joined(db, resource, row) {
    if (resource === 'doctors') return { ...row, dept_name: find(db, 'departments', row.dept_id)?.dept_name };
    if (resource === 'appointments') {
      const patient = find(db, 'patients', row.patient_id);
      const doctor = find(db, 'doctors', row.doctor_id);
      return {
        ...row, patient_name: patient?.patient_name, patient_phone: patient?.phone,
        patient_address: patient?.address, doctor_name: doctor?.doctor_name, dept_id: doctor?.dept_id,
        dept_name: find(db, 'departments', doctor?.dept_id)?.dept_name
      };
    }
    if (resource === 'bills' || resource === 'prescriptions') {
      const appointment = find(db, 'appointments', row.appointment_id);
      const { patient_id, patient_name, patient_phone, patient_address, doctor_id, doctor_name,
        dept_id, dept_name, appointment_date, status } = joined(db, 'appointments', appointment);
      return { ...row, patient_id, patient_name, patient_phone, patient_address, doctor_id, doctor_name, dept_id, dept_name, appointment_date, appointment_status: status };
    }
    return { ...row };
  }

  const matches = {
    patients: (row, q) => contains(row.patient_name, q.patient_name) && contains(row.phone, q.phone) &&
      equals(row.gender, q.gender) && equals(row.blood_group, q.blood_group) && dates(row.registered_on, q),
    doctors: (row, q) => contains(row.doctor_name, q.doctor_name) && equals(row.specialization, q.specialization) &&
      equals(row.dept_id, q.dept_id) && range(Number(row.consultation_fee), numeric(q.min_fee), numeric(q.max_fee)),
    departments: (row, q) => contains(row.dept_name, q.dept_name),
    medicines: (row, q) => contains(row.medicine_name, q.medicine_name) &&
      range(Number(row.unit_price), numeric(q.min_price), numeric(q.max_price)),
    appointments: (row, q) => contains(row.patient_name, q.patient_name) && equals(row.doctor_id, q.doctor_id) &&
      equals(row.dept_id, q.dept_id) && equals(slot(row.time_slot), slot(q.time_slot)) &&
      equals(row.status, q.status) && dates(row.appointment_date, q),
    prescriptions: (row, q) => contains(row.patient_name, q.patient_name) && equals(row.appointment_id, q.appointment_id) &&
      equals(row.doctor_id, q.doctor_id) && dates(row.issued_on, q),
    bills: (row, q) => contains(row.patient_name, q.patient_name) && equals(row.doctor_id, q.doctor_id) && equals(row.appointment_id, q.appointment_id) &&
      equals(row.payment_status, q.payment_status) && equals(row.payment_mode, q.payment_mode) &&
      dates(row.bill_date, q) && range(Number(row.total_amount), numeric(q.min_amount), numeric(q.max_amount))
  };

  function ensureUnique(db, resource, body, id) {
    const fields = { patients: ['phone'], doctors: ['phone', 'email'], departments: ['dept_name'], medicines: ['medicine_name'] };
    for (const field of fields[resource] || []) {
      if (body[field] && db[resource].some(row => !sameId(row[keys[resource]], id) &&
        String(row[field]).localeCompare(String(body[field]), 'en', { sensitivity: 'base' }) === 0)) {
        throw conflict('A record with this ' + field.replaceAll('_', ' ') + ' already exists.', 'DUPLICATE_RECORD');
      }
    }
  }

  function checkAppointment(db, body, id) {
    requireRow(db, 'patients', body.patient_id);
    requireRow(db, 'doctors', body.doctor_id);
    const time = slot(body.time_slot);
    if (!/^\d{2}:[0-5]\d:[0-5]\d$/.test(time) || time < '09:00:00' || time > '17:30:00') {
      throw new ApiError('Choose a time between 9:00 AM and 5:30 PM.', 422);
    }
    if (!id && body.appointment_date < localDate()) throw new ApiError('Choose today or a future date.', 422);
    if (db.appointments.some(row => !sameId(row.appointment_id, id) && sameId(row.doctor_id, body.doctor_id) &&
      row.appointment_date === body.appointment_date && slot(row.time_slot) === slot(body.time_slot) && row.status !== 'Cancelled')) {
      throw conflict('This doctor already has an appointment at the selected time.', 'DOCTOR_DOUBLE_BOOKED');
    }
  }

  function reprice(db, appointmentId, generate = false) {
    const appointment = requireRow(db, 'appointments', appointmentId);
    let bill = db.bills.find(row => sameId(row.appointment_id, appointmentId));
    if (!bill && generate) {
      const doctor = requireRow(db, 'doctors', appointment.doctor_id);
      bill = {
        bill_id: db.next.bills++, appointment_id: appointment.appointment_id, consultation_charge: doctor.consultation_fee,
        payment_status: 'Pending', payment_mode: null, bill_date: localDate()
      };
      db.bills.push(bill);
    }
    if (!bill || bill.payment_status !== 'Pending') return;
    const prescriptionIds = new Set(db.prescriptions.filter(row => sameId(row.appointment_id, appointmentId)).map(row => row.prescription_id));
    bill.medicine_charge = round(db.prescriptionItems.filter(item => prescriptionIds.has(item.prescription_id))
      .reduce((amount, item) => amount + item.quantity * requireRow(db, 'medicines', item.medicine_id).unit_price, 0));
    if (bill.medicine_charge > 999999.99) throw new ApiError('Medicine charges exceed the bill limit.', 422);
    bill.total_amount = round(Number(bill.consultation_charge) + bill.medicine_charge);
  }

  function putPrescription(db, body, row) {
    const appointment = requireRow(db, 'appointments', body.appointment_id);
    if (appointment.status !== 'Completed') throw new ApiError('Select a completed appointment.', 422);
    if (db.prescriptions.some(other => sameId(other.appointment_id, body.appointment_id) && !sameId(other.prescription_id, row?.prescription_id))) {
      throw conflict('This appointment already has a prescription.', 'DUPLICATE_RECORD');
    }
    const { items, ...fields } = body;
    if (!Array.isArray(items) || !items.length) throw new ApiError('Add at least one medicine.', 422);
    const medicineIds = new Set();
    for (const item of items) {
      requireRow(db, 'medicines', item.medicine_id);
      const id = String(item.medicine_id);
      if (medicineIds.has(id)) throw new ApiError('Select each medicine only once.', 422);
      medicineIds.add(id);
      if (!positiveInt(item.quantity) || (item.days != null && !positiveInt(item.days)) || String(item.dosage ?? '').length > 40) {
        throw new ApiError('Check the quantity, optional days and 40-character dosage limit.', 422);
      }
    }

    const oldAppointment = row?.appointment_id;
    const prescription = row || { prescription_id: db.next.prescriptions++, issued_on: localDate() };
    Object.assign(prescription, fields);
    if (!row) db.prescriptions.push(prescription);
    db.prescriptionItems = db.prescriptionItems.filter(item => !sameId(item.prescription_id, prescription.prescription_id));
    db.prescriptionItems.push(...items.map(item => ({ ...item, prescription_id: prescription.prescription_id })));
    if (oldAppointment && !sameId(oldAppointment, prescription.appointment_id)) reprice(db, oldAppointment);
    reprice(db, prescription.appointment_id);
    return prescription;
  }

  const dependencies = {
    departments: [['doctors', 'dept_id', 'doctors']],
    patients: [['appointments', 'patient_id', 'appointments']],
    doctors: [['appointments', 'doctor_id', 'appointments']],
    medicines: [['prescriptionItems', 'medicine_id', 'prescriptions']]
  };

  return {
    async list(resource, query = {}) {
      const db = read();
      const rows = db[resource].map(row => joined(db, resource, row)).filter(row => matches[resource](row, query));
      const sort = query.sort_by || keys[resource];
      const direction = query.sort_order === 'asc' ? 1 : -1;
      rows.sort((a, b) => {
        const left = a[sort];
        const right = b[sort];
        const result = typeof left === 'number' && typeof right === 'number' ? left - right :
          String(left ?? '').localeCompare(String(right ?? ''), 'en', { numeric: true, sensitivity: 'base' });
        return (result || a[keys[resource]] - b[keys[resource]]) * direction;
      });
      const page = Math.max(1, Number(query.page) || 1);
      const limit = Math.max(1, Number(query.limit) || 100);
      return { rows: rows.slice((page - 1) * limit, page * limit), total: rows.length };
    },
    async get(resource, id) {
      const db = read();
      return joined(db, resource, requireRow(db, resource, id));
    },
    async create(resource, body) {
      const db = read();
      ensureUnique(db, resource, body);
      if (resource === 'prescriptions') {
        const prescription = putPrescription(db, body);
        write(db);
        return joined(db, resource, prescription);
      }
      if (resource === 'doctors') requireRow(db, 'departments', body.dept_id);
      if (resource === 'appointments') checkAppointment(db, body);
      const row = { ...body, [keys[resource]]: db.next[resource]++ };
      if (resource === 'patients') row.registered_on = localDate();
      if (resource === 'appointments') row.status = 'Scheduled';
      db[resource].push(row);
      write(db);
      return joined(db, resource, row);
    },
    async update(resource, id, body) {
      const db = read();
      const row = requireRow(db, resource, id);
      ensureUnique(db, resource, body, id);
      if (resource === 'doctors') requireRow(db, 'departments', body.dept_id);
      if (resource === 'appointments') {
        if (row.status !== 'Scheduled') throw conflict('Only scheduled appointments can be rescheduled.', 'INVALID_STATUS');
        if (body.appointment_date < localDate()) throw new ApiError('Choose today or a future date.', 422);
        checkAppointment(db, body, id);
      }
      if (resource === 'prescriptions') putPrescription(db, body, row);
      else Object.assign(row, body);
      write(db);
      return joined(db, resource, row);
    },
    async remove(resource, id) {
      const db = read();
      const row = requireRow(db, resource, id);
      for (const [related, field, label] of dependencies[resource] || []) {
        if (db[related].some(record => sameId(record[field], id))) throw conflict('This record is linked to existing ' + label + '.');
      }
      db[resource] = db[resource].filter(record => !sameId(record[keys[resource]], id));
      if (resource === 'appointments') {
        const removed = new Set(db.prescriptions.filter(record => sameId(record.appointment_id, id)).map(record => record.prescription_id));
        db.prescriptionItems = db.prescriptionItems.filter(item => !removed.has(item.prescription_id));
        db.prescriptions = db.prescriptions.filter(record => !sameId(record.appointment_id, id));
        db.bills = db.bills.filter(record => !sameId(record.appointment_id, id));
      }
      if (resource === 'prescriptions') {
        db.prescriptionItems = db.prescriptionItems.filter(item => !sameId(item.prescription_id, id));
        reprice(db, row.appointment_id);
      }
      write(db);
    },
    async appointmentStatus(id, status) {
      const db = read();
      const row = requireRow(db, 'appointments', id);
      if (row.status === status) return joined(db, 'appointments', row);
      if (row.status !== 'Scheduled' || !appointmentStatuses.slice(1).includes(status)) {
        throw conflict('Only scheduled appointments can be completed or cancelled.', 'INVALID_STATUS');
      }
      row.status = status;
      if (status === 'Completed') reprice(db, id, true);
      write(db);
      return joined(db, 'appointments', row);
    },
    async pay(id, payment_mode) {
      const db = read();
      const row = requireRow(db, 'bills', id);
      if (!paymentModes.includes(payment_mode)) throw new ApiError('Choose a valid payment mode.', 422);
      if (row.payment_status === 'Paid') throw conflict('This bill is already paid.', 'DUPLICATE_PAYMENT');
      Object.assign(row, { payment_mode, payment_status: 'Paid' });
      write(db);
      return joined(db, 'bills', row);
    },
    async prescriptionItems(id) {
      const db = read();
      requireRow(db, 'prescriptions', id);
      return db.prescriptionItems.filter(item => sameId(item.prescription_id, id)).map(item => {
        const medicine = requireRow(db, 'medicines', item.medicine_id);
        return { ...item, medicine_name: medicine.medicine_name, unit_price: medicine.unit_price };
      });
    },
    async report(name, query = {}) {
      const db = read();
      const report = demoReport(name, query, db, (resource, row) => joined(db, resource, row));
      if (!report) throw new ApiError('This report was not found.', 404);
      return report;
    },
    async reset() { write(fresh()); }
  };
}
