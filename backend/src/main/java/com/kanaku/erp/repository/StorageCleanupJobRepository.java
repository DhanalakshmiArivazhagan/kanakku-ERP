package com.kanaku.erp.repository;

import com.kanaku.erp.entity.StorageCleanupJobEntity;
import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StorageCleanupJobRepository extends JpaRepository<StorageCleanupJobEntity, Long> {
    List<StorageCleanupJobEntity> findTop20ByStatusAndNextAttemptAtLessThanEqualOrderByNextAttemptAtAsc(String status, Instant now);
}
