const ONES = [
  '',
  'واحد',
  'اثنان',
  'ثلاثة',
  'أربعة',
  'خمسة',
  'ستة',
  'سبعة',
  'ثمانية',
  'تسعة',
];

const TEENS = [
  'عشرة',
  'أحد عشر',
  'اثنا عشر',
  'ثلاثة عشر',
  'أربعة عشر',
  'خمسة عشر',
  'ستة عشر',
  'سبعة عشر',
  'ثمانية عشر',
  'تسعة عشر',
];

const TENS = [
  '',
  'عشرة',
  'عشرون',
  'ثلاثون',
  'أربعون',
  'خمسون',
  'ستون',
  'سبعون',
  'ثمانون',
  'تسعون',
];

const HUNDREDS = [
  '',
  'مائة',
  'مائتان',
  'ثلاثمائة',
  'أربعمائة',
  'خمسمائة',
  'ستمائة',
  'سبعمائة',
  'ثمانمائة',
  'تسعمائة',
];

function convertBelowThousand(n: number): string {
  if (n === 0) return '';
  const parts: string[] = [];
  const h = Math.floor(n / 100);
  const rem = n % 100;

  if (h > 0) parts.push(HUNDREDS[h]);

  if (rem > 0) {
    if (rem < 10) {
      parts.push(ONES[rem]);
    } else if (rem < 20) {
      parts.push(TEENS[rem - 10]);
    } else {
      const o = rem % 10;
      const t = Math.floor(rem / 10);
      if (o > 0) {
        parts.push(`${ONES[o]} و${TENS[t]}`);
      } else {
        parts.push(TENS[t]);
      }
    }
  }

  return parts.join(' و');
}

function formatScale(
  group: number,
  singular: string,
  dual: string,
  plural: string,
): string {
  if (group === 0) return '';
  if (group === 1) return singular;
  if (group === 2) return dual;
  if (group >= 3 && group <= 10) return `${convertBelowThousand(group)} ${plural}`;
  return `${convertBelowThousand(group)} ${singular}`;
}

/**
 * تفقيط المبالغ بالدينار العراقي وفق الصيغة الرسمية للاستمارة الجامعية.
 * مثال: 1200000 -> "مليون ومائتان ألف دينار عراقي فقط لا غير"
 */
export function tafqeetIQD(amount: number): string {
  const value = Math.round(Math.max(0, Number.isFinite(amount) ? amount : 0));
  if (value === 0) {
    return 'صفر دينار عراقي فقط لا غير';
  }

  const billions = Math.floor(value / 1_000_000_000);
  const millions = Math.floor((value % 1_000_000_000) / 1_000_000);
  const thousands = Math.floor((value % 1_000_000) / 1_000);
  const units = value % 1_000;

  const segments: string[] = [];

  if (billions > 0) {
    segments.push(formatScale(billions, 'مليار', 'ملياران', 'مليارات'));
  }

  if (millions > 0) {
    segments.push(formatScale(millions, 'مليون', 'مليونان', 'ملايين'));
  }

  if (thousands > 0) {
    segments.push(formatScale(thousands, 'ألف', 'ألفان', 'آلاف'));
  }

  if (units > 0) {
    segments.push(convertBelowThousand(units));
  }

  return `${segments.join(' و')} دينار عراقي فقط لا غير`;
}
