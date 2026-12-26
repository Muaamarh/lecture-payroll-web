export type UserRole = 'PROFESSOR' | 'ACCOUNTANT' | 'ADMIN';

export type AcademicTitle = 'أستاذ' | 'أستاذ مساعد' | 'مدرس' | 'مدرس مساعد';

export type AuditStatus = 'PENDING_REVIEW' | 'CORRECTION_REQUIRED' | 'APPROVED';

export type HolidayType = 'OFFICIAL' | 'EID' | 'SPRING' | 'EXAMS' | 'EMERGENCY';

export type StudyLevel = 'UNDERGRAD' | 'MASTERS' | 'PHD';

export type LectureType = 'THEORY' | 'PRACTICAL';

export type CorrectionStatus = 'OPEN' | 'RESOLVED';

export type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu';

export const DAY_KEYS: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu'];

export const DAY_LABELS: Record<DayKey, string> = {
  sun: 'الأحد',
  mon: 'الاثنين',
  tue: 'الثلاثاء',
  wed: 'الأربعاء',
  thu: 'الخميس',
};

export const TIME_SLOTS = [
  '8:30-9:30',
  '9:30-10:30',
  '10:30-11:30',
  '11:30-12:30',
  '12:30-1:30',
  '1:30-2:30',
  '2:30-3:30',
] as const;

export const ARABIC_MONTHS: Record<number, string> = {
  1: 'كانون الثاني',
  2: 'شباط',
  3: 'آذار',
  4: 'نيسان',
  5: 'أيار',
  6: 'حزيران',
  7: 'تموز',
  8: 'آب',
  9: 'أيلول',
  10: 'تشرين الأول',
  11: 'تشرين الثاني',
  12: 'كانون الأول',
};

export const ACADEMIC_TITLES: AcademicTitle[] = [
  'أستاذ',
  'أستاذ مساعد',
  'مدرس',
  'مدرس مساعد',
];

export const WEEK_ORDINALS = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس'];

export interface UserRecord {
  id: string;
  firebaseUid: string | null;
  email: string;
  fullName: string;
  role: UserRole;
  academicTitle: AcademicTitle;
  position: string;
  department: string;
  college: string;
  university: string;
  weeklyQuota: number;
  active: boolean;
  lastSyncedAt: string | null;
  updatedAt: string;
}

export interface ScheduleSlot {
  id: string;
  dayIndex: number; // 0=Sun .. 4=Thu
  timeSlot: string;
  subject: string;
  stage: string;
  studyLevel: StudyLevel;
  lectureType: LectureType;
  hours: number;
}

export interface SupervisionStudent {
  id: string;
  name: string;
  level: StudyLevel;
  researchTitle?: string;
}

export interface ProfessorProfile {
  userId: string;
  departmentHeadName: string;
  autoDeductHolidays: boolean;
  schedule: ScheduleSlot[];
  supervisionStudents: SupervisionStudent[];
  updatedAt: string;
}

export interface DayHours {
  sun: number;
  mon: number;
  tue: number;
  wed: number;
  thu: number;
  projects: number;
}

export interface WeekPromotionOverride {
  enabled: boolean;
  academicTitle?: AcademicTitle;
  undergradRate?: number;
  postgradRate?: number;
  weeklyQuota?: number;
  position?: string;
  note?: string;
}

export interface SupervisionHours {
  educational: number;
  committees: number;
  other: number;
}

export interface WeekSheet {
  weekIndex: number; // 1..5
  startDate: string; // YYYY-MM-DD (Sunday)
  endDate: string;   // YYYY-MM-DD (Thursday)
  undergrad: DayHours;
  masters: DayHours;
  phd: DayHours;
  mastersMultiplierEnabled: boolean;
  phdMultiplierEnabled: boolean;
  springOrSummerBreak?: boolean;
  supervision: SupervisionHours;
  promotionOverride?: WeekPromotionOverride;
}

export interface MonthlySheet {
  id: string; // `${professorId}:${year}-${MM}`
  professorId: string;
  year: number;
  month: number; // 1..12
  weeks: WeekSheet[];
  savedLocked?: boolean;
  submittedAt?: string | null;
  updatedAt: string;
}

