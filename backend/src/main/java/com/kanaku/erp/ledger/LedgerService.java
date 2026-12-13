package com.kanaku.erp.ledger;

import com.kanaku.erp.entity.TransactionCategoryEntity;
import com.kanaku.erp.entity.TransactionEntity;
import com.kanaku.erp.exception.ApiException;
import com.kanaku.erp.repository.TransactionCategoryRepository;
import com.kanaku.erp.repository.TransactionRepository;
import com.kanaku.erp.security.AccessGuard;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LedgerService {

    private final TransactionCategoryRepository catRepo;
    private final TransactionRepository txRepo;
    private final AccessGuard accessGuard;

    public LedgerService(
            TransactionCategoryRepository catRepo,
            TransactionRepository txRepo,
            AccessGuard accessGuard) {
        this.catRepo = catRepo;
        this.txRepo = txRepo;
        this.accessGuard = accessGuard;
    }

    public record TransactionRequest(
            String legacyUuid,
            Long tripId,
            @NotBlank String type,
            Long categoryId,
            @NotNull BigDecimal amount,
            @NotNull LocalDate txnDate,
            String paymentMethod,
            String description,
            String reference
    ) {}

    public List<TransactionCategoryEntity> listCategories() {
        accessGuard.requirePermission("ledger.read");
        return catRepo.findByActiveTrueOrderByScopeAscNameAsc();
    }

    public Page<TransactionEntity> listTransactions(Long vesselId, int page, int size) {
        accessGuard.requirePermission("ledger.read");
        accessGuard.requireVesselRead(vesselId, "LEDGER");
        return txRepo.findByVesselIdOrderByTxnDateDescIdDesc(vesselId, PageRequest.of(page, Math.min(size, 100)));
    }

    @Transactional
    public TransactionEntity createTransaction(Long vesselId, @Valid TransactionRequest req) {
        accessGuard.requirePermission("ledger.write");
        accessGuard.requireVesselWrite(vesselId, "LEDGER");
        String type = req.type().toLowerCase();
        if (!"income".equals(type) && !"expense".equals(type)) {
            throw new ApiException.BadRequest("Transaction type must be income or expense.");
        }
        TransactionEntity tx = new TransactionEntity();
        tx.setVesselId(vesselId);
        tx.setTripId(req.tripId());
        tx.setType(type);
        tx.setCategoryId(req.categoryId());
        tx.setAmount(req.amount());
        tx.setTxnDate(req.txnDate());
        tx.setPaymentMethod(req.paymentMethod());
        tx.setDescription(req.description());
        tx.setReference(req.reference());
        tx.setLegacyUuid(req.legacyUuid());
        return txRepo.save(tx);
    }

    @Transactional
    public void deleteTransaction(Long id) {
        accessGuard.requirePermission("ledger.write");
        TransactionEntity tx = txRepo.findById(id).orElseThrow(() -> new ApiException.NotFound("Transaction not found."));
        accessGuard.requireVesselWrite(tx.getVesselId(), "LEDGER");
        txRepo.delete(tx);
    }
}
