import { authStorage, type AuthUser, type UserRole } from "./auth-storage";

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? "https://shulebase-backend.onrender.com"
).replace(/\/+$/, "");

export function resolveMediaUrl(path?: string | null): string | null {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${clean}`;
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export type QueryParams = Record<
  string,
  string | number | boolean | undefined | null
>;

export function buildQuery(params?: QueryParams): string {
  if (!params) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

function extractErrorMessage(parsed: unknown, status: number): string {
  if (typeof parsed === "string" && parsed.trim()) {
    return parsed.length > 220 ? `Request failed (${status})` : parsed.trim();
  }
  if (typeof parsed === "object" && parsed !== null) {
    const obj = parsed as Record<string, unknown>;
    if (typeof obj.detail === "string" && obj.detail.trim()) return obj.detail;
    if (typeof obj.error === "string" && obj.error.trim()) return obj.error;
    if (typeof obj.message === "string" && obj.message.trim()) return obj.message;
    if (Array.isArray(obj.non_field_errors) && obj.non_field_errors.length > 0) {
      return String(obj.non_field_errors[0]);
    }
    const parts: string[] = [];
    for (const [key, val] of Object.entries(obj)) {
      if (Array.isArray(val) && val.length > 0) {
        parts.push(`${key}: ${String(val[0])}`);
      } else if (typeof val === "string" && val.trim()) {
        parts.push(`${key}: ${val}`);
      }
    }
    if (parts.length > 0) return parts.join(" • ");
  }
  return `Request failed (${status})`;
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const refresh = await authStorage.getRefreshToken();
    if (!refresh) return null;

    try {
      const res = await fetch(`${API_BASE_URL}/api/students/auth/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ refresh }),
      });

      if (!res.ok) {
        await authStorage.clear();
        return null;
      }

      const data = (await res.json()) as {
        access?: string;
        refresh?: string;
        user?: RawUserPayload;
      };
      if (!data.access) return null;

      await authStorage.setTokens(data.access, data.refresh ?? refresh);
      if (data.user) {
        await authStorage.setUser(normalizeUser(data.user));
      }
      return data.access;
    } catch {
      return null;
    }
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

type RequestOptions = Omit<RequestInit, "headers"> & {
  auth?: boolean;
  headers?: Record<string, string>;
};

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { auth = true, headers = {}, ...rest } = options;
  const url = path.startsWith("http") ? path : `${API_BASE_URL}${path}`;

  const buildHeaders = async (token: string | null) => ({
    Accept: "application/json",
    ...(rest.body && !(rest.body instanceof FormData)
      ? { "Content-Type": "application/json" }
      : {}),
    ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  });

  const token = auth ? await authStorage.getAccessToken() : null;
  let response = await fetch(url, { ...rest, headers: await buildHeaders(token) });

  if (response.status === 401 && auth) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      response = await fetch(url, {
        ...rest,
        headers: await buildHeaders(nextToken),
      });
    }
  }

  if (response.status === 204) {
    return null as T;
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      extractErrorMessage(parsed, response.status),
      parsed
    );
  }

  return parsed as T;
}

export type RawUserPayload = {
  id?: string | number;
  username?: string;
  name?: string;
  display_name?: string;
  email?: string | null;
  role?: string;
  school_id?: number | null;
  school_name?: string | null;
  registration_no?: string | null;
  is_class_teacher?: boolean;
  children?: AuthUser["children"];
};

export type LoginResponse = {
  access: string;
  refresh?: string;
  user?: RawUserPayload;
  role?: string;
};

export function normalizeRole(raw?: string | null): UserRole {
  const value = (raw ?? "").trim().toLowerCase();
  if (value === "teacher" || value === "student" || value === "parent") {
    return value;
  }
  return "student";
}

export function normalizeUser(
  profile: RawUserPayload,
  fallbackUsername = ""
): AuthUser {
  const username = profile.username ?? fallbackUsername;
  const displayName =
    profile.display_name || profile.name || username || "User";
  return {
    id: profile.id ?? username,
    username,
    name: displayName,
    display_name: displayName,
    email: profile.email ?? null,
    role: normalizeRole(profile.role),
    school_id: profile.school_id ?? null,
    school_name: profile.school_name ?? null,
    registration_no: profile.registration_no ?? null,
    is_class_teacher: profile.is_class_teacher,
    children: profile.children,
  };
}

export async function loginWithCredentials(
  identifier: string,
  password: string,
  expectedRole?: UserRole | null
): Promise<AuthUser> {
  const cleanId = identifier.trim();
  const payload: Record<string, string> = {
    username: cleanId,
    password,
  };
  if (expectedRole) {
    payload.expected_role = expectedRole;
  }
  const data = await apiRequest<LoginResponse>("/api/students/auth/login/", {
    method: "POST",
    auth: false,
    body: JSON.stringify(payload),
  });

  if (!data?.access) {
    throw new ApiError(500, "Server did not return an access token.");
  }

  await authStorage.setTokens(data.access, data.refresh);

  let profile = data.user;
  if (!profile) {
    profile = await apiRequest<RawUserPayload>("/api/students/auth/me/");
  }

  const rawRole = (profile?.role ?? data.role ?? "").trim().toLowerCase();
  if (rawRole && !["teacher", "student", "parent"].includes(rawRole)) {
    await authStorage.clear();
    throw new ApiError(
      403,
      `Your account role (${profile?.role ?? data.role}) is only available on the ShuleBase web dashboard. Please sign in as a Teacher, Student, or Parent.`
    );
  }

  const user = normalizeUser({ ...profile, role: profile?.role ?? data.role }, cleanId);
  await authStorage.setUser(user);
  return user;
}

export function portalRouteForRole(
  role: UserRole
): "/teacher" | "/student" | "/parent" {
  if (role === "teacher") return "/teacher";
  if (role === "parent") return "/parent";
  return "/student";
}
