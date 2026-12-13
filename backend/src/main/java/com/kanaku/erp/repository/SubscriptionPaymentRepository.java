package com.kanaku.erp.repository;

import com.kanaku.erp.entity.SubscriptionPaymentEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SubscriptionPaymentRepository extends JpaRepository<SubscriptionPaymentEntity, Long> {
    List<SubscriptionPaymentEntity> findBySubscriptionIdOrderByCreatedAtDesc(Long subscriptionId);
}
