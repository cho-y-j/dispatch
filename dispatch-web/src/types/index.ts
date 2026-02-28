// 사용자 관련 타입
export enum UserRole {
  DRIVER = 'DRIVER',
  STAFF = 'STAFF',
  ADMIN = 'ADMIN',
  COMPANY = 'COMPANY',
  HEAD_OFFICE = 'HEAD_OFFICE',
}

export enum UserStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  SUSPENDED = 'SUSPENDED',
}

export interface User {
  id: number;
  email: string;
  name: string;
  phone: string;
  role: UserRole;
  status: UserStatus;
  orgRole?: 'MASTER' | 'SUB';
  accountType?: 'SKY' | 'RENTAL';
  memberCode?: string;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
  passwordChangeRequired?: boolean;
}

// 장비 공급사 관련 타입
export enum VerificationStatus {
  PENDING = 'PENDING',
  VERIFYING = 'VERIFYING',
  VERIFIED = 'VERIFIED',
  FAILED = 'FAILED',
  REJECTED = 'REJECTED',
}

export interface Driver {
  id: number;
  userId: number;
  name: string;
  email: string;
  phone: string;
  user?: User;  // optional for backward compatibility
  businessRegistrationNumber?: string;
  businessName?: string;
  businessRegistrationImage?: string;
  driverLicenseNumber?: string;
  driverLicenseImage?: string;
  verificationStatus: VerificationStatus;
  verificationMessage?: string;
  latitude?: number;
  longitude?: number;
  isActive: boolean;
  equipments: Equipment[];
  createdAt: string;
  approvedAt?: string;
  grade?: DriverGrade;
  averageRating?: number;
  totalRatings: number;
  totalCompletedDispatches?: number;
  warningCount: number;
  // DriverGroup 정보
  driverGroupId?: number;
  driverGroupName?: string;
  driverGroupStatus?: string;
  orgRole?: 'MASTER' | 'SUB';
  representative?: string;
  driverGroupAddress?: string;
  driverGroupPhone?: string;
  workCountWithCompany?: number;
  // 계정 타입 (SKY/RENTAL)
  accountType?: 'SKY' | 'RENTAL';
  // 어드민 지역 필터
  allowedRegions?: string[];
}

// 장비 타입
export enum EquipmentType {
  HIGH_LIFT_TRUCK = 'HIGH_LIFT_TRUCK',
  AERIAL_PLATFORM = 'AERIAL_PLATFORM',
  SCISSOR_LIFT = 'SCISSOR_LIFT',
  BOOM_LIFT = 'BOOM_LIFT',
  LADDER_TRUCK = 'LADDER_TRUCK',
  CRANE = 'CRANE',
  FORKLIFT = 'FORKLIFT',
  OTHER = 'OTHER',
}

export const EquipmentTypeLabels: Record<EquipmentType, string> = {
  [EquipmentType.HIGH_LIFT_TRUCK]: '고소작업차',
  [EquipmentType.AERIAL_PLATFORM]: '고소작업대',
  [EquipmentType.SCISSOR_LIFT]: '시저리프트',
  [EquipmentType.BOOM_LIFT]: '붐리프트',
  [EquipmentType.LADDER_TRUCK]: '사다리차',
  [EquipmentType.CRANE]: '크레인',
  [EquipmentType.FORKLIFT]: '지게차',
  [EquipmentType.OTHER]: '기타',
};

export interface Equipment {
  id: number;
  type: EquipmentType;
  typeName?: string;
  model?: string;
  tonnage?: string;
  maxHeight?: number;
  vehicleNumber?: string;
  status?: string;
  images?: string[];
  assignedDriverId?: number;
  assignedDriverName?: string;
  assignedDriverPhone?: string;
  inUse?: boolean;
}

export interface GroupMember {
  id: number;
  name: string;
  phone: string;
  orgRole: 'MASTER' | 'SUB' | null;
}

