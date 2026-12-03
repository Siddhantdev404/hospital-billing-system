function withParams(url, params = {}) {
  const target = new URL(url, window.location.origin);
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') target.searchParams.set(key, value);
  });
  return `${target.pathname}${target.search}`;
}

async function request(method, url, body, params) {
  const options = { method, headers: { Accept: 'application/json' } };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const response = await fetch(method === 'GET' ? withParams(url, params) : url, options);
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error || `Request failed (${response.status})`);
    error.status = response.status;
    error.details = data?.details;
    throw error;
  }
  return data;
}

export const api = {
  get(url, params) { return request('GET', url, undefined, params); },
  post(url, body) { return request('POST', url, body); },
  put(url, body) { return request('PUT', url, body); },
  del(url) { return request('DELETE', url); }
};
