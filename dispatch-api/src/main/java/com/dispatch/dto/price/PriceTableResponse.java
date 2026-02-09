package com.dispatch.dto.price;

import com.dispatch.entity.Equipment;
import com.dispatch.entity.PriceTable;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PriceTableResponse {

    private Long id;
    private Equipment.EquipmentType equipmentType;
    private String equipmentTypeName;
    private Integer meter;
    private String tonnage;
    private PriceTable.DurationType durationType;
    private Integer durationValue;
    private BigDecimal basePrice;
    private Boolean isActive;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static PriceTableResponse from(PriceTable priceTable) {
        return PriceTableResponse.builder()
                .id(priceTable.getId())
                .equipmentType(priceTable.getEquipmentType())
                .equipmentTypeName(priceTable.getEquipmentType().getDisplayName())
                .meter(priceTable.getMeter())
                .tonnage(priceTable.getTonnage())
                .durationType(priceTable.getDurationType())
                .durationValue(priceTable.getDurationValue())
                .basePrice(priceTable.getBasePrice())
                .isActive(priceTable.getIsActive())
                .createdAt(priceTable.getCreatedAt())
                .updatedAt(priceTable.getUpdatedAt())
                .build();
    }
}
