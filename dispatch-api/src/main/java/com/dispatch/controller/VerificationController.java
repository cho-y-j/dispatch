package com.dispatch.controller;

import com.dispatch.dto.ApiResponse;
import com.dispatch.dto.verify.DriverVerificationResponse;
import com.dispatch.dto.verify.DriverVerificationSummary;
import com.dispatch.dto.verify.OcrExtractResponse;
import com.dispatch.dto.verify.VerificationSubmitRequest;
import com.dispatch.entity.Driver;
import com.dispatch.entity.User;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.CompanyRepository;
import com.dispatch.repository.DriverRepository;
import com.dispatch.security.CustomUserDetails;
import com.dispatch.service.VerifyService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/admin/verifications")
@RequiredArgsConstructor
@Tag(name = "검증 관리", description = "관리자/설치 협력사 검증 관리 API")
public class VerificationController {

    private final VerifyService verifyService;
    private final DriverRepository driverRepository;
    private final CompanyRepository companyRepository;

    @PostMapping(value = "/drivers/{driverId}/extract/{type}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY', 'HEAD_OFFICE')")
    @Operation(summary = "장비 공급사 서류 OCR 추출", description = "장비 공급사 서류 이미지를 업로드하여 OCR 추출합니다")
    public ResponseEntity<ApiResponse<OcrExtractResponse>> extractForDriver(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long driverId,
            @PathVariable String type,
            @RequestParam("image") MultipartFile image) {

        validateAccess(userDetails, driverId);

        OcrExtractResponse response = verifyService.extractFromImage(type, image);
        return ResponseEntity.ok(ApiResponse.success("OCR 추출 완료", response));
    }

    @PostMapping("/drivers/{driverId}/verify/{type}")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY', 'HEAD_OFFICE')")
    @Operation(summary = "장비 공급사 검증 제출", description = "수정된 데이터로 장비 공급사 검증을 요청합니다")
    public ResponseEntity<ApiResponse<DriverVerificationResponse>> verifyForDriver(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long driverId,
            @PathVariable String type,
            @Valid @RequestBody VerificationSubmitRequest request) {

        validateAccess(userDetails, driverId);

        DriverVerificationResponse response = verifyService.verifyWithData(
                driverId, type, request, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("검증이 완료되었습니다", response));
    }

    @GetMapping("/drivers")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY', 'HEAD_OFFICE')")
    @Operation(summary = "전체 장비 공급사 검증 요약", description = "전체 장비 공급사의 검증 상태 요약을 조회합니다")
    public ResponseEntity<ApiResponse<List<DriverVerificationSummary>>> getAllSummaries(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        List<DriverVerificationSummary> response = verifyService.getAllDriverVerificationSummaries();
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/drivers/{driverId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY', 'HEAD_OFFICE')")
    @Operation(summary = "장비 공급사 검증 상세", description = "특정 장비 공급사의 검증 요약을 조회합니다")
    public ResponseEntity<ApiResponse<DriverVerificationSummary>> getDriverSummary(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long driverId) {

        validateAccess(userDetails, driverId);

        DriverVerificationSummary response = verifyService.getVerificationSummary(driverId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/drivers/{driverId}/history")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY', 'HEAD_OFFICE')")
    @Operation(summary = "장비 공급사 검증 이력", description = "특정 장비 공급사의 검증 이력을 조회합니다")
    public ResponseEntity<ApiResponse<List<DriverVerificationResponse>>> getDriverHistory(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long driverId) {

        validateAccess(userDetails, driverId);

        List<DriverVerificationResponse> response = verifyService.getVerificationHistory(driverId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/drivers/{driverId}/approve/{type}")
    @PreAuthorize("hasAnyRole('ADMIN', 'HEAD_OFFICE')")
    @Operation(summary = "서류 수동 승인", description = "관리자가 특정 서류를 수동으로 승인합니다")
    public ResponseEntity<ApiResponse<Void>> approveVerification(
            @PathVariable Long driverId,
            @PathVariable String type,
            @RequestParam(required = false) String message) {
        verifyService.manualApprove(driverId, type, message);
        return ResponseEntity.ok(ApiResponse.success("승인 완료", null));
    }

    @PostMapping("/drivers/{driverId}/reject/{type}")
    @PreAuthorize("hasAnyRole('ADMIN', 'HEAD_OFFICE')")
    @Operation(summary = "서류 수동 거절", description = "관리자가 특정 서류를 수동으로 거절합니다")
    public ResponseEntity<ApiResponse<Void>> rejectVerification(
            @PathVariable Long driverId,
            @PathVariable String type,
            @RequestParam(required = false) String message) {
        verifyService.manualReject(driverId, type, message);
        return ResponseEntity.ok(ApiResponse.success("거절 완료", null));
    }

    // ===== Admin 서류 직접 업로드 =====

    @PostMapping(value = "/drivers/{driverId}/upload/{type}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'HEAD_OFFICE')")
    @Operation(summary = "기사 서류 직접 업로드", description = "관리자가 기사 서류를 직접 업로드하고 자동 승인합니다")
    public ResponseEntity<ApiResponse<DriverVerificationResponse>> adminUploadDriverDocument(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long driverId,
            @PathVariable String type,
            @RequestParam("file") MultipartFile file) {

        DriverVerificationResponse response = verifyService.adminUploadDocument(
                driverId, type, file, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("서류가 등록되었습니다 (자동 승인)", response));
    }

    @PostMapping(value = "/drivers/{driverId}/equipment/{equipmentId}/upload/{type}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'HEAD_OFFICE')")
    @Operation(summary = "장비 서류 직접 업로드", description = "관리자가 장비 서류를 직접 업로드하고 자동 승인합니다")
    public ResponseEntity<ApiResponse<DriverVerificationResponse>> adminUploadEquipmentDocument(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long driverId,
            @PathVariable Long equipmentId,
            @PathVariable String type,
            @RequestParam("file") MultipartFile file) {

        DriverVerificationResponse response = verifyService.adminUploadEquipmentDocument(
                driverId, equipmentId, type, file, userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success("장비 서류가 등록되었습니다 (자동 승인)", response));
    }

    private void validateAccess(CustomUserDetails userDetails, Long driverId) {
        // ADMIN/HEAD_OFFICE는 모든 장비 공급사에 접근 가능
        if (userDetails.getRole() == User.UserRole.ADMIN || userDetails.getRole() == User.UserRole.HEAD_OFFICE) {
            return;
        }

        // COMPANY는 소속 장비 공급사만 접근 가능
        if (userDetails.getRole() == User.UserRole.COMPANY) {
            Driver driver = driverRepository.findById(driverId)
                    .orElseThrow(() -> CustomException.notFound("장비 공급사를 찾을 수 없습니다"));

            // 설치 협력사 사용자의 회사와 장비 공급사가 연결된 배차 이력이 있는지 확인
            // 현재 구조에서는 장비 공급사가 회사에 직접 소속되지 않으므로,
            // COMPANY 역할은 모든 장비 공급사에 접근 가능하도록 허용 (비즈니스 로직에 따라 조정 가능)
            return;
        }

        throw CustomException.forbidden("접근 권한이 없습니다");
    }
}
