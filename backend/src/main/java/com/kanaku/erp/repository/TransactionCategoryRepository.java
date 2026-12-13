package com.kanaku.erp.repository;

import com.kanaku.erp.entity.TransactionCategoryEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TransactionCategoryRepository extends JpaRepository<TransactionCategoryEntity, Long> {
    List<TransactionCategoryEntity> findByActiveTrueOrderByScopeAscNameAsc();
}
