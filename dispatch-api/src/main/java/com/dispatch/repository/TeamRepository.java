package com.dispatch.repository;

import com.dispatch.entity.Team;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TeamRepository extends JpaRepository<Team, Long> {
    List<Team> findByCompanyIdOrderByCreatedAtAsc(Long companyId);
    boolean existsByNameAndCompanyId(String name, Long companyId);
}
