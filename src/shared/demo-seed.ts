import {
  DEFAULT_RATES,
  emptyDayHours,
  formatSheetId,
  generateMonthWeeks,
} from './calculator';
import { IRAQI_HOLIDAYS_2026 } from './holidays-seed';
import type {
  AuditStatusRecord,
  ChatMessage,
  CorrectionNote,
  HolidayRecord,
  MonthlySheet,
  ProfessorProfile,
  SystemSettings,
  UserRecord,
} from './types';

export const DEFAULT_YEAR = 2026;
export const DEFAULT_MONTH = 12;

/**
 * كلمة المرور الافتراضية الموحدة للحسابات التجريبية (قبل ربط Firebase Auth الحقيقي).
 * ملاحظة: لم يتم العثور على أي بريد إلكتروني داخل الوثيقة أو ملف الإكسل أو الصور المرجعية.
 */
export const DEFAULT_DEMO_PASSWORD = 'Lecture@2026';

const TS = '2026-12-24T09:00:00.000Z';

export const SEED_SETTINGS: SystemSettings = {
  id: 'global',
  rates: DEFAULT_RATES,
  academicYear: '2026/2027',
  updatedAt: TS,
};

export const SEED_HOLIDAYS: HolidayRecord[] = IRAQI_HOLIDAYS_2026;

export const SEED_USERS: UserRecord[] = [
  {
    id: 'prof-khamael',
    firebaseUid: null,
    email: 'khamael.abbas@uobaghdad.edu.iq',
    fullName: 'أ.د. خمائل عباس خضير',
    role: 'PROFESSOR',
    academicTitle: 'أستاذ',
    position: 'رئيس قسم',
    department: 'قسم علوم الحاسوب',
    college: 'كلية العلوم',
    university: 'جامعة النهرين',
    weeklyQuota: 4,
    active: true,
    lastSyncedAt: '2026-12-24T09:42:00.000Z',
    updatedAt: TS,
  },
  {
    id: 'prof-rana',
    firebaseUid: null,
    email: 'rana.ali@uobaghdad.edu.iq',
    fullName: 'أ.م.د. رنا عبد الحسين علي',
    role: 'PROFESSOR',
    academicTitle: 'أستاذ مساعد',
    position: 'مقرر القسم',
    department: 'قسم علوم الحاسوب',
    college: 'كلية العلوم',
    university: 'جامعة النهرين',
    weeklyQuota: 6,
    active: true,
    lastSyncedAt: '2026-12-24T08:15:00.000Z',
    updatedAt: TS,
  },
  {
    id: 'prof-laith',
    firebaseUid: null,
    email: 'laith.kamel@uobaghdad.edu.iq',
    fullName: 'م.د. ليث محمد كامل',
    role: 'PROFESSOR',
    academicTitle: 'مدرس',
    position: 'تدريسي',
    department: 'قسم علوم الحاسوب',
    college: 'كلية العلوم',
    university: 'جامعة النهرين',
    weeklyQuota: 8,
    active: true,
    lastSyncedAt: '2026-12-23T17:30:00.000Z',
    updatedAt: TS,
  },
  {
    id: 'prof-sara',
    firebaseUid: null,
    email: 'sara.fadhil@uobaghdad.edu.iq',
    fullName: 'أ.م.د. سارة عادل فاضل',
    role: 'PROFESSOR',
    academicTitle: 'أستاذ مساعد',
    position: 'تدريسي',
    department: 'قسم علوم الحاسوب',
    college: 'كلية العلوم',
    university: 'جامعة النهرين',
    weeklyQuota: 8,
    active: true,
    lastSyncedAt: '2026-12-24T07:50:00.000Z',
    updatedAt: TS,
  },
  {
    id: 'prof-khalid',
    firebaseUid: null,
    email: 'khalid.mahmood@uobaghdad.edu.iq',
    fullName: 'م. خالد وليد محمود',
    role: 'PROFESSOR',
    academicTitle: 'مدرس مساعد',
    position: 'تدريسي',
    department: 'قسم علوم الحاسوب',
    college: 'كلية العلوم',
    university: 'جامعة النهرين',
    weeklyQuota: 8,
    active: true,
    lastSyncedAt: null,
    updatedAt: TS,
  },
  {
    id: 'acc-main',
    firebaseUid: null,
    email: 'accountant@uobaghdad.edu.iq',
    fullName: 'المدقق المالي',
    role: 'ACCOUNTANT',
    academicTitle: 'مدرس',
    position: 'مدقق مالي',
    department: 'الشعبة المالية',
    college: 'كلية العلوم',
    university: 'جامعة النهرين',
    weeklyQuota: 0,
    active: true,
    lastSyncedAt: '2026-12-24T10:05:00.000Z',
    updatedAt: TS,
  },
  {
    id: 'admin-main',
    firebaseUid: null,
    email: 'admin@uobaghdad.edu.iq',
    fullName: 'رئيس القسم',
    role: 'ADMIN',
    academicTitle: 'مدرس',
    position: 'مسؤول النظام ورئاسة القسم',
    department: 'قسم علوم الحاسوب',
    college: 'كلية العلوم',
    university: 'جامعة النهرين',
    weeklyQuota: 0,
    active: true,
    lastSyncedAt: '2026-12-24T10:15:00.000Z',
    updatedAt: TS,
  },
];

