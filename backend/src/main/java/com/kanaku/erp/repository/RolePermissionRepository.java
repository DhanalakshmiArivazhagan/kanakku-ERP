package com.kanaku.erp.repository;

import com.kanaku.erp.entity.PermissionEntity;
import com.kanaku.erp.entity.RolePermissionEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RolePermissionRepository extends JpaRepository<RolePermissionEntity, RolePermissionEntity.Pk> {
    @Query("SELECT p.code FROM PermissionEntity p JOIN RolePermissionEntity rp ON p.id = rp.permissionId WHERE rp.roleId IN :roleIds")
    List<String> findPermissionCodesByRoleIds(@Param("roleIds") List<Long> roleIds);
}
