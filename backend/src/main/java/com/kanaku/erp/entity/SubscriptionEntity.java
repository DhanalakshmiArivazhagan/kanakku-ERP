package com.kanaku.erp.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "subscriptions")
public class SubscriptionEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_user_id", nullable = false)
    private Long ownerUserId;

    @Column(name = "vessel_id")
    private Long vesselId;

    @Column(name = "legacy_uuid", unique = true, length = 64)
    private String legacyUuid;

    @Column(name = "vessel_name_snapshot", length = 255)
    private String vesselNameSnapshot;

    @Column(name = "plan_id")
    private Long planId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "starts_at")
    private Instant startsAt;

    @Column(name = "expires_at")
    private Instant expiresAt;

    @Column(name = "status", nullable = false, length = 16)
    private String status = "active";

    @Column(name = "subtotal", nullable = false, precision = 14, scale = 2)
    private BigDecimal subtotal = BigDecimal.ZERO;

    @Column(name = "discount", nullable = false, precision = 14, scale = 2)
    private BigDecimal discount = BigDecimal.ZERO;

    @Column(name = "total", nullable = false, precision = 14, scale = 2)
    private BigDecimal total = BigDecimal.ZERO;

    @Column(name = "code", length = 64)
    private String code;

    @Column(name = "mode", nullable = false, length = 16)
    private String mode = "sandbox";

    @Column(name = "payment_provider", nullable = false, length = 16)
    private String paymentProvider = "sandbox";

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Column(name = "renewed_from_id")
    private Long renewedFromId;

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getOwnerUserId() { return ownerUserId; }
    public void setOwnerUserId(Long ownerUserId) { this.ownerUserId = ownerUserId; }
    public Long getVesselId() { return vesselId; }
    public void setVesselId(Long vesselId) { this.vesselId = vesselId; }
    public String getLegacyUuid() { return legacyUuid; }
    public void setLegacyUuid(String legacyUuid) { this.legacyUuid = legacyUuid; }
    public String getVesselNameSnapshot() { return vesselNameSnapshot; }
    public void setVesselNameSnapshot(String vesselNameSnapshot) { this.vesselNameSnapshot = vesselNameSnapshot; }
    public Long getPlanId() { return planId; }
    public void setPlanId(Long planId) { this.planId = planId; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getStartsAt() { return startsAt; }
    public void setStartsAt(Instant startsAt) { this.startsAt = startsAt; }
    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public BigDecimal getSubtotal() { return subtotal; }
    public void setSubtotal(BigDecimal subtotal) { this.subtotal = subtotal; }
    public BigDecimal getDiscount() { return discount; }
    public void setDiscount(BigDecimal discount) { this.discount = discount; }
    public BigDecimal getTotal() { return total; }
    public void setTotal(BigDecimal total) { this.total = total; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getMode() { return mode; }
    public void setMode(String mode) { this.mode = mode; }
    public String getPaymentProvider() { return paymentProvider; }
    public void setPaymentProvider(String paymentProvider) { this.paymentProvider = paymentProvider; }
    public Instant getCancelledAt() { return cancelledAt; }
    public void setCancelledAt(Instant cancelledAt) { this.cancelledAt = cancelledAt; }
    public Long getRenewedFromId() { return renewedFromId; }
    public void setRenewedFromId(Long renewedFromId) { this.renewedFromId = renewedFromId; }
}
