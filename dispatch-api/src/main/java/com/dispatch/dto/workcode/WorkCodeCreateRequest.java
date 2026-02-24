package com.dispatch.dto.workcode;

import com.dispatch.entity.Equipment;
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
public class WorkCodeCreateRequest {

    private String code;  // 수기 입력 코드

    private Long targetCompanyId;  // nullable - 특정 설치 협력사 지정 시

    private LocalDate workDate;
    private LocalTime workTime;
    private String siteAddress;
    private String siteDetail;
    private Equipment.EquipmentType equipmentType;
    private Double equipmentHeight;
    private BigDecimal price;
    private String workDescription;
}
