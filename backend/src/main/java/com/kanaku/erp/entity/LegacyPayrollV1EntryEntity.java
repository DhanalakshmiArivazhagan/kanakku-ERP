package com.kanaku.erp.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "legacy_payroll_v1_entries")
public class LegacyPayrollV1EntryEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "vessel_id", nullable = false)
    private Long vesselId;

    @Column(name = "legacy_uuid", nullable = false, length = 64)
    private String legacyUuid;

    @Column(name = "worker_name", nullable = false, length = 255)
    private String workerName;

    @Column(name = "mode", nullable = false, length = 16)
    private String mode;

    @Column(name = "trip_legacy_uuid", length = 64)
    private String tripLegacyUuid;

    @Column(name = "period", nullable = false, length = 32)
    private String period;

    @Column(name = "gross", nullable = false, precision = 14, scale = 2)
    private BigDecimal gross = BigDecimal.ZERO;

    @Column(name = "advance", nullable = false, precision = 14, scale = 2)
    private BigDecimal advance = BigDecimal.ZERO;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getVesselId() { return vesselId; }
    public void setVesselId(Long vesselId) { this.vesselId = vesselId; }
    public String getLegacyUuid() { return legacyUuid; }
    public void setLegacyUuid(String legacyUuid) { this.legacyUuid = legacyUuid; }
    public String getWorkerName() { return workerName; }
    public void setWorkerName(String workerName) { this.workerName = workerName; }
    public String getMode() { return mode; }
    public void setMode(String mode) { this.mode = mode; }
    public String getTripLegacyUuid() { return tripLegacyUuid; }
    public void setTripLegacyUuid(String tripLegacyUuid) { this.tripLegacyUuid = tripLegacyUuid; }
    public String getPeriod() { return period; }
    public void setPeriod(String period) { this.period = period; }
    public BigDecimal getGross() { return gross; }
    public void setGross(BigDecimal gross) { this.gross = gross; }
    public BigDecimal getAdvance() { return advance; }
    public void setAdvance(BigDecimal advance) { this.advance = advance; }
    public Instant getCreatedAt() { return createdAt; }
}
