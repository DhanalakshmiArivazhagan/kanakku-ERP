package com.kanaku.erp.repository;

import com.kanaku.erp.entity.CapitalShareholderEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CapitalShareholderRepository extends JpaRepository<CapitalShareholderEntity, Long> {
    List<CapitalShareholderEntity> findByCapitalPurchaseIdOrderByIdAsc(Long capitalPurchaseId);
    Optional<CapitalShareholderEntity> findByLegacyUuid(String legacyUuid);
}