export const SEED_PROFILES: ProfessorProfile[] = [
  {
    userId: 'prof-khamael',
    departmentHeadName: 'أ.د. خمائل عباس خضير',
    autoDeductHolidays: true,
    schedule: [
      {
        id: 'sch-kh-1',
        dayIndex: 0,
        timeSlot: '8:30-9:30',
        subject: 'تعلم الآلة نظري',
        stage: 'المرحلة الرابعة',
        studyLevel: 'UNDERGRAD',
        lectureType: 'THEORY',
        hours: 2,
      },
      {
        id: 'sch-kh-2',
        dayIndex: 1,
        timeSlot: '8:30-9:30',
        subject: 'تعلم الآلة عملي',
        stage: 'المرحلة الرابعة',
        studyLevel: 'UNDERGRAD',
        lectureType: 'PRACTICAL',
        hours: 4,
      },
      {
        id: 'sch-kh-3',
        dayIndex: 3,
        timeSlot: '10:30-11:30',
        subject: 'تمييز أنماط دكتوراه',
        stage: 'دكتوراه',
        studyLevel: 'PHD',
        lectureType: 'THEORY',
        hours: 2,
      },
    ],
    supervisionStudents: [
      {
        id: 'sup-kh-1',
        name: 'تبارك علي عبد الحسين',
        level: 'UNDERGRAD',
        researchTitle: 'تصنيف الصور الطبية باستخدام الشبكات العصبية',
      },
      {
        id: 'sup-kh-2',
        name: 'دعاء قيس يحيى',
        level: 'MASTERS',
        researchTitle: 'التعلم العميق لكشف التلاعب بالبيانات',
      },
      {
        id: 'sup-kh-3',
        name: 'منى ليث جعفر',
        level: 'MASTERS',
        researchTitle: 'معالجة اللغة العربية باستخدام النماذج الحديثة',
      },
    ],
    updatedAt: TS,
  },
  {
    userId: 'prof-rana',
    departmentHeadName: 'أ.د. خمائل عباس خضير',
    autoDeductHolidays: true,
    schedule: [
      {
        id: 'sch-ra-1',
        dayIndex: 0,
        timeSlot: '9:30-10:30',
        subject: 'هياكل البيانات',
        stage: 'المرحلة الثانية',
        studyLevel: 'UNDERGRAD',
        lectureType: 'THEORY',
        hours: 4,
      },
      {
        id: 'sch-ra-2',
        dayIndex: 2,
        timeSlot: '10:30-11:30',
        subject: 'أمن الشبكات ماجستير',
        stage: 'ماجستير',
        studyLevel: 'MASTERS',
        lectureType: 'THEORY',
        hours: 2,
      },
    ],
    supervisionStudents: [
      { id: 'sup-ra-1', name: 'أحمد ناصر الشمري', level: 'UNDERGRAD' },
      { id: 'sup-ra-2', name: 'فاطمة الحربي', level: 'MASTERS' },
    ],
    updatedAt: TS,
  },
  {
    userId: 'prof-laith',
    departmentHeadName: 'أ.د. خمائل عباس خضير',
    autoDeductHolidays: true,
    schedule: [
      {
        id: 'sch-la-1',
        dayIndex: 1,
        timeSlot: '11:30-12:30',
        subject: 'برمجة الويب المتقدمة',
        stage: 'المرحلة الثالثة',
        studyLevel: 'UNDERGRAD',
        lectureType: 'PRACTICAL',
        hours: 4,
      },
    ],
    supervisionStudents: [
      { id: 'sup-la-1', name: 'سارة العتيبي', level: 'UNDERGRAD' },
    ],
    updatedAt: TS,
  },
  {
    userId: 'prof-sara',
    departmentHeadName: 'أ.د. خمائل عباس خضير',
    autoDeductHolidays: true,
    schedule: [
      {
        id: 'sch-sa-1',
        dayIndex: 2,
        timeSlot: '8:30-9:30',
        subject: 'الذكاء الاصطناعي',
        stage: 'المرحلة الرابعة',
        studyLevel: 'UNDERGRAD',
        lectureType: 'THEORY',
        hours: 4,
      },
    ],
    supervisionStudents: [
      { id: 'sup-sa-1', name: 'عمر سليمان', level: 'MASTERS' },
    ],
    updatedAt: TS,
  },
  {
    userId: 'prof-khalid',
    departmentHeadName: 'أ.د. خمائل عباس خضير',
    autoDeductHolidays: true,
    schedule: [
      {
        id: 'sch-khd-1',
        dayIndex: 4,
        timeSlot: '8:30-9:30',
        subject: 'مختبر قواعد البيانات',
        stage: 'المرحلة الثانية',
        studyLevel: 'UNDERGRAD',
        lectureType: 'PRACTICAL',
        hours: 4,
      },
    ],
    supervisionStudents: [],
    updatedAt: TS,
  },
];

