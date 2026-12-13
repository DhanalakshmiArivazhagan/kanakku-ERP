package com.kanaku.erp.repository;

import com.kanaku.erp.entity.InventoryMovementEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InventoryMovementRepository extends JpaRepository<InventoryMovementEntity, Long> {
    List<InventoryMovementEntity> findByItemIdOrderByMovedAtDescIdDesc(Long itemId);
}
