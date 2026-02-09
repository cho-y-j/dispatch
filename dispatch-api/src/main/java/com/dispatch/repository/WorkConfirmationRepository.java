package com.dispatch.repository;

import com.dispatch.entity.WorkConfirmation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface WorkConfirmationRepository extends JpaRepository<WorkConfirmation, Long> {

    Optional<WorkConfirmation> findByDispatchMatchId(Long dispatchMatchId);

    boolean existsByDispatchMatchId(Long dispatchMatchId);
}
