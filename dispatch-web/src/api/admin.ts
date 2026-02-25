import client from './client';
import {
  ApiResponse,
  Driver,
  Company,
  Warning,
  Suspension,
  DashboardStatistics,
  DriverStatistics,
  CompanyStatistics,
  SystemSetting,
  DriverGrade,
  WarningUserType,
  WarningType,
  SuspensionType,
  DriverVerificationSummary,
  DriverVerificationHistory,
  PriceTable,
  CreatePriceRequest,
  UpdatePriceRequest,
} from '../types';

// ==================== 장비 공급사 관리 ====================

export const getAllDrivers = async (): Promise<ApiResponse<Driver[]>> => {
  const response = await client.get('/admin/drivers');
  return response.data;
};

export const getApprovedDrivers = async (): Promise<ApiResponse<Driver[]>> => {
  const response = await client.get('/admin/drivers/approved');
  return response.data;
};

export const getPendingDrivers = async (): Promise<ApiResponse<Driver[]>> => {
  const response = await client.get('/admin/drivers/pending');
  return response.data;
};

export const approveDriver = async (id: number, allowedRegions?: string[]): Promise<ApiResponse<Driver>> => {
  const response = await client.post(`/admin/drivers/${id}/approve`, allowedRegions ? { allowedRegions } : {});
  return response.data;
};

export const updateDriverRegions = async (id: number, allowedRegions: string[]): Promise<ApiResponse<Driver>> => {
  const response = await client.put(`/admin/drivers/${id}/regions`, { allowedRegions });
  return response.data;
};

export const rejectDriver = async (id: number, reason?: string): Promise<ApiResponse<Driver>> => {
  const response = await client.post(`/admin/drivers/${id}/reject`, null, { params: { reason } });
  return response.data;
};

export const updateDriverGrade = async (id: number, grade: DriverGrade, reason?: string): Promise<ApiResponse<Driver>> => {
  const response = await client.put(`/admin/drivers/${id}/grade`, { grade, reason });
  return response.data;
};

export interface CreateDriverRequest {
  name: string;
  email: string;
  phone: string;
  password?: string;
  equipmentType?: string;
  vehicleNumber?: string;
  model?: string;
  tonnage?: string;
  maxHeight?: number;
}

export const createDriver = async (data: CreateDriverRequest): Promise<ApiResponse<Driver>> => {
  const response = await client.post('/admin/drivers', data);
  return response.data;
};

// ==================== 장비 공급사 장비 관리 ====================

export const addEquipmentForDriver = async (driverId: number, data: {
  type: string;
  model?: string;
  tonnage?: string;
  maxHeight?: number;
  vehicleNumber?: string;
}): Promise<ApiResponse<any>> => {
  const response = await client.post(`/admin/drivers/${driverId}/equipments`, data);
  return response.data;
};

export const deleteEquipmentForDriver = async (driverId: number, equipmentId: number): Promise<ApiResponse<void>> => {
  const response = await client.delete(`/admin/drivers/${driverId}/equipments/${equipmentId}`);
  return response.data;
};

// ==================== 설치 협력사 관리 ====================

export const getAllCompanies = async (): Promise<ApiResponse<Company[]>> => {
  const response = await client.get('/admin/companies');
  return response.data;
};

export const getPendingCompanies = async (): Promise<ApiResponse<Company[]>> => {
  const response = await client.get('/admin/companies/pending');
  return response.data;
};

export const getCompany = async (id: number): Promise<ApiResponse<Company>> => {
  const response = await client.get(`/admin/companies/${id}`);
  return response.data;
};

export interface CreateCompanyRequest {
  name: string;
  businessNumber: string;
  representative: string;
  address?: string;
  phone?: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  password?: string;
}

export const createCompany = async (data: CreateCompanyRequest): Promise<ApiResponse<Company>> => {
  const response = await client.post('/admin/companies', data);
  return response.data;
};

export interface UpdateCompanyRequest {
  name?: string;
  representative?: string;
  address?: string;
  phone?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
}

export const updateCompany = async (id: number, data: UpdateCompanyRequest): Promise<ApiResponse<Company>> => {
  const response = await client.put(`/admin/companies/${id}`, data);
  return response.data;
};

export const approveCompany = async (id: number): Promise<ApiResponse<Company>> => {
  const response = await client.post(`/admin/companies/${id}/approve`);
  return response.data;
};

export const rejectCompany = async (id: number, reason?: string): Promise<ApiResponse<Company>> => {
  const response = await client.post(`/admin/companies/${id}/reject`, null, { params: { reason } });
  return response.data;
};

