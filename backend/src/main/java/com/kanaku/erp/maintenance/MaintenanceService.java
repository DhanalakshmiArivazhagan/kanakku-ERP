package com.kanaku.erp.maintenance;

import com.kanaku.erp.entity.*;
import com.kanaku.erp.exception.ApiException;
import com.kanaku.erp.repository.*;
import com.kanaku.erp.security.AccessGuard;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MaintenanceService {

    private final EquipmentPurchaseRepository equipRepo;
    private final MachineAssetRepository assetRepo;
    private final MaintenanceRecordRepository recordRepo;
    private final FishingNetRepository netRepo;
    private final CapitalPurchaseRepository capitalRepo;
    private final CapitalShareholderRepository shareholderRepo;
    private final CapitalPaymentRepository capitalPaymentRepo;
    private final InventoryItemRepository inventoryRepo;
    private final InventoryMovementRepository movementRepo;
    private final AccessGuard accessGuard;

    public MaintenanceService(
            EquipmentPurchaseRepository equipRepo,
            MachineAssetRepository assetRepo,
            MaintenanceRecordRepository recordRepo,
            FishingNetRepository netRepo,
            CapitalPurchaseRepository capitalRepo,
            CapitalShareholderRepository shareholderRepo,
            CapitalPaymentRepository capitalPaymentRepo,
            InventoryItemRepository inventoryRepo,
            InventoryMovementRepository movementRepo,
            AccessGuard accessGuard) {
        this.equipRepo = equipRepo;
        this.assetRepo = assetRepo;
        this.recordRepo = recordRepo;
        this.netRepo = netRepo;
        this.capitalRepo = capitalRepo;
        this.shareholderRepo = shareholderRepo;
        this.capitalPaymentRepo = capitalPaymentRepo;
        this.inventoryRepo = inventoryRepo;
        this.movementRepo = movementRepo;
        this.accessGuard = accessGuard;
    }

    public record EquipmentRequest(String legacyUuid, @NotBlank String name, @NotNull BigDecimal cost, LocalDate date, String frequency, String category) {}
    public record MachineAssetRequest(String legacyUuid, @NotBlank String category, @NotBlank String name, String model, LocalDate installedAt, LocalDate lastServiceAt, LocalDate nextServiceAt, LocalDate lastOilChangeAt, LocalDate nextOilChangeAt, String notes) {}
    public record MaintenanceRecordRequest(String legacyUuid, @NotNull LocalDate serviceAt, @NotBlank String type, String notes, @NotNull BigDecimal cost) {}
    public record FishingNetRequest(String legacyUuid, @NotBlank String netType, String customName, String season, Integer quantity, BigDecimal lengthM, LocalDate purchaseAt, BigDecimal cost, String conditionStatus, String notes) {}
    public record ShareholderInput(String legacyUuid, @NotBlank String name, @NotNull BigDecimal shareAmount, BigDecimal amountPaid, LocalDate paidAt) {}
    public record CapitalPurchaseRequest(String legacyUuid, @NotBlank String name, @NotBlank String category, @NotNull BigDecimal totalCost, LocalDate purchaseAt, String notes, List<ShareholderInput> shareholders) {}
    public record CapitalPaymentRequest(String legacyUuid, @NotNull Long shareholderId, @NotNull BigDecimal amount, @NotNull LocalDate paidAt, String method, String notes) {}
    public record InventoryItemRequest(String legacyUuid, @NotBlank String name, @NotBlank String category, String unit, BigDecimal quantity, BigDecimal minThreshold, BigDecimal unitCost, String notes) {}
    public record InventoryMovementRequest(@NotBlank String movementType, @NotNull BigDecimal quantityDelta, BigDecimal unitCost, String reference, String notes) {}

    // ── Equipment ──
    public List<EquipmentPurchaseEntity> listEquipment(Long vesselId) {
        accessGuard.requirePermission("maintenance.read");
        accessGuard.requireVesselRead(vesselId, "MAINTENANCE");
        return equipRepo.findByVesselIdOrderByPurchaseDateDescIdDesc(vesselId);
    }

    @Transactional
    public EquipmentPurchaseEntity createEquipment(Long vesselId, @Valid EquipmentRequest req) {
        accessGuard.requirePermission("maintenance.write");
        accessGuard.requireVesselWrite(vesselId, "MAINTENANCE");
        if (req.legacyUuid() != null && !req.legacyUuid().isBlank()) {
            var existing = equipRepo.findByLegacyUuid(req.legacyUuid());
            if (existing.isPresent()) return existing.get();
        }
        EquipmentPurchaseEntity e = new EquipmentPurchaseEntity();
        e.setVesselId(vesselId);
        e.setLegacyUuid(req.legacyUuid());
        e.setName(req.name().trim());
        e.setCost(req.cost());
        e.setPurchaseDate(req.date() != null ? req.date() : LocalDate.now());
        e.setFrequency(req.frequency() != null ? req.frequency() : "once");
        e.setCategory(req.category() != null ? req.category() : "General");
        return equipRepo.save(e);
    }

    @Transactional
    public void deleteEquipment(Long id) {
        accessGuard.requirePermission("maintenance.write");
        EquipmentPurchaseEntity e = equipRepo.findById(id).orElseThrow(() -> new ApiException.NotFound("Equipment purchase not found."));
        accessGuard.requireVesselWrite(e.getVesselId(), "MAINTENANCE");
        equipRepo.delete(e);
    }

    // ── Machine Assets & Service Records ──
    public List<MachineAssetEntity> listMachines(Long vesselId) {
        accessGuard.requirePermission("maintenance.read");
        accessGuard.requireVesselRead(vesselId, "MAINTENANCE");
        return assetRepo.findByVesselIdOrderByIdDesc(vesselId);
    }

    @Transactional
    public MachineAssetEntity createMachine(Long vesselId, @Valid MachineAssetRequest req) {
        accessGuard.requirePermission("maintenance.write");
        accessGuard.requireVesselWrite(vesselId, "MAINTENANCE");
        MachineAssetEntity m = new MachineAssetEntity();
        m.setVesselId(vesselId);
        m.setLegacyUuid(req.legacyUuid());
        m.setCategory(req.category().toLowerCase());
        m.setName(req.name().trim());
        m.setModel(req.model());
        m.setInstalledAt(req.installedAt());
        m.setLastServiceAt(req.lastServiceAt());
        m.setNextServiceAt(req.nextServiceAt());
        m.setLastOilChangeAt(req.lastOilChangeAt());
        m.setNextOilChangeAt(req.nextOilChangeAt());
        m.setNotes(req.notes());
        return assetRepo.save(m);
    }

    public List<MaintenanceRecordEntity> listMachineRecords(Long assetId) {
        accessGuard.requirePermission("maintenance.read");
        MachineAssetEntity m = assetRepo.findById(assetId).orElseThrow(() -> new ApiException.NotFound("Machine asset not found."));
        accessGuard.requireVesselRead(m.getVesselId(), "MAINTENANCE");
        return recordRepo.findByAssetIdOrderByServiceAtDescIdDesc(assetId);
    }

    @Transactional
    public MaintenanceRecordEntity addMachineRecord(Long assetId, @Valid MaintenanceRecordRequest req) {
        accessGuard.requirePermission("maintenance.write");
        MachineAssetEntity m = assetRepo.findById(assetId).orElseThrow(() -> new ApiException.NotFound("Machine asset not found."));
        accessGuard.requireVesselWrite(m.getVesselId(), "MAINTENANCE");
        MaintenanceRecordEntity r = new MaintenanceRecordEntity();
        r.setAssetId(assetId);
        r.setLegacyUuid(req.legacyUuid());
        r.setServiceAt(req.serviceAt());
        r.setType(req.type().trim());
        r.setNotes(req.notes());
        r.setCost(req.cost());
        m.setLastServiceAt(req.serviceAt());
        assetRepo.save(m);
        return recordRepo.save(r);
    }

    // ── Fishing Nets ──
    public List<FishingNetEntity> listNets(Long vesselId) {
        accessGuard.requirePermission("maintenance.read");
        accessGuard.requireVesselRead(vesselId, "MAINTENANCE");
        return netRepo.findByVesselIdOrderByIdDesc(vesselId);
    }

    @Transactional
    public FishingNetEntity createNet(Long vesselId, @Valid FishingNetRequest req) {
        accessGuard.requirePermission("maintenance.write");
        accessGuard.requireVesselWrite(vesselId, "MAINTENANCE");
        FishingNetEntity n = new FishingNetEntity();
        n.setVesselId(vesselId);
        n.setLegacyUuid(req.legacyUuid());
        n.setNetType(req.netType().trim());
        n.setCustomName(req.customName());
        n.setSeason(req.season());
        n.setQuantity(req.quantity() != null ? req.quantity() : 1);
        n.setLengthM(req.lengthM() != null ? req.lengthM() : BigDecimal.ZERO);
        n.setPurchaseAt(req.purchaseAt());
        n.setCost(req.cost() != null ? req.cost() : BigDecimal.ZERO);
        n.setConditionStatus(req.conditionStatus() != null ? req.conditionStatus().toLowerCase() : "good");
        n.setNotes(req.notes());
        return netRepo.save(n);
    }

    // ── Capital Purchases & Shareholders ──
    public List<CapitalPurchaseEntity> listCapital(Long vesselId) {
        accessGuard.requirePermission("maintenance.read");
        accessGuard.requireVesselRead(vesselId, "MAINTENANCE");
        return capitalRepo.findByVesselIdOrderByIdDesc(vesselId);
    }

    public List<CapitalShareholderEntity> listShareholders(Long capitalId) {
        accessGuard.requirePermission("maintenance.read");
        CapitalPurchaseEntity cp = capitalRepo.findById(capitalId).orElseThrow(() -> new ApiException.NotFound("Capital purchase not found."));
        accessGuard.requireVesselRead(cp.getVesselId(), "MAINTENANCE");
        return shareholderRepo.findByCapitalPurchaseIdOrderByIdAsc(capitalId);
    }

    @Transactional
    public CapitalPurchaseEntity createCapital(Long vesselId, @Valid CapitalPurchaseRequest req) {
        accessGuard.requirePermission("maintenance.write");
        accessGuard.requireVesselWrite(vesselId, "MAINTENANCE");
        CapitalPurchaseEntity cp = new CapitalPurchaseEntity();
        cp.setVesselId(vesselId);
        cp.setLegacyUuid(req.legacyUuid());
        cp.setName(req.name().trim());
        cp.setCategory(req.category().trim());
        cp.setTotalCost(req.totalCost());
        cp.setPurchaseAt(req.purchaseAt());
        cp.setNotes(req.notes());
        cp = capitalRepo.save(cp);

        if (req.shareholders() != null) {
            for (ShareholderInput sh : req.shareholders()) {
                CapitalShareholderEntity se = new CapitalShareholderEntity();
                se.setCapitalPurchaseId(cp.getId());
                se.setLegacyUuid(sh.legacyUuid());
                se.setName(sh.name().trim());
                se.setShareAmount(sh.shareAmount());
                se.setAmountPaid(sh.amountPaid() != null ? sh.amountPaid() : BigDecimal.ZERO);
                se.setPaidAt(sh.paidAt());
                shareholderRepo.save(se);
            }
        }
        return cp;
    }

    @Transactional
    public CapitalPaymentEntity recordCapitalPayment(Long capitalId, @Valid CapitalPaymentRequest req) {
        accessGuard.requirePermission("maintenance.write");
        CapitalPurchaseEntity cp = capitalRepo.findById(capitalId).orElseThrow(() -> new ApiException.NotFound("Capital purchase not found."));
        accessGuard.requireVesselWrite(cp.getVesselId(), "MAINTENANCE");
        CapitalShareholderEntity sh = shareholderRepo.findById(req.shareholderId())
                .orElseThrow(() -> new ApiException.NotFound("Shareholder not found."));
        if (!sh.getCapitalPurchaseId().equals(capitalId)) {
            throw new ApiException.BadRequest("Shareholder does not belong to this capital purchase.");
        }
        CapitalPaymentEntity pay = new CapitalPaymentEntity();
        pay.setCapitalPurchaseId(capitalId);
        pay.setShareholderId(sh.getId());
        pay.setLegacyUuid(req.legacyUuid());
        pay.setAmount(req.amount());
        pay.setPaidAt(req.paidAt());
        pay.setMethod(req.method());
        pay.setNotes(req.notes());
        pay = capitalPaymentRepo.save(pay);

        sh.setAmountPaid(sh.getAmountPaid().add(req.amount()));
        sh.setPaidAt(req.paidAt());
        shareholderRepo.save(sh);
        return pay;
    }

    // ── Inventory ──
    public List<InventoryItemEntity> listInventory(Long vesselId) {
        accessGuard.requirePermission("inventory.read");
        accessGuard.requireVesselRead(vesselId, "MAINTENANCE");
        return inventoryRepo.findByVesselIdOrderByNameAsc(vesselId);
    }

    @Transactional
    public InventoryItemEntity createInventoryItem(Long vesselId, @Valid InventoryItemRequest req) {
        accessGuard.requirePermission("inventory.write");
        accessGuard.requireVesselWrite(vesselId, "MAINTENANCE");
        InventoryItemEntity item = new InventoryItemEntity();
        item.setVesselId(vesselId);
        item.setLegacyUuid(req.legacyUuid());
        item.setName(req.name().trim());
        item.setCategory(req.category().trim());
        item.setUnit(req.unit() != null ? req.unit() : "units");
        item.setQuantity(req.quantity() != null ? req.quantity() : BigDecimal.ZERO);
        item.setMinThreshold(req.minThreshold() != null ? req.minThreshold() : BigDecimal.ZERO);
        item.setUnitCost(req.unitCost() != null ? req.unitCost() : BigDecimal.ZERO);
        item.setNotes(req.notes());
        return inventoryRepo.save(item);
    }

    @Transactional
    public InventoryItemEntity recordMovement(Long itemId, @Valid InventoryMovementRequest req) {
        accessGuard.requirePermission("inventory.write");
        InventoryItemEntity item = inventoryRepo.findById(itemId).orElseThrow(() -> new ApiException.NotFound("Inventory item not found."));
        accessGuard.requireVesselWrite(item.getVesselId(), "MAINTENANCE");
        String type = req.movementType().toUpperCase();
        BigDecimal nextQty = switch (type) {
            case "IN" -> item.getQuantity().add(req.quantityDelta().abs());
            case "OUT" -> item.getQuantity().subtract(req.quantityDelta().abs());
            case "ADJUST" -> item.getQuantity().add(req.quantityDelta());
            default -> throw new ApiException.BadRequest("Invalid movementType: use IN, OUT, or ADJUST.");
        };
        if (nextQty.compareTo(BigDecimal.ZERO) < 0) {
            throw new ApiException.BadRequest("Insufficient inventory quantity.");
        }
        item.setQuantity(nextQty);
        inventoryRepo.save(item);

        InventoryMovementEntity mov = new InventoryMovementEntity();
        mov.setItemId(itemId);
        mov.setMovementType(type);
        mov.setQuantityDelta(req.quantityDelta());
        mov.setUnitCost(req.unitCost());
        mov.setReference(req.reference());
        mov.setNotes(req.notes());
        mov.setMovedAt(Instant.now());
        movementRepo.save(mov);
        return item;
    }
}
