package com.kanaku.erp.admin;

import com.kanaku.erp.entity.*;
import com.kanaku.erp.exception.ApiException;
import com.kanaku.erp.repository.*;
import com.kanaku.erp.security.AccessGuard;
import com.kanaku.erp.security.KanakuPrincipal;
import com.kanaku.erp.util.PhoneNormalizer;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StaffAdminService {

    private final StaffMemberRepository staffRepo;
    private final RoleRepository roleRepo;
    private final StaffRoleRepository staffRoleRepo;
    private final StaffVesselAssignmentRepository assignmentRepo;
    private final AdminAuditRepository auditRepo;
    private final DeveloperGrantRepository devGrantRepo;
    private final PasswordEncoder passwordEncoder;
    private final AccessGuard accessGuard;

    public StaffAdminService(
            StaffMemberRepository staffRepo,
            RoleRepository roleRepo,
            StaffRoleRepository staffRoleRepo,
            StaffVesselAssignmentRepository assignmentRepo,
            AdminAuditRepository auditRepo,
            DeveloperGrantRepository devGrantRepo,
            PasswordEncoder passwordEncoder,
            AccessGuard accessGuard) {
        this.staffRepo = staffRepo;
        this.roleRepo = roleRepo;
        this.staffRoleRepo = staffRoleRepo;
        this.assignmentRepo = assignmentRepo;
        this.auditRepo = auditRepo;
        this.devGrantRepo = devGrantRepo;
        this.passwordEncoder = passwordEncoder;
        this.accessGuard = accessGuard;
    }

    public record CreateStaffRequest(
            @NotBlank @Email String email,
            String phone,
            @NotBlank String displayName,
            @NotBlank String roleCode,
            @NotBlank @Size(min = 8, max = 128) String password
    ) {}

    public record AssignVesselRequest(
            @NotNull Long vesselId,
            String permittedModules
    ) {}

    public record StaffSummary(
            String id,
            String email,
            String phone,
            String displayName,
            String ownerUserId,
            boolean active,
            List<String> assignedVesselIds
    ) {}

    public List<StaffSummary> listStaff() {
        accessGuard.requirePermission("staff.manage");
        KanakuPrincipal p = accessGuard.currentPrincipal();
        Long ownerId = p.effectiveOwnerUserId();
        List<StaffMemberEntity> list = ownerId != null
                ? staffRepo.findByOwnerUserIdOrderByIdDesc(ownerId)
                : staffRepo.findAll();
        return list.stream().map(s -> {
            List<String> vessels = assignmentRepo.findByStaffIdAndActiveTrue(s.getId())
                    .stream().map(a -> String.valueOf(a.getVesselId())).toList();
            return new StaffSummary(
                    String.valueOf(s.getId()), s.getEmail(), s.getPhone(), s.getDisplayName(),
                    s.getOwnerUserId() != null ? String.valueOf(s.getOwnerUserId()) : null,
                    s.isActive(), vessels
            );
        }).toList();
    }

    @Transactional
    public StaffSummary createStaff(@Valid CreateStaffRequest req) {
        accessGuard.requirePermission("staff.manage");
        KanakuPrincipal p = accessGuard.currentPrincipal();
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        if (staffRepo.findByEmailIgnoreCase(email).isPresent()) {
            throw new ApiException.Conflict("A staff member with this email already exists.");
        }
        String phone = (req.phone() != null && !req.phone().isBlank())
                ? PhoneNormalizer.normalizeIndianE164(req.phone()) : null;

        String roleCode = req.roleCode().trim().toUpperCase(Locale.ROOT);
        if (!roleCode.equals("ADMIN") && !roleCode.equals("STAFF") && !roleCode.equals("EMPLOYEE")
                && !roleCode.equals("DEVELOPER") && !roleCode.equals("SUPER_ADMIN")) {
            throw new ApiException.BadRequest("Role must be ADMIN, STAFF, EMPLOYEE, DEVELOPER, or SUPER_ADMIN.");
        }
        if (roleCode.equals("SUPER_ADMIN") && !p.isSuperAdmin()) {
            throw new ApiException.Forbidden("Only a Super Admin can create another Super Admin.");
        }
        RoleEntity role = roleRepo.findByCode(roleCode)
                .orElseThrow(() -> new ApiException.BadRequest("Role not found: " + roleCode));

        StaffMemberEntity s = new StaffMemberEntity();
        s.setEmail(email);
        s.setPhone(phone);
        s.setDisplayName(req.displayName().trim());
        s.setOwnerUserId(p.effectiveOwnerUserId());
        s.setPasswordHash(passwordEncoder.encode(req.password()));
        s.setActive(true);
        s = staffRepo.save(s);

        StaffRoleEntity sr = new StaffRoleEntity();
        sr.setStaffId(s.getId());
        sr.setRoleId(role.getId());
        if ("staff".equals(p.realm())) sr.setGrantedByStaffId(p.actorId());
        staffRoleRepo.save(sr);

        recordAudit("Staff account created", "Created " + roleCode + " account for " + email);
        return new StaffSummary(String.valueOf(s.getId()), s.getEmail(), s.getPhone(), s.getDisplayName(),
                s.getOwnerUserId() != null ? String.valueOf(s.getOwnerUserId()) : null, s.isActive(), List.of());
    }

    @Transactional
    public void assignVessel(Long staffId, @Valid AssignVesselRequest req) {
        accessGuard.requirePermission("staff.manage");
        StaffMemberEntity staff = staffRepo.findById(staffId)
                .orElseThrow(() -> new ApiException.NotFound("Staff member not found."));
        accessGuard.requireVesselWrite(req.vesselId(), "DASHBOARD");

        StaffVesselAssignmentEntity sva = assignmentRepo.findByStaffIdAndVesselId(staffId, req.vesselId())
                .orElseGet(() -> {
                    StaffVesselAssignmentEntity n = new StaffVesselAssignmentEntity();
                    n.setStaffId(staffId);
                    n.setVesselId(req.vesselId());
                    return n;
                });
        sva.setActive(true);
        if (req.permittedModules() != null && !req.permittedModules().isBlank()) {
            sva.setPermittedModules(req.permittedModules().toUpperCase(Locale.ROOT));
        }
        assignmentRepo.save(sva);
        recordAudit("Staff vessel assigned", "Assigned vessel " + req.vesselId() + " to " + staff.getEmail());
    }

    @Transactional
    public DeveloperGrantEntity grantDeveloperCouponAccess(Long staffId, int hours) {
        accessGuard.requirePermission("staff.manage");
        KanakuPrincipal p = accessGuard.currentPrincipal();
        if (!p.isOwner() && !p.isAdmin()) {
            throw new ApiException.Forbidden("Only an owner or admin can grant developer coupon access.");
        }
        DeveloperGrantEntity grant = new DeveloperGrantEntity();
        grant.setStaffId(staffId);
        grant.setExpiresAt(Instant.now().plus(Math.max(1, Math.min(hours, 24)), ChronoUnit.HOURS));
        if ("staff".equals(p.realm())) grant.setGrantedBy(p.actorId());
        recordAudit("Developer grant issued", "Granted " + hours + "h coupon access to staff " + staffId);
        return devGrantRepo.save(grant);
    }

    public Page<AdminAuditEntity> listAudit(int page, int size) {
        accessGuard.requirePermission("audit.read");
        KanakuPrincipal p = accessGuard.currentPrincipal();
        Page<AdminAuditEntity> res = auditRepo.findAllByOrderByAtDescIdDesc(PageRequest.of(page, Math.min(size, 100)));
        if (p.isDeveloper()) {
            res.getContent().forEach(a -> a.setDetail("[Redacted for developer role]"));
        }
        return res;
    }

    private void recordAudit(String action, String detail) {
        KanakuPrincipal p = accessGuard.currentPrincipal();
        AdminAuditEntity a = new AdminAuditEntity();
        if ("staff".equals(p.realm())) a.setStaffId(p.actorId());
        a.setRole(p.roles().isEmpty() ? "OWNER" : p.roles().get(0));
        a.setAction(action);
        a.setDetail(detail);
        auditRepo.save(a);
    }
}
