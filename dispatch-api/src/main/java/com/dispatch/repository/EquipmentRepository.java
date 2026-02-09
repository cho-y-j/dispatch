package com.dispatch.repository;

import com.dispatch.entity.DriverGroup;
import com.dispatch.entity.Equipment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface EquipmentRepository extends JpaRepository<Equipment, Long> {
    List<Equipment> findByDriverGroup(DriverGroup driverGroup);
    List<Equipment> findByDriverGroupId(Long driverGroupId);
    List<Equipment> findByType(Equipment.EquipmentType type);
    List<Equipment> findByDriverGroupAndStatus(DriverGroup driverGroup, Equipment.EquipmentStatus status);
}
