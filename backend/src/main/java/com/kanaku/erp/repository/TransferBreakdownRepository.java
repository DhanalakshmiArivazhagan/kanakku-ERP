package com.kanaku.erp.repository;

import com.kanaku.erp.entity.TransferBreakdownEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TransferBreakdownRepository extends JpaRepository<TransferBreakdownEntity, Long> {
    List<TransferBreakdownEntity> findByTransferId(Long transferId);
}
