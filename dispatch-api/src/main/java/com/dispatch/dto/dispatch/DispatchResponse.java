package com.dispatch.dto.dispatch;

import com.dispatch.entity.DispatchMatch;
import com.dispatch.entity.DispatchRequest;
import com.dispatch.entity.Equipment;
import com.dispatch.entity.User;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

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
    private String tonnage;

    // 요금
    private BigDecimal price;
    private Boolean priceNegotiable;

    // 코드 번호
    private String codeNumber;

    // 설치 협력사 정보
    private Long companyId;
    private String companyName;
    private String headOfficeName;

    // 상태
    private DispatchRequest.DispatchStatus status;

    // 매칭 정보
    private MatchInfo match;

    private LocalDateTime createdAt;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class StaffInfo {
        private Long id;
        private String name;
        private String phone;
        private String role;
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
        private LocalDateTime departedAt;
        private LocalDateTime workStartedAt;
        private String workNotes;
        private BigDecimal finalPrice;
        private String workReportUrl;
        private List<String> workPhotos;

        // 설치 협력사 서명 확인
        private Boolean companyConfirmed;

        // ETA 정보
        private Integer etaDurationSeconds;
        private Integer etaDistanceMeters;
        private Integer etaDurationMinutes;
        private Double etaDistanceKm;
        private Double driverLatitude;
        private Double driverLongitude;
        private LocalDateTime etaUpdatedAt;
    }

    public static DispatchResponse from(DispatchRequest request) {
        return from(request, null);
    }

    public static DispatchResponse from(DispatchRequest request, DispatchMatch match) {
        DispatchResponseBuilder builder = DispatchResponse.builder()
                .id(request.getId())
                .staff(StaffInfo.builder()
                        .id(request.getRequester().getId())
                        .name(request.getRequester().getName())
                        .phone(request.getRequester().getPhone())
                        .role(request.getRequester().getRole().name())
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
                .tonnage(request.getTonnage())
                .price(request.getPrice())
                .priceNegotiable(request.getPriceNegotiable())
                .codeNumber(request.getCodeNumber())
                .companyId(request.getCompany() != null ? request.getCompany().getId() : null)
                .companyName(request.getCompany() != null ? request.getCompany().getName() : null)
                .headOfficeName(request.getCompany() != null && request.getCompany().getHeadOffice() != null
                        ? request.getCompany().getHeadOffice().getName() : null)
                .status(request.getStatus())
                .createdAt(request.getCreatedAt());

        if (match != null) {
            builder.match(MatchInfo.builder()
                    .id(match.getId())
                    .driverId(match.getExecutor().getId())
                    .driverName(match.getExecutor().getName())
                    .driverPhone(match.getExecutor().getPhone())
                    .status(match.getStatus())
                    .matchedAt(match.getMatchedAt())
                    .arrivedAt(match.getArrivedAt())
                    .departedAt(match.getDepartedAt())
                    .workStartedAt(match.getWorkStartedAt())
                    .completedAt(match.getCompletedAt())
                    .finalPrice(match.getFinalPrice())
                    .workReportUrl(match.getWorkReportUrl())
                    .workNotes(match.getWorkNotes())
                    .workPhotos(parseWorkPhotos(match.getWorkPhotos()))
                    .companyConfirmed(match.getCompanyConfirmed())
                    .etaDurationSeconds(match.getEtaDurationSeconds())
                    .etaDistanceMeters(match.getEtaDistanceMeters())
                    .etaDurationMinutes(match.getEtaDurationSeconds() != null ? (int) Math.ceil(match.getEtaDurationSeconds() / 60.0) : null)
                    .etaDistanceKm(match.getEtaDistanceMeters() != null ? Math.round(match.getEtaDistanceMeters() / 100.0) / 10.0 : null)
                    .driverLatitude(match.getDriverLatitude())
                    .driverLongitude(match.getDriverLongitude())
                    .etaUpdatedAt(match.getEtaUpdatedAt())
                    .build());
        }

        return builder.build();
    }

    private static List<String> parseWorkPhotos(String workPhotos) {
        if (workPhotos == null || workPhotos.isBlank()) return List.of();
        try {
            // JSON array: ["url1","url2"]
            String trimmed = workPhotos.trim();
            if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
                trimmed = trimmed.substring(1, trimmed.length() - 1);
                if (trimmed.isBlank()) return List.of();
                return java.util.Arrays.stream(trimmed.split(","))
                        .map(s -> s.trim().replaceAll("^\"|\"$", ""))
                        .filter(s -> !s.isBlank())
                        .toList();
            }
            return List.of(workPhotos);
        } catch (Exception e) {
            return List.of();
        }
    }
}
