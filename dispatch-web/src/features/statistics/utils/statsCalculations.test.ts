import { describe, it, expect } from 'vitest';
import {
  calculateCompletionRate,
  extendDriverStatistics,
  extendCompanyStatistics,
  calculateDriversSummary,
  calculateCompaniesSummary,
  prepareStatusDistributionData,
  prepareDailyChartData,
  getTopDriversByField,
  getTopCompaniesByField,
  calculateGradeDistribution,
  formatAmount,
  formatAmountShort,
  calculateTrend,
  getCompletionRateColor,
  getCompletionRateBgColor,
  truncateName,
  STATUS_LABELS,
  STATUS_COLORS,
} from './statsCalculations';
import type { ExtendedDriverStatistics, ExtendedCompanyStatistics } from '../types/statistics.types';

// ===== Helper: 테스트 데이터 생성 =====

const makeDriver = (overrides: Partial<ExtendedDriverStatistics> = {}): ExtendedDriverStatistics => ({
  driverId: 1,
  driverName: '홍길동',
  phone: '010-1234-5678',
  grade: 'GRADE_3' as any,
  averageRating: 4.5,
  totalRatings: 10,
  totalDispatches: 20,
  completedDispatches: 15,
  cancelledDispatches: 2,
  completionRate: 75,
  warningCount: 0,
  isActive: true,
  verificationStatus: 'VERIFIED' as any,
  ...overrides,
});

const makeCompany = (overrides: Partial<ExtendedCompanyStatistics> = {}): ExtendedCompanyStatistics => ({
  companyId: 1,
  companyName: '테스트건설',
  businessNumber: '123-45-67890',
  status: 'APPROVED' as any,
  totalDispatches: 30,
  completedDispatches: 25,
  cancelledDispatches: 3,
  completionRate: 83,
  totalAmount: 5000000,
  warningCount: 1,
  employeeCount: 5,
  ...overrides,
});

// ===== calculateCompletionRate =====

describe('calculateCompletionRate', () => {
  it('정상 비율 계산', () => {
    expect(calculateCompletionRate(15, 20)).toBe(75);
  });

  it('total=0이면 0 반환 (division by zero 방지)', () => {
    expect(calculateCompletionRate(0, 0)).toBe(0);
  });

  it('전부 완료 시 100', () => {
    expect(calculateCompletionRate(10, 10)).toBe(100);
  });

  it('반올림 처리', () => {
    expect(calculateCompletionRate(1, 3)).toBe(33); // 33.33... → 33
    expect(calculateCompletionRate(2, 3)).toBe(67); // 66.66... → 67
  });
});

// ===== extendDriverStatistics =====

describe('extendDriverStatistics', () => {
  it('completionRate 필드 추가', () => {
    const input = [{ totalDispatches: 10, completedDispatches: 8 }] as any;
    const result = extendDriverStatistics(input);
    expect(result[0].completionRate).toBe(80);
  });

  it('빈 배열 처리', () => {
    expect(extendDriverStatistics([])).toEqual([]);
  });
});

// ===== extendCompanyStatistics =====

describe('extendCompanyStatistics', () => {
  it('completionRate 필드 추가', () => {
    const input = [{ totalDispatches: 20, completedDispatches: 18 }] as any;
    const result = extendCompanyStatistics(input);
    expect(result[0].completionRate).toBe(90);
  });
});

// ===== calculateDriversSummary =====

describe('calculateDriversSummary', () => {
  it('장비 공급사 통계 합산', () => {
    const drivers = [
      makeDriver({ totalDispatches: 10, completedDispatches: 8, cancelledDispatches: 1, isActive: true, averageRating: 4.0, totalRatings: 5 }),
      makeDriver({ driverId: 2, totalDispatches: 20, completedDispatches: 15, cancelledDispatches: 3, isActive: false, averageRating: 3.5, totalRatings: 10 }),
    ];

    const summary = calculateDriversSummary(drivers);
    expect(summary.totalCount).toBe(2);
    expect(summary.totalDispatches).toBe(30);
    expect(summary.totalCompleted).toBe(23);
    expect(summary.totalCancelled).toBe(4);
    expect(summary.activeCount).toBe(1);
    expect(summary.averageRating).toBe(3.75); // (4.0 + 3.5) / 2
    expect(summary.averageCompletionRate).toBe(77); // 23/30 = 76.66 → 77
  });

  it('빈 배열 → 전부 0', () => {
    const summary = calculateDriversSummary([]);
    expect(summary.totalCount).toBe(0);
    expect(summary.totalDispatches).toBe(0);
    expect(summary.averageRating).toBe(0);
  });

  it('평점 없는 장비 공급사 제외 후 평균 계산', () => {
    const drivers = [
      makeDriver({ averageRating: 4.0, totalRatings: 5 }),
      makeDriver({ driverId: 2, averageRating: 0, totalRatings: 0 }), // 평점 없음
    ];
    const summary = calculateDriversSummary(drivers);
    expect(summary.averageRating).toBe(4.0); // totalRatings=0인 장비 공급사 제외
  });
});

