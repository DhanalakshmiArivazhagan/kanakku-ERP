package com.kanaku.erp.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "trips")
public class TripEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "vessel_id", nullable = false)
    private Long vesselId;

    @Column(name = "legacy_uuid", unique = true, length = 64)
    private String legacyUuid;

    @Column(name = "trip_number", nullable = false, length = 64)
    private String tripNumber;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    private Integer days;
    private Integer workers;

    @Column(name = "ration_title", length = 255)
    private String rationTitle;

    @Column(name = "manpower_agent_name", length = 255)
    private String manpowerAgentName;

    @Column(name = "manpower_agent_fee", precision = 14, scale = 2)
    private BigDecimal manpowerAgentFee;

    @Column(name = "diesel_litres", precision = 14, scale = 4)
    private BigDecimal dieselLitres;

    @Column(name = "diesel_price_per_litre", precision = 14, scale = 4)
    private BigDecimal dieselPricePerLitre;

    @Column(name = "kerosine_cans", precision = 14, scale = 4)
    private BigDecimal kerosineCans;

    @Column(name = "kerosine_price_per_can", precision = 14, scale = 4)
    private BigDecimal kerosinePricePerCan;

    @Column(name = "petrol_litres", precision = 14, scale = 4)
    private BigDecimal petrolLitres;

    @Column(name = "petrol_price_per_litre", precision = 14, scale = 4)
    private BigDecimal petrolPricePerLitre;

    @Column(name = "ice_blocks", precision = 14, scale = 4)
    private BigDecimal iceBlocks;

    @Column(name = "ice_price_per_block", precision = 14, scale = 4)
    private BigDecimal icePricePerBlock;

    @Column(name = "fish_sold_amount", precision = 14, scale = 2)
    private BigDecimal fishSoldAmount;

    @Column(name = "harbour_commission_pct", precision = 7, scale = 4)
    private BigDecimal harbourCommissionPct;

    @Column(name = "harbour_commission_type", length = 16)
    private String harbourCommissionType;

    @Column(name = "harbour_paid", precision = 14, scale = 2)
    private BigDecimal harbourPaid;

    @Column(name = "travel_expenditure", precision = 14, scale = 2)
    private BigDecimal travelExpenditure;

    @Column(name = "misc_expenses", precision = 14, scale = 2)
    private BigDecimal miscExpenses;

    @Column(name = "owner_pct", precision = 7, scale = 4)
    private BigDecimal ownerPct;

    @Column(name = "worker_pct", precision = 7, scale = 4)
    private BigDecimal workerPct;

    @Column(name = "owners_count")
    private Integer ownersCount;

    @Column(name = "vallam_engine_shares", precision = 14, scale = 4)
    private BigDecimal vallamEngineShares;

    @Column(name = "vallam_vallam_shares", precision = 14, scale = 4)
    private BigDecimal vallamVallamShares;

    @Column(name = "vallam_owner_extra_shares", precision = 14, scale = 4)
    private BigDecimal vallamOwnerExtraShares;

    @Column(name = "vallam_per_share", precision = 14, scale = 4)
    private BigDecimal vallamPerShare;

    @Column(name = "fuel_cost", precision = 14, scale = 2)
    private BigDecimal fuelCost;

    @Column(name = "ice_cost", precision = 14, scale = 2)
    private BigDecimal iceCost;

    @Column(name = "ration_total", precision = 14, scale = 2)
    private BigDecimal rationTotal;

    @Column(name = "commission_amount", precision = 14, scale = 2)
    private BigDecimal commissionAmount;

    @Column(name = "net_after_deductions", precision = 14, scale = 2)
    private BigDecimal netAfterDeductions;

    @Column(name = "owner_share", precision = 14, scale = 2)
    private BigDecimal ownerShare;

    @Column(name = "workers_share", precision = 14, scale = 2)
    private BigDecimal workersShare;

    @Column(name = "per_worker_share", precision = 14, scale = 2)
    private BigDecimal perWorkerShare;

    @Column(name = "per_owner_share", precision = 14, scale = 2)
    private BigDecimal perOwnerShare;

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
    public String getTripNumber() { return tripNumber; }
    public void setTripNumber(String tripNumber) { this.tripNumber = tripNumber; }
    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }
    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }
    public Integer getDays() { return days; }
    public void setDays(Integer days) { this.days = days; }
    public Integer getWorkers() { return workers; }
    public void setWorkers(Integer workers) { this.workers = workers; }
    public String getRationTitle() { return rationTitle; }
    public void setRationTitle(String rationTitle) { this.rationTitle = rationTitle; }
    public String getManpowerAgentName() { return manpowerAgentName; }
    public void setManpowerAgentName(String manpowerAgentName) { this.manpowerAgentName = manpowerAgentName; }
    public BigDecimal getManpowerAgentFee() { return manpowerAgentFee; }
    public void setManpowerAgentFee(BigDecimal manpowerAgentFee) { this.manpowerAgentFee = manpowerAgentFee; }
    public BigDecimal getDieselLitres() { return dieselLitres; }
    public void setDieselLitres(BigDecimal dieselLitres) { this.dieselLitres = dieselLitres; }
    public BigDecimal getDieselPricePerLitre() { return dieselPricePerLitre; }
    public void setDieselPricePerLitre(BigDecimal dieselPricePerLitre) { this.dieselPricePerLitre = dieselPricePerLitre; }
    public BigDecimal getKerosineCans() { return kerosineCans; }
    public void setKerosineCans(BigDecimal kerosineCans) { this.kerosineCans = kerosineCans; }
    public BigDecimal getKerosinePricePerCan() { return kerosinePricePerCan; }
    public void setKerosinePricePerCan(BigDecimal kerosinePricePerCan) { this.kerosinePricePerCan = kerosinePricePerCan; }
    public BigDecimal getPetrolLitres() { return petrolLitres; }
    public void setPetrolLitres(BigDecimal petrolLitres) { this.petrolLitres = petrolLitres; }
    public BigDecimal getPetrolPricePerLitre() { return petrolPricePerLitre; }
    public void setPetrolPricePerLitre(BigDecimal petrolPricePerLitre) { this.petrolPricePerLitre = petrolPricePerLitre; }
    public BigDecimal getIceBlocks() { return iceBlocks; }
    public void setIceBlocks(BigDecimal iceBlocks) { this.iceBlocks = iceBlocks; }
    public BigDecimal getIcePricePerBlock() { return icePricePerBlock; }
    public void setIcePricePerBlock(BigDecimal icePricePerBlock) { this.icePricePerBlock = icePricePerBlock; }
    public BigDecimal getFishSoldAmount() { return fishSoldAmount; }
    public void setFishSoldAmount(BigDecimal fishSoldAmount) { this.fishSoldAmount = fishSoldAmount; }
    public BigDecimal getHarbourCommissionPct() { return harbourCommissionPct; }
    public void setHarbourCommissionPct(BigDecimal harbourCommissionPct) { this.harbourCommissionPct = harbourCommissionPct; }
    public String getHarbourCommissionType() { return harbourCommissionType; }
    public void setHarbourCommissionType(String harbourCommissionType) { this.harbourCommissionType = harbourCommissionType; }
    public BigDecimal getHarbourPaid() { return harbourPaid; }
    public void setHarbourPaid(BigDecimal harbourPaid) { this.harbourPaid = harbourPaid; }
    public BigDecimal getTravelExpenditure() { return travelExpenditure; }
    public void setTravelExpenditure(BigDecimal travelExpenditure) { this.travelExpenditure = travelExpenditure; }
    public BigDecimal getMiscExpenses() { return miscExpenses; }
    public void setMiscExpenses(BigDecimal miscExpenses) { this.miscExpenses = miscExpenses; }
    public BigDecimal getOwnerPct() { return ownerPct; }
    public void setOwnerPct(BigDecimal ownerPct) { this.ownerPct = ownerPct; }
    public BigDecimal getWorkerPct() { return workerPct; }
    public void setWorkerPct(BigDecimal workerPct) { this.workerPct = workerPct; }
    public Integer getOwnersCount() { return ownersCount; }
    public void setOwnersCount(Integer ownersCount) { this.ownersCount = ownersCount; }
    public BigDecimal getVallamEngineShares() { return vallamEngineShares; }
    public void setVallamEngineShares(BigDecimal vallamEngineShares) { this.vallamEngineShares = vallamEngineShares; }
    public BigDecimal getVallamVallamShares() { return vallamVallamShares; }
    public void setVallamVallamShares(BigDecimal vallamVallamShares) { this.vallamVallamShares = vallamVallamShares; }
    public BigDecimal getVallamOwnerExtraShares() { return vallamOwnerExtraShares; }
    public void setVallamOwnerExtraShares(BigDecimal vallamOwnerExtraShares) { this.vallamOwnerExtraShares = vallamOwnerExtraShares; }
    public BigDecimal getVallamPerShare() { return vallamPerShare; }
    public void setVallamPerShare(BigDecimal vallamPerShare) { this.vallamPerShare = vallamPerShare; }
    public BigDecimal getFuelCost() { return fuelCost; }
    public void setFuelCost(BigDecimal fuelCost) { this.fuelCost = fuelCost; }
    public BigDecimal getIceCost() { return iceCost; }
    public void setIceCost(BigDecimal iceCost) { this.iceCost = iceCost; }
    public BigDecimal getRationTotal() { return rationTotal; }
    public void setRationTotal(BigDecimal rationTotal) { this.rationTotal = rationTotal; }
    public BigDecimal getCommissionAmount() { return commissionAmount; }
    public void setCommissionAmount(BigDecimal commissionAmount) { this.commissionAmount = commissionAmount; }
    public BigDecimal getNetAfterDeductions() { return netAfterDeductions; }
    public void setNetAfterDeductions(BigDecimal netAfterDeductions) { this.netAfterDeductions = netAfterDeductions; }
    public BigDecimal getOwnerShare() { return ownerShare; }
    public void setOwnerShare(BigDecimal ownerShare) { this.ownerShare = ownerShare; }
    public BigDecimal getWorkersShare() { return workersShare; }
    public void setWorkersShare(BigDecimal workersShare) { this.workersShare = workersShare; }
    public BigDecimal getPerWorkerShare() { return perWorkerShare; }
    public void setPerWorkerShare(BigDecimal perWorkerShare) { this.perWorkerShare = perWorkerShare; }
    public BigDecimal getPerOwnerShare() { return perOwnerShare; }
    public void setPerOwnerShare(BigDecimal perOwnerShare) { this.perOwnerShare = perOwnerShare; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
