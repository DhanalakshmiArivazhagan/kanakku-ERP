package com.kanaku.erp.repository;

import com.kanaku.erp.entity.PaymentWebhookEventEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentWebhookEventRepository extends JpaRepository<PaymentWebhookEventEntity, Long> {
    Optional<PaymentWebhookEventEntity> findByProviderEventId(String providerEventId);
}
