package com.kanaku.erp.repository;

import com.kanaku.erp.entity.SubscriptionPlanEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SubscriptionPlanRepository extends JpaRepository<SubscriptionPlanEntity, Long> {
    List<SubscriptionPlanEntity> findByActiveTrueOrderByPriceAsc();
    Optional<SubscriptionPlanEntity> findByCode(String code);
}
