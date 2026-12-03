package app.pocketta.core

import org.junit.Assert.*
import org.junit.Test

class SuggestionsTest {
    private fun obs(note: String, amt: Double, cat: Long?, vararg days: Long) = days.map { Obs(it, amt, note, cat) }
    private val today = 400L

    @Test fun monthlyThreeTimesBecomesABillSuggestion() {
        val o = obs("Internet", 350.0, 1, 310, 340, 369)
        val s = Recurring.detect(o, emptyList(), emptyList(), emptySet(), today).single()
        assertEquals(Recurring.BILL, s.kind); assertEquals(3, s.count); assertEquals(350.0, s.amount, 0.001)
    }

    @Test fun twoTimesIsNotEnough() {
        assertTrue(Recurring.detect(obs("Internet", 350.0, 1, 340, 369), emptyList(), emptyList(), emptySet(), today).isEmpty())
    }

    @Test fun fewTimesAYearBecomesASeasonalReserveWithMonthlyShare() {
        val o = obs("Car service", 1200.0, 2, 100, 190, 280)
        val s = Recurring.detect(o, emptyList(), emptyList(), emptySet(), today).single()
        assertEquals(Recurring.RESERVE, s.kind)
        assertEquals(1200.0 * 30.44 / 90.0, s.monthly, 0.01)
    }

    @Test fun differentAmountsAreNotTheSameThing() {
        val o = listOf(Obs(310, 350.0, "Internet", 1), Obs(340, 900.0, "Internet", 1), Obs(369, 1500.0, "Internet", 1))
        assertTrue(Recurring.detect(o, emptyList(), emptyList(), emptySet(), today).isEmpty())
    }

    @Test fun nothingIsSuggestedWhenABillOrReserveAlreadyMeansTheSame() {
        val o = obs("Internet", 350.0, 1, 310, 340, 369)
        assertTrue(Recurring.detect(o, listOf(KnownItem("internet", null, 0.0)), emptyList(), emptySet(), today).isEmpty())
        assertTrue("same category and amount", Recurring.detect(o, listOf(KnownItem("WE", 1, 360.0)), emptyList(), emptySet(), today).isEmpty())
        assertTrue(Recurring.detect(o, emptyList(), listOf(KnownItem("Internet", null, 100.0)), emptySet(), today).isEmpty())
        val car = obs("Car service", 1200.0, 2, 100, 190, 280)
        assertTrue("a reserve on the same category", Recurring.detect(car, emptyList(), listOf(KnownItem("Car", 2, 2000.0)), emptySet(), today).isEmpty())
    }

    @Test fun dismissedStaysGoneUnlessTheAmountChangesALot() {
        val s = Recurring.detect(obs("Internet", 350.0, 1, 310, 340, 369), emptyList(), emptyList(), emptySet(), today).single()
        val d = setOf(Recurring.dismissKey(s))
        assertTrue(Recurring.detect(obs("Internet", 350.0, 1, 310, 340, 369), emptyList(), emptyList(), d, today).isEmpty())
        assertTrue(Recurring.detect(obs("Internet", 400.0, 1, 310, 340, 369), emptyList(), emptyList(), d, today).isEmpty())
        assertEquals(1, Recurring.detect(obs("Internet", 900.0, 1, 310, 340, 369), emptyList(), emptyList(), d, today).size)
    }

    @Test fun stoppedMonthlyThingIsNotSuggestedAsABill() {
        assertTrue(Recurring.detect(obs("Gym", 300.0, 3, 100, 130, 160), emptyList(), emptyList(), emptySet(), today).isEmpty())
    }

    // ---- exceptional ----
    private fun usual(days: Int, amount: Double = 200.0) = (1..days).associate { it.toLong() to amount }

    @Test fun bigAgainstUsualDayIsOffered() {
        val v = Unusual.check(4800.0, 20, usual(19))!!
        assertTrue(v.times >= 5)
    }

    @Test fun notOfferedWithoutEnoughSpendingDays() {
        assertNull(Unusual.check(4800.0, 20, usual(5)))
    }

    @Test fun notOfferedBelowFiveTimesOrBelow500() {
        assertNull(Unusual.check(900.0, 20, usual(19)))      // 4.5 times
        assertNull(Unusual.check(450.0, 20, usual(19, 20.0))) // 22 times but under 500
    }

    @Test fun irregularSpenderIsNotFlaggedForANormalLump() {
        // Zero days and 1000 days: a 1000 day is normal for this person.
        val perDay = (1..30).associate { it.toLong() to (if (it % 3 == 0) 1000.0 else 0.0) }
        assertNull(Unusual.check(1000.0, 31, perDay))
    }
}
