package com.kanaku.erp.repository;

import com.kanaku.erp.entity.DiscountRedemptionEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DiscountRedemptionRepository extends JpaRepository<DiscountRedemptionEntity, Long> {
    long countByDiscountId(Long discountId);
    long countByDiscountIdAndOwnerUserId(Long discountId, Long ownerUserId);
    Optional<DiscountRedemptionEntity> findByDiscountIdAndSubscriptionId(Long discountId, Long subscriptionId);
}
