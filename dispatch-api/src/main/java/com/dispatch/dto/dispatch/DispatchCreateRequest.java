package com.dispatch.dto.dispatch;

import com.dispatch.entity.Equipment;
import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DispatchCreateRequest {

    @NotBlank(message = "현장 주소는 필수입니다")
    private String siteAddress;

    private String siteDetail;

    // 좌표는 주소 검색을 통해 자동 설정됨 (선택적)
    private Double latitude;

    private Double longitude;

    private String contactName;
    private String contactPhone;

    @NotNull(message = "작업 날짜는 필수입니다")
    @FutureOrPresent(message = "작업 날짜는 오늘 이후여야 합니다")
    private LocalDate workDate;

    @NotNull(message = "작업 시간은 필수입니다")
    private LocalTime workTime;

    private Integer estimatedHours;

    private String workDescription;

    @NotNull(message = "장비 종류는 필수입니다")
    private Equipment.EquipmentType equipmentType;

    private Double minHeight;

    private String equipmentRequirements;

    private String tonnage;  // 톤수 (고소작업차)

    private BigDecimal price;

    private Boolean priceNegotiable;

    private String codeNumber;

    private String workCode;  // 원청 작업 코드 (선택적 - 입력 시 자동 채움)

    private Long companyId;  // 어드민 대리등록 시 설치 협력사 ID

    private Long designatedDriverId;  // 지정배차 시 장비 공급사 ID
}
