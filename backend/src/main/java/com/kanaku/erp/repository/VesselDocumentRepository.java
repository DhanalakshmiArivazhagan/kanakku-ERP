package com.kanaku.erp.repository;

import com.kanaku.erp.entity.VesselDocumentEntity;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VesselDocumentRepository extends JpaRepository<VesselDocumentEntity, Long> {
    List<VesselDocumentEntity> findByVesselIdOrderByExpiryDateAscIdAsc(Long vesselId);
    List<VesselDocumentEntity> findByVesselIdInAndExpiryDateLessThanEqualOrderByExpiryDateAsc(List<Long> vesselIds, LocalDate date);
    Optional<VesselDocumentEntity> findByLegacyUuid(String legacyUuid);
}
