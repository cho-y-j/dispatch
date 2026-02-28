import client from './client';

// 수락 가능한 배차 목록
export const getAvailableDispatches = async (params?: {
  latitude?: number;
  longitude?: number;
  radiusKm?: number;
}) => {
  const response = await client.get('/dispatches/available', { params });
  return response.data;
};

// 내 배차 이력
export const getDriverHistory = async () => {
  const response = await client.get('/dispatches/driver/history');
  return response.data;
};

// 배차 수락
export const acceptDispatch = async (id: number) => {
  const response = await client.post(`/dispatches/${id}/accept`);
  return response.data;
};

// 출발
export const departForSite = async (id: number) => {
  const response = await client.post(`/dispatches/${id}/depart`);
  return response.data;
};

// 도착
export const arriveAtSite = async (id: number) => {
  const response = await client.post(`/dispatches/${id}/arrive`);
  return response.data;
};

// 작업 시작
export const startWork = async (id: number) => {
  const response = await client.post(`/dispatches/${id}/start-work`);
  return response.data;
};

// 작업 완료
export const completeWork = async (id: number) => {
  const response = await client.post(`/dispatches/${id}/complete`);
  return response.data;
};

// 장비 회수 (고소작업대 전용: 설치 협력사 서명 후)
export const retrieveEquipment = async (id: number) => {
  const response = await client.post(`/dispatches/${id}/retrieve`);
  return response.data;
};

// 장비 공급사 서명 (작업 완료 후)
export const signByDriver = async (id: number, data: {
  signature: string;
  finalPrice?: number;
  workNotes?: string;
}) => {
  const response = await client.post(`/dispatches/${id}/sign/driver`, data);
  return response.data;
};

// 현장 담당자 서명 (하위 호환용)
export const signByClient = async (id: number, data: {
  signature: string;
  clientName: string;
}) => {
  const response = await client.post(`/dispatches/${id}/sign/client`, data);
  return response.data;
};

// 작업 사진 업로드
export const uploadWorkPhoto = async (id: number, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await client.post(`/dispatches/${id}/photos`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// 작업 사진 삭제
export const deleteWorkPhoto = async (id: number, photoUrl: string) => {
  const response = await client.delete(`/dispatches/${id}/photos`, {
    params: { photoUrl },
  });
  return response.data;
};

// 프로필 조회
export const getDriverProfile = async () => {
  const response = await client.get('/drivers/profile');
  return response.data;
};

// 프로필 수정
export const updateDriverProfile = async (data: {
  businessRegistrationNumber?: string;
  businessName?: string;
  driverLicenseNumber?: string;
}) => {
  const response = await client.put('/drivers/profile', data);
  return response.data;
};

// 서류 상태 요약
export const getVerificationSummary = async () => {
  const response = await client.get('/drivers/verifications/summary');
  return response.data;
};

// 서류 이력
export const getVerificationHistory = async () => {
  const response = await client.get('/drivers/verifications');
  return response.data;
};

// 서류 업로드 + OCR
export const uploadDocument = async (type: string, file: File) => {
  const formData = new FormData();
  formData.append('image', file);
  const response = await client.post(`/drivers/verifications/extract/${type}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// 서류 검증 제출
export const submitVerification = async (type: string, data: Record<string, unknown>) => {
  const response = await client.post(`/drivers/verifications/verify/${type}`, data);
  return response.data;
};

// 서류 직접 업로드 (OCR 실패 시 fallback)
export const uploadDriverDocument = async (type: string, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await client.post(`/drivers/verifications/upload/${type}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// 활동 상태 토글
export const setDriverActive = async (active: boolean) => {
  const response = await client.put('/drivers/active', null, { params: { active } });
  return response.data;
};

// 개인 통계
export const getDriverStatistics = async () => {
  const response = await client.get('/drivers/statistics');
  return response.data;
};

// 평점 요약
export const getDriverRatingSummary = async () => {
  const response = await client.get('/drivers/me/rating-summary');
  return response.data;
};

// 평점 목록
export const getDriverRatings = async () => {
  const response = await client.get('/drivers/me/ratings');
  return response.data;
};

// 작업 상세 수정 (금액, 메모)
export const updateWorkDetails = async (id: number, data: {
  finalPrice?: number;
  workNotes?: string;
}) => {
  const response = await client.put(`/dispatches/${id}/work-details`, data);
  return response.data;
};

// 내 장비 목록
export const getMyEquipments = async () => {
  const response = await client.get('/equipments/my');
  return response.data;
};

// 장비 추가
export const addEquipment = async (data: {
  type: string;
  model?: string;
  tonnage?: string;
  maxHeight?: number;
  vehicleNumber?: string;
}) => {
  const response = await client.post('/equipments', data);
  return response.data;
};

// 장비 수정
export const updateEquipment = async (id: number, data: {
  type?: string;
  model?: string;
  tonnage?: string;
  maxHeight?: number;
  vehicleNumber?: string;
}) => {
  const response = await client.put(`/equipments/${id}`, data);
  return response.data;
};

// 장비 삭제
export const deleteEquipment = async (id: number) => {
  const response = await client.delete(`/equipments/${id}`);
  return response.data;
};

// === Fleet Management (장비업체) ===

// 조직 장비 목록 (배정 장비 공급사 + 사용 중 여부 포함)
export const getGroupEquipments = async () => {
  const response = await client.get('/equipments/group');
  return response.data;
};

// 장비에 장비 공급사 배정
export const assignDriverToEquipment = async (equipmentId: number, driverId: number) => {
  const response = await client.put(`/equipments/${equipmentId}/assign-driver`, { driverId });
  return response.data;
};

// 장비 장비 공급사 배정 해제
export const unassignDriverFromEquipment = async (equipmentId: number) => {
  const response = await client.delete(`/equipments/${equipmentId}/assign-driver`);
  return response.data;
};

// 내 팀원 목록
export const getMyTeamMembers = async () => {
  const response = await client.get('/drivers/my-team');
  return response.data;
};

// 그룹에 장비 공급사 추가 (MASTER)
export const addTeamMember = async (phone: string) => {
  const response = await client.post('/drivers/my-team/add', { phone });
  return response.data;
};

// 그룹에서 장비 공급사 제거 (MASTER)
export const removeTeamMember = async (userId: number) => {
  const response = await client.delete(`/drivers/my-team/${userId}`);
  return response.data;
};

// MASTER 대리 수락
export const acceptDispatchAsSupplier = async (dispatchId: number, data: {
  equipmentId: number;
  executorId: number;
}) => {
  const response = await client.post(`/dispatches/${dispatchId}/accept-as-supplier`, data);
  return response.data;
};

// MASTER 팀원 계정 생성
export const createTeamMember = async (data: {
  name: string;
  phone: string;
  email?: string;
  password?: string;
}) => {
  const response = await client.post('/drivers/my-team/create', data);
  return response.data;
};

// MASTER 팀원 서류 대리 업로드
export const uploadTeamMemberDocument = async (userId: number, type: string, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await client.post(`/drivers/my-team/${userId}/documents/${type}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// MASTER 장비 서류 업로드
export const uploadEquipmentDocumentAsMaster = async (equipmentId: number, type: string, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await client.post(`/drivers/equipment/${equipmentId}/documents/${type}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// 장비 서류 업로드 (본인 - MASTER 아니어도 가능)
export const uploadEquipmentDocument = async (equipmentId: number, type: string, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await client.post(`/drivers/verifications/equipment/${equipmentId}/${type}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};
