package com.dispatch.controller;

import com.dispatch.dto.ApiResponse;
import com.dispatch.dto.company.CompanyRegisterRequest;
import com.dispatch.dto.company.CompanyResponse;
import com.dispatch.dto.statistics.CompanyStatistics;
import com.dispatch.dto.statistics.DriverSettlementStats;
import com.dispatch.dto.statistics.SettlementSummary;
import com.dispatch.entity.User;
import com.dispatch.repository.UserRepository;
import com.dispatch.security.CustomUserDetails;
import com.dispatch.service.CompanyService;
import com.dispatch.service.StatisticsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/companies")
@RequiredArgsConstructor
@Tag(name = "설치 협력사", description = "설치 협력사(업체) 관련 API")
public class CompanyController {

    private final CompanyService companyService;
    private final StatisticsService statisticsService;
    private final UserRepository userRepository;

    @PostMapping("/register")
    @Operation(summary = "설치 협력사 회원가입", description = "설치 협력사(업체)가 직접 회원가입합니다")
    public ResponseEntity<ApiResponse<CompanyResponse>> register(
            @Valid @RequestBody CompanyRegisterRequest request) {

        CompanyResponse response = companyService.register(request);
        return ResponseEntity.ok(ApiResponse.success("회원가입이 완료되었습니다. 관리자 승인 후 이용 가능합니다.", response));
    }

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF', 'HEAD_OFFICE')")
    @Operation(summary = "내 회사 정보 조회", description = "로그인한 사용자의 소속 회사 정보를 조회합니다")
    public ResponseEntity<ApiResponse<CompanyResponse>> getMyCompany(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        CompanyResponse response = companyService.getMyCompany(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/my/business-license")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF', 'HEAD_OFFICE')")
    @Operation(summary = "사업자등록증 업로드", description = "사업자등록증 이미지를 업로드합니다")
    public ResponseEntity<ApiResponse<CompanyResponse>> uploadBusinessLicense(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam("file") MultipartFile file) {

        CompanyResponse myCompany = companyService.getMyCompany(userDetails.getUserId());
        CompanyResponse response = companyService.uploadBusinessLicense(myCompany.getId(), file);
        return ResponseEntity.ok(ApiResponse.success("사업자등록증이 업로드되었습니다", response));
    }

    @GetMapping("/statistics")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF', 'HEAD_OFFICE')")
    @Operation(summary = "내 설치 협력사 통계", description = "로그인한 사용자 소속 설치 협력사의 통계를 조회합니다")
    public ResponseEntity<ApiResponse<CompanyStatistics>> getMyCompanyStatistics(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        CompanyStatistics stats = statisticsService.getMyCompanyStatistics(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(stats));
    }

    // ==================== 정산 통계 ====================

    @GetMapping("/settlement/summary")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF', 'HEAD_OFFICE')")
    @Operation(summary = "내 설치 협력사 정산 요약", description = "로그인한 사용자 소속 설치 협력사의 정산 요약을 조회합니다")
    public ResponseEntity<ApiResponse<SettlementSummary>> getMySettlementSummary(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam String startDate,
            @RequestParam String endDate) {

        User user = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> new RuntimeException("사용자를 찾을 수 없습니다"));
        Long companyId = user.getCompany() != null ? user.getCompany().getId() : null;
        if (companyId == null) {
            throw new RuntimeException("소속 회사가 없습니다");
        }

        SettlementSummary summary = statisticsService.getMySettlementSummary(
                LocalDate.parse(startDate), LocalDate.parse(endDate), companyId);
        return ResponseEntity.ok(ApiResponse.success(summary));
    }

    @GetMapping("/settlement/drivers")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF', 'HEAD_OFFICE')")
    @Operation(summary = "내 설치 협력사 장비 공급사별 정산 통계", description = "로그인한 사용자 소속 설치 협력사의 장비 공급사별 정산 통계를 조회합니다")
    public ResponseEntity<ApiResponse<List<DriverSettlementStats>>> getMyDriverSettlementStats(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam String startDate,
            @RequestParam String endDate) {

        User user = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> new RuntimeException("사용자를 찾을 수 없습니다"));
        Long companyId = user.getCompany() != null ? user.getCompany().getId() : null;
        if (companyId == null) {
            throw new RuntimeException("소속 회사가 없습니다");
        }

        List<DriverSettlementStats> stats = statisticsService.getMyDriverSettlementStats(
                LocalDate.parse(startDate), LocalDate.parse(endDate), companyId);
        return ResponseEntity.ok(ApiResponse.success(stats));
    }

    @GetMapping("/settlement/drivers/{driverId}")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF', 'HEAD_OFFICE')")
    @Operation(summary = "내 설치 협력사 장비 공급사 정산 상세", description = "로그인한 사용자 소속 설치 협력사의 특정 장비 공급사 정산 상세를 조회합니다")
    public ResponseEntity<ApiResponse<DriverSettlementStats>> getMyDriverSettlementDetail(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long driverId,
            @RequestParam String startDate,
            @RequestParam String endDate) {

        User user = userRepository.findById(userDetails.getUserId())
                .orElseThrow(() -> new RuntimeException("사용자를 찾을 수 없습니다"));
        Long companyId = user.getCompany() != null ? user.getCompany().getId() : null;
        if (companyId == null) {
            throw new RuntimeException("소속 회사가 없습니다");
        }

        DriverSettlementStats stats = statisticsService.getMyDriverSettlementDetail(
                driverId, LocalDate.parse(startDate), LocalDate.parse(endDate), companyId);
        return ResponseEntity.ok(ApiResponse.success(stats));
    }
}
