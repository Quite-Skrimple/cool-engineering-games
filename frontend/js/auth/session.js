export let token = sessionStorage.getItem("ceg_token") || null;
export let claims = decode(token);
if (claims?.exp && claims.exp * 1000 < Date.now()) setToken(null);

function decode(value) { try { return value ? JSON.parse(atob(value.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))) : null; } catch { return null; } }
export function setToken(value) { token = value; claims = decode(value); if (value) sessionStorage.setItem("ceg_token", value); else sessionStorage.removeItem("ceg_token"); }
export const hasRole = (role) => (claims?.roles || []).map(String).map((r) => r.replace("ROLE_", "")).includes(role);
export const roles = () => (claims?.roles || []).map(String).map((r) => r.replace("ROLE_", ""));
