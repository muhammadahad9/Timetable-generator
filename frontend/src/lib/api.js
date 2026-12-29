// Calls to the FastAPI backend. In development Vite forwards /api to port 8000.
async function request(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the backend. Is it running on port 8000?');
  }
  if (!res.ok) {
    // An expired session sends the user back to the login page.
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('signed-out'));
    const detail = (await res.json().catch(() => null))?.detail;
    const text = Array.isArray(detail)
      ? detail.map((d) => `${d.loc.slice(1).join('.')}: ${d.msg}`).join('; ')
      : detail;
    throw new Error(text || `Backend error (${res.status}). Is it running on port 8000?`);
  }
  return res.json();
}

export const api = {
  me: () => request('GET', '/auth/me'),
  login: (username, password) => request('POST', '/auth/login', { username, password }),
  logout: () => request('POST', '/auth/logout'),
  changePassword: (current, next) => request('POST', '/auth/password', { current, new: next }),
  myTimetable: () => request('GET', '/me/timetable'),
  myRequests: () => request('GET', '/me/requests'),
  sendRequest: (body) => request('POST', '/me/requests', body),
  requests: () => request('GET', '/requests'),
  answerRequest: (id, status, reply) => request('PUT', `/requests/${id}`, { status, reply }),
  resetPassword: (studentId) => request('POST', `/students/${encodeURIComponent(studentId)}/reset-password`),
  state: () => request('GET', '/state'),
  saveData: (data) => request('PUT', '/data', data),
  saveSchedule: (schedule) => request('PUT', '/schedule', schedule),
  generate: (options) => request('POST', '/generate', options),
  move: (courseId, day, slot) => request('POST', '/move', { courseId, day, slot }),
  reset: () => request('POST', '/reset'),
};
