const API_BASE_URL_KEY = "jarvis.apiBaseUrl";

/**
 * Empty string means "same origin" (web/PWA/Electron, where the client and
 * server are served together). Packaged mobile apps have no same-origin
 * server, so they point this at a reachable Jarvis server instead.
 */
export function getApiBaseUrl(): string {
  try {
    return (localStorage.getItem(API_BASE_URL_KEY) || "").replace(/\/+$/, "");
  } catch {
    return "";
  }
}

export function setApiBaseUrl(url: string): void {
  try {
    localStorage.setItem(API_BASE_URL_KEY, url.trim().replace(/\/+$/, ""));
  } catch {
    // localStorage unavailable; setting is session-only in memory for this load
  }
}

export function apiUrl(path: string): string {
  return `${getApiBaseUrl()}${path}`;
}
