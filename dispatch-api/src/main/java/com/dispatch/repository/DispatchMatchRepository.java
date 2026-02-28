package com.dispatch.repository;

import com.dispatch.entity.DispatchMatch;
import com.dispatch.entity.DispatchRequest;
import com.dispatch.entity.DriverGroup;
import com.dispatch.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DispatchMatchRepository extends JpaRepository<DispatchMatch, Long> {

    Optional<DispatchMatch> findByRequest(DispatchRequest request);

    // 조직(DriverGroup) 기준 조회
    List<DispatchMatch> findByDriverGroup(DriverGroup driverGroup);

    List<DispatchMatch> findByDriverGroupAndStatus(DriverGroup driverGroup, DispatchMatch.MatchStatus status);

    @Query("SELECT m FROM DispatchMatch m WHERE m.driverGroup = :driverGroup ORDER BY m.matchedAt DESC")
    List<DispatchMatch> findByDriverGroupOrderByMatchedAtDesc(@Param("driverGroup") DriverGroup driverGroup);

    @Query("SELECT m FROM DispatchMatch m WHERE m.driverGroup.id = :driverGroupId ORDER BY m.matchedAt DESC")
    List<DispatchMatch> findByDriverGroupId(@Param("driverGroupId") Long driverGroupId);

    // 실제 수행자(executor) 기준 조회
    List<DispatchMatch> findByExecutor(User executor);

    List<DispatchMatch> findByExecutorAndStatus(User executor, DispatchMatch.MatchStatus status);

    @Query("SELECT m FROM DispatchMatch m WHERE m.executor = :executor AND m.status NOT IN ('COMPLETED', 'SIGNED', 'CANCELLED')")
    List<DispatchMatch> findActiveMatchesByExecutor(@Param("executor") User executor);

    @Query("SELECT m FROM DispatchMatch m WHERE m.executor = :executor AND m.status IN ('EN_ROUTE', 'ARRIVED', 'WORKING') ORDER BY m.matchedAt DESC")
    Optional<DispatchMatch> findActiveMatchByExecutor(@Param("executor") User executor);

    @Query("SELECT m FROM DispatchMatch m WHERE m.executor.id = :executorId ORDER BY m.matchedAt DESC")
    List<DispatchMatch> findByExecutorId(@Param("executorId") Long executorId);

    // 배차 요청 기준 조회
    @Query("SELECT m FROM DispatchMatch m WHERE m.request.id = :dispatchId")
    Optional<DispatchMatch> findByDispatchRequestId(@Param("dispatchId") Long dispatchId);

    // 상태 기준 조회
    List<DispatchMatch> findByStatusIn(List<DispatchMatch.MatchStatus> statuses);

    @Query("SELECT m FROM DispatchMatch m WHERE m.status IN :statuses ORDER BY m.completedAt DESC")
    List<DispatchMatch> findByStatusInOrderByCompletedAtDesc(@Param("statuses") List<DispatchMatch.MatchStatus> statuses);

    // 회사별 장비 공급사(DriverGroup) 작업 횟수 카운트
    @Query("SELECT m.driverGroup.id, COUNT(m) FROM DispatchMatch m " +
           "WHERE m.request.company.id = :companyId " +
           "AND m.status IN ('COMPLETED', 'SIGNED') " +
           "GROUP BY m.driverGroup.id")
    List<Object[]> countCompletedByCompanyGroupByDriverGroup(@Param("companyId") Long companyId);

    // 장비 사용 중 여부 체크 (진행 중인 배차가 있는지)
    @Query("SELECT m FROM DispatchMatch m WHERE m.equipment.id = :equipmentId AND m.status IN :statuses")
    Optional<DispatchMatch> findActiveByEquipmentId(@Param("equipmentId") Long equipmentId,
        @Param("statuses") List<DispatchMatch.MatchStatus> statuses);

    // 장비 참조 여부 (배차 이력이 있는지)
    boolean existsByEquipmentId(Long equipmentId);
}
