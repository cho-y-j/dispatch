package com.dispatch.repository;

import com.dispatch.entity.PendingNotification;
import com.dispatch.entity.Driver;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface PendingNotificationRepository extends JpaRepository<PendingNotification, Long> {

    @Query("SELECT pn FROM PendingNotification pn " +
           "WHERE pn.processed = false " +
           "AND pn.scheduledAt <= :now " +
           "ORDER BY pn.scheduledAt ASC")
    List<PendingNotification> findPendingToProcess(@Param("now") LocalDateTime now);

    @Query("SELECT pn FROM PendingNotification pn " +
           "WHERE pn.dispatch.id = :dispatchId " +
           "AND pn.processed = false")
    List<PendingNotification> findUnprocessedByDispatchId(@Param("dispatchId") Long dispatchId);

    @Modifying
    @Query("UPDATE PendingNotification pn SET pn.processed = true, pn.processedAt = :now " +
           "WHERE pn.dispatch.id = :dispatchId AND pn.processed = false")
    void cancelByDispatchId(@Param("dispatchId") Long dispatchId, @Param("now") LocalDateTime now);

    void deleteByDispatchId(Long dispatchId);
}
