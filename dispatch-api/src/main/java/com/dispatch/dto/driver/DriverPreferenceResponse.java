package com.dispatch.dto.driver;

import com.dispatch.entity.DriverPreference;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DriverPreferenceResponse {

    private Long id;
    private Long driverId;

    // 선호 장비 타입 목록
    private List<String> preferredEquipmentTypes;

    // 최대 거리 (km)
    private Integer maxDistanceKm;

    // 기준 위치
    private Double baseLatitude;
    private Double baseLongitude;
    private String baseAddress;

    // 선호 지역 목록
    private List<String> preferredRegions;

    // 필터 활성화 여부
    private Boolean filterEnabled;

    // 조건 맞는 배차만 알림 받기
    private Boolean notifyOnlyMatching;

    // 긴급 배차 알림 받기
    private Boolean notifyUrgent;

    // 지정 배차 알림 받기
    private Boolean notifyPreferred;

    public static DriverPreferenceResponse from(DriverPreference preference) {
        if (preference == null) {
            return getDefault();
        }

        return DriverPreferenceResponse.builder()
                .id(preference.getId())
                .driverId(preference.getDriver().getId())
                .preferredEquipmentTypes(preference.getPreferredEquipmentTypesList())
                .maxDistanceKm(preference.getMaxDistanceKm())
                .baseLatitude(preference.getBaseLatitude())
                .baseLongitude(preference.getBaseLongitude())
                .baseAddress(preference.getBaseAddress())
                .preferredRegions(preference.getPreferredRegionsList())
                .filterEnabled(preference.getFilterEnabled())
                .notifyOnlyMatching(preference.getNotifyOnlyMatching())
                .notifyUrgent(preference.getNotifyUrgent())
                .notifyPreferred(preference.getNotifyPreferred())
                .build();
    }

    public static DriverPreferenceResponse getDefault() {
        return DriverPreferenceResponse.builder()
                .preferredEquipmentTypes(List.of())
                .maxDistanceKm(50)
                .preferredRegions(List.of())
                .filterEnabled(true)
                .notifyOnlyMatching(false)
                .notifyUrgent(true)
                .notifyPreferred(true)
                .build();
    }
}
