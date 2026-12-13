package com.kanaku.erp.repository;

import com.kanaku.erp.entity.TransferEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TransferRepository extends JpaRepository<TransferEntity, Long> {
    List<TransferEntity> findByVesselIdOrderByTransferredAtDescIdDesc(Long vesselId);
    Optional<TransferEntity> findByLegacyUuid(String legacyUuid);
}
