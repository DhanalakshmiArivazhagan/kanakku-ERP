package com.kanaku.erp.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "machine_assets")
public class MachineAssetEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "vessel_id", nullable = false)
    private Long vesselId;

    @Column(name = "legacy_uuid", unique = true, length = 64)
    private String legacyUuid;

    @Column(name = "category", nullable = false, length = 16)
    private String category;

    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Column(name = "model", length = 255)
    private String model;

    @Column(name = "installed_at")
    private LocalDate installedAt;

    @Column(name = "last_service_at")
    private LocalDate lastServiceAt;

    @Column(name = "next_service_at")
    private LocalDate nextServiceAt;

    @Column(name = "last_oil_change_at")
    private LocalDate lastOilChangeAt;

    @Column(name = "next_oil_change_at")
    private LocalDate nextOilChangeAt;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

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
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getModel() { return model; }
    public void setModel(String model) { this.model = model; }
    public LocalDate getInstalledAt() { return installedAt; }
    public void setInstalledAt(LocalDate installedAt) { this.installedAt = installedAt; }
    public LocalDate getLastServiceAt() { return lastServiceAt; }
    public void setLastServiceAt(LocalDate lastServiceAt) { this.lastServiceAt = lastServiceAt; }
    public LocalDate getNextServiceAt() { return nextServiceAt; }
    public void setNextServiceAt(LocalDate nextServiceAt) { this.nextServiceAt = nextServiceAt; }
    public LocalDate getLastOilChangeAt() { return lastOilChangeAt; }
    public void setLastOilChangeAt(LocalDate lastOilChangeAt) { this.lastOilChangeAt = lastOilChangeAt; }
    public LocalDate getNextOilChangeAt() { return nextOilChangeAt; }
    public void setNextOilChangeAt(LocalDate nextOilChangeAt) { this.nextOilChangeAt = nextOilChangeAt; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
