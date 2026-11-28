package app.pocketta.core

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NudgesTest {
    @Test fun noLogOnlyWhenNothingToday() {
        assertTrue(Nudges.noLog(0, 10)); assertFalse(Nudges.noLog(1, 10)); assertFalse(Nudges.noLog(0, 1))
    }
    @Test fun budgetNearlyGone() {
        assertTrue(Nudges.budgetNearlyGone(2000.0, 300.0, 10))
        assertFalse(Nudges.budgetNearlyGone(2000.0, 600.0, 10))
        assertFalse(Nudges.budgetNearlyGone(2000.0, 300.0, 3))
        assertFalse(Nudges.budgetNearlyGone(0.0, 0.0, 10))
        assertFalse(Nudges.budgetNearlyGone(2000.0, -50.0, 10))
    }
    @Test fun unusualDayNeedsHistoryAndAJump() {
        val usual = List(12) { 100.0 }
        assertTrue(Nudges.unusualDay(400.0, usual))
        assertFalse(Nudges.unusualDay(250.0, usual))
        assertFalse(Nudges.unusualDay(400.0, List(5) { 100.0 }))
        assertFalse(Nudges.unusualDay(55.0, List(12) { 10.0 }))
    }
}
