package com.dispatch.dto.price;

import com.dispatch.entity.Equipment;
import com.dispatch.entity.PriceTable;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PriceTableRequest {

    @NotNull(message = "장비 타입은 필수입니다")
    private Equipment.EquipmentType equipmentType;

    // 고소작업대용 (nullable)
    private Integer meter;

    // 고소작업차용 (nullable)
    private String tonnage;

    @NotNull(message = "기간 타입은 필수입니다")
    private PriceTable.DurationType durationType;

    @NotNull(message = "기간 값은 필수입니다")
    @Positive(message = "기간 값은 양수여야 합니다")
    private Integer durationValue;

    @NotNull(message = "기본 가격은 필수입니다")
    @Positive(message = "기본 가격은 양수여야 합니다")
    private BigDecimal basePrice;
}
