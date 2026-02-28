package com.dispatch.repository;

import com.dispatch.entity.DispatchRequest;
import com.dispatch.entity.Equipment;
import com.dispatch.entity.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface DispatchRequestRepository extends JpaRepository<DispatchRequest, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT d FROM DispatchRequest d WHERE d.id = :id")
    Optional<DispatchRequest> findByIdForUpdate(@Param("id") Long id);

    List<DispatchRequest> findByRequester(User requester);

    List<DispatchRequest> findByStatus(DispatchRequest.DispatchStatus status);

    List<DispatchRequest> findByStatusAndEquipmentType(
            DispatchRequest.DispatchStatus status,
            Equipment.EquipmentType equipmentType);

    @Query("SELECT d FROM DispatchRequest d WHERE d.status = 'OPEN' AND d.workDate >= :today ORDER BY d.workDate, d.workTime")
    List<DispatchRequest> findAvailableDispatches(@Param("today") LocalDate today);

    @Query("SELECT d FROM DispatchRequest d WHERE d.status IN :statuses AND d.workDate >= :today ORDER BY d.workDate, d.createdAt DESC")
    List<DispatchRequest> findByStatusesAndWorkDateAfter(
            @Param("statuses") List<DispatchRequest.DispatchStatus> statuses,
            @Param("today") LocalDate today);

    @Query(value = """
        SELECT dr.* FROM dispatch_requests dr
        WHERE dr.status = 'OPEN'
        AND dr.work_date >= :today
        AND (6371 * acos(cos(radians(:lat)) * cos(radians(dr.latitude))
        * cos(radians(dr.longitude) - radians(:lng)) + sin(radians(:lat))
        * sin(radians(dr.latitude)))) <= :radius
        ORDER BY dr.work_date, dr.work_time
        """, nativeQuery = true)
    List<DispatchRequest> findNearbyAvailableDispatches(
            @Param("lat") Double latitude,
            @Param("lng") Double longitude,
            @Param("radius") Double radiusKm,
            @Param("today") LocalDate today);

    @Query(value = """
        SELECT dr.* FROM dispatch_requests dr
        WHERE dr.status IN ('OPEN','MATCHED','DEPARTED','IN_PROGRESS')
        AND dr.work_date >= :today
        AND (6371 * acos(cos(radians(:lat)) * cos(radians(dr.latitude))
        * cos(radians(dr.longitude) - radians(:lng)) + sin(radians(:lat))
        * sin(radians(dr.latitude)))) <= :radius
        ORDER BY dr.work_date, dr.created_at DESC
        """, nativeQuery = true)
    List<DispatchRequest> findNearbyByStatusesAndWorkDateAfter(
            @Param("lat") Double latitude,
            @Param("lng") Double longitude,
            @Param("radius") Double radiusKm,
            @Param("today") LocalDate today);

    @Query("SELECT d FROM DispatchRequest d WHERE d.company.id = :companyId ORDER BY d.createdAt DESC")
    List<DispatchRequest> findByCompanyId(@Param("companyId") Long companyId);

    @Query("SELECT d FROM DispatchRequest d WHERE d.team.id = :teamId ORDER BY d.createdAt DESC")
    List<DispatchRequest> findByTeamId(@Param("teamId") Long teamId);

    @Query("SELECT d FROM DispatchRequest d WHERE d.requester.id = :requesterId ORDER BY d.createdAt DESC")
    List<DispatchRequest> findByRequesterId(@Param("requesterId") Long requesterId);

    @Query("SELECT d FROM DispatchRequest d WHERE d.workCode.id = :workCodeId")
    java.util.Optional<DispatchRequest> findByWorkCodeId(@Param("workCodeId") Long workCodeId);

    @Query("SELECT d FROM DispatchRequest d WHERE d.status IN ('OPEN', 'MATCHED') AND d.workDate < :today")
    List<DispatchRequest> findExpiredDispatches(@Param("today") LocalDate today);

    List<DispatchRequest> findByLatitudeIsNull();

    @Query("SELECT MAX(d.updatedAt) FROM DispatchRequest d")
    LocalDateTime findLastUpdated();

    @Query("SELECT COUNT(d) FROM DispatchRequest d WHERE d.status = 'OPEN' AND d.createdAt <= :cutoff")
    long countOverdueDispatches(@Param("cutoff") LocalDateTime cutoff);
}
