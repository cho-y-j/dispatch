package com.dispatch.repository;

import com.dispatch.entity.HeadOffice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface HeadOfficeRepository extends JpaRepository<HeadOffice, Long> {

    Optional<HeadOffice> findByDomain(String domain);
}
