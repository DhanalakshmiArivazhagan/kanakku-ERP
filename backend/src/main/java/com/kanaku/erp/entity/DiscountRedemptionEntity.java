package com.kanaku.erp.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "discount_redemptions")
public class DiscountRedemptionEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "discount_id", nullable = false)
    private Long discountId;

    @Column(name = "subscription_id", nullable = false)
    private Long subscriptionId;

    @Column(name = "owner_user_id", nullable = false)
    private Long ownerUserId;

    @Column(name = "redeemed_at", nullable = false, updatable = false)
    private Instant redeemedAt;

    @PrePersist
    void prePersist() {
        if (redeemedAt == null) redeemedAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getDiscountId() { return discountId; }
    public void setDiscountId(Long discountId) { this.discountId = discountId; }
    public Long getSubscriptionId() { return subscriptionId; }
    public void setSubscriptionId(Long subscriptionId) { this.subscriptionId = subscriptionId; }
    public Long getOwnerUserId() { return ownerUserId; }
    public void setOwnerUserId(Long ownerUserId) { this.ownerUserId = ownerUserId; }
    public Instant getRedeemedAt() { return redeemedAt; }
}
