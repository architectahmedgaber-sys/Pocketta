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
        val o = FreshStart.Options(false, false, false, false, false, false, false, false)
        assertFalse(o.anything)
        assertEquals(emptySet<String>(), FreshStart.settingKeys(o))
    }

    @Test fun salaryBoxClearsSalaryKeysOnly() {
        val o = FreshStart.Options(false, false, false, false, false, false, true, false)
        assertEquals(FreshStart.SALARY_KEYS.toSet(), FreshStart.settingKeys(o))
    }
}
