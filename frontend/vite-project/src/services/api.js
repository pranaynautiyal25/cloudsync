const BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const LLM_API = (import.meta.env.VITE_LLM_API || import.meta.env.LLM_API || 'http://127.0.0.1:8000').replace(/\/$/, '');
// ----- The logged-in user (saved in the browser) -----
export function getUser() {
  try {
    return JSON.parse(localStorage.getItem('cloudsyncUser'));
  } catch (err) {
    return null;
  }
}
export const saveUser = (user) => localStorage.setItem('cloudsyncUser', JSON.stringify(user));
export const logout = () => localStorage.removeItem('cloudsyncUser');

// ----- One helper for every request -----
async function request(path, method = 'GET', body) {
  const user = getUser();
  let response;
  try {
    response = await fetch(BASE + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(user ? { 'x-user-id': user.userId } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new Error('Cannot reach the CloudSync backend');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

async function callExternalApi(url, payload) {
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    throw new Error(`Cannot reach the FastAPI service at ${url}`);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || data.message || data.detail || 'FastAPI request failed');
  return data;
}

// EventSource cannot set headers, so the user id goes in the URL
export const streamUrl = (path) => `${BASE}${path}?userId=${getUser()?.userId}`;

// ----- Endpoints -----
export const signup = (body) => request('/api/auth/signup', 'POST', body);
export const login = (body) => request('/api/auth/login', 'POST', body);

export const createManual = (body) => request('/api/instances/manual', 'POST', body);
export const createAgentic = (body) => request('/api/instances/agentic', 'POST', body);

export async function streamAgentic(body, onEvent) {
  const user = getUser();
  const response = await fetch(`${BASE}/api/instances/agentic?stream=true`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(user ? { 'x-user-id': user.userId } : {}),
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.error || errorBody.message || errorBody.detail || 'Agentic stream failed');
  }

  const reader = response.body?.getReader();
  if (!reader) {
    return;
  }

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() || '';

    for (const part of parts) {
      const lines = part.split('\n');
      const eventLine = lines.find((line) => line.startsWith('event:'));
      const dataLine = lines.find((line) => line.startsWith('data:'));
      if (!dataLine) continue;

      const eventName = (eventLine || 'event: message').replace(/^event:\s*/, '').trim();
      const payload = JSON.parse(dataLine.replace(/^data:\s*/, ''));
      onEvent?.({ event: eventName, payload });
    }
  }
}
export const pauseInstance = (id) => request(`/api/instances/${id}/pause`, 'POST');
export const resumeInstance = (id) => request(`/api/instances/${id}/resume`, 'POST');
export const deleteInstance = (id) => request(`/api/instances/${id}`, 'DELETE');

export const getInstances = () => request('/api/history');
export const getInstanceHistory = (id) => request(`/api/history/${id}`);
export const getStats = () => request('/api/stats');

export const sendChat = (message, additional = []) => callExternalApi(`${LLM_API}/api/chat`, {
  user_id: getUser()?.userId,
  question: message,
  message,
  additional: Array.isArray(additional) ? additional : [],
  additional_info: Array.isArray(additional) ? { additional } : {},
});
