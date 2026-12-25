import type { AuditStatus, HolidayType, StudyLevel, UserRole } from '../shared/types';

export function formatDateTimeArabic(iso: string | null | undefined): string {
  if (!iso) return 'لم تتم المزامنة بعد';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('ar-IQ', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}

export function formatTimeArabic(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('ar-IQ', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  } catch {
    return d.toISOString().slice(11, 16);
  }
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'PROFESSOR':
      return 'تدريسي';
    case 'ACCOUNTANT':
      return 'مدقق مالي';
    case 'ADMIN':
      return 'أدمن / رئاسة القسم';
  }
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
