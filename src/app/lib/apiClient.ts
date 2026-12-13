const API_BASE =
  (typeof process !== "undefined" && process.env?.NEXT_PUBLIC_API_BASE_URL) ||
  "http://localhost:8080/api/v1";

export interface ApiEnvelope<T> {
  success: boolean;
  data: T | null;
  meta: {
    page: number;
    size: number;
    total: number;
    totalPages: number;
    sort: string;
  } | null;
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  } | null;
}

export interface StoredSession {
  access_token: string;
  refresh_token: string;
  user_id: string;
  realm?: string;
  owner_user_id?: string | null;
  display_name?: string | null;
  phone?: string | null;
  email?: string | null;
  roles?: string[];
  permissions?: string[];
}

export function getStoredSession(): StoredSession | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("kanaku_session");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: StoredSession) {
  if (typeof window === "undefined") return;
  localStorage.setItem("kanaku_session", JSON.stringify(session));
}

export function clearStoredSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("kanaku_session");
}

let refreshInFlight: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    const session = getStoredSession();
    if (!session?.refresh_token) return false;
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: session.refresh_token }),
      });
      if (!res.ok) {
        clearStoredSession();
        return false;
      }
      const json = (await res.json()) as ApiEnvelope<{
        accessToken: string;
        refreshToken: string;
        user: {
          id: string;
          realm: string;
          ownerUserId: string | null;
          displayName: string | null;
          phone: string | null;
          email: string | null;
          roles: string[];
          permissions: string[];
        };
      }>;
      if (!json.success || !json.data) {
        clearStoredSession();
        return false;
      }
      saveStoredSession({
        access_token: json.data.accessToken,
        refresh_token: json.data.refreshToken,
        user_id: json.data.user.id,
        realm: json.data.user.realm,
        owner_user_id: json.data.user.ownerUserId,
        display_name: json.data.user.displayName,
        phone: json.data.user.phone,
        email: json.data.user.email,
        roles: json.data.user.roles,
        permissions: json.data.user.permissions,
      });
      return true;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true
): Promise<T> {
  const session = getStoredSession();
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (session?.access_token) {
    headers.set("Authorization", `Bearer ${session.access_token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (res.status === 401 && retryOn401 && session?.refresh_token) {
    const refreshed = await refreshTokens();
    if (refreshed) {
      return apiRequest<T>(path, options, false);
    }
  }

  const json = (await res.json()) as ApiEnvelope<T>;
  if (!res.ok || !json.success) {
    const msg = json.error?.message || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return json.data as T;
}

export async function apiHealth(): Promise<boolean> {
  try {
    const base = API_BASE.replace(/\/api\/v1$/, "");
    const res = await fetch(`${base}/api/health`);
    return res.ok;
  } catch {
    return false;
  }
}

export { API_BASE };
