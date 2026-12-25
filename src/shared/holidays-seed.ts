import type { HolidayRecord } from './types';

const SEED_TS = '2026-01-01T00:00:00.000Z';

/**
 * تقويم العطل الرسمية العراقية والأعياد والامتحانات لعام 2026
 */
export const IRAQI_HOLIDAYS_2026: HolidayRecord[] = [
  {
    id: 'hol-new-year-2026',
    date: '2026-01-01',
    endDate: '2026-01-01',
    title: 'رأس السنة الميلادية',
    type: 'OFFICIAL',
    updatedAt: SEED_TS,
  },
  {
    id: 'hol-jan-exams-2026',
    date: '2026-01-04',
    endDate: '2026-01-05',
    title: 'امتحانات نصف السنة',
    type: 'EXAMS',
    updatedAt: SEED_TS,
  },
  {
    id: 'hol-army-day-2026',
    date: '2026-01-06',
    endDate: '2026-01-06',
    title: 'عيد الجيش العراقي',
    type: 'OFFICIAL',
    updatedAt: SEED_TS,
  },
  {
    id: 'hol-spring-break-2026',
    date: '2026-01-18',
    endDate: '2026-01-29',
    title: 'العطلة الربيعية',
    type: 'SPRING',
    updatedAt: SEED_TS,
  },
  {
    id: 'hol-eid-fitr-2026',
    date: '2026-03-20',
    endDate: '2026-03-23',
    title: 'عيد الفطر المبارك',
    type: 'EID',
    updatedAt: SEED_TS,
  },
  {
    id: 'hol-nowruz-2026',
    date: '2026-03-21',
    endDate: '2026-03-21',
    title: 'عيد نوروز',
    type: 'OFFICIAL',
    updatedAt: SEED_TS,
  },
  {
    id: 'hol-labor-day-2026',
    date: '2026-05-01',
    endDate: '2026-05-01',
    title: 'عيد العمال العالمي',
    type: 'OFFICIAL',
    updatedAt: SEED_TS,
  },
  {
    id: 'hol-eid-adha-2026',
    date: '2026-05-27',
    endDate: '2026-05-30',
    title: 'عيد الأضحى المبارك',
    type: 'EID',
    updatedAt: SEED_TS,
  },
  {
    id: 'hol-national-day-2026',
    date: '2026-10-03',
    endDate: '2026-10-03',
    title: 'العيد الوطني العراقي',
    type: 'OFFICIAL',
    updatedAt: SEED_TS,
  },
  {
    id: 'hol-victory-day-2026',
    date: '2026-12-10',
    endDate: '2026-12-10',
    title: 'يوم النصر العراقي',
    type: 'OFFICIAL',
    updatedAt: SEED_TS,
  },
  {
    id: 'hol-pg-exams-dec-2026',
    date: '2026-12-24',
    endDate: '2026-12-24',
    title: 'امتحانات العليا',
    type: 'EXAMS',
    updatedAt: SEED_TS,
  },
  {
    id: 'hol-christmas-2026',
    date: '2026-12-25',
    endDate: '2026-12-25',
    title: 'عيد الميلاد المجيد',
    type: 'OFFICIAL',
    updatedAt: SEED_TS,
  },
  {
    id: 'hol-final-exams-dec-2026',
    date: '2026-12-28',
    endDate: '2026-12-30',
    title: 'بدء الامتحانات النهائية',
    type: 'EXAMS',
    updatedAt: SEED_TS,
  },
];
