package com.kanaku.erp.notification;

import com.kanaku.erp.dto.ApiResponse;
import com.kanaku.erp.entity.NotificationEntity;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {

    private final NotificationService notifService;

    public NotificationController(NotificationService notifService) {
        this.notifService = notifService;
    }

    @GetMapping
    public ApiResponse<List<NotificationEntity>> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size) {
        Page<NotificationEntity> p = notifService.list(page, size);
        return ApiResponse.ok(p.getContent(), new ApiResponse.ApiMeta(p.getNumber(), p.getSize(), p.getTotalElements(), p.getTotalPages(), "createdAt,desc"));
    }

    @GetMapping("/unread-count")
    public ApiResponse<Map<String, Long>> unreadCount() {
        return ApiResponse.ok(Map.of("count", notifService.unreadCount()));
    }

    @PostMapping("/{id}/read")
    public ApiResponse<NotificationEntity> markRead(@PathVariable Long id) {
        return ApiResponse.ok(notifService.markRead(id));
    }

    @PostMapping("/read-all")
    public ApiResponse<Map<String, Object>> markAllRead() {
        notifService.markAllRead();
        return ApiResponse.ok(Map.of("ok", true));
    }
}
