package app.pocketta.core

import java.time.LocalDate
import org.junit.Test
import org.junit.Assert.assertEquals

class MonthGlanceTest {
    private val d = LocalDate.of(2026, 12, 5)
    private fun item(kind: CKind, sub: String, amount: Double, paid: Boolean, incoming: Boolean) =
        CItem(kind, 1, "x", sub, amount, d, paid = paid, incoming = incoming)

    @Test fun splitsIncomeAndCountsLiving() {
        val g = Glance.build(
            listOf(
                item(CKind.INCOME, "Received", 20000.0, true, true),
                item(CKind.INCOME, Glance.GAMEYA + " · Received", 54000.0, true, true),
                item(CKind.CIRCLE, Glance.GAMEYA, 10000.0, false, true),
                item(CKind.LOAN, "They owe you", 500.0, false, true),
                item(CKind.BILL, "Paid", 3000.0, true, false),
                item(CKind.INSTALLMENT, "x", 2000.0, false, false),
            ),
            otherIncome = 1000.0, livingSpent = 4000.0, livingBudget = 6000.0,
        )
        assertEquals(20000.0, g.salary.total, 0.001); assertEquals(54000.0, g.gameya.received, 0.001); assertEquals(10000.0, g.gameya.expected, 0.001)
        assertEquals(1500.0, g.external.total, 0.001); assertEquals(5000.0, g.commitments, 0.001); assertEquals(2000.0, g.commitmentsLeft, 0.001)
        assertEquals(20000 + 64000 + 1500 - 5000 - 6000.0, g.left, 0.001)
        assertEquals(2000.0, g.livingRoom, 0.001)
    }

    @Test fun overLivingCountsWhatWasSpent() {
        val g = Glance.build(emptyList(), 0.0, livingSpent = 7000.0, livingBudget = 6000.0)
        assertEquals(7000.0, g.livingCounted, 0.001); assertEquals(Budget.Level.OVER, g.livingLevel); assertEquals(0.0, g.livingRoom, 0.001)
    }

    @Test fun carryCountsInIncomeAndNeverNegative() {
        val g = Glance.build(listOf(item(CKind.INCOME, "Received", 1000.0, true, true)), 0.0, 100.0, 300.0, carry = 8000.0)
        assertEquals(9000.0, g.income, 0.001); assertEquals(8700.0, g.left, 0.001); assertEquals(700.0, g.monthOnly, 0.001)
        assertEquals(0.0, Glance.build(emptyList(), 0.0, 0.0, 0.0, carry = -5.0).carry, 0.001)
    }
}
