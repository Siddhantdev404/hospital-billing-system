import { appointmentStatuses, localDate, paymentStatuses, sameId } from './utils.js';

const sum = (rows, key) => rows.reduce((total, row) => total + Number(row[key] || 0), 0);
const round = amount => Math.round((amount + Number.EPSILON) * 100) / 100;
const average = (rows, key) => rows.length ? round(sum(rows, key) / rows.length) : 0;
const equals = (filter, value) => !filter || sameId(filter, value);
const inRange = (date, q) => (!q.date_from || date >= q.date_from) && (!q.date_to || date <= q.date_to);
function grouped(rows, key) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row[key])) groups.set(row[key], []);
    groups.get(row[key]).push(row);
  }
  return [...groups.values()];
}

export function demoReport(name, q, db, join) {
  const appointments = db.appointments.map(row => join('appointments', row));
  const bills = db.bills.map(row => join('bills', row));

  switch (name) {
    case 'appointment-details': {
      const rows = appointments.filter(row => inRange(row.appointment_date, q) && equals(q.status, row.status) &&
        equals(q.dept_id, row.dept_id) && equals(q.doctor_id, row.doctor_id))
        .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date) || a.time_slot.localeCompare(b.time_slot));
      const status_counts = Object.fromEntries(appointmentStatuses.map(status => [status, rows.filter(row => row.status === status).length]));
      return { rows, summary: { total_appointments: rows.length, status_counts } };
    }
    case 'department-revenue': {
      const matched = bills.filter(row => inRange(row.bill_date, q) && equals(q.payment_status, row.payment_status));
      const rows = grouped(matched, 'dept_id').map(group => ({
        dept_name: group[0].dept_name, bill_count: group.length,
        total_revenue: round(sum(group, 'total_amount')), average_bill_amount: average(group, 'total_amount')
      })).filter(row => !q.min_revenue || row.total_revenue >= Number(q.min_revenue))
        .sort((a, b) => b.total_revenue - a.total_revenue);
      return { rows, summary: {
        department_count: rows.length, bill_count: sum(rows, 'bill_count'), total_revenue: round(sum(rows, 'total_revenue'))
      } };
    }
    case 'doctor-workload': {
      const rows = db.doctors.filter(doctor => equals(q.dept_id, doctor.dept_id)).map(doctor => {
        const visits = appointments.filter(row => sameId(row.doctor_id, doctor.doctor_id) &&
          equals(q.status, row.status) && inRange(row.appointment_date, q));
        return {
          doctor_name: doctor.doctor_name, dept_name: join('doctors', doctor).dept_name,
          total_appointments: visits.length,
          completed_appointments: visits.filter(row => row.status === 'Completed').length,
          cancelled_appointments: visits.filter(row => row.status === 'Cancelled').length,
          average_consultation_fee: doctor.consultation_fee
        };
      }).sort((a, b) => b.total_appointments - a.total_appointments || a.doctor_name.localeCompare(b.doctor_name));
      return { rows, summary: {
        doctor_count: rows.length, total_appointments: sum(rows, 'total_appointments'),
        completed_appointments: sum(rows, 'completed_appointments')
      } };
    }
    case 'monthly-billing': {
      const matched = bills.filter(row => equals(q.month, row.bill_date.slice(0, 7)) &&
        inRange(row.bill_date, q) && equals(q.payment_mode, row.payment_mode) && equals(q.payment_status, row.payment_status));
      const totals = group => ({
        total_billed: round(sum(group, 'total_amount')),
        total_paid: round(sum(group.filter(row => row.payment_status === paymentStatuses[1]), 'total_amount')),
        total_pending: round(sum(group.filter(row => row.payment_status === paymentStatuses[0]), 'total_amount')),
        average_bill_amount: average(group, 'total_amount')
      });
      const byMonth = matched.map(row => ({ ...row, month: row.bill_date.slice(0, 7) }));
      const rows = grouped(byMonth, 'month').map(group => ({ month: group[0].month, ...totals(group) }))
        .sort((a, b) => a.month.localeCompare(b.month));
      return { rows, summary: totals(matched) };
    }
    case 'unpaid-bills': {
      const rows = bills.filter(row => row.payment_status === 'Pending' && inRange(row.bill_date, q))
        .sort((a, b) => b.bill_date.localeCompare(a.bill_date));
      return { rows, summary: { pending_bills: rows.length, total_outstanding: round(sum(rows, 'total_amount')) } };
    }
    case 'medicine-usage': {
      const selected = new Set(db.prescriptions.filter(row => inRange(row.issued_on, q)).map(row => row.prescription_id));
      const items = db.prescriptionItems.filter(item => selected.has(item.prescription_id));
      const rows = grouped(items, 'medicine_id').map(group => {
        const medicine = db.medicines.find(row => sameId(row.medicine_id, group[0].medicine_id));
        const total_quantity = sum(group, 'quantity');
        return {
          medicine_name: medicine.medicine_name, times_prescribed: group.length, total_quantity,
          total_value: round(total_quantity * medicine.unit_price)
        };
      }).filter(row => !q.min_quantity || row.total_quantity >= Number(q.min_quantity))
        .sort((a, b) => b.total_quantity - a.total_quantity);
      return { rows, summary: { medicine_count: rows.length, total_quantity: sum(rows, 'total_quantity'), total_value: round(sum(rows, 'total_value')) } };
    }
    case 'patient-summary': {
      const patients = db.patients.filter(row => equals(q.gender, row.gender) && equals(q.blood_group, row.blood_group));
      const rows = patients.map(patient => {
        const completed = appointments.filter(row => sameId(row.patient_id, patient.patient_id) && row.status === 'Completed');
        const visitBills = bills.filter(row => sameId(row.patient_id, patient.patient_id) && row.appointment_status === 'Completed');
        return {
          patient_name: patient.patient_name, visit_count: completed.length,
          total_spent: round(sum(visitBills, 'total_amount')), average_spent: average(visitBills, 'total_amount')
        };
      }).sort((a, b) => b.total_spent - a.total_spent || a.patient_name.localeCompare(b.patient_name));
      const limit = Number(q.top_limit || 10);
      return { rows: rows.slice(0, limit), summary: {
        patient_count: rows.length, total_visits: sum(rows, 'visit_count'), total_spent: round(sum(rows, 'total_spent'))
      } };
    }
    case 'dashboard-totals': {
      const summary = {
        total_patients: db.patients.length, total_doctors: db.doctors.length,
        today_appointments: appointments.filter(row => row.appointment_date === localDate()).length,
        pending_bills: bills.filter(row => row.payment_status === 'Pending').length
      };
      return { rows: [summary], summary };
    }
    default:
      return null;
  }
}