// ===== calculateCompaniesSummary =====

describe('calculateCompaniesSummary', () => {
  it('설치 협력사 통계 합산 + totalAmount 포함', () => {
    const companies = [
      makeCompany({ totalDispatches: 10, completedDispatches: 8, totalAmount: 1000000, status: 'APPROVED' as any }),
      makeCompany({ companyId: 2, totalDispatches: 20, completedDispatches: 18, totalAmount: 2000000, status: 'PENDING' as any }),
    ];

    const summary = calculateCompaniesSummary(companies);
    expect(summary.totalAmount).toBe(3000000);
    expect(summary.activeCount).toBe(1); // APPROVED 1개
  });
});

// ===== prepareStatusDistributionData =====

describe('prepareStatusDistributionData', () => {
  it('상태별 라벨/색상 매핑', () => {
    const data = prepareStatusDistributionData({ OPEN: 5, COMPLETED: 10 });
    expect(data).toHaveLength(2);

    const open = data.find(d => d.name === STATUS_LABELS['OPEN']);
    expect(open).toBeDefined();
    expect(open!.value).toBe(5);
    expect(open!.color).toBe(STATUS_COLORS['OPEN']);
  });

  it('알 수 없는 상태 → status 키 자체를 이름으로', () => {
    const data = prepareStatusDistributionData({ UNKNOWN_STATUS: 3 });
    expect(data[0].name).toBe('UNKNOWN_STATUS');
    expect(data[0].color).toBe('#6B7280'); // fallback gray
  });
});

// ===== prepareDailyChartData =====

describe('prepareDailyChartData', () => {
  it('날짜 MM-DD 포맷 변환', () => {
    const input = [{ date: '2026-02-19', dispatches: 5, completed: 3, cancelled: 1 }];
    const result = prepareDailyChartData(input);
    expect(result[0].date).toBe('02-19');
    expect(result[0].dispatches).toBe(5);
  });
});

// ===== getTopDriversByField =====

describe('getTopDriversByField', () => {
  it('지정 필드 기준 내림차순 정렬 + limit 적용', () => {
    const drivers = [
      makeDriver({ driverId: 1, totalDispatches: 5 }),
      makeDriver({ driverId: 2, totalDispatches: 20 }),
      makeDriver({ driverId: 3, totalDispatches: 10 }),
    ];

    const top2 = getTopDriversByField(drivers, 'totalDispatches', 2);
    expect(top2).toHaveLength(2);
    expect(top2[0].driverId).toBe(2); // 20건
    expect(top2[1].driverId).toBe(3); // 10건
  });

  it('원본 배열 변경하지 않음 (immutable)', () => {
    const drivers = [makeDriver({ totalDispatches: 1 }), makeDriver({ driverId: 2, totalDispatches: 2 })];
    const original = [...drivers];
    getTopDriversByField(drivers, 'totalDispatches', 1);
    expect(drivers[0].driverId).toBe(original[0].driverId);
  });
});

// ===== getTopCompaniesByField =====

describe('getTopCompaniesByField', () => {
  it('금액 기준 상위 추출', () => {
    const companies = [
      makeCompany({ companyId: 1, totalAmount: 100 }),
      makeCompany({ companyId: 2, totalAmount: 500 }),
      makeCompany({ companyId: 3, totalAmount: 300 }),
    ];

    const top = getTopCompaniesByField(companies, 'totalAmount', 2);
    expect(top[0].companyId).toBe(2);
    expect(top[1].companyId).toBe(3);
  });
});

// ===== calculateGradeDistribution =====

