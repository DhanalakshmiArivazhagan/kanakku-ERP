package com.kanaku.erp.payroll;

import com.kanaku.erp.entity.*;
import com.kanaku.erp.exception.ApiException;
import com.kanaku.erp.payroll.PayrollCalculationService.SalaryBreakdown;
import com.kanaku.erp.repository.*;
import com.kanaku.erp.security.AccessGuard;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PayrollService {

    private final SalaryRepository salaryRepo;
    private final SalaryTripRepository salaryTripRepo;
    private final TripRepository tripRepo;
    private final TripCrewRepository tripCrewRepo;
    private final CrewMemberRepository crewRepo;
    private final TransferRepository transferRepo;
    private final TransferAllocationRepository allocRepo;
    private final TransferBreakdownRepository breakdownRepo;
    private final PayrollAuditRepository auditRepo;
    private final PayrollCalculationService calcService;
    private final AccessGuard accessGuard;

    public PayrollService(
            SalaryRepository salaryRepo,
            SalaryTripRepository salaryTripRepo,
            TripRepository tripRepo,
            TripCrewRepository tripCrewRepo,
            CrewMemberRepository crewRepo,
            TransferRepository transferRepo,
            TransferAllocationRepository allocRepo,
            TransferBreakdownRepository breakdownRepo,
            PayrollAuditRepository auditRepo,
            PayrollCalculationService calcService,
            AccessGuard accessGuard) {
        this.salaryRepo = salaryRepo;
        this.salaryTripRepo = salaryTripRepo;
        this.tripRepo = tripRepo;
        this.tripCrewRepo = tripCrewRepo;
        this.crewRepo = crewRepo;
        this.transferRepo = transferRepo;
        this.allocRepo = allocRepo;
        this.breakdownRepo = breakdownRepo;
        this.auditRepo = auditRepo;
        this.calcService = calcService;
        this.accessGuard = accessGuard;
    }

    public record SalaryRequest(
            String legacyUuid,
            @NotNull Long crewId,
            @NotBlank String month,
            @NotBlank String mode,
            BigDecimal rate,
            Integer days,
            BigDecimal percentage,
            List<Long> tripIds,
            BigDecimal extra,
            BigDecimal overtime,
            BigDecimal bonus,
            BigDecimal advance,
            BigDecimal deduction,
            BigDecimal demoTrip,
            Integer salaryMultiplier,
            BigDecimal betaAmount,
            Integer betaMultiplier,
            String betaMode,
            List<Long> betaTripIds
    ) {}

    public record SalaryResponse(
            String id,
            String crewId,
            String vesselId,
            String crewName,
            String month,
            String mode,
            BigDecimal rate,
            Integer days,
            BigDecimal percentage,
            List<String> tripIds,
            List<String> betaTripIds,
            BigDecimal extra,
            BigDecimal overtime,
            BigDecimal bonus,
            BigDecimal advance,
            BigDecimal deduction,
            BigDecimal demoTrip,
            Integer salaryMultiplier,
            BigDecimal betaAmount,
            Integer betaMultiplier,
            String betaMode,
            boolean frozen,
            boolean approved,
            SalaryBreakdown breakdown,
            BigDecimal remaining
    ) {}

    public record TransferAllocationItem(@NotNull Long salaryId, @NotNull BigDecimal amount) {}
    public record TransferBreakdownItem(@NotBlank String label, @NotNull BigDecimal amount) {}

    public record TransferRequest(
            String legacyUuid,
            @NotNull Long crewId,
            @NotBlank String month,
            @NotBlank String method,
            String destination,
            @NotNull BigDecimal amount,
            String status,
            List<TransferAllocationItem> allocations,
            List<TransferBreakdownItem> breakdown
    ) {}

    public record TransferResponse(
            String id,
            String vesselId,
            String crewId,
            String crewName,
            String month,
            LocalDate paidAt,
            String method,
            String destination,
            BigDecimal amount,
            String status,
            List<TransferAllocationItem> allocations,
            List<TransferBreakdownItem> breakdown
    ) {}

    public record AuditResponse(String id, Instant at, String action) {}

    public List<SalaryResponse> listSalaries(Long vesselId, String month) {
        accessGuard.requirePermission("payroll.read");
        accessGuard.requireVesselRead(vesselId, "PAYROLL");

        List<SalaryEntity> salaries = (month != null && !month.isBlank())
                ? salaryRepo.findByVesselIdAndMonthOrderByIdDesc(vesselId, month)
                : salaryRepo.findByVesselIdOrderByMonthDescIdDesc(vesselId);

        Map<Long, TripEntity> tripsById = new HashMap<>();
        Map<Long, List<TripCrewEntity>> tripCrewByTripId = new HashMap<>();
        for (TripEntity t : tripRepo.findByVesselIdOrderByStartDateDescIdDesc(vesselId)) {
            tripsById.put(t.getId(), t);
            tripCrewByTripId.put(t.getId(), tripCrewRepo.findByTripIdOrderByIdAsc(t.getId()));
        }

        Map<Long, TransferEntity> transfersById = new HashMap<>();
        for (TransferEntity tr : transferRepo.findByVesselIdOrderByTransferredAtDescIdDesc(vesselId)) {
            transfersById.put(tr.getId(), tr);
        }

        Map<Long, String> crewNames = new HashMap<>();
        crewRepo.findByVesselIdOrderByNameAsc(vesselId).forEach(c -> crewNames.put(c.getId(), c.getName()));

        List<SalaryResponse> out = new ArrayList<>();
        for (SalaryEntity s : salaries) {
            List<SalaryTripEntity> sts = salaryTripRepo.findBySalaryId(s.getId());
            SalaryBreakdown bd = calcService.breakdown(s, sts, tripsById, tripCrewByTripId);
            List<TransferAllocationEntity> allocs = allocRepo.findBySalaryId(s.getId());
            BigDecimal rem = calcService.remaining(bd.net(), allocs, transfersById, true);

            List<String> tripIds = sts.stream().filter(x -> "trip".equalsIgnoreCase(x.getKind()))
                    .map(x -> String.valueOf(x.getTripId())).toList();
            List<String> betaTripIds = sts.stream().filter(x -> "beta".equalsIgnoreCase(x.getKind()))
                    .map(x -> String.valueOf(x.getTripId())).toList();

            out.add(new SalaryResponse(
                    String.valueOf(s.getId()),
                    String.valueOf(s.getCrewMemberId()),
                    String.valueOf(s.getVesselId()),
                    crewNames.getOrDefault(s.getCrewMemberId(), "Crew"),
                    s.getMonth(),
                    s.getMode(),
                    s.getRate(),
                    s.getDays(),
                    s.getPercentage(),
                    tripIds,
                    betaTripIds,
                    s.getExtra(),
                    s.getOvertime(),
                    s.getBonus(),
                    s.getAdvance(),
                    s.getDeduction(),
                    s.getDemoTrip(),
                    s.getSalaryMultiplier(),
                    s.getBetaAmount(),
                    s.getBetaMultiplier(),
                    s.getBetaMode(),
                    s.isFrozen(),
                    s.isApproved(),
                    bd,
                    rem
            ));
        }
        return out;
    }

    @Transactional
    public SalaryResponse upsertSalary(Long vesselId, @Valid SalaryRequest req) {
        accessGuard.requirePermission("payroll.write");
        accessGuard.requireVesselWrite(vesselId, "PAYROLL");

        CrewMemberEntity crew = crewRepo.findById(req.crewId())
                .orElseThrow(() -> new ApiException.NotFound("Crew member not found."));
        if (!crew.getVesselId().equals(vesselId)) {
            throw new ApiException.BadRequest("Crew member does not belong to this vessel.");
        }

        SalaryEntity s = salaryRepo.findByCrewMemberIdAndMonth(req.crewId(), req.month())
                .orElseGet(() -> {
                    SalaryEntity n = new SalaryEntity();
                    n.setCrewMemberId(req.crewId());
                    n.setVesselId(vesselId);
                    n.setMonth(req.month());
                    return n;
                });

        if (s.isFrozen()) {
            throw new ApiException.Conflict("This salary is locked by a payment transfer and cannot be modified.");
        }

        s.setLegacyUuid(req.legacyUuid());
        s.setMode(req.mode());
        s.setRate(nz(req.rate()));
        s.setDays(req.days() != null ? req.days() : 0);
        s.setPercentage(nz(req.percentage()));
        s.setExtra(nz(req.extra()));
        s.setOvertime(nz(req.overtime()));
        s.setBonus(nz(req.bonus()));
        s.setAdvance(nz(req.advance()));
        s.setDeduction(nz(req.deduction()));
        s.setDemoTrip(nz(req.demoTrip()));
        s.setSalaryMultiplier(req.salaryMultiplier() != null && req.salaryMultiplier() >= 2 ? 2 : 1);
        s.setBetaAmount(nz(req.betaAmount()));
        s.setBetaMultiplier(req.betaMultiplier() != null && req.betaMultiplier() >= 2 ? 2 : 1);
        s.setBetaMode(req.betaMode() != null ? req.betaMode() : "per-day");
        s = salaryRepo.save(s);

        salaryTripRepo.deleteBySalaryId(s.getId());
        if (req.tripIds() != null) {
            for (Long tid : req.tripIds()) {
                SalaryTripEntity st = new SalaryTripEntity();
                st.setSalaryId(s.getId());
                st.setTripId(tid);
                st.setKind("trip");
                salaryTripRepo.save(st);
            }
        }
        if (req.betaTripIds() != null) {
            for (Long tid : req.betaTripIds()) {
                SalaryTripEntity st = new SalaryTripEntity();
                st.setSalaryId(s.getId());
                st.setTripId(tid);
                st.setKind("beta");
                salaryTripRepo.save(st);
            }
        }

        recordAudit(vesselId, "Updated payroll for " + crew.getName() + " (" + req.month() + ")");
        final Long savedId = s.getId();
        return listSalaries(vesselId, req.month()).stream()
                .filter(item -> item.id().equals(String.valueOf(savedId)))
                .findFirst()
                .orElseThrow();
    }

    @Transactional
    public SalaryResponse approveSalary(Long vesselId, Long salaryId) {
        accessGuard.requirePermission("payroll.write");
        accessGuard.requireVesselWrite(vesselId, "PAYROLL");

        SalaryEntity s = salaryRepo.findById(salaryId)
                .orElseThrow(() -> new ApiException.NotFound("Salary record not found."));
        if (!s.getVesselId().equals(vesselId)) {
            throw new ApiException.BadRequest("Salary record does not belong to this vessel.");
        }

        Map<Long, TripEntity> tripsById = new HashMap<>();
        Map<Long, List<TripCrewEntity>> tripCrewByTripId = new HashMap<>();
        for (TripEntity t : tripRepo.findByVesselIdOrderByStartDateDescIdDesc(vesselId)) {
            tripsById.put(t.getId(), t);
            tripCrewByTripId.put(t.getId(), tripCrewRepo.findByTripIdOrderByIdAsc(t.getId()));
        }
        List<SalaryTripEntity> sts = salaryTripRepo.findBySalaryId(s.getId());
        SalaryBreakdown bd = calcService.breakdown(s, sts, tripsById, tripCrewByTripId);

        s.setApproved(true);
        if (!s.isFrozen()) {
            s.setFrozen(true);
            s.setFrozenNet(bd.net());
            s.setFrozenBasic(bd.basic());
            s.setFrozenTrip(bd.trip());
            s.setFrozenSalaryTopUp(bd.salaryTopUp());
            s.setFrozenBeta(bd.beta());
            s.setFrozenBetaDays(bd.betaDays());
        }
        salaryRepo.save(s);
        recordAudit(vesselId, "Approved & locked payroll snapshot for salary #" + s.getId() + " (" + s.getMonth() + ")");
        return listSalaries(vesselId, s.getMonth()).stream()
                .filter(item -> item.id().equals(String.valueOf(s.getId())))
                .findFirst()
                .orElseThrow();
    }

    @Transactional
    public TransferResponse recordTransfer(Long vesselId, @Valid TransferRequest req) {
        accessGuard.requirePermission("transfer.execute");
        accessGuard.requireVesselWrite(vesselId, "PAYROLL");

        if (req.amount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApiException.BadRequest("Transfer amount must be positive.");
        }

        CrewMemberEntity crew = crewRepo.findById(req.crewId())
                .orElseThrow(() -> new ApiException.NotFound("Crew member not found."));
        if (!crew.getVesselId().equals(vesselId)) {
            throw new ApiException.BadRequest("Crew member does not belong to this vessel.");
        }

        List<TransferAllocationItem> allocations = req.allocations() != null ? req.allocations() : List.of();
        BigDecimal allocSum = allocations.stream()
                .map(TransferAllocationItem::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (allocSum.compareTo(req.amount()) > 0) {
            throw new ApiException.BadRequest("Allocated salary amounts exceed transfer total.");
        }

        Map<Long, TripEntity> tripsById = new HashMap<>();
        Map<Long, List<TripCrewEntity>> tripCrewByTripId = new HashMap<>();
        for (TripEntity t : tripRepo.findByVesselIdOrderByStartDateDescIdDesc(vesselId)) {
            tripsById.put(t.getId(), t);
            tripCrewByTripId.put(t.getId(), tripCrewRepo.findByTripIdOrderByIdAsc(t.getId()));
        }
        Map<Long, TransferEntity> transfersById = new HashMap<>();
        for (TransferEntity tr : transferRepo.findByVesselIdOrderByTransferredAtDescIdDesc(vesselId)) {
            transfersById.put(tr.getId(), tr);
        }

        // Verify remaining balances and freeze salary snapshots atomically
        for (TransferAllocationItem item : allocations) {
            SalaryEntity sal = salaryRepo.findById(item.salaryId())
                    .orElseThrow(() -> new ApiException.NotFound("Salary not found: " + item.salaryId()));
            if (!sal.getVesselId().equals(vesselId) || !sal.getCrewMemberId().equals(req.crewId())) {
                throw new ApiException.BadRequest("Salary does not belong to this crew member/vessel.");
            }
            List<SalaryTripEntity> sts = salaryTripRepo.findBySalaryId(sal.getId());
            SalaryBreakdown bd = calcService.breakdown(sal, sts, tripsById, tripCrewByTripId);
            BigDecimal rem = calcService.remaining(bd.net(), allocRepo.findBySalaryId(sal.getId()), transfersById, true);
            if (item.amount().compareTo(rem) > 0) {
                throw new ApiException.Conflict("Allocation exceeds remaining payable balance for salary " + sal.getMonth());
            }
            if (!sal.isFrozen()) {
                sal.setFrozen(true);
                sal.setFrozenNet(bd.net());
                sal.setFrozenBasic(bd.basic());
                sal.setFrozenTrip(bd.trip());
                sal.setFrozenSalaryTopUp(bd.salaryTopUp());
                sal.setFrozenBeta(bd.beta());
                sal.setFrozenBetaDays(bd.betaDays());
                salaryRepo.save(sal);
            }
        }

        TransferEntity tr = new TransferEntity();
        tr.setVesselId(vesselId);
        tr.setCrewMemberId(req.crewId());
        tr.setLegacyUuid(req.legacyUuid());
        tr.setNameSnapshot(crew.getName());
        tr.setMonth(req.month());
        tr.setTransferredAt(LocalDate.now());
        tr.setMethod(req.method());
        tr.setDestination(req.destination());
        tr.setAmount(req.amount());
        tr.setStatus(req.status() != null ? req.status() : "Success");
        tr = transferRepo.save(tr);

        for (TransferAllocationItem item : allocations) {
            TransferAllocationEntity ae = new TransferAllocationEntity();
            ae.setTransferId(tr.getId());
            ae.setSalaryId(item.salaryId());
            ae.setAmount(item.amount());
            allocRepo.save(ae);
        }
        if (req.breakdown() != null) {
            for (TransferBreakdownItem b : req.breakdown()) {
                TransferBreakdownEntity be = new TransferBreakdownEntity();
                be.setTransferId(tr.getId());
                be.setLabel(b.label());
                be.setAmount(b.amount());
                breakdownRepo.save(be);
            }
        }

        recordAudit(vesselId, "Recorded " + tr.getMethod() + " transfer of ₹" + tr.getAmount() + " for " + crew.getName());
        return toTransferResponse(tr);
    }

    public List<TransferResponse> listTransfers(Long vesselId) {
        accessGuard.requirePermission("payroll.read");
        accessGuard.requireVesselRead(vesselId, "PAYROLL");
        return transferRepo.findByVesselIdOrderByTransferredAtDescIdDesc(vesselId).stream()
                .map(this::toTransferResponse)
                .toList();
    }

    public List<AuditResponse> listAudit(Long vesselId) {
        accessGuard.requirePermission("payroll.read");
        accessGuard.requireVesselRead(vesselId, "PAYROLL");
        return auditRepo.findByVesselIdOrderByAtDescIdDesc(vesselId).stream()
                .map(a -> new AuditResponse(String.valueOf(a.getId()), a.getAt(), a.getAction()))
                .toList();
    }

    private void recordAudit(Long vesselId, String action) {
        PayrollAuditEntity a = new PayrollAuditEntity();
        a.setVesselId(vesselId);
        a.setAt(Instant.now());
        a.setAction(action);
        auditRepo.save(a);
    }

    private TransferResponse toTransferResponse(TransferEntity tr) {
        List<TransferAllocationItem> allocs = allocRepo.findByTransferId(tr.getId()).stream()
                .map(a -> new TransferAllocationItem(a.getSalaryId(), a.getAmount()))
                .toList();
        List<TransferBreakdownItem> bds = breakdownRepo.findByTransferId(tr.getId()).stream()
                .map(b -> new TransferBreakdownItem(b.getLabel(), b.getAmount()))
                .toList();
        return new TransferResponse(
                String.valueOf(tr.getId()),
                String.valueOf(tr.getVesselId()),
                String.valueOf(tr.getCrewMemberId()),
                tr.getNameSnapshot(),
                tr.getMonth(),
                tr.getTransferredAt(),
                tr.getMethod(),
                tr.getDestination(),
                tr.getAmount(),
                tr.getStatus(),
                allocs,
                bds
        );
    }

    private BigDecimal nz(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
