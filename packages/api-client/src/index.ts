import type {
  AdmissionInquiryInput,
  ApiResponse,
  AuthRefreshResponse,
  AuthSessionResponse,
  AuthUser,
  LoginRequest,
  SchoolTheme,
} from "@sms/contracts";

export interface SmsClientOptions {
  baseUrl?: string;
  getToken?: () => string | null | undefined;
  onTokenRefreshed?: (data: AuthRefreshResponse) => void;
  onSessionExpired?: () => void;
}

export function createSmsClient(options: SmsClientOptions = {}) {
  const baseUrl = (options.baseUrl ?? "http://localhost:4000").replace(/\/$/, "");
  let inMemoryAccessToken: string | null = null;
  // Single-flight promise so concurrent 401s share ONE refresh rotation call
  let refreshInFlight: Promise<boolean> | null = null;

  function setAccessToken(token: string | null) {
    inMemoryAccessToken = token;
  }

  function getAccessToken(): string | null {
    return options.getToken?.() ?? inMemoryAccessToken;
  }

  async function rawFetch<T>(path: string, init: RequestInit = {}): Promise<{ res: Response; json: ApiResponse<T> }> {
    const token = getAccessToken();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...((init.headers as Record<string, string>) ?? {}),
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
      credentials: "include", // Sends HttpOnly refresh cookie automatically
      cache: "no-store",
    });

    const json = (await res.json()) as ApiResponse<T>;
    return { res, json };
  }

  async function tryRefresh(): Promise<boolean> {
    if (!refreshInFlight) {
      refreshInFlight = (async () => {
        try {
          const { res, json } = await rawFetch<AuthRefreshResponse>("/api/v1/auth/refresh", {
            method: "POST",
          });
          if (!res.ok || !json.data) {
            inMemoryAccessToken = null;
            options.onSessionExpired?.();
            return false;
          }
          inMemoryAccessToken = json.data.accessToken;
          options.onTokenRefreshed?.(json.data);
          return true;
        } catch {
          return false;
        } finally {
          refreshInFlight = null;
        }
      })();
    }
    return refreshInFlight;
  }

  async function request<T>(
    path: string,
    init: RequestInit = {},
    allowRefresh = true
  ): Promise<ApiResponse<T>> {
    const { res, json } = await rawFetch<T>(path, init);

    if (
      res.status === 401 &&
      allowRefresh &&
      !path.startsWith("/api/v1/auth/login") &&
      !path.startsWith("/api/v1/auth/refresh") &&
      !path.startsWith("/api/v1/public/")
    ) {
      const refreshed = await tryRefresh();
      if (refreshed) {
        return request<T>(path, init, false);
      }
    }

    if (!res.ok) {
      throw new Error(json.error?.message ?? `Request failed (${res.status})`);
    }
    return json;
  }

  return {
    setAccessToken,
    getAccessToken,

    getHealth: () =>
      request<{ status: string; service: string; mode: string }>("/health/ready", {}, false),

    getPublicSchoolTheme: (schoolCode: string) =>
      request<SchoolTheme>(
        `/api/v1/public/schools/${encodeURIComponent(schoolCode)}/theme`,
        {},
        false
      ),

    submitAdmissionInquiry: (schoolCode: string, payload: AdmissionInquiryInput) =>
      request<{ inquiryId: string; status: string }>(
        `/api/v1/public/schools/${encodeURIComponent(schoolCode)}/admissions/inquiries`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        false
      ),

    getPortalSummary: (portal: "admin" | "teacher" | "parent" | "student", schoolCode: string) =>
      request<Record<string, unknown>>(
        `/api/v1/public/schools/${encodeURIComponent(schoolCode)}/preview/${portal}`,
        {},
        false
      ),

    // --- Auth (Access JWT in memory + Rotating HttpOnly Refresh Cookie) ---
    login: async (payload: LoginRequest) => {
      const result = await request<AuthSessionResponse>(
        "/api/v1/auth/login",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        false
      );
      if (result.data?.accessToken) {
        inMemoryAccessToken = result.data.accessToken;
      }
      return result;
    },

    refresh: async () => {
      const ok = await tryRefresh();
      return ok;
    },

    me: () =>
      request<{ user: AuthUser; schoolCode: string }>("/api/v1/auth/me"),

    logout: async () => {
      const res = await request<{ loggedOut: boolean }>(
        "/api/v1/auth/logout",
        { method: "POST" },
        false
      );
      inMemoryAccessToken = null;
      return res;
    },

    logoutAll: async () => {
      const res = await request<{ loggedOutAll: boolean }>(
        "/api/v1/auth/logout-all",
        { method: "POST" }
      );
      inMemoryAccessToken = null;
      return res;
    },
  };
}
