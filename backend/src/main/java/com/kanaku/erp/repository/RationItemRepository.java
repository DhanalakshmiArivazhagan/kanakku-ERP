package com.kanaku.erp.repository;

import com.kanaku.erp.entity.RationItemEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RationItemRepository extends JpaRepository<RationItemEntity, Long> {
    List<RationItemEntity> findByTripIdOrderByIdAsc(Long tripId);
    void deleteByTripId(Long tripId);
}
