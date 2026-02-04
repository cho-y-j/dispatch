package com.dispatch.service;

import com.dispatch.dto.statistics.CompanyStatistics;
import com.dispatch.dto.statistics.DashboardStatistics;
import com.dispatch.dto.statistics.DriverSettlementStats;
import com.dispatch.dto.statistics.DriverStatistics;
import com.dispatch.dto.statistics.ScopedDriverStatistics;
import com.dispatch.dto.statistics.SettlementSummary;
import com.dispatch.entity.*;
import com.dispatch.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class StatisticsService {

    private final DispatchRequestRepository dispatchRequestRepository;
    private final DispatchMatchRepository dispatchMatchRepository;
    private final DriverRepository driverRepository;
    private final CompanyRepository companyRepository;

    /**
     * 대시보드 통계
     */
    @Transactional(readOnly = true)
    public DashboardStatistics getDashboardStatistics() {
        List<DispatchRequest> allDispatches = dispatchRequestRepository.findAll();
        List<Driver> allDrivers = driverRepository.findAll();
        List<Company> allCompanies = companyRepository.findAll();

        LocalDate today = LocalDate.now();
        LocalDateTime todayStart = today.atStartOfDay();
        LocalDateTime todayEnd = today.plusDays(1).atStartOfDay();

        // 금일 배차
        List<DispatchRequest> todayDispatches = allDispatches.stream()
                .filter(d -> d.getCreatedAt().isAfter(todayStart) && d.getCreatedAt().isBefore(todayEnd))
                .toList();

        long todayCompleted = todayDispatches.stream()
                .filter(d -> d.getStatus() == DispatchRequest.DispatchStatus.COMPLETED)
                .count();

        long todayCancelled = todayDispatches.stream()
                .filter(d -> d.getStatus() == DispatchRequest.DispatchStatus.CANCELLED)
                .count();

        // 상태별 배차
        Map<String, Long> byStatus = allDispatches.stream()
                .collect(Collectors.groupingBy(
                        d -> d.getStatus().name(),
                        Collectors.counting()
                ));

        // 최근 7일 통계
        List<DashboardStatistics.DailyStats> dailyStats = new ArrayList<>();
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("MM-dd");

        for (int i = 6; i >= 0; i--) {
            LocalDate date = today.minusDays(i);
            LocalDateTime dayStart = date.atStartOfDay();
            LocalDateTime dayEnd = date.plusDays(1).atStartOfDay();

            List<DispatchRequest> dayDispatches = allDispatches.stream()
                    .filter(d -> d.getCreatedAt().isAfter(dayStart) && d.getCreatedAt().isBefore(dayEnd))
                    .toList();

            dailyStats.add(DashboardStatistics.DailyStats.builder()
                    .date(date.format(formatter))
                    .dispatches((long) dayDispatches.size())
                    .completed(dayDispatches.stream()
                            .filter(d -> d.getStatus() == DispatchRequest.DispatchStatus.COMPLETED)
                            .count())
                    .cancelled(dayDispatches.stream()
                            .filter(d -> d.getStatus() == DispatchRequest.DispatchStatus.CANCELLED)
                            .count())
                    .build());
        }

        // 승인 대기
        long pendingDrivers = allDrivers.stream()
                .filter(d -> d.getVerificationStatus() == Driver.VerificationStatus.PENDING ||
                        d.getVerificationStatus() == Driver.VerificationStatus.VERIFYING)
                .count();

        long pendingCompanies = allCompanies.stream()
                .filter(c -> c.getStatus() == Company.CompanyStatus.PENDING)
                .count();

        // 완료율
        long totalCompleted = allDispatches.stream()
                .filter(d -> d.getStatus() == DispatchRequest.DispatchStatus.COMPLETED)
                .count();
        double completionRate = allDispatches.isEmpty() ? 0 :
                (double) totalCompleted / allDispatches.size() * 100;

        return DashboardStatistics.builder()
                .totalDispatches((long) allDispatches.size())
                .totalDrivers((long) allDrivers.size())
                .totalCompanies((long) allCompanies.size())
                .todayDispatches((long) todayDispatches.size())
                .todayCompleted(todayCompleted)
                .todayCancelled(todayCancelled)
                .dispatchesByStatus(byStatus)
                .dailyStats(dailyStats)
                .pendingDrivers(pendingDrivers)
                .pendingCompanies(pendingCompanies)
                .completionRate(Math.round(completionRate * 100.0) / 100.0)
                .build();
    }

    /**
     * 기사별 통계
     */
    @Transactional(readOnly = true)
    public List<DriverStatistics> getDriverStatistics() {
        return driverRepository.findAll().stream()
                .map(this::buildDriverStatistics)
                .toList();
    }

    /**
     * 특정 기사 통계
     */
    @Transactional(readOnly = true)
    public DriverStatistics getDriverStatistics(Long driverId) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> new RuntimeException("기사를 찾을 수 없습니다"));
        return buildDriverStatistics(driver);
    }

    /**
     * 기사 본인 통계 (userId로 조회)
     */
    @Transactional(readOnly = true)
    public DriverStatistics getMyDriverStatistics(Long userId) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> new RuntimeException("기사 정보를 찾을 수 없습니다"));
        return buildDriverStatistics(driver);
    }

    /**
     * 발주처별 통계
     */
    @Transactional(readOnly = true)
    public List<CompanyStatistics> getCompanyStatistics() {
        return companyRepository.findAll().stream()
                .map(this::buildCompanyStatistics)
                .toList();
    }

    /**
     * 특정 발주처 통계
     */
    @Transactional(readOnly = true)
    public CompanyStatistics getCompanyStatistics(Long companyId) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> new RuntimeException("발주처를 찾을 수 없습니다"));
        return buildCompanyStatistics(company);
    }

    /**
     * 내 발주처 통계 (userId로 조회)
     */
    @Transactional(readOnly = true)
    public CompanyStatistics getMyCompanyStatistics(Long userId) {
        Company company = companyRepository.findByEmployeesUserId(userId)
                .orElseThrow(() -> new RuntimeException("소속 회사를 찾을 수 없습니다"));
        return buildCompanyStatistics(company);
    }

    /**
     * 발주처용 스코핑된 기사 통계 목록
     * - 해당 발주처에서 배차한 적 있는 기사들만 조회
     * - 각 기사의 통계는 해당 발주처 배차 건만 집계
     * - 단, 평점/전체 완료율은 신뢰도 판단을 위해 전체 기준 표시
     */
    @Transactional(readOnly = true)
    public List<ScopedDriverStatistics> getScopedDriverStatisticsForCompany(Long companyId) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> new RuntimeException("발주처를 찾을 수 없습니다"));

        // 해당 발주처의 모든 매치 조회
        List<DispatchMatch> companyMatches = dispatchMatchRepository.findByCompanyId(companyId);

        // 매칭된 기사들의 ID 수집
        Set<Long> driverIds = companyMatches.stream()
                .map(m -> m.getDriver().getId())
                .collect(Collectors.toSet());

        // 각 기사별 스코핑된 통계 생성
        return driverIds.stream()
                .map(driverId -> buildScopedDriverStatistics(driverId, companyId, companyMatches))
                .sorted((a, b) -> b.getScopedTotalDispatches().compareTo(a.getScopedTotalDispatches()))
                .toList();
    }

    /**
     * 발주처용 스코핑된 기사 통계 (본인 회사 - userId로 조회)
     */
    @Transactional(readOnly = true)
    public List<ScopedDriverStatistics> getMyScopedDriverStatistics(Long userId) {
        Company company = companyRepository.findByEmployeesUserId(userId)
                .orElseThrow(() -> new RuntimeException("소속 회사를 찾을 수 없습니다"));
        return getScopedDriverStatisticsForCompany(company.getId());
    }

    /**
     * 스코핑된 개별 기사 통계 빌드
     */
    private ScopedDriverStatistics buildScopedDriverStatistics(
            Long driverId,
            Long companyId,
            List<DispatchMatch> companyMatches
    ) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> new RuntimeException("기사를 찾을 수 없습니다"));

        // 해당 발주처에서 이 기사가 수행한 매치만 필터링
        List<DispatchMatch> scopedMatches = companyMatches.stream()
                .filter(m -> m.getDriver().getId().equals(driverId))
                .toList();

        int scopedTotal = scopedMatches.size();
        int scopedCompleted = (int) scopedMatches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                        m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                .count();
        int scopedCancelled = (int) scopedMatches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.CANCELLED)
                .count();
        double scopedCompletionRate = scopedTotal > 0 ?
                Math.round((double) scopedCompleted / scopedTotal * 10000.0) / 100.0 : 0;

        BigDecimal scopedAmount = scopedMatches.stream()
                .filter(m -> (m.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                        m.getStatus() == DispatchMatch.MatchStatus.SIGNED))
                .map(m -> m.getFinalPrice() != null ? m.getFinalPrice() :
                        (m.getRequest().getPrice() != null ? m.getRequest().getPrice() : BigDecimal.ZERO))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // 전체 통계 (신뢰도 판단용)
        List<DispatchMatch> allMatches = dispatchMatchRepository.findByDriverId(driverId);
        int globalTotal = allMatches.size();
        int globalCompleted = (int) allMatches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                        m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                .count();
        double globalCompletionRate = globalTotal > 0 ?
                Math.round((double) globalCompleted / globalTotal * 10000.0) / 100.0 : 0;

        // 최근 배차 (해당 발주처에서의 최근 5개)
        List<ScopedDriverStatistics.RecentDispatch> recentDispatches = scopedMatches.stream()
                .sorted((a, b) -> {
                    LocalDateTime aTime = a.getMatchedAt() != null ? a.getMatchedAt() : LocalDateTime.MIN;
                    LocalDateTime bTime = b.getMatchedAt() != null ? b.getMatchedAt() : LocalDateTime.MIN;
                    return bTime.compareTo(aTime);
                })
                .limit(5)
                .map(m -> ScopedDriverStatistics.RecentDispatch.builder()
                        .dispatchId(m.getRequest().getId())
                        .siteAddress(m.getRequest().getSiteAddress())
                        .workDate(m.getRequest().getWorkDate().toString())
                        .status(m.getStatus().name())
                        .equipmentType(m.getRequest().getEquipmentType().name())
                        .price(m.getFinalPrice() != null ? m.getFinalPrice() : m.getRequest().getPrice())
                        .completedAt(m.getCompletedAt() != null ? m.getCompletedAt().toString() : null)
                        .build())
                .toList();

        return ScopedDriverStatistics.builder()
                .driverId(driver.getId())
                .driverName(driver.getUser().getName())
                .phone(driver.getUser().getPhone())
                .grade(driver.getGrade())
                .isActive(driver.getIsActive())
                .verificationStatus(driver.getVerificationStatus())
                // 스코핑된 통계
                .scopedTotalDispatches(scopedTotal)
                .scopedCompletedDispatches(scopedCompleted)
                .scopedCancelledDispatches(scopedCancelled)
                .scopedCompletionRate(scopedCompletionRate)
                .scopedTotalAmount(scopedAmount)
                // 전체 통계 (신뢰도 판단용)
                .globalAverageRating(driver.getAverageRating())
                .globalTotalRatings(driver.getTotalRatings())
                .globalTotalDispatches(globalTotal)
                .globalCompletedDispatches(globalCompleted)
                .globalCompletionRate(globalCompletionRate)
                .globalWarningCount(driver.getWarningCount())
                // 최근 배차
                .recentDispatches(recentDispatches)
                .build();
    }

    private DriverStatistics buildDriverStatistics(Driver driver) {
        List<DispatchMatch> matches = dispatchMatchRepository.findByDriverId(driver.getId());

        int completed = (int) matches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                        m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                .count();

        int cancelled = (int) matches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.CANCELLED)
                .count();

        // 총 수익 계산
        BigDecimal totalEarnings = matches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                        m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                .map(m -> m.getFinalPrice() != null ? m.getFinalPrice() :
                        (m.getRequest().getPrice() != null ? m.getRequest().getPrice() : BigDecimal.ZERO))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // 이번 달 통계
        LocalDate thisMonthStart = LocalDate.now().withDayOfMonth(1);
        List<DispatchMatch> thisMonthMatches = matches.stream()
                .filter(m -> m.getMatchedAt() != null &&
                        m.getMatchedAt().toLocalDate().isAfter(thisMonthStart.minusDays(1)))
                .toList();

        int thisMonthCompleted = (int) thisMonthMatches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                        m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                .count();

        BigDecimal thisMonthEarnings = thisMonthMatches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                        m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                .map(m -> m.getFinalPrice() != null ? m.getFinalPrice() :
                        (m.getRequest().getPrice() != null ? m.getRequest().getPrice() : BigDecimal.ZERO))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // 최근 배차 (최신 5개)
        List<DriverStatistics.RecentDispatch> recentDispatches = matches.stream()
                .sorted((a, b) -> {
                    LocalDateTime aTime = a.getMatchedAt() != null ? a.getMatchedAt() : LocalDateTime.MIN;
                    LocalDateTime bTime = b.getMatchedAt() != null ? b.getMatchedAt() : LocalDateTime.MIN;
                    return bTime.compareTo(aTime);
                })
                .limit(5)
                .map(m -> DriverStatistics.RecentDispatch.builder()
                        .dispatchId(m.getRequest().getId())
                        .siteAddress(m.getRequest().getSiteAddress())
                        .workDate(m.getRequest().getWorkDate().toString())
                        .status(m.getStatus().name())
                        .equipmentType(m.getRequest().getEquipmentType().name())
                        .price(m.getFinalPrice() != null ? m.getFinalPrice() : m.getRequest().getPrice())
                        .build())
                .toList();

        // 월별 통계 (최근 6개월)
        List<DriverStatistics.MonthlyStats> monthlyStats = new ArrayList<>();
        DateTimeFormatter monthFormatter = DateTimeFormatter.ofPattern("yyyy-MM");
        for (int i = 5; i >= 0; i--) {
            LocalDate monthStart = LocalDate.now().minusMonths(i).withDayOfMonth(1);
            LocalDate monthEnd = monthStart.plusMonths(1);
            String monthStr = monthStart.format(monthFormatter);

            List<DispatchMatch> monthMatches = matches.stream()
                    .filter(m -> m.getMatchedAt() != null &&
                            !m.getMatchedAt().toLocalDate().isBefore(monthStart) &&
                            m.getMatchedAt().toLocalDate().isBefore(monthEnd))
                    .toList();

            int monthCompleted = (int) monthMatches.stream()
                    .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                            m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                    .count();

            BigDecimal monthEarnings = monthMatches.stream()
                    .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                            m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                    .map(m -> m.getFinalPrice() != null ? m.getFinalPrice() :
                            (m.getRequest().getPrice() != null ? m.getRequest().getPrice() : BigDecimal.ZERO))
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            monthlyStats.add(DriverStatistics.MonthlyStats.builder()
                    .month(monthStr)
                    .dispatches(monthMatches.size())
                    .completed(monthCompleted)
                    .earnings(monthEarnings)
                    .build());
        }

        return DriverStatistics.builder()
                .driverId(driver.getId())
                .driverName(driver.getUser().getName())
                .phone(driver.getUser().getPhone())
                .grade(driver.getGrade())
                .averageRating(driver.getAverageRating())
                .totalRatings(driver.getTotalRatings())
                .totalDispatches(matches.size())
                .completedDispatches(completed)
                .cancelledDispatches(cancelled)
                .totalEarnings(totalEarnings)
                .thisMonthEarnings(thisMonthEarnings)
                .thisMonthDispatches(thisMonthMatches.size())
                .thisMonthCompleted(thisMonthCompleted)
                .warningCount(driver.getWarningCount())
                .isActive(driver.getIsActive())
                .verificationStatus(driver.getVerificationStatus())
                .recentDispatches(recentDispatches)
                .monthlyStats(monthlyStats)
                .build();
    }

    private CompanyStatistics buildCompanyStatistics(Company company) {
        List<DispatchRequest> dispatches = dispatchRequestRepository.findByCompanyId(company.getId());

        int completed = (int) dispatches.stream()
                .filter(d -> d.getStatus() == DispatchRequest.DispatchStatus.COMPLETED)
                .count();

        int cancelled = (int) dispatches.stream()
                .filter(d -> d.getStatus() == DispatchRequest.DispatchStatus.CANCELLED)
                .count();

        BigDecimal totalAmount = dispatches.stream()
                .filter(d -> d.getStatus() == DispatchRequest.DispatchStatus.COMPLETED && d.getPrice() != null)
                .map(DispatchRequest::getPrice)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return CompanyStatistics.builder()
                .companyId(company.getId())
                .companyName(company.getName())
                .businessNumber(company.getBusinessNumber())
                .status(company.getStatus())
                .totalDispatches(dispatches.size())
                .completedDispatches(completed)
                .cancelledDispatches(cancelled)
                .totalAmount(totalAmount)
                .warningCount(company.getWarningCount())
                .employeeCount(company.getEmployees().size())
                .build();
    }

    // ========================================
    // 기간 기반 정산 통계 메서드
    // ========================================

    /**
     * Admin용: 전체 기사 정산 통계 (기간 필터)
     */
    @Transactional(readOnly = true)
    public List<DriverSettlementStats> getDriverSettlementStats(LocalDate startDate, LocalDate endDate) {
        List<DispatchMatch> allMatches = dispatchMatchRepository.findByDateRange(startDate, endDate);

        // 기사별로 그룹화
        Map<Long, List<DispatchMatch>> matchesByDriver = allMatches.stream()
                .collect(Collectors.groupingBy(m -> m.getDriver().getId()));

        return matchesByDriver.entrySet().stream()
                .map(entry -> buildDriverSettlementStats(entry.getKey(), entry.getValue(), null))
                .sorted((a, b) -> b.getTotalPayout().compareTo(a.getTotalPayout()))
                .toList();
    }

    /**
     * Admin용: 특정 기사 정산 상세 (발주처별 breakdown 포함)
     */
    @Transactional(readOnly = true)
    public DriverSettlementStats getDriverSettlementDetail(Long driverId, LocalDate startDate, LocalDate endDate) {
        List<DispatchMatch> matches = dispatchMatchRepository.findByDriverIdAndDateRange(driverId, startDate, endDate);
        return buildDriverSettlementStatsWithDetail(driverId, matches, null);
    }

    /**
     * Company용: 내 발주처의 기사 정산 통계 (기간 필터)
     */
    @Transactional(readOnly = true)
    public List<DriverSettlementStats> getCompanyDriverSettlementStats(Long companyId, LocalDate startDate, LocalDate endDate) {
        List<DispatchMatch> companyMatches = dispatchMatchRepository.findByCompanyIdAndDateRange(companyId, startDate, endDate);

        // 기사별로 그룹화
        Map<Long, List<DispatchMatch>> matchesByDriver = companyMatches.stream()
                .collect(Collectors.groupingBy(m -> m.getDriver().getId()));

        return matchesByDriver.entrySet().stream()
                .map(entry -> buildDriverSettlementStats(entry.getKey(), entry.getValue(), companyId))
                .sorted((a, b) -> b.getTotalPayout().compareTo(a.getTotalPayout()))
                .toList();
    }

    /**
     * Company용: 특정 기사 정산 상세 (내 발주처 배차만)
     */
    @Transactional(readOnly = true)
    public DriverSettlementStats getCompanyDriverSettlementDetail(Long companyId, Long driverId, LocalDate startDate, LocalDate endDate) {
        List<DispatchMatch> matches = dispatchMatchRepository.findByCompanyIdAndDriverIdAndDateRange(companyId, driverId, startDate, endDate);
        return buildDriverSettlementStatsWithDetail(driverId, matches, companyId);
    }

    /**
     * userId로 Company 정산 통계 조회
     */
    @Transactional(readOnly = true)
    public List<DriverSettlementStats> getMyCompanyDriverSettlementStats(Long userId, LocalDate startDate, LocalDate endDate) {
        Company company = companyRepository.findByEmployeesUserId(userId)
                .orElseThrow(() -> new RuntimeException("소속 회사를 찾을 수 없습니다"));
        return getCompanyDriverSettlementStats(company.getId(), startDate, endDate);
    }

    /**
     * 정산 요약 통계 (상단 카드용)
     */
    @Transactional(readOnly = true)
    public SettlementSummary getSettlementSummary(LocalDate startDate, LocalDate endDate, Long companyId) {
        List<DispatchMatch> matches;
        if (companyId != null) {
            matches = dispatchMatchRepository.findByCompanyIdAndDateRange(companyId, startDate, endDate);
        } else {
            matches = dispatchMatchRepository.findByDateRange(startDate, endDate);
        }

        int total = matches.size();
        int completed = (int) matches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                        m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                .count();
        int cancelled = (int) matches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.CANCELLED)
                .count();
        int inProgress = total - completed - cancelled;

        BigDecimal totalAmount = matches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                        m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                .map(m -> m.getFinalPrice() != null ? m.getFinalPrice() :
                        (m.getRequest().getPrice() != null ? m.getRequest().getPrice() : BigDecimal.ZERO))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        long uniqueDrivers = matches.stream()
                .map(m -> m.getDriver().getId())
                .distinct()
                .count();

        long uniqueCompanies = matches.stream()
                .map(m -> m.getRequest().getCompany().getId())
                .distinct()
                .count();

        double completionRate = total > 0 ? Math.round((double) completed / total * 10000.0) / 100.0 : 0;

        return SettlementSummary.builder()
                .startDate(startDate.toString())
                .endDate(endDate.toString())
                .periodLabel(startDate.toString() + " ~ " + endDate.toString())
                .totalDispatches(total)
                .completedDispatches(completed)
                .cancelledDispatches(cancelled)
                .inProgressDispatches(inProgress)
                .completionRate(completionRate)
                .totalAmount(totalAmount)
                .uniqueDriverCount((int) uniqueDrivers)
                .uniqueCompanyCount((int) uniqueCompanies)
                .build();
    }

    /**
     * 기사 정산 통계 빌드
     */
    private DriverSettlementStats buildDriverSettlementStats(Long driverId, List<DispatchMatch> matches, Long scopedCompanyId) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> new RuntimeException("기사를 찾을 수 없습니다"));

        int total = matches.size();
        int completed = (int) matches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                        m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                .count();
        int cancelled = (int) matches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.CANCELLED)
                .count();
        double completionRate = total > 0 ? Math.round((double) completed / total * 10000.0) / 100.0 : 0;

        // 정산 금액 계산 (완료된 건만)
        BigDecimal totalPayout = matches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                        m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                .map(m -> m.getFinalPrice() != null ? m.getFinalPrice() :
                        (m.getRequest().getPrice() != null ? m.getRequest().getPrice() : BigDecimal.ZERO))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return DriverSettlementStats.builder()
                .driverId(driver.getId())
                .driverName(driver.getUser().getName())
                .phone(driver.getUser().getPhone())
                .grade(driver.getGrade())
                .isActive(driver.getIsActive())
                .verificationStatus(driver.getVerificationStatus())
                .dispatchCount(total)
                .completedCount(completed)
                .cancelledCount(cancelled)
                .completionRate(completionRate)
                .totalPayout(totalPayout)
                .globalAverageRating(driver.getAverageRating())
                .globalTotalRatings(driver.getTotalRatings())
                .globalWarningCount(driver.getWarningCount())
                .build();
    }

    /**
     * 기사 정산 상세 빌드 (발주처별 breakdown + 작업 내역 포함)
     */
    private DriverSettlementStats buildDriverSettlementStatsWithDetail(Long driverId, List<DispatchMatch> matches, Long scopedCompanyId) {
        DriverSettlementStats stats = buildDriverSettlementStats(driverId, matches, scopedCompanyId);

        // 발주처별 breakdown (Admin용 - scopedCompanyId가 null일 때만)
        if (scopedCompanyId == null) {
            Map<Long, List<DispatchMatch>> byCompany = matches.stream()
                    .collect(Collectors.groupingBy(m -> m.getRequest().getCompany().getId()));

            List<DriverSettlementStats.CompanyBreakdown> breakdown = byCompany.entrySet().stream()
                    .map(entry -> {
                        List<DispatchMatch> companyMatches = entry.getValue();
                        Company company = companyMatches.get(0).getRequest().getCompany();
                        int compTotal = companyMatches.size();
                        int compCompleted = (int) companyMatches.stream()
                                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                                        m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                                .count();
                        BigDecimal compPayout = companyMatches.stream()
                                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                                        m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                                .map(m -> m.getFinalPrice() != null ? m.getFinalPrice() :
                                        (m.getRequest().getPrice() != null ? m.getRequest().getPrice() : BigDecimal.ZERO))
                                .reduce(BigDecimal.ZERO, BigDecimal::add);

                        return DriverSettlementStats.CompanyBreakdown.builder()
                                .companyId(company.getId())
                                .companyName(company.getName())
                                .dispatchCount(compTotal)
                                .completedCount(compCompleted)
                                .payout(compPayout)
                                .build();
                    })
                    .sorted((a, b) -> b.getPayout().compareTo(a.getPayout()))
                    .toList();

            stats.setCompanyBreakdown(breakdown);
        }

        // 작업 내역
        List<DriverSettlementStats.DispatchDetail> dispatches = matches.stream()
                .sorted((a, b) -> {
                    LocalDate aDate = a.getRequest().getWorkDate();
                    LocalDate bDate = b.getRequest().getWorkDate();
                    return bDate.compareTo(aDate);
                })
                .map(m -> DriverSettlementStats.DispatchDetail.builder()
                        .dispatchId(m.getRequest().getId())
                        .matchId(m.getId())
                        .workDate(m.getRequest().getWorkDate().toString())
                        .companyName(m.getRequest().getCompany().getName())
                        .siteAddress(m.getRequest().getSiteAddress())
                        .equipmentType(m.getRequest().getEquipmentType().name())
                        .status(m.getStatus().name())
                        .price(m.getFinalPrice() != null ? m.getFinalPrice() : m.getRequest().getPrice())
                        .completedAt(m.getCompletedAt() != null ? m.getCompletedAt().toString() : null)
                        .build())
                .toList();

        stats.setDispatches(dispatches);

        return stats;
    }
}
