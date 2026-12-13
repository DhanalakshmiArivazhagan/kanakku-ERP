package com.kanaku.erp.repository;

import com.kanaku.erp.entity.PaymentEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<PaymentEntity, Long> {
    Optional<PaymentEntity> findByProviderPaymentId(String providerPaymentId);
    List<PaymentEntity> findByOrderId(Long orderId);
    List<PaymentEntity> findByOwnerUserIdOrderByCreatedAtDesc(Long ownerUserId);
}
