import { token, setToken } from "../auth/session.js";

// config.js (written by js/server.js) says where the API is. An empty address means "where this page came from".
const gateway = window.CEG_API ?? "http://localhost:8000";

export async function api(method, path, body, anonymous = false) {
  const headers = body === undefined ? {} : { "Content-Type": "application/json" };
  if (token && !anonymous) headers.Authorization = `Bearer ${token}`;
  let response;
  try { response = await fetch(gateway + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw new Error("Cannot reach the game service. Please try again shortly."); }
  const text = await response.text(); let data = text;
  try { data = text ? JSON.parse(text) : null; } catch { /* API returned plain text */ }
  if (response.status === 401 && token && !anonymous) {
    // sign-ins last an hour
    setToken(null);
    location.hash = "signin";
    throw Object.assign(new Error("Your sign-in has expired. Please sign in again."), { expired: true });
  }
  if (!response.ok) throw new Error(data?.message || `${response.status} ${response.statusText}`);
  return data;
}
