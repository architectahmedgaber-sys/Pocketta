package app.pocketta.core

import kotlin.math.abs
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.min

// ---------- Reserved money (1.34): spending you planned by hand ----------

/**
 * Money set apart for something coming, by hand. [categoryId] links it to a category: when you really spend in that category
 * the reserve shrinks by the same amount, so the same money is never counted twice.
 * [gradual] reserves are monthly (spent little by little, every month); the others are used once, from the day they were made.
 */
data class Reserve(
    val id: Long,
    val name: String,
    val amount: Double,
    val categoryId: Long?,
    /** Approximate day (epoch day), or null. A reserve due after this cycle is not taken off yet. */
    val dueDay: Long?,
    val gradual: Boolean,
    val createdDay: Long,
    val done: Boolean = false,
)

/** One real expense, for matching against reserves: [categoryTop] is the category and its parent, so a reserve on "Food" also sees "Delivery". */
data class SpendRow(val epochDay: Long, val categories: Set<Long>, val amount: Double)

object Reserves {
    /** One reserve per line, fields split by a tab: id, name, amount, category, due, gradual (0/1), created, done (0/1). Bad lines are skipped. */
    fun parse(s: String): List<Reserve> = s.split('\n').mapNotNull { line ->
        val p = line.split('\t')
        if (p.size != 8) return@mapNotNull null
        val id = p[0].toLongOrNull() ?: return@mapNotNull null
        val amount = p[2].toDoubleOrNull() ?: return@mapNotNull null
        val created = p[6].toLongOrNull() ?: return@mapNotNull null
        Reserve(id, p[1], amount, p[3].toLongOrNull(), p[4].toLongOrNull(), p[5] == "1", created, p[7] == "1")
    }

    fun format(list: List<Reserve>): String = list.joinToString("\n") {
        listOf(
            it.id, it.name.replace('\t', ' ').replace('\n', ' ').trim(), it.amount, it.categoryId ?: "", it.dueDay ?: "",
            if (it.gradual) "1" else "0", it.createdDay, if (it.done) "1" else "0",
        ).joinToString("\t")
    }

    fun nextId(list: List<Reserve>): Long = (list.maxOfOrNull { it.id } ?: 0L) + 1L

    /** Real spending that already used this reserve: in its category, from its start (monthly ones: from the start of this cycle) up to [today]. */
    fun matched(r: Reserve, rows: List<SpendRow>, cycleStart: Long, today: Long): Double {
        val cat = r.categoryId ?: return 0.0
        val from = if (r.gradual) max(r.createdDay, cycleStart) else r.createdDay
        return rows.filter { it.epochDay in from..today && cat in it.categories }.sumOf { it.amount }
    }

    /** Whether the reserve is taken off the available money in the cycle that ends before [nextCycleStart]. */
    fun counts(r: Reserve, nextCycleStart: Long): Boolean = !r.done && (r.dueDay == null || r.dueDay < nextCycleStart)

    /** What is still kept apart: the reserve minus what was really spent from it. */
    fun remaining(r: Reserve, matched: Double): Double = if (r.done) 0.0 else max(r.amount - matched, 0.0)

    /** Free money = available − reserved. Can be negative: then the plans need more than what is there. */
    fun free(available: Double, reserved: Double): Double = available - reserved
}

// ---------- Pace and "when does the money run out" ----------

object Pace {
    /**
     * A normal day's spending, from the spending of every day so far ([perDay], zeros included), without the exceptional ones.
     * Median based: one big day is capped at three times the usual spending day, so it can't drag the pace up.
     * With fewer than 3 days that had spending the plain average is used.
     */
    fun rate(perDay: List<Double>): Double {
        if (perDay.isEmpty()) return 0.0
        val spendDays = perDay.filter { it > 0 }.sorted()
        if (spendDays.size < 3) return perDay.sum() / perDay.size
        val n = spendDays.size
        val median = if (n % 2 == 1) spendDays[n / 2] else (spendDays[n / 2 - 1] + spendDays[n / 2]) / 2
        val cap = 3 * median
        return perDay.sumOf { min(it, cap) } / perDay.size
    }

    /** Needs this many days with data before a prediction is made. */
    const val MIN_DAYS = 3

    /**
     * Days from today until the money runs out, or null when it lasts to the end of the cycle (or nothing to say yet).
     * [pot]: available money minus what is kept for single planned spending.
     */
    fun runOutIn(pot: Double, rate: Double, daysLeft: Int, dayIndex: Int): Int? =
        if (dayIndex < MIN_DAYS) null else Forecast.runOutIn(pot, rate, daysLeft)
}

// ---------- Three layers of spending ----------

enum class Tier { FIXED, ESSENTIAL, OPTIONAL }

object Tiers {
    private val essentialTop = setOf("Transport", "Home", "Bills", "Health", "Education", "Family")
    private val essentialLeaf = setOf("Groceries")
    private val optionalLeaf = setOf("Eating out", "Delivery", "Coffee")

