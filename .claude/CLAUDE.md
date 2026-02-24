# Dispatch Project Context

## Project Structure
```
/mnt/c/Users/dksej/Desktop/verify/          <- ROOT (작업 폴더)
├── dispatch_DB.pem                          <- EC2 #1 접속 키
├── verify-server-key.pem                    <- EC2 #2 접속 키
└── dispatch/                                <- 메인 프로젝트
    ├── dispatch-api/                        <- Backend (Spring Boot/Gradle/Java)
    ├── dispatch-app/                        <- Mobile App (Flutter/Dart)
    └── dispatch-web/                        <- Web Frontend (React/Vite/TypeScript)
```

## EC2 Instances
| Key File | Instance | Notes |
|----------|----------|-------|
| dispatch_DB.pem | EC2 #1 | 다른 계정으로 운영 중 |
| verify-server-key.pem | EC2 #2 | 다른 계정으로 운영 중 |

---

# dispatch-api (Backend Server)

## 개요
Spring Boot + PostgreSQL + Redis 기반 백엔드 API 서버

## 프로필 설정
- `dev`: H2 인메모리 DB (port 8082)
- `docker`: PostgreSQL (port 8080)
- `prod`: 환경변수 기반 PostgreSQL (port 8080)

## 주요 API Endpoints

### 인증 (AuthController)
- POST `/api/auth/login` - 로그인
- POST `/api/auth/register` - 회원가입
- POST `/api/auth/refresh` - 토큰 갱신

### 배차 (DispatchController)
- POST `/api/dispatches` - 배차 생성 (발주처)
- GET `/api/dispatches` - 전체 배차 목록
- GET `/api/dispatches/available` - 수락 가능한 배차 (기사용)
- POST `/api/dispatches/{id}/accept` - 배차 수락 (기사)
- POST `/api/dispatches/{id}/depart` - 출발
- POST `/api/dispatches/{id}/arrive` - 도착
- POST `/api/dispatches/{id}/start-work` - 작업 시작
- POST `/api/dispatches/{id}/complete` - 작업 완료
- POST `/api/dispatches/{id}/sign/driver` - 기사 서명
- POST `/api/dispatches/{id}/sign/client` - 현장 담당자 서명
- POST `/api/dispatches/{id}/sign/company` - 발주처 확인 서명

### 기사 (DriverController)
- POST `/api/drivers/register` - 기사 등록 (서류 제출)
- GET `/api/drivers/me` - 내 정보
- PUT `/api/drivers/location` - 위치 업데이트
- GET `/api/drivers` - 기사 목록 (관리자)

### 발주처 (CompanyController)
- POST `/api/companies/register` - 발주처 등록
- GET `/api/companies` - 발주처 목록
- GET `/api/companies/{id}` - 발주처 상세

### 관리자 (AdminController)
- POST `/api/admin/drivers/{id}/approve` - 기사 승인
- POST `/api/admin/drivers/{id}/reject` - 기사 거절
- POST `/api/admin/companies/{id}/approve` - 발주처 승인
- POST `/api/admin/drivers/{id}/grade` - 등급 변경
- POST `/api/admin/warnings` - 경고 발급
- POST `/api/admin/suspensions` - 정지 처리

### 채팅 (ChatController)
- GET `/api/chat/{dispatchId}/messages` - 채팅 메시지 조회
- POST `/api/chat/{dispatchId}/messages` - 메시지 전송

### 평가 (RatingController)
- POST `/api/ratings` - 기사 평가
- GET `/api/ratings/driver/{driverId}` - 기사 평가 목록

### 검증 (VerifyController, VerificationController)
- POST `/api/verify/license` - 운전면허 검증
- POST `/api/verify/business` - 사업자등록 검증
- POST `/api/verify/cargo` - 화물운송 자격 검증

## Entity 구조

### User (사용자)
- role: DRIVER(기사), STAFF(직원), ADMIN(관리자), COMPANY(발주처)
- status: PENDING, APPROVED, REJECTED, SUSPENDED

### Driver (기사)
- User와 1:1 연결
- verificationStatus: PENDING → VERIFYING → VERIFIED/FAILED
- grade: GRADE_1(최우선), GRADE_2, GRADE_3(기본)
- Equipment 목록 보유

### Company (발주처)
- 회사 정보, 사업자등록번호
- verificationStatus: 검증 상태
- employees: 소속 직원 목록

### Equipment (장비)
- type: HIGH_LIFT_TRUCK(고소작업차), SCISSOR_LIFT(시저리프트), BOOM_LIFT(붐리프트), LADDER_TRUCK(사다리차), CRANE(크레인), FORKLIFT(지게차) 등

