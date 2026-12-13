package com.kanaku.erp.crew;

import com.kanaku.erp.entity.CrewMemberEntity;
import com.kanaku.erp.exception.ApiException;
import com.kanaku.erp.repository.CrewMemberRepository;
import com.kanaku.erp.security.AccessGuard;
import com.kanaku.erp.util.PiiCryptoService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CrewService {

    private final CrewMemberRepository crewRepo;
    private final AccessGuard accessGuard;
    private final PiiCryptoService pii;

    public CrewService(CrewMemberRepository crewRepo, AccessGuard accessGuard, PiiCryptoService pii) {
        this.crewRepo = crewRepo;
        this.accessGuard = accessGuard;
        this.pii = pii;
    }

    public record CrewRequest(
            String legacyUuid,
            @NotBlank @Size(max = 255) String name,
            @Size(max = 128) String role,
            @Size(max = 32) String phone,
            @Size(max = 255) String holder,
            @Size(max = 255) String bank,
            @Size(max = 16) String last4,
            @Size(max = 32) String ifsc,
            @Size(max = 128) String upi,
            Boolean verified
    ) {}

    public record CrewResponse(
            String id,
            String vesselId,
            String legacyUuid,
            String name,
            String role,
            String phone,
            String holder,
            String bank,
            String last4,
            String maskedIfsc,
            String maskedUpi,
            boolean verified,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public List<CrewResponse> listByVessel(Long vesselId, String query) {
        accessGuard.requirePermission("crew.read");
        accessGuard.requireVesselRead(vesselId, "CREW");
        String q = query == null ? "" : query.trim().toLowerCase();
        return crewRepo.findByVesselIdOrderByNameAsc(vesselId).stream()
                .filter(c -> q.isEmpty() || c.getName().toLowerCase().contains(q))
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public CrewResponse create(Long vesselId, @Valid CrewRequest req) {
        accessGuard.requirePermission("crew.write");
        accessGuard.requireVesselWrite(vesselId, "CREW");
        if (req.legacyUuid() != null && !req.legacyUuid().isBlank()) {
            var existing = crewRepo.findByLegacyUuid(req.legacyUuid());
            if (existing.isPresent()) {
                return toResponse(existing.get());
            }
        }
        CrewMemberEntity cm = new CrewMemberEntity();
        cm.setVesselId(vesselId);
        cm.setLegacyUuid(req.legacyUuid());
        applyFields(cm, req);
        return toResponse(crewRepo.save(cm));
    }

    @Transactional
    public CrewResponse update(Long crewId, @Valid CrewRequest req) {
        accessGuard.requirePermission("crew.write");
        CrewMemberEntity cm = crewRepo.findById(crewId)
                .orElseThrow(() -> new ApiException.NotFound("Crew member not found."));
        accessGuard.requireVesselWrite(cm.getVesselId(), "CREW");
        applyFields(cm, req);
        return toResponse(crewRepo.save(cm));
    }

    @Transactional
    public void delete(Long crewId) {
        accessGuard.requirePermission("crew.write");
        CrewMemberEntity cm = crewRepo.findById(crewId)
                .orElseThrow(() -> new ApiException.NotFound("Crew member not found."));
        accessGuard.requireVesselWrite(cm.getVesselId(), "CREW");
        crewRepo.delete(cm);
    }

    private void applyFields(CrewMemberEntity cm, CrewRequest req) {
        cm.setName(req.name().trim());
        cm.setRole(req.role() != null && !req.role().isBlank() ? req.role().trim() : "Fisherman");
        cm.setPhone(req.phone());
        cm.setHolder(req.holder());
        cm.setBank(req.bank());
        if (req.last4() != null) {
            String digits = req.last4().replaceAll("\\D", "");
            cm.setLast4(digits.length() > 4 ? digits.substring(digits.length() - 4) : digits);
        }
        if (req.ifsc() != null && !req.ifsc().isBlank()) {
            cm.setIfsc(pii.encrypt(req.ifsc().trim().toUpperCase(), "crew:ifsc"));
        }
        if (req.upi() != null && !req.upi().isBlank()) {
            cm.setUpi(pii.encrypt(req.upi().trim(), "crew:upi"));
        }
        if (req.verified() != null) {
            cm.setVerified(req.verified());
        }
    }

    private CrewResponse toResponse(CrewMemberEntity cm) {
        String plainIfsc = pii.decrypt(cm.getIfsc(), "crew:ifsc");
        String plainUpi = pii.decrypt(cm.getUpi(), "crew:upi");
        return new CrewResponse(
                String.valueOf(cm.getId()),
                String.valueOf(cm.getVesselId()),
                cm.getLegacyUuid(),
                cm.getName(),
                cm.getRole(),
                cm.getPhone(),
                cm.getHolder(),
                cm.getBank(),
                cm.getLast4(),
                maskIfsc(plainIfsc),
                maskUpi(plainUpi),
                cm.isVerified(),
                cm.getCreatedAt(),
                cm.getUpdatedAt()
        );
    }

    private String maskIfsc(String ifsc) {
        if (ifsc == null || ifsc.isBlank()) return "";
        if (ifsc.length() <= 4) return "••••";
        return ifsc.substring(0, 4) + "••••" + ifsc.substring(ifsc.length() - 3);
    }

    private String maskUpi(String upi) {
        if (upi == null || upi.isBlank()) return "";
        int at = upi.lastIndexOf('@');
        if (at <= 0) return "••••";
        return upi.charAt(0) + "•••" + upi.substring(at);
    }
}
