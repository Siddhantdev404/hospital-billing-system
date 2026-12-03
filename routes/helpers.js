const SLOT_TIMES = Array.from({ length: 18 }, (_, index) => {
  const minutes = 9 * 60 + index * 30;
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0');
  const remainder = String(minutes % 60).padStart(2, '0');
  return `${hours}:${remainder}`;
});

function asyncHandler(fn) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isValidSlot(value) {
  return typeof value === 'string' && SLOT_TIMES.includes(value);
}

function isPhone(value) {
  return typeof value === 'string' && /^\d{10,15}$/.test(value);
}

function isEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isPositiveInt(value) {
  return /^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value)) && Number(value) > 0;
}

function requiredString(value, maxLength) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLength;
}

function parseId(value) {
  if (!isPositiveInt(value)) throw new ApiError(400, 'ID must be a positive integer', { id: 'Must be a positive integer' });
  return Number(value);
}

function normalizeSlot(value) {
  return typeof value === 'string' && /^\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
}

function escapeLike(text) {
  return String(text).replace(/[\\%_]/g, '\\$&');
}

function mapDbError(err) {
  if (err && err.code === 'ER_DUP_ENTRY') {
    const text = `${err.message || ''} ${err.sqlMessage || ''}`.toLowerCase();
    const fields = [
      ['phone', 'Phone'], ['email', 'Email'],
      ['dept_name', 'Department name'], ['medicine_name', 'Medicine name']
    ];
    const match = fields.find(([key]) => text.includes(key));
    return { status: 409, message: `${match ? match[1] : 'Value'} already exists` };
  }
  if (err && err.code === 'ER_ROW_IS_REFERENCED_2') {
    return { status: 409, message: 'Cannot delete: this record is used by other records' };
  }
  if (err && err.code === 'ER_NO_REFERENCED_ROW_2') {
    return { status: 400, message: 'Referenced record does not exist' };
  }
  if (err && (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED' || err.code === 'ER_CONSTRAINT_FAILED')) {
    return { status: 400, message: 'Value rejected by a database rule' };
  }
  if (err && err.sqlState === '45000') {
    return { status: 409, message: err.sqlMessage || err.message };
  }
  return { status: 500, message: 'Internal server error' };
}

module.exports = {
  asyncHandler, ApiError, isValidDate, isValidSlot, isPhone, isEmail,
  isPositiveInt, requiredString, parseId, normalizeSlot, escapeLike, mapDbError
};
