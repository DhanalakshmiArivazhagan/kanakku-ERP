package com.kanaku.erp.vessel;

import com.kanaku.erp.dto.ApiResponse;
import com.kanaku.erp.vessel.VesselService.VesselRequest;
import com.kanaku.erp.vessel.VesselService.VesselResponse;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/vessels")
public class VesselController {

    private final VesselService vesselService;

    public VesselController(VesselService vesselService) {
        this.vesselService = vesselService;
    }

    @GetMapping
    public ApiResponse<List<VesselResponse>> list() {
        return ApiResponse.ok(vesselService.listAccessible());
    }

    @GetMapping("/{id}")
    public ApiResponse<VesselResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(vesselService.getById(id));
    }

    @PostMapping
    public ApiResponse<VesselResponse> create(@Valid @RequestBody VesselRequest req) {
        return ApiResponse.ok(vesselService.create(req));
    }

    @PutMapping("/{id}")
    public ApiResponse<VesselResponse> update(@PathVariable Long id, @Valid @RequestBody VesselRequest req) {
        return ApiResponse.ok(vesselService.update(id, req));
    }
}