export interface TeamResponse {
  groupId: number;
  groupName: string;
  members: GroupMember[];
}

// 배차 관련 타입
export enum DispatchStatus {
  OPEN = 'OPEN',
  MATCHED = 'MATCHED',
  DEPARTED = 'DEPARTED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum MatchStatus {
  ACCEPTED = 'ACCEPTED',
  EN_ROUTE = 'EN_ROUTE',
  ARRIVED = 'ARRIVED',
  WORKING = 'WORKING',
  COMPLETED = 'COMPLETED',
  SIGNED = 'SIGNED',
  CANCELLED = 'CANCELLED',
}

export const DispatchStatusLabels: Record<DispatchStatus, string> = {
  [DispatchStatus.OPEN]: '대기 중',
  [DispatchStatus.MATCHED]: '매칭됨',
  [DispatchStatus.DEPARTED]: '출발함',
  [DispatchStatus.IN_PROGRESS]: '작업중',
  [DispatchStatus.COMPLETED]: '완료',
  [DispatchStatus.CANCELLED]: '취소됨',
};

export const MatchStatusLabels: Record<MatchStatus, string> = {
  [MatchStatus.ACCEPTED]: '수락됨',
  [MatchStatus.EN_ROUTE]: '이동 중',
  [MatchStatus.ARRIVED]: '도착',
  [MatchStatus.WORKING]: '작업 중',
  [MatchStatus.COMPLETED]: '서명 대기',
  [MatchStatus.SIGNED]: '서명 완료',
  [MatchStatus.CANCELLED]: '취소됨',
};

export interface DispatchMatch {
  id: number;
  driverId?: number;
  driverName?: string;
  driverPhone?: string;
  driver?: Driver;
  matchedAt: string;
  departedAt?: string;
  arrivedAt?: string;
  workStartedAt?: string;
  completedAt?: string;
  signedAt?: string;
  status: MatchStatus;
  finalPrice?: number;
  workNotes?: string;
  driverSignature?: string;
  clientSignature?: string;
  clientName?: string;
  workReportUrl?: string;
  workPhotos?: string[];
  companyConfirmed?: boolean;
}

export interface Dispatch {
  id: number;
  staff: User;
  siteAddress: string;
  siteDetail?: string;
  latitude?: number;
  longitude?: number;
  workDate: string;
  workTime: string;
  estimatedHours?: number;
  equipmentType: EquipmentType;
  equipmentRequirements?: string;
  tonnage?: string;
  minHeight?: number;
  price?: number;
  priceNegotiable?: boolean;
  workDescription?: string;
  contactName?: string;
  contactPhone?: string;
  codeNumber?: string;
  companyId?: number;
  companyName?: string;
  status: DispatchStatus;
  match?: DispatchMatch;
  rating?: DriverRating;
  isUrgent?: boolean;
  headOfficeName?: string;
  createdAt: string;
}

// API 응답 타입
export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
}

// 설치 협력사 관련 타입
export enum CompanyStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  SUSPENDED = 'SUSPENDED',
  BANNED = 'BANNED',
}

export const CompanyStatusLabels: Record<CompanyStatus, string> = {
  [CompanyStatus.PENDING]: '승인 대기',
  [CompanyStatus.APPROVED]: '승인됨',
  [CompanyStatus.SUSPENDED]: '정지됨',
  [CompanyStatus.BANNED]: '퇴장',
};

export interface Company {
  id: number;
  name: string;
  businessNumber: string;
  businessLicenseImage?: string;
  representative: string;
  address?: string;
  phone?: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  status: CompanyStatus;
  verificationStatus: VerificationStatus;
  verificationMessage?: string;
  warningCount: number;
  employeeCount: number;
  preferredDriverId?: number;
  preferredDriverName?: string;
  preferredDriverPhone?: string;
  preferredDriverAddress?: string;
  createdAt: string;
  approvedAt?: string;
}

