const express = require('express');
const pool = require('../config/db');
const { asyncHandler, ApiError, isPositiveInt, isValidDate } = require('./helpers');

const router = express.Router();
const appointmentStatuses = ['Scheduled', 'Completed', 'Cancelled'];
const paymentStatuses = ['Pending', 'Paid'];
const paymentModes = ['Cash', 'Card', 'UPI'];
const genders = ['Male', 'Female', 'Other'];
const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

function addDateFilters(query, column, where, params) {
  for (const key of ['from', 'to']) {
    if (query[key] === undefined || query[key] === '') continue;
    if (!isValidDate(query[key])) throw new ApiError(400, 'Invalid input', { [key]: 'Must be a real date in YYYY-MM-DD format' });
    where.push(`${column} ${key === 'from' ? '>=' : '<='} ?`);
    params.push(query[key]);
  }
}

function optionalEnum(query, key, allowed, where, params, column = key) {
  if (query[key] === undefined || query[key] === '') return;
  if (!allowed.includes(query[key])) throw new ApiError(400, 'Invalid input', { [key]: `Invalid ${key}` });
  where.push(`${column} = ?`);
  params.push(query[key]);
}

function optionalId(query, key, where, params, column = key) {
  if (query[key] === undefined || query[key] === '') return;
  if (!isPositiveInt(query[key])) throw new ApiError(400, 'Invalid input', { [key]: 'Must be a positive integer' });
  where.push(`${column} = ?`);
  params.push(Number(query[key]));
}

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function sum(rows, key) {
  return rows.reduce((total, row) => total + Number(row[key] || 0), 0);
}

function dateConditions(query, column, where, params) {
  addDateFilters(query, column, where, params);
}

async function execute(report, title, sql, params, summarize = () => ({})) {
  const [data] = await pool.query(sql, params);
  return { report, title, sql, params, count: data.length, summary: summarize(data), data };
}

async function appointmentDetails(query) {
  const where = [];
  const params = [];
  dateConditions(query, 'a.appointment_date', where, params);
  optionalEnum(query, 'status', appointmentStatuses, where, params, 'a.status');
  optionalId(query, 'dept_id', where, params, 'dp.dept_id');
  optionalId(query, 'doctor_id', where, params, 'd.doctor_id');
  // R1: explicit four-table JOINs demonstrate joining related entities.
  const sql = `SELECT a.appointment_id, a.appointment_date, a.time_slot, a.status, a.reason,
         p.patient_id, p.patient_name,
         d.doctor_id, d.doctor_name, d.specialization,
         dp.dept_id, dp.dept_name
  FROM Appointment a
  JOIN Patient p     ON p.patient_id = a.patient_id
  JOIN Doctor d      ON d.doctor_id  = a.doctor_id
  JOIN Department dp ON dp.dept_id   = d.dept_id
  ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
  ORDER BY a.appointment_date DESC, a.time_slot DESC`;
  return execute('appointment-details', 'Appointment Details Report', sql, params, (rows) => ({ total_appointments: rows.length }));
}

async function departmentRevenue(query) {
  const where = [];
  const params = [];
  dateConditions(query, 'b.bill_date', where, params);
  optionalEnum(query, 'payment_status', paymentStatuses, where, params, 'b.payment_status');
  const minRevenue = query.min_revenue === undefined || query.min_revenue === '' ? 0 : Number(query.min_revenue);
  if (!Number.isFinite(minRevenue) || minRevenue < 0) throw new ApiError(400, 'Invalid input', { min_revenue: 'Must be a non-negative number' });
  params.push(minRevenue);
  // R2: GROUP BY and HAVING aggregate bills by department and filter revenue groups.
  const sql = `SELECT dp.dept_id, dp.dept_name,
         COUNT(b.bill_id) AS total_bills,
         SUM(b.total_amount) AS total_revenue,
         ROUND(AVG(b.total_amount), 2) AS average_bill
  FROM Department dp
  JOIN Doctor d      ON d.dept_id = dp.dept_id
  JOIN Appointment a ON a.doctor_id = d.doctor_id
  JOIN Bill b        ON b.appointment_id = a.appointment_id
  ${where.length ? `WHERE ${where.join(' AND ')}\n  ` : ''}GROUP BY dp.dept_id, dp.dept_name
  HAVING SUM(b.total_amount) >= ?
  ORDER BY total_revenue DESC`;
  return execute('department-revenue', 'Department Revenue Summary', sql, params, (rows) => {
    const bills = sum(rows, 'total_bills');
    const revenue = round2(sum(rows, 'total_revenue'));
    return { total_bills: bills, total_revenue: revenue, average_bill: bills ? round2(revenue / bills) : 0 };
  });
}

