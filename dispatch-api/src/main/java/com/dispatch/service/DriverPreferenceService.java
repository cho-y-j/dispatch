package com.dispatch.service;

import com.dispatch.dto.driver.DriverPreferenceRequest;
import com.dispatch.dto.driver.DriverPreferenceResponse;
import com.dispatch.entity.Driver;
import com.dispatch.entity.DriverPreference;
import com.dispatch.entity.Equipment;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.DriverPreferenceRepository;
import com.dispatch.repository.DriverRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class DriverPreferenceService {

    private final DriverPreferenceRepository preferenceRepository;
    private final DriverRepository driverRepository;

    @Transactional(readOnly = true)
    public DriverPreferenceResponse getPreference(Long userId) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        DriverPreference preference = preferenceRepository.findByDriverId(driver.getId())
                .orElse(null);

        if (preference == null) {
            // 기본값 반환
            DriverPreferenceResponse response = DriverPreferenceResponse.getDefault();
            response.setDriverId(driver.getId());
            return response;
        }

        return DriverPreferenceResponse.from(preference);
    }

    @Transactional
    public DriverPreferenceResponse updatePreference(Long userId, DriverPreferenceRequest request) {
        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> CustomException.notFound("기사 정보를 찾을 수 없습니다"));

        DriverPreference preference = preferenceRepository.findByDriverId(driver.getId())
                .orElse(DriverPreference.builder()
                        .driver(driver)
                        .build());

        // 필드 업데이트
        if (request.getPreferredEquipmentTypes() != null) {
            preference.setPreferredEquipmentTypesList(request.getPreferredEquipmentTypes());
        }
        if (request.getMaxDistanceKm() != null) {
            preference.setMaxDistanceKm(request.getMaxDistanceKm());
        }
        if (request.getBaseLatitude() != null) {
            preference.setBaseLatitude(request.getBaseLatitude());
        }
        if (request.getBaseLongitude() != null) {
            preference.setBaseLongitude(request.getBaseLongitude());
        }
        if (request.getBaseAddress() != null) {
            preference.setBaseAddress(request.getBaseAddress());
        }
        if (request.getPreferredRegions() != null) {
            preference.setPreferredRegionsList(request.getPreferredRegions());
        }
        if (request.getFilterEnabled() != null) {
            preference.setFilterEnabled(request.getFilterEnabled());
        }
        if (request.getNotifyOnlyMatching() != null) {
            preference.setNotifyOnlyMatching(request.getNotifyOnlyMatching());
        }
        if (request.getNotifyUrgent() != null) {
            preference.setNotifyUrgent(request.getNotifyUrgent());
        }
        if (request.getNotifyPreferred() != null) {
            preference.setNotifyPreferred(request.getNotifyPreferred());
        }

        preferenceRepository.save(preference);
        log.info("Driver preference updated: driverId={}", driver.getId());

        return DriverPreferenceResponse.from(preference);
    }

    /**
     * 배차 조건에 맞는 기사인지 확인
     */
    public boolean matchesDispatch(DriverPreference preference, String equipmentType,
                                   Double siteLat, Double siteLng, String siteAddress) {
        if (preference == null || !preference.getFilterEnabled()) {
            return true; // 필터 없으면 모두 매칭
        }

        // 장비 타입 체크
        List<String> preferredTypes = preference.getPreferredEquipmentTypesList();
        if (!preferredTypes.isEmpty() && !preferredTypes.contains(equipmentType)) {
            return false;
        }

        // 거리 체크 (기준 위치가 설정된 경우)
        if (preference.getBaseLatitude() != null && preference.getBaseLongitude() != null
            && siteLat != null && siteLng != null) {

            double distance = calculateDistance(
                preference.getBaseLatitude(), preference.getBaseLongitude(),
                siteLat, siteLng
            );

            if (distance > preference.getMaxDistanceKm()) {
                return false;
            }
        }

        // 지역 체크 (선호 지역이 설정된 경우)
        List<String> preferredRegions = preference.getPreferredRegionsList();
        if (!preferredRegions.isEmpty() && siteAddress != null) {
            boolean regionMatch = preferredRegions.stream()
                    .anyMatch(region -> siteAddress.contains(region));
            if (!regionMatch) {
                return false;
            }
        }

        return true;
    }

    /**
     * 기사가 해당 장비 타입을 보유하고 있는지 확인
     */
    public boolean hasEquipmentType(Driver driver, String equipmentType) {
        if (equipmentType == null) {
            return true;
        }

        return driver.getEquipments().stream()
                .anyMatch(eq -> eq.getType().name().equals(equipmentType)
                        && eq.getStatus() == Equipment.EquipmentStatus.ACTIVE);
    }

    /**
     * Haversine 공식을 사용한 거리 계산 (km)
     */
    private double calculateDistance(double lat1, double lon1, double lat2, double lon2) {
        final int R = 6371; // 지구 반경 (km)

        double latDistance = Math.toRadians(lat2 - lat1);
        double lonDistance = Math.toRadians(lon2 - lon1);

        double a = Math.sin(latDistance / 2) * Math.sin(latDistance / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(lonDistance / 2) * Math.sin(lonDistance / 2);

        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        return R * c;
    }
}
