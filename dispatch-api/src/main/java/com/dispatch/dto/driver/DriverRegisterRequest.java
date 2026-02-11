package com.dispatch.dto.driver;

import com.dispatch.entity.Equipment;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DriverRegisterRequest {

    private String businessRegistrationNumber;

    private String businessName;

    private String driverLicenseNumber;

    // 장비 정보
    private Equipment.EquipmentType equipmentType;

    private String equipmentModel;

    private String tonnage;

    private Double maxHeight;

    private String vehicleNumber;
}
