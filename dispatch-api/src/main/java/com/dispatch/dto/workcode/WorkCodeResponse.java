package com.dispatch.dto.workcode;

import com.dispatch.entity.Equipment;
import com.dispatch.entity.WorkCode;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WorkCodeResponse {

    private Long id;
    private String code;
    private Long headOfficeId;
    private String headOfficeName;
    private Long targetCompanyId;
    private String targetCompanyName;
    private LocalDate workDate;
    private LocalTime workTime;
    private String siteAddress;
    private String siteDetail;
    private Equipment.EquipmentType equipmentType;
    private Double equipmentHeight;
    private BigDecimal price;
    private String workDescription;
    private String status;
    private LocalDateTime createdAt;

    public static WorkCodeResponse from(WorkCode wc) {
        return WorkCodeResponse.builder()
                .id(wc.getId())
                .code(wc.getCode())
                .headOfficeId(wc.getHeadOffice().getId())
                .headOfficeName(wc.getHeadOffice().getName())
                .targetCompanyId(wc.getTargetCompany() != null ? wc.getTargetCompany().getId() : null)
                .targetCompanyName(wc.getTargetCompany() != null ? wc.getTargetCompany().getName() : null)
                .workDate(wc.getWorkDate())
                .workTime(wc.getWorkTime())
                .siteAddress(wc.getSiteAddress())
                .siteDetail(wc.getSiteDetail())
                .equipmentType(wc.getEquipmentType())
                .equipmentHeight(wc.getEquipmentHeight())
                .price(wc.getPrice())
                .workDescription(wc.getWorkDescription())
                .status(wc.getStatus().name())
                .createdAt(wc.getCreatedAt())
                .build();
    }
}
