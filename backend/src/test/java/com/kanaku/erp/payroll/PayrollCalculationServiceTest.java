package com.kanaku.erp.payroll;

import com.kanaku.erp.entity.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;

class PayrollCalculationServiceTest {

    private final PayrollCalculationService calc = new PayrollCalculationService();

    @Test
    void calculates2xSalaryAndIndependent2xBetaAndRemaining() {
        SalaryEntity s = new SalaryEntity();
        s.setCrewMemberId(10L);
        s.setVesselId(1L);
        s.setMonth("2026-12");
        s.setMode("daily");
        s.setRate(new BigDecimal("800.00"));
        s.setDays(10);
        s.setSalaryMultiplier(2);
        s.setBetaMode("per-day");
        s.setBetaMultiplier(2);
        s.setExtra(new BigDecimal("500.00"));
        s.setBonus(new BigDecimal("1000.00"));
        s.setAdvance(new BigDecimal("2000.00"));
        s.setDeduction(new BigDecimal("500.00"));

        TripEntity trip = new TripEntity();
        trip.setEndDate(LocalDate.of(2026, 12, 10));
        trip.setDays(6);

        SalaryTripEntity betaLink = new SalaryTripEntity();
        betaLink.setTripId(100L);
        betaLink.setKind("beta");

        var bd = calc.breakdown(s, List.of(betaLink), Map.of(100L, trip), Map.of());
        // basic = 800 * 10 = 8000
        // salaryTopUp (2x) = 8000
        // beta = 6 * 500 * 2 = 6000
        // net = 8000 + 8000 + 6000 + 500 + 1000 - 2000 - 500 = 21000
        assertEquals(new BigDecimal("8000.00"), bd.basic());
        assertEquals(new BigDecimal("8000.00"), bd.salaryTopUp());
        assertEquals(6, bd.betaDays());
        assertEquals(new BigDecimal("6000.00"), bd.beta());
        assertEquals(new BigDecimal("21000.00"), bd.net());

        TransferEntity successTr = new TransferEntity();
        successTr.setStatus("Success");
        TransferEntity failedTr = new TransferEntity();
        failedTr.setStatus("Failed");

        TransferAllocationEntity a1 = new TransferAllocationEntity();
        a1.setTransferId(1L);
        a1.setAmount(new BigDecimal("10000.00"));
        TransferAllocationEntity a2 = new TransferAllocationEntity();
        a2.setTransferId(2L);
        a2.setAmount(new BigDecimal("5000.00"));

        BigDecimal rem = calc.remaining(bd.net(), List.of(a1, a2), Map.of(1L, successTr, 2L, failedTr), true);
        assertEquals(new BigDecimal("11000.00"), rem);
    }

    @Test
    void frozenSnapshotCannotChangeRetroactively() {
        SalaryEntity s = new SalaryEntity();
        s.setFrozen(true);
        s.setFrozenBasic(new BigDecimal("5000.00"));
        s.setFrozenTrip(BigDecimal.ZERO);
        s.setFrozenSalaryTopUp(BigDecimal.ZERO);
        s.setFrozenBeta(new BigDecimal("3000.00"));
        s.setFrozenBetaDays(6);
        s.setFrozenNet(new BigDecimal("8000.00"));
        s.setRate(new BigDecimal("99999.00")); // ignored when frozen

        var bd = calc.breakdown(s, List.of(), Map.of(), Map.of());
        assertEquals(new BigDecimal("8000.00"), bd.net());
        assertEquals(6, bd.betaDays());
    }

    @Test
    void clampsNegativeNetToZeroWhenAdvanceExceedsEarnings() {
        SalaryEntity s = new SalaryEntity();
        s.setCrewMemberId(11L);
        s.setVesselId(1L);
        s.setMonth("2026-12");
        s.setMode("monthly");
        s.setRate(new BigDecimal("5000.00"));
        s.setAdvance(new BigDecimal("10000.00"));
        s.setBetaMode("fixed");
        s.setBetaAmount(BigDecimal.ZERO);

        var bd = calc.breakdown(s, List.of(), Map.of(), Map.of());
        assertEquals(new BigDecimal("0.00"), bd.net());
    }

    @Test
    void filtersIneligibleCrewInShareMode() {
        SalaryEntity s = new SalaryEntity();
        s.setCrewMemberId(10L);
        s.setVesselId(1L);
        s.setMonth("2026-12");
        s.setMode("share");
        s.setBetaMode("per-day");

        TripEntity t1 = new TripEntity();
        ReflectionTestUtils.setField(t1, "id", 1L);
        t1.setEndDate(LocalDate.of(2026, 12, 5));
        t1.setDays(3);
        t1.setPerWorkerShare(new BigDecimal("4000.00"));

        TripCrewEntity otherCrew = new TripCrewEntity();
        otherCrew.setTripId(1L);
        otherCrew.setCrewMemberId(99L); // crew 10 did not attend trip 1

        SalaryTripEntity stTrip = new SalaryTripEntity();
        stTrip.setTripId(1L);
        stTrip.setKind("trip");
        SalaryTripEntity stBeta = new SalaryTripEntity();
        stBeta.setTripId(1L);
        stBeta.setKind("beta");

        var bd = calc.breakdown(s, List.of(stTrip, stBeta), Map.of(1L, t1), Map.of(1L, List.of(otherCrew)));
        assertEquals(new BigDecimal("0.00"), bd.trip());
        assertEquals(0, bd.betaDays());
        assertEquals(new BigDecimal("0.00"), bd.beta());
    }
}
