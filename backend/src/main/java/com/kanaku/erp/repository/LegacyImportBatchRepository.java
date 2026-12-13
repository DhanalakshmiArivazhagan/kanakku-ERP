package com.kanaku.erp.repository;

import com.kanaku.erp.entity.LegacyImportBatchEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LegacyImportBatchRepository extends JpaRepository<LegacyImportBatchEntity, Long> {
    Optional<LegacyImportBatchEntity> findByOwnerUserIdAndIdempotencyKey(Long ownerUserId, String idempotencyKey);
}
