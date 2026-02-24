package com.dispatch.dto.statistics;

import com.dispatch.entity.Driver;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

/**
 * 장비 공급사별 정산 통계 DTO
 * - 선택된 기간 내의 정산 금액 및 통계
 * - Admin/Company 스코핑 지원
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DriverSettlementStats {

    private Long driverId;
    private String driverName;
    private String phone;
    private Driver.DriverGrade grade;
    private Boolean isActive;
    private Driver.VerificationStatus verificationStatus;

    // ========================================
    // 선택된 기간 내 통계
    // ========================================
    private Integer dispatchCount;      // 총 배차 건수
    private Integer completedCount;     // 완료 건수
    private Integer cancelledCount;     // 취소 건수
    private Double completionRate;      // 완료율 (%)

    // 💰 정산 금액 (핵심)
    private BigDecimal totalPayout;     // 정산 예정 금액

    // ========================================
    // 신뢰도 참고용 (전체 기간)
    // ========================================
    private Double globalAverageRating;
    private Integer globalTotalRatings;
    private Integer globalWarningCount;

    // ========================================
    // 상세 내역 (드릴다운용, 선택적)
    // ========================================
    private List<CompanyBreakdown> companyBreakdown;  // 설치 협력사별 breakdown
    private List<DispatchDetail> dispatches;          // 작업 내역

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CompanyBreakdown {
        private Long companyId;
        private String companyName;
        private Integer dispatchCount;
        private Integer completedCount;
        private BigDecimal payout;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DispatchDetail {
        private Long dispatchId;
        private Long matchId;
        private String workDate;
        private String companyName;
        private String siteAddress;
        private String equipmentType;
        private String status;
        private BigDecimal price;
        private String completedAt;
    }
}
