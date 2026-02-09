package com.dispatch.repository;

import com.dispatch.entity.DriverPreference;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DriverPreferenceRepository extends JpaRepository<DriverPreference, Long> {

    Optional<DriverPreference> findByDriverId(Long driverId);

    @Query("SELECT dp FROM DriverPreference dp " +
           "JOIN dp.driver d " +
           "JOIN d.user u " +
           "WHERE d.verificationStatus = 'VERIFIED' " +
           "AND d.isActive = true " +
           "AND u.status = 'APPROVED' " +
           "AND dp.filterEnabled = true")
    List<DriverPreference> findAllActiveWithFilter();

    @Query("SELECT dp FROM DriverPreference dp " +
           "JOIN dp.driver d " +
           "WHERE d.grade = :grade " +
           "AND d.verificationStatus = 'VERIFIED' " +
           "AND d.isActive = true")
    List<DriverPreference> findByDriverGrade(@Param("grade") String grade);
}