### DispatchRequest (배차 요청)
- staff: 요청자 (발주처 직원)
- company: 발주처
- siteAddress, workDate, workTime: 작업 정보
- equipmentType: 필요 장비 타입
- status: OPEN → MATCHED → IN_PROGRESS → COMPLETED/CANCELLED

### DispatchMatch (배차 매칭)
- request: 배차 요청
- driver: 매칭된 기사
- equipment: 사용 장비
- 시간 기록: matchedAt, departedAt, arrivedAt, workStartedAt, completedAt
- 서명: driverSignature, clientSignature, companySignature
- status: ACCEPTED → EN_ROUTE → ARRIVED → WORKING → COMPLETED → SIGNED

### Warning (경고)
- 대상: DRIVER 또는 COMPANY
- type: CANCEL(무단취소), LATE(지각), RUDE(불친절), SAFETY(안전), NO_SHOW(미출근)

### Suspension (정지)
- type: TEMP(일시), PERMANENT(영구)

---

# dispatch-app (Flutter Mobile App)

## 개요
Flutter 기반 크로스플랫폼 모바일 앱 (Android/iOS/Web)

## 역할별 화면 분기
앱 시작 시 역할 선택 → 기사(DRIVER) 또는 발주처(COMPANY)

## 기사(DRIVER) 기능

### 인증
- `login_screen.dart` - 로그인
- `register_screen.dart` - 회원가입
- `driver_registration_screen.dart` - 기사 등록 (서류 제출)
- `verification_screen.dart` - 검증 상태 확인

### 배차
- `home_screen.dart` - 홈 (배차 현황)
- `dispatch_list_screen.dart` - 수락 가능한 배차 목록
- `dispatch_detail_screen.dart` - 배차 상세/진행
  - 수락 → 출발 → 도착 → 작업시작 → 완료 → 서명
- `my_dispatches_screen.dart` - 내 배차 이력
- `signature_screen.dart` - 전자서명

### 기타
- `map_screen.dart` - 지도 (현장 위치)
- `profile_screen.dart` - 프로필
- `my_vehicle_screen.dart` - 내 장비 관리
- `my_documents_screen.dart` - 내 서류
- `statistics_screen.dart` - 내 통계
- `chat_screen.dart` - 발주처와 채팅

## 발주처(COMPANY) 기능

### 인증
- `company_login_screen.dart` - 발주처 로그인
- `company_register_screen.dart` - 발주처 회원가입

### 배차
- `company_home_screen.dart` - 홈
- `company_create_dispatch_screen.dart` - 배차 생성
- `company_dispatch_list_screen.dart` - 배차 목록
- `company_dispatch_detail_screen.dart` - 배차 상세
- `company_work_reports_screen.dart` - 작업 확인서

### 기타
- `company_profile_screen.dart` - 프로필
- `company_statistics_screen.dart` - 통계

## Providers (상태관리)
- `auth_provider.dart` - 인증 상태
- `dispatch_provider.dart` - 배차 상태
- `websocket_provider.dart` - WebSocket 연결
- `fcm_provider.dart` - FCM 푸시 알림

## Services
- `api_service.dart` - HTTP API 클라이언트
- `websocket_service.dart` - WebSocket 서비스
- `fcm_service.dart` - Firebase Cloud Messaging

---

# dispatch-web (React Admin Dashboard)

## 개요
React + Vite + TypeScript + TailwindCSS 기반 관리자/발주처 웹 대시보드

## 페이지 구조

### 공개 페이지
- `LoginPage.tsx` - 로그인
- `CompanyRegistrationPage.tsx` - 발주처 등록

### 일반 사용자 (발주처)
- `DashboardPage.tsx` - 대시보드 (통계 현황)
- `DispatchesPage.tsx` - 배차 관리
- `PersonnelPage.tsx` - 직원 관리
- `WorkReportsPage.tsx` - 작업 확인서 목록

### 관리자 전용 (adminOnly)
- `DriversPage.tsx` - 기사 관리 (승인/거절/상세)
- `DriverVerificationPage.tsx` - 기사 검증 상세 (팝업)
- `CompaniesPage.tsx` - 발주처 관리 (승인/거절)
- `WarningsPage.tsx` - 경고/정지 관리
- `StatisticsPage.tsx` - 전체 통계
- `SettingsPage.tsx` - 시스템 설정

## API 클라이언트 (src/api/)
- `auth.ts` - 인증 API
- `dispatch.ts` - 배차 API
- `admin.ts` - 관리자 API
- `company.ts` - 발주처 API
- `chat.ts` - 채팅 API
- `rating.ts` - 평가 API
- `statistics.ts` - 통계 API
- `workReport.ts` - 작업확인서 API

## Hooks
- `useFcm.ts` - FCM 푸시 알림
- `useWebSocket.ts` - WebSocket 실시간 연결
- `useKakaoAddress.ts` - 카카오 주소 검색

