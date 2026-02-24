package com.dispatch.dto.dispatch;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WorkConfirmationRequest {

    @NotNull(message = "작업 날짜는 필수입니다")
    private LocalDate workDate;

    @NotBlank(message = "설치 협력사명은 필수입니다")
    private String companyName;

    @NotBlank(message = "장비 공급사명은 필수입니다")
    private String driverName;

    @NotBlank(message = "차량번호는 필수입니다")
    private String vehicleNumber;

    private String workContent;

    // 주간(오전) 시간 - "09:00 ~ 12:00" 형식
    private String morningTime;
    private BigDecimal morningHours;

    // 주간(오후) 시간 - "13:00 ~ 18:00" 형식
    private String afternoonTime;
    private BigDecimal afternoonHours;

    // 연장 시간 - "18:00 ~ 20:00" 형식
    private String overtime;
    private BigDecimal overtimeHours;

    // 철야 시간 - "22:00 ~ 06:00" 형식
    private String nightTime;
    private BigDecimal nightHours;

    // 총 작업 시간
    private BigDecimal totalHours;

    // 비고
    private String remarks;

    // 현장확인자 정보 (서명 시)
    private String siteManagerName;
    private String siteManagerSignature;
}
