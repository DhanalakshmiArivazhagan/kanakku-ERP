package com.kanaku.erp.repository;

import com.kanaku.erp.entity.PaymentOrderEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentOrderRepository extends JpaRepository<PaymentOrderEntity, Long> {
    Optional<PaymentOrderEntity> findByProviderOrderId(String providerOrderId);
    Optional<PaymentOrderEntity> findByIdempotencyKey(String idempotencyKey);
    List<PaymentOrderEntity> findByOwnerUserIdOrderByCreatedAtDesc(Long ownerUserId);
}
