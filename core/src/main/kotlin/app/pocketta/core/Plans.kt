package app.pocketta.core

import java.time.LocalDate

/** A fixed plan paid monthly: consumer finance, credit card plan, etc. */
data class InstallmentPlan(val amount: Double, val total: Int, val paid: Int, val firstDue: LocalDate) {
    val remainingCount: Int get() = (total - paid).coerceAtLeast(0)
    val remainingAmount: Double get() = remainingCount * amount
    val done: Boolean get() = paid >= total
    val nextDue: LocalDate? get() = if (done) null else dueOf(paid)
    val endDate: LocalDate get() = dueOf((total - 1).coerceAtLeast(0))
    val progress: Float get() = if (total <= 0) 0f else paid.toFloat() / total

    /** Due date of payment number [index] (0-based). */
    fun dueOf(index: Int): LocalDate {
        val m = firstDue.plusMonths(index.toLong()).withDayOfMonth(1)
        return m.withDayOfMonth(firstDue.dayOfMonth.coerceAtMost(m.lengthOfMonth()))
    }

    /** Unpaid due dates in [from, toExclusive). */
    fun unpaidDueIn(from: LocalDate, toExclusive: LocalDate): List<LocalDate> =
        (paid until total).map { dueOf(it) }.filter { !it.isBefore(from) && it.isBefore(toExclusive) }
}

/**
 * A gam'eya (savings circle): only my own share, my turn and my payout.
 * In the month I collect I pay no share, so the payout is net: (months - 1) shares ([pot] is the full pot).
 */
data class Circle(val share: Double, val months: Int, val myTurn: Int, val paid: Int, val firstDue: LocalDate) {
    val plan: InstallmentPlan get() = InstallmentPlan(share, months, paid, firstDue)
    /** The full pot every member gets in their turn, before my own share of that month. */
    val pot: Double get() = share * months
    /** What I really receive: the pot minus my share of my own turn month. */
    val payout: Double get() = share * (months - 1).coerceAtLeast(0)
    val payoutDate: LocalDate get() = plan.dueOf((myTurn - 1).coerceIn(0, (months - 1).coerceAtLeast(0)))
    val currentMonth: Int get() = (paid + 1).coerceAtMost(months)
    /** Index (0-based) of my turn month: no share is paid in it. */
    val skip: Int get() = (myTurn - 1).coerceIn(0, (months - 1).coerceAtLeast(0))

    /** Shares still to pay (the turn month is not one of them). */
    val remainingCount: Int get() = ((months - paid).coerceAtLeast(0) - (if (skip >= paid && months > 0) 1 else 0)).coerceAtLeast(0)
    val nextDue: LocalDate? get() = (paid until months).firstOrNull { it != skip }?.let { plan.dueOf(it) }
    /** Unpaid share due dates in [from, toExclusive), without my turn month. */
    fun unpaidDueIn(from: LocalDate, toExclusive: LocalDate): List<LocalDate> =
        (paid until months).filter { it != skip }.map { plan.dueOf(it) }.filter { !it.isBefore(from) && it.isBefore(toExclusive) }
    /** Month number (1-based) of the share due on [d]. */
    fun dueMonthNumber(d: LocalDate): Int = (0 until months).firstOrNull { plan.dueOf(it) == d }?.plus(1) ?: (paid + 1)
    /** [paid] moved past my turn month when it is the next one, because that share is never paid. */
    fun skipTurn(): Int = if (months > 0 && paid == skip) paid + 1 else paid
}

/** Where a gam'eya stands today: what's left to pay and when it's your turn to collect. */
data class CircleStatus(
    val installmentsLeft: Int,
    val nextDue: LocalDate?,
    val payout: Double,
    val payoutDate: LocalDate,
    val payoutReceived: Boolean,
    /** Days until your turn. 0 = today, negative = it has passed. */
    val daysToTurn: Int,
    /** Everything is paid and the payout is in your hands. */
    val finished: Boolean,
    /** It's your turn (or past it) and you haven't marked the payout received. */
    val collectNow: Boolean,
)

object Circles {
    fun status(c: Circle, payoutReceived: Boolean, today: LocalDate): CircleStatus {
        val days = java.time.temporal.ChronoUnit.DAYS.between(today, c.payoutDate).toInt()
        return CircleStatus(
            installmentsLeft = c.remainingCount,
            nextDue = c.nextDue,
            payout = c.payout,
            payoutDate = c.payoutDate,
            payoutReceived = payoutReceived,
            daysToTurn = days,
            finished = c.remainingCount == 0 && payoutReceived,
            collectNow = !payoutReceived && days <= 0,
        )
    }
}
