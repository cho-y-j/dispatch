// 통계 시스템 전용 타입 정의

import { DriverGrade, CompanyStatus, VerificationStatus } from '../../../types';

// ========================================
// User Types
// ========================================
export type StatsUserType = 'ADMIN' | 'COMPANY';

// ========================================
// Filter & Sort Types
// ========================================
export type SortField =
  | 'totalDispatches'
  | 'completedCount'
  | 'cancelledCount'
  | 'completionRate'
  | 'totalAmount'
  | 'employeeCount'
  | 'activeCount'
  | 'averageRating'
  | 'warningCount';

export type SortOrder = 'asc' | 'desc';

export type DatePreset = 'today' | '7days' | '30days' | '90days' | 'custom';

export interface DateRange {
  start: Date;
  end: Date;
}

export interface StatsFilterState {
  dateRange: DateRange;
  preset: DatePreset;
  sortField: SortField;
  sortOrder: SortOrder;
  searchQuery: string;
  page: number;
  pageSize: number;
}

export const DEFAULT_FILTER_STATE: StatsFilterState = {
  dateRange: {
    start: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
    end: new Date(),
  },
  preset: '7days',
  sortField: 'totalDispatches',
  sortOrder: 'desc',
  searchQuery: '',
  page: 1,
  pageSize: 10,
};

// ========================================
// Sort Options
// ========================================
export interface SortOption {
  field: SortField;
  label: string;
  description: string;
}

export const DRIVER_SORT_OPTIONS: SortOption[] = [
  { field: 'totalDispatches', label: '총배차순', description: '총 배차 건수 기준' },
  { field: 'completedCount', label: '완료순', description: '완료 건수 기준' },
  { field: 'cancelledCount', label: '취소순', description: '취소 건수 기준' },
  { field: 'completionRate', label: '완료율순', description: '완료율(%) 기준' },
  { field: 'averageRating', label: '평점순', description: '평균 평점 기준' },
  { field: 'warningCount', label: '경고순', description: '경고 횟수 기준' },
];

export const COMPANY_SORT_OPTIONS: SortOption[] = [
  { field: 'totalDispatches', label: '총배차순', description: '총 배차 건수 기준' },
  { field: 'completedCount', label: '완료순', description: '완료 건수 기준' },
  { field: 'cancelledCount', label: '취소순', description: '취소 건수 기준' },
  { field: 'completionRate', label: '완료율순', description: '완료율(%) 기준' },
  { field: 'totalAmount', label: '이용금액순', description: '총 이용 금액 기준' },
  { field: 'employeeCount', label: '직원수순', description: '등록 직원 수 기준' },
];

// ========================================
// Date Preset Options
// ========================================
export interface DatePresetOption {
  value: DatePreset;
  label: string;
  getDays: () => number;
}

export const DATE_PRESET_OPTIONS: DatePresetOption[] = [
  { value: 'today', label: '오늘', getDays: () => 0 },
  { value: '7days', label: '최근 7일', getDays: () => 6 },
  { value: '30days', label: '최근 30일', getDays: () => 29 },
  { value: '90days', label: '최근 90일', getDays: () => 89 },
  { value: 'custom', label: '직접 설정', getDays: () => -1 },
];

// ========================================
// Dashboard Props
// ========================================
export interface StatsDashboardProps {
  userType: StatsUserType;
  companyId?: number;  // Admin이 특정 설치 협력사 상세 볼 때
  driverId?: number;   // Admin이 특정 장비 공급사 상세 볼 때
}

// ========================================
// Extended Statistics Types (기존 타입 확장)
// ========================================
export interface ExtendedDriverStatistics {
  driverId: number;
  driverName: string;
  phone: string;
  grade: DriverGrade;
  averageRating: number;
  totalRatings: number;
  totalDispatches: number;
  completedDispatches: number;
  cancelledDispatches: number;
  completionRate: number;  // 계산된 값
  warningCount: number;
  isActive: boolean;
  verificationStatus: VerificationStatus;
}

export interface ExtendedCompanyStatistics {
  companyId: number;
  companyName: string;
  businessNumber: string;
  status: CompanyStatus;
  totalDispatches: number;
  completedDispatches: number;
  cancelledDispatches: number;
  completionRate: number;  // 계산된 값
  totalAmount: number;
  warningCount: number;
  employeeCount: number;
}

// ========================================
// Scoped Driver Statistics (Company View용)
// ========================================
// Company가 장비 공급사 통계를 볼 때 "내 발주 건만" 집계
export interface ScopedDriverStatistics extends ExtendedDriverStatistics {
  // 해당 설치 협력사의 배차 건수만 (스코핑된 데이터)
  scopedTotalDispatches: number;
  scopedCompletedDispatches: number;
  scopedCancelledDispatches: number;
  scopedCompletionRate: number;
  // 전체 평점 (신뢰도 판단용)
  globalAverageRating: number;
  globalTotalRatings: number;
}

// ========================================
// Table Column Definition
// ========================================
export interface TableColumn<T> {
  key: keyof T | string;
  label: string;
  sortable?: boolean;
  sortField?: SortField;
  width?: string;
  align?: 'left' | 'center' | 'right';
  render?: (value: any, row: T) => React.ReactNode;
}

// ========================================
// Pagination
// ========================================
export interface PaginationState {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: PaginationState;
}

// ========================================
// Chart Data Types
// ========================================
export interface DailyChartData {
  date: string;
  dispatches: number;
  completed: number;
  cancelled: number;
}

export interface StatusDistributionData {
  name: string;
  value: number;
  color: string;
}

export interface GradeDistributionData {
  name: string;
  value: number;
}

// ========================================
// Work Confirmation Modal State
// ========================================
export interface WorkConfirmationModalState {
  isOpen: boolean;
  dispatchId: number | null;
  matchId: number | null;
}

// ========================================
// Stats Card Props
// ========================================
export interface StatsCardProps {
  icon: React.ReactNode;
  title: string;
  value: string | number;
  bgColor?: string;
  iconBgColor?: string;
  trend?: string;
  trendUp?: boolean;
  subValue?: string;
  onClick?: () => void;
}

// ========================================
// Filter Bar Props
// ========================================
export interface StatsFilterBarProps {
  filters: StatsFilterState;
  onFilterChange: (filters: Partial<StatsFilterState>) => void;
  sortOptions: SortOption[];
  showSearch?: boolean;
  searchPlaceholder?: string;
}

// ========================================
// Table Props
// ========================================
export interface StatsTableProps<T> {
  data: T[];
  columns: TableColumn<T>[];
  loading?: boolean;
  sortField?: SortField;
  sortOrder?: SortOrder;
  onSort?: (field: SortField) => void;
  onRowClick?: (row: T) => void;
  pagination?: PaginationState;
  onPageChange?: (page: number) => void;
  emptyMessage?: string;
}
