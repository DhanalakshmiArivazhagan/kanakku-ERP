package com.kanaku.erp.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "attachments")
public class AttachmentEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "storage_provider", nullable = false, length = 16)
    private String storageProvider = "local";

    @Column(name = "storage_key", nullable = false, length = 512)
    private String storageKey;

    @Column(name = "original_name", nullable = false, length = 255)
    private String originalName;

    @Column(name = "mime_type", nullable = false, length = 128)
    private String mimeType;

    @Column(name = "size_bytes", nullable = false)
    private Long sizeBytes;

    @Column(name = "checksum_sha256", nullable = false, length = 64, columnDefinition = "CHAR(64)")
    private String checksumSha256;

    @Column(name = "vessel_id")
    private Long vesselId;

    @Column(name = "transaction_id")
    private Long transactionId;

    @Column(name = "maintenance_record_id")
    private Long maintenanceRecordId;

    @Column(name = "vessel_document_id")
    private Long vesselDocumentId;

    @Column(name = "capital_purchase_id")
    private Long capitalPurchaseId;

    @Column(name = "uploaded_by_user_id")
    private Long uploadedByUserId;

    @Column(name = "uploaded_by_staff_id")
    private Long uploadedByStaffId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public String getStorageProvider() { return storageProvider; }
    public void setStorageProvider(String storageProvider) { this.storageProvider = storageProvider; }
    public String getStorageKey() { return storageKey; }
    public void setStorageKey(String storageKey) { this.storageKey = storageKey; }
    public String getOriginalName() { return originalName; }
    public void setOriginalName(String originalName) { this.originalName = originalName; }
    public String getMimeType() { return mimeType; }
    public void setMimeType(String mimeType) { this.mimeType = mimeType; }
    public Long getSizeBytes() { return sizeBytes; }
    public void setSizeBytes(Long sizeBytes) { this.sizeBytes = sizeBytes; }
    public String getChecksumSha256() { return checksumSha256; }
    public void setChecksumSha256(String checksumSha256) { this.checksumSha256 = checksumSha256; }
    public Long getVesselId() { return vesselId; }
    public void setVesselId(Long vesselId) { this.vesselId = vesselId; }
    public Long getTransactionId() { return transactionId; }
    public void setTransactionId(Long transactionId) { this.transactionId = transactionId; }
    public Long getMaintenanceRecordId() { return maintenanceRecordId; }
    public void setMaintenanceRecordId(Long maintenanceRecordId) { this.maintenanceRecordId = maintenanceRecordId; }
    public Long getVesselDocumentId() { return vesselDocumentId; }
    public void setVesselDocumentId(Long vesselDocumentId) { this.vesselDocumentId = vesselDocumentId; }
    public Long getCapitalPurchaseId() { return capitalPurchaseId; }
    public void setCapitalPurchaseId(Long capitalPurchaseId) { this.capitalPurchaseId = capitalPurchaseId; }
    public Long getUploadedByUserId() { return uploadedByUserId; }
    public void setUploadedByUserId(Long uploadedByUserId) { this.uploadedByUserId = uploadedByUserId; }
    public Long getUploadedByStaffId() { return uploadedByStaffId; }
    public void setUploadedByStaffId(Long uploadedByStaffId) { this.uploadedByStaffId = uploadedByStaffId; }
    public Instant getCreatedAt() { return createdAt; }
}
