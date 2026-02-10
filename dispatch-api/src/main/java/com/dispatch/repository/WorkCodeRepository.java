package com.dispatch.repository;

import com.dispatch.entity.WorkCode;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WorkCodeRepository extends JpaRepository<WorkCode, Long> {

    Optional<WorkCode> findByCode(String code);

    List<WorkCode> findByHeadOfficeIdOrderByCreatedAtDesc(Long headOfficeId);

    List<WorkCode> findByHeadOfficeIdAndStatus(Long headOfficeId, WorkCode.WorkCodeStatus status);

    List<WorkCode> findByTargetCompanyId(Long companyId);

    boolean existsByCode(String code);
}
