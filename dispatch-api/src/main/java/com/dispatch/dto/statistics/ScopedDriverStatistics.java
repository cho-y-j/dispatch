package com.dispatch.dto.statistics;

import com.dispatch.entity.Driver;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

/**
 * 스코핑된 장비 공급사 통계 DTO
 * Company가 자사에서 이용한 장비 공급사들의 통계를 볼 때 사용
 * - scoped 필드: 해당 설치 협력사의 배차 건만 집계
 * - global 필드: 장비 공급사의 전체 통계 (신뢰도 판단용)
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ScopedDriverStatistics {

    private Long driverId;
    private String driverName;
    private String phone;

    private Driver.DriverGrade grade;
    private Boolean isActive;
    private Driver.VerificationStatus verificationStatus;

    // ==========================================
    // 스코핑된 통계 (해당 설치 협력사의 배차 건만)
    // ==========================================
    private Integer scopedTotalDispatches;       // 해당 설치 협력사 총 배차
    private Integer scopedCompletedDispatches;   // 해당 설치 협력사 완료
    private Integer scopedCancelledDispatches;   // 해당 설치 협력사 취소
    private Double scopedCompletionRate;         // 해당 설치 협력사 완료율
    private BigDecimal scopedTotalAmount;        // 해당 설치 협력사 총 금액

    // ==========================================
    // 전체 통계 (장비 공급사의 전체 활동 - 신뢰도 판단용)
    // ==========================================
    private Double globalAverageRating;          // 전체 평균 평점
    private Integer globalTotalRatings;          // 전체 평가 횟수
    private Integer globalTotalDispatches;       // 전체 배차 건수
    private Integer globalCompletedDispatches;   // 전체 완료 건수
    private Double globalCompletionRate;         // 전체 완료율
    private Integer globalWarningCount;          // 전체 경고 횟수

    // ==========================================
    // 해당 설치 협력사에서의 최근 배차 목록
    // ==========================================
    private List<RecentDispatch> recentDispatches;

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
        private String completedAt;
    }
}
