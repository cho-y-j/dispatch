import { ExtendedDriverStatistics, ExtendedCompanyStatistics } from '../types/statistics.types';
import { DashboardStatistics, DriverGradeLabels } from '../../../types';
import { ScopedDriverStatistics, CompanyStatistics as ApiCompanyStatistics } from '../../../api/statistics';

type ExportFormat = 'csv' | 'excel';

function escapeCSVValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadFile(content: string, filename: string, mimeType: string): void {
  const BOM = '\uFEFF';
  const blob = new Blob([BOM + content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function arrayToCSV(headers: string[], rows: string[][]): string {
  const headerLine = headers.map(escapeCSVValue).join(',');
  const dataLines = rows.map((row) => row.map(escapeCSVValue).join(','));
  return [headerLine, ...dataLines].join('\n');
}

function getDateString(): string {
  const now = new Date();
  return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function exportDriversToCSV(drivers: ExtendedDriverStatistics[]): void {
  const headers = [
    '장비 공급사ID',
    '장비 공급사명',
    '연락처',
    '등급',
    '평균평점',
    '총평가수',
    '총배차',
    '완료',
    '취소',
    '완료율(%)',
    '경고횟수',
    '활성상태',
    '인증상태',
  ];

  const rows = drivers.map((d) => [
    String(d.driverId),
    d.driverName,
    d.phone ? `="${d.phone}"` : '',
    DriverGradeLabels[d.grade as keyof typeof DriverGradeLabels] || d.grade,
    d.averageRating?.toFixed(1) || '0',
    String(d.totalRatings || 0),
    String(d.totalDispatches),
    String(d.completedDispatches),
    String(d.cancelledDispatches),
    d.completionRate?.toFixed(1) || '0',
    String(d.warningCount),
    d.isActive ? '활성' : '비활성',
    d.verificationStatus,
  ]);

  const csv = arrayToCSV(headers, rows);
  downloadFile(csv, `장비 공급사통계_${getDateString()}.csv`, 'text/csv;charset=utf-8');
}

export function exportCompaniesToCSV(companies: ExtendedCompanyStatistics[]): void {
  const headers = [
    '설치 협력사ID',
    '설치 협력사명',
    '사업자번호',
    '상태',
    '총배차',
    '완료',
    '취소',
    '완료율(%)',
    '총이용금액',
    '경고횟수',
    '직원수',
  ];

  const rows = companies.map((c) => [
    String(c.companyId),
    c.companyName,
    c.businessNumber,
    c.status,
    String(c.totalDispatches),
    String(c.completedDispatches),
    String(c.cancelledDispatches),
    c.completionRate?.toFixed(1) || '0',
    String(c.totalAmount),
    String(c.warningCount),
    String(c.employeeCount),
  ]);

  const csv = arrayToCSV(headers, rows);
  downloadFile(csv, `설치 협력사통계_${getDateString()}.csv`, 'text/csv;charset=utf-8');
}

export function exportScopedDriversToCSV(drivers: ScopedDriverStatistics[]): void {
  const headers = [
    '장비 공급사ID',
    '장비 공급사명',
    '연락처',
    '등급',
    '이용배차',
    '완료',
    '취소',
    '완료율(%)',
    '이용금액',
    '전체평점',
    '전체평가수',
    '전체배차',
    '전체완료율(%)',
    '전체경고',
  ];

  const rows = drivers.map((d) => [
    String(d.driverId),
    d.driverName,
    d.phone ? `="${d.phone}"` : '',
    DriverGradeLabels[d.grade as keyof typeof DriverGradeLabels] || d.grade,
    String(d.scopedTotalDispatches),
    String(d.scopedCompletedDispatches),
    String(d.scopedCancelledDispatches),
    d.scopedCompletionRate?.toFixed(1) || '0',
    String(d.scopedTotalAmount),
    d.globalAverageRating?.toFixed(1) || '0',
    String(d.globalTotalRatings || 0),
    String(d.globalTotalDispatches),
    d.globalCompletionRate?.toFixed(1) || '0',
    String(d.globalWarningCount || 0),
  ]);

  const csv = arrayToCSV(headers, rows);
  downloadFile(csv, `이용_장비공급사_통계_${getDateString()}.csv`, 'text/csv;charset=utf-8');
}

export function exportDashboardToCSV(stats: DashboardStatistics): void {
  const summaryHeaders = ['항목', '값'];
  const summaryRows = [
    ['총 배차', String(stats.totalDispatches)],
    ['총 장비 공급사', String(stats.totalDrivers)],
    ['총 설치 협력사', String(stats.totalCompanies)],
    ['완료율(%)', String(stats.completionRate)],
    ['오늘 배차', String(stats.todayDispatches)],
    ['오늘 완료', String(stats.todayCompleted)],
    ['오늘 취소', String(stats.todayCancelled)],
    ['승인대기 장비 공급사', String(stats.pendingDrivers)],
    ['승인대기 설치 협력사', String(stats.pendingCompanies)],
  ];

  let csv = '=== 대시보드 요약 ===\n';
  csv += arrayToCSV(summaryHeaders, summaryRows);
  csv += '\n\n=== 상태별 배차 분포 ===\n';

  const statusHeaders = ['상태', '건수'];
  const statusRows = Object.entries(stats.dispatchesByStatus).map(([status, count]) => [
    status,
    String(count),
  ]);
  csv += arrayToCSV(statusHeaders, statusRows);

  if (stats.dailyStats && stats.dailyStats.length > 0) {
    csv += '\n\n=== 일별 통계 ===\n';
    const dailyHeaders = ['날짜', '배차', '완료', '취소'];
    const dailyRows = stats.dailyStats.map((d) => [
      d.date,
      String(d.dispatches),
      String(d.completed),
      String(d.cancelled),
    ]);
    csv += arrayToCSV(dailyHeaders, dailyRows);
  }

  downloadFile(csv, `대시보드통계_${getDateString()}.csv`, 'text/csv;charset=utf-8');
}

export function exportCompanyOverviewToCSV(stats: ApiCompanyStatistics): void {
  const completionRate = stats.totalDispatches > 0
    ? ((stats.completedDispatches / stats.totalDispatches) * 100).toFixed(1)
    : '0';
  const avgAmount = stats.totalDispatches > 0
    ? Math.round(stats.totalAmount / stats.totalDispatches)
    : 0;
  const inProgress = stats.totalDispatches - stats.completedDispatches - stats.cancelledDispatches;

  const headers = ['항목', '값'];
  const rows = [
    ['회사명', stats.companyName],
    ['사업자번호', stats.businessNumber],
    ['상태', stats.status === 'APPROVED' ? '승인' : stats.status === 'PENDING' ? '대기' : stats.status],
    ['총 배차', `${stats.totalDispatches}`],
    ['완료', `${stats.completedDispatches}`],
    ['취소', `${stats.cancelledDispatches}`],
    ['진행중', `${inProgress}`],
    ['완료율(%)', completionRate],
    ['총 이용금액', `${stats.totalAmount}`],
    ['평균 배차 금액', `${avgAmount}`],
    ['등록 직원수', `${stats.employeeCount}`],
    ['경고횟수', `${stats.warningCount}`],
  ];

  const csv = arrayToCSV(headers, rows);
  downloadFile(csv, `${stats.companyName}_통계_${getDateString()}.csv`, 'text/csv;charset=utf-8');
}

export function exportCompanySettlementToCSV(
  stats: ApiCompanyStatistics,
  driverStats: DriverSettlementStatsForExport[],
  startDate: string,
  endDate: string,
): void {
  const completionRate = stats.totalDispatches > 0
    ? ((stats.completedDispatches / stats.totalDispatches) * 100).toFixed(1)
    : '0';

  // Section 1: 회사 요약
  let csv = '=== 회사 정보 ===\n';
  csv += arrayToCSV(['항목', '값'], [
    ['회사명', stats.companyName],
    ['사업자번호', stats.businessNumber],
    ['조회 기간', `${startDate} ~ ${endDate}`],
    ['총 배차', String(stats.totalDispatches)],
    ['완료', String(stats.completedDispatches)],
    ['취소', String(stats.cancelledDispatches)],
    ['완료율(%)', completionRate],
    ['총 이용금액', String(stats.totalAmount)],
    ['등록 직원수', String(stats.employeeCount)],
  ]);

  // Section 2: 장비 공급사별 정산 내역
  if (driverStats.length > 0) {
    csv += '\n\n=== 장비 공급사별 정산 내역 ===\n';
    const driverHeaders = [
      '장비 공급사명', '연락처', '등급', '배차건수', '완료', '취소',
      '완료율(%)', '정산금액', '평점', '평가수', '경고',
    ];
    const driverRows = driverStats.map((d) => [
      d.driverName,
      d.phone ? `="${d.phone}"` : '',
      DriverGradeLabels[d.grade as keyof typeof DriverGradeLabels] || d.grade,
      String(d.dispatchCount),
      String(d.completedCount),
      String(d.cancelledCount),
      `${d.completionRate}`,
      String(d.totalPayout),
      d.globalAverageRating?.toFixed(1) || '-',
      String(d.globalTotalRatings || 0),
      String(d.globalWarningCount || 0),
    ]);
    csv += arrayToCSV(driverHeaders, driverRows);
  }

  downloadFile(csv, `${stats.companyName}_정산통계_${startDate}_${endDate}.csv`, 'text/csv;charset=utf-8');
}

export interface DriverSettlementStatsForExport {
  driverName: string;
  phone: string;
  grade: string;
  dispatchCount: number;
  completedCount: number;
  cancelledCount: number;
  completionRate: number;
  totalPayout: number;
  globalAverageRating: number;
  globalTotalRatings: number;
  globalWarningCount: number;
}

export type { ExportFormat };
