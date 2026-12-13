package com.kanaku.erp.crew;

import com.kanaku.erp.crew.CrewService.CrewRequest;
import com.kanaku.erp.crew.CrewService.CrewResponse;
import com.kanaku.erp.dto.ApiResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class CrewController {

    private final CrewService crewService;

    public CrewController(CrewService crewService) {
        this.crewService = crewService;
    }

    @GetMapping("/vessels/{vesselId}/crew")
    public ApiResponse<List<CrewResponse>> list(
            @PathVariable Long vesselId,
            @RequestParam(required = false) String q) {
        return ApiResponse.ok(crewService.listByVessel(vesselId, q));
    }

    @PostMapping("/vessels/{vesselId}/crew")
    public ApiResponse<CrewResponse> create(@PathVariable Long vesselId, @Valid @RequestBody CrewRequest req) {
        return ApiResponse.ok(crewService.create(vesselId, req));
    }

    @PutMapping("/crew/{crewId}")
    public ApiResponse<CrewResponse> update(@PathVariable Long crewId, @Valid @RequestBody CrewRequest req) {
        return ApiResponse.ok(crewService.update(crewId, req));
    }

    @DeleteMapping("/crew/{crewId}")
    public ApiResponse<Map<String, Object>> delete(@PathVariable Long crewId) {
        crewService.delete(crewId);
        return ApiResponse.ok(Map.of("deleted", true));
    }
}