export const deleteCompany = async (id: number): Promise<ApiResponse<void>> => {
  const response = await client.delete(`/admin/companies/${id}`);
  return response.data;
};

export const searchCompanies = async (keyword: string): Promise<ApiResponse<Company[]>> => {
  const response = await client.get('/admin/companies/search', { params: { keyword } });
  return response.data;
};

export const setPreferredDriver = async (companyId: number, driverId: number | null): Promise<ApiResponse<Company>> => {
  const response = await client.put(`/admin/companies/${companyId}/preferred-driver`, { driverId });
  return response.data;
};

// ==================== 경고 관리 ====================

export const getAllWarnings = async (): Promise<ApiResponse<Warning[]>> => {
  const response = await client.get('/admin/warnings');
  return response.data;
};

export interface CreateWarningRequest {
  userId: number;
  userType: WarningUserType;
  type: WarningType;
  reason: string;
  dispatchId?: number;
}

export const createWarning = async (data: CreateWarningRequest): Promise<ApiResponse<Warning>> => {
  const response = await client.post('/admin/warnings', data);
  return response.data;
};

export const getWarningsByUser = async (userId: number, userType: WarningUserType): Promise<ApiResponse<Warning[]>> => {
  const response = await client.get(`/admin/warnings/user/${userId}`, { params: { userType } });
  return response.data;
};

// ==================== 정지 관리 ====================

export const getAllSuspensions = async (): Promise<ApiResponse<Suspension[]>> => {
  const response = await client.get('/admin/suspensions');
  return response.data;
};

export const getActiveSuspensions = async (): Promise<ApiResponse<Suspension[]>> => {
  const response = await client.get('/admin/suspensions/active');
  return response.data;
};

export interface CreateSuspensionRequest {
  userId: number;
  userType: WarningUserType;
  type: SuspensionType;
  reason: string;
  endDate?: string;
  days?: number;
}

export const createSuspension = async (data: CreateSuspensionRequest): Promise<ApiResponse<Suspension>> => {
  const response = await client.post('/admin/suspensions', data);
  return response.data;
};

export const liftSuspension = async (id: number): Promise<ApiResponse<Suspension>> => {
  const response = await client.delete(`/admin/suspensions/${id}`);
  return response.data;
};

// ==================== 통계 ====================

export const getDashboardStatistics = async (): Promise<ApiResponse<DashboardStatistics>> => {
  const response = await client.get('/admin/statistics/dashboard');
  return response.data;
};

export const getDriverStatistics = async (startDate?: string, endDate?: string): Promise<ApiResponse<DriverStatistics[]>> => {
  const params: Record<string, string> = {};
  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;
  const response = await client.get('/admin/statistics/drivers', { params });
  return response.data;
};

export const getDriverStatisticsById = async (id: number): Promise<ApiResponse<DriverStatistics>> => {
  const response = await client.get(`/admin/statistics/drivers/${id}`);
  return response.data;
};

export const getCompanyStatistics = async (): Promise<ApiResponse<CompanyStatistics[]>> => {
  const response = await client.get('/admin/statistics/companies');
  return response.data;
};

export const getCompanyStatisticsById = async (id: number): Promise<ApiResponse<CompanyStatistics>> => {
  const response = await client.get(`/admin/statistics/companies/${id}`);
  return response.data;
};

// ==================== 설정 관리 ====================

export const getAllSettings = async (): Promise<ApiResponse<SystemSetting[]>> => {
  const response = await client.get('/admin/settings');
  return response.data;
};

export const getSetting = async (key: string): Promise<ApiResponse<SystemSetting>> => {
  const response = await client.get(`/admin/settings/${key}`);
  return response.data;
};

export interface UpdateSettingRequest {
  settingValue: string;
  description?: string;
}

export const updateSetting = async (key: string, data: UpdateSettingRequest): Promise<ApiResponse<SystemSetting>> => {
  const response = await client.put(`/admin/settings/${key}`, data);
  return response.data;
};

export const getGradeSettings = async (): Promise<ApiResponse<Record<string, number>>> => {
  const response = await client.get('/admin/grade-settings');
  return response.data;
};

// ==================== 서류 검증 관리 ====================

export const getDriverVerificationSummary = async (driverId: number): Promise<ApiResponse<DriverVerificationSummary>> => {
  const response = await client.get(`/admin/verifications/drivers/${driverId}`);
  return response.data;
};

export const getDriverVerificationHistory = async (driverId: number): Promise<ApiResponse<DriverVerificationHistory[]>> => {
  const response = await client.get(`/admin/verifications/drivers/${driverId}/history`);
  return response.data;
};

