package com.kanaku.erp.repository;

import com.kanaku.erp.entity.PayrollAuditEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PayrollAuditRepository extends JpaRepository<PayrollAuditEntity, Long> {
    List<PayrollAuditEntity> findByVesselIdOrderByAtDescIdDesc(Long vesselId);
    Optional<PayrollAuditEntity> findByLegacyUuid(String legacyUuid);
}
