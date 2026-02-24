import apiClient from './client';

export interface DailyStats {
  date: string;
  dispatches: number;
  completed: number;
  cancelled: number;
}

export interface DashboardStatistics {
  totalDispatches: number;
  totalDrivers: number;
  totalCompanies: number;
  todayDispatches: number;
  todayCompleted: number;
  todayCancelled: number;
  dispatchesByStatus: Record<string, number>;
  dailyStats: DailyStats[];
  pendingDrivers: number;
  pendingCompanies: number;
  completionRate: number;
}

export interface DriverStatistics {
  driverId: number;
  driverName: string;
  phone: string;
  grade: string;
  averageRating: number;
  totalRatings: number;
  totalDispatches: number;
  completedDispatches: number;
  cancelledDispatches: number;
  warningCount: number;
  isActive: boolean;
  verificationStatus: string;
}

export interface CompanyStatistics {
  companyId: number;
  companyName: string;
  businessNumber: string;
  status: string;
  totalDispatches: number;
  completedDispatches: number;
  cancelledDispatches: number;
  totalAmount: number;
  warningCount: number;
  employeeCount: number;
}

// 관리자 대시보드 통계
export const getDashboardStatistics = async (): Promise<DashboardStatistics> => {
  const response = await apiClient.get('/admin/statistics/dashboard');
  return response.data.data;
};

// 장비 공급사별 통계 목록
export const getDriverStatistics = async (): Promise<DriverStatistics[]> => {
  const response = await apiClient.get('/admin/statistics/drivers');
  return response.data.data;
};

// 특정 장비 공급사 통계
export const getDriverStatisticsById = async (driverId: number): Promise<DriverStatistics> => {
  const response = await apiClient.get(`/admin/statistics/drivers/${driverId}`);
  return response.data.data;
};

// 설치 협력사별 통계 목록
export const getCompanyStatistics = async (): Promise<CompanyStatistics[]> => {
  const response = await apiClient.get('/admin/statistics/companies');
  return response.data.data;
};

// 특정 설치 협력사 통계
export const getCompanyStatisticsById = async (companyId: number): Promise<CompanyStatistics> => {
  const response = await apiClient.get(`/admin/statistics/companies/${companyId}`);
  return response.data.data;
};

// 설치 협력사 본인 통계
export const getMyCompanyStatistics = async (): Promise<CompanyStatistics> => {
  const response = await apiClient.get('/companies/statistics');
  return response.data.data;
};

// ========================================
// 스코핑된 장비 공급사 통계 (설치 협력사용)
// ========================================
export interface ScopedDriverStatistics {
  driverId: number;
  driverName: string;
  phone: string;
  grade: string;
  isActive: boolean;
  verificationStatus: string;
  // 스코핑된 통계 (해당 설치 협력사의 배차 건만)
  scopedTotalDispatches: number;
  scopedCompletedDispatches: number;
  scopedCancelledDispatches: number;
  scopedCompletionRate: number;
  scopedTotalAmount: number;
  // 전체 통계 (신뢰도 판단용)
  globalAverageRating: number;
  globalTotalRatings: number;
  globalTotalDispatches: number;
  globalCompletedDispatches: number;
  globalCompletionRate: number;
  globalWarningCount: number;
  // 최근 배차
  recentDispatches: ScopedRecentDispatch[];
}

export interface ScopedRecentDispatch {
  dispatchId: number;
  siteAddress: string;
  workDate: string;
  status: string;
  equipmentType: string;
  price: number;
  completedAt?: string;
}

// 설치 협력사용 이용 장비 공급사 통계 (스코핑된 데이터)
export const getMyScopedDriverStatistics = async (): Promise<ScopedDriverStatistics[]> => {
  const response = await apiClient.get('/companies/statistics/drivers');
  return response.data.data;
};

// ========================================
// 정산 통계 API (기간 기반)
// ========================================

export interface SettlementSummary {
  startDate: string;
  endDate: string;
  periodLabel: string;
  totalDispatches: number;
  completedDispatches: number;
  cancelledDispatches: number;
  inProgressDispatches: number;
  completionRate: number;
  totalAmount: number;
  previousPeriodAmount?: number;
  amountChangeRate?: number;
  uniqueDriverCount: number;
  uniqueCompanyCount: number;
}

export interface DriverSettlementStats {
  driverId: number;
  driverName: string;
  phone: string;
  grade: string;
  isActive: boolean;
  verificationStatus: string;
  dispatchCount: number;
  completedCount: number;
  cancelledCount: number;
  completionRate: number;
  totalPayout: number;
  globalAverageRating: number;
  globalTotalRatings: number;
  globalWarningCount: number;
  companyBreakdown?: CompanyBreakdownItem[];
  dispatches?: SettlementDispatchItem[];
}

export interface CompanyBreakdownItem {
  companyId: number;
  companyName: string;
  dispatchCount: number;
  completedCount: number;
  payout: number;
}

export interface SettlementDispatchItem {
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

export interface SettlementFilterParams {
  startDate: string;
  endDate: string;
}

// Admin: 정산 요약
export const getSettlementSummary = async (params: SettlementFilterParams): Promise<SettlementSummary> => {
  const response = await apiClient.get('/admin/settlement/summary', { params });
  return response.data.data;
};

// Admin: 장비 공급사별 정산 통계
export const getDriverSettlementStats = async (params: SettlementFilterParams): Promise<DriverSettlementStats[]> => {
  const response = await apiClient.get('/admin/settlement/drivers', { params });
  return response.data.data;
};

// Admin: 장비 공급사 정산 상세
export const getDriverSettlementDetail = async (
  driverId: number,
  params: SettlementFilterParams
): Promise<DriverSettlementStats> => {
  const response = await apiClient.get(`/admin/settlement/drivers/${driverId}`, { params });
  return response.data.data;
};

// Company: 정산 요약
export const getMySettlementSummary = async (params: SettlementFilterParams): Promise<SettlementSummary> => {
  const response = await apiClient.get('/companies/settlement/summary', { params });
  return response.data.data;
};

// Company: 장비 공급사별 정산 통계
export const getMyDriverSettlementStats = async (params: SettlementFilterParams): Promise<DriverSettlementStats[]> => {
  const response = await apiClient.get('/companies/settlement/drivers', { params });
  return response.data.data;
};

// Company: 장비 공급사 정산 상세
export const getMyDriverSettlementDetail = async (
  driverId: number,
  params: SettlementFilterParams
): Promise<DriverSettlementStats> => {
  const response = await apiClient.get(`/companies/settlement/drivers/${driverId}`, { params });
  return response.data.data;
};
