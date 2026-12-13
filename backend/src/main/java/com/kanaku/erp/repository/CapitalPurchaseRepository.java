package com.kanaku.erp.repository;

import com.kanaku.erp.entity.CapitalPurchaseEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CapitalPurchaseRepository extends JpaRepository<CapitalPurchaseEntity, Long> {
    List<CapitalPurchaseEntity> findByVesselIdOrderByIdDesc(Long vesselId);
    Optional<CapitalPurchaseEntity> findByLegacyUuid(String legacyUuid);
}
