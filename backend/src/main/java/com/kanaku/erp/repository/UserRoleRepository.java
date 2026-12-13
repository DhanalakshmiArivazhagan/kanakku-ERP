package com.kanaku.erp.repository;

import com.kanaku.erp.entity.UserRoleEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRoleRepository extends JpaRepository<UserRoleEntity, Long> {
    List<UserRoleEntity> findByUserIdAndRevokedAtIsNull(Long userId);
}
