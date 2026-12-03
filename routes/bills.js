const express = require('express');
const pool = require('../config/db');
const { asyncHandler, ApiError, parseId, isValidDate, escapeLike } = require('./helpers');

const router = express.Router();
const modes = ['Cash', 'Card', 'UPI'];
const billSelect = `SELECT b.bill_id, b.appointment_id, p.patient_id, p.patient_name,
  d.doctor_name, a.appointment_date, b.consultation_charge, b.medicine_charge,
  b.total_amount, b.payment_status, b.payment_mode, b.bill_date
  FROM Bill b JOIN Appointment a ON a.appointment_id = b.appointment_id
  JOIN Patient p ON p.patient_id = a.patient_id
  JOIN Doctor d ON d.doctor_id = a.doctor_id`;
async function getBill(db, id) {
  // JOINs return the bill fields and their patient, doctor and appointment context.
  const [rows] = await db.query(`${billSelect} WHERE b.bill_id = ?`, [id]);
  if (!rows.length) throw new ApiError(404, 'Bill not found');
  // JOINs provide item names and line totals; an appointment without a prescription has no items.
  const [items] = await db.query(`SELECT m.medicine_name, pi.quantity, m.unit_price,
      pi.quantity * m.unit_price AS line_total
    FROM Prescription pr JOIN PrescriptionItem pi ON pi.prescription_id = pr.prescription_id
    JOIN Medicine m ON m.medicine_id = pi.medicine_id
    WHERE pr.appointment_id = ? ORDER BY m.medicine_name`, [rows[0].appointment_id]);
  return { ...rows[0], items };
}

router.get('/', asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.payment_status) {
    if (!['Pending', 'Paid'].includes(req.query.payment_status)) throw new ApiError(400, 'Invalid input', { payment_status: 'Must be Pending or Paid' });
    where.push('b.payment_status = ?'); params.push(req.query.payment_status);
  }
  if (req.query.payment_mode) {
    if (!modes.includes(req.query.payment_mode)) throw new ApiError(400, 'Invalid input', { payment_mode: 'Must be Cash, Card or UPI' });
    where.push('b.payment_mode = ?'); params.push(req.query.payment_mode);
  }
  for (const key of ['from', 'to']) {
    if (req.query[key] !== undefined && req.query[key] !== '') {
      if (!isValidDate(req.query[key])) throw new ApiError(400, 'Invalid input', { [key]: 'Must be a real date in YYYY-MM-DD format' });
      where.push(`b.bill_date ${key === 'from' ? '>=' : '<='} ?`); params.push(req.query[key]);
    }
  }
  for (const [key, op] of [['min_amount', '>='], ['max_amount', '<=']]) {
    if (req.query[key] !== undefined && req.query[key] !== '') {
      const amount = Number(req.query[key]);
      if (!Number.isFinite(amount) || amount < 0) throw new ApiError(400, 'Invalid input', { [key]: 'Must be a non-negative number' });
      where.push(`b.total_amount ${op} ?`); params.push(amount);
    }
  }
  if (req.query.patient) { where.push('p.patient_name LIKE ?'); params.push(`%${escapeLike(req.query.patient)}%`); }
  // JOINs return bill list rows after combining each optional filter with AND.
  const [rows] = await pool.query(`${billSelect}${where.length ? ` WHERE ${where.join(' AND ')}` : ''}
    ORDER BY b.bill_date DESC, b.bill_id DESC`, params);
  res.json(rows);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  res.json(await getBill(pool, parseId(req.params.id)));
}));

router.put('/:id/pay', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const mode = req.body?.payment_mode;
  if (!modes.includes(mode)) throw new ApiError(400, 'Invalid input', { payment_mode: 'Must be Cash, Card or UPI' });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    // Lock the bill before checking its current payment state.
    const [rows] = await connection.query('SELECT payment_status FROM Bill WHERE bill_id = ? FOR UPDATE', [id]);
    if (!rows.length) throw new ApiError(404, 'Bill not found');
    if (rows[0].payment_status === 'Paid') throw new ApiError(409, 'Bill is already paid');
    // UPDATE marks a pending bill paid and stores the selected payment mode.
    await connection.query("UPDATE Bill SET payment_status = 'Paid', payment_mode = ? WHERE bill_id = ?", [mode, id]);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  res.json(await getBill(pool, id));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  // DELETE removes this bill without changing its appointment.
  const [result] = await pool.query('DELETE FROM Bill WHERE bill_id = ?', [id]);
  if (!result.affectedRows) throw new ApiError(404, 'Bill not found');
  res.json({ message: 'Bill deleted' });
}));

module.exports = router;