function buildKhamaelDec2026Sheet(): MonthlySheet {
  // مطابق حرفياً لملف الإكسل الرسمي: الورقة 12 (كانون الأول 2026)
  // النتيجة الدقيقة: 16 ساعة أولية (160,000 د.ع) + 52 ساعة عليا (1,040,000 د.ع) = 1,200,000 د.ع
  const weeks = generateMonthWeeks(2026, 12);

  // الأسبوع 1: 29/11 - 03/12
  weeks[0] = {
    ...weeks[0],
    startDate: '2026-11-29',
    endDate: '2026-12-03',
    undergrad: { ...emptyDayHours(), sun: 2, mon: 4, projects: 2 },
    masters: { ...emptyDayHours(), projects: 8 },
    phd: { ...emptyDayHours(), wed: 2 },
  };
  // الأسبوع 2: 06/12 - 10/12 (الخميس عطلة يوم النصر)
  weeks[1] = {
    ...weeks[1],
    startDate: '2026-12-06',
    endDate: '2026-12-10',
    undergrad: { ...emptyDayHours(), sun: 2, mon: 4, projects: 2 },
    masters: { ...emptyDayHours(), projects: 8 },
    phd: { ...emptyDayHours(), wed: 2 },
  };
  // الأسبوع 3: 13/12 - 17/12
  weeks[2] = {
    ...weeks[2],
    startDate: '2026-12-13',
    endDate: '2026-12-17',
    undergrad: { ...emptyDayHours(), sun: 2, mon: 4, projects: 2 },
    masters: { ...emptyDayHours(), projects: 8 },
    phd: { ...emptyDayHours(), wed: 2 },
  };
  // الأسبوع 4: 20/12 - 24/12 (الخميس امتحانات العليا)
  weeks[3] = {
    ...weeks[3],
    startDate: '2026-12-20',
    endDate: '2026-12-24',
    undergrad: { ...emptyDayHours(), sun: 2, mon: 4, projects: 2 },
    masters: { ...emptyDayHours(), projects: 8 },
    phd: { ...emptyDayHours() },
  };
  // الأسبوع 5: 27/12 - 31/12 (الاثنين بدء الامتحانات — يُخصم تلقائياً!)
  weeks[4] = {
    ...weeks[4],
    startDate: '2026-12-27',
    endDate: '2026-12-31',
    undergrad: { ...emptyDayHours(), sun: 2, mon: 4, projects: 2 },
    masters: { ...emptyDayHours(), projects: 8 },
    phd: { ...emptyDayHours() },
  };

  return {
    id: formatSheetId('prof-khamael', 2026, 12),
    professorId: 'prof-khamael',
    year: 2026,
    month: 12,
    weeks,
    updatedAt: TS,
  };
}

