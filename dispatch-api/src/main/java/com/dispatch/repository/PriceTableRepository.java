package com.dispatch.repository;

import com.dispatch.entity.Equipment;
import com.dispatch.entity.PriceTable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PriceTableRepository extends JpaRepository<PriceTable, Long> {

    // 고소작업대 단가 조회 (meter 기준)
    Optional<PriceTable> findByEquipmentTypeAndMeterAndDurationTypeAndDurationValueAndIsActiveTrue(
            Equipment.EquipmentType equipmentType,
            Integer meter,
            PriceTable.DurationType durationType,
            Integer durationValue
    );

    // 고소작업차 단가 조회 (tonnage 기준)
    Optional<PriceTable> findByEquipmentTypeAndTonnageAndDurationTypeAndDurationValueAndIsActiveTrue(
            Equipment.EquipmentType equipmentType,
            String tonnage,
            PriceTable.DurationType durationType,
            Integer durationValue
    );

    // 장비 타입별 활성 목록
    List<PriceTable> findByEquipmentTypeAndIsActiveTrueOrderByMeterAscTonnageAscDurationValueAsc(
            Equipment.EquipmentType equipmentType
    );

    // 전체 활성 목록
    List<PriceTable> findByIsActiveTrueOrderByEquipmentTypeAscMeterAscTonnageAscDurationValueAsc();

    // 전체 목록 (Admin용, 비활성 포함)
    List<PriceTable> findAllByOrderByEquipmentTypeAscMeterAscTonnageAscDurationValueAsc();

    // 중복 체크: 고소작업대
    boolean existsByEquipmentTypeAndMeterAndDurationTypeAndDurationValueAndIsActiveTrue(
            Equipment.EquipmentType equipmentType,
            Integer meter,
            PriceTable.DurationType durationType,
            Integer durationValue
    );

    // 중복 체크: 고소작업차
    boolean existsByEquipmentTypeAndTonnageAndDurationTypeAndDurationValueAndIsActiveTrue(
            Equipment.EquipmentType equipmentType,
            String tonnage,
            PriceTable.DurationType durationType,
            Integer durationValue
    );

    // 고유 미터 값 조회
    @Query("SELECT DISTINCT p.meter FROM PriceTable p WHERE p.equipmentType = :type AND p.meter IS NOT NULL AND p.isActive = true ORDER BY p.meter")
    List<Integer> findDistinctMetersByEquipmentType(@Param("type") Equipment.EquipmentType type);

    // 고유 톤수 값 조회
    @Query("SELECT DISTINCT p.tonnage FROM PriceTable p WHERE p.equipmentType = :type AND p.tonnage IS NOT NULL AND p.isActive = true ORDER BY p.tonnage")
    List<String> findDistinctTonnagesByEquipmentType(@Param("type") Equipment.EquipmentType type);

    // 고유 시간/일수 값 조회
    @Query("SELECT DISTINCT p.durationValue FROM PriceTable p WHERE p.equipmentType = :type AND p.durationType = :durationType AND p.isActive = true ORDER BY p.durationValue")
    List<Integer> findDistinctDurationValuesByEquipmentTypeAndDurationType(
            @Param("type") Equipment.EquipmentType type,
            @Param("durationType") PriceTable.DurationType durationType
    );
}
