// Thin fetch wrapper shared by the whole app.
//
// - Adds JSON headers automatically for requests with a body.
// - Throws ApiError (with parsed JSON body) on non-2xx responses, so callers
//   can `catch` and show `err.detail` to the user.
// - Calls `onUnauthorized` (set once from AuthContext) when the session has
//   expired, so the app can drop back to the login screen.

export class ApiError extends Error {
  constructor(status, data) {
    super(data?.detail || `Request failed with status ${status}`);
    this.status = status;
    this.data = data;
  }
}

let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

export async function apiFetch(url, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (opts.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, { ...opts, headers });

  if (res.status === 401) {
    onUnauthorized();
    throw new ApiError(401, { detail: 'Not logged in' });
  }

  if (!res.ok) {
    let data = null;
    try {
      data = await res.json();
    } catch {
      // ignore non-JSON error bodies
    }
    throw new ApiError(res.status, data);
  }

  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  get: (url) => apiFetch(url),
  post: (url, body) => apiFetch(url, { method: 'POST', body: body !== undefined ? JSON.stringify(body) : undefined }),
  put: (url, body) => apiFetch(url, { method: 'PUT', body: JSON.stringify(body) }),
};
