package app.pocketta.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SpendingTest {
    private fun reserve(amount: Double, gradual: Boolean = false, created: Long = 100, cat: Long? = 5, due: Long? = null, done: Boolean = false) =
        Reserve(1, "Trip", amount, cat, due, gradual, created, done)

    @Test fun reserveShrinksWhenReallySpent() {
        val r = reserve(1000.0)
        val rows = listOf(SpendRow(101, setOf(5L), 400.0), SpendRow(101, setOf(9L), 50.0), SpendRow(99, setOf(5L), 70.0))
        val m = Reserves.matched(r, rows, 90, 110)
        assertEquals(400.0, m, 0.001)
        assertEquals(600.0, Reserves.remaining(r, m), 0.001)
        // Spending more than reserved never gives money back.
        assertEquals(0.0, Reserves.remaining(r, 1500.0), 0.001)
    }

    @Test fun noDoubleCount() {
        // Available already has the real spending taken off; free = available − what is left of the reserve.
        val r = reserve(1000.0)
        val available = 4600.0 - 400.0
        val reserved = Reserves.remaining(r, 400.0)
        assertEquals(3600.0, Reserves.free(available, reserved), 0.001)
    }

    @Test fun monthlyReserveStartsAgainEachCycle() {
        val r = reserve(3000.0, gradual = true, created = 10)
        val rows = listOf(SpendRow(20, setOf(5L), 500.0), SpendRow(40, setOf(5L), 100.0))
        assertEquals(100.0, Reserves.matched(r, rows, 35, 45), 0.001)
        assertEquals(500.0, Reserves.matched(r, rows, 15, 25), 0.001)
    }

    @Test fun reserveWithoutCategoryAndDoneAndLate() {
        assertEquals(0.0, Reserves.matched(reserve(100.0, cat = null), listOf(SpendRow(101, setOf(5L), 40.0)), 90, 110), 0.001)
        assertEquals(0.0, Reserves.remaining(reserve(100.0, done = true), 0.0), 0.001)
        assertTrue(Reserves.counts(reserve(100.0, due = 120), 130))
        assertFalse(Reserves.counts(reserve(100.0, due = 140), 130))
        assertTrue(Reserves.counts(reserve(100.0, due = null), 130))
    }

    @Test fun reserveListRoundTrips() {
        val l = listOf(reserve(1000.0), Reserve(2, "Food\tmonth", 3000.0, null, 150, true, 101, true))
        val back = Reserves.parse(Reserves.format(l))
        assertEquals(2, back.size)
        assertEquals("Food month", back[1].name)
        assertNull(back[1].categoryId); assertEquals(150L, back[1].dueDay); assertTrue(back[1].gradual); assertTrue(back[1].done)
        assertEquals(3L, Reserves.nextId(back))
        assertTrue(Reserves.parse("garbage\nx\ty").isEmpty())
    }

    @Test fun paceIgnoresOneBigDay() {
        val days = listOf(0.0, 100.0, 0.0, 100.0, 100.0, 1000.0)
        assertEquals(100.0, Pace.rate(days), 0.001)
        assertEquals(50.0, Pace.rate(listOf(100.0, 0.0)), 0.001)
        assertEquals(0.0, Pace.rate(emptyList()), 0.001)
    }

    @Test fun runOutNeedsEnoughDays() {
        assertNull(Pace.runOutIn(1000.0, 100.0, 20, 2))
        assertEquals(10, Pace.runOutIn(1000.0, 100.0, 20, 5))
        assertNull(Pace.runOutIn(5000.0, 100.0, 20, 5))
    }

    @Test fun tiers() {
        assertEquals(Tier.OPTIONAL, Tiers.defaultFor("Delivery", "Food"))
        assertEquals(Tier.ESSENTIAL, Tiers.defaultFor("Groceries", "Food"))
        assertEquals(Tier.ESSENTIAL, Tiers.defaultFor("Fuel", "Transport"))
        assertEquals(Tier.OPTIONAL, Tiers.defaultFor("Clothes", "Shopping"))
        assertEquals(Tier.OPTIONAL, Tiers.defaultFor("Unknown", null))
        assertTrue(Tiers.isFixedSource("BILL")); assertFalse(Tiers.isFixedSource(""))
        val m = mapOf(3L to Tier.ESSENTIAL, 4L to Tier.OPTIONAL)
        assertEquals(m, Tiers.parse(Tiers.format(m)))
        assertTrue(Tiers.parse("1=FIXED;x=OPTIONAL;2=NOPE").isEmpty())
    }

    @Test fun alertShowsOnceThenGoes() {
        val (s1, show1) = AlertGate.check("", 100, 107, true)
        assertTrue(show1)
        assertTrue(AlertGate.check(s1, 100, 108, false).second)
        assertFalse(AlertGate.check(s1, 100, 109, true).second)
        // Closed by hand: gone for the whole cycle.
        val closed = AlertGate.close("", 100, 107)
        assertFalse(AlertGate.check(closed, 100, 107, true).second)
        // A new cycle starts fresh.
        assertTrue(AlertGate.check(closed, 130, 135, true).second)
        assertFalse(AlertGate.check("", 100, 107, false).second)
    }

    @Test fun paceAlert() {
        val a = Alerts.pace(7, 30, 3600.0, 9000.0)
        assertNotNull(a); assertEquals(40, a!!.percent); assertEquals(7, a.days)
        assertNull(Alerts.pace(7, 30, 2000.0, 9000.0))
        assertNull(Alerts.pace(2, 30, 3600.0, 9000.0))
        assertNull(Alerts.pace(20, 30, 8000.0, 9000.0))
        assertNull(Alerts.pace(7, 30, 100.0, 0.0))
    }

    @Test fun leakNeedsManySmallOnesCloseToACommitment() {
        val groups = listOf(LeakGroup("Delivery", 22, 1900.0), LeakGroup("Coffee", 31, 1300.0), LeakGroup("Fun", 2, 900.0))
        val commits = listOf("Gam'eya" to 3500.0, "Rent" to 9000.0, "Phone" to 300.0)
        val l = Leaks.detect(groups, commits)!!
        assertEquals(3200.0, l.total, 0.001); assertEquals(53, l.count)
        assertEquals("Gam'eya", l.versusName); assertEquals(640.0, l.saveAt20, 0.001)
        assertNull(Leaks.detect(groups, listOf("Rent" to 9000.0)))
        assertNull(Leaks.detect(listOf(LeakGroup("Coffee", 4, 3000.0)), commits))
        assertEquals(50.0, Leaks.smallLimit(1000.0), 0.001 + 10.0)
    }

    @Test fun decisionLooksAtFollowingMonths() {
        val ahead = listOf(202712 to 1500.0, 202713 to 800.0, 202714 to 400.0)
        val r = Decision.simulate(Decision.Mode.SPLIT, 3000.0, 3, 4600.0, 600.0, ahead)
        assertEquals(1000.0, r.monthly, 0.001)
        assertEquals(3600.0, r.availableAfter, 0.001); assertEquals(-400.0, r.freeAfter, 0.001)
        assertEquals(2, r.ahead.size); assertEquals(500.0, r.ahead[0].after, 0.001)
        // The second month would go below zero (800 − 1000), so this one does not fit.
        assertEquals(Decision.Verdict.NO, r.verdict)
        val tight = Decision.simulate(Decision.Mode.SPLIT, 3000.0, 3, 4600.0, 600.0, listOf(1 to 1500.0, 2 to 1400.0))
        assertEquals(Decision.Verdict.TIGHT, tight.verdict)
        val good = Decision.simulate(Decision.Mode.ONCE, 300.0, 6, 4600.0, 600.0, ahead)
        assertEquals(Decision.Verdict.GOOD, good.verdict); assertTrue(good.ahead.isEmpty())
        val no = Decision.simulate(Decision.Mode.ONCE, 5000.0, 1, 4600.0, 600.0, ahead)
        assertEquals(Decision.Verdict.NO, no.verdict)
        val share = Decision.simulate(Decision.Mode.SHARE, 1000.0, 3, 9000.0, 5000.0, listOf(1 to 700.0, 2 to 900.0))
        assertEquals(3000.0, share.total, 0.001); assertEquals(Decision.Verdict.NO, share.verdict)
    }

    @Test fun buyingPowerNeedsSavedPrices() {
        val before = PriceSnap(10, 48.0, 3000.0); val now = PriceSnap(40, 50.0, 4000.0)
        val c = Power.change(1200.0, 1000.0, now, before)!!
        assertEquals(0.2, c.money, 0.0001)
        assertEquals(1.2 / (50.0 / 48.0) - 1, c.dollars!!, 0.0001)
        assertTrue(c.gold!! < 0)
        assertNull(Power.change(1200.0, 0.0, now, before))
        assertNull(Power.change(1200.0, 1000.0, now, null)!!.gold)
        assertNull(Power.change(1200.0, 1000.0, PriceSnap(40, 0.0, 0.0), before)!!.dollars)
        val log = Power.add(Power.add(emptyList(), before), now)
        assertEquals(log, Power.parse(Power.format(log)))
        assertEquals(10L, Power.priceIn(log, 1, 20)!!.day); assertNull(Power.priceIn(log, 50, 60))
    }

    @Test fun weekdays() {
        // Epoch day 4 is a Monday (1970-01-05).
        assertEquals(0, Weekdays.of(4)); assertEquals(6, Weekdays.of(10)); assertEquals(3, Weekdays.of(0))
        val spend = (0L..40L).filter { it % 2 == 0L }.associateWith { if (Weekdays.of(it) == 4) 300.0 else 100.0 }
        val r = Weekdays.distribution(spend, 40)!!
        assertEquals(1.0, r.shares.sum(), 0.0001)
        assertEquals(4, r.top)
        assertNull(Weekdays.distribution(spend.filterKeys { it < 12 }, 12))
        assertNull(Weekdays.distribution(emptyMap(), 40))
    }
}