// 장비 공급사 등급 관련 타입
export enum DriverGrade {
  GRADE_1 = 'GRADE_1',
  GRADE_2 = 'GRADE_2',
  GRADE_3 = 'GRADE_3',
}

export const DriverGradeLabels: Record<DriverGrade, string> = {
  [DriverGrade.GRADE_1]: '1등급',
  [DriverGrade.GRADE_2]: '2등급',
  [DriverGrade.GRADE_3]: '3등급',
};

// 경고 관련 타입
export enum WarningUserType {
  DRIVER = 'DRIVER',
  COMPANY = 'COMPANY',
}

export enum WarningType {
  CANCEL = 'CANCEL',
  LATE = 'LATE',
  RUDE = 'RUDE',
  SAFETY = 'SAFETY',
  NO_SHOW = 'NO_SHOW',
  OTHER = 'OTHER',
}

export const WarningTypeLabels: Record<WarningType, string> = {
  [WarningType.CANCEL]: '무단 취소',
  [WarningType.LATE]: '지각',
  [WarningType.RUDE]: '불친절',
  [WarningType.SAFETY]: '안전 문제',
  [WarningType.NO_SHOW]: '미출근',
  [WarningType.OTHER]: '기타',
};

export interface Warning {
  id: number;
  userId: number;
  userName?: string;
  userType: WarningUserType;
  type: WarningType;
  reason: string;
  dispatchId?: number;
  createdBy: number;
  createdByName?: string;
  createdAt: string;
}

// 정지 관련 타입
export enum SuspensionType {
  TEMP = 'TEMP',
  PERMANENT = 'PERMANENT',
}

export const SuspensionTypeLabels: Record<SuspensionType, string> = {
  [SuspensionType.TEMP]: '일시 정지',
  [SuspensionType.PERMANENT]: '영구 정지',
};

export interface Suspension {
  id: number;
  userId: number;
  userName?: string;
  userType: WarningUserType;
  type: SuspensionType;
  reason: string;
  startDate: string;
  endDate?: string;
  isActive: boolean;
  createdBy: number;
  createdByName?: string;
  createdAt: string;
  liftedBy?: number;
  liftedAt?: string;
}

// 평가 관련 타입
export interface DriverRating {
  id: number;
  dispatchId: number;
  driverId: number;
  driverName?: string;
  companyId?: number;
  companyName?: string;
  raterUserId: number;
  raterName?: string;
  rating: number;
  comment?: string;
  createdAt: string;
}

// 채팅 관련 타입
export enum SenderType {
  DRIVER = 'DRIVER',
  COMPANY = 'COMPANY',
}

export interface ChatMessage {
  id: number;
  dispatchId: number;
  senderId: number;
  senderName?: string;
  senderType: SenderType;
  message: string;
  imageUrl?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

// 통계 관련 타입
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
  averageMatchingTimeMinutes?: number;
}

export interface DriverStatistics {
  driverId: number;
  driverName: string;
  phone: string;
  grade: DriverGrade;
  averageRating: number;
  totalRatings: number;
  totalDispatches: number;
  completedDispatches: number;
  cancelledDispatches: number;
  warningCount: number;
  isActive: boolean;
  verificationStatus: VerificationStatus;
}

export interface CompanyStatistics {
  companyId: number;
  companyName: string;
  businessNumber: string;
  status: CompanyStatus;
  totalDispatches: number;
  completedDispatches: number;
  cancelledDispatches: number;
  totalAmount: number;
  warningCount: number;
  employeeCount: number;
}

// 시스템 설정 타입
export interface SystemSetting {
  id: number;
  settingKey: string;
  settingValue: string;
  description?: string;
  updatedBy?: number;
  updatedAt: string;
}

