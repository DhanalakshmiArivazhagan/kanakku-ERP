package com.kanaku.erp.repository;

import com.kanaku.erp.entity.TransferAllocationEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TransferAllocationRepository extends JpaRepository<TransferAllocationEntity, Long> {
    List<TransferAllocationEntity> findByTransferId(Long transferId);
    List<TransferAllocationEntity> findBySalaryId(Long salaryId);
}
