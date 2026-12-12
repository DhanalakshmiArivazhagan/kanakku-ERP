package com.kanaku.erp.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "crew_members")
public class CrewMemberEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "vessel_id", nullable = false)
    private Long vesselId;

    @Column(name = "legacy_uuid", unique = true, length = 64)
    private String legacyUuid;

    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Column(name = "role", length = 128)
    private String role;

    @Column(name = "phone", length = 32)
    private String phone;

    @Column(name = "holder", length = 255)
    private String holder;

    @Column(name = "bank", length = 255)
    private String bank;

    @Column(name = "last4", length = 255)
    private String last4;

    @Column(name = "ifsc", length = 1024)
    private String ifsc;

    @Column(name = "upi", length = 1024)
    private String upi;

    @Column(name = "verified", nullable = false)
    private boolean verified = false;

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
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getHolder() { return holder; }
    public void setHolder(String holder) { this.holder = holder; }
    public String getBank() { return bank; }
    public void setBank(String bank) { this.bank = bank; }
    public String getLast4() { return last4; }
    public void setLast4(String last4) { this.last4 = last4; }
    public String getIfsc() { return ifsc; }
    public void setIfsc(String ifsc) { this.ifsc = ifsc; }
    public String getUpi() { return upi; }
    public void setUpi(String upi) { this.upi = upi; }
    public boolean isVerified() { return verified; }
    public void setVerified(boolean verified) { this.verified = verified; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