export const getAllVerificationSummaries = async (): Promise<ApiResponse<DriverVerificationSummary[]>> => {
  const response = await client.get('/admin/verifications/drivers');
  return response.data;
};

export const adminApproveVerification = async (driverId: number, type: string): Promise<ApiResponse<DriverVerificationHistory>> => {
  const response = await client.post(`/admin/verifications/drivers/${driverId}/verify/${type}`, {
    fields: {},
  });
  return response.data;
};

export const manualApproveVerification = async (driverId: number, type: string, message?: string): Promise<ApiResponse<void>> => {
  const response = await client.post(`/admin/verifications/drivers/${driverId}/approve/${type}`, null, {
    params: { message },
  });
  return response.data;
};

export const manualRejectVerification = async (driverId: number, type: string, message?: string): Promise<ApiResponse<void>> => {
  const response = await client.post(`/admin/verifications/drivers/${driverId}/reject/${type}`, null, {
    params: { message },
  });
  return response.data;
};

// Admin 기사 서류 직접 업로드 (자동 승인)
export const adminUploadDriverDocument = async (driverId: number, type: string, file: File): Promise<ApiResponse<DriverVerificationHistory>> => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await client.post(`/admin/verifications/drivers/${driverId}/upload/${type}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// Admin 장비 서류 직접 업로드 (자동 승인)
export const adminUploadEquipmentDocument = async (driverId: number, equipmentId: number, type: string, file: File): Promise<ApiResponse<DriverVerificationHistory>> => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await client.post(`/admin/verifications/drivers/${driverId}/equipment/${equipmentId}/upload/${type}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// ==================== 단가표 관리 ====================

export const getAllPrices = async (): Promise<ApiResponse<PriceTable[]>> => {
  const response = await client.get('/admin/prices');
  return response.data;
};

export const getPrice = async (id: number): Promise<ApiResponse<PriceTable>> => {
  const response = await client.get(`/admin/prices/${id}`);
  return response.data;
};

export const createPrice = async (data: CreatePriceRequest): Promise<ApiResponse<PriceTable>> => {
  const response = await client.post('/admin/prices', data);
  return response.data;
};

export const updatePrice = async (id: number, data: UpdatePriceRequest): Promise<ApiResponse<PriceTable>> => {
  const response = await client.put(`/admin/prices/${id}`, data);
  return response.data;
};

export const deletePrice = async (id: number): Promise<ApiResponse<void>> => {
  const response = await client.delete(`/admin/prices/${id}`);
  return response.data;
};

// ==================== 배차 장비 공급사 배정 ====================

export const adminAssignDriver = async (dispatchId: number, driverId: number) => {
  const response = await client.post(`/admin/dispatches/${dispatchId}/assign`, null, {
    params: { driverId },
  });
  return response.data;
};

// ==================== 배차 상태 관리 ====================

export const adminDepartForSite = async (dispatchId: number) => {
  const response = await client.post(`/admin/dispatches/${dispatchId}/depart`);
  return response.data;
};

export const adminArriveAtSite = async (dispatchId: number) => {
  const response = await client.post(`/admin/dispatches/${dispatchId}/arrive`);
  return response.data;
};

export const adminStartWork = async (dispatchId: number) => {
  const response = await client.post(`/admin/dispatches/${dispatchId}/start-work`);
  return response.data;
};

export const adminCompleteWork = async (dispatchId: number) => {
  const response = await client.post(`/admin/dispatches/${dispatchId}/complete`);
  return response.data;
};

export const adminForceSign = async (dispatchId: number) => {
  const response = await client.post(`/admin/dispatches/${dispatchId}/force-sign`);
  return response.data;
};

export const adminCancelDispatch = async (dispatchId: number) => {
  const response = await client.post(`/admin/dispatches/${dispatchId}/cancel`);
  return response.data;
};

// ==================== 배차 내역 ====================

export interface DispatchHistoryItem {
  dispatchId: number;
  matchId: number | null;
  workDate: string | null;
  companyName?: string;
  driverName?: string;
  siteAddress: string;
  equipmentType: string;
  dispatchStatus: string;
  matchStatus: string | null;
  price: number;
  completedAt: string | null;
  createdAt: string;
}

export const getDriverDispatches = async (driverId: number): Promise<ApiResponse<DispatchHistoryItem[]>> => {
  const response = await client.get(`/admin/dispatches/driver/${driverId}`);
  return response.data;
};

export const getCompanyDispatches = async (companyId: number): Promise<ApiResponse<DispatchHistoryItem[]>> => {
  const response = await client.get(`/admin/dispatches/company/${companyId}`);
  return response.data;
};
