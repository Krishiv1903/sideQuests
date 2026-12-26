const TOKEN_KEY = 'sidequests-token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) =>
  token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY);

export async function api(path, { method = 'GET', body, file, asBlob = false } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  if (file) headers['Content-Type'] = file.type;

  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: file ?? (body && JSON.stringify(body)) });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const error = new Error(data.error || 'Something went wrong. Try again.');
    error.status = res.status;
    if (res.status === 401 && token) window.dispatchEvent(new Event('sidequests:logout'));
    throw error;
  }
  if (res.status === 204) return null;
  return asBlob ? res.blob() : res.json();
}
