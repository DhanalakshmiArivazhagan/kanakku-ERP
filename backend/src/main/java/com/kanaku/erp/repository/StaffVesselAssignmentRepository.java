package com.kanaku.erp.repository;

import com.kanaku.erp.entity.StaffVesselAssignmentEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StaffVesselAssignmentRepository extends JpaRepository<StaffVesselAssignmentEntity, Long> {
    List<StaffVesselAssignmentEntity> findByStaffIdAndActiveTrue(Long staffId);
    List<StaffVesselAssignmentEntity> findByVesselIdAndActiveTrue(Long vesselId);
    Optional<StaffVesselAssignmentEntity> findByStaffIdAndVesselId(Long staffId, Long vesselId);
}
