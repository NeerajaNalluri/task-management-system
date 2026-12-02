// OAuth 2.0 client for the browser: token storage, authenticated fetch, login/logout.
//
// This app is a PUBLIC OAuth client: it identifies itself with a client_id only,
// because anything in browser JavaScript (like a client secret) can be read by users.
import { API_BASE_URL } from "./config";
import { createStore, useStore } from "./store";

const CLIENT_ID = "taskforge-web";
const TOKEN_URL = `${API_BASE_URL}/api/auth/token`;
const REVOKE_URL = `${API_BASE_URL}/api/auth/revoke`;

const ACCESS = "tm_access_token";
const REFRESH = "tm_refresh_token";
const USER = "tm_user";
const SCOPE = "tm_scope";
const ENV = "tm_environment"; // which environment (database) the server put us in at sign-in

const isBrowser = typeof window !== "undefined";
const storage = {
  get: (k) => (isBrowser ? sessionStorage.getItem(k) : null),
  set: (k, v) => sessionStorage.setItem(k, v),
  remove: (k) => sessionStorage.removeItem(k),
};

// The signed-in user ({ id, username, email, role }) - components read it with useCurrentUser()
const authStore = createStore({ user: null, environment: null });
if (isBrowser) {
  try { authStore.set({ user: JSON.parse(storage.get(USER)) }); } catch { /* nothing stored */ }
  authStore.set({ environment: storage.get(ENV) });
}
export const useCurrentUser = () => useStore(authStore).user;
export const getCurrentUser = () => authStore.get().user;
// "dev" / "prod" / "sandbox" / "uat" once signed in (from the server), otherwise null
export const useEnvironment = () => useStore(authStore).environment;

// Becomes true once the server has confirmed the token in this browser tab
let verified = false;

function save(data) {
  storage.set(ACCESS, data.access_token);
  if (data.refresh_token) storage.set(REFRESH, data.refresh_token);
  if (data.user) {
    storage.set(USER, JSON.stringify(data.user));
    authStore.set({ user: data.user });
  }
  if (data.scope !== undefined) storage.set(SCOPE, data.scope);
  if (data.environment) {
    storage.set(ENV, data.environment);
    authStore.set({ environment: data.environment });
  }
}

function clear() {
  [ACCESS, REFRESH, USER, SCOPE, ENV].forEach(storage.remove);
  authStore.set({ user: null, environment: null });
  verified = false;
}

export const isSignedIn = () => Boolean(getCurrentUser() && storage.get(ACCESS));

// Does the current token include this scope? (UI hint only - the server enforces it)
export const hasScope = (scope) => (storage.get(SCOPE) || "").split(" ").includes(scope);

let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

// POST to an OAuth endpoint using the standard form encoding
function postForm(url, fields) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENT_ID, ...fields }),
  });
}

// Replace the browser's "Failed to fetch" with something people can act on
function networkError(err) {
  return err instanceof TypeError
    ? new Error(`Can't reach the server at ${API_BASE_URL || "this address"}. Is the backend running?`)
    : err;
}

// grant_type=password: exchange username/password for tokens
export async function login(username, password, portal) {
  let res;
  try {
    res = await postForm(TOKEN_URL, { grant_type: "password", username, password, portal });
  } catch (err) {
    throw networkError(err);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error_description || data.message || "Sign in failed.");
  save(data);
  verified = true;
  return data.user;
}

// grant_type=refresh_token: get a new access token (and a new refresh token - rotation).
// If several requests need a refresh at once, they share one call, because a
// refresh token can only be used once.
let refreshing = null;
function refresh() {
  if (!refreshing) {
    refreshing = (async () => {
      const token = storage.get(REFRESH);
      if (!token) return false;
      try {
        const res = await postForm(TOKEN_URL, { grant_type: "refresh_token", refresh_token: token });
        if (!res.ok) return false;
        save(await res.json());
        return true;
      } catch {
        return false;
      }
    })().finally(() => (refreshing = null));
  }
  return refreshing;
}

// fetch() that adds "Authorization: Bearer <token>" and retries once after refreshing.
// silent: on a final 401, sign out without sending the user to the login page.
export async function request(url, options = {}, { silent = false } = {}) {
  const send = () =>
    fetch(API_BASE_URL + url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
        Authorization: `Bearer ${storage.get(ACCESS)}`,
      },
    });

  let res;
  try {
    res = await send();
    if (res.status === 401 && (await refresh())) res = await send();
  } catch (err) {
    throw networkError(err);
  }
  if (res.status === 401) {
    clear();
    if (!silent) onUnauthorized();
  }
  return res;
}

// Ask the server whether our token is still valid (once per browser tab)
export async function verify() {
  if (verified) return true;
  try {
    const res = await request("/api/auth/me", {}, { silent: true });
    if (!res.ok) return false;
    const { environment, ...me } = await res.json();
    authStore.set({ user: { ...getCurrentUser(), ...me } });
    if (environment) {
      storage.set(ENV, environment);
      authStore.set({ environment });
    }
    verified = true;
    return true;
  } catch {
    clear(); // server unreachable: start again from the login page
    return false;
  }
}

// Revoke both tokens on the server (RFC 7009), then forget them locally
export async function logout() {
  const tokens = [storage.get(ACCESS), storage.get(REFRESH)].filter(Boolean);
  await Promise.allSettled(tokens.map((token) => postForm(REVOKE_URL, { token })));
  clear();
}