async function doctorWorkload(query) {
  const joinFilters = [];
  const where = [];
  const params = [];
  dateConditions(query, 'a.appointment_date', joinFilters, params);
  optionalEnum(query, 'status', appointmentStatuses, joinFilters, params, 'a.status');
  optionalId(query, 'dept_id', where, params, 'dp.dept_id');
  // R3: LEFT JOIN keeps doctors without appointments and groups workload by doctor.
  const sql = `SELECT d.doctor_id, d.doctor_name, d.specialization, dp.dept_name, d.consultation_fee,
         COUNT(a.appointment_id) AS total_appointments,
         COUNT(CASE WHEN a.status = 'Completed' THEN 1 END) AS completed_count,
         COUNT(CASE WHEN a.status = 'Cancelled' THEN 1 END) AS cancelled_count,
         COUNT(CASE WHEN a.status = 'Scheduled' THEN 1 END) AS scheduled_count,
         ROUND(AVG(b.total_amount), 2) AS avg_bill
  FROM Doctor d
  JOIN Department dp ON dp.dept_id = d.dept_id
  LEFT JOIN Appointment a ON a.doctor_id = d.doctor_id${joinFilters.length ? `\n       AND ${joinFilters.join(' AND ')}` : ''}
  LEFT JOIN Bill b ON b.appointment_id = a.appointment_id
  ${where.length ? `WHERE ${where.join(' AND ')}\n  ` : ''}GROUP BY d.doctor_id, d.doctor_name, d.specialization, dp.dept_name, d.consultation_fee
  ORDER BY total_appointments DESC, d.doctor_name`;
  return execute('doctor-workload', 'Doctor Workload', sql, params, (rows) => ({
    total_appointments: sum(rows, 'total_appointments'), completed: sum(rows, 'completed_count'),
    cancelled: sum(rows, 'cancelled_count'), scheduled: sum(rows, 'scheduled_count'),
    average_fee: rows.length ? round2(sum(rows, 'consultation_fee') / rows.length) : 0
  }));
}

async function monthlyBilling(query) {
  const where = [];
  const params = [];
  dateConditions(query, 'b.bill_date', where, params);
  optionalEnum(query, 'payment_mode', paymentModes, where, params, 'b.payment_mode');
  optionalEnum(query, 'payment_status', paymentStatuses, where, params, 'b.payment_status');
  // R4: aggregate billing values by formatted month using conditional sums.
  const sql = `SELECT DATE_FORMAT(b.bill_date, '%Y-%m') AS bill_month,
         COUNT(*) AS total_bills,
         SUM(b.total_amount) AS total_billed,
         SUM(CASE WHEN b.payment_status = 'Paid' THEN b.total_amount ELSE 0 END) AS total_paid,
         SUM(CASE WHEN b.payment_status = 'Pending' THEN b.total_amount ELSE 0 END) AS total_pending,
         ROUND(AVG(b.total_amount), 2) AS average_bill
  FROM Bill b
  ${where.length ? `WHERE ${where.join(' AND ')}\n  ` : ''}GROUP BY DATE_FORMAT(b.bill_date, '%Y-%m')
  ORDER BY bill_month`;
  return execute('monthly-billing', 'Monthly Billing Summary', sql, params, (rows) => ({
    total_bills: sum(rows, 'total_bills'), total_billed: round2(sum(rows, 'total_billed')),
    total_paid: round2(sum(rows, 'total_paid')), total_pending: round2(sum(rows, 'total_pending')),
    average_bill: rows.length ? round2(sum(rows, 'total_billed') / sum(rows, 'total_bills')) : 0
  }));
}

async function unpaidBills(query) {
  const where = ["b.payment_status = 'Pending'"];
  const params = [];
  dateConditions(query, 'b.bill_date', where, params);
  // R5: JOINs show the patient and doctor details for bills filtered to Pending.
  const sql = `SELECT b.bill_id, b.appointment_id, p.patient_id, p.patient_name, p.phone,
         d.doctor_name, a.appointment_date, b.bill_date,
         b.consultation_charge, b.medicine_charge, b.total_amount
  FROM Bill b
  JOIN Appointment a ON a.appointment_id = b.appointment_id
  JOIN Patient p     ON p.patient_id = a.patient_id
  JOIN Doctor d      ON d.doctor_id = a.doctor_id
  WHERE ${where.join(' AND ')}
  ORDER BY b.bill_date, b.bill_id`;
  return execute('unpaid-bills', 'Unpaid Bills', sql, params, (rows) => ({ pending_count: rows.length, total_pending_amount: round2(sum(rows, 'total_amount')) }));
}