export interface HolidayRecord {
  id: string;
  date: string;    // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  title: string;
  type: HolidayType;
  updatedAt: string;
}

export interface HourlyRatePair {
  undergrad: number;
  postgrad: number;
}

export type RateTable = Record<AcademicTitle, HourlyRatePair>;

export interface AuditLockSettings {
  manualLocked: boolean;
  autoLockAfterDays: number | null;
  autoLockStartedAt: string | null;
  updatedBy?: string;
  updatedAt?: string;
}

export interface SystemSettings {
  id: 'global';
  rates: RateTable;
  academicYear: string;
  auditLock?: AuditLockSettings;
  updatedAt: string;
}

export interface CorrectionNote {
  id: string;
  professorId: string;
  year: number;
  month: number;
  weekIndex: number;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  content: string;
  status: CorrectionStatus;
  deliveredAt: string | null;
  readAt?: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  professorId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  content: string;
  month?: number;
  weekIndex?: number;
  createdAt: string;
}

export interface AuditStatusRecord {
  id: string; // `${professorId}:${year}-${MM}`
  professorId: string;
  year: number;
  month: number;
  status: AuditStatus;
  updatedById: string;
  updatedByName: string;
  note: string;
  updatedAt: string;
}

export type SyncEntityType =
  | 'users'
  | 'profiles'
  | 'monthlySheets'
  | 'holidays'
  | 'settings'
  | 'correctionNotes'
  | 'messages'
  | 'auditStatuses';

export interface SyncQueueItem {
  id?: number;
  entityType: SyncEntityType;
  entityId: string;
  payload: unknown;
  updatedAt: string;
}

export interface AuthCacheRecord {
  id: 'current';
  userId: string;
  email: string;
  role: UserRole;
  fullName: string;
  provider: 'google-firebase' | 'google-local-demo';
  passwordHash: string;
  signedInAt: string;
}

export interface LocalBackupFile {
  format: 'lectdb-json';
  version: 1;
  exportedAt: string;
  exportedBy: string;
  data: {
    users: UserRecord[];
    profiles: ProfessorProfile[];
    monthlySheets: MonthlySheet[];
    holidays: HolidayRecord[];
    settings: SystemSettings[];
    correctionNotes: CorrectionNote[];
    messages: ChatMessage[];
    auditStatuses: AuditStatusRecord[];
  };
}

export interface WeekCalculationResult {
  weekIndex: number;
  dayDates: Record<DayKey, string>;
  dayHolidays: Record<DayKey, HolidayRecord | null>;
  effectiveUndergradDays: Record<DayKey, number>;
  effectiveMastersDays: Record<DayKey, number>;
  effectivePhdDays: Record<DayKey, number>;
  deductedHolidayDays: number;
  undergradTotal: number;
  mastersTotal: number;
  phdTotal: number;
  supervisionTotal: number;
  hasActivity: boolean;
  rawUndergrad: number;
  rawPostgrad: number;
  deficitDeductedFromPostgrad: number;
  payableUndergrad: number;
  payablePostgrad: number;
  effectiveTitle: AcademicTitle;
  effectiveQuota: number;
  isSpringOrSummerBreak: boolean;
  effectiveUndergradRate: number;
  effectivePostgradRate: number;
  promotionNote: string | null;
  undergradAmount: number;
  postgradAmount: number;
  totalAmount: number;
}

export interface MonthCalculationResult {
  weeks: WeekCalculationResult[];
  totalPayableUndergrad: number;
  totalUndergradAmount: number;
  totalPayablePostgrad: number;
  totalPostgradAmount: number;
  totalSupervision: number;
  totalDeductedHolidayDays: number;
  grandTotal: number;
  tafqeet: string;
}

export type AppScreen =
  | 'dashboard'
  | 'sheet'
  | 'schedule'
  | 'data'
  | 'about'
  | 'notifications'
  | 'accountant'
  | 'admin';

export interface SyncStatusState {
  isOnline: boolean;
  simulatedOffline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
  lastMessage: string | null;
  mode: 'cloud' | 'local';
}
