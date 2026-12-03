package app.pocketta.core

import org.junit.Assert.*
import org.junit.Test

class TrajectoryTest {
    private fun month(start: Long, len: Int, vararg lumps: Pair<Int, Double>) =
        PastCycle(start, len, lumps.associate { (start + it.first - 1) to it.second })

    private val past = listOf(
        month(0, 30, 3 to 1000.0, 15 to 2000.0, 28 to 500.0),      // 3500 total
        month(30, 30, 1 to 200.0, 20 to 4000.0),                    // 4200
        month(60, 30, 10 to 1500.0, 12 to 1500.0, 29 to 3000.0),   // 6000
    )

    @Test fun notEnoughHistoryGivesNoRangeAndNoGuess() {
        val r = Trajectory.compute(90, 30, 92, mapOf(90L to 100.0), past.take(2))
        assertFalse(r.enough); assertEquals(2, r.fullCycles); assertEquals(3, r.needed)
        assertNull(r.now); assertNull(r.band); assertNull(r.endTotal); assertNull(r.position)
        assertEquals(100.0, r.spent, 0.001)
        assertEquals(30, r.lastCycle!!.size) // the most recent month is still offered for a plain comparison
    }

    @Test fun oneFullMonthStillShowsThatMonthOnly() {
        val r = Trajectory.compute(30, 30, 32, emptyMap(), past.take(1))
        assertFalse(r.enough)
        assertEquals(30, r.lastCycle!!.size)
    }

    @Test fun irregularSpendingGivesARangeNotOneLine() {
        // Day 16: earlier months were at 3000, 200, 3000.
        val r = Trajectory.compute(90, 30, 105, mapOf(90L + 4 to 1000.0), past)
        assertTrue(r.enough)
        assertEquals(200.0, r.now!!.low, 0.001); assertEquals(3000.0, r.now!!.high, 0.001)
        assertEquals(Trajectory.Position.INSIDE, r.position)
        assertEquals(30, r.band!!.size)
    }

    @Test fun aboveAndBelowTheRange() {
        assertEquals(Trajectory.Position.ABOVE, Trajectory.compute(90, 30, 105, mapOf(90L to 5000.0), past).position)
        assertEquals(Trajectory.Position.BELOW, Trajectory.compute(90, 30, 125, emptyMap(), past.map { it.copy(perDay = it.perDay.mapValues { e -> e.value + 5000 }) }).position)
    }

    @Test fun endOfMonthRangeAddsWhatEarlierMonthsSpentAfterThisPoint() {
        // At day 16 the earlier months still spent 500, 4000 and 3000 (their totals minus the first 16 days).
        val r = Trajectory.compute(90, 30, 105, mapOf(90L to 1000.0), past)
        assertEquals(500.0, r.further!!.low, 0.001); assertEquals(4000.0, r.further!!.high, 0.001)
        assertEquals(1500.0, r.endTotal!!.low, 0.001); assertEquals(5000.0, r.endTotal!!.high, 0.001)
    }

    @Test fun spentSoFarIsNeverChangedByTheRange() {
        val r = Trajectory.compute(90, 30, 105, mapOf(90L to 700.0, 95L to 300.0), past)
        assertEquals(1000.0, r.spent, 0.001)
        assertEquals(1000.0, r.thisCycle.last(), 0.001)
    }

    @Test fun sixMonthsOrMoreIgnoreOneOddMonth() {
        val six = (0 until 6).map { month(it * 30L, 30, 10 to 1000.0) } + month(180, 30, 10 to 20000.0)
        val r = Trajectory.range(six.map { Trajectory.cumulative(it.startDay, it.length, it.perDay).last() })
        assertTrue("one odd month must not stretch the top", r.high < 20000.0)
    }

    @Test fun fullMonthNeedsToBeOverAndStartedWithTheApp() {
        val c = PastCycle(30, 30, emptyMap())
        assertTrue(Trajectory.isFull(c, 31L, 60))
        assertFalse("not over yet", Trajectory.isFull(c, 31L, 59))
        assertFalse("first record came mid-month", Trajectory.isFull(c, 45L, 100))
        assertFalse("no records at all", Trajectory.isFull(c, null, 100))
    }

    @Test fun noDailyNumberIsInTheResult() {
        // The result only has totals and ranges: nothing is called "limit" or "allowed per day".
        assertTrue(Trajectory.Result::class.java.declaredFields.none { it.name.contains("daily", true) || it.name.contains("limit", true) })
    }
}
