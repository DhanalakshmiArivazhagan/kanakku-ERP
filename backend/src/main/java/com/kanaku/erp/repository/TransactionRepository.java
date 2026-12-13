package com.kanaku.erp.repository;

import com.kanaku.erp.entity.TransactionEntity;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TransactionRepository extends JpaRepository<TransactionEntity, Long> {
    Page<TransactionEntity> findByVesselIdOrderByTxnDateDescIdDesc(Long vesselId, Pageable pageable);
    List<TransactionEntity> findByVesselIdAndTxnDateBetweenOrderByTxnDateDescIdDesc(Long vesselId, LocalDate from, LocalDate to);
    Optional<TransactionEntity> findByLegacyUuid(String legacyUuid);
}