function buildKhamaelNov2026PromotionSheet(): MonthlySheet {
  // مطابق حرفياً لملف الإكسل الرسمي: الورقة 11 (تشرين الثاني 2026)
  // الأسابيع 1-3 بسعر أستاذ مساعد (8,000 / 12,000)، الأسبوع 4 ترقية إلى أستاذ (10,000 / 20,000)
  // النتيجة: 10 أولية (88,000) + 48 عليا (672,000) = 760,000 د.ع
  const weeks = generateMonthWeeks(2026, 11);

  for (let i = 0; i < 3; i++) {
    weeks[i] = {
      ...weeks[i],
      undergrad: { ...emptyDayHours(), sun: 2, mon: 2, projects: 2 },
      masters: { ...emptyDayHours(), projects: 8 },
      phd: { ...emptyDayHours(), wed: 2 },
      promotionOverride: {
        enabled: true,
        academicTitle: 'أستاذ مساعد',
        undergradRate: 8000,
        postgradRate: 12000,
        note: 'قبل صدور أمر الترقية العلمية',
      },
    };
  }

  weeks[3] = {
    ...weeks[3],
    undergrad: { ...emptyDayHours(), sun: 2, mon: 4, projects: 2 },
    masters: { ...emptyDayHours(), projects: 8 },
    phd: { ...emptyDayHours(), wed: 2 },
    promotionOverride: {
      enabled: true,
      academicTitle: 'أستاذ',
      undergradRate: 10000,
      postgradRate: 20000,
      note: 'تغيير اللقب العلمي إلى أستاذ',
    },
  };

  weeks[4] = {
    ...weeks[4],
    undergrad: emptyDayHours(),
    masters: emptyDayHours(),
    phd: emptyDayHours(),
  };

  return {
    id: formatSheetId('prof-khamael', 2026, 11),
    professorId: 'prof-khamael',
    year: 2026,
    month: 11,
    weeks,
    updatedAt: TS,
  };
}

function buildKhamaelJan2026Sheet(): MonthlySheet {
  // مثال العطلة الربيعية والامتحانات في كانون الثاني 2026
  const weeks = generateMonthWeeks(2026, 1);
  weeks[0] = {
    ...weeks[0],
    startDate: '2026-01-04',
    endDate: '2026-01-08',
    undergrad: { ...emptyDayHours(), projects: 2 },
    masters: { ...emptyDayHours(), projects: 8 },
    phd: emptyDayHours(),
    promotionOverride: {
      enabled: true,
      academicTitle: 'أستاذ مساعد',
      undergradRate: 8000,
      postgradRate: 12000,
      note: 'أستاذ مساعد (كانون الثاني 2026)',
    },
  };
  weeks[1] = {
    ...weeks[1],
    startDate: '2026-01-11',
    endDate: '2026-01-15',
    undergrad: { ...emptyDayHours(), sun: 2, mon: 2, projects: 2 },
    masters: { ...emptyDayHours(), projects: 8 },
    phd: emptyDayHours(),
    promotionOverride: {
      enabled: true,
      academicTitle: 'أستاذ مساعد',
      undergradRate: 8000,
      postgradRate: 12000,
    },
  };
  weeks[2] = {
    ...weeks[2],
    startDate: '2026-01-18',
    endDate: '2026-01-22',
    undergrad: { ...emptyDayHours(), sun: 2, mon: 2, projects: 2 },
    masters: { ...emptyDayHours(), projects: 8 },
    phd: { ...emptyDayHours(), projects: 4 },
    promotionOverride: {
      enabled: true,
      academicTitle: 'أستاذ مساعد',
      undergradRate: 8000,
      postgradRate: 12000,
    },
  };
  weeks[3] = {
    ...weeks[3],
    startDate: '2026-01-25',
    endDate: '2026-01-29',
    undergrad: { ...emptyDayHours(), sun: 2, projects: 2 },
    masters: { ...emptyDayHours(), projects: 8 },
    phd: { ...emptyDayHours(), projects: 4 },
    promotionOverride: {
      enabled: true,
      academicTitle: 'أستاذ مساعد',
      undergradRate: 8000,
      postgradRate: 12000,
    },
  };
  return {
    id: formatSheetId('prof-khamael', 2026, 1),
    professorId: 'prof-khamael',
    year: 2026,
    month: 1,
    weeks,
    updatedAt: TS,
  };
}

