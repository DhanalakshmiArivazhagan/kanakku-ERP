package com.kanaku.erp.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "payroll_audit")
public class PayrollAuditEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "vessel_id", nullable = false)
    private Long vesselId;

    @Column(name = "legacy_uuid", unique = true, length = 64)
    private String legacyUuid;

    @Column(name = "`at`", nullable = false)
    private Instant at;

    @Column(name = "action", columnDefinition = "TEXT")
    private String action;

    @PrePersist
    void prePersist() {
        if (at == null) at = Instant.now();
    }

    public Long getId() { return id; }
    public Long getVesselId() { return vesselId; }
    public void setVesselId(Long vesselId) { this.vesselId = vesselId; }
    public String getLegacyUuid() { return legacyUuid; }
    public void setLegacyUuid(String legacyUuid) { this.legacyUuid = legacyUuid; }
    public Instant getAt() { return at; }
    public void setAt(Instant at) { this.at = at; }
    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }
}
