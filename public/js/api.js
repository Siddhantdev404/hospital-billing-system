export class ApiError extends Error {
  constructor(message, status = 0, code = '', fields = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

const fallbackErrors = {
  400: 'Check the information you entered and try again.',
  404: 'This record or endpoint could not be found.',
  409: 'The record conflicts with existing hospital data.',
  422: 'Some of the information did not pass validation.',
  500: 'The server could not complete the request. Please try again.'
};

const errorCodes = {
  DOCTOR_DOUBLE_BOOKED: 'This doctor already has an appointment at the selected time.',
  DUPLICATE_RECORD: 'A record with these details already exists.',
  FOREIGN_KEY_CONSTRAINT: 'Related records must be removed or reassigned first.',
  ER_DUP_ENTRY: 'A record with these details already exists.',
  ER_ROW_IS_REFERENCED_2: 'Related records must be removed or reassigned first.',
  ER_NO_REFERENCED_ROW_2: 'A selected related record no longer exists.'
};

export function createLiveApi({ apiBaseUrl, requestTimeoutMs }) {
  const base = apiBaseUrl.replace(/\/+$/, '');
  const idPath = id => '/' + encodeURIComponent(id);

  async function request(path, { method = 'GET', query, body } = {}) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(query || {})) {
      if (value !== '' && value !== null && value !== undefined) search.set(key, value);
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);
    try {
      const response = await fetch(base + path + (search.size ? '?' + search : ''), {
        method,
        signal: controller.signal,
        headers: body === undefined ? { Accept: 'application/json' } :
          { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
      if (response.status === 204) return null;
      const raw = await response.text();
      let payload = null;
      try { payload = raw ? JSON.parse(raw) : null; } catch { /* HTML errors are not shown to the user. */ }
      if (!response.ok) {
        const info = payload?.error || payload;
        const code = info?.code || '';
        throw new ApiError(errorCodes[code] || info?.message || fallbackErrors[response.status] || fallbackErrors[500],
          response.status, code, info?.fields);
      }
      if (raw && payload === null) throw new ApiError('The API returned an unexpected response. Check the configured API URL.', response.status);
      return payload;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error.name === 'AbortError') throw new ApiError('The request timed out. Please try again.');
      throw new ApiError('Unable to reach the hospital API. Check the connection and API URL.');
    } finally {
      clearTimeout(timeout);
    }
  }

  function unwrap(payload) {
    return payload && Object.hasOwn(payload, 'data') ? payload.data : payload;
  }

  return {
    async list(resource, query = {}) {
      const payload = await request('/' + resource, { query });
      const rows = unwrap(payload);
      if (!Array.isArray(rows)) throw new ApiError('The API list response did not contain an array of records.');
      if (payload?.pagination?.total !== undefined) {
        const total = Number(payload.pagination.total);
        if (Number.isInteger(total) && total >= rows.length) return { rows, total };
        throw new ApiError('The API returned an invalid pagination total.');
      }
      const limit = Number(query.limit) || rows.length;
      const offset = ((Number(query.page) || 1) - 1) * limit;
      return { rows: rows.slice(offset, offset + limit), total: rows.length };
    },
    async get(resource, id) {
      return unwrap(await request('/' + resource + idPath(id)));
    },
    async create(resource, body) {
      return unwrap(await request('/' + resource, { method: 'POST', body }));
    },
    async update(resource, id, body) {
      return unwrap(await request('/' + resource + idPath(id), { method: 'PUT', body }));
    },
    remove: (resource, id) => request('/' + resource + idPath(id), { method: 'DELETE' }),
    appointmentStatus: (id, status) => request('/appointments' + idPath(id) + '/status', { method: 'PUT', body: { status } }),
    pay: (id, payment_mode) => request('/bills' + idPath(id) + '/pay', { method: 'PUT', body: { payment_mode } }),
    async prescriptionItems(id) {
      const items = unwrap(await request('/prescriptions' + idPath(id) + '/items'));
      if (!Array.isArray(items)) throw new ApiError('The prescription items response did not contain an array.');
      return items;
    },
    async report(name, query) {
      const report = unwrap(await request('/reports/' + encodeURIComponent(name), { query }));
      if (!Array.isArray(report?.rows) || !report.summary || typeof report.summary !== 'object') {
        throw new ApiError('The report response must include rows and summary. Check the report contract.');
      }
      return report;
    }
  };
}

export async function allRecords(api, resource, filters = {}) {
  const limit = 100;
  const first = await api.list(resource, { ...filters, page: 1, limit });
  const rows = [...first.rows];
  let page = 2;
  while (rows.length < first.total) {
    const next = await api.list(resource, { ...filters, page, limit });
    if (!next.rows.length) break;
    rows.push(...next.rows);
    page += 1;
  }
  return rows;
}
