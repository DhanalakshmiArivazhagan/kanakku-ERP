package com.kanaku.erp.repository;

import com.kanaku.erp.entity.LegacyPayrollV1PaymentEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LegacyPayrollV1PaymentRepository extends JpaRepository<LegacyPayrollV1PaymentEntity, Long> {
    List<LegacyPayrollV1PaymentEntity> findByEntryIdOrderByPaidDateAsc(Long entryId);
    Optional<LegacyPayrollV1PaymentEntity> findByEntryIdAndLegacyUuid(Long entryId, String legacyUuid);
}
