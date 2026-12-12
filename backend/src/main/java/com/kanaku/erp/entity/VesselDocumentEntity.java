package com.kanaku.erp.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "vessel_documents")
public class VesselDocumentEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "vessel_id", nullable = false)
    private Long vesselId;

    @Column(name = "legacy_uuid", unique = true, length = 64)
    private String legacyUuid;

    @Column(name = "type", nullable = false, length = 16)
    private String type = "other";

    @Column(name = "label", length = 255)
    private String label;

    @Column(name = "doc_number", length = 255)
    private String docNumber;

    @Column(name = "expiry_date")
    private LocalDate expiryDate;

    @Column(name = "notify_30", nullable = false)
    private boolean notify30 = true;

    @Column(name = "notify_15", nullable = false)
    private boolean notify15 = true;

    @Column(name = "notify_7", nullable = false)
    private boolean notify7 = true;

    @Column(name = "notify_day", nullable = false)
    private boolean notifyDay = true;

    @Column(name = "document_media_id")
    private Long documentMediaId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getVesselId() { return vesselId; }
    public void setVesselId(Long vesselId) { this.vesselId = vesselId; }
    public String getLegacyUuid() { return legacyUuid; }
    public void setLegacyUuid(String legacyUuid) { this.legacyUuid = legacyUuid; }
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }
    public String getDocNumber() { return docNumber; }
    public void setDocNumber(String docNumber) { this.docNumber = docNumber; }
    public LocalDate getExpiryDate() { return expiryDate; }
    public void setExpiryDate(LocalDate expiryDate) { this.expiryDate = expiryDate; }
    public boolean isNotify30() { return notify30; }
    public void setNotify30(boolean notify30) { this.notify30 = notify30; }
    public boolean isNotify15() { return notify15; }
    public void setNotify15(boolean notify15) { this.notify15 = notify15; }
    public boolean isNotify7() { return notify7; }
    public void setNotify7(boolean notify7) { this.notify7 = notify7; }
    public boolean isNotifyDay() { return notifyDay; }
    public void setNotifyDay(boolean notifyDay) { this.notifyDay = notifyDay; }
    public Long getDocumentMediaId() { return documentMediaId; }
    public void setDocumentMediaId(Long documentMediaId) { this.documentMediaId = documentMediaId; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
