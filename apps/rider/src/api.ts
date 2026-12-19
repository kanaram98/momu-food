import { API_URL, APP_VERSION } from './config';
import { load, remove, save } from './storage';

/**
 * One small helper for every API call (same idea as the shop app's api.ts).
 * - Adds the login token to each request.
 * - Turns API errors into a readable message.
 * - If the login has ended (401), forgets the token and goes back to the login screen.
 */

const TOKEN_KEY = 'momu.rider.token';
let token: string | null = null;

/** Read the saved token once when the app starts. */
export async function loadToken(): Promise<string | null> {
  token = await load(TOKEN_KEY);
  return token;
}
/** True once a login token is loaded (the background task checks this after a restart). */
export const hasToken = () => !!token;
export async function setToken(t: string) {
  token = t;
  await save(TOKEN_KEY, t);
}
async function clearToken() {
  token = null;
  await remove(TOKEN_KEY);
}

/** What to do when the login ends; App sets this (clear data, show Login). */
let onLoggedOut = () => {};
export const setOnLoggedOut = (fn: () => void) => {
  onLoggedOut = fn;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export type ApiOptions = { method?: string; body?: unknown };

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/v1${path}`, {
      method: options.method ?? 'GET',
      headers: {
        'x-app-version': APP_VERSION, // Momu says when this app is too old (R-APP-01)
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach Momu. Check your internet (the test server can take a minute to wake up)');
  }
  const data = (await res.json().catch(() => ({}))) as { message?: string | string[] };
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth/')) {
      await clearToken();
      onLoggedOut();
    }
    const message = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new ApiError(res.status, message ?? 'Something went wrong');
  }
  return data as T;
}

/** Log out on the server, forget the token and show the login screen. */
export async function logout() {
  await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
  await clearToken();
  onLoggedOut();
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');
