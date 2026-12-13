package com.kanaku.erp.repository;

import com.kanaku.erp.entity.InventoryItemEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InventoryItemRepository extends JpaRepository<InventoryItemEntity, Long> {
    List<InventoryItemEntity> findByVesselIdOrderByNameAsc(Long vesselId);
    Optional<InventoryItemEntity> findByLegacyUuid(String legacyUuid);
}
