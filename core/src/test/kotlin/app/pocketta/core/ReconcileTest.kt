package app.pocketta.core

import org.junit.Assert.*
import org.junit.Test

class ReconcileTest {
    @Test fun diffSignTellsWhoHasMore() {
        assertEquals(-325.0, Reconcile.diff(12155.0, 12480.0), 0.001)
        assertEquals("EXPENSE", Reconcile.suggestedType(-325.0))
        assertEquals("INCOME", Reconcile.suggestedType(40.0))
        assertTrue(Reconcile.isMatched(0.001)); assertFalse(Reconcile.isMatched(0.5))
    }

    @Test fun logRoundTripsAndKeepsEachWalletSeparate() {
        val l = listOf(ReconcileEntry(10, 1, Reconcile.ADJUST, -325.0, "bank fee\tx"), ReconcileEntry(12, 2, Reconcile.MATCH, 0.0))
        val back = Reconcile.parse(Reconcile.format(l))
        assertEquals(2, back.size); assertEquals(-325.0, back[0].amount, 0.0)
        assertEquals(10L, Reconcile.lastDay(back, 1)); assertEquals(12L, Reconcile.lastDay(back, 2)); assertNull(Reconcile.lastDay(back, 3))
        assertTrue(Reconcile.parse("junk\n1\t2").isEmpty())
    }

    @Test fun recordsToTickStartAtLastMatchNewestFirst() {
        val days = listOf(1L, 5L, 9L, 10L, 11L)
        assertEquals(listOf(11L, 10L, 9L), Reconcile.since(days, 9, 11, { it }))
        assertEquals(listOf(11L, 10L, 9L, 5L), Reconcile.since(days, null, 11, { it }, fallbackDays = 6))
        assertTrue("records after today are not part of the balance yet", Reconcile.since(listOf(20L), 9, 11, { it }).isEmpty())
    }

    @Test fun logIsCapped() {
        var l = emptyList<ReconcileEntry>()
        repeat(250) { l = Reconcile.add(l, ReconcileEntry(it.toLong(), 1, Reconcile.MATCH, 0.0), 200) }
        assertEquals(200, l.size); assertEquals(249L, Reconcile.lastDay(l, 1))
    }
}