    /** Where a category sits when nothing was chosen: by its own name first, then by its parent's. Unknown ones are optional. */
    fun defaultFor(name: String, parentName: String?): Tier = when {
        name in optionalLeaf -> Tier.OPTIONAL
        name in essentialLeaf || name in essentialTop -> Tier.ESSENTIAL
        parentName != null && parentName in essentialTop -> Tier.ESSENTIAL
        else -> Tier.OPTIONAL
    }

    /** Bills, installments, circle shares and loan payments are always the fixed layer. */
    fun isFixedSource(source: String): Boolean = source == "BILL" || source == "INSTALLMENT" || source == "CIRCLE" || source == "LOAN"

    fun parse(s: String): Map<Long, Tier> = s.split(';').mapNotNull {
        val p = it.split('=')
        val id = p.getOrNull(0)?.trim()?.toLongOrNull()
        val t = p.getOrNull(1)?.trim()?.let { v -> runCatching { Tier.valueOf(v) }.getOrNull() }
        if (p.size == 2 && id != null && t != null && t != Tier.FIXED) id to t else null
    }.toMap()

    fun format(m: Map<Long, Tier>): String = m.entries.sortedBy { it.key }.joinToString(";") { "${it.key}=${it.value.name}" }
}

data class TierItem(val name: String, val amount: Double)

data class TierSummary(val tier: Tier, val total: Double, val items: List<TierItem>)

// ---------- Gentle alerts ----------

object AlertGate {
    /**
     * A gentle alert shows once: it is first shown on the first day its reason is true, stays for that day and the next, and is gone for the cycle.
     * Closing it hides it for the rest of the cycle. [state] is "cycleStart|firstDay|closed". Returns the new state and whether to show it now.
     */
    fun check(state: String, cycleStart: Long, today: Long, reason: Boolean): Pair<String, Boolean> {
        val p = state.split('|')
        val sameCycle = p.getOrNull(0)?.toLongOrNull() == cycleStart
        val first = if (sameCycle) p.getOrNull(1)?.toLongOrNull() else null
        val closed = sameCycle && p.getOrNull(2) == "1"
        if (closed) return state to false
        if (first != null) return state to (today - first <= 1)
        if (!reason) return state to false
        return "$cycleStart|$today|0" to true
    }

    fun close(state: String, cycleStart: Long, today: Long): String {
        val p = state.split('|')
        val first = if (p.getOrNull(0)?.toLongOrNull() == cycleStart) p.getOrNull(1)?.toLongOrNull() else null
        return "$cycleStart|${first ?: today}|1"
    }
}

data class PaceAlert(val percent: Int, val days: Int, val spent: Double, val total: Double)

object Alerts {
    /**
     * Spending on everyday things ran ahead of the calendar early in the month: [spent] of [total] (the whole month's everyday money)
     * is gone by [dayIndex]. Needs at least 3 days, only in the first half of the month, 30% or more spent and 15 points ahead of the calendar.
     */
    fun pace(dayIndex: Int, cycleLength: Int, spent: Double, total: Double): PaceAlert? {
        if (total <= 0 || dayIndex < 3 || cycleLength <= 0 || dayIndex > cycleLength / 2) return null
        val frac = spent / total
        val elapsed = dayIndex.toDouble() / cycleLength
        if (frac < 0.30 || frac - elapsed < 0.15) return null
        return PaceAlert(Math.round(frac * 100).toInt(), dayIndex, spent, total)
    }
}

data class LeakGroup(val name: String, val count: Int, val total: Double)

data class Leak(
    val groups: List<LeakGroup>,
    val total: Double,
    val count: Int,
    val versusName: String,
    val versusAmount: Double,
    /** What cutting a fifth of it would save in a month. */
    val saveAt20: Double,
)

object Leaks {
    /** An expense this small (or smaller) counts as a small one: 0.8% of the month's money, at least 40. */
    fun smallLimit(budget: Double): Double = if (budget > 0) max(budget * 0.008, 40.0) else 100.0

    const val MIN_GROUP_COUNT = 5
    const val MIN_TOTAL_COUNT = 8

    /**
     * Small repeated spending that adds up close to a big commitment. [groups] are the small optional expenses by category (this cycle),
     * [commitments] the monthly amount of each big item. Null when nothing is close (between 60% and 160% of one item).
     */
    fun detect(groups: List<LeakGroup>, commitments: List<Pair<String, Double>>): Leak? {
        val top = groups.filter { it.count >= MIN_GROUP_COUNT && it.total > 0 }.sortedByDescending { it.total }.take(2)
        val count = top.sumOf { it.count }
        if (top.isEmpty() || count < MIN_TOTAL_COUNT) return null
        val total = top.sumOf { it.total }
        val near = commitments.filter { it.second > 0 && total / it.second in 0.6..1.6 }.minByOrNull { abs(ln(total / it.second)) } ?: return null
        return Leak(top, total, count, near.first, near.second, total * 0.2)
    }
}

// ---------- Decision simulator ----------

object Decision {
    enum class Mode { ONCE, SPLIT, SHARE }
    enum class Verdict { GOOD, TIGHT, NO }

