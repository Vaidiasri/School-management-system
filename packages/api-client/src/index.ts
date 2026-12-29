import type {
  AdmissionInquiryInput,
  ApiResponse,
  SchoolTheme,
} from "@sms/contracts";

export interface SmsClientOptions {
  baseUrl?: string;
  getToken?: () => string | null | undefined;
}

export function createSmsClient(options: SmsClientOptions = {}) {
  const baseUrl = (options.baseUrl ?? "http://localhost:4000").replace(/\/$/, "");

  async function request<T>(
    path: string,
    init: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const token = options.getToken?.();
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
      cache: "no-store",
    });

    const json = (await res.json()) as ApiResponse<T>;
    if (!res.ok) {
      throw new Error(json.error?.message ?? `Request failed (${res.status})`);
    }
    return json;
  }

  return {
    getHealth: () =>
      request<{ status: string; service: string; mode: string }>("/health/ready"),

    getPublicSchoolTheme: (schoolCode: string) =>
      request<SchoolTheme>(
        `/api/v1/public/schools/${encodeURIComponent(schoolCode)}/theme`
      ),

    submitAdmissionInquiry: (schoolCode: string, payload: AdmissionInquiryInput) =>
      request<{ inquiryId: string; status: string }>(
        `/api/v1/public/schools/${encodeURIComponent(schoolCode)}/admissions/inquiries`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      ),

    getPortalSummary: (portal: "admin" | "teacher" | "parent" | "student", schoolCode: string) =>
      request<Record<string, unknown>>(
        `/api/v1/public/schools/${encodeURIComponent(schoolCode)}/preview/${portal}`
      ),
  };
}
