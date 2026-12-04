package app.pocketta.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FreshStartTest {
    @Test fun usualChoiceKeepsCommitmentsAndSalary() {
        val o = FreshStart.KEEP_COMMITMENTS
        assertTrue(o.txns); assertTrue(o.goals)
        assertFalse(o.installments); assertFalse(o.bills); assertFalse(o.circles); assertFalse(o.loans); assertFalse(o.salary); assertFalse(o.notes)
        val keys = FreshStart.settingKeys(o)
        assertTrue("reconciles" in keys && "piggy" in keys)
        assertFalse("salary" in keys || "salaryDay" in keys || "salarySteps" in keys)
    }

    @Test fun nothingTickedClearsNothing() {
        val o = FreshStart.Options(txns = false, goals = false, piggy = false, gold = false, reserves = false, limits = false, history = false, installments = false, bills = false, circles = false, loans = false, salary = false, notes = false)
        assertFalse(o.anything)
        assertEquals(emptySet<String>(), FreshStart.settingKeys(o))
    }

    @Test fun salaryBoxClearsSalaryKeysOnly() {
        val o = FreshStart.Options(txns = false, goals = false, piggy = false, gold = false, reserves = false, limits = false, history = false, installments = false, bills = false, circles = false, loans = false, salary = true, notes = false)
        assertEquals(FreshStart.SALARY_KEYS.toSet(), FreshStart.settingKeys(o))
    }

    @Test fun installmentsPaidThisMonthGoBackToUnpaid() {
        val first = java.time.LocalDate.of(2026, 9, 5)
        val plan = InstallmentPlan(500.0, 12, 4, first) // paid Sep, Oct, Nov, Dec (index 3 = Dec 5)
        assertEquals(3, FreshStart.unpaidThisMonth(4, java.time.LocalDate.of(2026, 12, 1)) { plan.dueOf(it) })
        // Nothing paid in the new month: unchanged.
        assertEquals(3, FreshStart.unpaidThisMonth(3, java.time.LocalDate.of(2026, 12, 1)) { plan.dueOf(it) })
        assertEquals(0, FreshStart.unpaidThisMonth(0, java.time.LocalDate.of(2026, 12, 1)) { plan.dueOf(it) })
    }

    @Test fun monthlyBillPaidThisMonthGoesBackToItsDueDate() {
        val start = java.time.LocalDate.of(2026, 12, 1); val next = java.time.LocalDate.of(2027, 1, 1)
        assertEquals(java.time.LocalDate.of(2026, 12, 3), FreshStart.unpaidBillDue(java.time.LocalDate.of(2027, 1, 3), 3, start, next))
        // Still unpaid this month: nothing to undo.
        assertEquals(null, FreshStart.unpaidBillDue(java.time.LocalDate.of(2026, 12, 20), 20, start, next))
    }
}