function buildSimpleDecSheet(
  profId: string,
  ugSun: number,
  ugMon: number,
  ugTue: number,
  ugProj: number,
  msWed: number,
  msProj: number,
): MonthlySheet {
  const weeks = generateMonthWeeks(2026, 12);
  const dates: [string, string][] = [
    ['2026-11-29', '2026-12-03'],
    ['2026-12-06', '2026-12-10'],
    ['2026-12-13', '2026-12-17'],
    ['2026-12-20', '2026-12-24'],
    ['2026-12-27', '2026-12-31'],
  ];
  for (let i = 0; i < 5; i++) {
    weeks[i] = {
      ...weeks[i],
      startDate: dates[i][0],
      endDate: dates[i][1],
      undergrad: {
        ...emptyDayHours(),
        sun: ugSun,
        mon: ugMon,
        tue: ugTue,
        projects: ugProj,
      },
      masters: {
        ...emptyDayHours(),
        wed: i < 4 ? msWed : 0,
        projects: msProj,
      },
      phd: emptyDayHours(),
    };
  }
  return {
    id: formatSheetId(profId, 2026, 12),
    professorId: profId,
    year: 2026,
    month: 12,
    weeks,
    updatedAt: TS,
  };
}

export const SEED_MONTHLY_SHEETS: MonthlySheet[] = [
  buildKhamaelDec2026Sheet(),
  buildKhamaelNov2026PromotionSheet(),
  buildKhamaelJan2026Sheet(),
  buildSimpleDecSheet('prof-rana', 4, 2, 2, 2, 2, 2),
  buildSimpleDecSheet('prof-laith', 4, 4, 2, 2, 0, 2),
  buildSimpleDecSheet('prof-sara', 2, 4, 4, 2, 2, 2),
  buildSimpleDecSheet('prof-khalid', 4, 4, 4, 0, 0, 0),
];

export const SEED_CORRECTION_NOTES: CorrectionNote[] = [];

export const SEED_MESSAGES: ChatMessage[] = [];

export const SEED_AUDIT_STATUSES: AuditStatusRecord[] = [
  {
    id: formatSheetId('prof-khamael', 2026, 12),
    professorId: 'prof-khamael',
    year: 2026,
    month: 12,
    status: 'APPROVED',
    updatedById: 'acc-main',
    updatedByName: 'المدقق المالي',
    note: 'تم التدقيق والمطابقة الكاملة مع جدول الدروس الأسبوعي',
    updatedAt: '2026-12-24T09:40:00.000Z',
  },
  {
    id: formatSheetId('prof-rana', 2026, 12),
    professorId: 'prof-rana',
    year: 2026,
    month: 12,
    status: 'CORRECTION_REQUIRED',
    updatedById: 'acc-main',
    updatedByName: 'المدقق المالي',
    note: 'بانتظار تحديث أسماء طلبة الماجستير',
    updatedAt: '2026-12-24T09:31:00.000Z',
  },
  {
    id: formatSheetId('prof-laith', 2026, 12),
    professorId: 'prof-laith',
    year: 2026,
    month: 12,
    status: 'PENDING_REVIEW',
    updatedById: 'acc-main',
    updatedByName: 'المدقق المالي',
    note: '',
    updatedAt: TS,
  },
  {
    id: formatSheetId('prof-sara', 2026, 12),
    professorId: 'prof-sara',
    year: 2026,
    month: 12,
    status: 'APPROVED',
    updatedById: 'acc-main',
    updatedByName: 'المدقق المالي',
    note: 'جاهز للصرف',
    updatedAt: TS,
  },
  {
    id: formatSheetId('prof-khalid', 2026, 12),
    professorId: 'prof-khalid',
    year: 2026,
    month: 12,
    status: 'PENDING_REVIEW',
    updatedById: 'acc-main',
    updatedByName: 'المدقق المالي',
    note: '',
    updatedAt: TS,
  },
];
