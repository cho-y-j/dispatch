package com.dispatch.repository;

import com.dispatch.entity.Partnership;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PartnershipRepository extends JpaRepository<Partnership, Long> {

    Optional<Partnership> findByHeadOfficeIdAndCompanyId(Long headOfficeId, Long companyId);

    List<Partnership> findByHeadOfficeIdAndStatus(Long headOfficeId, Partnership.PartnershipStatus status);

    List<Partnership> findByCompanyIdAndStatus(Long companyId, Partnership.PartnershipStatus status);

    boolean existsByHeadOfficeIdAndCompanyIdAndStatus(Long headOfficeId, Long companyId, Partnership.PartnershipStatus status);
}
