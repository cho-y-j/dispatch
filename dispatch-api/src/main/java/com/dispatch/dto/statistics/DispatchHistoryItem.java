package com.dispatch.dto.statistics;

import lombok.*;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DispatchHistoryItem {
    private Long dispatchId;
    private Long matchId;
    private String workDate;
    private String companyName;
    private String driverName;
    private String siteAddress;
    private String equipmentType;
    private String dispatchStatus;
    private String matchStatus;
    private BigDecimal price;
    private String completedAt;
    private String createdAt;
}