// 배차 생성 요청
export interface CreateDispatchRequest {
  siteAddress: string;
  siteDetail?: string;
  latitude?: number;
  longitude?: number;
  workDate: string;
  workTime: string;
  estimatedHours?: number;
  equipmentType: EquipmentType;
  equipmentRequirements?: string;
  minHeight?: number;
  price?: number;
  priceNegotiable?: boolean;
  workDescription?: string;
  contactName?: string;
  contactPhone?: string;
  codeNumber?: string;
  workCode?: string;
  companyId?: number;
}

// 작업 확인서 타입
export interface WorkReport {
  dispatchId: number;
  matchId: number;
  // 배차 정보
  siteAddress: string;
  siteDetail?: string;
  workDate: string;
  workTime: string;
  equipmentTypeName?: string;
  workDescription?: string;
  // 설치 협력사 정보
  companyId?: number;
  companyName?: string;
  staffId?: number;
  staffName: string;
  staffPhone: string;
  // 장비 공급사 정보
  driverId: number;
  driverName: string;
  driverPhone: string;
  // 요금
  originalPrice?: number;
  finalPrice?: number;
  // 작업 시간
  matchedAt?: string;
  departedAt?: string;
  arrivedAt?: string;
  workStartedAt?: string;
  completedAt?: string;
  // 서명 - 장비 공급사
  driverSignature?: string;
  driverSignedAt?: string;
  // 서명 - 현장 담당자
  clientSignature?: string;
  clientName?: string;
  clientSignedAt?: string;
  // 서명 - 설치 협력사 확인
  companySignature?: string;
  companySignedBy?: string;
  companySignedAt?: string;
  companyConfirmed?: boolean;
  // 작업 메모 및 확인서
  workNotes?: string;
  workReportUrl?: string;
  workPhotos?: string;
  // 상태
  status: string;
  dispatchStatus: string;
}

// 단가표 관련 타입
export enum DurationType {
  HOUR = 'HOUR',
  DAY = 'DAY',
}

