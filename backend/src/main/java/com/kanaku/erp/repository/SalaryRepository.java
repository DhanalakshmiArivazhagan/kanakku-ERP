package com.kanaku.erp.repository;

import com.kanaku.erp.entity.SalaryEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SalaryRepository extends JpaRepository<SalaryEntity, Long> {
    List<SalaryEntity> findByVesselIdOrderByMonthDescIdDesc(Long vesselId);
    List<SalaryEntity> findByVesselIdAndMonthOrderByIdDesc(Long vesselId, String month);
    List<SalaryEntity> findByCrewMemberIdAndMonthLessThanEqualOrderByMonthAsc(Long crewMemberId, String month);
    Optional<SalaryEntity> findByCrewMemberIdAndMonth(Long crewMemberId, String month);
    Optional<SalaryEntity> findByLegacyUuid(String legacyUuid);
}
