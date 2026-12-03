package app.pocketta.core

import org.junit.Assert.assertEquals
import org.junit.Test

class ExplainTest {
    @Test fun bridgeAddsUpWhenEveryReasonIsListed() {
        // Available 1661.4 (it already holds the money from before the month) -> Everything I own 831.4.
        val b = Explain.bridge(
            available = 1661.4, total = 831.4, commitments = 800.0, setAside = 600.0, salaryExpected = 2500.0,
            futureIncome = 1.0, spreadSpent = 0.0, piggy = 200.0, gold = 71.0,
        )
        assertEquals(0.0, b.unexplained, 1e-9)
        assertEquals(6, b.lines.size) // the zero line is left out
    }

    @Test fun leftoverIsShownNotHidden() {
        val b = Explain.bridge(100.0, 105.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0)
        assertEquals(5.0, b.unexplained, 1e-9)
    }

    @Test fun availableStartsFromMoneyBeforeTheMonth() {
        // Ahmed's account: 1000.14 at the start, 75,000 income, 72,190.13 spending = 3810.01 in the account.
        // Money before this month is -1000.00, so this month's income minus spending is 4810.01.
        val total = 1000.14 + 75000.0 - 72190.13
        val cashBefore = -1000.0
        val cycle = Cycle(java.time.LocalDate.of(2026, 12, 1), java.time.LocalDate.of(2027, 1, 1))
        val b = Budget.compute(BudgetInput(cycle, java.time.LocalDate.of(2026, 12, 3),
            incomeReceived = 25000.0, salaryExpected = 0.0, setAside = 0.0, spentBeforeToday = 20189.99, spentToday = 0.0,
            commitments = 0.0, everydaySpent = 0.0, carryIn = cashBefore))
        assertEquals(total, b.left, 0.005)
        val e = Explain.bridge(available = b.left, total = total, commitments = 0.0, setAside = 0.0, salaryExpected = 0.0,
            futureIncome = 0.0, spreadSpent = 0.0, piggy = 0.0, gold = 0.0)
        assertEquals(0.0, e.unexplained, 1e-9)
        assertEquals(0, e.lines.size)
    }
}
