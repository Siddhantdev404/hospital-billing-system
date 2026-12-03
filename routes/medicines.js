const express = require('express');
const pool = require('../config/db');
const { asyncHandler, ApiError, parseId, requiredString, escapeLike } = require('./helpers');

const router = express.Router();

function medicineBody(body) {
  const details = {};
  if (!requiredString(body.medicine_name, 60)) details.medicine_name = 'Required; maximum 60 characters';
  const price = Number(body.unit_price);
  if (body.unit_price === '' || body.unit_price == null || !Number.isFinite(price) || price < 0 || price > 99999.99) {
    details.unit_price = 'Must be a number from 0 to 99999.99';
  }
  if (Object.keys(details).length) throw new ApiError(400, 'Invalid input', details);
  return { medicine_name: body.medicine_name.trim(), unit_price: price };
}

function sortOrder(query) {
  const sort = ['medicine_name', 'unit_price'].includes(query.sort) ? query.sort : 'medicine_name';
  return { sort, order: String(query.order).toLowerCase() === 'desc' ? 'DESC' : 'ASC' };
}

router.get('/', asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.search) { where.push('medicine_name LIKE ?'); params.push(`%${escapeLike(req.query.search)}%`); }
  for (const [key, op] of [['min_price', '>='], ['max_price', '<=']]) {
    if (req.query[key] !== undefined && req.query[key] !== '') {
      const n = Number(req.query[key]);
      if (!Number.isFinite(n) || n < 0) throw new ApiError(400, 'Invalid input', { [key]: 'Must be a non-negative number' });
      where.push(`unit_price ${op} ?`); params.push(n);
    }
  }
  const { sort, order } = sortOrder(req.query);
  // A filtered, whitelisted medicine query returns the contract list fields.
  const [rows] = await pool.query(`SELECT medicine_id, medicine_name, unit_price FROM Medicine${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY ${sort} ${order}`, params);
  res.json(rows);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  // Select one medicine by its validated primary key.
  const [rows] = await pool.query('SELECT medicine_id, medicine_name, unit_price FROM Medicine WHERE medicine_id = ?', [id]);
  if (!rows.length) throw new ApiError(404, 'Medicine not found');
  res.json(rows[0]);
}));

router.post('/', asyncHandler(async (req, res) => {
  const body = medicineBody(req.body || {});
  // INSERT creates a medicine; SELECT returns its list row shape.
  const [result] = await pool.query('INSERT INTO Medicine (medicine_name, unit_price) VALUES (?, ?)', [body.medicine_name, body.unit_price]);
  const [rows] = await pool.query('SELECT medicine_id, medicine_name, unit_price FROM Medicine WHERE medicine_id = ?', [result.insertId]);
  res.status(201).json(rows[0]);
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const body = medicineBody(req.body || {});
  // UPDATE edits the medicine, then SELECT returns its current row.
  const [result] = await pool.query('UPDATE Medicine SET medicine_name = ?, unit_price = ? WHERE medicine_id = ?', [body.medicine_name, body.unit_price, id]);
  if (!result.affectedRows) {
    const [existing] = await pool.query('SELECT medicine_id FROM Medicine WHERE medicine_id = ?', [id]);
    if (!existing.length) throw new ApiError(404, 'Medicine not found');
  }
  const [rows] = await pool.query('SELECT medicine_id, medicine_name, unit_price FROM Medicine WHERE medicine_id = ?', [id]);
  res.json(rows[0]);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  // DELETE lets the foreign key reject a medicine referenced by prescription items.
  const [result] = await pool.query('DELETE FROM Medicine WHERE medicine_id = ?', [id]);
  if (!result.affectedRows) throw new ApiError(404, 'Medicine not found');
  res.json({ message: 'Medicine deleted' });
}));

module.exports = router;
