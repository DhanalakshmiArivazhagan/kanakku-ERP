package com.kanaku.erp.trip;

import com.kanaku.erp.entity.CrewMemberEntity;
import com.kanaku.erp.entity.RationItemEntity;
import com.kanaku.erp.entity.TripCrewEntity;
import com.kanaku.erp.entity.TripEntity;
import com.kanaku.erp.entity.VesselEntity;
import com.kanaku.erp.exception.ApiException;
import com.kanaku.erp.repository.CrewMemberRepository;
import com.kanaku.erp.repository.RationItemRepository;
import com.kanaku.erp.repository.TripCrewRepository;
import com.kanaku.erp.repository.TripRepository;
import com.kanaku.erp.security.AccessGuard;
import com.kanaku.erp.trip.TripCalculationService.RationInput;
import com.kanaku.erp.trip.TripCalculationService.TripCalcInput;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TripService {

    private final TripRepository tripRepo;
    private final RationItemRepository rationRepo;
    private final TripCrewRepository tripCrewRepo;
    private final CrewMemberRepository crewRepo;
    private final TripCalculationService calcService;
    private final AccessGuard accessGuard;

    public TripService(
            TripRepository tripRepo,
            RationItemRepository rationRepo,
            TripCrewRepository tripCrewRepo,
            CrewMemberRepository crewRepo,
            TripCalculationService calcService,
            AccessGuard accessGuard) {
        this.tripRepo = tripRepo;
        this.rationRepo = rationRepo;
        this.tripCrewRepo = tripCrewRepo;
        this.crewRepo = crewRepo;
        this.calcService = calcService;
        this.accessGuard = accessGuard;
    }

    public record TripCrewItem(String id, String name, String role) {}

    public record TripRequest(
            String legacyUuid,
            String tripNumber,
            @NotNull LocalDate startDate,
            @NotNull LocalDate endDate,
            Integer workers,
            List<Long> crewMemberIds,
            BigDecimal dieselLitres,
            BigDecimal dieselPricePerLitre,
            BigDecimal kerosineCans,
            BigDecimal kerosinePricePerCan,
            BigDecimal petrolLitres,
            BigDecimal petrolPricePerLitre,
            BigDecimal iceBlocks,
            BigDecimal icePricePerBlock,
            String rationTitle,
            List<RationInput> rationItems,
            String manpowerAgentName,
            BigDecimal manpowerAgentFee,
            BigDecimal fishSoldAmount,
            BigDecimal harbourCommissionPct,
            String harbourCommissionType,
            BigDecimal commissionAmount,
            Boolean harbourPaid,
            BigDecimal travelExpenditure,
            BigDecimal miscExpenses,
            BigDecimal ownerPct,
            Integer owners,
            BigDecimal vallamEngineShares,
            BigDecimal vallamVallamShares,
            BigDecimal vallamOwnerExtraShares
    ) {}

    public record TripResponse(
            String id,
            String vesselId,
            String legacyUuid,
            String tripNumber,
            LocalDate startDate,
            LocalDate endDate,
            Integer days,
            Integer workers,
            List<TripCrewItem> crewMembers,
            BigDecimal dieselLitres,
            BigDecimal dieselPricePerLitre,
            BigDecimal kerosineCans,
            BigDecimal kerosinePricePerCan,
            BigDecimal petrolLitres,
            BigDecimal petrolPricePerLitre,
            BigDecimal iceBlocks,
            BigDecimal icePricePerBlock,
            String rationTitle,
            List<RationInput> rationItems,
            String manpowerAgentName,
            BigDecimal manpowerAgentFee,
            BigDecimal fishSoldAmount,
            BigDecimal harbourCommissionPct,
            String harbourCommissionType,
            Boolean harbourPaid,
            BigDecimal travelExpenditure,
            BigDecimal miscExpenses,
            BigDecimal ownerPct,
            BigDecimal workerPct,
            Integer owners,
            BigDecimal vallamEngineShares,
            BigDecimal vallamVallamShares,
            BigDecimal vallamOwnerExtraShares,
            BigDecimal vallamPerShare,
            BigDecimal fuelCost,
            BigDecimal iceCost,
            BigDecimal rationTotal,
            BigDecimal commissionAmount,
            BigDecimal netAfterDeductions,
            BigDecimal ownerShare,
            BigDecimal workersShare,
            BigDecimal perWorkerShare,
            BigDecimal perOwnerShare,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public List<TripResponse> listByVessel(Long vesselId) {
        accessGuard.requirePermission("trip.read");
        accessGuard.requireVesselRead(vesselId, "TRIPS");
        return tripRepo.findByVesselIdOrderByStartDateDescIdDesc(vesselId).stream()
                .map(this::toResponse)
                .toList();
    }

    public TripResponse getById(Long tripId) {
        accessGuard.requirePermission("trip.read");
        TripEntity t = tripRepo.findById(tripId)
                .orElseThrow(() -> new ApiException.NotFound("Trip not found."));
        accessGuard.requireVesselRead(t.getVesselId(), "TRIPS");
        return toResponse(t);
    }

    @Transactional
    public TripResponse create(Long vesselId, @Valid TripRequest req) {
        accessGuard.requirePermission("trip.write");
        VesselEntity vessel = accessGuard.requireVesselWrite(vesselId, "TRIPS");
        if (req.legacyUuid() != null && !req.legacyUuid().isBlank()) {
            var existing = tripRepo.findByLegacyUuid(req.legacyUuid());
            if (existing.isPresent()) {
                return toResponse(existing.get());
            }
        }
        TripEntity t = new TripEntity();
        t.setVesselId(vesselId);
        t.setLegacyUuid(req.legacyUuid());
        int nextNum = tripRepo.findByVesselIdOrderByStartDateDescIdDesc(vesselId).size() + 1;
        t.setTripNumber(req.tripNumber() != null && !req.tripNumber().isBlank() ? req.tripNumber() : String.valueOf(nextNum));
        return saveTripWithCalculation(t, vessel, req);
    }

    @Transactional
    public TripResponse update(Long tripId, @Valid TripRequest req) {
        accessGuard.requirePermission("trip.write");
        TripEntity t = tripRepo.findById(tripId)
                .orElseThrow(() -> new ApiException.NotFound("Trip not found."));
        VesselEntity vessel = accessGuard.requireVesselWrite(t.getVesselId(), "TRIPS");
        if (req.tripNumber() != null && !req.tripNumber().isBlank()) {
            t.setTripNumber(req.tripNumber());
        }
        return saveTripWithCalculation(t, vessel, req);
    }

    @Transactional
    public void delete(Long tripId) {
        accessGuard.requirePermission("trip.write");
        TripEntity t = tripRepo.findById(tripId)
                .orElseThrow(() -> new ApiException.NotFound("Trip not found."));
        accessGuard.requireVesselWrite(t.getVesselId(), "TRIPS");
        rationRepo.deleteByTripId(tripId);
        tripCrewRepo.deleteByTripId(tripId);
        tripRepo.delete(t);
    }

    public List<TripCrewItem> getAttendance(Long tripId) {
        accessGuard.requirePermission("trip.read");
        TripEntity t = tripRepo.findById(tripId)
                .orElseThrow(() -> new ApiException.NotFound("Trip not found."));
        accessGuard.requireVesselRead(t.getVesselId(), "TRIPS");
        return tripCrewRepo.findByTripIdOrderByIdAsc(tripId).stream()
                .map(tc -> new TripCrewItem(
                        tc.getCrewMemberId() != null ? String.valueOf(tc.getCrewMemberId()) : null,
                        tc.getNameSnapshot(),
                        tc.getRoleSnapshot()))
                .toList();
    }

    @Transactional
    public TripResponse updateAttendance(Long tripId, List<Long> crewMemberIds) {
        accessGuard.requirePermission("trip.write");
        TripEntity t = tripRepo.findById(tripId)
                .orElseThrow(() -> new ApiException.NotFound("Trip not found."));
        VesselEntity vessel = accessGuard.requireVesselWrite(t.getVesselId(), "TRIPS");
        List<RationInput> existingRations = rationRepo.findByTripIdOrderByIdAsc(tripId).stream()
                .map(r -> new RationInput(r.getLabel(), r.getAmount()))
                .toList();
        TripRequest req = new TripRequest(
                t.getLegacyUuid(),
                t.getTripNumber(),
                t.getStartDate(),
                t.getEndDate(),
                crewMemberIds != null ? crewMemberIds.size() : 0,
                crewMemberIds,
                t.getDieselLitres(),
                t.getDieselPricePerLitre(),
                t.getKerosineCans(),
                t.getKerosinePricePerCan(),
                t.getPetrolLitres(),
                t.getPetrolPricePerLitre(),
                t.getIceBlocks(),
                t.getIcePricePerBlock(),
                t.getRationTitle(),
                existingRations,
                t.getManpowerAgentName(),
                t.getManpowerAgentFee(),
                t.getFishSoldAmount(),
                t.getHarbourCommissionPct(),
                t.getHarbourCommissionType(),
                t.getCommissionAmount(),
                t.getHarbourPaid() != null && t.getHarbourPaid().compareTo(BigDecimal.ZERO) > 0,
                t.getTravelExpenditure(),
                t.getMiscExpenses(),
                t.getOwnerPct(),
                t.getOwnersCount(),
                t.getVallamEngineShares(),
                t.getVallamVallamShares(),
                t.getVallamOwnerExtraShares()
        );
        return saveTripWithCalculation(t, vessel, req);
    }

    private TripResponse saveTripWithCalculation(TripEntity t, VesselEntity vessel, TripRequest req) {
        int workerCount = (req.crewMemberIds() != null && !req.crewMemberIds().isEmpty())
                ? req.crewMemberIds().size()
                : (req.workers() != null ? req.workers() : 0);

        var calc = calcService.calculate(new TripCalcInput(
                vessel.getCategory(),
                req.startDate(),
                req.endDate(),
                workerCount,
                req.owners() != null ? req.owners() : 1,
                req.dieselLitres(),
                req.dieselPricePerLitre(),
                req.kerosineCans(),
                req.kerosinePricePerCan(),
                req.petrolLitres(),
                req.petrolPricePerLitre(),
                req.iceBlocks(),
                req.icePricePerBlock(),
                req.rationItems(),
                req.manpowerAgentFee(),
                req.fishSoldAmount(),
                req.harbourCommissionPct(),
                req.harbourCommissionType(),
                req.commissionAmount(),
                req.travelExpenditure(),
                req.miscExpenses(),
                req.ownerPct() != null ? req.ownerPct() : new BigDecimal("60"),
                req.vallamEngineShares(),
                req.vallamVallamShares(),
                req.vallamOwnerExtraShares()
        ));

        t.setStartDate(req.startDate());
        t.setEndDate(req.endDate());
        t.setDays(calc.days());
        t.setWorkers(workerCount);
        t.setRationTitle(req.rationTitle() != null ? req.rationTitle() : "EXPENSE");
        t.setManpowerAgentName(req.manpowerAgentName());
        t.setManpowerAgentFee(req.manpowerAgentFee());
        t.setDieselLitres(req.dieselLitres());
        t.setDieselPricePerLitre(req.dieselPricePerLitre());
        t.setKerosineCans(req.kerosineCans());
        t.setKerosinePricePerCan(req.kerosinePricePerCan());
        t.setPetrolLitres(req.petrolLitres());
        t.setPetrolPricePerLitre(req.petrolPricePerLitre());
        t.setIceBlocks(req.iceBlocks());
        t.setIcePricePerBlock(req.icePricePerBlock());
        t.setFishSoldAmount(req.fishSoldAmount());
        t.setHarbourCommissionPct(req.harbourCommissionPct());
        t.setHarbourCommissionType(req.harbourCommissionType() != null ? req.harbourCommissionType() : "fixed");
        t.setHarbourPaid(Boolean.TRUE.equals(req.harbourPaid()) ? calc.commissionAmount() : BigDecimal.ZERO);
        t.setTravelExpenditure(req.travelExpenditure());
        t.setMiscExpenses(req.miscExpenses());
        t.setOwnerPct(calc.ownerPct());
        t.setWorkerPct(calc.workerPct());
        t.setOwnersCount(req.owners() != null ? req.owners() : 1);
        t.setVallamEngineShares(req.vallamEngineShares());
        t.setVallamVallamShares(req.vallamVallamShares());
        t.setVallamOwnerExtraShares(req.vallamOwnerExtraShares());
        t.setVallamPerShare(calc.vallamPerShare());
        t.setFuelCost(calc.fuelCost());
        t.setIceCost(calc.iceCost());
        t.setRationTotal(calc.rationTotal());
        t.setCommissionAmount(calc.commissionAmount());
        t.setNetAfterDeductions(calc.netAfterDeductions());
        t.setOwnerShare(calc.ownerShare());
        t.setWorkersShare(calc.workersShare());
        t.setPerWorkerShare(calc.perWorkerShare());
        t.setPerOwnerShare(calc.perOwnerShare());

        TripEntity saved = tripRepo.save(t);
        Long tripId = saved.getId();

        rationRepo.deleteByTripId(tripId);
        for (RationInput r : calc.normalizedRationItems()) {
            RationItemEntity re = new RationItemEntity();
            re.setTripId(tripId);
            re.setLabel(r.label());
            re.setAmount(r.amount());
            rationRepo.save(re);
        }

        tripCrewRepo.deleteByTripId(tripId);
        if (req.crewMemberIds() != null) {
            for (Long crewId : req.crewMemberIds()) {
                CrewMemberEntity cm = crewRepo.findById(crewId)
                        .orElseThrow(() -> new ApiException.BadRequest("Crew member not found: " + crewId));
                if (!cm.getVesselId().equals(vessel.getId())) {
                    throw new ApiException.BadRequest("Crew member does not belong to this vessel.");
                }
                TripCrewEntity tc = new TripCrewEntity();
                tc.setTripId(tripId);
                tc.setCrewMemberId(crewId);
                tc.setNameSnapshot(cm.getName());
                tc.setRoleSnapshot(cm.getRole());
                tripCrewRepo.save(tc);
            }
        }
        return toResponse(saved);
    }

    private TripResponse toResponse(TripEntity t) {
        List<RationInput> rations = rationRepo.findByTripIdOrderByIdAsc(t.getId()).stream()
                .map(r -> new RationInput(r.getLabel(), r.getAmount()))
                .toList();
        List<TripCrewItem> crew = tripCrewRepo.findByTripIdOrderByIdAsc(t.getId()).stream()
                .map(tc -> new TripCrewItem(
                        tc.getCrewMemberId() != null ? String.valueOf(tc.getCrewMemberId()) : null,
                        tc.getNameSnapshot(),
                        tc.getRoleSnapshot()))
                .toList();
        return new TripResponse(
                String.valueOf(t.getId()),
                String.valueOf(t.getVesselId()),
                t.getLegacyUuid(),
                t.getTripNumber(),
                t.getStartDate(),
                t.getEndDate(),
                t.getDays(),
                t.getWorkers(),
                crew,
                t.getDieselLitres(),
                t.getDieselPricePerLitre(),
                t.getKerosineCans(),
                t.getKerosinePricePerCan(),
                t.getPetrolLitres(),
                t.getPetrolPricePerLitre(),
                t.getIceBlocks(),
                t.getIcePricePerBlock(),
                t.getRationTitle(),
                rations,
                t.getManpowerAgentName(),
                t.getManpowerAgentFee(),
                t.getFishSoldAmount(),
                t.getHarbourCommissionPct(),
                t.getHarbourCommissionType(),
                t.getHarbourPaid() != null && t.getHarbourPaid().compareTo(BigDecimal.ZERO) > 0,
                t.getTravelExpenditure(),
                t.getMiscExpenses(),
                t.getOwnerPct(),
                t.getWorkerPct(),
                t.getOwnersCount(),
                t.getVallamEngineShares(),
                t.getVallamVallamShares(),
                t.getVallamOwnerExtraShares(),
                t.getVallamPerShare(),
                t.getFuelCost(),
                t.getIceCost(),
                t.getRationTotal(),
                t.getCommissionAmount(),
                t.getNetAfterDeductions(),
                t.getOwnerShare(),
                t.getWorkersShare(),
                t.getPerWorkerShare(),
                t.getPerOwnerShare(),
                t.getCreatedAt(),
                t.getUpdatedAt()
        );
    }
}
