package com.kanaku.erp.payroll;

import com.kanaku.erp.entity.SalaryEntity;
import com.kanaku.erp.entity.SalaryTripEntity;
import com.kanaku.erp.entity.TransferAllocationEntity;
import com.kanaku.erp.entity.TransferEntity;
import com.kanaku.erp.entity.TripCrewEntity;
import com.kanaku.erp.entity.TripEntity;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import org.springframework.stereotype.Service;

@Service
public class PayrollCalculationService {

    public static final BigDecimal BETA_DAILY_RATE = new BigDecimal("500.00");
    private static final BigDecimal HUNDRED = new BigDecimal("100");

    public record SalaryBreakdown(
            BigDecimal basic,
            BigDecimal trip,
            BigDecimal salaryTopUp,
            BigDecimal beta,
            int betaDays,
            BigDecimal net
    ) {}

    public SalaryBreakdown breakdown(
            SalaryEntity salary,
            List<SalaryTripEntity> salaryTrips,
            Map<Long, TripEntity> tripsById,
            Map<Long, List<TripCrewEntity>> tripCrewByTripId) {

        if (salary.isFrozen() && salary.getFrozenNet() != null) {
            return new SalaryBreakdown(
                    nz(salary.getFrozenBasic()),
                    nz(salary.getFrozenTrip()),
                    nz(salary.getFrozenSalaryTopUp()),
                    nz(salary.getFrozenBeta()),
                    salary.getFrozenBetaDays() != null ? salary.getFrozenBetaDays() : 0,
                    nz(salary.getFrozenNet())
            );
        }

        String mode = salary.getMode() != null ? salary.getMode() : "share";
        BigDecimal basic;
        if ("share".equalsIgnoreCase(mode)) {
            basic = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        } else if ("daily".equalsIgnoreCase(mode)) {
            basic = nz(salary.getRate()).multiply(BigDecimal.valueOf(salary.getDays() != null ? salary.getDays() : 0))
                    .setScale(2, RoundingMode.HALF_UP);
        } else {
            basic = nz(salary.getRate()).setScale(2, RoundingMode.HALF_UP);
        }

        BigDecimal tripEarnings;
        if ("monthly".equalsIgnoreCase(mode) || "daily".equalsIgnoreCase(mode)) {
            tripEarnings = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        } else {
            BigDecimal sum = nz(salary.getDemoTrip());
            BigDecimal pct = nz(salary.getPercentage());
            for (SalaryTripEntity st : salaryTrips) {
                if (!"trip".equalsIgnoreCase(st.getKind())) continue;
                TripEntity t = tripsById.get(st.getTripId());
                if (t == null || !matchesMonth(t, salary.getMonth())) continue;
                if (!isCrewEligibleForTrip(salary.getCrewMemberId(), t.getId(), tripCrewByTripId)) continue;
                BigDecimal share;
                if (t.getVallamPerShare() != null || pct.compareTo(BigDecimal.ZERO) == 0) {
                    share = nz(t.getPerWorkerShare());
                } else {
                    share = nz(t.getWorkersShare()).multiply(pct).divide(HUNDRED, 2, RoundingMode.HALF_UP);
                }
                if (share.compareTo(BigDecimal.ZERO) > 0) {
                    sum = sum.add(share);
                }
            }
            tripEarnings = sum.setScale(2, RoundingMode.HALF_UP);
        }

        int salMult = salary.getSalaryMultiplier() != null && salary.getSalaryMultiplier() >= 2 ? 2 : 1;
        BigDecimal salaryTopUp = basic.add(tripEarnings)
                .multiply(BigDecimal.valueOf(salMult - 1))
                .setScale(2, RoundingMode.HALF_UP);

        int betaDays = 0;
        String betaMode = salary.getBetaMode() != null ? salary.getBetaMode() : "per-day";
        if ("per-day".equalsIgnoreCase(betaMode)) {
            for (SalaryTripEntity st : salaryTrips) {
                if (!"beta".equalsIgnoreCase(st.getKind())) continue;
                TripEntity t = tripsById.get(st.getTripId());
                if (t == null || t.getDays() == null || t.getDays() <= 0) continue;
                if (!matchesMonth(t, salary.getMonth())) continue;
                if (!isCrewEligibleForTrip(salary.getCrewMemberId(), t.getId(), tripCrewByTripId)) continue;
                betaDays += t.getDays();
            }
        }

        BigDecimal betaBase = "per-day".equalsIgnoreCase(betaMode)
                ? BETA_DAILY_RATE.multiply(BigDecimal.valueOf(betaDays))
                : nz(salary.getBetaAmount());
        int betaMult = salary.getBetaMultiplier() != null && salary.getBetaMultiplier() >= 2 ? 2 : 1;
        BigDecimal beta = betaBase.multiply(BigDecimal.valueOf(betaMult)).setScale(2, RoundingMode.HALF_UP);

        BigDecimal net = basic
                .add(tripEarnings)
                .add(salaryTopUp)
                .add(beta)
                .add(nz(salary.getExtra()))
                .add(nz(salary.getOvertime()))
                .add(nz(salary.getBonus()))
                .subtract(nz(salary.getAdvance()))
                .subtract(nz(salary.getDeduction()))
                .setScale(2, RoundingMode.HALF_UP);

        if (net.compareTo(BigDecimal.ZERO) < 0) {
            net = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }

        return new SalaryBreakdown(basic, tripEarnings, salaryTopUp, beta, betaDays, net);
    }

    public BigDecimal remaining(
            BigDecimal net,
            List<TransferAllocationEntity> allocationsForSalary,
            Map<Long, TransferEntity> transfersById,
            boolean reserve) {
        BigDecimal settled = BigDecimal.ZERO;
        for (TransferAllocationEntity alloc : allocationsForSalary) {
            TransferEntity tr = transfersById.get(alloc.getTransferId());
            if (tr == null) continue;
            String status = tr.getStatus();
            if ("Success".equalsIgnoreCase(status) ||
                    (reserve && ("Pending".equalsIgnoreCase(status) || "Processing".equalsIgnoreCase(status)))) {
                settled = settled.add(nz(alloc.getAmount()));
            }
        }
        BigDecimal rem = net.subtract(settled).setScale(2, RoundingMode.HALF_UP);
        return rem.compareTo(BigDecimal.ZERO) < 0 ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP) : rem;
    }

    private boolean matchesMonth(TripEntity t, String month) {
        if (t.getEndDate() == null || month == null) return false;
        return t.getEndDate().toString().startsWith(month);
    }

    private boolean isCrewEligibleForTrip(Long crewId, Long tripId, Map<Long, List<TripCrewEntity>> tripCrewByTripId) {
        if (tripId == null || tripCrewByTripId == null) return true;
        List<TripCrewEntity> assigned = tripCrewByTripId.get(tripId);
        if (assigned == null || assigned.isEmpty()) return true;
        return assigned.stream().anyMatch(tc -> Objects.equals(tc.getCrewMemberId(), crewId));
    }

    private BigDecimal nz(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
