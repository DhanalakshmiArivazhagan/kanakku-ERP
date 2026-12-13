package com.kanaku.erp.repository;

import com.kanaku.erp.entity.DiscountEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DiscountRepository extends JpaRepository<DiscountEntity, Long> {
    Optional<DiscountEntity> findByCodeIgnoreCase(String code);
    List<DiscountEntity> findAllByOrderByCreatedAtDesc();
}
