package com.dispatch.repository;

import com.dispatch.entity.DriverRating;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DriverRatingRepository extends JpaRepository<DriverRating, Long> {

    List<DriverRating> findByDriverIdOrderByCreatedAtDesc(Long driverId);

    List<DriverRating> findByCompanyIdOrderByCreatedAtDesc(Long companyId);

    Optional<DriverRating> findByDispatchId(Long dispatchId);

    boolean existsByDispatchId(Long dispatchId);

    @Query("SELECT AVG(r.rating) FROM DriverRating r WHERE r.driverId = :driverId")
    Double getAverageRatingByDriverId(@Param("driverId") Long driverId);

    @Query("SELECT COUNT(r) FROM DriverRating r WHERE r.driverId = :driverId")
    Integer countByDriverId(@Param("driverId") Long driverId);

    @Query("SELECT r FROM DriverRating r WHERE r.driverId = :driverId ORDER BY r.createdAt DESC")
    List<DriverRating> findRecentRatingsByDriverId(@Param("driverId") Long driverId);

    // 평가자가 준 모든 평가
    List<DriverRating> findByRaterUserIdOrderByCreatedAtDesc(Long raterUserId);

    // 특정 발주처가 특정 기사에게 준 평가 목록
    List<DriverRating> findByCompanyIdAndDriverIdOrderByCreatedAtDesc(Long companyId, Long driverId);

    // 특정 발주처가 특정 기사에게 준 평가 수
    @Query("SELECT COUNT(r) FROM DriverRating r WHERE r.companyId = :companyId AND r.driverId = :driverId")
    Integer countByCompanyIdAndDriverId(@Param("companyId") Long companyId, @Param("driverId") Long driverId);

    // 특정 발주처가 특정 기사에게 준 평균 별점
    @Query("SELECT AVG(r.rating) FROM DriverRating r WHERE r.companyId = :companyId AND r.driverId = :driverId")
    Double getAverageRatingByCompanyIdAndDriverId(@Param("companyId") Long companyId, @Param("driverId") Long driverId);
}
