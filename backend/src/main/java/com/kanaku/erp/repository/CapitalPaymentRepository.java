package com.kanaku.erp.repository;

import com.kanaku.erp.entity.CapitalPaymentEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CapitalPaymentRepository extends JpaRepository<CapitalPaymentEntity, Long> {
    List<CapitalPaymentEntity> findByCapitalPurchaseIdOrderByPaidAtDescIdDesc(Long capitalPurchaseId);
    List<CapitalPaymentEntity> findByShareholderIdOrderByPaidAtDescIdDesc(Long shareholderId);
}
