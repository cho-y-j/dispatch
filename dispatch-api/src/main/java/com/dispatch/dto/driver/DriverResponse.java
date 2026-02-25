package com.dispatch.dto.driver;

import com.dispatch.entity.Driver;
import com.dispatch.entity.DriverGroup;
import com.dispatch.entity.Equipment;
import com.dispatch.entity.User;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DriverResponse {

    private Long id;
    private Long userId;
    private String name;
    private String email;
    private String phone;

    // 조직 정보 (DriverGroup)
    private Long driverGroupId;
    private String driverGroupName;
    private DriverGroup.DriverGroupStatus driverGroupStatus;
    private String orgRole;   // MASTER / SUB
    private String representative;
    private String driverGroupAddress;
    private String driverGroupPhone;

    private String businessRegistrationNumber;
    private String businessName;
    private String businessRegistrationImage;

    private String driverLicenseNumber;
    private String driverLicenseImage;

    private Driver.VerificationStatus verificationStatus;
    private String verificationMessage;

    private Double latitude;
    private Double longitude;
    private Boolean isActive;

    // 등급 시스템
    private Driver.DriverGrade grade;
    private Double averageRating;
    private Integer totalRatings;
    private Integer totalCompletedDispatches;
    private Integer warningCount;

    private List<EquipmentInfo> equipments;

    private LocalDateTime createdAt;
    private LocalDateTime approvedAt;

    // 해당 회사와의 작업 횟수 (지정배차용)
    private Integer workCountWithCompany;

    // 계정 타입 (SKY/RENTAL)
    private String accountType;
    // 어드민 지역 필터
    private List<String> allowedRegions;

    // 관리자가 생성 시에만 반환 (초기 비밀번호)
    private String initialPassword;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class EquipmentInfo {
        private Long id;
        private Equipment.EquipmentType type;
        private String typeName;
        private String model;
        private String tonnage;
        private Double maxHeight;
        private String vehicleNumber;
        private Equipment.EquipmentStatus status;
        // 배정된 장비 공급사 정보
        private Long assignedDriverId;
        private String assignedDriverName;
        private String assignedDriverPhone;
        // 장비 사용 중 여부
        private Boolean inUse;
    }

    public static DriverResponse from(Driver driver) {
        DriverGroup driverGroup = driver.getUser() != null ? driver.getUser().getDriverGroup() : null;

        List<EquipmentInfo> equipmentInfos = List.of();
        if (driverGroup != null && driverGroup.getEquipments() != null) {
            equipmentInfos = driverGroup.getEquipments().stream()
                    .map(e -> EquipmentInfo.builder()
                            .id(e.getId())
                            .type(e.getType())
                            .typeName(e.getType().getDisplayName())
                            .model(e.getModel())
                            .tonnage(e.getTonnage())
                            .maxHeight(e.getMaxHeight())
                            .vehicleNumber(e.getVehicleNumber())
                            .status(e.getStatus())
                            .build())
                    .toList();
        }

        User user = driver.getUser();

        return DriverResponse.builder()
                .id(driver.getId())
                .userId(user.getId())
                .name(user.getName())
                .email(user.getEmail())
                .phone(user.getPhone())
                // 조직 정보
                .driverGroupId(driverGroup != null ? driverGroup.getId() : null)
                .driverGroupName(driverGroup != null ? driverGroup.getName() : null)
                .driverGroupStatus(driverGroup != null ? driverGroup.getStatus() : null)
                .orgRole(user.getOrgRole() != null ? user.getOrgRole().name() : null)
                .representative(driverGroup != null ? driverGroup.getRepresentative() : null)
                .driverGroupAddress(driverGroup != null ? driverGroup.getAddress() : null)
                .driverGroupPhone(driverGroup != null ? driverGroup.getPhone() : null)
                // 사업자 정보
                .businessRegistrationNumber(driverGroup != null ? driverGroup.getBusinessRegistrationNumber() : null)
                .businessName(driverGroup != null ? driverGroup.getBusinessName() : null)
                .businessRegistrationImage(driverGroup != null ? driverGroup.getBusinessRegistrationImage() : null)
                .driverLicenseNumber(driver.getDriverLicenseNumber())
                .driverLicenseImage(driver.getDriverLicenseImage())
                .verificationStatus(driver.getVerificationStatus())
                .verificationMessage(driver.getVerificationMessage())
                .latitude(driver.getLatitude())
                .longitude(driver.getLongitude())
                .isActive(driver.getIsActive())
                .grade(driver.getGrade())
                .averageRating(driver.getAverageRating())
                .totalRatings(driver.getTotalRatings())
                .totalCompletedDispatches(driver.getTotalCompletedDispatches())
                .warningCount(driver.getWarningCount())
                .equipments(equipmentInfos)
                .accountType(driverGroup != null && driverGroup.getAccountType() != null ? driverGroup.getAccountType().name() : null)
                .allowedRegions(driverGroup != null ? driverGroup.getAllowedRegionsList() : null)
                .createdAt(driver.getCreatedAt())
                .approvedAt(driver.getApprovedAt())
                .build();
    }

    public static DriverResponse from(Driver driver, String initialPassword) {
        DriverResponse response = from(driver);
        response.setInitialPassword(initialPassword);
        return response;
    }

    public static DriverResponse from(Driver driver, Integer workCountWithCompany) {
        DriverResponse response = from(driver);
        response.setWorkCountWithCompany(workCountWithCompany);
        return response;
    }
}
