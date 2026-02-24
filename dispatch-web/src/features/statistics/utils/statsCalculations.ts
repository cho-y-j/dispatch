// 통계 계산 유틸리티 함수

import {
  ExtendedDriverStatistics,
  ExtendedCompanyStatistics,
  StatusDistributionData,
  DailyChartData,
} from '../types/statistics.types';
import { DriverStatistics, CompanyStatistics, DailyStats } from '../../../types';

// ========================================
// 완료율 계산
// ========================================
export function calculateCompletionRate(completed: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((completed / total) * 100);
}

// ========================================
// 장비 공급사 통계 확장 (완료율 추가)
// ========================================
export function extendDriverStatistics(stats: DriverStatistics[]): ExtendedDriverStatistics[] {
  return stats.map((driver) => ({
    ...driver,
    completionRate: calculateCompletionRate(driver.completedDispatches, driver.totalDispatches),
  }));
}

// ========================================
// 설치 협력사 통계 확장 (완료율 추가)
// ========================================
export function extendCompanyStatistics(stats: CompanyStatistics[]): ExtendedCompanyStatistics[] {
  return stats.map((company) => ({
    ...company,
    completionRate: calculateCompletionRate(company.completedDispatches, company.totalDispatches),
  }));
}

// ========================================
// 통계 요약 계산
// ========================================
export interface StatsSummary {
  totalCount: number;
  totalDispatches: number;
  totalCompleted: number;
  totalCancelled: number;
  totalAmount: number;
  averageRating: number;
  averageCompletionRate: number;
  activeCount: number;
}

export function calculateDriversSummary(stats: ExtendedDriverStatistics[]): StatsSummary {
  const totalCount = stats.length;
  const totalDispatches = stats.reduce((sum, d) => sum + d.totalDispatches, 0);
  const totalCompleted = stats.reduce((sum, d) => sum + d.completedDispatches, 0);
  const totalCancelled = stats.reduce((sum, d) => sum + d.cancelledDispatches, 0);
  const activeCount = stats.filter((d) => d.isActive).length;

  const ratings = stats.filter((d) => d.totalRatings > 0);
  const averageRating =
    ratings.length > 0
      ? ratings.reduce((sum, d) => sum + d.averageRating, 0) / ratings.length
      : 0;

  return {
    totalCount,
    totalDispatches,
    totalCompleted,
    totalCancelled,
    totalAmount: 0,
    averageRating,
    averageCompletionRate: calculateCompletionRate(totalCompleted, totalDispatches),
    activeCount,
  };
}

export function calculateCompaniesSummary(stats: ExtendedCompanyStatistics[]): StatsSummary {
  const totalCount = stats.length;
  const totalDispatches = stats.reduce((sum, c) => sum + c.totalDispatches, 0);
  const totalCompleted = stats.reduce((sum, c) => sum + c.completedDispatches, 0);
  const totalCancelled = stats.reduce((sum, c) => sum + c.cancelledDispatches, 0);
  const totalAmount = stats.reduce((sum, c) => sum + c.totalAmount, 0);

  return {
    totalCount,
    totalDispatches,
    totalCompleted,
    totalCancelled,
    totalAmount,
    averageRating: 0,
    averageCompletionRate: calculateCompletionRate(totalCompleted, totalDispatches),
    activeCount: stats.filter((c) => c.status === 'APPROVED').length,
  };
}

// ========================================
// 차트 데이터 변환
// ========================================
export const STATUS_COLORS: Record<string, string> = {
  OPEN: '#10B981',
  MATCHED: '#3B82F6',
  IN_PROGRESS: '#F59E0B',
  COMPLETED: '#6B7280',
  CANCELLED: '#EF4444',
};

export const STATUS_LABELS: Record<string, string> = {
  OPEN: '배차 대기',
  MATCHED: '매칭 완료',
  IN_PROGRESS: '작업 중',
  COMPLETED: '완료',
  CANCELLED: '취소',
};

export function prepareStatusDistributionData(
  statusCounts: Record<string, number>
): StatusDistributionData[] {
  return Object.entries(statusCounts).map(([status, count]) => ({
    name: STATUS_LABELS[status] || status,
    value: count,
    color: STATUS_COLORS[status] || '#6B7280',
  }));
}

export function prepareDailyChartData(dailyStats: DailyStats[]): DailyChartData[] {
  return dailyStats.map((day) => ({
    date: day.date.substring(5), // MM-DD format
    dispatches: day.dispatches,
    completed: day.completed,
    cancelled: day.cancelled,
  }));
}

// ========================================
// 상위 N개 추출
// ========================================
export function getTopDriversByField(
  stats: ExtendedDriverStatistics[],
  field: keyof ExtendedDriverStatistics,
  limit: number = 5
): ExtendedDriverStatistics[] {
  return [...stats]
    .sort((a, b) => {
      const aVal = typeof a[field] === 'number' ? a[field] : 0;
      const bVal = typeof b[field] === 'number' ? b[field] : 0;
      return (bVal as number) - (aVal as number);
    })
    .slice(0, limit);
}

export function getTopCompaniesByField(
  stats: ExtendedCompanyStatistics[],
  field: keyof ExtendedCompanyStatistics,
  limit: number = 5
): ExtendedCompanyStatistics[] {
  return [...stats]
    .sort((a, b) => {
      const aVal = typeof a[field] === 'number' ? a[field] : 0;
      const bVal = typeof b[field] === 'number' ? b[field] : 0;
      return (bVal as number) - (aVal as number);
    })
    .slice(0, limit);
}

// ========================================
// 등급별 분포 계산
// ========================================
export function calculateGradeDistribution(stats: ExtendedDriverStatistics[]): Record<string, number> {
  return stats.reduce((acc, driver) => {
    const grade = driver.grade || 'GRADE_3';
    acc[grade] = (acc[grade] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
}

// ========================================
// 금액 포맷팅
// ========================================
export function formatAmount(amount: number): string {
  if (amount >= 100000000) {
    return `${(amount / 100000000).toFixed(1)}억`;
  }
  if (amount >= 10000) {
    return `${Math.round(amount / 10000)}만원`;
  }
  return `${amount.toLocaleString()}원`;
}

export function formatAmountShort(amount: number): string {
  if (amount >= 100000000) {
    return `${(amount / 100000000).toFixed(1)}억`;
  }
  if (amount >= 10000) {
    return `${Math.round(amount / 10000)}만`;
  }
  return `${Math.round(amount / 1000)}천`;
}

// ========================================
// 트렌드 계산
// ========================================
export interface TrendData {
  value: number;
  change: number;
  changePercent: number;
  isUp: boolean;
}

export function calculateTrend(current: number, previous: number): TrendData {
  const change = current - previous;
  const changePercent = previous !== 0 ? Math.round((change / previous) * 100) : 0;

  return {
    value: current,
    change,
    changePercent,
    isUp: change >= 0,
  };
}

// ========================================
// 완료율 색상
// ========================================
export function getCompletionRateColor(rate: number): string {
  if (rate >= 80) return 'text-green-600';
  if (rate >= 50) return 'text-yellow-600';
  return 'text-red-600';
}

export function getCompletionRateBgColor(rate: number): string {
  if (rate >= 80) return 'bg-green-500';
  if (rate >= 50) return 'bg-yellow-500';
  return 'bg-red-500';
}

// ========================================
// 이름 truncate
// ========================================
export function truncateName(name: string, maxLength: number = 8): string {
  if (name.length <= maxLength) return name;
  return `${name.substring(0, maxLength)}...`;
}