## Store (Zustand)
- `authStore.ts` - 인증 상태
- `notificationStore.ts` - 알림 상태

---

# 배차 Flow (전체 흐름)

```
[발주처] 배차 생성 (dispatch-app 또는 dispatch-web)
    ↓
[시스템] 주변 기사들에게 FCM 알림
    ↓
[기사] 배차 목록에서 확인 후 "수락"
    ↓
[시스템] 매칭 완료, 발주처에 알림
    ↓
[기사] "출발" → "도착" → "작업시작" → "작업완료"
    ↓
[기사] 전자서명
    ↓
[현장담당자] 전자서명 (기사 앱에서)
    ↓
[시스템] 작업확인서 PDF 자동 생성
    ↓
[발주처] 웹/앱에서 확인 및 최종 서명
```

---

# Work Log

## 2026-01-30
- 프로젝트 구조 파악 완료
- Claude 리마인드용 CLAUDE.md 파일 생성
- 전체 로직 문서화 완료
- **배차 등록 UI 개편 및 단가표 관리 기능 구현**

### 단가표 관리 기능 (Phase 1-2: API)
- `PriceTable` 엔티티 생성 (`dispatch-api/src/main/java/com/dispatch/entity/PriceTable.java`)
- `PriceTableRepository` 생성
- DTO 5개 생성: `PriceTableRequest`, `PriceTableResponse`, `PriceLookupRequest`, `PriceLookupResponse`, `PriceOptionsResponse`
- `PriceTableService` 생성 (단가 조회, 옵션 목록, Admin CRUD)
- `PriceController` 생성 (`GET /api/prices`, `GET /api/prices/options`, `GET /api/prices/list`)
- `AdminController` 수정 (단가표 CRUD 엔드포인트 추가)
- `DataInitializer` 수정 (초기 단가 데이터 시드)

### 배차 등록 UI 개편 (Phase 3-5: Web)
- `types/index.ts`: `DurationType`, `PriceTable`, `PriceOptions` 등 타입 추가
- `api/price.ts`: 단가 조회 API 클라이언트 생성
- `api/admin.ts`: 단가 CRUD API 추가
- `DispatchesPage.tsx`:
  - 장비 선택 2개만 노출 (고소작업대/고소작업차)
  - 협의 체크박스 제거
  - 담당자 자동 입력 (로그인 사용자)
  - 하위 옵션 UI 추가 (미터/톤수/시간)
  - 가격 자동 입력 (서버 단가표 기반)
- `PricingPage.tsx`: Admin 단가 관리 페이지 생성
- `App.tsx`: `/pricing` 라우트 추가
- `MainLayout.tsx`: "단가 관리" 메뉴 추가

### 배차 등록 UI 개편 (Phase 6: App)
- `api_service.dart`: `lookupPrice()`, `getPriceOptions()` 추가
- `company_create_dispatch_screen.dart`:
  - 장비 선택 2개만 노출 (고소작업대/고소작업차)
  - 담당자 자동 입력 (로그인 사용자)
  - 하위 옵션 UI 추가 (미터/톤수/시간)
  - 가격 자동 입력 (서버 단가표 기반)


## 2026-02-01

### 단가 기준
- **고소작업대 (AERIAL_PLATFORM)**: 미터별 일단가 (7m/10m/12m/15m × 1~4일)
- **고소작업차 (HIGH_LIFT_TRUCK)**: 톤수별 시간단가 (1~3.5톤/5톤/16톤이상 × 1~8시간)

### UI 추가 수정
- 고소작업대: "예상 작업 시간"만 표시, "최소 작업 높이" 제거
- 고소작업차: "톤수 + 작업 시간"만 표시 (예상 작업 시간, 최소 작업 높이 숨김)

### 버그 수정
- `SecurityConfig.java`: `/api/prices/**` 공개 엔드포인트 추가 (403 Forbidden 해결)
- `DataInitializer.java`: `@Profile({"dev", "docker"})` 수정 (Docker 환경에서 초기 데이터 생성)

### 발주처 배차 목록 API 추가
- **문제**: 모바일 발주처 로그인 시 "배차목록을 불러오지 못했습니다" 오류
- **원인**: `/api/dispatches/company/history` 엔드포인트 없음
- **해결**:
  - `DispatchService.java`: `getCompanyDispatches()` 메서드 추가
  - `DispatchController.java`: `GET /api/dispatches/company/history` 엔드포인트 추가

### 서버 배포
- EC2 서버 (`3.37.75.111`) Docker 재빌드 및 배포
- 디스크 정리 (8.99GB 확보)
- 단가 API 테스트 완료

### 앱 빌드
- Flutter APK 빌드: `dispatch-app/build/app/outputs/flutter-apk/app-release.apk` (87.9MB)
