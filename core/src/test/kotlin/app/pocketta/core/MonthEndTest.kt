package app.pocketta.core

import java.time.LocalDate
import org.junit.Test
import org.junit.Assert.assertEquals

class MonthEndTest {
    @Test fun carryIsStoredPerMonthAndRemoved() {
        val s = MonthEnd.withCarry("", 20000, 150.5)
        assertEquals(150.5, MonthEnd.carryIn(s, 20000), 0.0001)
        assertEquals(0.0, MonthEnd.carryIn(s, 20030), 0.0001)
        assertEquals("", MonthEnd.withCarry(s, 20000, 0.0))
    }

    @Test fun unknownModeMeansAsk() {
        assertEquals("ASK", MonthEnd.mode(""))
        assertEquals("PIGGY", MonthEnd.mode("PIGGY"))
        assertEquals("CARRY", MonthEnd.mode("CARRY"))
        assertEquals("ASK", MonthEnd.mode("nonsense"))
    }

    @Test fun piggyAmountMovesOnlyWhatWasChosen() {
        assertEquals(500.0, MonthEnd.piggyAmount(MonthEnd.PIGGY, 0.0, 500.0), 0.0001)
        assertEquals(0.0, MonthEnd.piggyAmount(MonthEnd.CARRY, 0.0, 500.0), 0.0001)
        assertEquals(0.0, MonthEnd.piggyAmount(MonthEnd.ASK, 100.0, 500.0), 0.0001)
        assertEquals(200.0, MonthEnd.piggyAmount(MonthEnd.FIXED, 200.0, 500.0), 0.0001)
        assertEquals(500.0, MonthEnd.piggyAmount(MonthEnd.FIXED, 900.0, 500.0), 0.0001)
        assertEquals(125.5, MonthEnd.piggyAmount(MonthEnd.PCT, 25.1, 500.0), 0.0001)
        assertEquals(500.0, MonthEnd.piggyAmount(MonthEnd.PCT, 150.0, 500.0), 0.0001)
        assertEquals(0.0, MonthEnd.piggyAmount(MonthEnd.FIXED, -5.0, 500.0), 0.0001)
        assertEquals(0.0, MonthEnd.piggyAmount(MonthEnd.PIGGY, 0.0, -20.0), 0.0001)
        assertEquals(33.33, MonthEnd.piggyAmount(MonthEnd.PCT, 33.333, 100.0), 0.0001)
    }

    @Test fun newModesAreKnown() {
        assertEquals("FIXED", MonthEnd.mode("FIXED"))
        assertEquals("PCT", MonthEnd.mode("PCT"))
    }

    @Test fun carriedMoneyRaisesTheBudget() {
        val c = CycleMath.cycleFor(LocalDate.of(2026, 12, 5), 1)
        fun budget(carry: Double) = Budget.compute(BudgetInput(c, LocalDate.of(2026, 12, 5), 1000.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, carryIn = carry)).budget
        assertEquals(1000.0, budget(0.0), 0.0001)
        assertEquals(1300.0, budget(300.0), 0.0001)
    }
}
