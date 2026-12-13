package com.kanaku.erp.repository;

import com.kanaku.erp.entity.AdminAuditEntity;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AdminAuditRepository extends JpaRepository<AdminAuditEntity, Long> {
    Page<AdminAuditEntity> findAllByOrderByAtDescIdDesc(Pageable pageable);
    Optional<AdminAuditEntity> findByLegacyUuid(String legacyUuid);
}
