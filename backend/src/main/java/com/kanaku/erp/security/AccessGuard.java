package com.kanaku.erp.security;

import com.kanaku.erp.entity.StaffVesselAssignmentEntity;
import com.kanaku.erp.entity.VesselEntity;
import com.kanaku.erp.exception.ApiException;
import com.kanaku.erp.repository.StaffVesselAssignmentRepository;
import com.kanaku.erp.repository.VesselRepository;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
public class AccessGuard {

    private final VesselRepository vesselRepo;
    private final StaffVesselAssignmentRepository assignmentRepo;

    public AccessGuard(VesselRepository vesselRepo, StaffVesselAssignmentRepository assignmentRepo) {
        this.vesselRepo = vesselRepo;
        this.assignmentRepo = assignmentRepo;
    }

    public KanakuPrincipal currentPrincipal() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof KanakuPrincipal principal)) {
            throw new ApiException.Unauthorized("Authentication required.");
        }
        return principal;
    }

    public void requirePermission(String permission) {
        KanakuPrincipal p = currentPrincipal();
        if (!p.hasPermission(permission)) {
            throw new ApiException.Forbidden("Missing required permission: " + permission);
        }
    }

    public VesselEntity requireVesselRead(Long vesselId, String module) {
        return checkVesselAccess(vesselId, module, false);
    }

    public VesselEntity requireVesselWrite(Long vesselId, String module) {
        return checkVesselAccess(vesselId, module, true);
    }

    private VesselEntity checkVesselAccess(Long vesselId, String module, boolean write) {
        KanakuPrincipal p = currentPrincipal();
        VesselEntity vessel = vesselRepo.findById(vesselId)
                .orElseThrow(() -> new ApiException.NotFound("Vessel not found."));

        if ("user".equals(p.realm())) {
            if (!p.isOwner() || !vessel.getOwnerUserId().equals(p.actorId())) {
                throw new ApiException.Forbidden("Access denied to this vessel.");
            }
            return vessel;
        }

        if (p.isDeveloper()) {
            if (write) {
                throw new ApiException.Forbidden("Developer access is read-only for vessels.");
            }
            return vessel;
        }

        if (p.isSuperAdmin()) {
            return vessel;
        }

        if (p.isAdmin()) {
            if (p.ownerUserId() != null && !vessel.getOwnerUserId().equals(p.ownerUserId())) {
                throw new ApiException.Forbidden("Access denied to another business vessel.");
            }
            return vessel;
        }

        // STAFF: must be explicitly assigned to this vessel and permitted for the module
        StaffVesselAssignmentEntity assignment = assignmentRepo
                .findByStaffIdAndVesselId(p.actorId(), vesselId)
                .filter(StaffVesselAssignmentEntity::isActive)
                .orElseThrow(() -> new ApiException.Forbidden("Staff is not assigned to this vessel."));

        if (module != null && !module.isBlank()) {
            Set<String> allowed = Arrays.stream(assignment.getPermittedModules().split(","))
                    .map(String::trim)
                    .map(String::toUpperCase)
                    .collect(Collectors.toSet());
            if (!allowed.contains(module.toUpperCase())) {
                throw new ApiException.Forbidden("Module " + module + " is not permitted for this staff member.");
            }
        }
        return vessel;
    }

    public List<VesselEntity> accessibleVessels() {
        KanakuPrincipal p = currentPrincipal();
        if ("user".equals(p.realm())) {
            return vesselRepo.findByOwnerUserIdOrderByIdAsc(p.actorId());
        }
        if (p.isAdmin() || p.isDeveloper()) {
            if (p.ownerUserId() != null) {
                return vesselRepo.findByOwnerUserIdOrderByIdAsc(p.ownerUserId());
            }
            return vesselRepo.findAll();
        }
        List<Long> vesselIds = assignmentRepo.findByStaffIdAndActiveTrue(p.actorId())
                .stream().map(StaffVesselAssignmentEntity::getVesselId).toList();
        if (vesselIds.isEmpty()) return List.of();
        return vesselRepo.findByIdInOrderByIdAsc(vesselIds);
    }
}
