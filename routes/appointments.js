const express = require('express');
const pool = require('../config/db');
const {
  asyncHandler, ApiError, parseId, isPositiveInt, isValidDate,
  isValidSlot, normalizeSlot, requiredString, escapeLike
} = require('./helpers');

const router = express.Router();
const statuses = ['Scheduled', 'Completed', 'Cancelled'];
const appointmentSelect = `SELECT a.appointment_id, a.patient_id, p.patient_name, p.phone AS patient_phone,
  a.doctor_id, d.doctor_name, d.specialization, d.dept_id, dep.dept_name,
  a.appointment_date, a.time_slot, a.status, a.reason,
  EXISTS (SELECT 1 FROM Prescription pr WHERE pr.appointment_id = a.appointment_id) AS has_prescription,
  b.bill_id
  FROM Appointment a
  JOIN Patient p ON p.patient_id = a.patient_id
  JOIN Doctor d ON d.doctor_id = a.doctor_id
  JOIN Department dep ON dep.dept_id = d.dept_id
  LEFT JOIN Bill b ON b.appointment_id = a.appointment_id`;

async function getAppointment(db, id) {
  // JOINs and an EXISTS subquery provide the appointment's complete contract row.
  const [rows] = await db.query(`${appointmentSelect} WHERE a.appointment_id = ?`, [id]);
  if (!rows.length) throw new ApiError(404, 'Appointment not found');
  return rows[0];
}

function appointmentInput(body) {
  const details = {};
  if (!isPositiveInt(body.patient_id)) details.patient_id = 'Must be a positive integer';
  if (!isPositiveInt(body.doctor_id)) details.doctor_id = 'Must be a positive integer';
  if (!isValidDate(body.appointment_date)) details.appointment_date = 'Required; must be a real date in YYYY-MM-DD format';
  if (!isValidSlot(body.time_slot)) details.time_slot = 'Must be a 30-minute slot from 09:00 through 17:30';
  if (body.reason != null && (typeof body.reason !== 'string' || body.reason.length > 150)) details.reason = 'Maximum 150 characters';
  if (Object.keys(details).length) throw new ApiError(400, 'Invalid input', details);
  return {
    patientId: Number(body.patient_id), doctorId: Number(body.doctor_id),
    date: body.appointment_date, slot: normalizeSlot(body.time_slot), reason: body.reason?.trim() || null
  };
}

async function ensureNotPast(connection, date) {
  // Compare against MariaDB's current date to use the database server's calendar.
  const [rows] = await connection.query('SELECT ? < CURDATE() AS is_past', [date]);
  if (rows[0].is_past) throw new ApiError(400, 'Appointment date cannot be in the past', { appointment_date: 'Cannot be in the past' });
}

async function ensureReferences(connection, patientId, doctorId) {
  // Check the patient reference before locking the doctor and testing availability.
  const [patients] = await connection.query('SELECT patient_id FROM Patient WHERE patient_id = ?', [patientId]);
  if (!patients.length) throw new ApiError(400, 'Patient does not exist');
  // Check the doctor reference required for booking or rescheduling.
  const [doctors] = await connection.query('SELECT doctor_id FROM Doctor WHERE doctor_id = ?', [doctorId]);
  if (!doctors.length) throw new ApiError(400, 'Doctor does not exist');
}

async function lockAndCheckSlot(connection, doctorId, date, slot, ignoreId) {
  // Lock the doctor row first so concurrent bookings for this doctor serialize.
  const [doctors] = await connection.query('SELECT doctor_id FROM Doctor WHERE doctor_id = ? FOR UPDATE', [doctorId]);
  if (!doctors.length) throw new ApiError(400, 'Doctor does not exist');
  // Check for a non-Cancelled appointment at this doctor, date and time.
  const sql = `SELECT 1 FROM Appointment
    WHERE doctor_id = ? AND appointment_date = ? AND time_slot = ?
      AND status <> 'Cancelled'${ignoreId ? ' AND appointment_id <> ?' : ''} LIMIT 1`;
  const params = [doctorId, date, slot];
  if (ignoreId) params.push(ignoreId);
  const [conflicts] = await connection.query(sql, params);
  if (conflicts.length) throw new ApiError(409, 'Doctor is already booked for this date and time');
}

