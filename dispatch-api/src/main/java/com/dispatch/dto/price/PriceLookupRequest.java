package com.dispatch.dto.price;

import com.dispatch.entity.Equipment;
import com.dispatch.entity.PriceTable;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PriceLookupRequest {

    private Equipment.EquipmentType equipmentType;

    // 고소작업대용
    private Integer meter;

    // 고소작업차용
    private String tonnage;

    private PriceTable.DurationType durationType;
    private Integer durationValue;
}
