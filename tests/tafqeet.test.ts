import { describe, expect, it } from 'vitest';
import { tafqeetIQD } from '../src/shared/tafqeet';

describe('tafqeetIQD (التفقيط العربي الرسمي)', () => {
  it('formats zero correctly', () => {
    expect(tafqeetIQD(0)).toBe('صفر دينار عراقي فقط لا غير');
  });

  it('matches reference Excel total 1,200,000 IQD exactly', () => {
    expect(tafqeetIQD(1_200_000)).toBe(
      'مليون ومائتان ألف دينار عراقي فقط لا غير',
    );
  });

  it('formats weekly and monthly subtotals accurately', () => {
    expect(tafqeetIQD(160_000)).toBe('مائة وستون ألف دينار عراقي فقط لا غير');
    expect(tafqeetIQD(200_000)).toBe('مائتان ألف دينار عراقي فقط لا غير');
    expect(tafqeetIQD(280_000)).toBe('مائتان وثمانون ألف دينار عراقي فقط لا غير');
    expect(tafqeetIQD(760_000)).toBe('سبعمائة وستون ألف دينار عراقي فقط لا غير');
    expect(tafqeetIQD(1_040_000)).toBe('مليون وأربعون ألف دينار عراقي فقط لا غير');
  });

  it('formats dual millions and plural millions correctly', () => {
    expect(tafqeetIQD(2_450_000)).toBe(
      'مليونان وأربعمائة وخمسون ألف دينار عراقي فقط لا غير',
    );
    expect(tafqeetIQD(8_950_000)).toBe(
      'ثمانية ملايين وتسعمائة وخمسون ألف دينار عراقي فقط لا غير',
    );
  });

  it('handles small amounts and singular/dual thousands', () => {
    expect(tafqeetIQD(1_000)).toBe('ألف دينار عراقي فقط لا غير');
    expect(tafqeetIQD(2_000)).toBe('ألفان دينار عراقي فقط لا غير');
    expect(tafqeetIQD(10_000)).toBe('عشرة آلاف دينار عراقي فقط لا غير');
    expect(tafqeetIQD(11_000)).toBe('أحد عشر ألف دينار عراقي فقط لا غير');
  });
});
