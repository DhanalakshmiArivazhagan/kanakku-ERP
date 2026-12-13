package com.kanaku.erp.maintenance;

import com.kanaku.erp.dto.ApiResponse;
import com.kanaku.erp.entity.*;
import com.kanaku.erp.maintenance.MaintenanceService.*;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class MaintenanceController {

    private final MaintenanceService service;

    public MaintenanceController(MaintenanceService service) {
        this.service = service;
    }

    @GetMapping("/vessels/{vesselId}/equipment")
    public ApiResponse<List<EquipmentPurchaseEntity>> listEquipment(@PathVariable Long vesselId) {
        return ApiResponse.ok(service.listEquipment(vesselId));
    }

    @PostMapping("/vessels/{vesselId}/equipment")
    public ApiResponse<EquipmentPurchaseEntity> createEquipment(@PathVariable Long vesselId, @Valid @RequestBody EquipmentRequest req) {
        return ApiResponse.ok(service.createEquipment(vesselId, req));
    }

    @DeleteMapping("/equipment/{id}")
    public ApiResponse<Map<String, Object>> deleteEquipment(@PathVariable Long id) {
        service.deleteEquipment(id);
        return ApiResponse.ok(Map.of("deleted", true));
    }

    @GetMapping("/vessels/{vesselId}/machines")
    public ApiResponse<List<MachineAssetEntity>> listMachines(@PathVariable Long vesselId) {
        return ApiResponse.ok(service.listMachines(vesselId));
    }

    @PostMapping("/vessels/{vesselId}/machines")
    public ApiResponse<MachineAssetEntity> createMachine(@PathVariable Long vesselId, @Valid @RequestBody MachineAssetRequest req) {
        return ApiResponse.ok(service.createMachine(vesselId, req));
    }

    @GetMapping("/machines/{assetId}/records")
    public ApiResponse<List<MaintenanceRecordEntity>> listMachineRecords(@PathVariable Long assetId) {
        return ApiResponse.ok(service.listMachineRecords(assetId));
    }

    @PostMapping("/machines/{assetId}/records")
    public ApiResponse<MaintenanceRecordEntity> addMachineRecord(@PathVariable Long assetId, @Valid @RequestBody MaintenanceRecordRequest req) {
        return ApiResponse.ok(service.addMachineRecord(assetId, req));
    }

    @GetMapping("/vessels/{vesselId}/nets")
    public ApiResponse<List<FishingNetEntity>> listNets(@PathVariable Long vesselId) {
        return ApiResponse.ok(service.listNets(vesselId));
    }

    @PostMapping("/vessels/{vesselId}/nets")
    public ApiResponse<FishingNetEntity> createNet(@PathVariable Long vesselId, @Valid @RequestBody FishingNetRequest req) {
        return ApiResponse.ok(service.createNet(vesselId, req));
    }

    @GetMapping("/vessels/{vesselId}/capital")
    public ApiResponse<List<CapitalPurchaseEntity>> listCapital(@PathVariable Long vesselId) {
        return ApiResponse.ok(service.listCapital(vesselId));
    }

    @PostMapping("/vessels/{vesselId}/capital")
    public ApiResponse<CapitalPurchaseEntity> createCapital(@PathVariable Long vesselId, @Valid @RequestBody CapitalPurchaseRequest req) {
        return ApiResponse.ok(service.createCapital(vesselId, req));
    }

    @GetMapping("/capital/{capitalId}/shareholders")
    public ApiResponse<List<CapitalShareholderEntity>> listShareholders(@PathVariable Long capitalId) {
        return ApiResponse.ok(service.listShareholders(capitalId));
    }

    @PostMapping("/capital/{capitalId}/payments")
    public ApiResponse<CapitalPaymentEntity> recordCapitalPayment(@PathVariable Long capitalId, @Valid @RequestBody CapitalPaymentRequest req) {
        return ApiResponse.ok(service.recordCapitalPayment(capitalId, req));
    }

    @GetMapping("/vessels/{vesselId}/inventory")
    public ApiResponse<List<InventoryItemEntity>> listInventory(@PathVariable Long vesselId) {
        return ApiResponse.ok(service.listInventory(vesselId));
    }

    @PostMapping("/vessels/{vesselId}/inventory")
    public ApiResponse<InventoryItemEntity> createInventory(@PathVariable Long vesselId, @Valid @RequestBody InventoryItemRequest req) {
        return ApiResponse.ok(service.createInventoryItem(vesselId, req));
    }

    @PostMapping("/inventory/{itemId}/movements")
    public ApiResponse<InventoryItemEntity> recordMovement(@PathVariable Long itemId, @Valid @RequestBody InventoryMovementRequest req) {
        return ApiResponse.ok(service.recordMovement(itemId, req));
    }
}
