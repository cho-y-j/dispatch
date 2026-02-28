package com.dispatch.controller;

import com.dispatch.dto.ApiResponse;
import com.dispatch.dto.admin.*;
import com.dispatch.dto.company.CompanyCreateRequest;
import com.dispatch.dto.company.CompanyResponse;
import com.dispatch.dto.company.CompanyUpdateRequest;
import com.dispatch.dto.dispatch.DispatchResponse;
import com.dispatch.dto.dispatch.WorkReportResponse;
import com.dispatch.dto.price.PriceTableRequest;
import com.dispatch.dto.price.PriceTableResponse;
import com.dispatch.dto.driver.DriverCreateRequest;
import com.dispatch.dto.driver.DriverResponse;
import com.dispatch.dto.settings.SystemSettingRequest;
import com.dispatch.dto.settings.SystemSettingResponse;
import com.dispatch.dto.statistics.CompanyStatistics;
import com.dispatch.dto.statistics.DashboardStatistics;
import com.dispatch.dto.statistics.DispatchHistoryItem;
import com.dispatch.dto.statistics.DriverSettlementStats;
import com.dispatch.dto.statistics.DriverStatistics;
import com.dispatch.dto.statistics.SettlementSummary;
import com.dispatch.entity.Driver;
import com.dispatch.entity.Warning;
import com.dispatch.security.CustomUserDetails;
import com.dispatch.entity.DispatchRequest;
import com.dispatch.repository.DispatchRequestRepository;
import com.dispatch.service.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN', 'HEAD_OFFICE')")
@Tag(name = "관리자", description = "관리자/원청 전용 API")
public class AdminController {

    private final DriverService driverService;
    private final CompanyService companyService;
    private final WarningService warningService;
    private final SuspensionService suspensionService;
    private final StatisticsService statisticsService;
    private final SystemSettingService systemSettingService;
    private final DispatchService dispatchService;
    private final PriceTableService priceTableService;
    private final KakaoGeocodingService kakaoGeocodingService;
    private final DispatchRequestRepository dispatchRequestRepository;
    private final EquipmentService equipmentService;

    // ==================== 장비 공급사 관리 ====================

    @GetMapping("/drivers")
    @Operation(summary = "전체 장비 공급사 목록", description = "모든 장비 공급사 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<DriverResponse>>> getAllDrivers() {
        List<DriverResponse> drivers = driverService.getAllDrivers();
        return ResponseEntity.ok(ApiResponse.success(drivers));
    }

    @GetMapping("/drivers/approved")
    @Operation(summary = "승인된 장비 공급사 목록", description = "승인된 장비 공급사 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<DriverResponse>>> getApprovedDrivers() {
        List<DriverResponse> drivers = driverService.getApprovedDrivers();
        return ResponseEntity.ok(ApiResponse.success(drivers));
    }

    @GetMapping("/drivers/pending")
    @Operation(summary = "승인 대기 장비 공급사 목록", description = "승인 대기 중인 장비 공급사 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<DriverResponse>>> getPendingDrivers() {
        List<DriverResponse> drivers = driverService.getPendingDrivers();
        return ResponseEntity.ok(ApiResponse.success(drivers));
    }

    @PostMapping("/drivers/{driverId}/approve")
    @Operation(summary = "장비 공급사 승인", description = "장비 공급사 등록을 승인합니다 (지역 필터 설정 가능)")
    public ResponseEntity<ApiResponse<DriverResponse>> approveDriver(
            @PathVariable Long driverId,
            @RequestBody(required = false) java.util.Map<String, Object> request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        java.util.List<String> allowedRegions = null;
        if (request != null && request.containsKey("allowedRegions")) {
            @SuppressWarnings("unchecked")
            java.util.List<String> regions = (java.util.List<String>) request.get("allowedRegions");
            allowedRegions = regions;
        }
        DriverResponse response = driverService.approveDriver(driverId, userDetails.getUserId(), allowedRegions);
        return ResponseEntity.ok(ApiResponse.success("장비 공급사가 승인되었습니다", response));
    }

