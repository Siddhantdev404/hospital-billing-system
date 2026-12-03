require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const pool = require('./config/db');
const { ApiError, mapDbError } = require('./routes/helpers');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const routeNames = [
  'departments', 'doctors', 'patients', 'medicines',
  'appointments', 'prescriptions', 'bills', 'reports'
];

routeNames.forEach((name) => {
  app.use(`/api/${name}`, require(`./routes/${name}`));
});

app.get('/api/health', async (req, res, next) => {
  try {
    // Read the database identity and server version to verify connectivity.
    const [rows] = await pool.query('SELECT DATABASE() AS database_name, VERSION() AS version');
    res.json({ status: 'ok', database: rows[0].database_name, version: rows[0].version });
  } catch (error) {
    next(error);
  }
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err instanceof ApiError) {
    const response = { error: err.message };
    if (err.details) response.details = err.details;
    return res.status(err.status).json(response);
  }

  const mapped = mapDbError(err);
  if (mapped.status === 500) console.error(err);
  const response = { error: mapped.message };
  if (mapped.details) response.details = mapped.details;
  return res.status(mapped.status).json(response);
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Hospital billing API listening on port ${port}`));
