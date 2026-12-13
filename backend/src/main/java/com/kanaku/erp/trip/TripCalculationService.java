package com.kanaku.erp.trip;

import com.kanaku.erp.exception.ApiException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class TripCalculationService {

    public static final BigDecimal BETA_DAILY_RATE = new BigDecimal("500.00");
    private static final BigDecimal HUNDRED = new BigDecimal("100");

    public record RationInput(String label, BigDecimal amount) {}

    public record TripCalcInput(
            String vesselCategory,
            LocalDate startDate,
            LocalDate endDate,
            int workers,
            int owners,
            BigDecimal dieselLitres,
            BigDecimal dieselPricePerLitre,
            BigDecimal kerosineCans,
            BigDecimal kerosinePricePerCan,
            BigDecimal petrolLitres,
            BigDecimal petrolPricePerLitre,
            BigDecimal iceBlocks,
            BigDecimal icePricePerBlock,
            List<RationInput> rationItems,
            BigDecimal manpowerAgentFee,
            BigDecimal fishSoldAmount,
            BigDecimal harbourCommissionPct,
            String harbourCommissionType,
            BigDecimal commissionAmount,
            BigDecimal travelExpenditure,
            BigDecimal miscExpenses,
            BigDecimal ownerPct,
            BigDecimal vallamEngineShares,
            BigDecimal vallamVallamShares,
            BigDecimal vallamOwnerExtraShares
    ) {}

    public record TripCalcOutput(
            int days,
            BigDecimal betaAmount,
            List<RationInput> normalizedRationItems,
            BigDecimal fuelCost,
            BigDecimal iceCost,
            BigDecimal rationTotal,
            BigDecimal commissionAmount,
            BigDecimal netAfterDeductions,
            BigDecimal ownerPct,
            BigDecimal workerPct,
            BigDecimal ownerShare,
            BigDecimal workersShare,
            BigDecimal perWorkerShare,
            BigDecimal perOwnerShare,
            BigDecimal vallamPerShare
    ) {}

    public TripCalcOutput calculate(TripCalcInput in) {
        if (in.startDate() == null || in.endDate() == null || in.endDate().isBefore(in.startDate())) {
            throw new ApiException.BadRequest("Select valid start and end dates. End date cannot be before start date.");
        }
        if (in.workers() <= 0) {
            throw new ApiException.BadRequest("Select at least one crew member for this trip.");
        }
        int days = (int) ChronoUnit.DAYS.between(in.startDate(), in.endDate()) + 1;

        BigDecimal betaAmount = BETA_DAILY_RATE
                .multiply(BigDecimal.valueOf(days))
                .multiply(BigDecimal.valueOf(in.workers()))
                .setScale(2, RoundingMode.HALF_UP);

        List<RationInput> normalizedRations = new ArrayList<>();
        if (in.rationItems() != null) {
            for (RationInput item : in.rationItems()) {
                if (item.label() != null && item.label().trim().matches("(?i)^(beta|betta)$")) {
                    continue;
                }
                BigDecimal amt = nz(item.amount()).setScale(2, RoundingMode.HALF_UP);
                normalizedRations.add(new RationInput(item.label() != null ? item.label().trim() : "Item", amt));
            }
        }
        normalizedRations.add(new RationInput("BETA", betaAmount));

        boolean isBoat = "BOAT".equalsIgnoreCase(in.vesselCategory());
        BigDecimal fuelCost;
        BigDecimal iceCost;
        if (isBoat) {
            fuelCost = nz(in.dieselLitres()).multiply(nz(in.dieselPricePerLitre())).setScale(2, RoundingMode.HALF_UP);
            iceCost = nz(in.iceBlocks()).multiply(nz(in.icePricePerBlock())).setScale(2, RoundingMode.HALF_UP);
        } else {
            BigDecimal kero = nz(in.kerosineCans()).multiply(nz(in.kerosinePricePerCan()));
            BigDecimal petr = nz(in.petrolLitres()).multiply(nz(in.petrolPricePerLitre()));
            fuelCost = kero.add(petr).setScale(2, RoundingMode.HALF_UP);
            iceCost = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }

        BigDecimal rationTotal = normalizedRations.stream()
                .map(RationInput::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal fishSold = nz(in.fishSoldAmount()).setScale(2, RoundingMode.HALF_UP);
        BigDecimal commAmount;
        if ("percentage".equalsIgnoreCase(in.harbourCommissionType())) {
            commAmount = fishSold.multiply(nz(in.harbourCommissionPct()))
                    .divide(HUNDRED, 2, RoundingMode.HALF_UP);
        } else {
            commAmount = nz(in.commissionAmount()).setScale(2, RoundingMode.HALF_UP);
        }

        BigDecimal agentFee = nz(in.manpowerAgentFee()).setScale(2, RoundingMode.HALF_UP);
        BigDecimal travel = nz(in.travelExpenditure()).setScale(2, RoundingMode.HALF_UP);
        BigDecimal misc = nz(in.miscExpenses()).setScale(2, RoundingMode.HALF_UP);

        BigDecimal net = fishSold
                .subtract(fuelCost)
                .subtract(iceCost)
                .subtract(rationTotal)
                .subtract(agentFee)
                .subtract(commAmount)
                .subtract(travel)
                .subtract(misc)
                .setScale(2, RoundingMode.HALF_UP);

        int owners = Math.max(1, in.owners());
        BigDecimal ownerPctOut;
        BigDecimal workerPctOut;
        BigDecimal ownerShare;
        BigDecimal workersShare;
        BigDecimal perWorkerShare;
        BigDecimal perOwnerShare;
        BigDecimal vallamPerShare = null;

        if (isBoat) {
            ownerPctOut = nz(in.ownerPct());
            workerPctOut = HUNDRED.subtract(ownerPctOut);
            ownerShare = net.multiply(ownerPctOut).divide(HUNDRED, 2, RoundingMode.HALF_UP);
            workersShare = net.multiply(workerPctOut).divide(HUNDRED, 2, RoundingMode.HALF_UP);
            perWorkerShare = workersShare.divide(BigDecimal.valueOf(in.workers()), 2, RoundingMode.HALF_UP);
            perOwnerShare = ownerShare.divide(BigDecimal.valueOf(owners), 2, RoundingMode.HALF_UP);
        } else {
            ownerPctOut = BigDecimal.ZERO;
            workerPctOut = BigDecimal.ZERO;
            BigDecimal engineShares = in.vallamEngineShares() != null ? in.vallamEngineShares() : BigDecimal.ONE;
            BigDecimal vallamShares = in.vallamVallamShares() != null ? in.vallamVallamShares() : BigDecimal.ONE;
            BigDecimal ownerExtra = in.vallamOwnerExtraShares() != null ? in.vallamOwnerExtraShares() : BigDecimal.ONE;
            BigDecimal ownerPersonal = BigDecimal.ONE.add(ownerExtra);
            BigDecimal totalShares = BigDecimal.valueOf(in.workers())
                    .add(engineShares)
                    .add(vallamShares)
                    .add(ownerPersonal);
            if (totalShares.compareTo(BigDecimal.ZERO) > 0) {
                vallamPerShare = net.divide(totalShares, 4, RoundingMode.HALF_UP);
            } else {
                vallamPerShare = BigDecimal.ZERO;
            }
            BigDecimal ownerTotalShares = engineShares.add(vallamShares).add(ownerPersonal);
            ownerShare = ownerTotalShares.multiply(vallamPerShare).setScale(2, RoundingMode.HALF_UP);
            workersShare = BigDecimal.valueOf(in.workers()).multiply(vallamPerShare).setScale(2, RoundingMode.HALF_UP);
            perWorkerShare = vallamPerShare.setScale(2, RoundingMode.HALF_UP);
            perOwnerShare = ownerShare.divide(BigDecimal.valueOf(owners), 2, RoundingMode.HALF_UP);
        }

        return new TripCalcOutput(
                days,
                betaAmount,
                normalizedRations,
                fuelCost,
                iceCost,
                rationTotal,
                commAmount,
                net,
                ownerPctOut,
                workerPctOut,
                ownerShare,
                workersShare,
                perWorkerShare,
                perOwnerShare,
                vallamPerShare
        );
    }

    private BigDecimal nz(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
