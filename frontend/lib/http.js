import { request } from "./auth";

// JSON in / JSON out, with the Bearer token added by request()
export async function api(method, url, body) {
  const res = await request(url, { method, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || data.error_description || `Request failed (${res.status})`);
  return data;
}