    /** [remaining]: what the plan leaves in that month (income − commitments − living) before and after. */
    data class Month(val ym: Int, val before: Double, val after: Double)

    data class Result(
        val monthly: Double,
        /** Months the payment runs, counting this one. */
        val months: Int,
        val availableAfter: Double,
        val freeAfter: Double,
        val total: Double,
        val ahead: List<Month>,
        val verdict: Verdict,
    )

    /**
     * What a purchase or a new monthly payment does. ONCE: [amount] now. SPLIT: [amount] split over [months] (first part this month).
     * SHARE: [amount] every month for [months] months (a new gam'eya share). [aheadRemaining] is what the plan leaves in each following month, as (month, remaining).
     * Only the months really paid are listed. Nothing here is saved.
     */
    fun simulate(mode: Mode, amount: Double, months: Int, available: Double, free: Double, aheadRemaining: List<Pair<Int, Double>>): Result {
        val n = if (mode == Mode.ONCE) 1 else months.coerceIn(1, 60)
        val monthly = if (mode == Mode.SPLIT) amount / n else amount
        val total = monthly * n
        val ahead = aheadRemaining.take(max(n - 1, 0)).map { Month(it.first, it.second, it.second - monthly) }
        val availableAfter = available - monthly
        val freeAfter = free - monthly
        val verdict = when {
            availableAfter < 0 || ahead.any { it.after < 0 && it.before >= 0 } -> Verdict.NO
            freeAfter < 0 || ahead.any { it.after < 0 } -> Verdict.TIGHT
            else -> Verdict.GOOD
        }
        return Result(monthly, n, availableAfter, freeAfter, total, ahead, verdict)
    }
}

// ---------- Buying power of what you spent ----------

/** The dollar rate and the 21k gold price, in the main currency, on one day. A missing price is 0. */
data class PriceSnap(val day: Long, val usd: Double, val gold: Double)

object Power {
    fun parse(s: String): List<PriceSnap> = s.split(';').mapNotNull {
        val p = it.split(',')
        if (p.size != 3) return@mapNotNull null
        PriceSnap(p[0].toLongOrNull() ?: return@mapNotNull null, p[1].toDoubleOrNull() ?: 0.0, p[2].toDoubleOrNull() ?: 0.0)
    }

    fun format(l: List<PriceSnap>): String = l.joinToString(";") { "${it.day},${it.usd},${it.gold}" }

    /** Keeps one price per day (the newest wins) and the last 400 days. */
    fun add(log: List<PriceSnap>, snap: PriceSnap): List<PriceSnap> =
        (log.filter { it.day != snap.day } + snap).sortedBy { it.day }.takeLast(400)

    /** The saved price closest to the middle of [from, to], or null when none was saved in that time. */
    fun priceIn(log: List<PriceSnap>, from: Long, to: Long): PriceSnap? {
        val mid = (from + to) / 2.0
        return log.filter { it.day in from..to }.minByOrNull { abs(it.day - mid) }
    }

    /**
     * Change of what was spent, measured in the main currency, in dollars and in gold. Null parts mean "not available":
     * no spending before, or a price that was not saved. [now] and [before] are the prices of the two periods.
     */
    data class Change(val money: Double, val dollars: Double?, val gold: Double?)

    fun change(spentNow: Double, spentBefore: Double, now: PriceSnap?, before: PriceSnap?): Change? {
        if (spentBefore <= 0) return null
        val money = spentNow / spentBefore - 1
        fun via(a: Double?, b: Double?): Double? = if (a != null && b != null && a > 0 && b > 0) (spentNow / a) / (spentBefore / b) - 1 else null
        return Change(money, via(now?.usd, before?.usd), via(now?.gold, before?.gold))
    }
}

// ---------- Which days of the week the spending happens (information only, no limit) ----------

object Weekdays {
    /** Weekday of an epoch day: 0 = Monday … 6 = Sunday. */
    fun of(epochDay: Long): Int = Math.floorMod(epochDay + 3, 7L).toInt()

    /** Needs at least four weeks since the first spending and ten days with spending, so one odd week says nothing. */
    const val MIN_SPAN_DAYS = 28
    const val MIN_SPEND_DAYS = 10

    data class Result(
        /** Total spent on each weekday (0 = Monday), and the share of all of it. */
        val totals: List<Double>,
        val shares: List<Double>,
        /** The weekday with the biggest share, then the next one. */
        val top: Int,
        val second: Int,
    )

    /** [perDay]: everyday spending by epoch day (no exceptional, no fixed payments). Null while there isn't enough data yet. */
    fun distribution(perDay: Map<Long, Double>, today: Long): Result? {
        val days = perDay.filter { it.value > 0 && it.key <= today }
        if (days.size < MIN_SPEND_DAYS) return null
        if (today - days.keys.min() < MIN_SPAN_DAYS) return null
        val totals = MutableList(7) { 0.0 }
        for ((d, v) in days) totals[of(d)] += v
        val sum = totals.sum()
        if (sum <= 0) return null
        val order = totals.indices.sortedByDescending { totals[it] }
        return Result(totals, totals.map { it / sum }, order[0], order[1])
    }
}
