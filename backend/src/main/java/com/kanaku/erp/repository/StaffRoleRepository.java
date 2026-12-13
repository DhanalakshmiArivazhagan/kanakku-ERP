package com.kanaku.erp.repository;

import com.kanaku.erp.entity.StaffRoleEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StaffRoleRepository extends JpaRepository<StaffRoleEntity, Long> {
    List<StaffRoleEntity> findByStaffIdAndRevokedAtIsNull(Long staffId);
}