export interface PriceTable {
  id: number;
  equipmentType: EquipmentType;
  equipmentTypeName: string;
  meter?: number;
  tonnage?: string;
  durationType: DurationType;
  durationValue: number;
  basePrice: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PriceLookupResult {
  basePrice: number;
  equipmentTypeName: string;
  meter?: number;
  tonnage?: string;
  durationType: string;
  durationValue: number;
}

export interface PriceOptions {
  aerialPlatform: {
    meters: number[];
    durations: {
      type: string;
      values: number[];
    };
  };
  highLiftTruck: {
    tonnages: string[];
    durations: {
      type: string;
      values: number[];
    };
  };
}

// 작업 코드 관련 타입
export interface WorkCode {
  id: number;
  code: string;
  headOfficeId: number;
  headOfficeName: string;
  targetCompanyId?: number;
  targetCompanyName?: string;
  workDate?: string;
  workTime?: string;
  siteAddress?: string;
  siteDetail?: string;
  equipmentType?: EquipmentType;
  equipmentHeight?: number;
  price?: number;
  workDescription?: string;
  status: 'AVAILABLE' | 'USED' | 'EXPIRED';
  createdAt: string;
}

export interface CreateWorkCodeRequest {
  code?: string;
  targetCompanyId?: number;
  workDate?: string;
  workTime?: string;
  siteAddress?: string;
  siteDetail?: string;
  equipmentType?: EquipmentType;
  equipmentHeight?: number;
  price?: number;
  workDescription?: string;
}

// 팀 관련 타입
export interface Team {
  id: number;
  name: string;
  code?: string;
  description?: string;
  memberCount: number;
  members?: TeamMember[];
  createdAt: string;
}

export interface TeamMember {
  id: number;
  name: string;
  email: string;
  phone: string;
  memberCode?: string;
  orgRole: 'MASTER' | 'SUB';
  teamName?: string;
}

export interface TeamCreateRequest {
  name: string;
  code?: string;
  description?: string;
  companyId?: number;
}

export interface TeamMemberCreateRequest {
  name: string;
  identifier: string;  // 이메일 또는 전화번호
  password: string;
  orgRole: 'MASTER' | 'SUB';
}

export interface BulkMemberItem {
  teamCode?: string;
  teamName: string;
  memberCode?: string;
  name: string;
  identifier: string;
  password: string;
  orgRole: 'MASTER' | 'SUB';
}

export interface BulkMemberCreateResponse {
  totalCount: number;
  successCount: number;
  skippedCount: number;
  failCount: number;
  results: {
    name: string;
    identifier: string;
    success: boolean;
    error?: string;
  }[];
}

export interface CreatePriceRequest {
  equipmentType: EquipmentType;
  meter?: number;
  tonnage?: string;
  durationType: DurationType;
  durationValue: number;
  basePrice: number;
}

export interface UpdatePriceRequest extends CreatePriceRequest {}

// 장비 공급사 검색 결과
export interface DriverSearchResult {
  id: number;
  name: string;
  businessName?: string;
  email?: string;
  maskedPhone: string;
  averageRating: number;
  totalCompletedDispatches: number;
  equipmentTypes: string[];
  grade?: string;
}

// 검증 관련 타입
export enum VerificationType {
  LICENSE = 'LICENSE',
  BUSINESS = 'BUSINESS',
  CARGO = 'CARGO',
  KOSHA = 'KOSHA',
  HEALTH_CHECK = 'HEALTH_CHECK',
  EQUIPMENT_REGISTRATION = 'EQUIPMENT_REGISTRATION',
  EQUIPMENT_INSURANCE = 'EQUIPMENT_INSURANCE',
  EQUIPMENT_NDT = 'EQUIPMENT_NDT',
  EQUIPMENT_SAFETY = 'EQUIPMENT_SAFETY',
}

export enum VerificationResult {
  VALID = 'VALID',
  INVALID = 'INVALID',
  PENDING = 'PENDING',
  UNKNOWN = 'UNKNOWN',
}

export const VerificationResultLabels: Record<VerificationResult, string> = {
  [VerificationResult.VALID]: '유효',
  [VerificationResult.INVALID]: '무효',
  [VerificationResult.PENDING]: '검토 대기',
  [VerificationResult.UNKNOWN]: '미확인',
};

export interface VerificationTypeStatus {
  result: VerificationResult;
  message?: string;
  documentFileUrl?: string;
  verifiedAt?: string;
}

export interface EquipmentVerificationGroup {
  equipmentId: number;
  vehicleNumber?: string;
  equipmentType: string;
  equipmentDisplayName: string;
  verifications: Record<string, VerificationTypeStatus>;
}

export interface DriverVerificationSummary {
  driverId: number;
  driverName: string;
  driverEmail: string;
  accountType?: 'SKY' | 'RENTAL';
  phone?: string;
  driverLicenseNumber?: string;
  businessRegistrationNumber?: string;
  verifications: Record<string, VerificationTypeStatus>;
  equipmentVerifications?: EquipmentVerificationGroup[];
}

export interface DriverVerificationHistory {
  id: number;
  driverId: number;
  equipmentId?: number;
  verificationType: VerificationType;
  result: VerifyResult | VerificationResult | string;
  reasonCode?: string;
  message?: string;
  documentFileUrl?: string;
  verifiedBy?: number;
  createdAt: string;
}

export enum VerifyResult {
  VALID = 'VALID',
  INVALID = 'INVALID',
  UNKNOWN = 'UNKNOWN',
  NOT_VERIFIED = 'NOT_VERIFIED',
}

export const VerifyResultLabels: Record<VerifyResult, string> = {
  [VerifyResult.VALID]: '유효',
  [VerifyResult.INVALID]: '무효',
  [VerifyResult.UNKNOWN]: '확인 중',
  [VerifyResult.NOT_VERIFIED]: '미검증',
};
