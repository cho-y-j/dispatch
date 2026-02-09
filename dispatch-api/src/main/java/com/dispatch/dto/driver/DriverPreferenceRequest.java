package com.dispatch.dto.driver;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DriverPreferenceRequest {

    // 선호 장비 타입 목록
    private List<String> preferredEquipmentTypes;

    // 최대 거리 (km)
    private Integer maxDistanceKm;

    // 기준 위치 (지도에서 선택)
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
}