async function medicineUsage(query) {
  const where = [];
  const params = [];
  dateConditions(query, 'p.issued_on', where, params);
  const minQuantity = query.min_quantity === undefined || query.min_quantity === '' ? 0 : Number(query.min_quantity);
  if (!Number.isInteger(minQuantity) || minQuantity < 0) throw new ApiError(400, 'Invalid input', { min_quantity: 'Must be a non-negative integer' });
  params.push(minQuantity);
  // R6: GROUP BY and HAVING summarize prescription counts and medicine quantities.
  const sql = `SELECT m.medicine_id, m.medicine_name, m.unit_price,
         COUNT(DISTINCT pi.prescription_id) AS times_prescribed,
         SUM(pi.quantity) AS total_quantity,
         SUM(pi.quantity * m.unit_price) AS total_value
  FROM Medicine m
  JOIN PrescriptionItem pi ON pi.medicine_id = m.medicine_id
  JOIN Prescription p      ON p.prescription_id = pi.prescription_id
  ${where.length ? `WHERE ${where.join(' AND ')}\n  ` : ''}GROUP BY m.medicine_id, m.medicine_name, m.unit_price
  HAVING SUM(pi.quantity) >= ?
  ORDER BY total_quantity DESC, m.medicine_name`;
  return execute('medicine-usage', 'Medicine Usage', sql, params, (rows) => ({
    medicines: rows.length, total_quantity: sum(rows, 'total_quantity'), total_value: round2(sum(rows, 'total_value'))
  }));
}

async function patientSummary(query) {
  const where = [];
  const params = [];
  optionalEnum(query, 'gender', genders, where, params, 'p.gender');
  optionalEnum(query, 'blood_group', bloodGroups, where, params, 'p.blood_group');
  const limit = query.limit === undefined || query.limit === '' ? 10 : Number(query.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new ApiError(400, 'Invalid input', { limit: 'Must be an integer from 1 to 100' });
  params.push(limit);
  // R7: LEFT JOINs and GROUP BY summarize visits and spend for every matching patient.
  const sql = `SELECT p.patient_id, p.patient_name, p.gender, p.blood_group,
         COUNT(DISTINCT a.appointment_id) AS total_visits,
         COALESCE(SUM(b.total_amount), 0) AS total_spent,
         COALESCE(ROUND(AVG(b.total_amount), 2), 0) AS average_spent
  FROM Patient p
  LEFT JOIN Appointment a ON a.patient_id = p.patient_id AND a.status = 'Completed'
  LEFT JOIN Bill b        ON b.appointment_id = a.appointment_id
  ${where.length ? `WHERE ${where.join(' AND ')}\n  ` : ''}GROUP BY p.patient_id, p.patient_name, p.gender, p.blood_group
  ORDER BY total_spent DESC, p.patient_name
  LIMIT ?`;
  return execute('patient-summary', 'Patient Summary', sql, params, (rows) => ({ patients: rows.length, total_spent: round2(sum(rows, 'total_spent')) }));
}

async function dashboard() {
  // R8: nested scalar queries and aggregates return one row of dashboard totals.
  const sql = `SELECT
    (SELECT COUNT(*) FROM Patient) AS total_patients,
    (SELECT COUNT(*) FROM Doctor) AS total_doctors,
    (SELECT COUNT(*) FROM Department) AS total_departments,
    (SELECT COUNT(*) FROM Appointment WHERE appointment_date = CURDATE()) AS todays_appointments,
    (SELECT COUNT(*) FROM Appointment WHERE status = 'Scheduled') AS scheduled_appointments,
    (SELECT COUNT(*) FROM Bill WHERE payment_status = 'Pending') AS pending_bills,
    (SELECT COALESCE(SUM(total_amount), 0) FROM Bill WHERE payment_status = 'Pending') AS pending_amount,
    (SELECT COALESCE(SUM(total_amount), 0) FROM Bill WHERE payment_status = 'Paid') AS revenue_collected`;
  return execute('dashboard', 'Dashboard Totals', sql, [], () => ({}));
}

const reports = {
  'appointment-details': appointmentDetails,
  'department-revenue': departmentRevenue,
  'doctor-workload': doctorWorkload,
  'monthly-billing': monthlyBilling,
  'unpaid-bills': unpaidBills,
  'medicine-usage': medicineUsage,
  'patient-summary': patientSummary,
  dashboard
};

const titles = {
  'appointment-details': 'Appointment Details Report',
  'department-revenue': 'Department Revenue Summary',
  'doctor-workload': 'Doctor Workload',
  'monthly-billing': 'Monthly Billing Summary',
  'unpaid-bills': 'Unpaid Bills',
  'medicine-usage': 'Medicine Usage',
  'patient-summary': 'Patient Summary',
  dashboard: 'Dashboard Totals'
};

router.get('/:name', asyncHandler(async (req, res) => {
  const run = reports[req.params.name];
  if (!run) throw new ApiError(404, 'Report not found');
  const result = await run(req.query);
  result.title = titles[req.params.name];
  res.json(result);
}));

module.exports = router;
