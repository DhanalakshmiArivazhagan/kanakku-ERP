package com.kanaku.erp.admin;

import com.kanaku.erp.admin.StaffAdminService.*;
import com.kanaku.erp.dto.ApiResponse;
import com.kanaku.erp.entity.AdminAuditEntity;
import com.kanaku.erp.entity.DeveloperGrantEntity;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class StaffAdminController {

    private final StaffAdminService service;

    public StaffAdminController(StaffAdminService service) {
        this.service = service;
    }

    @GetMapping("/staff")
    public ApiResponse<List<StaffSummary>> listStaff() {
        return ApiResponse.ok(service.listStaff());
    }

    @PostMapping("/staff")
    public ApiResponse<StaffSummary> createStaff(@Valid @RequestBody CreateStaffRequest req) {
        return ApiResponse.ok(service.createStaff(req));
    }

    @PostMapping("/staff/{staffId}/vessels")
    public ApiResponse<Map<String, Object>> assignVessel(
            @PathVariable Long staffId,
            @Valid @RequestBody AssignVesselRequest req) {
        service.assignVessel(staffId, req);
        return ApiResponse.ok(Map.of("assigned", true));
    }

    @PostMapping("/staff/{staffId}/developer-grant")
    public ApiResponse<DeveloperGrantEntity> grantDev(
            @PathVariable Long staffId,
            @RequestParam(defaultValue = "2") int hours) {
        return ApiResponse.ok(service.grantDeveloperCouponAccess(staffId, hours));
    }

    @GetMapping("/audit")
    public ApiResponse<List<AdminAuditEntity>> audit(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        Page<AdminAuditEntity> p = service.listAudit(page, size);
        return ApiResponse.ok(p.getContent(), new ApiResponse.ApiMeta(p.getNumber(), p.getSize(), p.getTotalElements(), p.getTotalPages(), "at,desc"));
    }
}
