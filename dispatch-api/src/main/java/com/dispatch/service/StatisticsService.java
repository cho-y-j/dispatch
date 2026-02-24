package com.dispatch.service;

import com.dispatch.dto.statistics.CompanyStatistics;
import com.dispatch.dto.statistics.DashboardStatistics;
import com.dispatch.dto.statistics.DispatchHistoryItem;
import com.dispatch.dto.statistics.DriverSettlementStats;
import com.dispatch.dto.statistics.DriverStatistics;
import com.dispatch.dto.statistics.SettlementSummary;
import com.dispatch.entity.*;
import com.dispatch.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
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
     * 장비 공급사별 통계
     */
    @Transactional(readOnly = true)
    public List<DriverStatistics> getDriverStatistics() {
        return driverRepository.findAll().stream()
                .map(this::buildDriverStatistics)
                .toList();
    }

    /**
     * 특정 장비 공급사 통계
     */
    @Transactional(readOnly = true)
    public DriverStatistics getDriverStatistics(Long driverId) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> new RuntimeException("장비 공급사를 찾을 수 없습니다"));
        return buildDriverStatistics(driver);
    }

    /**
     * 장비 공급사 본인 통계 (userId로 조회)
     */
    @Transactional(readOnly = true)
    public DriverStatistics getMyDriverStatistics(Long userId) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> new RuntimeException("장비 공급사 정보를 찾을 수 없습니다"));
        return buildDriverStatistics(driver);
    }

    /**
     * 설치 협력사별 통계
     */
    @Transactional(readOnly = true)
    public List<CompanyStatistics> getCompanyStatistics() {
        return companyRepository.findAll().stream()
                .map(this::buildCompanyStatistics)
                .toList();
    }

    /**
     * 특정 설치 협력사 통계
     */
    @Transactional(readOnly = true)
    public CompanyStatistics getCompanyStatistics(Long companyId) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> new RuntimeException("설치 협력사를 찾을 수 없습니다"));
        return buildCompanyStatistics(company);
    }

    /**
     * 내 설치 협력사 통계 (userId로 조회)
     */
    @Transactional(readOnly = true)
    public CompanyStatistics getMyCompanyStatistics(Long userId) {
        Company company = companyRepository.findByEmployeesUserId(userId)
                .orElseThrow(() -> new RuntimeException("소속 회사를 찾을 수 없습니다"));
        return buildCompanyStatistics(company);
    }

    private DriverStatistics buildDriverStatistics(Driver driver) {
        List<DispatchMatch> matches = dispatchMatchRepository.findByExecutorId(driver.getUser().getId());

        int completed = (int) matches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED ||
                        m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                .count();

        int cancelled = (int) matches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.CANCELLED)
                .count();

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
                .warningCount(driver.getWarningCount())
                .isActive(driver.getIsActive())
                .verificationStatus(driver.getVerificationStatus())
                .build();
    }

    /**
     * 장비 공급사 배차 내역
     */
    @Transactional(readOnly = true)
    public List<DispatchHistoryItem> getDriverDispatchHistory(Long driverId) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> new RuntimeException("장비 공급사를 찾을 수 없습니다"));

        List<DispatchMatch> matches = dispatchMatchRepository.findByExecutorId(driver.getUser().getId());

        return matches.stream()
                .sorted((a, b) -> {
                    if (a.getRequest().getWorkDate() != null && b.getRequest().getWorkDate() != null) {
                        return b.getRequest().getWorkDate().compareTo(a.getRequest().getWorkDate());
                    }
                    return b.getCreatedAt().compareTo(a.getCreatedAt());
                })
                .map(m -> DispatchHistoryItem.builder()
                        .dispatchId(m.getRequest().getId())
                        .matchId(m.getId())
                        .workDate(m.getRequest().getWorkDate() != null ? m.getRequest().getWorkDate().toString() : null)
                        .companyName(m.getRequest().getCompany() != null ? m.getRequest().getCompany().getName() : "")
                        .siteAddress(m.getRequest().getSiteAddress())
                        .equipmentType(m.getRequest().getEquipmentType() != null ? m.getRequest().getEquipmentType().name() : "")
                        .dispatchStatus(m.getRequest().getStatus().name())
                        .matchStatus(m.getStatus().name())
                        .price(m.getFinalPrice() != null ? m.getFinalPrice() : m.getRequest().getPrice())
                        .completedAt(m.getCompletedAt() != null ? m.getCompletedAt().toString() : null)
                        .createdAt(m.getCreatedAt().toString())
                        .build())
                .toList();
    }

    /**
     * 설치 협력사 배차 내역
     */
    @Transactional(readOnly = true)
    public List<DispatchHistoryItem> getCompanyDispatchHistory(Long companyId) {
        companyRepository.findById(companyId)
                .orElseThrow(() -> new RuntimeException("설치 협력사를 찾을 수 없습니다"));

        List<DispatchRequest> dispatches = dispatchRequestRepository.findByCompanyId(companyId);

        return dispatches.stream()
                .sorted((a, b) -> {
                    if (a.getWorkDate() != null && b.getWorkDate() != null) {
                        return b.getWorkDate().compareTo(a.getWorkDate());
                    }
                    return b.getCreatedAt().compareTo(a.getCreatedAt());
                })
                .map(d -> {
                    String driverName = "";
                    String matchStatus = null;
                    BigDecimal price = d.getPrice();
                    String completedAt = null;
                    Long matchId = null;

                    try {
                        Optional<DispatchMatch> matchOpt = dispatchMatchRepository.findByDispatchRequestId(d.getId());
                        if (matchOpt.isPresent()) {
                            DispatchMatch match = matchOpt.get();
                            matchId = match.getId();
                            matchStatus = match.getStatus().name();
                            if (match.getExecutor() != null) {
                                driverName = match.getExecutor().getName();
                            }
                            if (match.getFinalPrice() != null) {
                                price = match.getFinalPrice();
                            }
                            if (match.getCompletedAt() != null) {
                                completedAt = match.getCompletedAt().toString();
                            }
                        }
                    } catch (Exception e) {
                        log.warn("Failed to find match for dispatch {}: {}", d.getId(), e.getMessage());
                    }

                    return DispatchHistoryItem.builder()
                            .dispatchId(d.getId())
                            .matchId(matchId)
                            .workDate(d.getWorkDate() != null ? d.getWorkDate().toString() : null)
                            .driverName(driverName)
                            .siteAddress(d.getSiteAddress())
                            .equipmentType(d.getEquipmentType() != null ? d.getEquipmentType().name() : "")
                            .dispatchStatus(d.getStatus().name())
                            .matchStatus(matchStatus)
                            .price(price)
                            .completedAt(completedAt)
                            .createdAt(d.getCreatedAt().toString())
                            .build();
                })
                .toList();
    }

    // ==================== 정산 통계 ====================

    /**
     * 정산 요약 (Admin 전체)
     */
    @Transactional(readOnly = true)
    public SettlementSummary getSettlementSummary(LocalDate startDate, LocalDate endDate) {
        return buildSettlementSummary(startDate, endDate, null);
    }

    /**
     * 정산 요약 (Company 스코핑)
     */
    @Transactional(readOnly = true)
    public SettlementSummary getMySettlementSummary(LocalDate startDate, LocalDate endDate, Long companyId) {
        return buildSettlementSummary(startDate, endDate, companyId);
    }

    /**
     * 장비 공급사별 정산 통계 (Admin 전체)
     */
    @Transactional(readOnly = true)
    public List<DriverSettlementStats> getDriverSettlementStats(LocalDate startDate, LocalDate endDate) {
        return buildDriverSettlementStats(startDate, endDate, null);
    }

    /**
     * 장비 공급사별 정산 통계 (Company 스코핑)
     */
    @Transactional(readOnly = true)
    public List<DriverSettlementStats> getMyDriverSettlementStats(LocalDate startDate, LocalDate endDate, Long companyId) {
        return buildDriverSettlementStats(startDate, endDate, companyId);
    }

    /**
     * 장비 공급사 정산 상세 (Admin)
     */
    @Transactional(readOnly = true)
    public DriverSettlementStats getDriverSettlementDetail(Long driverId, LocalDate startDate, LocalDate endDate) {
        return buildSingleDriverSettlement(driverId, startDate, endDate, null, true);
    }

    /**
     * 장비 공급사 정산 상세 (Company 스코핑)
     */
    @Transactional(readOnly = true)
    public DriverSettlementStats getMyDriverSettlementDetail(Long driverId, LocalDate startDate, LocalDate endDate, Long companyId) {
        return buildSingleDriverSettlement(driverId, startDate, endDate, companyId, true);
    }

    private SettlementSummary buildSettlementSummary(LocalDate startDate, LocalDate endDate, Long companyId) {
        LocalDateTime start = startDate.atStartOfDay();
        LocalDateTime end = endDate.plusDays(1).atStartOfDay();

        // 기간 내 배차 조회
        List<DispatchRequest> dispatches;
        if (companyId != null) {
            dispatches = dispatchRequestRepository.findByCompanyId(companyId).stream()
                    .filter(d -> d.getWorkDate() != null && !d.getWorkDate().isBefore(startDate) && !d.getWorkDate().isAfter(endDate))
                    .toList();
        } else {
            dispatches = dispatchRequestRepository.findAll().stream()
                    .filter(d -> d.getWorkDate() != null && !d.getWorkDate().isBefore(startDate) && !d.getWorkDate().isAfter(endDate))
                    .toList();
        }

        int total = dispatches.size();
        int completed = (int) dispatches.stream()
                .filter(d -> d.getStatus() == DispatchRequest.DispatchStatus.COMPLETED)
                .count();
        int cancelled = (int) dispatches.stream()
                .filter(d -> d.getStatus() == DispatchRequest.DispatchStatus.CANCELLED)
                .count();
        int inProgress = total - completed - cancelled;
        double completionRate = total > 0 ? Math.round((double) completed / total * 1000.0) / 10.0 : 0;

        // 총 금액 (완료된 배차의 가격 합계)
        BigDecimal totalAmount = dispatches.stream()
                .filter(d -> d.getStatus() == DispatchRequest.DispatchStatus.COMPLETED && d.getPrice() != null)
                .map(DispatchRequest::getPrice)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // 고유 장비 공급사 수
        Set<Long> driverIds = new HashSet<>();
        Set<Long> companyIds = new HashSet<>();
        for (DispatchRequest d : dispatches) {
            if (d.getStatus() == DispatchRequest.DispatchStatus.COMPLETED) {
                try {
                    dispatchMatchRepository.findByDispatchRequestId(d.getId()).ifPresent(m -> {
                        if (m.getExecutor() != null) driverIds.add(m.getExecutor().getId());
                    });
                } catch (Exception ignored) {}
                if (d.getCompany() != null) companyIds.add(d.getCompany().getId());
            }
        }

        // 전월 대비
        long periodDays = java.time.temporal.ChronoUnit.DAYS.between(startDate, endDate) + 1;
        LocalDate prevStart = startDate.minusDays(periodDays);
        LocalDate prevEnd = startDate.minusDays(1);

        List<DispatchRequest> prevDispatches;
        if (companyId != null) {
            prevDispatches = dispatchRequestRepository.findByCompanyId(companyId).stream()
                    .filter(d -> d.getWorkDate() != null && !d.getWorkDate().isBefore(prevStart) && !d.getWorkDate().isAfter(prevEnd))
                    .toList();
        } else {
            prevDispatches = dispatchRequestRepository.findAll().stream()
                    .filter(d -> d.getWorkDate() != null && !d.getWorkDate().isBefore(prevStart) && !d.getWorkDate().isAfter(prevEnd))
                    .toList();
        }

        BigDecimal prevAmount = prevDispatches.stream()
                .filter(d -> d.getStatus() == DispatchRequest.DispatchStatus.COMPLETED && d.getPrice() != null)
                .map(DispatchRequest::getPrice)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Double changeRate = null;
        if (prevAmount.compareTo(BigDecimal.ZERO) > 0) {
            changeRate = totalAmount.subtract(prevAmount)
                    .divide(prevAmount, 4, java.math.RoundingMode.HALF_UP)
                    .multiply(BigDecimal.valueOf(100))
                    .doubleValue();
        }

        return SettlementSummary.builder()
                .startDate(startDate.toString())
                .endDate(endDate.toString())
                .periodLabel(startDate + " ~ " + endDate)
                .totalDispatches(total)
                .completedDispatches(completed)
                .cancelledDispatches(cancelled)
                .inProgressDispatches(inProgress)
                .completionRate(completionRate)
                .totalAmount(totalAmount)
                .previousPeriodAmount(prevAmount)
                .amountChangeRate(changeRate)
                .uniqueDriverCount(driverIds.size())
                .uniqueCompanyCount(companyIds.size())
                .build();
    }

    private List<DriverSettlementStats> buildDriverSettlementStats(LocalDate startDate, LocalDate endDate, Long companyId) {
        // 기간 내 완료된 매칭 가져오기
        List<DispatchRequest> dispatches;
        if (companyId != null) {
            dispatches = dispatchRequestRepository.findByCompanyId(companyId).stream()
                    .filter(d -> d.getWorkDate() != null && !d.getWorkDate().isBefore(startDate) && !d.getWorkDate().isAfter(endDate))
                    .toList();
        } else {
            dispatches = dispatchRequestRepository.findAll().stream()
                    .filter(d -> d.getWorkDate() != null && !d.getWorkDate().isBefore(startDate) && !d.getWorkDate().isAfter(endDate))
                    .toList();
        }

        // 장비 공급사별 그룹핑
        Map<Long, List<DispatchMatch>> driverMatches = new HashMap<>();

        for (DispatchRequest d : dispatches) {
            try {
                dispatchMatchRepository.findByDispatchRequestId(d.getId()).ifPresent(m -> {
                    if (m.getExecutor() != null) {
                        driverMatches.computeIfAbsent(m.getExecutor().getId(), k -> new ArrayList<>()).add(m);
                    }
                });
            } catch (Exception ignored) {}
        }

        // 장비 공급사별 통계 빌드
        List<DriverSettlementStats> result = new ArrayList<>();

        for (Map.Entry<Long, List<DispatchMatch>> entry : driverMatches.entrySet()) {
            Long executorId = entry.getKey();
            List<DispatchMatch> matches = entry.getValue();

            // Driver 엔티티 찾기
            Driver driver = null;
            try {
                driver = driverRepository.findByUserId(executorId).orElse(null);
            } catch (Exception ignored) {}

            User executor = matches.get(0).getExecutor();

            int dispatchCount = matches.size();
            int completedCount = (int) matches.stream()
                    .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED || m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                    .count();
            int cancelledCount = (int) matches.stream()
                    .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.CANCELLED)
                    .count();
            double completionRate = dispatchCount > 0 ? Math.round((double) completedCount / dispatchCount * 1000.0) / 10.0 : 0;

            BigDecimal totalPayout = matches.stream()
                    .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED || m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                    .map(m -> m.getFinalPrice() != null ? m.getFinalPrice() : m.getRequest().getPrice())
                    .filter(Objects::nonNull)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            result.add(DriverSettlementStats.builder()
                    .driverId(driver != null ? driver.getId() : executorId)
                    .driverName(executor.getName())
                    .phone(executor.getPhone())
                    .grade(driver != null ? driver.getGrade() : null)
                    .isActive(driver != null ? driver.getIsActive() : null)
                    .verificationStatus(driver != null ? driver.getVerificationStatus() : null)
                    .dispatchCount(dispatchCount)
                    .completedCount(completedCount)
                    .cancelledCount(cancelledCount)
                    .completionRate(completionRate)
                    .totalPayout(totalPayout)
                    .globalAverageRating(driver != null ? driver.getAverageRating() : null)
                    .globalTotalRatings(driver != null ? driver.getTotalRatings() : null)
                    .globalWarningCount(driver != null ? driver.getWarningCount() : null)
                    .build());
        }

        // 정산금액 내림차순 정렬
        result.sort((a, b) -> b.getTotalPayout().compareTo(a.getTotalPayout()));
        return result;
    }

    private DriverSettlementStats buildSingleDriverSettlement(Long driverId, LocalDate startDate, LocalDate endDate, Long companyId, boolean includeDetails) {
        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> new RuntimeException("장비 공급사를 찾을 수 없습니다"));

        List<DispatchMatch> matches = dispatchMatchRepository.findByExecutorId(driver.getUser().getId()).stream()
                .filter(m -> {
                    LocalDate workDate = m.getRequest().getWorkDate();
                    if (workDate == null) return false;
                    if (workDate.isBefore(startDate) || workDate.isAfter(endDate)) return false;
                    if (companyId != null && (m.getRequest().getCompany() == null || !m.getRequest().getCompany().getId().equals(companyId))) return false;
                    return true;
                })
                .toList();

        int dispatchCount = matches.size();
        int completedCount = (int) matches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED || m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                .count();
        int cancelledCount = (int) matches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.CANCELLED)
                .count();
        double completionRate = dispatchCount > 0 ? Math.round((double) completedCount / dispatchCount * 1000.0) / 10.0 : 0;

        BigDecimal totalPayout = matches.stream()
                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED || m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                .map(m -> m.getFinalPrice() != null ? m.getFinalPrice() : m.getRequest().getPrice())
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // 설치 협력사별 breakdown
        List<DriverSettlementStats.CompanyBreakdown> companyBreakdown = null;
        List<DriverSettlementStats.DispatchDetail> dispatchDetails = null;

        if (includeDetails) {
            Map<Long, List<DispatchMatch>> byCompany = matches.stream()
                    .filter(m -> m.getRequest().getCompany() != null)
                    .collect(Collectors.groupingBy(m -> m.getRequest().getCompany().getId()));

            companyBreakdown = byCompany.entrySet().stream()
                    .map(e -> {
                        List<DispatchMatch> compMatches = e.getValue();
                        int compCompleted = (int) compMatches.stream()
                                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED || m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                                .count();
                        BigDecimal compPayout = compMatches.stream()
                                .filter(m -> m.getStatus() == DispatchMatch.MatchStatus.COMPLETED || m.getStatus() == DispatchMatch.MatchStatus.SIGNED)
                                .map(m -> m.getFinalPrice() != null ? m.getFinalPrice() : m.getRequest().getPrice())
                                .filter(Objects::nonNull)
                                .reduce(BigDecimal.ZERO, BigDecimal::add);
                        return DriverSettlementStats.CompanyBreakdown.builder()
                                .companyId(e.getKey())
                                .companyName(compMatches.get(0).getRequest().getCompany().getName())
                                .dispatchCount(compMatches.size())
                                .completedCount(compCompleted)
                                .payout(compPayout)
                                .build();
                    })
                    .sorted((a, b) -> b.getPayout().compareTo(a.getPayout()))
                    .toList();

            dispatchDetails = matches.stream()
                    .sorted((a, b) -> {
                        if (a.getRequest().getWorkDate() != null && b.getRequest().getWorkDate() != null)
                            return b.getRequest().getWorkDate().compareTo(a.getRequest().getWorkDate());
                        return b.getCreatedAt().compareTo(a.getCreatedAt());
                    })
                    .map(m -> DriverSettlementStats.DispatchDetail.builder()
                            .dispatchId(m.getRequest().getId())
                            .matchId(m.getId())
                            .workDate(m.getRequest().getWorkDate() != null ? m.getRequest().getWorkDate().toString() : null)
                            .companyName(m.getRequest().getCompany() != null ? m.getRequest().getCompany().getName() : "")
                            .siteAddress(m.getRequest().getSiteAddress())
                            .equipmentType(m.getRequest().getEquipmentType() != null ? m.getRequest().getEquipmentType().name() : "")
                            .status(m.getStatus().name())
                            .price(m.getFinalPrice() != null ? m.getFinalPrice() : m.getRequest().getPrice())
                            .completedAt(m.getCompletedAt() != null ? m.getCompletedAt().toString() : null)
                            .build())
                    .toList();
        }

        return DriverSettlementStats.builder()
                .driverId(driver.getId())
                .driverName(driver.getUser().getName())
                .phone(driver.getUser().getPhone())
                .grade(driver.getGrade())
                .isActive(driver.getIsActive())
                .verificationStatus(driver.getVerificationStatus())
                .dispatchCount(dispatchCount)
                .completedCount(completedCount)
                .cancelledCount(cancelledCount)
                .completionRate(completionRate)
                .totalPayout(totalPayout)
                .globalAverageRating(driver.getAverageRating())
                .globalTotalRatings(driver.getTotalRatings())
                .globalWarningCount(driver.getWarningCount())
                .companyBreakdown(companyBreakdown)
                .dispatches(dispatchDetails)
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
}
