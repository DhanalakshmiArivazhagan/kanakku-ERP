package com.kanaku.erp.repository;

import com.kanaku.erp.entity.TripEntity;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TripRepository extends JpaRepository<TripEntity, Long> {
    List<TripEntity> findByVesselIdOrderByStartDateDescIdDesc(Long vesselId);
    Page<TripEntity> findByVesselId(Long vesselId, Pageable pageable);
    List<TripEntity> findByVesselIdAndEndDateBetween(Long vesselId, LocalDate from, LocalDate to);
    Optional<TripEntity> findByLegacyUuid(String legacyUuid);
}
