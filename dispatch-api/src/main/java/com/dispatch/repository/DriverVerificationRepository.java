package com.dispatch.repository;

import com.dispatch.entity.DriverVerification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DriverVerificationRepository extends JpaRepository<DriverVerification, Long> {

    List<DriverVerification> findByDriverIdOrderByCreatedAtDesc(Long driverId);

    Optional<DriverVerification> findTopByDriverIdAndVerificationTypeOrderByCreatedAtDesc(
            Long driverId, DriverVerification.VerificationType verificationType);

    List<DriverVerification> findByDriverIdAndEquipmentIdOrderByCreatedAtDesc(Long driverId, Long equipmentId);

    List<DriverVerification> findByEquipmentIdOrderByCreatedAtDesc(Long equipmentId);
}
