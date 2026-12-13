package com.kanaku.erp.repository;

import com.kanaku.erp.entity.TripCrewEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TripCrewRepository extends JpaRepository<TripCrewEntity, Long> {
    List<TripCrewEntity> findByTripIdOrderByIdAsc(Long tripId);
    void deleteByTripId(Long tripId);
}
