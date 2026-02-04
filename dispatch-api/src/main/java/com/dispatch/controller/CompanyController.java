package com.dispatch.controller;

import com.dispatch.dto.ApiResponse;
import com.dispatch.dto.company.CompanyRegisterRequest;
import com.dispatch.dto.company.CompanyResponse;
import com.dispatch.dto.statistics.CompanyStatistics;
import com.dispatch.dto.statistics.DriverSettlementStats;
import com.dispatch.dto.statistics.ScopedDriverStatistics;
import com.dispatch.dto.statistics.SettlementSummary;
import com.dispatch.entity.Company;
import com.dispatch.repository.CompanyRepository;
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
@Tag(name = "발주처", description = "발주처(업체) 관련 API")
public class CompanyController {

    private final CompanyService companyService;
    private final StatisticsService statisticsService;
    private final CompanyRepository companyRepository;

    @PostMapping("/register")
    @Operation(summary = "발주처 회원가입", description = "발주처(업체)가 직접 회원가입합니다")
    public ResponseEntity<ApiResponse<CompanyResponse>> register(
            @Valid @RequestBody CompanyRegisterRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        Long userId = userDetails != null ? userDetails.getUserId() : null;
        CompanyResponse response = companyService.register(request, userId);
        return ResponseEntity.ok(ApiResponse.success("회원가입이 완료되었습니다. 관리자 승인 후 이용 가능합니다.", response));
    }

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF')")
    @Operation(summary = "내 회사 정보 조회", description = "로그인한 사용자의 소속 회사 정보를 조회합니다")
    public ResponseEntity<ApiResponse<CompanyResponse>> getMyCompany(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        CompanyResponse response = companyService.getMyCompany(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/my/business-license")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF')")
    @Operation(summary = "사업자등록증 업로드", description = "사업자등록증 이미지를 업로드합니다")
    public ResponseEntity<ApiResponse<CompanyResponse>> uploadBusinessLicense(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam("file") MultipartFile file) {

        CompanyResponse myCompany = companyService.getMyCompany(userDetails.getUserId());
        CompanyResponse response = companyService.uploadBusinessLicense(myCompany.getId(), file);
        return ResponseEntity.ok(ApiResponse.success("사업자등록증이 업로드되었습니다", response));
    }

    @GetMapping("/statistics")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF')")
    @Operation(summary = "내 발주처 통계", description = "로그인한 사용자 소속 발주처의 통계를 조회합니다")
    public ResponseEntity<ApiResponse<CompanyStatistics>> getMyCompanyStatistics(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        CompanyStatistics stats = statisticsService.getMyCompanyStatistics(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(stats));
    }

    @GetMapping("/statistics/drivers")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF')")
    @Operation(summary = "이용 기사 통계",
               description = "내 발주처에서 이용한 기사들의 통계를 조회합니다. " +
                           "배차 건수는 내 발주처 기준으로 집계되며, " +
                           "평점/전체 완료율은 신뢰도 판단을 위해 전체 기준으로 표시됩니다.")
    public ResponseEntity<ApiResponse<List<ScopedDriverStatistics>>> getMyScopedDriverStatistics(
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        List<ScopedDriverStatistics> stats = statisticsService.getMyScopedDriverStatistics(userDetails.getUserId());
        return ResponseEntity.ok(ApiResponse.success(stats));
    }

    // ==================== 정산 통계 (기간 기반) ====================

    @GetMapping("/settlement/summary")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF')")
    @Operation(summary = "내 정산 요약", description = "기간별 내 발주처의 정산 요약을 조회합니다")
    public ResponseEntity<ApiResponse<SettlementSummary>> getMySettlementSummary(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam String startDate,
            @RequestParam String endDate) {

        Company company = companyRepository.findByEmployeesUserId(userDetails.getUserId())
                .orElseThrow(() -> new RuntimeException("소속 회사를 찾을 수 없습니다"));

        LocalDate start = LocalDate.parse(startDate);
        LocalDate end = LocalDate.parse(endDate);
        SettlementSummary summary = statisticsService.getSettlementSummary(start, end, company.getId());
        return ResponseEntity.ok(ApiResponse.success(summary));
    }

    @GetMapping("/settlement/drivers")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF')")
    @Operation(summary = "기사별 정산 통계",
               description = "기간별 내 발주처에서 이용한 기사들의 정산 통계를 조회합니다. " +
                           "금액은 내 발주처에서 지급해야 할 금액만 집계됩니다.")
    public ResponseEntity<ApiResponse<List<DriverSettlementStats>>> getMyDriverSettlementStats(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam String startDate,
            @RequestParam String endDate) {

        LocalDate start = LocalDate.parse(startDate);
        LocalDate end = LocalDate.parse(endDate);
        List<DriverSettlementStats> stats = statisticsService.getMyCompanyDriverSettlementStats(
                userDetails.getUserId(), start, end);
        return ResponseEntity.ok(ApiResponse.success(stats));
    }

    @GetMapping("/settlement/drivers/{driverId}")
    @PreAuthorize("hasAnyRole('COMPANY', 'STAFF')")
    @Operation(summary = "기사 정산 상세",
               description = "특정 기사의 기간별 정산 상세를 조회합니다 (내 발주처 작업만)")
    public ResponseEntity<ApiResponse<DriverSettlementStats>> getMyDriverSettlementDetail(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long driverId,
            @RequestParam String startDate,
            @RequestParam String endDate) {

        Company company = companyRepository.findByEmployeesUserId(userDetails.getUserId())
                .orElseThrow(() -> new RuntimeException("소속 회사를 찾을 수 없습니다"));

        LocalDate start = LocalDate.parse(startDate);
        LocalDate end = LocalDate.parse(endDate);
        DriverSettlementStats stats = statisticsService.getCompanyDriverSettlementDetail(
                company.getId(), driverId, start, end);
        return ResponseEntity.ok(ApiResponse.success(stats));
    }
}
