import client from './client';
import { ApiResponse, WorkReport } from '../types';

// 작업 확인서 상세 조회
export const getWorkReport = async (dispatchId: number): Promise<ApiResponse<WorkReport>> => {
  const response = await client.get(`/dispatches/${dispatchId}/work-report`);
  return response.data;
};

// 설치 협력사 - 자사 작업 확인서 목록
export const getCompanyWorkReports = async (): Promise<ApiResponse<WorkReport[]>> => {
  const response = await client.get('/dispatches/company/work-reports');
  return response.data;
};

// 설치 협력사 최종 서명
export interface CompanySignatureRequest {
  signature: string;    // 필수
  clientName: string;   // 필수
  finalPrice?: number;
  workNotes?: string;
  actualWorkStart?: string;
  actualWorkEnd?: string;
}

export const signByCompany = async (
  dispatchId: number,
  data: CompanySignatureRequest
): Promise<ApiResponse<void>> => {
  const response = await client.post(`/dispatches/${dispatchId}/sign/company`, data);
  return response.data;
};

// 작업 내용 수정 (서명 전)
export interface WorkDetailsUpdate {
  finalPrice?: number;
  workNotes?: string;
}

export const updateWorkDetails = async (
  dispatchId: number,
  data: WorkDetailsUpdate
): Promise<ApiResponse<void>> => {
  const response = await client.put(`/dispatches/${dispatchId}/work-details`, data);
  return response.data;
};

// 현장 사진 업로드
export const uploadWorkPhoto = async (dispatchId: number, file: File): Promise<ApiResponse<void>> => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await client.post(`/dispatches/${dispatchId}/photos`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// 현장 사진 삭제
export const deleteWorkPhoto = async (dispatchId: number, photoUrl: string): Promise<ApiResponse<void>> => {
  const response = await client.delete(`/dispatches/${dispatchId}/photos`, { params: { photoUrl } });
  return response.data;
};

// 관리자 - 전체 작업 확인서 목록
export const getAllWorkReports = async (): Promise<ApiResponse<WorkReport[]>> => {
  const response = await client.get('/admin/work-reports');
  return response.data;
};

// 관리자 - 작업 확인서 상세
export const getWorkReportAdmin = async (dispatchId: number): Promise<ApiResponse<WorkReport>> => {
  const response = await client.get(`/admin/work-reports/${dispatchId}`);
  return response.data;
};
