package com.kanaku.erp.repository;

import com.kanaku.erp.entity.UserEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<UserEntity, Long> {
    Optional<UserEntity> findByPhone(String phone);
    Optional<UserEntity> findByEmailIgnoreCase(String email);
    Optional<UserEntity> findByLegacyUuid(String legacyUuid);
    Optional<UserEntity> findByReferralCode(String referralCode);
    boolean existsByPhone(String phone);
}