router.get('/', asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.patient) { where.push('p.patient_name LIKE ?'); params.push(`%${escapeLike(req.query.patient)}%`); }
  for (const key of ['doctor_id', 'dept_id']) {
    if (req.query[key] !== undefined && req.query[key] !== '') {
      if (!isPositiveInt(req.query[key])) throw new ApiError(400, 'Invalid input', { [key]: 'Must be a positive integer' });
      where.push(`a.${key} = ?`); params.push(Number(req.query[key]));
    }
  }
  if (req.query.status) {
    if (!statuses.includes(req.query.status)) throw new ApiError(400, 'Invalid input', { status: 'Invalid appointment status' });
    where.push('a.status = ?'); params.push(req.query.status);
  }
  for (const key of ['from', 'to']) {
    if (req.query[key] !== undefined && req.query[key] !== '') {
      if (!isValidDate(req.query[key])) throw new ApiError(400, 'Invalid input', { [key]: 'Must be a real date in YYYY-MM-DD format' });
      where.push(`a.appointment_date ${key === 'from' ? '>=' : '<='} ?`); params.push(req.query[key]);
    }
  }
  if (req.query.has_prescription !== undefined && req.query.has_prescription !== '') {
    if (!['0', '1'].includes(String(req.query.has_prescription))) throw new ApiError(400, 'Invalid input', { has_prescription: 'Must be 0 or 1' });
    where.push(`EXISTS (SELECT 1 FROM Prescription pr WHERE pr.appointment_id = a.appointment_id) = ?`);
    params.push(Number(req.query.has_prescription));
  }
  const allowed = ['appointment_date', 'time_slot', 'appointment_id'];
  const sort = allowed.includes(req.query.sort) ? req.query.sort : 'appointment_date';
  const order = ['asc', 'desc'].includes(String(req.query.order).toLowerCase()) ? String(req.query.order).toUpperCase() : 'DESC';
  // JOINs, LEFT JOIN, and EXISTS assemble every appointment list field.
  const [rows] = await pool.query(`${appointmentSelect}${where.length ? ` WHERE ${where.join(' AND ')}` : ''}
    ORDER BY a.${sort} ${order}${sort === 'appointment_date' ? `, a.time_slot ${order}` : ''}`, params);
  res.json(rows);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const row = await getAppointment(pool, parseId(req.params.id));
  res.json(row);
}));

router.post('/', asyncHandler(async (req, res) => {
  const input = appointmentInput(req.body || {});
  const connection = await pool.getConnection();
  let id;
  try {
    await connection.beginTransaction();
    await ensureReferences(connection, input.patientId, input.doctorId);
    await ensureNotPast(connection, input.date);
    await lockAndCheckSlot(connection, input.doctorId, input.date, input.slot);
    // INSERT creates a Scheduled appointment after references and availability pass.
    const [result] = await connection.query(`INSERT INTO Appointment
      (patient_id, doctor_id, appointment_date, time_slot, status, reason)
      VALUES (?, ?, ?, ?, 'Scheduled', ?)`,
    [input.patientId, input.doctorId, input.date, input.slot, input.reason]);
    id = result.insertId;
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  res.status(201).json(await getAppointment(pool, id));
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const body = req.body || {};
  const details = {};
  if (!isValidDate(body.appointment_date)) details.appointment_date = 'Required; must be a real date in YYYY-MM-DD format';
  if (!isValidSlot(body.time_slot)) details.time_slot = 'Must be a 30-minute slot from 09:00 through 17:30';
  if (body.reason != null && (typeof body.reason !== 'string' || body.reason.length > 150)) details.reason = 'Maximum 150 characters';
  if (Object.keys(details).length) throw new ApiError(400, 'Invalid input', details);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    // Read the current row to enforce that only Scheduled appointments change.
    const [currentRows] = await connection.query('SELECT appointment_id, patient_id, doctor_id, status FROM Appointment WHERE appointment_id = ?', [id]);
    if (!currentRows.length) throw new ApiError(404, 'Appointment not found');
    const current = currentRows[0];
    if (current.status !== 'Scheduled') throw new ApiError(409, 'Only scheduled appointments can be changed');
    await ensureReferences(connection, current.patient_id, current.doctor_id);
    await ensureNotPast(connection, body.appointment_date);
    await lockAndCheckSlot(connection, current.doctor_id, body.appointment_date, normalizeSlot(body.time_slot), id);
    // UPDATE changes only date, time and reason; patient and doctor remain fixed.
    await connection.query(`UPDATE Appointment SET appointment_date = ?, time_slot = ?, reason = ?
      WHERE appointment_id = ?`, [body.appointment_date, normalizeSlot(body.time_slot), body.reason?.trim() || null, id]);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  res.json(await getAppointment(pool, id));
}));

router.put('/:id/status', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const status = req.body?.status;
  if (!['Completed', 'Cancelled'].includes(status)) throw new ApiError(400, 'Invalid input', { status: 'Must be Completed or Cancelled' });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    // Lock the appointment row so concurrent state changes cannot both succeed.
    const [rows] = await connection.query('SELECT appointment_id, status FROM Appointment WHERE appointment_id = ? FOR UPDATE', [id]);
    if (!rows.length) throw new ApiError(404, 'Appointment not found');
    if (rows[0].status !== 'Scheduled') throw new ApiError(409, `Appointment is already ${rows[0].status}`);
    // UPDATE transitions only a Scheduled appointment.
    await connection.query('UPDATE Appointment SET status = ? WHERE appointment_id = ?', [status, id]);
    if (status === 'Completed') {
      // INSERT ... SELECT with NOT EXISTS idempotently creates one bill at the doctor's fee.
      await connection.query(`INSERT INTO Bill (appointment_id, consultation_charge, medicine_charge, total_amount)
        SELECT a.appointment_id, d.consultation_fee, 0, d.consultation_fee
        FROM Appointment a JOIN Doctor d ON d.doctor_id = a.doctor_id
        WHERE a.appointment_id = ?
          AND NOT EXISTS (SELECT 1 FROM Bill b WHERE b.appointment_id = a.appointment_id)`, [id]);
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  res.json(await getAppointment(pool, id));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  // DELETE relies on the appointment foreign-key cascades for prescription and bill rows.
  const [result] = await pool.query('DELETE FROM Appointment WHERE appointment_id = ?', [id]);
  if (!result.affectedRows) throw new ApiError(404, 'Appointment not found');
  res.json({ message: 'Appointment deleted' });
}));

module.exports = router;
