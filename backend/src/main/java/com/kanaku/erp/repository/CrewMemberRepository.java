package com.kanaku.erp.repository;

import com.kanaku.erp.entity.CrewMemberEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrewMemberRepository extends JpaRepository<CrewMemberEntity, Long> {
    List<CrewMemberEntity> findByVesselIdOrderByNameAsc(Long vesselId);
    Optional<CrewMemberEntity> findByLegacyUuid(String legacyUuid);
}
