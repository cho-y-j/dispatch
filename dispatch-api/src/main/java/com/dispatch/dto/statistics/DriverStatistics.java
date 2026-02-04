package com.dispatch.dto.statistics;

import com.dispatch.entity.Driver;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DriverStatistics {

    private Long driverId;
    private String driverName;
    private String phone;

    private Driver.DriverGrade grade;
    private Double averageRating;
    private Integer totalRatings;

    private Integer totalDispatches;
    private Integer completedDispatches;
    private Integer cancelledDispatches;

    // 수익 관련
    private BigDecimal totalEarnings;
    private BigDecimal thisMonthEarnings;

    // 이번 달 통계
    private Integer thisMonthDispatches;
    private Integer thisMonthCompleted;

    private Integer warningCount;

    private Boolean isActive;
    private Driver.VerificationStatus verificationStatus;

    // 최근 배차 목록
    private List<RecentDispatch> recentDispatches;

    // 월별 통계
    private List<MonthlyStats> monthlyStats;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RecentDispatch {
        private Long dispatchId;
        private String siteAddress;
        private String workDate;
        private String status;
        private String equipmentType;
        private BigDecimal price;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MonthlyStats {
        private String month; // "2026-01"
        private Integer dispatches;
        private Integer completed;
        private BigDecimal earnings;
    }
}
