package com.kanaku.erp.repository;

import com.kanaku.erp.entity.SubscriptionEntity;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SubscriptionRepository extends JpaRepository<SubscriptionEntity, Long> {
    List<SubscriptionEntity> findByOwnerUserIdOrderByCreatedAtDesc(Long ownerUserId);
    List<SubscriptionEntity> findByVesselIdAndStatusAndExpiresAtAfter(Long vesselId, String status, Instant now);
    Optional<SubscriptionEntity> findByLegacyUuid(String legacyUuid);
}
