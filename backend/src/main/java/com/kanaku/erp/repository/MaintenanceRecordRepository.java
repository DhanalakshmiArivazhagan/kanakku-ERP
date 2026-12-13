package com.kanaku.erp.repository;

import com.kanaku.erp.entity.MaintenanceRecordEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MaintenanceRecordRepository extends JpaRepository<MaintenanceRecordEntity, Long> {
    List<MaintenanceRecordEntity> findByAssetIdOrderByServiceAtDescIdDesc(Long assetId);
    Optional<MaintenanceRecordEntity> findByLegacyUuid(String legacyUuid);
}
