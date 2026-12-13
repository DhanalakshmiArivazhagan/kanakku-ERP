package com.kanaku.erp.repository;

import com.kanaku.erp.entity.SalaryTripEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SalaryTripRepository extends JpaRepository<SalaryTripEntity, Long> {
    List<SalaryTripEntity> findBySalaryId(Long salaryId);
    void deleteBySalaryId(Long salaryId);
}
