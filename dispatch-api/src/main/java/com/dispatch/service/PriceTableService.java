package com.dispatch.service;

import com.dispatch.dto.price.*;
import com.dispatch.entity.Equipment;
import com.dispatch.entity.PriceTable;
import com.dispatch.exception.CustomException;
import com.dispatch.repository.PriceTableRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class PriceTableService {

    private final PriceTableRepository priceTableRepository;

    /**
     * 단가 조회 (쿼리 파라미터 기반)
     */
    @Transactional(readOnly = true)
    public PriceLookupResponse lookupPrice(PriceLookupRequest request) {
        PriceTable priceTable;

        if (request.getEquipmentType() == Equipment.EquipmentType.AERIAL_PLATFORM) {
            // 고소작업대: meter 기준 조회
            if (request.getMeter() == null) {
                throw CustomException.badRequest("고소작업대의 경우 미터 값이 필요합니다");
            }
            priceTable = priceTableRepository
                    .findByEquipmentTypeAndMeterAndDurationTypeAndDurationValueAndIsActiveTrue(
                            request.getEquipmentType(),
                            request.getMeter(),
                            request.getDurationType(),
                            request.getDurationValue()
                    )
                    .orElseThrow(() -> CustomException.notFound("해당 조건의 단가 정보를 찾을 수 없습니다"));
        } else if (request.getEquipmentType() == Equipment.EquipmentType.HIGH_LIFT_TRUCK) {
            // 고소작업차: tonnage 기준 조회
            if (request.getTonnage() == null) {
                throw CustomException.badRequest("고소작업차의 경우 톤수 값이 필요합니다");
            }
            priceTable = priceTableRepository
                    .findByEquipmentTypeAndTonnageAndDurationTypeAndDurationValueAndIsActiveTrue(
                            request.getEquipmentType(),
                            request.getTonnage(),
                            request.getDurationType(),
                            request.getDurationValue()
                    )
                    .orElseThrow(() -> CustomException.notFound("해당 조건의 단가 정보를 찾을 수 없습니다"));
        } else {
            throw CustomException.badRequest("지원하지 않는 장비 타입입니다");
        }

        return PriceLookupResponse.builder()
                .basePrice(priceTable.getBasePrice())
                .equipmentTypeName(priceTable.getEquipmentType().getDisplayName())
                .meter(priceTable.getMeter())
                .tonnage(priceTable.getTonnage())
                .durationType(priceTable.getDurationType().name())
                .durationValue(priceTable.getDurationValue())
                .build();
    }

    /**
     * 옵션 목록 조회 (드롭다운용)
     */
    @Transactional(readOnly = true)
    public PriceOptionsResponse getOptions() {
        // 고소작업대 옵션
        List<Integer> meters = priceTableRepository
                .findDistinctMetersByEquipmentType(Equipment.EquipmentType.AERIAL_PLATFORM);
        List<Integer> aerialDays = priceTableRepository
                .findDistinctDurationValuesByEquipmentTypeAndDurationType(
                        Equipment.EquipmentType.AERIAL_PLATFORM,
                        PriceTable.DurationType.DAY
                );

        // 고소작업차 옵션
        List<String> tonnages = priceTableRepository
                .findDistinctTonnagesByEquipmentType(Equipment.EquipmentType.HIGH_LIFT_TRUCK);
        List<Integer> truckHours = priceTableRepository
                .findDistinctDurationValuesByEquipmentTypeAndDurationType(
                        Equipment.EquipmentType.HIGH_LIFT_TRUCK,
                        PriceTable.DurationType.HOUR
                );

        return PriceOptionsResponse.builder()
                .aerialPlatform(PriceOptionsResponse.AerialPlatformOptions.builder()
                        .meters(meters)
                        .durations(PriceOptionsResponse.DurationOptions.builder()
                                .type("DAY")
                                .values(aerialDays)
                                .build())
                        .build())
                .highLiftTruck(PriceOptionsResponse.HighLiftTruckOptions.builder()
                        .tonnages(tonnages)
                        .durations(PriceOptionsResponse.DurationOptions.builder()
                                .type("HOUR")
                                .values(truckHours)
                                .build())
                        .build())
                .build();
    }

    // ========== Admin CRUD ==========

    /**
     * 전체 단가 목록 (Admin)
     */
    @Transactional(readOnly = true)
    public List<PriceTableResponse> getAllPrices() {
        return priceTableRepository.findAllByOrderByEquipmentTypeAscMeterAscTonnageAscDurationValueAsc()
                .stream()
                .map(PriceTableResponse::from)
                .toList();
    }

    /**
     * 활성 단가 목록
     */
    @Transactional(readOnly = true)
    public List<PriceTableResponse> getActivePrices() {
        return priceTableRepository.findByIsActiveTrueOrderByEquipmentTypeAscMeterAscTonnageAscDurationValueAsc()
                .stream()
                .map(PriceTableResponse::from)
                .toList();
    }

    /**
     * 장비 타입별 단가 목록
     */
    @Transactional(readOnly = true)
    public List<PriceTableResponse> getPricesByEquipmentType(Equipment.EquipmentType equipmentType) {
        return priceTableRepository
                .findByEquipmentTypeAndIsActiveTrueOrderByMeterAscTonnageAscDurationValueAsc(equipmentType)
                .stream()
                .map(PriceTableResponse::from)
                .toList();
    }

    /**
     * 단가 상세 조회
     */
    @Transactional(readOnly = true)
    public PriceTableResponse getPrice(Long id) {
        PriceTable priceTable = priceTableRepository.findById(id)
                .orElseThrow(() -> CustomException.notFound("단가 정보를 찾을 수 없습니다"));
        return PriceTableResponse.from(priceTable);
    }

    /**
     * 단가 생성
     */
    @Transactional
    public PriceTableResponse createPrice(PriceTableRequest request) {
        // 중복 체크
        validateDuplicate(request, null);

        PriceTable priceTable = PriceTable.builder()
                .equipmentType(request.getEquipmentType())
                .meter(request.getMeter())
                .tonnage(request.getTonnage())
                .durationType(request.getDurationType())
                .durationValue(request.getDurationValue())
                .basePrice(request.getBasePrice())
                .isActive(true)
                .build();

        priceTableRepository.save(priceTable);
        log.info("Price created: id={}, equipmentType={}, meter={}, tonnage={}, duration={}{}",
                priceTable.getId(),
                priceTable.getEquipmentType(),
                priceTable.getMeter(),
                priceTable.getTonnage(),
                priceTable.getDurationValue(),
                priceTable.getDurationType() == PriceTable.DurationType.DAY ? "일" : "시간");

        return PriceTableResponse.from(priceTable);
    }

    /**
     * 단가 수정
     */
    @Transactional
    public PriceTableResponse updatePrice(Long id, PriceTableRequest request) {
        PriceTable priceTable = priceTableRepository.findById(id)
                .orElseThrow(() -> CustomException.notFound("단가 정보를 찾을 수 없습니다"));

        // 중복 체크 (자기 자신 제외)
        validateDuplicate(request, id);

        priceTable.setEquipmentType(request.getEquipmentType());
        priceTable.setMeter(request.getMeter());
        priceTable.setTonnage(request.getTonnage());
        priceTable.setDurationType(request.getDurationType());
        priceTable.setDurationValue(request.getDurationValue());
        priceTable.setBasePrice(request.getBasePrice());

        log.info("Price updated: id={}", id);

        return PriceTableResponse.from(priceTable);
    }

    /**
     * 단가 삭제 (비활성화)
     */
    @Transactional
    public void deletePrice(Long id) {
        PriceTable priceTable = priceTableRepository.findById(id)
                .orElseThrow(() -> CustomException.notFound("단가 정보를 찾을 수 없습니다"));

        priceTable.setIsActive(false);
        log.info("Price deactivated: id={}", id);
    }

    /**
     * 중복 체크
     */
    private void validateDuplicate(PriceTableRequest request, Long excludeId) {
        boolean exists;

        if (request.getEquipmentType() == Equipment.EquipmentType.AERIAL_PLATFORM) {
            exists = priceTableRepository
                    .existsByEquipmentTypeAndMeterAndDurationTypeAndDurationValueAndIsActiveTrue(
                            request.getEquipmentType(),
                            request.getMeter(),
                            request.getDurationType(),
                            request.getDurationValue()
                    );
        } else {
            exists = priceTableRepository
                    .existsByEquipmentTypeAndTonnageAndDurationTypeAndDurationValueAndIsActiveTrue(
                            request.getEquipmentType(),
                            request.getTonnage(),
                            request.getDurationType(),
                            request.getDurationValue()
                    );
        }

        if (exists && excludeId == null) {
            throw CustomException.conflict("이미 동일한 조건의 단가가 존재합니다");
        }
    }
}
