package com.kanaku.erp.repository;

import com.kanaku.erp.entity.StaffMemberEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StaffMemberRepository extends JpaRepository<StaffMemberEntity, Long> {
    Optional<StaffMemberEntity> findByEmailIgnoreCase(String email);
    Optional<StaffMemberEntity> findByPhone(String phone);
    List<StaffMemberEntity> findByOwnerUserIdOrderByIdDesc(Long ownerUserId);
}
