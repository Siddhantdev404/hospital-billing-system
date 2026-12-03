const express = require('express');
const pool = require('../config/db');
const { asyncHandler, ApiError, parseId, isPositiveInt, isValidDate, requiredString, escapeLike } = require('./helpers');

const router = express.Router();
const prescriptionSelect = `SELECT pr.prescription_id, pr.appointment_id, a.patient_id, p.patient_name,
  d.doctor_name, a.appointment_date, pr.diagnosis, pr.issued_on,
  COUNT(pi.medicine_id) AS item_count,
  COALESCE(SUM(pi.quantity * m.unit_price), 0) AS items_total
  FROM Prescription pr
  JOIN Appointment a ON a.appointment_id = pr.appointment_id
  JOIN Patient p ON p.patient_id = a.patient_id
  JOIN Doctor d ON d.doctor_id = a.doctor_id
  LEFT JOIN PrescriptionItem pi ON pi.prescription_id = pr.prescription_id
  LEFT JOIN Medicine m ON m.medicine_id = pi.medicine_id`;
function validateItems(items) {
  const details = {};
  if (!Array.isArray(items) || items.length < 1) {
    throw new ApiError(400, 'Invalid input', { items: 'Must include at least one medicine' });
  }
  const seen = new Set();
  const clean = items.map((item, index) => {
    const field = `items.${index}`;
    if (!item || !isPositiveInt(item.medicine_id)) details[`${field}.medicine_id`] = 'Must be a positive integer';
    if (!isPositiveInt(item?.quantity)) details[`${field}.quantity`] = 'Must be an integer greater than 0';
    if (item?.dosage != null && (typeof item.dosage !== 'string' || item.dosage.length > 40)) details[`${field}.dosage`] = 'Maximum 40 characters';
    if (item?.days != null && item.days !== '' && !isPositiveInt(item.days)) details[`${field}.days`] = 'Must be an integer greater than 0';
    if (item && isPositiveInt(item.medicine_id)) {
      const medicineId = Number(item.medicine_id);
      if (seen.has(medicineId)) details.items = 'A medicine can appear only once in a prescription';
      seen.add(medicineId);
    }
    return {
      medicine_id: Number(item?.medicine_id), quantity: Number(item?.quantity),
      dosage: item?.dosage?.trim() || null,
      days: item?.days === '' || item?.days == null ? null : Number(item.days)
    };
  });
  if (Object.keys(details).length) throw new ApiError(400, 'Invalid input', details);
  return clean;
}

function validatePrescription(body, includeAppointment) {
  const details = {};
  if (includeAppointment && !isPositiveInt(body.appointment_id)) details.appointment_id = 'Must be a positive integer';
  if (!requiredString(body.diagnosis, 150)) details.diagnosis = 'Required; maximum 150 characters';
  if (Object.keys(details).length) throw new ApiError(400, 'Invalid input', details);
  return {
    appointmentId: includeAppointment ? Number(body.appointment_id) : undefined,
    diagnosis: body.diagnosis.trim(), items: validateItems(body.items)
  };
}

async function getPrescription(db, id) {
  // JOINs, COUNT and SUM produce the prescription list shape.
  const [rows] = await db.query(`${prescriptionSelect}
    WHERE pr.prescription_id = ?
    GROUP BY pr.prescription_id, pr.appointment_id, a.patient_id, p.patient_name,
      d.doctor_name, a.appointment_date, pr.diagnosis, pr.issued_on`, [id]);
  if (!rows.length) throw new ApiError(404, 'Prescription not found');
  // JOINs return each medicine with its computed line total.
  const [items] = await db.query(`SELECT m.medicine_id, m.medicine_name, m.unit_price,
      pi.quantity, pi.dosage, pi.days, pi.quantity * m.unit_price AS line_total
    FROM PrescriptionItem pi JOIN Medicine m ON m.medicine_id = pi.medicine_id
    WHERE pi.prescription_id = ? ORDER BY m.medicine_name`, [id]);
  return { ...rows[0], items };
}

async function assertPrescriptionEditable(connection, prescriptionId) {
  // JOIN the bill through the appointment to reject changes to a paid bill.
  const [rows] = await connection.query(`SELECT pr.appointment_id, b.payment_status
    FROM Prescription pr LEFT JOIN Bill b ON b.appointment_id = pr.appointment_id
    WHERE pr.prescription_id = ? FOR UPDATE`, [prescriptionId]);
  if (!rows.length) throw new ApiError(404, 'Prescription not found');
  if (rows[0].payment_status === 'Paid') throw new ApiError(409, 'Bill is already paid; prescription cannot be changed');
  return rows[0].appointment_id;
}

async function insertItems(connection, prescriptionId, items) {
  for (const item of items) {
    // INSERT one validated prescription item with a parameterized medicine reference.
    await connection.query(`INSERT INTO PrescriptionItem
      (prescription_id, medicine_id, quantity, dosage, days) VALUES (?, ?, ?, ?, ?)`,
    [prescriptionId, item.medicine_id, item.quantity, item.dosage, item.days]);
  }
}

async function recalculateBill(connection, appointmentId) {
  // Aggregate prescription line totals and update only an existing Pending bill.
  await connection.query(`UPDATE Bill
    SET medicine_charge = (SELECT COALESCE(SUM(pi.quantity * m.unit_price), 0)
          FROM PrescriptionItem pi
          JOIN Medicine m ON m.medicine_id = pi.medicine_id
          JOIN Prescription pr ON pr.prescription_id = pi.prescription_id
          WHERE pr.appointment_id = ?),
        total_amount = consultation_charge + (SELECT COALESCE(SUM(pi.quantity * m.unit_price), 0)
          FROM PrescriptionItem pi
          JOIN Medicine m ON m.medicine_id = pi.medicine_id
          JOIN Prescription pr ON pr.prescription_id = pi.prescription_id
          WHERE pr.appointment_id = ?)
    WHERE appointment_id = ? AND payment_status = 'Pending'`, [appointmentId, appointmentId, appointmentId]);
}

