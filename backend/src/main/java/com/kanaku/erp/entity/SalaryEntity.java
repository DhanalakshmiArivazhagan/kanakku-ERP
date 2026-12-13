package com.kanaku.erp.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "salaries")
public class SalaryEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "crew_member_id", nullable = false)
    private Long crewMemberId;

    @Column(name = "vessel_id", nullable = false)
    private Long vesselId;

    @Column(name = "legacy_uuid", unique = true, length = 64)
    private String legacyUuid;

    @Column(name = "month", nullable = false, length = 7, columnDefinition = "CHAR(7)")
    private String month;

    @Column(name = "mode", nullable = false, length = 16)
    private String mode = "share";

    @Column(name = "rate", precision = 14, scale = 2)
    private BigDecimal rate = BigDecimal.ZERO;

    private Integer days = 0;

    @Column(name = "percentage", precision = 7, scale = 4)
    private BigDecimal percentage = BigDecimal.ZERO;

    @Column(name = "demo_trip", precision = 14, scale = 2)
    private BigDecimal demoTrip = BigDecimal.ZERO;

    @Column(name = "extra", precision = 14, scale = 2)
    private BigDecimal extra = BigDecimal.ZERO;

    @Column(name = "overtime", nullable = false, precision = 14, scale = 2)
    private BigDecimal overtime = BigDecimal.ZERO;

    @Column(name = "bonus", precision = 14, scale = 2)
    private BigDecimal bonus = BigDecimal.ZERO;

    @Column(name = "advance", precision = 14, scale = 2)
    private BigDecimal advance = BigDecimal.ZERO;

    @Column(name = "deduction", precision = 14, scale = 2)
    private BigDecimal deduction = BigDecimal.ZERO;

    @Column(name = "salary_multiplier")
    private Integer salaryMultiplier = 1;

    @Column(name = "beta_amount", precision = 14, scale = 2)
    private BigDecimal betaAmount = BigDecimal.ZERO;

    @Column(name = "beta_multiplier")
    private Integer betaMultiplier = 1;

    @Column(name = "beta_mode", length = 16)
    private String betaMode = "per-day";

    @Column(name = "frozen", nullable = false)
    private boolean frozen = false;

    @Column(name = "frozen_net", precision = 14, scale = 2)
    private BigDecimal frozenNet;

    @Column(name = "frozen_basic", precision = 14, scale = 2)
    private BigDecimal frozenBasic;

    @Column(name = "frozen_trip", precision = 14, scale = 2)
    private BigDecimal frozenTrip;

    @Column(name = "frozen_salary_top_up", precision = 14, scale = 2)
    private BigDecimal frozenSalaryTopUp;

    @Column(name = "frozen_beta", precision = 14, scale = 2)
    private BigDecimal frozenBeta;

    @Column(name = "frozen_beta_days")
    private Integer frozenBetaDays;

    @Column(name = "approved", nullable = false)
    private boolean approved = false;

    @Column(name = "approved_at")
    private Instant approvedAt;

    @Column(name = "approved_by_user_id")
    private Long approvedByUserId;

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
    public Long getCrewMemberId() { return crewMemberId; }
    public void setCrewMemberId(Long crewMemberId) { this.crewMemberId = crewMemberId; }
    public Long getVesselId() { return vesselId; }
    public void setVesselId(Long vesselId) { this.vesselId = vesselId; }
    public String getLegacyUuid() { return legacyUuid; }
    public void setLegacyUuid(String legacyUuid) { this.legacyUuid = legacyUuid; }
    public String getMonth() { return month; }
    public void setMonth(String month) { this.month = month; }
    public String getMode() { return mode; }
    public void setMode(String mode) { this.mode = mode; }
    public BigDecimal getRate() { return rate; }
    public void setRate(BigDecimal rate) { this.rate = rate; }
    public Integer getDays() { return days; }
    public void setDays(Integer days) { this.days = days; }
    public BigDecimal getPercentage() { return percentage; }
    public void setPercentage(BigDecimal percentage) { this.percentage = percentage; }
    public BigDecimal getDemoTrip() { return demoTrip; }
    public void setDemoTrip(BigDecimal demoTrip) { this.demoTrip = demoTrip; }
    public BigDecimal getExtra() { return extra; }
    public void setExtra(BigDecimal extra) { this.extra = extra; }
    public BigDecimal getOvertime() { return overtime; }
    public void setOvertime(BigDecimal overtime) { this.overtime = overtime; }
    public BigDecimal getBonus() { return bonus; }
    public void setBonus(BigDecimal bonus) { this.bonus = bonus; }
    public BigDecimal getAdvance() { return advance; }
    public void setAdvance(BigDecimal advance) { this.advance = advance; }
    public BigDecimal getDeduction() { return deduction; }
    public void setDeduction(BigDecimal deduction) { this.deduction = deduction; }
    public Integer getSalaryMultiplier() { return salaryMultiplier; }
    public void setSalaryMultiplier(Integer salaryMultiplier) { this.salaryMultiplier = salaryMultiplier; }
    public BigDecimal getBetaAmount() { return betaAmount; }
    public void setBetaAmount(BigDecimal betaAmount) { this.betaAmount = betaAmount; }
    public Integer getBetaMultiplier() { return betaMultiplier; }
    public void setBetaMultiplier(Integer betaMultiplier) { this.betaMultiplier = betaMultiplier; }
    public String getBetaMode() { return betaMode; }
    public void setBetaMode(String betaMode) { this.betaMode = betaMode; }
    public boolean isFrozen() { return frozen; }
    public void setFrozen(boolean frozen) { this.frozen = frozen; }
    public BigDecimal getFrozenNet() { return frozenNet; }
    public void setFrozenNet(BigDecimal frozenNet) { this.frozenNet = frozenNet; }
    public BigDecimal getFrozenBasic() { return frozenBasic; }
    public void setFrozenBasic(BigDecimal frozenBasic) { this.frozenBasic = frozenBasic; }
    public BigDecimal getFrozenTrip() { return frozenTrip; }
    public void setFrozenTrip(BigDecimal frozenTrip) { this.frozenTrip = frozenTrip; }
    public BigDecimal getFrozenSalaryTopUp() { return frozenSalaryTopUp; }
    public void setFrozenSalaryTopUp(BigDecimal frozenSalaryTopUp) { this.frozenSalaryTopUp = frozenSalaryTopUp; }
    public BigDecimal getFrozenBeta() { return frozenBeta; }
    public void setFrozenBeta(BigDecimal frozenBeta) { this.frozenBeta = frozenBeta; }
    public Integer getFrozenBetaDays() { return frozenBetaDays; }
    public void setFrozenBetaDays(Integer frozenBetaDays) { this.frozenBetaDays = frozenBetaDays; }
    public boolean isApproved() { return approved; }
    public void setApproved(boolean approved) { this.approved = approved; }
    public Instant getApprovedAt() { return approvedAt; }
    public void setApprovedAt(Instant approvedAt) { this.approvedAt = approvedAt; }
    public Long getApprovedByUserId() { return approvedByUserId; }
    public void setApprovedByUserId(Long approvedByUserId) { this.approvedByUserId = approvedByUserId; }
}
