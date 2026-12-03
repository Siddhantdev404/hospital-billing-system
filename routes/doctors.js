const express = require('express');
const pool = require('../config/db');
const { asyncHandler, ApiError, parseId, requiredString, isPhone, isEmail, isValidDate, isPositiveInt, isValidSlot, escapeLike } = require('./helpers');

const router = express.Router();
const doctorSelect = `SELECT d.doctor_id, d.doctor_name, d.specialization, d.phone, d.email,
  d.dept_id, dep.dept_name, d.consultation_fee, d.joining_date
  FROM Doctor d JOIN Department dep ON dep.dept_id = d.dept_id`;

function doctorBody(body) {
  const details = {};
  if (!requiredString(body.doctor_name, 60)) details.doctor_name = 'Required; maximum 60 characters';
  if (!requiredString(body.specialization, 60)) details.specialization = 'Required; maximum 60 characters';
  if (!isPhone(body.phone)) details.phone = 'Must contain 10 to 15 digits';
  if (body.email != null && body.email !== '' && (!isEmail(body.email) || body.email.length > 80)) details.email = 'Must be a valid email; maximum 80 characters';
  if (!isPositiveInt(body.dept_id)) details.dept_id = 'Must be a positive integer';
  const fee = Number(body.consultation_fee);
  if (body.consultation_fee === '' || body.consultation_fee == null || !Number.isFinite(fee) || fee <= 0 || fee > 99999.99) details.consultation_fee = 'Must be greater than 0 and at most 99999.99';
  if (body.joining_date != null && body.joining_date !== '' && !isValidDate(body.joining_date)) details.joining_date = 'Must be a valid date in YYYY-MM-DD format';
  if (Object.keys(details).length) throw new ApiError(400, 'Invalid input', details);
  return {
    doctor_name: body.doctor_name.trim(), specialization: body.specialization.trim(),
    phone: body.phone, email: body.email || null, dept_id: Number(body.dept_id),
    consultation_fee: fee, joining_date: body.joining_date || null
  };
}

router.get('/', asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.search) { where.push('d.doctor_name LIKE ?'); params.push(`%${escapeLike(req.query.search)}%`); }
  if (req.query.specialization) { where.push('d.specialization LIKE ?'); params.push(`%${escapeLike(req.query.specialization)}%`); }
  if (req.query.dept_id !== undefined && req.query.dept_id !== '') {
    if (!isPositiveInt(req.query.dept_id)) throw new ApiError(400, 'Invalid input', { dept_id: 'Must be a positive integer' });
    where.push('d.dept_id = ?'); params.push(Number(req.query.dept_id));
  }
  for (const [key, op] of [['min_fee', '>='], ['max_fee', '<=']]) {
    if (req.query[key] !== undefined && req.query[key] !== '') {
      const fee = Number(req.query[key]);
      if (!Number.isFinite(fee) || fee < 0) throw new ApiError(400, 'Invalid input', { [key]: 'Must be a non-negative number' });
      where.push(`d.consultation_fee ${op} ?`); params.push(fee);
    }
  }
  const allowed = ['doctor_name', 'consultation_fee', 'joining_date', 'doctor_id'];
  const sort = allowed.includes(req.query.sort) ? req.query.sort : 'doctor_name';
  const order = String(req.query.order).toLowerCase() === 'desc' ? 'DESC' : 'ASC';
  // JOIN returns each doctor with the associated department name.
  const [rows] = await pool.query(`${doctorSelect}${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY d.${sort} ${order}`, params);
  res.json(rows);
}));

router.get('/:id/slots', asyncHandler(async (req, res) => {
  const doctorId = parseId(req.params.id);
  const date = req.query.date;
  if (!isValidDate(date)) throw new ApiError(400, 'Invalid input', { date: 'Required; must be a real date in YYYY-MM-DD format' });
  // Check the doctor exists before looking up appointments for the requested date.
  const [doctors] = await pool.query('SELECT doctor_id FROM Doctor WHERE doctor_id = ?', [doctorId]);
  if (!doctors.length) throw new ApiError(404, 'Doctor not found');
  // Read non-Cancelled bookings; the API formats all 18 half-hour slots below.
  const [bookings] = await pool.query(`SELECT TIME_FORMAT(time_slot, '%H:%i') AS time
    FROM Appointment WHERE doctor_id = ? AND appointment_date = ? AND status <> 'Cancelled'`, [doctorId, date]);
  const unavailable = new Set(bookings.map((row) => row.time));
  const slots = Array.from({ length: 18 }, (_, index) => {
    const minutes = 9 * 60 + index * 30;
    const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    return { time, available: !unavailable.has(time) };
  });
  res.json({ doctor_id: doctorId, date, slots });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  // JOIN produces the doctor detail row with its department label.
  const [rows] = await pool.query(`${doctorSelect} WHERE d.doctor_id = ?`, [id]);
  if (!rows.length) throw new ApiError(404, 'Doctor not found');
  res.json(rows[0]);
}));

router.post('/', asyncHandler(async (req, res) => {
  const body = doctorBody(req.body || {});
  // INSERT creates the doctor, then JOIN returns the public row shape.
  const [result] = await pool.query(`INSERT INTO Doctor
    (doctor_name, specialization, phone, email, dept_id, consultation_fee, joining_date)
    VALUES (?, ?, ?, ?, ?, ?, ?)`, [body.doctor_name, body.specialization, body.phone, body.email, body.dept_id, body.consultation_fee, body.joining_date]);
  const [rows] = await pool.query(`${doctorSelect} WHERE d.doctor_id = ?`, [result.insertId]);
  res.status(201).json(rows[0]);
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const body = doctorBody(req.body || {});
  // UPDATE replaces editable columns, then JOIN returns the complete row.
  const [result] = await pool.query(`UPDATE Doctor SET doctor_name = ?, specialization = ?, phone = ?, email = ?,
    dept_id = ?, consultation_fee = ?, joining_date = ? WHERE doctor_id = ?`,
  [body.doctor_name, body.specialization, body.phone, body.email, body.dept_id, body.consultation_fee, body.joining_date, id]);
  if (!result.affectedRows) {
    const [existing] = await pool.query('SELECT doctor_id FROM Doctor WHERE doctor_id = ?', [id]);
    if (!existing.length) throw new ApiError(404, 'Doctor not found');
  }
  const [rows] = await pool.query(`${doctorSelect} WHERE d.doctor_id = ?`, [id]);
  res.json(rows[0]);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  // DELETE relies on foreign keys to block removal of doctors with appointments.
  const [result] = await pool.query('DELETE FROM Doctor WHERE doctor_id = ?', [id]);
  if (!result.affectedRows) throw new ApiError(404, 'Doctor not found');
  res.json({ message: 'Doctor deleted' });
}));

module.exports = router;