    @PutMapping("/drivers/{driverId}/regions")
    @Operation(summary = "장비 공급사 허용 지역 설정", description = "장비 공급사의 배차 노출 지역을 설정합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> updateDriverRegions(
            @PathVariable Long driverId,
            @RequestBody java.util.Map<String, Object> request) {

        @SuppressWarnings("unchecked")
        java.util.List<String> allowedRegions = (java.util.List<String>) request.get("allowedRegions");
        DriverResponse response = driverService.updateAllowedRegions(driverId, allowedRegions);
        return ResponseEntity.ok(ApiResponse.success("지역 설정이 변경되었습니다", response));
    }

    @PostMapping("/drivers/{driverId}/reject")
    @Operation(summary = "장비 공급사 거절", description = "장비 공급사 등록을 거절합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> rejectDriver(
            @PathVariable Long driverId,
            @RequestParam(required = false, defaultValue = "서류 검증에 실패했습니다") String reason) {

        DriverResponse response = driverService.rejectDriver(driverId, reason);
        return ResponseEntity.ok(ApiResponse.success("장비 공급사가 거절되었습니다", response));
    }

    @PostMapping("/drivers")
    @Operation(summary = "장비 공급사 계정 생성", description = "관리자가 직접 장비 공급사 계정을 생성합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> createDriver(
            @Valid @RequestBody DriverCreateRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        DriverResponse response = driverService.createByAdmin(request, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("장비 공급사 계정이 생성되었습니다", response));
    }

    @PutMapping("/drivers/{driverId}/grade")
    @Operation(summary = "장비 공급사 등급 변경", description = "장비 공급사의 등급을 변경합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> updateDriverGrade(
            @PathVariable Long driverId,
            @Valid @RequestBody GradeUpdateRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        DriverResponse response = driverService.updateDriverGrade(driverId, request, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("등급이 변경되었습니다", response));
    }

    // ==================== 장비 공급사 장비 관리 (어드민) ====================

    @PostMapping("/drivers/{driverId}/equipments")
    @Operation(summary = "장비 공급사 장비 추가", description = "관리자가 장비 공급사의 장비를 추가합니다")
    public ResponseEntity<ApiResponse<DriverResponse.EquipmentInfo>> addEquipmentForDriver(
            @PathVariable Long driverId,
            @RequestBody Map<String, Object> request) {

        Long userId = driverService.getUserIdByDriverId(driverId);
        DriverResponse.EquipmentInfo info = equipmentService.addEquipment(
                userId,
                com.dispatch.entity.Equipment.EquipmentType.valueOf((String) request.get("type")),
                (String) request.get("model"),
                (String) request.get("tonnage"),
                request.get("maxHeight") != null ? Double.parseDouble(request.get("maxHeight").toString()) : null,
                (String) request.get("vehicleNumber"),
                null, null
        );
        return ResponseEntity.ok(ApiResponse.success("장비가 추가되었습니다", info));
    }

    @DeleteMapping("/drivers/{driverId}/equipments/{equipmentId}")
    @Operation(summary = "장비 공급사 장비 삭제", description = "관리자가 장비 공급사의 장비를 삭제합니다")
    public ResponseEntity<ApiResponse<Void>> deleteEquipmentForDriver(
            @PathVariable Long driverId,
            @PathVariable Long equipmentId) {

        Long userId = driverService.getUserIdByDriverId(driverId);
        equipmentService.deleteEquipment(userId, equipmentId);
        return ResponseEntity.ok(ApiResponse.success("장비가 삭제되었습니다", null));
    }

    // ==================== 설치 협력사 관리 ====================

    @GetMapping("/companies")
    @Operation(summary = "설치 협력사 목록", description = "관리자는 전체, 원청은 소속 협력사만 조회합니다")
    public ResponseEntity<ApiResponse<List<CompanyResponse>>> getAllCompanies(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        List<CompanyResponse> companies;
        if (userDetails.getRole() == com.dispatch.entity.User.UserRole.HEAD_OFFICE
                && userDetails.getUser().getHeadOffice() != null) {
            companies = companyService.getCompaniesByHeadOffice(userDetails.getUser().getHeadOffice().getId());
        } else {
            companies = companyService.getAllCompanies();
        }
        return ResponseEntity.ok(ApiResponse.success(companies));
    }

