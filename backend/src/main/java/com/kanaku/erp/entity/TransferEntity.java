package com.kanaku.erp.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "transfers")
public class TransferEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "vessel_id", nullable = false)
    private Long vesselId;

    @Column(name = "crew_member_id")
    private Long crewMemberId;

    @Column(name = "legacy_uuid", unique = true, length = 64)
    private String legacyUuid;

    @Column(name = "name_snapshot", length = 255)
    private String nameSnapshot;

    @Column(name = "boat_snapshot", length = 255)
    private String boatSnapshot;

    @Column(name = "month", length = 7, columnDefinition = "CHAR(7)")
    private String month;

    @Column(name = "transferred_at")
    private LocalDate transferredAt;

    @Column(name = "method", nullable = false, length = 16)
    private String method;

    @Column(name = "destination", length = 1024)
    private String destination;

    @Column(name = "amount", nullable = false, precision = 14, scale = 2)
    private BigDecimal amount = BigDecimal.ZERO;

    @Column(name = "status", nullable = false, length = 16)
    private String status = "Pending";

    @Column(name = "outcome", length = 255)
    private String outcome;

    @Column(name = "idempotency_key", unique = true, length = 64)
    private String idempotencyKey;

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
    public Long getCrewMemberId() { return crewMemberId; }
    public void setCrewMemberId(Long crewMemberId) { this.crewMemberId = crewMemberId; }
    public String getLegacyUuid() { return legacyUuid; }
    public void setLegacyUuid(String legacyUuid) { this.legacyUuid = legacyUuid; }
    public String getNameSnapshot() { return nameSnapshot; }
    public void setNameSnapshot(String nameSnapshot) { this.nameSnapshot = nameSnapshot; }
    public String getBoatSnapshot() { return boatSnapshot; }
    public void setBoatSnapshot(String boatSnapshot) { this.boatSnapshot = boatSnapshot; }
    public String getMonth() { return month; }
    public void setMonth(String month) { this.month = month; }
    public LocalDate getTransferredAt() { return transferredAt; }
    public void setTransferredAt(LocalDate transferredAt) { this.transferredAt = transferredAt; }
    public String getMethod() { return method; }
    public void setMethod(String method) { this.method = method; }
    public String getDestination() { return destination; }
    public void setDestination(String destination) { this.destination = destination; }
    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getOutcome() { return outcome; }
    public void setOutcome(String outcome) { this.outcome = outcome; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
