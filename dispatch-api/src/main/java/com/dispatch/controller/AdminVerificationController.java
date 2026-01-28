package com.dispatch.controller;

import com.dispatch.dto.ApiResponse;
import com.dispatch.dto.verify.DriverVerificationSummary;
import com.dispatch.entity.DriverVerification;
import com.dispatch.repository.DriverVerificationRepository;
import com.dispatch.service.VerifyService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/verifications")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "관리자 - 서류 검증", description = "관리자용 기사 서류 검증 관리 API")
public class AdminVerificationController {

    private final VerifyService verifyService;
    private final DriverVerificationRepository driverVerificationRepository;

    @GetMapping("/drivers/{driverId}")
    @Operation(summary = "기사 서류 검증 요약 조회", description = "특정 기사의 서류 검증 현황을 조회합니다")
    public ResponseEntity<ApiResponse<DriverVerificationSummary>> getDriverVerificationSummary(
            @PathVariable Long driverId) {
        DriverVerificationSummary summary = verifyService.getVerificationSummary(driverId);
        return ResponseEntity.ok(ApiResponse.success(summary));
    }

    @GetMapping("/drivers/{driverId}/history")
    @Operation(summary = "기사 서류 검증 이력 조회", description = "특정 기사의 서류 검증 이력을 조회합니다")
    public ResponseEntity<ApiResponse<List<DriverVerification>>> getDriverVerificationHistory(
            @PathVariable Long driverId) {
        List<DriverVerification> history = driverVerificationRepository.findByDriverIdOrderByCreatedAtDesc(driverId);
        return ResponseEntity.ok(ApiResponse.success(history));
    }

    @PostMapping("/drivers/{driverId}/approve/{type}")
    @Operation(summary = "서류 수동 승인", description = "관리자가 특정 서류를 수동으로 승인합니다")
    public ResponseEntity<ApiResponse<Void>> approveVerification(
            @PathVariable Long driverId,
            @PathVariable String type,
            @RequestParam(required = false) String message) {
        verifyService.manualApprove(driverId, type, message);
        return ResponseEntity.ok(ApiResponse.success("승인 완료", null));
    }

    @PostMapping("/drivers/{driverId}/reject/{type}")
    @Operation(summary = "서류 수동 거절", description = "관리자가 특정 서류를 수동으로 거절합니다")
    public ResponseEntity<ApiResponse<Void>> rejectVerification(
            @PathVariable Long driverId,
            @PathVariable String type,
            @RequestParam(required = false) String message) {
        verifyService.manualReject(driverId, type, message);
        return ResponseEntity.ok(ApiResponse.success("거절 완료", null));
    }
}
