package com.kanaku.erp.notification;

import com.kanaku.erp.entity.NotificationEntity;
import com.kanaku.erp.exception.ApiException;
import com.kanaku.erp.repository.NotificationRepository;
import com.kanaku.erp.security.AccessGuard;
import com.kanaku.erp.security.KanakuPrincipal;
import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationService {

    private final NotificationRepository notifRepo;
    private final AccessGuard accessGuard;

    public NotificationService(NotificationRepository notifRepo, AccessGuard accessGuard) {
        this.notifRepo = notifRepo;
        this.accessGuard = accessGuard;
    }

    public Page<NotificationEntity> list(int page, int size) {
        KanakuPrincipal p = accessGuard.currentPrincipal();
        Long ownerId = p.effectiveOwnerUserId();
        if (ownerId == null) return Page.empty();
        return notifRepo.findByOwnerUserIdOrderByCreatedAtDesc(ownerId, PageRequest.of(page, Math.min(size, 100)));
    }

    public long unreadCount() {
        KanakuPrincipal p = accessGuard.currentPrincipal();
        Long ownerId = p.effectiveOwnerUserId();
        if (ownerId == null) return 0;
        return notifRepo.countByOwnerUserIdAndReadAtIsNull(ownerId);
    }

    @Transactional
    public NotificationEntity markRead(Long id) {
        KanakuPrincipal p = accessGuard.currentPrincipal();
        NotificationEntity n = notifRepo.findById(id).orElseThrow(() -> new ApiException.NotFound("Notification not found."));
        if (!n.getOwnerUserId().equals(p.effectiveOwnerUserId())) {
            throw new ApiException.Forbidden("Access denied.");
        }
        if (n.getReadAt() == null) {
            n.setReadAt(Instant.now());
            notifRepo.save(n);
        }
        return n;
    }

    @Transactional
    public void markAllRead() {
        KanakuPrincipal p = accessGuard.currentPrincipal();
        Long ownerId = p.effectiveOwnerUserId();
        if (ownerId == null) return;
        List<NotificationEntity> unread = notifRepo.findByOwnerUserIdAndReadAtIsNull(ownerId);
        Instant now = Instant.now();
        unread.forEach(n -> n.setReadAt(now));
        notifRepo.saveAll(unread);
    }
}