async function withTransaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

router.get('/', asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.patient) { where.push('p.patient_name LIKE ?'); params.push(`%${escapeLike(req.query.patient)}%`); }
  for (const key of ['from', 'to']) {
    if (req.query[key] !== undefined && req.query[key] !== '') {
      if (!isValidDate(req.query[key])) {
        throw new ApiError(400, 'Invalid input', { [key]: 'Must be a real date in YYYY-MM-DD format' });
      }
      where.push(`pr.issued_on ${key === 'from' ? '>=' : '<='} ?`); params.push(req.query[key]);
    }
  }
  // JOINs with COUNT and SUM return prescription totals for optional filters.
  const [rows] = await pool.query(`${prescriptionSelect}${where.length ? ` WHERE ${where.join(' AND ')}` : ''}
    GROUP BY pr.prescription_id, pr.appointment_id, a.patient_id, p.patient_name,
      d.doctor_name, a.appointment_date, pr.diagnosis, pr.issued_on
    ORDER BY pr.issued_on DESC, pr.prescription_id DESC`, params);
  res.json(rows);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  res.json(await getPrescription(pool, parseId(req.params.id)));
}));

router.post('/', asyncHandler(async (req, res) => {
  const input = validatePrescription(req.body || {}, true);
  const id = await withTransaction(async (connection) => {
    // Lock the appointment and verify it is Completed and has no prescription.
    const [appointments] = await connection.query(`SELECT a.appointment_id, a.status, pr.prescription_id, b.payment_status
      FROM Appointment a LEFT JOIN Prescription pr ON pr.appointment_id = a.appointment_id
      LEFT JOIN Bill b ON b.appointment_id = a.appointment_id
      WHERE a.appointment_id = ? FOR UPDATE`, [input.appointmentId]);
    if (!appointments.length) throw new ApiError(404, 'Appointment not found');
    if (appointments[0].status !== 'Completed') throw new ApiError(409, 'Prescription can only be added to a completed appointment');
    if (appointments[0].prescription_id) throw new ApiError(409, 'This appointment already has a prescription');
    if (appointments[0].payment_status === 'Paid') throw new ApiError(409, 'Bill is already paid; prescription cannot be changed');
    // INSERT creates the prescription after appointment state checks.
    const [result] = await connection.query('INSERT INTO Prescription (appointment_id, diagnosis) VALUES (?, ?)', [input.appointmentId, input.diagnosis]);
    await insertItems(connection, result.insertId, input.items);
    await recalculateBill(connection, input.appointmentId);
    return result.insertId;
  });
  res.status(201).json(await getPrescription(pool, id));
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const input = validatePrescription(req.body || {}, false);
  await withTransaction(async (connection) => {
    const appointmentId = await assertPrescriptionEditable(connection, id);
    // UPDATE replaces the diagnosis after locking and checking the related bill.
    await connection.query('UPDATE Prescription SET diagnosis = ? WHERE prescription_id = ?', [input.diagnosis, id]);
    // DELETE removes the old item set before the replacement items are inserted.
    await connection.query('DELETE FROM PrescriptionItem WHERE prescription_id = ?', [id]);
    await insertItems(connection, id, input.items);
    await recalculateBill(connection, appointmentId);
  });
  res.json(await getPrescription(pool, id));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  await withTransaction(async (connection) => {
    const appointmentId = await assertPrescriptionEditable(connection, id);
    // DELETE cascades the prescription items, then the bill is recalculated to zero medicine charge.
    await connection.query('DELETE FROM Prescription WHERE prescription_id = ?', [id]);
    await recalculateBill(connection, appointmentId);
  });
  res.json({ message: 'Prescription deleted' });
}));

router.post('/:id/items', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const items = validateItems([req.body || {}]);
  await withTransaction(async (connection) => {
    const appointmentId = await assertPrescriptionEditable(connection, id);
    // Check for an existing medicine before inserting the composite-key item.
    const [existing] = await connection.query('SELECT medicine_id FROM PrescriptionItem WHERE prescription_id = ? AND medicine_id = ?', [id, items[0].medicine_id]);
    if (existing.length) throw new ApiError(409, 'Medicine already exists in this prescription');
    await insertItems(connection, id, items);
    await recalculateBill(connection, appointmentId);
  });
  res.json(await getPrescription(pool, id));
}));

router.delete('/:id/items/:medicine_id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const medicineId = parseId(req.params.medicine_id);
  await withTransaction(async (connection) => {
    const appointmentId = await assertPrescriptionEditable(connection, id);
    // Confirm the requested item exists before checking the minimum item count.
    const [items] = await connection.query('SELECT medicine_id FROM PrescriptionItem WHERE prescription_id = ? AND medicine_id = ?', [id, medicineId]);
    if (!items.length) throw new ApiError(404, 'Prescription item not found');
    // COUNT enforces the rule that every prescription retains one or more medicines.
    const [counts] = await connection.query('SELECT COUNT(*) AS item_count FROM PrescriptionItem WHERE prescription_id = ?', [id]);
    if (counts[0].item_count <= 1) throw new ApiError(409, 'A prescription needs at least one medicine');
    // DELETE removes this medicine item, followed by the pending bill recalculation.
    await connection.query('DELETE FROM PrescriptionItem WHERE prescription_id = ? AND medicine_id = ?', [id, medicineId]);
    await recalculateBill(connection, appointmentId);
  });
  res.json(await getPrescription(pool, id));
}));

module.exports = router;
