package com.kanaku.erp.ledger;

import com.kanaku.erp.dto.ApiResponse;
import com.kanaku.erp.entity.TransactionCategoryEntity;
import com.kanaku.erp.entity.TransactionEntity;
import com.kanaku.erp.ledger.LedgerService.TransactionRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class LedgerController {

    private final LedgerService ledgerService;

    public LedgerController(LedgerService ledgerService) {
        this.ledgerService = ledgerService;
    }

    @GetMapping("/ledger/categories")
    public ApiResponse<List<TransactionCategoryEntity>> categories() {
        return ApiResponse.ok(ledgerService.listCategories());
    }

    @GetMapping("/vessels/{vesselId}/transactions")
    public ApiResponse<List<TransactionEntity>> list(
            @PathVariable Long vesselId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        Page<TransactionEntity> p = ledgerService.listTransactions(vesselId, page, size);
        return ApiResponse.ok(
                p.getContent(),
                new ApiResponse.ApiMeta(p.getNumber(), p.getSize(), p.getTotalElements(), p.getTotalPages(), "txnDate,desc")
        );
    }

    @PostMapping("/vessels/{vesselId}/transactions")
    public ApiResponse<TransactionEntity> create(@PathVariable Long vesselId, @Valid @RequestBody TransactionRequest req) {
        return ApiResponse.ok(ledgerService.createTransaction(vesselId, req));
    }

    @DeleteMapping("/transactions/{id}")
    public ApiResponse<Map<String, Object>> delete(@PathVariable Long id) {
        ledgerService.deleteTransaction(id);
        return ApiResponse.ok(Map.of("deleted", true));
    }
}
