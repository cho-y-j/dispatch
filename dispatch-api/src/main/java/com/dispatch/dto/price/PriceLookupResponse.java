package com.dispatch.dto.price;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PriceLookupResponse {

    private BigDecimal basePrice;
    private String equipmentTypeName;
    private Integer meter;
    private String tonnage;
    private String durationType;
    private Integer durationValue;
}
