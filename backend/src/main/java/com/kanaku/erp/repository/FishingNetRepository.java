package com.kanaku.erp.repository;

import com.kanaku.erp.entity.FishingNetEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FishingNetRepository extends JpaRepository<FishingNetEntity, Long> {
    List<FishingNetEntity> findByVesselIdOrderByIdDesc(Long vesselId);
    Optional<FishingNetEntity> findByLegacyUuid(String legacyUuid);
}
