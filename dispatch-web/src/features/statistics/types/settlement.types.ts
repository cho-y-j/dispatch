/**
 * 정산 시스템 타입 정의
 * - 기간 기반 필터링
 * - Admin/Company별 데이터 스코핑
 * - 정산 금액(Payout) 계산
 */

// ========================================
// Filter Parameters (API 요청용)
// ========================================
export interface ISettlementFilterParams {
  startDate: string;  // ISO format: YYYY-MM-DD
  endDate: string;    // ISO format: YYYY-MM-DD
  keyword?: string;   // 검색어 (장비 공급사명, 설치 협력사명 등)
  sortField?: SettlementSortField;
  sortOrder?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export type SettlementSortField =
  | 'totalPayout'
  | 'dispatchCount'
  | 'completedCount'
  | 'completionRate'
  | 'driverName'
  | 'companyName';

// 기본 필터 파라미터 (이번 달 1일 ~ 현재)
export function getDefaultFilterParams(): ISettlementFilterParams {
  const now = new Date();
  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  return {
    startDate: formatDateToISO(firstDayOfMonth),
    endDate: formatDateToISO(now),
    sortField: 'totalPayout',
    sortOrder: 'desc',
    page: 1,
    pageSize: 20,
  };
}

// ========================================
// Date Range Types
// ========================================
export interface IDateRange {
  startDate: Date;
  endDate: Date;
}

export type DatePresetType =
  | 'thisMonth'    // 이번 달 (기본값)
  | 'lastMonth'    // 지난 달
  | 'last7Days'    // 최근 7일
  | 'last30Days'   // 최근 30일
  | 'last90Days'   // 최근 90일
  | 'thisYear'     // 올해
  | 'custom';      // 직접 설정

export interface IDatePresetOption {
  value: DatePresetType;
  label: string;
  getRange: () => IDateRange;
}

export const DATE_PRESET_OPTIONS: IDatePresetOption[] = [
  {
    value: 'thisMonth',
    label: '이번 달',
    getRange: () => {
      const now = new Date();
      return {
        startDate: new Date(now.getFullYear(), now.getMonth(), 1),
        endDate: now,
      };
    },
  },
  {
    value: 'lastMonth',
    label: '지난 달',
    getRange: () => {
      const now = new Date();
      return {
        startDate: new Date(now.getFullYear(), now.getMonth() - 1, 1),
        endDate: new Date(now.getFullYear(), now.getMonth(), 0),
      };
    },
  },
  {
    value: 'last7Days',
    label: '최근 7일',
    getRange: () => {
      const now = new Date();
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      return { startDate: start, endDate: now };
    },
  },
  {
    value: 'last30Days',
    label: '최근 30일',
    getRange: () => {
      const now = new Date();
      const start = new Date(now);
      start.setDate(start.getDate() - 29);
      return { startDate: start, endDate: now };
    },
  },
  {
    value: 'last90Days',
    label: '최근 90일',
    getRange: () => {
      const now = new Date();
      const start = new Date(now);
      start.setDate(start.getDate() - 89);
      return { startDate: start, endDate: now };
    },
  },
  {
    value: 'thisYear',
    label: '올해',
    getRange: () => {
      const now = new Date();
      return {
        startDate: new Date(now.getFullYear(), 0, 1),
        endDate: now,
      };
    },
  },
  {
    value: 'custom',
    label: '직접 설정',
    getRange: () => {
      const now = new Date();
      return {
        startDate: new Date(now.getFullYear(), now.getMonth(), 1),
        endDate: now,
      };
    },
  },
];

// ========================================
// Driver Settlement Statistics
// ========================================
export interface IDriverSettlementStats {
  driverId: number;
  driverName: string;
  phone: string;
  grade: string;
  isActive: boolean;
  verificationStatus: string;

  // 선택된 기간 내 통계
  dispatchCount: number;        // 총 배차 건수
  completedCount: number;       // 완료 건수
  cancelledCount: number;       // 취소 건수
  completionRate: number;       // 완료율 (%)

  // 💰 정산 금액 (핵심)
  totalPayout: number;          // 정산 예정 금액

