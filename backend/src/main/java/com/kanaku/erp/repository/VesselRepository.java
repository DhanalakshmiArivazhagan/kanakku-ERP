package com.kanaku.erp.repository;

import com.kanaku.erp.entity.VesselEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VesselRepository extends JpaRepository<VesselEntity, Long> {
    List<VesselEntity> findByOwnerUserIdOrderByIdAsc(Long ownerUserId);
    Optional<VesselEntity> findByLegacyUuid(String legacyUuid);
    List<VesselEntity> findByIdInOrderByIdAsc(List<Long> ids);
}
