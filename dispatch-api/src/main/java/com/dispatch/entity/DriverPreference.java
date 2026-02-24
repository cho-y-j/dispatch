package com.dispatch.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "driver_preferences")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DriverPreference {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "driver_id", nullable = false, unique = true)
    private Driver driver;

    // 선호 장비 타입들 (쉼표로 구분하여 저장)
    @Column(name = "preferred_equipment_types")
    private String preferredEquipmentTypes;

    // 최대 거리 (km)
    @Column(name = "max_distance_km")
    @Builder.Default
    private Integer maxDistanceKm = 50;

    // 기준 위치 (장비 공급사가 설정한 출발 위치)
    @Column(name = "base_latitude")
    private Double baseLatitude;

    @Column(name = "base_longitude")
    private Double baseLongitude;

    // 기준 위치 주소
    @Column(name = "base_address")
    private String baseAddress;

    // 선호 지역 (시/도 단위, 쉼표로 구분)
    @Column(name = "preferred_regions")
    private String preferredRegions;

    // 필터 활성화 여부
    @Column(name = "filter_enabled")
    @Builder.Default
    private Boolean filterEnabled = true;

    // 조건 맞는 배차만 알림 받기
    @Column(name = "notify_only_matching")
    @Builder.Default
    private Boolean notifyOnlyMatching = false;

    // 긴급 배차 알림 받기
    @Column(name = "notify_urgent")
    @Builder.Default
    private Boolean notifyUrgent = true;

    // 지정 배차 알림 받기
    @Column(name = "notify_preferred")
    @Builder.Default
    private Boolean notifyPreferred = true;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    // 선호 장비 타입 목록 반환
    public List<String> getPreferredEquipmentTypesList() {
        if (preferredEquipmentTypes == null || preferredEquipmentTypes.isEmpty()) {
            return new ArrayList<>();
        }
        return List.of(preferredEquipmentTypes.split(","));
    }

    // 선호 장비 타입 설정
    public void setPreferredEquipmentTypesList(List<String> types) {
        if (types == null || types.isEmpty()) {
            this.preferredEquipmentTypes = null;
        } else {
            this.preferredEquipmentTypes = String.join(",", types);
        }
    }

    // 선호 지역 목록 반환
    public List<String> getPreferredRegionsList() {
        if (preferredRegions == null || preferredRegions.isEmpty()) {
            return new ArrayList<>();
        }
        return List.of(preferredRegions.split(","));
    }

    // 선호 지역 설정
    public void setPreferredRegionsList(List<String> regions) {
        if (regions == null || regions.isEmpty()) {
            this.preferredRegions = null;
        } else {
            this.preferredRegions = String.join(",", regions);
        }
    }
}
