import client from './client';
import { ApiResponse, Dispatch, CreateDispatchRequest, Driver, DriverSearchResult } from '../types';

export const getMyDispatches = async (): Promise<ApiResponse<Dispatch[]>> => {
  const response = await client.get('/dispatches/my');
  return response.data;
};

export const getAllDispatches = async (): Promise<ApiResponse<Dispatch[]>> => {
  const response = await client.get('/dispatches');
  return response.data;
};

export const getDispatch = async (id: number): Promise<ApiResponse<Dispatch>> => {
  const response = await client.get(`/dispatches/${id}`);
  return response.data;
};

export const createDispatch = async (data: CreateDispatchRequest): Promise<ApiResponse<Dispatch>> => {
  const response = await client.post('/dispatches', data);
  return response.data;
};

export const cancelDispatch = async (id: number): Promise<ApiResponse<void>> => {
  const response = await client.delete(`/dispatches/${id}`);
  return response.data;
};

export const getDispatchByWorkCodeId = async (workCodeId: number): Promise<ApiResponse<Dispatch>> => {
  const response = await client.get(`/dispatches/by-work-code/${workCodeId}`);
  return response.data;
};

// 지정 배차용 장비 공급사 목록 조회 (레거시)
export const getAvailableDrivers = async (): Promise<ApiResponse<Driver[]>> => {
  const response = await client.get('/drivers/available');
  return response.data;
};

// 지정배차용 승인된 장비 공급사 목록
export const getApprovedDriversForDispatch = async (): Promise<ApiResponse<Driver[]>> => {
  const response = await client.get('/dispatches/approved-drivers');
  return response.data;
};

// 지정 배차용 장비 공급사 검색
export const searchDrivers = async (keyword: string): Promise<ApiResponse<DriverSearchResult[]>> => {
  const response = await client.get('/drivers/search', { params: { keyword } });
  return response.data;
};

// ETA 조회
export interface EtaResponse {
  dispatchId: number;
  durationSeconds: number | null;
  durationMinutes: number | null;
  distanceMeters: number | null;
  distanceKm: number | null;
  driverLatitude: number | null;
  driverLongitude: number | null;
  destinationLatitude: number | null;
  destinationLongitude: number | null;
  destinationAddress: string | null;
  updatedAt: string | null;
}

export const getEta = async (dispatchId: number): Promise<ApiResponse<EtaResponse>> => {
  const response = await client.get(`/dispatches/${dispatchId}/eta`);
  return response.data;
};

export const requestEta = async (dispatchId: number): Promise<ApiResponse<void>> => {
  const response = await client.post(`/dispatches/${dispatchId}/eta/request`);
  return response.data;
};

// 배차 미처리 경고 시간 조회
export const getAlertMinutes = async (): Promise<ApiResponse<number>> => {
  const response = await client.get('/dispatches/alert-minutes');
  return response.data;
};

export const getLastChanged = async (): Promise<ApiResponse<{ lastUpdated: string; totalCount: number; overdueCount: number }>> => {
  const response = await client.get('/dispatches/last-changed');
  return response.data;
};

// 공사 관리 번호 수정
export const updateCodeNumber = async (dispatchId: number, codeNumber: string): Promise<ApiResponse<Dispatch>> => {
  const response = await client.patch(`/dispatches/${dispatchId}/code-number`, { codeNumber });
  return response.data;
};
