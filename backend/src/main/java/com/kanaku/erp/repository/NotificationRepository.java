package com.kanaku.erp.repository;

import com.kanaku.erp.entity.NotificationEntity;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationRepository extends JpaRepository<NotificationEntity, Long> {
    Page<NotificationEntity> findByOwnerUserIdOrderByCreatedAtDesc(Long ownerUserId, Pageable pageable);
    long countByOwnerUserIdAndReadAtIsNull(Long ownerUserId);
    List<NotificationEntity> findByOwnerUserIdAndReadAtIsNull(Long ownerUserId);
}
