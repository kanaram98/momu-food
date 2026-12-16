/**
 * One small helper for every API call.
 * - Adds the login token to each request.
 * - Turns API errors into a readable message.
 * - If the login has ended (401), forgets the token and goes back to the login page.
 * - In the demo build (vite build --mode demo) calls go to a fake in-browser API instead.
 */
import { t } from './i18n';

// Empty = same address as the page: in development Vite passes /v1 calls on to the API
// (see vite.config.ts). Set VITE_API_URL when the API lives somewhere else.
export const API_URL: string = import.meta.env.VITE_API_URL ?? '';

/** True in the shareable demo build: sample data, no server. */
export const IS_DEMO = import.meta.env.MODE === 'demo';

const TOKEN_KEY = 'momu.partner.token';
let memoryToken: string | null = null; // used when the browser blocks storage

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? memoryToken;
  } catch {
    return memoryToken;
  }
}
export function setToken(t: string) {
  memoryToken = t;
  try {
    localStorage.setItem(TOKEN_KEY, t);
  } catch {
    /* storage blocked: keep it in memory */
  }
}
export function clearToken() {
  memoryToken = null;
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* nothing saved */
  }
}

/** What to do when the login ends; main.tsx sets this (clear data, go to /login). */
let onLoggedOut = () => window.location.assign('/login');
export const setOnLoggedOut = (fn: () => void) => {
  onLoggedOut = fn;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fieldErrors: { field: string; message: string }[] = [],
  ) {
    super(message);
  }
}

export type ApiOptions = { method?: string; body?: unknown };

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const token = getToken();

  if (IS_DEMO) {
    const { mockApi } = await import('./demo/mockApi');
    try {
      return (await mockApi(path, options, token)) as T;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401 && token && !path.startsWith('/auth/')) {
        clearToken();
        onLoggedOut();
      }
      throw e;
    }
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}/v1${path}`, {
      method: options.method ?? 'GET',
      headers: {
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the Momu server. Check your internet');
  }

  // The API always answers in JSON. Anything else (for example the app's own HTML page,
  // when the /v1 proxy is not running) is a setup problem: say so instead of crashing a screen.
  const isJson = res.headers.get('content-type')?.includes('application/json');
  if (res.ok && !isJson) {
    throw new ApiError(res.status, 'The app could not reach the Momu API (got a web page instead of data)');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth/')) {
      clearToken();
      onLoggedOut();
    }
    const message = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new ApiError(res.status, message ?? 'Something went wrong', data.errors);
  }
  return data as T;
}

/** Log out on the server, forget the token and go to the login page. */
export async function logout() {
  await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
  clearToken();
  onLoggedOut();
}

/** The error for the screen, in Hindi when there is a Hindi line for it. */
export const errorText = (e: unknown) => t(e instanceof Error ? e.message : 'Something went wrong');
