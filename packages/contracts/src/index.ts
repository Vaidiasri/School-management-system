import { z } from "zod";

export const UserRoleSchema = z.enum([
  "PLATFORM_SUPER_ADMIN",
  "FRANCHISE_HQ_ADMIN",
  "SCHOOL_ADMIN",
  "PRINCIPAL",
  "ACADEMIC_COORDINATOR",
  "TEACHER",
  "ACCOUNTANT",
  "ADMISSION_OFFICER",
  "HR_OFFICER",
  "LIBRARIAN",
  "TRANSPORT_MANAGER",
  "PARENT",
  "STUDENT",
]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const SupportedLocaleSchema = z.enum(["en", "hi", "mr"]);
export type SupportedLocale = z.infer<typeof SupportedLocaleSchema>;

export const EducationBoardSchema = z.enum(["CBSE", "ICSE", "STATE_BOARD"]);
export type EducationBoard = z.infer<typeof EducationBoardSchema>;

export const SchoolStatusSchema = z.enum(["PROVISIONING", "ACTIVE", "SUSPENDED", "TRIAL"]);
export type SchoolStatus = z.infer<typeof SchoolStatusSchema>;

export const SchoolThemeSchema = z.object({
  schoolCode: z.string(),
  schoolName: z.string(),
  franchiseName: z.string(),
  board: EducationBoardSchema,
  primaryHex: z.string(),
  accentHex: z.string(),
  logoUrl: z.string().nullable().optional(),
  supportedLocales: z.array(SupportedLocaleSchema).default(["en", "hi", "mr"]),
});
export type SchoolTheme = z.infer<typeof SchoolThemeSchema>;

export const LoginRequestSchema = z.object({
  schoolCode: z.string().min(3).max(24).toUpperCase(),
  email: z.string().email(),
  password: z.string().min(6).max(128),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  preferredLocale: SupportedLocale;
}

export interface AuthSessionResponse {
  accessToken: string;
  user: AuthUser;
  schoolCode: string;
}

export interface AuthRefreshResponse {
  accessToken: string;
  schoolCode: string;
  role: UserRole;
}

export const AdmissionInquirySchema = z.object({
  studentName: z.string().min(2).max(120),
  dateOfBirth: z.string().min(4),
  applyingForGrade: z.string().min(1).max(32),
  academicYear: z.string().min(4).max(16).default("2026-27"),
  parentName: z.string().min(2).max(120),
  parentEmail: z.string().email(),
  parentPhone: z.string().min(10).max(15),
  previousSchool: z.string().max(160).optional(),
  notes: z.string().max(500).optional(),
});
export type AdmissionInquiryInput = z.infer<typeof AdmissionInquirySchema>;

export const MarkAttendanceBatchSchema = z.object({
  classSectionId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  records: z
    .array(
      z.object({
        studentId: z.string().min(1),
        status: z.enum(["PRESENT", "ABSENT", "LATE", "HALF_DAY", "EXCUSED"]),
        remarks: z.string().max(200).optional(),
      })
    )
    .min(1),
});
export type MarkAttendanceBatchInput = z.infer<typeof MarkAttendanceBatchSchema>;

export const CreateSchoolSchema = z.object({
  franchiseId: z.string().uuid(),
  schoolCode: z.string().min(3).max(24).regex(/^[A-Z0-9_-]+$/),
  name: z.string().min(2).max(160),
  board: EducationBoardSchema,
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(80),
  primaryHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#1D4ED8"),
  accentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#0F766E"),
});
export type CreateSchoolInput = z.infer<typeof CreateSchoolSchema>;

export const TcRequestSchema = z.object({
  studentId: z.string().min(1),
  reason: z.string().min(5).max(400),
  lastWorkingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  isInterBranchTransfer: z.boolean().default(false),
  destinationSchoolCode: z.string().max(24).optional(),
});
export type TcRequestInput = z.infer<typeof TcRequestSchema>;

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    traceId?: string;
    schoolCode?: string;
    timestamp: string;
  };
}