    @GetMapping("/companies/pending")
    @Operation(summary = "승인 대기 설치 협력사 목록", description = "승인 대기 중인 설치 협력사 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<CompanyResponse>>> getPendingCompanies() {
        List<CompanyResponse> companies = companyService.getPendingCompanies();
        return ResponseEntity.ok(ApiResponse.success(companies));
    }

    @PostMapping("/companies")
    @Operation(summary = "설치 협력사 생성", description = "관리자가 직접 설치 협력사를 생성합니다")
    public ResponseEntity<ApiResponse<CompanyResponse>> createCompany(
            @Valid @RequestBody CompanyCreateRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        CompanyResponse response = companyService.createByAdmin(request, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("설치 협력사가 생성되었습니다", response));
    }

    @GetMapping("/companies/{companyId}")
    @Operation(summary = "설치 협력사 상세 조회", description = "설치 협력사 상세 정보를 조회합니다")
    public ResponseEntity<ApiResponse<CompanyResponse>> getCompany(@PathVariable Long companyId) {
        CompanyResponse response = companyService.getCompany(companyId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PutMapping("/companies/{companyId}")
    @Operation(summary = "설치 협력사 정보 수정", description = "설치 협력사 정보를 수정합니다")
    public ResponseEntity<ApiResponse<CompanyResponse>> updateCompany(
            @PathVariable Long companyId,
            @Valid @RequestBody CompanyUpdateRequest request) {

        CompanyResponse response = companyService.updateCompany(companyId, request);
        return ResponseEntity.ok(ApiResponse.success("설치 협력사 정보가 수정되었습니다", response));
    }

    @PostMapping("/companies/{companyId}/approve")
    @Operation(summary = "설치 협력사 승인", description = "설치 협력사를 승인합니다")
    public ResponseEntity<ApiResponse<CompanyResponse>> approveCompany(
            @PathVariable Long companyId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        CompanyResponse response = companyService.approveCompany(companyId, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("설치 협력사가 승인되었습니다", response));
    }

    @PostMapping("/companies/{companyId}/reject")
    @Operation(summary = "설치 협력사 거절", description = "설치 협력사를 거절합니다")
    public ResponseEntity<ApiResponse<CompanyResponse>> rejectCompany(
            @PathVariable Long companyId,
            @RequestParam(required = false, defaultValue = "서류 검증에 실패했습니다") String reason) {

        CompanyResponse response = companyService.rejectCompany(companyId, reason);
        return ResponseEntity.ok(ApiResponse.success("설치 협력사가 거절되었습니다", response));
    }

    @DeleteMapping("/companies/{companyId}")
    @Operation(summary = "설치 협력사 삭제 (퇴장)", description = "설치 협력사를 퇴장 처리합니다")
    public ResponseEntity<ApiResponse<Void>> deleteCompany(@PathVariable Long companyId) {
        companyService.deleteCompany(companyId);
        return ResponseEntity.ok(ApiResponse.success("설치 협력사가 퇴장 처리되었습니다", null));
    }

    @GetMapping("/companies/search")
    @Operation(summary = "설치 협력사 검색", description = "키워드로 설치 협력사를 검색합니다")
    public ResponseEntity<ApiResponse<List<CompanyResponse>>> searchCompanies(
            @RequestParam String keyword) {
        List<CompanyResponse> companies = companyService.searchCompanies(keyword);
        return ResponseEntity.ok(ApiResponse.success(companies));
    }

    @PutMapping("/companies/{companyId}/preferred-driver")
    @Operation(summary = "전담 장비 공급사 설정", description = "설치 협력사의 전담 장비 공급사를 설정/변경/해제합니다")
    public ResponseEntity<ApiResponse<CompanyResponse>> setPreferredDriver(
            @PathVariable Long companyId,
            @RequestBody java.util.Map<String, Long> body) {
        Long driverId = body.get("driverId");
        CompanyResponse response = companyService.setPreferredDriver(companyId, driverId);
        return ResponseEntity.ok(ApiResponse.success("전담 장비 공급사가 설정되었습니다", response));
    }

    // ==================== 경고 관리 ====================

    @GetMapping("/warnings")
    @Operation(summary = "경고 목록", description = "모든 경고 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<WarningResponse>>> getAllWarnings() {
        List<WarningResponse> warnings = warningService.getAllWarnings();
        return ResponseEntity.ok(ApiResponse.success(warnings));
    }

    @PostMapping("/warnings")
    @Operation(summary = "경고 부여", description = "사용자에게 경고를 부여합니다")
    public ResponseEntity<ApiResponse<WarningResponse>> createWarning(
            @Valid @RequestBody WarningRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        WarningResponse response = warningService.createWarning(request, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("경고가 부여되었습니다", response));
    }

    @GetMapping("/warnings/user/{userId}")
    @Operation(summary = "사용자 경고 조회", description = "특정 사용자의 경고 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<WarningResponse>>> getWarningsByUser(
            @PathVariable Long userId,
            @RequestParam Warning.UserType userType) {

        List<WarningResponse> warnings = warningService.getWarningsByUser(userId, userType);
        return ResponseEntity.ok(ApiResponse.success(warnings));
    }

    // ==================== 정지 관리 ====================

    @GetMapping("/suspensions")
    @Operation(summary = "정지 목록", description = "모든 정지 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<SuspensionResponse>>> getAllSuspensions() {
        List<SuspensionResponse> suspensions = suspensionService.getAllSuspensions();
        return ResponseEntity.ok(ApiResponse.success(suspensions));
    }

    @GetMapping("/suspensions/active")
    @Operation(summary = "활성 정지 목록", description = "현재 활성화된 정지 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<SuspensionResponse>>> getActiveSuspensions() {
        List<SuspensionResponse> suspensions = suspensionService.getActiveSuspensions();
        return ResponseEntity.ok(ApiResponse.success(suspensions));
    }

    @PostMapping("/suspensions")
    @Operation(summary = "정지 처리", description = "사용자를 정지 처리합니다")
    public ResponseEntity<ApiResponse<SuspensionResponse>> createSuspension(
            @Valid @RequestBody SuspensionRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        SuspensionResponse response = suspensionService.createSuspension(request, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("정지 처리되었습니다", response));
    }

    @DeleteMapping("/suspensions/{suspensionId}")
    @Operation(summary = "정지 해제", description = "정지를 해제합니다")
    public ResponseEntity<ApiResponse<SuspensionResponse>> liftSuspension(
            @PathVariable Long suspensionId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        SuspensionResponse response = suspensionService.liftSuspension(suspensionId, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("정지가 해제되었습니다", response));
    }

    // ==================== 통계 ====================

    @GetMapping("/statistics/dashboard")
    @Operation(summary = "대시보드 통계", description = "관리자 대시보드 통계를 조회합니다")
    public ResponseEntity<ApiResponse<DashboardStatistics>> getDashboardStatistics() {
        DashboardStatistics statistics = statisticsService.getDashboardStatistics();
        return ResponseEntity.ok(ApiResponse.success(statistics));
    }

    @GetMapping("/statistics/drivers")
    @Operation(summary = "장비 공급사별 통계", description = "모든 장비 공급사의 통계를 조회합니다")
    public ResponseEntity<ApiResponse<List<DriverStatistics>>> getDriverStatistics() {
        List<DriverStatistics> statistics = statisticsService.getDriverStatistics();
        return ResponseEntity.ok(ApiResponse.success(statistics));
    }

    @GetMapping("/statistics/drivers/{driverId}")
    @Operation(summary = "장비 공급사 상세 통계", description = "특정 장비 공급사의 통계를 조회합니다")
    public ResponseEntity<ApiResponse<DriverStatistics>> getDriverStatistics(@PathVariable Long driverId) {
        DriverStatistics statistics = statisticsService.getDriverStatistics(driverId);
        return ResponseEntity.ok(ApiResponse.success(statistics));
    }

    @GetMapping("/statistics/companies")
    @Operation(summary = "설치 협력사별 통계", description = "모든 설치 협력사의 통계를 조회합니다")
    public ResponseEntity<ApiResponse<List<CompanyStatistics>>> getCompanyStatistics() {
        List<CompanyStatistics> statistics = statisticsService.getCompanyStatistics();
        return ResponseEntity.ok(ApiResponse.success(statistics));
    }

    @GetMapping("/statistics/companies/{companyId}")
    @Operation(summary = "설치 협력사 상세 통계", description = "특정 설치 협력사의 통계를 조회합니다")
    public ResponseEntity<ApiResponse<CompanyStatistics>> getCompanyStatistics(@PathVariable Long companyId) {
        CompanyStatistics statistics = statisticsService.getCompanyStatistics(companyId);
        return ResponseEntity.ok(ApiResponse.success(statistics));
    }

    // ==================== 정산 통계 ====================

    @GetMapping("/settlement/summary")
    @Operation(summary = "정산 요약", description = "기간별 정산 요약을 조회합니다")
    public ResponseEntity<ApiResponse<SettlementSummary>> getSettlementSummary(
            @RequestParam String startDate,
            @RequestParam String endDate) {
        SettlementSummary summary = statisticsService.getSettlementSummary(
                LocalDate.parse(startDate), LocalDate.parse(endDate));
        return ResponseEntity.ok(ApiResponse.success(summary));
    }

    @GetMapping("/settlement/drivers")
    @Operation(summary = "장비 공급사별 정산 통계", description = "기간별 장비 공급사별 정산 통계를 조회합니다")
    public ResponseEntity<ApiResponse<List<DriverSettlementStats>>> getDriverSettlementStats(
            @RequestParam String startDate,
            @RequestParam String endDate) {
        List<DriverSettlementStats> stats = statisticsService.getDriverSettlementStats(
                LocalDate.parse(startDate), LocalDate.parse(endDate));
        return ResponseEntity.ok(ApiResponse.success(stats));
    }

    @GetMapping("/settlement/drivers/{driverId}")
    @Operation(summary = "장비 공급사 정산 상세", description = "특정 장비 공급사의 기간별 정산 상세를 조회합니다")
    public ResponseEntity<ApiResponse<DriverSettlementStats>> getDriverSettlementDetail(
            @PathVariable Long driverId,
            @RequestParam String startDate,
            @RequestParam String endDate) {
        DriverSettlementStats stats = statisticsService.getDriverSettlementDetail(
                driverId, LocalDate.parse(startDate), LocalDate.parse(endDate));
        return ResponseEntity.ok(ApiResponse.success(stats));
    }

    // ==================== 배차 내역 ====================

    @GetMapping("/dispatches/driver/{driverId}")
    @Operation(summary = "장비 공급사 배차 내역", description = "특정 장비 공급사의 배차 내역을 조회합니다")
    public ResponseEntity<ApiResponse<List<DispatchHistoryItem>>> getDriverDispatches(@PathVariable Long driverId) {
        List<DispatchHistoryItem> history = statisticsService.getDriverDispatchHistory(driverId);
        return ResponseEntity.ok(ApiResponse.success(history));
    }

    @GetMapping("/dispatches/company/{companyId}")
    @Operation(summary = "설치 협력사 배차 내역", description = "특정 설치 협력사의 배차 내역을 조회합니다")
    public ResponseEntity<ApiResponse<List<DispatchHistoryItem>>> getCompanyDispatches(@PathVariable Long companyId) {
        List<DispatchHistoryItem> history = statisticsService.getCompanyDispatchHistory(companyId);
        return ResponseEntity.ok(ApiResponse.success(history));
    }

    // ==================== 배차 장비 공급사 배정 ====================

    @PostMapping("/dispatches/{dispatchId}/assign")
    @Operation(summary = "배차에 장비 공급사 배정", description = "대기 중인 배차에 장비 공급사를 강제 배정합니다")
    public ResponseEntity<ApiResponse<DispatchResponse>> adminAssignDriver(
            @PathVariable Long dispatchId,
            @RequestParam Long driverId) {
        DispatchResponse response = dispatchService.adminAssignDriver(dispatchId, driverId);
        return ResponseEntity.ok(ApiResponse.success("장비 공급사가 배정되었습니다", response));
    }

    // ==================== 배차 상태 관리 ====================

    @PostMapping("/dispatches/{dispatchId}/depart")
    @Operation(summary = "배차 출발 처리", description = "관리자가 배차를 출발 상태로 변경합니다")
    public ResponseEntity<ApiResponse<DispatchResponse>> adminDepartForSite(@PathVariable Long dispatchId) {
        DispatchResponse response = dispatchService.adminDepartForSite(dispatchId);
        return ResponseEntity.ok(ApiResponse.success("출발 처리되었습니다", response));
    }

    @PostMapping("/dispatches/{dispatchId}/arrive")
    @Operation(summary = "배차 도착 처리", description = "관리자가 배차를 도착 상태로 변경합니다")
    public ResponseEntity<ApiResponse<DispatchResponse>> adminArriveAtSite(@PathVariable Long dispatchId) {
        DispatchResponse response = dispatchService.adminArriveAtSite(dispatchId);
        return ResponseEntity.ok(ApiResponse.success("도착 처리되었습니다", response));
    }

    @PostMapping("/dispatches/{dispatchId}/start-work")
    @Operation(summary = "배차 작업시작 처리", description = "관리자가 배차를 작업시작 상태로 변경합니다")
    public ResponseEntity<ApiResponse<DispatchResponse>> adminStartWork(@PathVariable Long dispatchId) {
        DispatchResponse response = dispatchService.adminStartWork(dispatchId);
        return ResponseEntity.ok(ApiResponse.success("작업 시작 처리되었습니다", response));
    }

    @PostMapping("/dispatches/{dispatchId}/complete")
    @Operation(summary = "배차 작업완료 처리", description = "관리자가 배차를 작업완료 상태로 변경합니다")
    public ResponseEntity<ApiResponse<DispatchResponse>> adminCompleteWork(@PathVariable Long dispatchId) {
        DispatchResponse response = dispatchService.adminCompleteWork(dispatchId);
        return ResponseEntity.ok(ApiResponse.success("작업 완료 처리되었습니다", response));
    }

    // ==================== 설정 관리 ====================

    @GetMapping("/settings")
    @Operation(summary = "설정 목록", description = "모든 시스템 설정을 조회합니다")
    public ResponseEntity<ApiResponse<List<SystemSettingResponse>>> getAllSettings() {
        List<SystemSettingResponse> settings = systemSettingService.getAllSettings();
        return ResponseEntity.ok(ApiResponse.success(settings));
    }

    @GetMapping("/settings/{key}")
    @Operation(summary = "설정 조회", description = "특정 시스템 설정을 조회합니다")
    public ResponseEntity<ApiResponse<SystemSettingResponse>> getSetting(@PathVariable String key) {
        SystemSettingResponse setting = systemSettingService.getSetting(key);
        return ResponseEntity.ok(ApiResponse.success(setting));
    }

    @PutMapping("/settings/{key}")
    @Operation(summary = "설정 수정", description = "시스템 설정을 수정합니다")
    public ResponseEntity<ApiResponse<SystemSettingResponse>> updateSetting(
            @PathVariable String key,
            @Valid @RequestBody SystemSettingRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        SystemSettingResponse response = systemSettingService.updateSetting(key, request, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("설정이 수정되었습니다", response));
    }

    @GetMapping("/grade-settings")
    @Operation(summary = "등급 설정 조회", description = "등급별 배차 지연 설정을 조회합니다")
    public ResponseEntity<ApiResponse<Map<String, Integer>>> getGradeSettings() {
        Map<String, Integer> settings = systemSettingService.getGradeDelaySettings();
        return ResponseEntity.ok(ApiResponse.success(settings));
    }

    // ==================== 작업 확인서 관리 ====================

    @GetMapping("/work-reports")
    @Operation(summary = "작업 확인서 목록", description = "모든 완료된 작업의 확인서 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<WorkReportResponse>>> getAllWorkReports() {
        List<WorkReportResponse> reports = dispatchService.getCompletedDispatches();
        return ResponseEntity.ok(ApiResponse.success(reports));
    }

    @GetMapping("/work-reports/{dispatchId}")
    @Operation(summary = "작업 확인서 상세", description = "특정 작업 확인서의 상세 정보를 조회합니다")
    public ResponseEntity<ApiResponse<WorkReportResponse>> getWorkReportDetail(@PathVariable Long dispatchId) {
        WorkReportResponse report = dispatchService.getWorkReport(dispatchId);
        return ResponseEntity.ok(ApiResponse.success(report));
    }

    // ==================== 단가표 관리 ====================

    @GetMapping("/prices")
    @Operation(summary = "전체 단가 목록", description = "전체 단가 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<PriceTableResponse>>> getAllPrices() {
        List<PriceTableResponse> prices = priceTableService.getActivePrices();
        return ResponseEntity.ok(ApiResponse.success(prices));
    }

    @GetMapping("/prices/{id}")
    @Operation(summary = "단가 상세", description = "단가 상세를 조회합니다")
    public ResponseEntity<ApiResponse<PriceTableResponse>> getPrice(@PathVariable Long id) {
        PriceTableResponse price = priceTableService.getPrice(id);
        return ResponseEntity.ok(ApiResponse.success(price));
    }

    @PostMapping("/prices")
    @Operation(summary = "단가 등록", description = "새 단가를 등록합니다")
    public ResponseEntity<ApiResponse<PriceTableResponse>> createPrice(@Valid @RequestBody PriceTableRequest request) {
        PriceTableResponse price = priceTableService.createPrice(request);
        return ResponseEntity.ok(ApiResponse.success("단가가 등록되었습니다", price));
    }

    @PutMapping("/prices/{id}")
    @Operation(summary = "단가 수정", description = "단가를 수정합니다")
    public ResponseEntity<ApiResponse<PriceTableResponse>> updatePrice(@PathVariable Long id, @Valid @RequestBody PriceTableRequest request) {
        PriceTableResponse price = priceTableService.updatePrice(id, request);
        return ResponseEntity.ok(ApiResponse.success("단가가 수정되었습니다", price));
    }

    @DeleteMapping("/prices/{id}")
    @Operation(summary = "단가 삭제", description = "단가를 삭제합니다")
    public ResponseEntity<ApiResponse<Void>> deletePrice(@PathVariable Long id) {
        priceTableService.deletePrice(id);
        return ResponseEntity.ok(ApiResponse.success("단가가 삭제되었습니다", null));
    }

    // ==================== 배차 서명/취소 ====================

    @PostMapping("/dispatches/{dispatchId}/force-sign")
    @Operation(summary = "전체 서명 완료 처리", description = "관리자가 장비 공급사/현장/설치 협력사 서명을 일괄 처리하고 PDF를 생성합니다")
    public ResponseEntity<ApiResponse<DispatchResponse>> adminForceSign(@PathVariable Long dispatchId) {
        DispatchResponse response = dispatchService.adminForceSign(dispatchId);
        return ResponseEntity.ok(ApiResponse.success("서명 완료 처리되었습니다", response));
    }

    @PostMapping("/dispatches/{dispatchId}/cancel")
    @Operation(summary = "배차 취소", description = "관리자가 배차를 취소합니다")
    public ResponseEntity<ApiResponse<DispatchResponse>> adminCancelDispatch(@PathVariable Long dispatchId) {
        DispatchResponse response = dispatchService.adminCancelDispatch(dispatchId);
        return ResponseEntity.ok(ApiResponse.success("배차가 취소되었습니다", response));
    }

    // ==================== 지오코딩 ====================

    @PostMapping("/geocode/backfill")
    @Operation(summary = "좌표 일괄 변환", description = "좌표가 없는 배차의 주소를 위도/경도로 일괄 변환합니다")
    public ResponseEntity<ApiResponse<Map<String, Object>>> geocodeBackfill() {
        List<DispatchRequest> nullCoords = dispatchRequestRepository.findByLatitudeIsNull();
        int total = nullCoords.size();
        int success = 0;
        int failed = 0;

        for (DispatchRequest dispatch : nullCoords) {
            try {
                double[] coords = kakaoGeocodingService.geocode(dispatch.getSiteAddress());
                if (coords != null) {
                    dispatch.setLatitude(coords[0]);
                    dispatch.setLongitude(coords[1]);
                    dispatchRequestRepository.save(dispatch);
                    success++;
                } else {
                    failed++;
                }
                // Kakao API rate limit 대응
                Thread.sleep(50);
            } catch (Exception e) {
                failed++;
            }
        }

        Map<String, Object> result = Map.of(
                "total", total,
                "success", success,
                "failed", failed
        );
        return ResponseEntity.ok(ApiResponse.success("좌표 변환 완료", result));
    }
}
