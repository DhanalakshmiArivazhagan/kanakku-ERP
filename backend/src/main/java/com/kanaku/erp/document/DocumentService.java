package com.kanaku.erp.document;

import com.kanaku.erp.config.AppProperties;
import com.kanaku.erp.entity.AttachmentEntity;
import com.kanaku.erp.entity.StorageCleanupJobEntity;
import com.kanaku.erp.entity.VesselDocumentEntity;
import com.kanaku.erp.exception.ApiException;
import com.kanaku.erp.repository.AttachmentRepository;
import com.kanaku.erp.repository.StorageCleanupJobRepository;
import com.kanaku.erp.repository.VesselDocumentRepository;
import com.kanaku.erp.security.AccessGuard;
import com.kanaku.erp.security.HashUtils;
import com.kanaku.erp.security.KanakuPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class DocumentService {

    private static final Set<String> ALLOWED_MIME = Set.of(
            "application/pdf", "image/jpeg", "image/png", "image/webp"
    );

    private final VesselDocumentRepository docRepo;
    private final AttachmentRepository attachmentRepo;
    private final StorageCleanupJobRepository cleanupRepo;
    private final AccessGuard accessGuard;
    private final AppProperties props;

    public DocumentService(
            VesselDocumentRepository docRepo,
            AttachmentRepository attachmentRepo,
            StorageCleanupJobRepository cleanupRepo,
            AccessGuard accessGuard,
            AppProperties props) {
        this.docRepo = docRepo;
        this.attachmentRepo = attachmentRepo;
        this.cleanupRepo = cleanupRepo;
        this.accessGuard = accessGuard;
        this.props = props;
    }

    public record DocumentRequest(
            String legacyUuid,
            @NotBlank String type,
            @NotBlank String label,
            String docNumber,
            @NotNull LocalDate expiryDate,
            Boolean notify30,
            Boolean notify15,
            Boolean notify7,
            Boolean notifyDay
    ) {}

    public List<VesselDocumentEntity> listDocuments(Long vesselId) {
        accessGuard.requirePermission("document.read");
        accessGuard.requireVesselRead(vesselId, "DOCUMENTS");
        return docRepo.findByVesselIdOrderByExpiryDateAscIdAsc(vesselId);
    }

    public List<VesselDocumentEntity> listExpiringSoon(int daysAhead) {
        accessGuard.requirePermission("document.read");
        List<Long> vesselIds = accessGuard.accessibleVessels().stream().map(v -> v.getId()).toList();
        if (vesselIds.isEmpty()) return List.of();
        return docRepo.findByVesselIdInAndExpiryDateLessThanEqualOrderByExpiryDateAsc(
                vesselIds, LocalDate.now().plusDays(Math.max(0, daysAhead)));
    }

    @Transactional
    public VesselDocumentEntity createDocument(Long vesselId, @Valid DocumentRequest req) {
        accessGuard.requirePermission("document.write");
        accessGuard.requireVesselWrite(vesselId, "DOCUMENTS");
        VesselDocumentEntity d = new VesselDocumentEntity();
        d.setVesselId(vesselId);
        d.setLegacyUuid(req.legacyUuid());
        d.setType(req.type().toLowerCase());
        d.setLabel(req.label().trim());
        d.setDocNumber(req.docNumber());
        d.setExpiryDate(req.expiryDate());
        d.setNotify30(req.notify30() == null || req.notify30());
        d.setNotify15(req.notify15() == null || req.notify15());
        d.setNotify7(Boolean.TRUE.equals(req.notify7()));
        d.setNotifyDay(Boolean.TRUE.equals(req.notifyDay()));
        return docRepo.save(d);
    }

    @Transactional
    public void deleteDocument(Long docId) {
        accessGuard.requirePermission("document.write");
        VesselDocumentEntity d = docRepo.findById(docId).orElseThrow(() -> new ApiException.NotFound("Document not found."));
        accessGuard.requireVesselWrite(d.getVesselId(), "DOCUMENTS");
        List<AttachmentEntity> atts = attachmentRepo.findByVesselDocumentIdOrderByCreatedAtDesc(docId);
        for (AttachmentEntity att : atts) {
            enqueueCleanupAndDelete(att);
        }
        docRepo.delete(d);
    }

    @Transactional
    public AttachmentEntity uploadDocumentAttachment(Long docId, MultipartFile file) {
        accessGuard.requirePermission("attachment.write");
        VesselDocumentEntity d = docRepo.findById(docId).orElseThrow(() -> new ApiException.NotFound("Document not found."));
        accessGuard.requireVesselWrite(d.getVesselId(), "DOCUMENTS");
        return storeAttachment(file, null, null, null, docId, null);
    }

    public List<AttachmentEntity> listDocumentAttachments(Long docId) {
        accessGuard.requirePermission("attachment.read");
        VesselDocumentEntity d = docRepo.findById(docId).orElseThrow(() -> new ApiException.NotFound("Document not found."));
        accessGuard.requireVesselRead(d.getVesselId(), "DOCUMENTS");
        return attachmentRepo.findByVesselDocumentIdOrderByCreatedAtDesc(docId);
    }

    public byte[] loadAttachmentBytes(Long attachmentId, AttachmentEntity[] outMeta) {
        accessGuard.requirePermission("attachment.read");
        AttachmentEntity att = attachmentRepo.findById(attachmentId)
                .orElseThrow(() -> new ApiException.NotFound("Attachment not found."));
        Long vesselId = resolveAttachmentVesselId(att);
        if (vesselId != null) {
            accessGuard.requireVesselRead(vesselId, "DOCUMENTS");
        }
        Path path = Path.of(props.getStorage().getLocalDir()).toAbsolutePath().normalize().resolve(att.getStorageKey()).normalize();
        if (!Files.exists(path)) {
            throw new ApiException.NotFound("Attachment file missing from storage.");
        }
        if (outMeta != null && outMeta.length > 0) outMeta[0] = att;
        try {
            return Files.readAllBytes(path);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to read attachment file", ex);
        }
    }

    private AttachmentEntity storeAttachment(
            MultipartFile file, Long vesselId, Long txId, Long maintId, Long docId, Long capId) {
        if (file == null || file.isEmpty()) {
            throw new ApiException.BadRequest("File is required.");
        }
        if (file.getSize() > props.getStorage().getMaxSizeBytes()) {
            throw new ApiException.BadRequest("File exceeds maximum allowed size.");
        }
        String mime = file.getContentType() != null ? file.getContentType() : "application/octet-stream";
        if (!ALLOWED_MIME.contains(mime)) {
            throw new ApiException.UnsupportedMedia("Only PDF, JPEG, PNG, and WEBP files are allowed.");
        }
        try {
            byte[] bytes = file.getBytes();
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            String checksum = HexFormat.of().formatHex(md.digest(bytes));
            String ext = switch (mime) {
                case "application/pdf" -> ".pdf";
                case "image/png" -> ".png";
                case "image/webp" -> ".webp";
                default -> ".jpg";
            };
            String key = UUID.randomUUID() + ext;
            Path baseDir = Path.of(props.getStorage().getLocalDir()).toAbsolutePath().normalize();
            Files.createDirectories(baseDir);
            Files.write(baseDir.resolve(key), bytes);

            KanakuPrincipal p = accessGuard.currentPrincipal();
            AttachmentEntity att = new AttachmentEntity();
            att.setStorageProvider("local");
            att.setStorageKey(key);
            att.setOriginalName(file.getOriginalFilename() != null ? file.getOriginalFilename() : "document" + ext);
            att.setMimeType(mime);
            att.setSizeBytes((long) bytes.length);
            att.setChecksumSha256(checksum);
            att.setVesselId(vesselId);
            att.setTransactionId(txId);
            att.setMaintenanceRecordId(maintId);
            att.setVesselDocumentId(docId);
            att.setCapitalPurchaseId(capId);
            if ("user".equals(p.realm())) att.setUploadedByUserId(p.actorId());
            else att.setUploadedByStaffId(p.actorId());
            return attachmentRepo.save(att);
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to store attachment", ex);
        }
    }

    private void enqueueCleanupAndDelete(AttachmentEntity att) {
        StorageCleanupJobEntity job = new StorageCleanupJobEntity();
        job.setAttachmentId(att.getId());
        job.setStorageProvider(att.getStorageProvider());
        job.setStorageKey(att.getStorageKey());
        job.setStatus("pending");
        cleanupRepo.save(job);
        attachmentRepo.delete(att);
    }

    private Long resolveAttachmentVesselId(AttachmentEntity att) {
        if (att.getVesselId() != null) return att.getVesselId();
        if (att.getVesselDocumentId() != null) {
            return docRepo.findById(att.getVesselDocumentId()).map(VesselDocumentEntity::getVesselId).orElse(null);
        }
        return null;
    }
}
