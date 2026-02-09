package com.dispatch.dto.dispatch;

import com.dispatch.entity.WorkConfirmation;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WorkConfirmationResponse {

    private Long id;
    private Long dispatchId;
    private LocalDate workDate;
    private String companyName;
    private String driverName;
    private String vehicleNumber;
    private String workContent;

    // 주간(오전)
    private String morningTime;
    private BigDecimal morningHours;

    // 주간(오후)
    private String afternoonTime;
    private BigDecimal afternoonHours;

    // 연장
    private String overtime;
    private BigDecimal overtimeHours;

    // 철야
    private String nightTime;
    private BigDecimal nightHours;

    // 총 작업 시간
    private BigDecimal totalHours;
    private String totalTimeFormatted;  // "8시간 30분"

    // 비고
    private String remarks;

    // 현장확인자
    private String siteManagerName;
    private boolean signed;
    private LocalDateTime siteManagerSignedAt;

    // PDF
    private String pdfPath;

    private LocalDateTime createdAt;

    public static WorkConfirmationResponse from(WorkConfirmation wc) {
        String totalFormatted = "";
        if (wc.getTotalHours() != null && wc.getTotalHours().compareTo(BigDecimal.ZERO) > 0) {
            int hours = wc.getTotalHours().intValue();
            int mins = wc.getTotalHours().subtract(BigDecimal.valueOf(hours))
                    .multiply(BigDecimal.valueOf(60)).intValue();
            if (hours > 0 && mins > 0) {
                totalFormatted = hours + "시간 " + mins + "분";
            } else if (hours > 0) {
                totalFormatted = hours + "시간";
            } else if (mins > 0) {
                totalFormatted = mins + "분";
            }
        }

        return WorkConfirmationResponse.builder()
                .id(wc.getId())
                .dispatchId(wc.getDispatchMatch().getRequest().getId())
                .workDate(wc.getWorkDate())
                .companyName(wc.getCompanyName())
                .driverName(wc.getDriverName())
                .vehicleNumber(wc.getVehicleNumber())
                .workContent(wc.getWorkContent())
                .morningTime(wc.getMorningTime())
                .morningHours(wc.getMorningHours())
                .afternoonTime(wc.getAfternoonTime())
                .afternoonHours(wc.getAfternoonHours())
                .overtime(wc.getOvertime())
                .overtimeHours(wc.getOvertimeHours())
                .nightTime(wc.getNightTime())
                .nightHours(wc.getNightHours())
                .totalHours(wc.getTotalHours())
                .totalTimeFormatted(totalFormatted)
                .remarks(wc.getRemarks())
                .siteManagerName(wc.getSiteManagerName())
                .signed(wc.getSiteManagerSignature() != null && !wc.getSiteManagerSignature().isEmpty())
                .siteManagerSignedAt(wc.getSiteManagerSignedAt())
                .pdfPath(wc.getPdfPath())
                .createdAt(wc.getCreatedAt())
                .build();
    }
}
