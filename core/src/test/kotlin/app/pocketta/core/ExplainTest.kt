package app.pocketta.core

import org.junit.Assert.assertEquals
import org.junit.Test

class ExplainTest {
    @Test fun bridgeAddsUpWhenEveryReasonIsListed() {
        // Available 832.4 -> Everything I own 831.4 (the example from the mock).
        val b = Explain.bridge(
            available = 832.4, total = 831.4, commitments = 800.0, setAside = 600.0, salaryExpected = 2500.0,
            cashBeforeCycle = 829.0, futureIncome = 1.0, spreadSpent = 0.0, piggy = 200.0, gold = 71.0,
        )
        assertEquals(0.0, b.unexplained, 1e-9)
        assertEquals(7, b.lines.size) // the zero line is left out
    }

    @Test fun leftoverIsShownNotHidden() {
        val b = Explain.bridge(100.0, 105.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0)
        assertEquals(5.0, b.unexplained, 1e-9)
    }

    @Test fun carriedMoneyIsNotCountedTwice() {
        // Ahmed's numbers: Available 5076.86 includes 266.86 carried in; the account holds 3810.01.
        val b = Explain.bridge(
            available = 5076.86, total = 3810.01, commitments = 0.0, setAside = 0.0, salaryExpected = 0.0,
            cashBeforeCycle = -1000.0, futureIncome = 0.0, spreadSpent = 0.0, piggy = 0.0, gold = 0.0, carriedIn = 266.85,
        )
        assertEquals(0.0, b.unexplained, 1e-9)
    }
}
