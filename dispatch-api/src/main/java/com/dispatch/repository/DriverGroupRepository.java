package com.dispatch.repository;

import com.dispatch.entity.DriverGroup;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DriverGroupRepository extends JpaRepository<DriverGroup, Long> {

    Optional<DriverGroup> findByBusinessRegistrationNumber(String businessRegistrationNumber);

    boolean existsByBusinessRegistrationNumber(String businessRegistrationNumber);

    List<DriverGroup> findByStatus(DriverGroup.DriverGroupStatus status);

    List<DriverGroup> findByVerificationStatus(DriverGroup.VerificationStatus verificationStatus);

    @Query("SELECT dg FROM DriverGroup dg WHERE dg.status = 'PENDING' ORDER BY dg.createdAt ASC")
    List<DriverGroup> findPendingDriverGroups();

    List<DriverGroup> findByStatusOrderByCreatedAtDesc(DriverGroup.DriverGroupStatus status);

    @Query("SELECT dg FROM DriverGroup dg WHERE dg.name LIKE %:keyword% OR dg.businessRegistrationNumber LIKE %:keyword%")
    List<DriverGroup> searchByKeyword(@Param("keyword") String keyword);

    @Query("SELECT dg FROM DriverGroup dg JOIN dg.members m WHERE m.id = :userId")
    Optional<DriverGroup> findByMembersUserId(@Param("userId") Long userId);
}
