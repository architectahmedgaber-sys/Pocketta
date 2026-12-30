package app.pocketta.core

import java.time.LocalDate
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** The same vectors as tests/web/salary-cycle.test.mjs: the month starts the day the salary arrives. */
class SalaryCycleTest {
    private fun d(y: Int, m: Int, day: Int) = LocalDate.of(y, m, day)
    private fun arr(vararg days: LocalDate) = CycleMath.setArrivals(days.map { it.toEpochDay() })
    private fun eq(c: Cycle, a: LocalDate, b: LocalDate) { assertEquals(a, c.start); assertEquals(b, c.nextStart) }

    @After fun reset() = CycleMath.setArrivals(emptyList())

    @Test fun noArrivalIsCalendarMonths() {
        arr()
        eq(CycleMath.cycleFor(d(2026, 12, 15), 1), d(2026, 12, 1), d(2027, 1, 1))
        eq(CycleMath.cycleFor(d(2026, 12, 15), 25), d(2026, 11, 25), d(2026, 12, 25))
        assertEquals(0, CycleMath.salaryLateDays(d(2027, 1, 9), 1))
        assertNull(CycleMath.expectedArrival(1))
    }

    @Test fun oneArrivalKeepsOldMonthsAndLetsTheMonthRun() {
        arr(d(2026, 12, 1))
        eq(CycleMath.cycleFor(d(2026, 12, 15), 1), d(2026, 12, 1), d(2027, 1, 1))
        eq(CycleMath.cycleFor(d(2026, 11, 15), 1), d(2026, 11, 1), d(2026, 12, 1))
        eq(CycleMath.cycleFor(d(2026, 11, 30), 1), d(2026, 11, 1), d(2026, 12, 1))
        eq(CycleMath.cycleFor(d(2027, 1, 1), 1), d(2026, 12, 1), d(2027, 1, 2))
        eq(CycleMath.cycleFor(d(2027, 1, 5), 1), d(2026, 12, 1), d(2027, 1, 6))
        assertEquals(1, CycleMath.cycleFor(d(2027, 1, 5), 1).daysLeftIncluding(d(2027, 1, 5)))
        assertEquals(d(2027, 1, 1), CycleMath.expectedArrival(1))
        assertEquals(0, CycleMath.salaryLateDays(d(2026, 12, 31), 1))
        assertEquals(0, CycleMath.salaryLateDays(d(2027, 1, 1), 1))
        assertEquals(1, CycleMath.salaryLateDays(d(2027, 1, 2), 1))
        assertEquals(4, CycleMath.salaryLateDays(d(2027, 1, 5), 1))
    }

    @Test fun earlySalary() {
        arr(d(2026, 12, 1), d(2026, 12, 29))
        eq(CycleMath.cycleFor(d(2026, 12, 20), 1), d(2026, 12, 1), d(2026, 12, 29))
        eq(CycleMath.cycleFor(d(2026, 12, 28), 1), d(2026, 12, 1), d(2026, 12, 29))
        eq(CycleMath.cycleFor(d(2026, 12, 29), 1), d(2026, 12, 29), d(2027, 2, 1))
        eq(CycleMath.cycleFor(d(2027, 1, 20), 1), d(2026, 12, 29), d(2027, 2, 1))
        assertEquals(d(2027, 2, 1), CycleMath.expectedArrival(1))
        assertEquals(java.time.YearMonth.of(2027, 1), CycleMath.labelMonth(d(2026, 12, 29), 1))
    }

    @Test fun lateSalary() {
        arr(d(2026, 12, 1), d(2027, 1, 3))
        eq(CycleMath.cycleFor(d(2027, 1, 2), 1), d(2026, 12, 1), d(2027, 1, 3))
        eq(CycleMath.cycleFor(d(2027, 1, 3), 1), d(2027, 1, 3), d(2027, 2, 1))
        eq(CycleMath.cycleFor(d(2027, 1, 20), 1), d(2027, 1, 3), d(2027, 2, 1))
        assertEquals(java.time.YearMonth.of(2027, 1), CycleMath.labelMonth(d(2027, 1, 3), 1))
    }

    @Test fun previousOfAnArrivalMonth() {
        arr(d(2026, 12, 1), d(2026, 12, 29))
        val cur = CycleMath.cycleFor(d(2026, 12, 30), 1)
        eq(cur.previous(1), d(2026, 12, 1), d(2026, 12, 29))
        eq(cur.previous(1).previous(1), d(2026, 11, 1), d(2026, 12, 1))
    }

    @Test fun nextMonthIsAGuessUntilTheSalaryArrives() {
        arr(d(2026, 12, 1))
        val run = CycleMath.cycleFor(d(2026, 12, 15), 1)
        eq(run.next(1), d(2027, 1, 1), d(2027, 2, 1))
        eq(run.next(1).next(1), d(2027, 2, 1), d(2027, 3, 1))
        eq(CycleMath.cycleFor(d(2027, 1, 5), 1).next(1), d(2027, 1, 6), d(2027, 2, 1))
        arr(d(2026, 12, 1), d(2026, 12, 29))
        eq(CycleMath.cycleFor(d(2026, 12, 10), 1).next(1), d(2026, 12, 29), d(2027, 2, 1))
        arr()
        eq(CycleMath.cycleFor(d(2026, 12, 10), 1).next(1), d(2027, 1, 1), d(2027, 2, 1))
    }

    @Test fun savedText() {
        assertEquals(listOf(20L, 10L, 30L), CycleMath.parseArrivals("20 , 10;30 x"))
        assertEquals("10,20,30", CycleMath.formatArrivals(listOf(30L, 10L, 20L, 10L)))
    }
}
