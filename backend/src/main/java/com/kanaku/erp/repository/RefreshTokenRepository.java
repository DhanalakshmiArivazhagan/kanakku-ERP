package com.kanaku.erp.repository;

import com.kanaku.erp.entity.RefreshTokenEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RefreshTokenRepository extends JpaRepository<RefreshTokenEntity, Long> {
    Optional<RefreshTokenEntity> findByTokenHash(String tokenHash);
    List<RefreshTokenEntity> findByFamilyIdAndRevokedAtIsNull(String familyId);
    List<RefreshTokenEntity> findByUserIdAndRevokedAtIsNull(Long userId);
    List<RefreshTokenEntity> findByStaffIdAndRevokedAtIsNull(Long staffId);
}
