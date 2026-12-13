package com.kanaku.erp.repository;

import com.kanaku.erp.entity.LegacyPayrollV1EntryEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LegacyPayrollV1EntryRepository extends JpaRepository<LegacyPayrollV1EntryEntity, Long> {
    List<LegacyPayrollV1EntryEntity> findByVesselIdOrderByIdAsc(Long vesselId);
    Optional<LegacyPayrollV1EntryEntity> findByVesselIdAndLegacyUuid(Long vesselId, String legacyUuid);
}
