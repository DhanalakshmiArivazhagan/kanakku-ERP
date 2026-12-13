package com.kanaku.erp.trip;

import com.kanaku.erp.exception.ApiException;
import com.kanaku.erp.trip.TripCalculationService.RationInput;
import com.kanaku.erp.trip.TripCalculationService.TripCalcInput;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class TripCalculationServiceTest {

    private final TripCalculationService service = new TripCalculationService();

    @Test
    void calculatesBoatTripWithAutomaticBetaAndPercentageSplit() {
        var out = service.calculate(new TripCalcInput(
                "BOAT",
                LocalDate.of(2026, 12, 1),
                LocalDate.of(2026, 12, 6), // 6 inclusive days
                20,
                2,
                new BigDecimal("1000"), new BigDecimal("95"), // 95,000 fuel
                null, null, null, null,
                new BigDecimal("100"), new BigDecimal("300"), // 30,000 ice
                List.of(
                        new RationInput("Ration", new BigDecimal("15000")),
                        new RationInput("BETA", new BigDecimal("99999")) // duplicate BETA must be stripped
                ),
                new BigDecimal("5000"),
                new BigDecimal("500000"),
                BigDecimal.ZERO, "fixed", new BigDecimal("25000"),
                new BigDecimal("5000"), new BigDecimal("5000"),
                new BigDecimal("60"),
                null, null, null
        ));

        assertEquals(6, out.days());
        assertEquals(new BigDecimal("60000.00"), out.betaAmount()); // 6 * 20 * 500
        assertEquals(new BigDecimal("95000.00"), out.fuelCost());
        assertEquals(new BigDecimal("30000.00"), out.iceCost());
        assertEquals(new BigDecimal("75000.00"), out.rationTotal()); // 15,000 + 60,000
        assertEquals(new BigDecimal("25000.00"), out.commissionAmount());
        // Net = 500000 - 95000 - 30000 - 75000 - 5000 - 25000 - 5000 - 5000 = 260000
        assertEquals(new BigDecimal("260000.00"), out.netAfterDeductions());
        assertEquals(new BigDecimal("156000.00"), out.ownerShare()); // 60%
        assertEquals(new BigDecimal("104000.00"), out.workersShare()); // 40%
        assertEquals(new BigDecimal("5200.00"), out.perWorkerShare()); // / 20
        assertEquals(new BigDecimal("78000.00"), out.perOwnerShare()); // / 2
    }

    @Test
    void calculatesVallamTripWithEqualShares() {
        var out = service.calculate(new TripCalcInput(
                "VALLAM",
                LocalDate.of(2026, 12, 10),
                LocalDate.of(2026, 12, 10), // 1 day
                4,
                1,
                null, null,
                new BigDecimal("2"), new BigDecimal("1200"), // 2400
                new BigDecimal("10"), new BigDecimal("100"), // 1000
                new BigDecimal("50"), new BigDecimal("300"), // ignored for VALLAM -> 0
                List.of(new RationInput("Water", new BigDecimal("600"))),
                BigDecimal.ZERO,
                new BigDecimal("20000"),
                BigDecimal.ZERO, "fixed", BigDecimal.ZERO,
                BigDecimal.ZERO, BigDecimal.ZERO,
                BigDecimal.ZERO,
                new BigDecimal("1"), new BigDecimal("1"), new BigDecimal("1")
        ));

        // fuel=3400, ice=0, beta=1*4*500=2000, ration=2600, net=20000-3400-2600=14000
        // shares: workers(4) + engine(1) + vallam(1) + ownerPersonal(1+1=2) = 8 shares
        // perShare = 14000 / 8 = 1750
        assertEquals(1, out.days());
        assertEquals(new BigDecimal("3400.00"), out.fuelCost());
        assertEquals(new BigDecimal("0.00"), out.iceCost());
        assertEquals(new BigDecimal("14000.00"), out.netAfterDeductions());
        assertEquals(new BigDecimal("1750.00"), out.perWorkerShare());
        assertEquals(new BigDecimal("7000.00"), out.workersShare()); // 4 * 1750
        assertEquals(new BigDecimal("7000.00"), out.ownerShare()); // 4 * 1750
    }

    @Test
    void rejectsInvalidDatesOrZeroWorkers() {
        assertThrows(ApiException.BadRequest.class, () -> service.calculate(new TripCalcInput(
                "BOAT", LocalDate.of(2026, 12, 5), LocalDate.of(2026, 12, 1), 5, 1,
                null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null
        )));
        assertThrows(ApiException.BadRequest.class, () -> service.calculate(new TripCalcInput(
                "BOAT", LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 2), 0, 1,
                null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null
        )));
    }

    @Test
    void calculatesPercentageCommissionAndZeroFishSold() {
        var out = service.calculate(new TripCalcInput(
                "BOAT",
                LocalDate.of(2026, 12, 1),
                LocalDate.of(2026, 12, 2), // 2 days
                3,
                1,
                BigDecimal.ZERO, BigDecimal.ZERO,
                null, null, null, null,
                BigDecimal.ZERO, BigDecimal.ZERO,
                List.of(),
                BigDecimal.ZERO,
                new BigDecimal("1000.00"),
                new BigDecimal("5.5"), "percentage", null,
                BigDecimal.ZERO, BigDecimal.ZERO,
                new BigDecimal("60"),
                null, null, null
        ));
        // beta = 2 * 3 * 500 = 3000, comm = 1000 * 5.5% = 55.00
        // net = 1000 - 3000 - 55 = -2055.00
        assertEquals(new BigDecimal("55.00"), out.commissionAmount());
        assertEquals(new BigDecimal("3000.00"), out.betaAmount());
        assertEquals(new BigDecimal("-2055.00"), out.netAfterDeductions());
    }
}
