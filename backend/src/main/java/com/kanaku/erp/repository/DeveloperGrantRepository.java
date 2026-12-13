package com.kanaku.erp.repository;

import com.kanaku.erp.entity.DeveloperGrantEntity;
import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DeveloperGrantRepository extends JpaRepository<DeveloperGrantEntity, Long> {
    Optional<DeveloperGrantEntity> findTopByStaffIdAndRevokedAtIsNullAndExpiresAtAfterOrderByCreatedAtDesc(
            Long staffId, Instant now);
}
