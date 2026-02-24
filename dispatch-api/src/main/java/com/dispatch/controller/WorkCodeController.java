package com.dispatch.controller;

import com.dispatch.dto.ApiResponse;
import com.dispatch.dto.workcode.WorkCodeCreateRequest;
import com.dispatch.dto.workcode.WorkCodeResponse;
import com.dispatch.security.CustomUserDetails;
import com.dispatch.service.WorkCodeService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/work-codes")
@RequiredArgsConstructor
@Tag(name = "작업 코드", description = "원청 작업 코드 관리 API")
public class WorkCodeController {

    private final WorkCodeService workCodeService;

    @PostMapping
    @PreAuthorize("hasRole('HEAD_OFFICE')")
    @Operation(summary = "작업 코드 생성", description = "원청이 작업 코드를 생성합니다")
    public ResponseEntity<ApiResponse<WorkCodeResponse>> createWorkCode(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestBody WorkCodeCreateRequest request) {

        WorkCodeResponse response = workCodeService.createWorkCode(userDetails.getUserId(), request);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success("작업 코드가 생성되었습니다", response));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('HEAD_OFFICE', 'ADMIN')")
    @Operation(summary = "작업 코드 목록", description = "내 원청의 작업 코드 목록을 조회합니다")
    public ResponseEntity<ApiResponse<List<WorkCodeResponse>>> getWorkCodes(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        List<WorkCodeResponse> response = workCodeService.getWorkCodes(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/lookup/{code}")
    @PreAuthorize("hasAnyRole('HEAD_OFFICE', 'ADMIN', 'COMPANY', 'STAFF')")
    @Operation(summary = "작업 코드 조회", description = "코드로 작업 코드 정보를 조회합니다 (설치 협력사 배차 등록 시 사용)")
    public ResponseEntity<ApiResponse<WorkCodeResponse>> lookupWorkCode(@PathVariable String code) {
        WorkCodeResponse response = workCodeService.getWorkCodeByCode(code);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('HEAD_OFFICE')")
    @Operation(summary = "작업 코드 삭제", description = "사용 가능한 작업 코드를 삭제합니다")
    public ResponseEntity<ApiResponse<Void>> deleteWorkCode(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id) {

        workCodeService.deleteWorkCode(userDetails.getUserId(), id);
        return ResponseEntity.ok(ApiResponse.success("작업 코드가 삭제되었습니다", null));
    }
}
