const express = require('express');
const pool = require('../config/db');
const { asyncHandler, ApiError, parseId, requiredString, isValidDate, isPhone, escapeLike } = require('./helpers');

const router = express.Router();
const genders = ['Male', 'Female', 'Other'];
const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const patientColumns = 'patient_id, patient_name, gender, dob, phone, address, blood_group, registered_on';

function patientBody(body) {
  const details = {};
  if (!requiredString(body.patient_name, 60)) details.patient_name = 'Required; maximum 60 characters';
  if (!genders.includes(body.gender)) details.gender = 'Must be Male, Female or Other';
  if (!isValidDate(body.dob)) details.dob = 'Required; must be a valid date in YYYY-MM-DD format';
  else if (body.dob > new Date().toISOString().slice(0, 10)) details.dob = 'Cannot be in the future';
  if (!isPhone(body.phone)) details.phone = 'Must contain 10 to 15 digits';
  if (body.address != null && (typeof body.address !== 'string' || body.address.length > 120)) details.address = 'Maximum 120 characters';
  if (body.blood_group != null && body.blood_group !== '' && !bloodGroups.includes(body.blood_group)) details.blood_group = 'Invalid blood group';
  if (Object.keys(details).length) throw new ApiError(400, 'Invalid input', details);
  return {
    patient_name: body.patient_name.trim(), gender: body.gender, dob: body.dob,
    phone: body.phone, address: body.address?.trim() || null, blood_group: body.blood_group || null
  };
}

router.get('/', asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.search) {
    const search = `%${escapeLike(req.query.search)}%`;
    where.push('(patient_name LIKE ? OR phone LIKE ?)'); params.push(search, search);
  }
  if (req.query.gender) {
    if (!genders.includes(req.query.gender)) throw new ApiError(400, 'Invalid input', { gender: 'Invalid gender' });
    where.push('gender = ?'); params.push(req.query.gender);
  }
  if (req.query.blood_group) {
    if (!bloodGroups.includes(req.query.blood_group)) throw new ApiError(400, 'Invalid input', { blood_group: 'Invalid blood group' });
    where.push('blood_group = ?'); params.push(req.query.blood_group);
  }
  for (const [key, op] of [['from', '>='], ['to', '<=']]) {
    if (req.query[key] !== undefined && req.query[key] !== '') {
      if (!isValidDate(req.query[key])) throw new ApiError(400, 'Invalid input', { [key]: 'Must be a real date in YYYY-MM-DD format' });
      where.push(`registered_on ${op} ?`); params.push(req.query[key]);
    }
  }
  const allowed = ['patient_name', 'registered_on', 'dob', 'patient_id'];
  const sort = allowed.includes(req.query.sort) ? req.query.sort : 'patient_name';
  const order = String(req.query.order).toLowerCase() === 'desc' ? 'DESC' : 'ASC';
  // Apply all patient filters with AND and sort through a fixed whitelist.
  const [rows] = await pool.query(`SELECT ${patientColumns} FROM Patient${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY ${sort} ${order}`, params);
  res.json(rows);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  // Select one patient using the contract list row shape.
  const [rows] = await pool.query(`SELECT ${patientColumns} FROM Patient WHERE patient_id = ?`, [id]);
  if (!rows.length) throw new ApiError(404, 'Patient not found');
  res.json(rows[0]);
}));

router.post('/', asyncHandler(async (req, res) => {
  const body = patientBody(req.body || {});
  // INSERT omits registered_on so the database default supplies the value.
  const [result] = await pool.query(`INSERT INTO Patient (patient_name, gender, dob, phone, address, blood_group)
    VALUES (?, ?, ?, ?, ?, ?)`, [body.patient_name, body.gender, body.dob, body.phone, body.address, body.blood_group]);
  const [rows] = await pool.query(`SELECT ${patientColumns} FROM Patient WHERE patient_id = ?`, [result.insertId]);
  res.status(201).json(rows[0]);
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const body = patientBody(req.body || {});
  // UPDATE edits the patient; a follow-up SELECT includes the database date.
  const [result] = await pool.query(`UPDATE Patient SET patient_name = ?, gender = ?, dob = ?, phone = ?, address = ?, blood_group = ?
    WHERE patient_id = ?`, [body.patient_name, body.gender, body.dob, body.phone, body.address, body.blood_group, id]);
  if (!result.affectedRows) {
    const [existing] = await pool.query('SELECT patient_id FROM Patient WHERE patient_id = ?', [id]);
    if (!existing.length) throw new ApiError(404, 'Patient not found');
  }
  const [rows] = await pool.query(`SELECT ${patientColumns} FROM Patient WHERE patient_id = ?`, [id]);
  res.json(rows[0]);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  // DELETE relies on patient foreign keys to block removal with appointments.
  const [result] = await pool.query('DELETE FROM Patient WHERE patient_id = ?', [id]);
  if (!result.affectedRows) throw new ApiError(404, 'Patient not found');
  res.json({ message: 'Patient deleted' });
}));

module.exports = router;
