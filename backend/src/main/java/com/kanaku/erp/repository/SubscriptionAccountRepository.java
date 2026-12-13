package com.kanaku.erp.repository;

import com.kanaku.erp.entity.SubscriptionAccountEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SubscriptionAccountRepository extends JpaRepository<SubscriptionAccountEntity, Long> {
    Optional<SubscriptionAccountEntity> findByOwnerUserId(Long ownerUserId);
    Optional<SubscriptionAccountEntity> findByReferralCode(String referralCode);
}
