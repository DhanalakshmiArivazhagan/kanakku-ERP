package com.kanaku.erp.repository;

import com.kanaku.erp.entity.MachineAssetEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MachineAssetRepository extends JpaRepository<MachineAssetEntity, Long> {
    List<MachineAssetEntity> findByVesselIdOrderByIdDesc(Long vesselId);
    Optional<MachineAssetEntity> findByLegacyUuid(String legacyUuid);
}
