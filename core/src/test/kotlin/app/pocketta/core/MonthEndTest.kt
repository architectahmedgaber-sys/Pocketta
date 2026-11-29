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

    @Test fun carriedMoneyRaisesTheBudget() {
        val c = CycleMath.cycleFor(LocalDate.of(2026, 12, 5), 1)
        fun budget(carry: Double) = Budget.compute(BudgetInput(c, LocalDate.of(2026, 12, 5), 1000.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, carryIn = carry)).budget
        assertEquals(1000.0, budget(0.0), 0.0001)
        assertEquals(1300.0, budget(300.0), 0.0001)
    }
}
