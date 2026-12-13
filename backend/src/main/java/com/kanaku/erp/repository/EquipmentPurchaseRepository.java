package com.kanaku.erp.repository;

import com.kanaku.erp.entity.EquipmentPurchaseEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EquipmentPurchaseRepository extends JpaRepository<EquipmentPurchaseEntity, Long> {
    List<EquipmentPurchaseEntity> findByVesselIdOrderByPurchaseDateDescIdDesc(Long vesselId);
    Optional<EquipmentPurchaseEntity> findByLegacyUuid(String legacyUuid);
}
