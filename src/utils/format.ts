import type { AuditStatus, HolidayType, StudyLevel, UserRole } from '../shared/types';

export function formatDateTimeArabic(iso: string | null | undefined): string {
  if (!iso) return 'لم تتم المزامنة بعد';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const rawHours = d.getHours();
  const period = rawHours >= 12 ? 'PM' : 'AM';
  const hour12 = rawHours % 12 || 12;
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `\u2066${year} | ${month}/${day} | ${hour12}:${minutes} ${period}\u2069`;
}

export function formatTimeArabic(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const rawHours = d.getHours();
  const period = rawHours >= 12 ? 'PM' : 'AM';
  const hour12 = rawHours % 12 || 12;
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `\u2066${hour12}:${minutes} ${period}\u2069`;
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'PROFESSOR':
      return 'تدريسي';
    case 'ACCOUNTANT':
      return 'مدقق مالي';
    case 'ADMIN':
      return 'رئيس القسم / أدمن';
  }
}

export function normalizeArabicSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[.،,/\-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesSmartSearch(target: string, query: string): boolean {
  const q = normalizeArabicSearch(query);
  if (!q) return true;
  const normalizedTarget = normalizeArabicSearch(target);
  const tokens = q.split(' ').filter(Boolean);
  return tokens.every((token) => normalizedTarget.includes(token));
}

export function getAuditStatusMeta(status: AuditStatus): {
  label: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
} {
  switch (status) {
    case 'APPROVED':
      return {
        label: 'تم التدقيق والاعتماد',
        bgClass: 'bg-emerald-tint',
        textClass: 'text-emerald-deep',
        borderClass: 'border-emerald/30',
      };
    case 'CORRECTION_REQUIRED':
      return {
        label: 'مطلوب تعديل',
        bgClass: 'bg-danger-tint',
        textClass: 'text-danger-deep',
        borderClass: 'border-danger/30',
      };
    case 'PENDING_REVIEW':
    default:
      return {
        label: 'قيد المراجعة',
        bgClass: 'bg-amber-tint',
        textClass: 'text-amber-deep',
        borderClass: 'border-amber/30',
      };
  }
}

export function getHolidayBadgeStyle(type: HolidayType): string {
  switch (type) {
    case 'OFFICIAL':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'EID':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'SPRING':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'EXAMS':
      return 'bg-orange-50 text-orange-800 border-orange-200';
    case 'EMERGENCY':
    default:
      return 'bg-rose-50 text-rose-700 border-rose-200';
  }
}

export function getStudyLevelLabel(level: StudyLevel): string {
  switch (level) {
    case 'UNDERGRAD':
      return 'دراسات أولية';
    case 'MASTERS':
      return 'ماجستير';
    case 'PHD':
      return 'دكتوراه';
  }
}

export function createId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}
