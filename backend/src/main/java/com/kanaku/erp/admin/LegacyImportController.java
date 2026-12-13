package com.kanaku.erp.admin;

import com.kanaku.erp.dto.ApiResponse;
import com.kanaku.erp.entity.*;
import com.kanaku.erp.exception.ApiException;
import com.kanaku.erp.repository.*;
import com.kanaku.erp.security.AccessGuard;
import com.kanaku.erp.security.KanakuPrincipal;
import com.kanaku.erp.trip.TripService;
import com.kanaku.erp.trip.TripService.TripRequest;
import com.kanaku.erp.vessel.VesselService;
import com.kanaku.erp.vessel.VesselService.VesselRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/import")
public class LegacyImportController {

    private final LegacyImportBatchRepository batchRepo;
    private final VesselService vesselService;
    private final TripService tripService;
    private final AccessGuard accessGuard;

    public LegacyImportController(
            LegacyImportBatchRepository batchRepo,
            VesselService vesselService,
            TripService tripService,
            AccessGuard accessGuard) {
        this.batchRepo = batchRepo;
        this.vesselService = vesselService;
        this.tripService = tripService;
        this.accessGuard = accessGuard;
    }

    public record LegacyWorkspacePayload(
            @NotBlank String idempotencyKey,
            List<VesselRequest> vessels,
            Map<String, List<TripRequest>> tripsByVesselLegacyUuid
    ) {}

    @PostMapping("/legacy")
    @Transactional
    public ApiResponse<Map<String, Object>> importLegacy(@Valid @RequestBody LegacyWorkspacePayload payload) {
        KanakuPrincipal p = accessGuard.currentPrincipal();
        Long ownerId = p.effectiveOwnerUserId();
        if (ownerId == null || !p.isOwner()) {
            throw new ApiException.Forbidden("Only an owner account can import localStorage workspaces.");
        }

        var existing = batchRepo.findByOwnerUserIdAndIdempotencyKey(ownerId, payload.idempotencyKey());
        if (existing.isPresent()) {
            return ApiResponse.ok(Map.of(
                    "status", existing.get().getStatus(),
                    "idempotentReplay", true,
                    "summary", existing.get().getSummaryJson()
            ));
        }

        int vesselCount = 0;
        int tripCount = 0;
        Map<String, Long> legacyToVesselId = new HashMap<>();

        if (payload.vessels() != null) {
            for (VesselRequest vr : payload.vessels()) {
                var saved = vesselService.create(vr);
                vesselCount++;
                if (vr.legacyUuid() != null) {
                    legacyToVesselId.put(vr.legacyUuid(), Long.parseLong(saved.id()));
                }
            }
        }

        if (payload.tripsByVesselLegacyUuid() != null) {
            for (var entry : payload.tripsByVesselLegacyUuid().entrySet()) {
                Long vesselId = legacyToVesselId.get(entry.getKey());
                if (vesselId == null) continue;
                for (TripRequest tr : entry.getValue()) {
                    tripService.create(vesselId, tr);
                    tripCount++;
                }
            }
        }

        String summary = "{\"vesselsImported\":" + vesselCount + ",\"tripsImported\":" + tripCount + "}";
        LegacyImportBatchEntity batch = new LegacyImportBatchEntity();
        batch.setOwnerUserId(ownerId);
        batch.setIdempotencyKey(payload.idempotencyKey());
        batch.setStatus("completed");
        batch.setSummaryJson(summary);
        batchRepo.save(batch);

        return ApiResponse.ok(Map.of(
                "status", "completed",
                "vesselsImported", vesselCount,
                "tripsImported", tripCount
        ));
    }
}
