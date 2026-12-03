const express = require('express');
const pool = require('../config/db');
const { asyncHandler, ApiError, parseId, requiredString, escapeLike } = require('./helpers');

const router = express.Router();
const rowSql = `SELECT d.dept_id, d.dept_name, d.location, COUNT(doc.doctor_id) AS doctor_count
  FROM Department d LEFT JOIN Doctor doc ON doc.dept_id = d.dept_id`;

function invalid(details) {
  throw new ApiError(400, 'Invalid input', details);
}

function departmentBody(body) {
  const details = {};
  if (!requiredString(body.dept_name, 50)) details.dept_name = 'Required; maximum 50 characters';
  if (body.location != null && (typeof body.location !== 'string' || body.location.length > 50)) {
    details.location = 'Maximum 50 characters';
  }
  if (Object.keys(details).length) invalid(details);
  return { dept_name: body.dept_name.trim(), location: body.location?.trim() || null };
}

function orderBy(query, allowed, fallback) {
  const sort = allowed.includes(query.sort) ? query.sort : fallback;
  const order = String(query.order).toLowerCase() === 'desc' ? 'DESC' : 'ASC';
  return { sort, order };
}

router.get('/', asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.search) {
    const search = `%${escapeLike(req.query.search)}%`;
    where.push('(d.dept_name LIKE ? OR d.location LIKE ?)');
    params.push(search, search);
  }
  const { sort, order } = orderBy(req.query, ['dept_name', 'dept_id'], 'dept_name');
  const sql = `${rowSql}${where.length ? ` WHERE ${where.join(' AND ')}` : ''}
    GROUP BY d.dept_id, d.dept_name, d.location ORDER BY d.${sort} ${order}`;
  // LEFT JOIN and COUNT keep departments with no doctors in the list.
  const [rows] = await pool.query(sql, params);
  res.json(rows);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  // LEFT JOIN and COUNT return the department row shape with its doctor count.
  const [rows] = await pool.query(`${rowSql} WHERE d.dept_id = ? GROUP BY d.dept_id, d.dept_name, d.location`, [id]);
  if (!rows.length) throw new ApiError(404, 'Department not found');
  res.json(rows[0]);
}));

router.post('/', asyncHandler(async (req, res) => {
  const body = departmentBody(req.body || {});
  // INSERT creates one department; the following SELECT returns its list row shape.
  const [result] = await pool.query('INSERT INTO Department (dept_name, location) VALUES (?, ?)', [body.dept_name, body.location]);
  const [rows] = await pool.query(`${rowSql} WHERE d.dept_id = ? GROUP BY d.dept_id, d.dept_name, d.location`, [result.insertId]);
  res.status(201).json(rows[0]);
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const body = departmentBody(req.body || {});
  // UPDATE changes editable columns; a follow-up SELECT returns the complete row.
  const [result] = await pool.query('UPDATE Department SET dept_name = ?, location = ? WHERE dept_id = ?', [body.dept_name, body.location, id]);
  if (!result.affectedRows) {
    // A no-op UPDATE can report zero changed rows; check existence before returning 404.
    const [existing] = await pool.query('SELECT dept_id FROM Department WHERE dept_id = ?', [id]);
    if (!existing.length) throw new ApiError(404, 'Department not found');
  }
  const [rows] = await pool.query(`${rowSql} WHERE d.dept_id = ? GROUP BY d.dept_id, d.dept_name, d.location`, [id]);
  res.json(rows[0]);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  // DELETE relies on the Department-to-Doctor foreign key to block in-use rows.
  const [result] = await pool.query('DELETE FROM Department WHERE dept_id = ?', [id]);
  if (!result.affectedRows) throw new ApiError(404, 'Department not found');
  res.json({ message: 'Department deleted' });
}));

module.exports = router;
