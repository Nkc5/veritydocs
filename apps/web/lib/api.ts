const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";
export function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("verity_access");
}
export async function api<T>(path: string, options: RequestInit = {}, auth = true): Promise<T> {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (auth) {
    const token = getToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }
  const response = await fetch(`${API}${path}`, { ...options, headers, cache: "no-store" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || data.error || "Request failed");
  return data as T;
}
export function saveSession(data: { accessToken: string; refreshToken: string }) {
  localStorage.setItem("verity_access", data.accessToken);
  localStorage.setItem("verity_refresh", data.refreshToken);
}
export function clearSession() {
  localStorage.removeItem("verity_access");
  localStorage.removeItem("verity_refresh");
}