  // 신뢰도 참고용 (전체 기간)
  globalAverageRating: number;
  globalTotalRatings: number;
  globalWarningCount: number;
}

// 장비 공급사 정산 상세 (드릴다운용)
export interface IDriverSettlementDetail extends IDriverSettlementStats {
  // 설치 협력사별 breakdown (Admin용)
  companyBreakdown?: ICompanyBreakdownItem[];

  // 작업 내역 리스트
  dispatches: ISettlementDispatchItem[];
}

export interface ICompanyBreakdownItem {
  companyId: number;
  companyName: string;
  dispatchCount: number;
  completedCount: number;
  payout: number;
}

export interface ISettlementDispatchItem {
  dispatchId: number;
  matchId: number;
  workDate: string;
  companyName: string;
  siteAddress: string;
  equipmentType: string;
  status: string;
  price: number;
  completedAt?: string;
}

// ========================================
// Company Settlement Statistics (Admin용)
// ========================================
export interface ICompanySettlementStats {
  companyId: number;
  companyName: string;
  businessNumber: string;
  status: string;

  // 선택된 기간 내 통계
  dispatchCount: number;
  completedCount: number;
  cancelledCount: number;
  completionRate: number;

  // 💰 총 지출 금액
  totalSpent: number;

  // 이용 장비 공급사 수
  uniqueDriverCount: number;

  // 기타
  warningCount: number;
  employeeCount: number;
}

// ========================================
// Settlement Summary (상단 요약 카드용)
// ========================================
export interface ISettlementSummary {
  // 선택된 기간 라벨
  periodLabel: string;

  // 배차 통계
  totalDispatches: number;
  completedDispatches: number;
  cancelledDispatches: number;
  inProgressDispatches: number;
  completionRate: number;

  // 💰 금액 통계
  totalAmount: number;           // 총 금액

  // Admin용: 전체 정산액
  // Company용: 내 설치 협력사 지출액

  // 비교 (선택적)
  previousPeriodAmount?: number;
  amountChangeRate?: number;     // 전월 대비 증감률 (%)
}

// ========================================
// API Response Types
// ========================================
export interface ISettlementResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface IPaginatedSettlementResponse<T> {
  success: boolean;
  message?: string;
  data: {
    items: T[];
    summary: ISettlementSummary;
    pagination: {
      page: number;
      pageSize: number;
      totalItems: number;
      totalPages: number;
    };
  };
}

// ========================================
// Component Props Types
// ========================================
export interface IDateRangePickerProps {
  startDate: Date;
  endDate: Date;
  preset: DatePresetType;
  onPresetChange: (preset: DatePresetType) => void;
  onDateChange: (startDate: Date, endDate: Date) => void;
  minDate?: Date;
  maxDate?: Date;
}

export interface ISettlementListProps<T> {
  data: T[];
  loading: boolean;
  sortField: SettlementSortField;
  sortOrder: 'asc' | 'desc';
  onSort: (field: SettlementSortField) => void;
  onRowClick: (item: T) => void;
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  onPageChange: (page: number) => void;
}

// ========================================
// Hook Return Types
// ========================================
export interface IUseSettlementFilterReturn {
  // 필터 상태
  filters: ISettlementFilterParams;
  dateRange: IDateRange;
  preset: DatePresetType;

  // 필터 변경 함수
  setPreset: (preset: DatePresetType) => void;
  setCustomDateRange: (startDate: Date, endDate: Date) => void;
  setKeyword: (keyword: string) => void;
  setSort: (field: SettlementSortField, order?: 'asc' | 'desc') => void;
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
  resetFilters: () => void;

  // 계산된 값
  dateRangeLabel: string;
  isCustomRange: boolean;
}

export interface IUseSettlementDataReturn<T> {
  data: T[];
  summary: ISettlementSummary | null;
  loading: boolean;
  error: string | null;
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  refetch: () => void;
}

// ========================================
// Utility Functions
// ========================================
export function formatDateToISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseISODate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCompactCurrency(amount: number): string {
  if (amount >= 100000000) {
    return `${(amount / 100000000).toFixed(1)}억`;
  }
  if (amount >= 10000) {
    return `${(amount / 10000).toFixed(0)}만`;
  }
  return amount.toLocaleString();
}

export function getDateRangeLabel(startDate: Date, endDate: Date): string {
  const formatDate = (d: Date) =>
    `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  return `${formatDate(startDate)} ~ ${formatDate(endDate)}`;
}
