package com.dispatch.controller;

import com.dispatch.dto.ApiResponse;
import com.dispatch.dto.dispatch.DispatchCreateRequest;
import com.dispatch.dto.dispatch.DispatchResponse;
import com.dispatch.dto.dispatch.EtaResponse;
import com.dispatch.dto.dispatch.EtaUpdateRequest;
import com.dispatch.dto.dispatch.SignatureRequest;
import com.dispatch.dto.dispatch.CodeNumberUpdateRequest;
import com.dispatch.dto.dispatch.WorkDetailsUpdateRequest;
import com.dispatch.dto.dispatch.WorkReportResponse;
import com.dispatch.dto.driver.DriverResponse;
import com.dispatch.security.CustomUserDetails;
import com.dispatch.service.DispatchService;
import com.dispatch.service.DriverService;
import com.dispatch.service.SystemSettingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/dispatches")
@RequiredArgsConstructor
@Tag(name = "배차", description = "배차 등록 및 관리 API")
public class DispatchController {

    private final DispatchService dispatchService;
    private final DriverService driverService;
    private final SystemSettingService systemSettingService;

    // ========== 직원용 API ==========

    @PostMapping
    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN', 'COMPANY', 'HEAD_OFFICE', 'DRIVER')")
    @Operation(summary = "배차 등록", description = "새로운 배차를 등록합니다 (직원/관리자/설치 협력사/장비 공급사)")
    public ResponseEntity<ApiResponse<DispatchResponse>> createDispatch(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody DispatchCreateRequest request) {

        DispatchResponse response = dispatchService.createDispatch(userDetails.getUserId(), request);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success("배차가 등록되었습니다", response));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'HEAD_OFFICE')")
    @Operation(summary = "전체 배차 목록", description = "전체 배차 목록을 조회합니다 (관리자)")
    public ResponseEntity<ApiResponse<List<DispatchResponse>>> getAllDispatches() {
        List<DispatchResponse> dispatches = dispatchService.getAllDispatches();
        return ResponseEntity.ok(ApiResponse.success(dispatches));
    }

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN', 'COMPANY', 'HEAD_OFFICE')")
    @Operation(summary = "내가 등록한 배차 목록", description = "본인이 등록한 배차 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<DispatchResponse>>> getMyDispatches(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        List<DispatchResponse> dispatches = dispatchService.getMyDispatches(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(dispatches));
    }

    @GetMapping("/company/history")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF', 'HEAD_OFFICE')")
    @Operation(summary = "설치 협력사 배차 목록", description = "소속 설치 협력사의 배차 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<DispatchResponse>>> getCompanyDispatches(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        List<DispatchResponse> dispatches = dispatchService.getMyDispatches(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(dispatches));
    }

    // ========== 장비 공급사용 API ==========

    @GetMapping("/available")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "가용 배차 목록", description = "수락 가능한 배차 목록을 조회합니다 (장비 공급사)")
    public ResponseEntity<ApiResponse<List<DispatchResponse>>> getAvailableDispatches(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false, defaultValue = "50") Double radiusKm) {

        List<DispatchResponse> dispatches = dispatchService.getAvailableDispatches(
                userDetails.getUserId(), latitude, longitude, radiusKm);
        return ResponseEntity.ok(ApiResponse.success(dispatches));
    }

    @PostMapping("/{id}/accept")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "배차 수락", description = "배차를 수락합니다 (장비 공급사)")
    public ResponseEntity<ApiResponse<DispatchResponse>> acceptDispatch(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id) {

        DispatchResponse response = dispatchService.acceptDispatch(userDetails.getUserId(), id);
        return ResponseEntity.ok(ApiResponse.success("배차를 수락했습니다", response));
    }

    @PostMapping("/{id}/accept-as-supplier")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "장비업체 대리 수락", description = "MASTER가 소속 장비 공급사와 장비를 선택하여 배차를 대리 수락합니다")
    public ResponseEntity<ApiResponse<DispatchResponse>> acceptAsSupplier(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id,
            @RequestBody java.util.Map<String, Long> request) {

        Long equipmentId = request.get("equipmentId");
        Long executorId = request.get("executorId");
        if (equipmentId == null || executorId == null) {
            return ResponseEntity.badRequest().body(ApiResponse.error("equipmentId와 executorId를 입력해주세요"));
        }

        DispatchResponse response = dispatchService.acceptAsSupplier(
                userDetails.getUserId(), id, equipmentId, executorId);
        return ResponseEntity.ok(ApiResponse.success("배차를 수락했습니다", response));
    }

    @PostMapping("/{id}/depart")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "출발", description = "현장으로 출발 처리합니다 (장비 공급사)")
    public ResponseEntity<ApiResponse<DispatchResponse>> departForSite(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id) {

        DispatchResponse response = dispatchService.departForSite(userDetails.getUserId(), id);
        return ResponseEntity.ok(ApiResponse.success("출발 처리되었습니다", response));
    }

    @PostMapping("/{id}/arrive")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "현장 도착", description = "현장 도착 처리합니다 (장비 공급사)")
    public ResponseEntity<ApiResponse<DispatchResponse>> arriveAtSite(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id) {

        DispatchResponse response = dispatchService.arriveAtSite(userDetails.getUserId(), id);
        return ResponseEntity.ok(ApiResponse.success("도착 처리되었습니다", response));
    }

    @PostMapping("/{id}/start-work")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "작업 시작", description = "작업 시작 처리합니다 (장비 공급사)")
    public ResponseEntity<ApiResponse<DispatchResponse>> startWork(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id) {

        DispatchResponse response = dispatchService.startWork(userDetails.getUserId(), id);
        return ResponseEntity.ok(ApiResponse.success("작업이 시작되었습니다", response));
    }

    @PostMapping("/{id}/complete")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "작업 완료", description = "작업 완료 처리합니다 (장비 공급사)")
    public ResponseEntity<ApiResponse<DispatchResponse>> completeWork(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id) {

        DispatchResponse response = dispatchService.completeWork(userDetails.getUserId(), id);
        return ResponseEntity.ok(ApiResponse.success("작업이 완료되었습니다", response));
    }

    @PostMapping("/{id}/sign/driver")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "장비 공급사 서명", description = "작업 확인서에 장비 공급사 서명을 합니다")
    public ResponseEntity<ApiResponse<DispatchResponse>> signByDriver(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id,
            @Valid @RequestBody SignatureRequest request) {

        DispatchResponse response = dispatchService.signByDriver(userDetails.getUserId(), id, request);
        return ResponseEntity.ok(ApiResponse.success("서명이 완료되었습니다", response));
    }

    @PostMapping("/{id}/retrieve")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "장비 회수", description = "고소작업대 장비를 회수합니다 (설치 협력사 서명 완료 후)")
    public ResponseEntity<ApiResponse<DispatchResponse>> retrieveEquipment(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id) {

        DispatchResponse response = dispatchService.retrieveEquipment(userDetails.getUserId(), id);
        return ResponseEntity.ok(ApiResponse.success("장비 회수가 완료되었습니다", response));
    }

    @PostMapping("/{id}/sign/client")
    @Operation(summary = "고객 서명", description = "작업 확인서에 고객(현장 담당자) 서명을 합니다")
    public ResponseEntity<ApiResponse<DispatchResponse>> signByClient(
            @PathVariable Long id,
            @Valid @RequestBody SignatureRequest request) {

        DispatchResponse response = dispatchService.signByClient(id, request);
        return ResponseEntity.ok(ApiResponse.success("서명이 완료되었습니다. 작업이 최종 완료되었습니다.", response));
    }

    // ========== 공통 API ==========

    @GetMapping("/by-work-code/{workCodeId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'HEAD_OFFICE', 'COMPANY', 'STAFF')")
    @Operation(summary = "작업 코드로 배차 조회", description = "작업 코드 ID로 연결된 배차를 조회합니다")
    public ResponseEntity<ApiResponse<DispatchResponse>> getDispatchByWorkCode(@PathVariable Long workCodeId) {
        DispatchResponse response = dispatchService.getDispatchByWorkCodeId(workCodeId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{id}")
    @Operation(summary = "배차 상세 조회", description = "배차 상세 정보를 조회합니다")
    public ResponseEntity<ApiResponse<DispatchResponse>> getDispatchDetail(@PathVariable Long id) {
        DispatchResponse response = dispatchService.getDispatchDetail(id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/driver/history")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "장비 공급사 배차 이력", description = "장비 공급사의 배차 이력을 조회합니다")
    public ResponseEntity<ApiResponse<List<DispatchResponse>>> getDriverDispatches(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        List<DispatchResponse> dispatches = dispatchService.getDriverDispatches(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(dispatches));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN', 'COMPANY', 'HEAD_OFFICE')")
    @Operation(summary = "배차 취소", description = "배차를 취소합니다")
    public ResponseEntity<ApiResponse<DispatchResponse>> cancelDispatch(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id) {

        DispatchResponse response = dispatchService.cancelDispatch(userDetails.getUserId(), id);
        return ResponseEntity.ok(ApiResponse.success("배차가 취소되었습니다", response));
    }

    // ========== ETA (도착 예정 시간) API ==========

    @PostMapping("/{id}/eta")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "ETA 업데이트", description = "장비 공급사 현재 위치를 전송하고 도착 예정 시간을 갱신합니다")
    public ResponseEntity<ApiResponse<EtaResponse>> updateEta(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id,
            @Valid @RequestBody EtaUpdateRequest request) {

        EtaResponse response = dispatchService.updateDriverLocationAndEta(userDetails.getUserId(), id, request);
        return ResponseEntity.ok(ApiResponse.success("ETA가 업데이트되었습니다", response));
    }

    @GetMapping("/{id}/eta")
    @Operation(summary = "ETA 조회", description = "배차의 도착 예정 시간을 조회합니다")
    public ResponseEntity<ApiResponse<EtaResponse>> getEta(@PathVariable Long id) {
        EtaResponse response = dispatchService.getEta(id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/{id}/eta/request")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF', 'ADMIN', 'HEAD_OFFICE')")
    @Operation(summary = "장비 공급사 위치 요청", description = "장비 공급사에게 현재 위치 전송을 요청합니다 (FCM)")
    public ResponseEntity<ApiResponse<Void>> requestEta(@PathVariable Long id) {
        dispatchService.requestDriverLocation(id);
        return ResponseEntity.ok(ApiResponse.success("위치 요청을 전송했습니다", null));
    }

    // ========== 설치 협력사 서명/확인 API ==========

    @PostMapping("/{id}/sign/company")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF', 'ADMIN', 'HEAD_OFFICE')")
    @Operation(summary = "설치 협력사 최종 서명", description = "작업 완료 후 설치 협력사가 최종 서명합니다. 서명 시 PDF가 자동 생성됩니다.")
    public ResponseEntity<ApiResponse<DispatchResponse>> signByCompany(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id,
            @Valid @RequestBody SignatureRequest request) {

        DispatchResponse response = dispatchService.signByCompany(userDetails.getUserId(), id, request);
        return ResponseEntity.ok(ApiResponse.success("서명이 완료되었습니다. 작업 확인서가 생성되었습니다.", response));
    }

    @PutMapping("/{id}/work-details")
    @PreAuthorize("hasAnyRole('DRIVER', 'COMPANY', 'STAFF', 'ADMIN', 'HEAD_OFFICE')")
    @Operation(summary = "작업 내용 수정", description = "서명 전 작업 내용(금액, 메모)을 수정합니다")
    public ResponseEntity<ApiResponse<DispatchResponse>> updateWorkDetails(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id,
            @RequestBody WorkDetailsUpdateRequest request) {

        DispatchResponse response = dispatchService.updateWorkDetails(userDetails.getUserId(), id, request);
        return ResponseEntity.ok(ApiResponse.success("작업 내용이 수정되었습니다", response));
    }

    @PatchMapping("/{id}/code-number")
    @PreAuthorize("hasAnyRole('STAFF', 'COMPANY', 'ADMIN', 'HEAD_OFFICE')")
    @Operation(summary = "공사 관리 번호 수정", description = "배차의 공사 관리 번호를 추가/수정합니다")
    public ResponseEntity<ApiResponse<DispatchResponse>> updateCodeNumber(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id,
            @RequestBody CodeNumberUpdateRequest request) {

        DispatchResponse response = dispatchService.updateCodeNumber(userDetails.getUserId(), id, request);
        return ResponseEntity.ok(ApiResponse.success("공사 관리 번호가 수정되었습니다", response));
    }

    @GetMapping("/alert-minutes")
    @Operation(summary = "배차 미처리 경고 시간 조회", description = "배차 미처리 경고 표시 기준 시간(분)을 조회합니다")
    public ResponseEntity<ApiResponse<Integer>> getAlertMinutes() {
        int minutes = systemSettingService.getSettingIntValue("dispatch_alert_minutes", 30);
        return ResponseEntity.ok(ApiResponse.success(minutes));
    }

    @GetMapping("/last-changed")
    @Operation(summary = "배차 최종 변경 시각 조회", description = "경량 폴링용 - 최종 수정 시각, 총 건수, 미처리 건수를 반환합니다")
    public ResponseEntity<ApiResponse<java.util.Map<String, Object>>> getLastChanged() {
        java.time.LocalDateTime lastUpdated = dispatchService.getLastUpdated();
        long totalCount = dispatchService.getTotalCount();
        int alertMinutes = systemSettingService.getSettingIntValue("dispatch_alert_minutes", 30);
        long overdueCount = dispatchService.getOverdueCount(alertMinutes);
        java.util.Map<String, Object> result = java.util.Map.of(
                "lastUpdated", lastUpdated != null ? lastUpdated.toString() : "",
                "totalCount", totalCount,
                "overdueCount", overdueCount
        );
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    // ========== 장비 공급사 목록 (지정배차용) ==========

    @GetMapping("/approved-drivers")
    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN', 'COMPANY', 'HEAD_OFFICE')")
    @Operation(summary = "승인된 장비 공급사 목록", description = "지정배차를 위한 승인된 장비 공급사 목록을 조회합니다 (자주 작업한 장비 공급사 우선)")
    public ResponseEntity<ApiResponse<List<DriverResponse>>> getApprovedDrivers(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        Long companyId = userDetails.getUser().getCompany() != null
                ? userDetails.getUser().getCompany().getId() : null;
        List<DriverResponse> drivers = driverService.getApprovedDriversForCompany(companyId);
        return ResponseEntity.ok(ApiResponse.success(drivers));
    }

    // ========== 현장 사진 API ==========

    @PostMapping(value = "/{id}/photos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('DRIVER', 'COMPANY', 'STAFF', 'ADMIN', 'HEAD_OFFICE')")
    @Operation(summary = "현장 사진 업로드", description = "현장 사진을 업로드합니다 (최대 5장)")
    public ResponseEntity<ApiResponse<DispatchResponse>> uploadWorkPhoto(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file) {

        DispatchResponse response = dispatchService.uploadWorkPhoto(userDetails.getUserId(), id, file);
        return ResponseEntity.ok(ApiResponse.success("사진이 업로드되었습니다", response));
    }

    @DeleteMapping("/{id}/photos")
    @PreAuthorize("hasAnyRole('DRIVER', 'COMPANY', 'STAFF', 'ADMIN', 'HEAD_OFFICE')")
    @Operation(summary = "현장 사진 삭제", description = "현장 사진을 삭제합니다")
    public ResponseEntity<ApiResponse<DispatchResponse>> deleteWorkPhoto(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id,
            @RequestParam("photoUrl") String photoUrl) {

        DispatchResponse response = dispatchService.deleteWorkPhoto(userDetails.getUserId(), id, photoUrl);
        return ResponseEntity.ok(ApiResponse.success("사진이 삭제되었습니다", response));
    }

    // ========== 작업 확인서 API ==========

    @GetMapping("/{id}/work-report")
    @Operation(summary = "작업 확인서 조회", description = "작업 확인서 상세 정보를 조회합니다")
    public ResponseEntity<ApiResponse<WorkReportResponse>> getWorkReport(@PathVariable Long id) {
        WorkReportResponse response = dispatchService.getWorkReport(id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/company/work-reports")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF', 'HEAD_OFFICE')")
    @Operation(summary = "설치 협력사 작업 확인서 목록", description = "설치 협력사의 완료된 작업 확인서 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<WorkReportResponse>>> getCompanyWorkReports(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        List<WorkReportResponse> reports = dispatchService.getCompanyCompletedDispatches(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(reports));
    }
}
