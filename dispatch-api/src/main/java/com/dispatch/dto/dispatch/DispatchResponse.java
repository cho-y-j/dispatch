package com.dispatch.dto.dispatch;

import com.dispatch.entity.DispatchMatch;
import com.dispatch.entity.DispatchRequest;
import com.dispatch.entity.Equipment;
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
public class DispatchResponse {

    private Long id;

    // 요청자 정보
    private StaffInfo staff;

    // 현장 정보
    private String siteAddress;
    private String siteDetail;
    private Double latitude;
    private Double longitude;
    private String contactName;
    private String contactPhone;

    // 작업 정보
    private LocalDate workDate;
    private LocalTime workTime;
    private Integer estimatedHours;
    private String workDescription;

    // 장비 요구사항
    private Equipment.EquipmentType equipmentType;
    private String equipmentTypeName;
    private Double minHeight;
    private String equipmentRequirements;

    // 요금
    private BigDecimal price;
    private Boolean priceNegotiable;

    // 상태
    private DispatchRequest.DispatchStatus status;

    // 필터 조건
    private Integer minDriverRating;
    private Integer minVehicleYear;

    // 수락 가능 여부 (기사용)
    private Boolean canAccept;
    private String cannotAcceptReason;

    // 지정 배차 정보
    private Boolean isPreferredDispatch;
    private DispatchRequest.PreferredDriverStatus preferredDriverStatus;
    private LocalDateTime preferredDriverExpiresAt;

    // 매칭 정보
    private MatchInfo match;

    // 평가 정보
    private RatingInfo rating;

    private LocalDateTime createdAt;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class StaffInfo {
        private Long id;
        private String name;
        private String phone;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MatchInfo {
        private Long id;
        private Long driverId;
        private String driverName;
        private String driverPhone;
        private DispatchMatch.MatchStatus status;
        private LocalDateTime matchedAt;
        private LocalDateTime arrivedAt;
        private LocalDateTime completedAt;
        private BigDecimal finalPrice;
        private String workReportUrl;
        private String vehicleNumber;
        private String equipmentTypeName;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RatingInfo {
        private Long id;
        private Integer rating;
        private String comment;
        private LocalDateTime createdAt;
        private LocalDateTime updatedAt;
    }

    public static DispatchResponse from(DispatchRequest request) {
        return from(request, null, null, null, null);
    }

    public static DispatchResponse from(DispatchRequest request, DispatchMatch match) {
        return from(request, match, null, null, null);
    }

    /**
     * 기사용: 수락 가능 여부를 포함한 응답 생성
     */
    public static DispatchResponse fromForDriver(DispatchRequest request,
                                                  java.util.Set<Equipment.EquipmentType> driverEquipmentTypes,
                                                  Double driverRating,
                                                  Integer driverVehicleYear) {
        return from(request, null, driverEquipmentTypes, driverRating, driverVehicleYear);
    }

    public static DispatchResponse from(DispatchRequest request, DispatchMatch match,
                                         java.util.Set<Equipment.EquipmentType> driverEquipmentTypes,
                                         Double driverRating,
                                         Integer driverVehicleYear) {
        DispatchResponseBuilder builder = DispatchResponse.builder()
                .id(request.getId())
                .staff(StaffInfo.builder()
                        .id(request.getStaff().getId())
                        .name(request.getStaff().getName())
                        .phone(request.getStaff().getPhone())
                        .build())
                .siteAddress(request.getSiteAddress())
                .siteDetail(request.getSiteDetail())
                .latitude(request.getLatitude())
                .longitude(request.getLongitude())
                .contactName(request.getContactName())
                .contactPhone(request.getContactPhone())
                .workDate(request.getWorkDate())
                .workTime(request.getWorkTime())
                .estimatedHours(request.getEstimatedHours())
                .workDescription(request.getWorkDescription())
                .equipmentType(request.getEquipmentType())
                .equipmentTypeName(request.getEquipmentType().getDisplayName())
                .minHeight(request.getMinHeight())
                .equipmentRequirements(request.getEquipmentRequirements())
                .price(request.getPrice())
                .priceNegotiable(request.getPriceNegotiable())
                .status(request.getStatus())
                .minDriverRating(request.getMinDriverRating())
                .minVehicleYear(request.getMinVehicleYear())
                .isPreferredDispatch(request.getPreferredDriver() != null)
                .preferredDriverStatus(request.getPreferredDriverStatus())
                .preferredDriverExpiresAt(request.getPreferredDriverExpiresAt())
                .createdAt(request.getCreatedAt());

        if (match != null) {
            MatchInfo.MatchInfoBuilder matchBuilder = MatchInfo.builder()
                    .id(match.getId())
                    .driverId(match.getDriver().getId())
                    .driverName(match.getDriver().getUser().getName())
                    .driverPhone(match.getDriver().getUser().getPhone())
                    .status(match.getStatus())
                    .matchedAt(match.getMatchedAt())
                    .arrivedAt(match.getArrivedAt())
                    .completedAt(match.getCompletedAt())
                    .finalPrice(match.getFinalPrice())
                    .workReportUrl(match.getWorkReportUrl());

            // 매칭된 기사의 첫 번째 ACTIVE 장비 정보 세팅
            match.getDriver().getEquipments().stream()
                    .filter(e -> e.getStatus() == Equipment.EquipmentStatus.ACTIVE)
                    .findFirst()
                    .ifPresent(e -> {
                        matchBuilder.vehicleNumber(e.getVehicleNumber());
                        matchBuilder.equipmentTypeName(e.getType().getDisplayName());
                    });

            builder.match(matchBuilder.build());
        }

        // 기사용: 수락 가능 여부 계산
        if (driverEquipmentTypes != null) {
            boolean canAccept = true;
            String reason = null;

            // 1. 장비 타입 체크
            if (!driverEquipmentTypes.contains(request.getEquipmentType())) {
                canAccept = false;
                reason = "보유한 장비가 아닙니다";
            }
            // 2. 최소 평점 체크
            else if (request.getMinDriverRating() != null) {
                double rating = driverRating != null ? driverRating : 0.0;
                if (rating < request.getMinDriverRating()) {
                    canAccept = false;
                    reason = "평점 조건 미달 (최소 " + request.getMinDriverRating() + "점 필요)";
                }
            }
            // 3. 최소 차량 연식 체크
            if (canAccept && request.getMinVehicleYear() != null) {
                if (driverVehicleYear == null || driverVehicleYear < request.getMinVehicleYear()) {
                    canAccept = false;
                    reason = "차량 연식 조건 미달 (" + request.getMinVehicleYear() + "년식 이상 필요)";
                }
            }

            builder.canAccept(canAccept);
            builder.cannotAcceptReason(reason);
        }

        return builder.build();
    }
}
