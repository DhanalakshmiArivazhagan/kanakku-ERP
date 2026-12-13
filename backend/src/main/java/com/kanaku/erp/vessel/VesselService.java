package com.kanaku.erp.vessel;

import com.kanaku.erp.entity.VesselEntity;
import com.kanaku.erp.exception.ApiException;
import com.kanaku.erp.repository.VesselRepository;
import com.kanaku.erp.security.AccessGuard;
import com.kanaku.erp.security.KanakuPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class VesselService {

    private final VesselRepository vesselRepo;
    private final AccessGuard accessGuard;

    public VesselService(VesselRepository vesselRepo, AccessGuard accessGuard) {
        this.vesselRepo = vesselRepo;
        this.accessGuard = accessGuard;
    }

    public record VesselRequest(
            @NotBlank @Size(max = 255) String name,
            @Size(max = 255) String displayName,
            @NotBlank @Pattern(regexp = "BOAT|VALLAM") String category,
            @Size(max = 64) String regNumber,
            String legacyUuid
    ) {}

    public record VesselResponse(
            String id,
            String ownerUserId,
            String legacyUuid,
            String name,
            String displayName,
            String category,
            String regNumber,
            Instant createdAt,
            Instant updatedAt
    ) {
        static VesselResponse from(VesselEntity e) {
            return new VesselResponse(
                    String.valueOf(e.getId()),
                    String.valueOf(e.getOwnerUserId()),
                    e.getLegacyUuid(),
                    e.getName(),
                    e.getDisplayName() != null ? e.getDisplayName() : e.getName(),
                    e.getCategory(),
                    e.getRegNumber(),
                    e.getCreatedAt(),
                    e.getUpdatedAt()
            );
        }
    }

    public List<VesselResponse> listAccessible() {
        accessGuard.requirePermission("vessel.read");
        return accessGuard.accessibleVessels().stream().map(VesselResponse::from).toList();
    }

    public VesselResponse getById(Long id) {
        accessGuard.requirePermission("vessel.read");
        return VesselResponse.from(accessGuard.requireVesselRead(id, "DASHBOARD"));
    }

    @Transactional
    public VesselResponse create(@Valid VesselRequest req) {
        accessGuard.requirePermission("vessel.write");
        KanakuPrincipal p = accessGuard.currentPrincipal();
        Long ownerId = p.effectiveOwnerUserId();
        if (ownerId == null || p.isDeveloper()) {
            throw new ApiException.Forbidden("Only an owner or business admin can create vessels.");
        }
        if (req.legacyUuid() != null && !req.legacyUuid().isBlank()) {
            var existing = vesselRepo.findByLegacyUuid(req.legacyUuid());
            if (existing.isPresent()) {
                return VesselResponse.from(existing.get());
            }
        }
        VesselEntity v = new VesselEntity();
        v.setOwnerUserId(ownerId);
        v.setLegacyUuid(req.legacyUuid());
        v.setName(req.name().trim());
        v.setDisplayName(req.displayName() != null && !req.displayName().isBlank()
                ? req.displayName().trim() : req.name().trim());
        v.setCategory(req.category());
        v.setRegNumber(req.regNumber());
        return VesselResponse.from(vesselRepo.save(v));
    }

    @Transactional
    public VesselResponse update(Long id, @Valid VesselRequest req) {
        accessGuard.requirePermission("vessel.write");
        VesselEntity v = accessGuard.requireVesselWrite(id, "DASHBOARD");
        v.setName(req.name().trim());
        v.setDisplayName(req.displayName() != null && !req.displayName().isBlank()
                ? req.displayName().trim() : req.name().trim());
        v.setCategory(req.category());
        v.setRegNumber(req.regNumber());
        return VesselResponse.from(vesselRepo.save(v));
    }
}
