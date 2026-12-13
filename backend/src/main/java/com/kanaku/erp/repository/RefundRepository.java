package com.kanaku.erp.repository;

import com.kanaku.erp.entity.RefundEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RefundRepository extends JpaRepository<RefundEntity, Long> {
    Optional<RefundEntity> findByProviderRefundId(String providerRefundId);
    List<RefundEntity> findByPaymentId(Long paymentId);
}
