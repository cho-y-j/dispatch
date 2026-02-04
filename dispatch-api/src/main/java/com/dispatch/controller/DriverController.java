package com.dispatch.controller;

import com.dispatch.dto.ApiResponse;
import com.dispatch.dto.driver.DriverPreferenceRequest;
import com.dispatch.dto.driver.DriverPreferenceResponse;
import com.dispatch.dto.driver.DriverRegisterRequest;
import com.dispatch.dto.driver.DriverResponse;
import com.dispatch.dto.driver.DriverSearchResponse;
import com.dispatch.dto.driver.LocationUpdateRequest;
import com.dispatch.dto.statistics.DriverStatistics;
import com.dispatch.dto.verify.DriverVerificationResponse;
import com.dispatch.dto.verify.DriverVerificationSummary;
import com.dispatch.dto.verify.OcrExtractResponse;
import com.dispatch.dto.verify.VerificationSubmitRequest;
import com.dispatch.entity.Driver;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.DriverRepository;
import com.dispatch.security.CustomUserDetails;
import com.dispatch.service.DriverPreferenceService;
import com.dispatch.service.DriverService;
import com.dispatch.service.StatisticsService;
import com.dispatch.service.VerifyService;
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
@RequestMapping("/api/drivers")
@RequiredArgsConstructor
@Tag(name = "기사", description = "기사 등록 및 관리 API")
public class DriverController {

    private final DriverService driverService;
    private final DriverPreferenceService preferenceService;
    private final StatisticsService statisticsService;
    private final VerifyService verifyService;
    private final DriverRepository driverRepository;

    @PostMapping("/register")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "기사 등록", description = "기사 정보와 장비를 등록합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> register(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody DriverRegisterRequest request) {

        DriverResponse response = driverService.register(userDetails.getUserId(), request);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success("기사 등록이 완료되었습니다", response));
    }

    @PostMapping(value = "/documents/business-registration", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "사업자등록증 업로드", description = "사업자등록증 이미지를 업로드합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> uploadBusinessRegistration(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam("file") MultipartFile file) {

        DriverResponse response = driverService.uploadBusinessRegistration(userDetails.getUserId(), file);
        return ResponseEntity.ok(ApiResponse.success("사업자등록증이 업로드되었습니다", response));
    }

    @PostMapping(value = "/documents/driver-license", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "운전면허증 업로드", description = "운전면허증 이미지를 업로드합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> uploadDriverLicense(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam("file") MultipartFile file) {

        DriverResponse response = driverService.uploadDriverLicense(userDetails.getUserId(), file);
        return ResponseEntity.ok(ApiResponse.success("운전면허증이 업로드되었습니다", response));
    }

    @GetMapping("/profile")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "내 프로필 조회", description = "기사 본인의 프로필을 조회합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> getProfile(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        DriverResponse response = driverService.getProfile(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/available")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF', 'ADMIN')")
    @Operation(summary = "배차 가능한 기사 목록", description = "지정 배차를 위한 승인된 기사 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<DriverResponse>>> getAvailableDrivers() {
        List<DriverResponse> drivers = driverService.getApprovedDrivers();
        return ResponseEntity.ok(ApiResponse.success(drivers));
    }

    @GetMapping("/search")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF', 'ADMIN')")
    @Operation(summary = "기사 검색", description = "지정 배차를 위해 기사를 검색합니다 (사업자명, 이름, 전화번호, 이메일)")
    public ResponseEntity<ApiResponse<List<DriverSearchResponse>>> searchDrivers(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam String keyword) {

        // 발주처 ID 조회
        Long companyId = null;
        if (userDetails.getUser().getCompany() != null) {
            companyId = userDetails.getUser().getCompany().getId();
        }

        List<DriverSearchResponse> drivers = driverService.searchDrivers(keyword, companyId);
        return ResponseEntity.ok(ApiResponse.success(drivers));
    }

    @PutMapping("/location")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "위치 업데이트", description = "기사의 현재 위치를 업데이트합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> updateLocation(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody LocationUpdateRequest request) {

        DriverResponse response = driverService.updateLocation(userDetails.getUserId(), request);
        return ResponseEntity.ok(ApiResponse.success("위치가 업데이트되었습니다", response));
    }

    @PutMapping("/active")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "활동 상태 변경", description = "기사의 활동 상태를 변경합니다")
    public ResponseEntity<ApiResponse<DriverResponse>> setActive(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam boolean active) {

        DriverResponse response = driverService.setActive(userDetails.getUserId(), active);
        String message = active ? "활동 상태로 변경되었습니다" : "비활동 상태로 변경되었습니다";
        return ResponseEntity.ok(ApiResponse.success(message, response));
    }

    @GetMapping("/statistics")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "내 통계", description = "기사 본인의 통계를 조회합니다")
    public ResponseEntity<ApiResponse<DriverStatistics>> getMyStatistics(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        DriverStatistics statistics = statisticsService.getMyDriverStatistics(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(statistics));
    }

    // ========== 배차 선호 설정 API ==========

    @GetMapping("/preferences")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "내 배차 선호 설정 조회", description = "기사 본인의 배차 필터 및 알림 설정을 조회합니다")
    public ResponseEntity<ApiResponse<DriverPreferenceResponse>> getPreferences(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        DriverPreferenceResponse response = preferenceService.getPreference(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PutMapping("/preferences")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "내 배차 선호 설정 변경", description = "기사 본인의 배차 필터 및 알림 설정을 변경합니다")
    public ResponseEntity<ApiResponse<DriverPreferenceResponse>> updatePreferences(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody DriverPreferenceRequest request) {

        DriverPreferenceResponse response = preferenceService.updatePreference(userDetails.getUserId(), request);
        return ResponseEntity.ok(ApiResponse.success("설정이 저장되었습니다", response));
    }

    // ========== 검증 API (기사 본인) ==========

    @PostMapping(value = "/verifications/extract/{type}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "OCR 추출", description = "서류 이미지를 업로드하여 OCR 추출합니다")
    public ResponseEntity<ApiResponse<OcrExtractResponse>> extractFromImage(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String type,
            @RequestParam("image") MultipartFile image) {

        OcrExtractResponse response = verifyService.extractFromImage(type, image);
        return ResponseEntity.ok(ApiResponse.success("OCR 추출 완료", response));
    }

    @PostMapping("/verifications/verify/{type}")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "검증 제출", description = "수정된 데이터로 검증을 요청합니다")
    public ResponseEntity<ApiResponse<DriverVerificationResponse>> verifyDocument(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable String type,
            @Valid @RequestBody VerificationSubmitRequest request) {

        Driver driver = driverRepository.findByUserId(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        DriverVerificationResponse response = verifyService.verifyWithData(
                driver.getId(), type, request, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("검증이 완료되었습니다", response));
    }

    @GetMapping("/verifications")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "내 검증 이력", description = "기사 본인의 검증 이력을 조회합니다")
    public ResponseEntity<ApiResponse<List<DriverVerificationResponse>>> getMyVerifications(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        Driver driver = driverRepository.findByUserId(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        List<DriverVerificationResponse> response = verifyService.getVerificationHistory(driver.getId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/verifications/summary")
    @PreAuthorize("hasRole('DRIVER')")
    @Operation(summary = "내 검증 요약", description = "기사 본인의 검증 요약을 조회합니다")
    public ResponseEntity<ApiResponse<DriverVerificationSummary>> getMyVerificationSummary(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        Driver driver = driverRepository.findByUserId(userDetails.getUserId())
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        DriverVerificationSummary response = verifyService.getVerificationSummary(driver.getId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
