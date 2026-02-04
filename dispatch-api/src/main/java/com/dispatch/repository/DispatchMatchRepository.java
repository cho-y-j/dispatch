package com.dispatch.repository;

import com.dispatch.entity.DispatchMatch;
import com.dispatch.entity.DispatchRequest;
import com.dispatch.entity.Driver;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface DispatchMatchRepository extends JpaRepository<DispatchMatch, Long> {

    Optional<DispatchMatch> findByRequest(DispatchRequest request);

    List<DispatchMatch> findByDriver(Driver driver);

    List<DispatchMatch> findByDriverAndStatus(Driver driver, DispatchMatch.MatchStatus status);

    @Query("SELECT m FROM DispatchMatch m WHERE m.driver = :driver ORDER BY m.matchedAt DESC")
    List<DispatchMatch> findByDriverOrderByMatchedAtDesc(@Param("driver") Driver driver);

    @Query("SELECT m FROM DispatchMatch m WHERE m.driver = :driver AND m.status NOT IN ('COMPLETED', 'SIGNED', 'CANCELLED')")
    List<DispatchMatch> findActiveMatchesByDriver(@Param("driver") Driver driver);

    @Query("SELECT m FROM DispatchMatch m WHERE m.driver = :driver AND m.status IN ('EN_ROUTE', 'ARRIVED', 'WORKING') ORDER BY m.matchedAt DESC")
    Optional<DispatchMatch> findActiveMatchByDriver(@Param("driver") Driver driver);

    @Query("SELECT m FROM DispatchMatch m WHERE m.request.id = :dispatchId")
    Optional<DispatchMatch> findByDispatchRequestId(@Param("dispatchId") Long dispatchId);

    @Query("SELECT m FROM DispatchMatch m WHERE m.driver.id = :driverId ORDER BY m.matchedAt DESC")
    List<DispatchMatch> findByDriverId(@Param("driverId") Long driverId);

    List<DispatchMatch> findByStatusIn(List<DispatchMatch.MatchStatus> statuses);

    @Query("SELECT m FROM DispatchMatch m WHERE m.status IN :statuses ORDER BY m.completedAt DESC")
    List<DispatchMatch> findByStatusInOrderByCompletedAtDesc(@Param("statuses") List<DispatchMatch.MatchStatus> statuses);

    @Query("SELECT COUNT(m) FROM DispatchMatch m WHERE m.driver.id = :driverId AND m.request.company.id = :companyId AND m.status IN ('COMPLETED', 'SIGNED')")
    Integer countCompletedByDriverIdAndCompanyId(@Param("driverId") Long driverId, @Param("companyId") Long companyId);

    @Query("SELECT m FROM DispatchMatch m WHERE m.request.company.id = :companyId ORDER BY m.matchedAt DESC")
    List<DispatchMatch> findByCompanyId(@Param("companyId") Long companyId);

    // ========================================
    // 기간 기반 쿼리 (정산용)
    // ========================================

    // 전체 기간별 매치 조회 (Admin용)
    @Query("SELECT m FROM DispatchMatch m WHERE m.request.workDate BETWEEN :startDate AND :endDate ORDER BY m.matchedAt DESC")
    List<DispatchMatch> findByDateRange(
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate);

    // 특정 기사의 기간별 매치 조회
    @Query("SELECT m FROM DispatchMatch m WHERE m.driver.id = :driverId AND m.request.workDate BETWEEN :startDate AND :endDate ORDER BY m.matchedAt DESC")
    List<DispatchMatch> findByDriverIdAndDateRange(
            @Param("driverId") Long driverId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate);

    // 특정 발주처의 기간별 매치 조회
    @Query("SELECT m FROM DispatchMatch m WHERE m.request.company.id = :companyId AND m.request.workDate BETWEEN :startDate AND :endDate ORDER BY m.matchedAt DESC")
    List<DispatchMatch> findByCompanyIdAndDateRange(
            @Param("companyId") Long companyId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate);

    // 특정 발주처에서 특정 기사의 기간별 매치 조회
    @Query("SELECT m FROM DispatchMatch m WHERE m.request.company.id = :companyId AND m.driver.id = :driverId AND m.request.workDate BETWEEN :startDate AND :endDate ORDER BY m.matchedAt DESC")
    List<DispatchMatch> findByCompanyIdAndDriverIdAndDateRange(
            @Param("companyId") Long companyId,
            @Param("driverId") Long driverId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate);
}