describe('calculateGradeDistribution', () => {
  it('등급별 장비 공급사 수 집계', () => {
    const drivers = [
      makeDriver({ grade: 'GRADE_1' as any }),
      makeDriver({ grade: 'GRADE_1' as any }),
      makeDriver({ grade: 'GRADE_2' as any }),
      makeDriver({ grade: 'GRADE_3' as any }),
    ];

    const dist = calculateGradeDistribution(drivers);
    expect(dist['GRADE_1']).toBe(2);
    expect(dist['GRADE_2']).toBe(1);
    expect(dist['GRADE_3']).toBe(1);
  });

  it('grade 없으면 GRADE_3 기본값', () => {
    const drivers = [makeDriver({ grade: undefined as any })];
    const dist = calculateGradeDistribution(drivers);
    expect(dist['GRADE_3']).toBe(1);
  });
});

// ===== formatAmount =====

describe('formatAmount', () => {
  it('1억 이상 → X.X억', () => {
    expect(formatAmount(150000000)).toBe('1.5억');
    expect(formatAmount(100000000)).toBe('1.0억');
  });

  it('1만 이상 → X만원', () => {
    expect(formatAmount(50000)).toBe('5만원');
    expect(formatAmount(250000)).toBe('25만원');
  });

  it('1만 미만 → 콤마 포맷', () => {
    expect(formatAmount(9999)).toBe('9,999원');
    expect(formatAmount(0)).toBe('0원');
  });
});

// ===== formatAmountShort =====

describe('formatAmountShort', () => {
  it('1억 이상 → X.X억', () => {
    expect(formatAmountShort(200000000)).toBe('2.0억');
  });

  it('1만 이상 → X만', () => {
    expect(formatAmountShort(50000)).toBe('5만');
  });

  it('1만 미만 → X천', () => {
    expect(formatAmountShort(5000)).toBe('5천');
    expect(formatAmountShort(1500)).toBe('2천'); // Math.round(1500/1000) = 2
  });
});

// ===== calculateTrend =====

describe('calculateTrend', () => {
  it('증가 트렌드', () => {
    const t = calculateTrend(120, 100);
    expect(t.value).toBe(120);
    expect(t.change).toBe(20);
    expect(t.changePercent).toBe(20);
    expect(t.isUp).toBe(true);
  });

  it('감소 트렌드', () => {
    const t = calculateTrend(80, 100);
    expect(t.change).toBe(-20);
    expect(t.changePercent).toBe(-20);
    expect(t.isUp).toBe(false);
  });

  it('이전값 0이면 changePercent=0', () => {
    const t = calculateTrend(50, 0);
    expect(t.changePercent).toBe(0);
  });

  it('동일 값 → change=0, isUp=true', () => {
    const t = calculateTrend(100, 100);
    expect(t.change).toBe(0);
    expect(t.isUp).toBe(true);
  });
});

// ===== getCompletionRateColor =====

describe('getCompletionRateColor', () => {
  it('80% 이상 → green', () => {
    expect(getCompletionRateColor(80)).toBe('text-green-600');
    expect(getCompletionRateColor(100)).toBe('text-green-600');
  });

  it('50~79% → yellow', () => {
    expect(getCompletionRateColor(50)).toBe('text-yellow-600');
    expect(getCompletionRateColor(79)).toBe('text-yellow-600');
  });

  it('50% 미만 → red', () => {
    expect(getCompletionRateColor(49)).toBe('text-red-600');
    expect(getCompletionRateColor(0)).toBe('text-red-600');
  });
});

// ===== getCompletionRateBgColor =====

describe('getCompletionRateBgColor', () => {
  it('80+ → green, 50~79 → yellow, <50 → red', () => {
    expect(getCompletionRateBgColor(90)).toBe('bg-green-500');
    expect(getCompletionRateBgColor(60)).toBe('bg-yellow-500');
    expect(getCompletionRateBgColor(30)).toBe('bg-red-500');
  });
});

// ===== truncateName =====

describe('truncateName', () => {
  it('maxLength 이하 → 그대로', () => {
    expect(truncateName('홍길동', 8)).toBe('홍길동');
  });

  it('maxLength 초과 → ...으로 자름', () => {
    expect(truncateName('가나다라마바사아자', 5)).toBe('가나다라마...');
  });

  it('기본 maxLength=8', () => {
    expect(truncateName('12345678')).toBe('12345678');
    expect(truncateName('123456789')).toBe('12345678...');
  });
});
