package com.dispatch.dto.statistics;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

/**
 * 정산 요약 DTO (상단 카드용)
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SettlementSummary {

    // 기간 정보
    private String startDate;
    private String endDate;
    private String periodLabel;

    // 배차 통계
    private Integer totalDispatches;
    private Integer completedDispatches;
    private Integer cancelledDispatches;
    private Integer inProgressDispatches;
    private Double completionRate;

    // 💰 금액 통계
    private BigDecimal totalAmount;

    // 전월 대비 (선택적)
    private BigDecimal previousPeriodAmount;
    private Double amountChangeRate;  // 증감률 (%)

    // 기타 참고
    private Integer uniqueDriverCount;   // 기간 내 이용 장비 공급사 수
    private Integer uniqueCompanyCount;  // 기간 내 이용 설치 협력사 수
}
