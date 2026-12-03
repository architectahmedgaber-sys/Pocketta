package app.pocketta.core

import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

/** One finished month of everyday spending (no exceptional ones, no bills): [perDay] is money by epoch day. */
data class PastCycle(val startDay: Long, val length: Int, val perDay: Map<Long, Double>)

/**
 * 1.35: where this month's everyday spending stands against the same point of earlier months.
 * Spending comes in lumps, so the comparison is a range (not one line) and nothing here is a limit or a daily number.
 * With fewer than [MIN_CYCLES] full months it says so and gives no range and no guess.
 */
object Trajectory {
    const val MIN_CYCLES = 3
    /** With this many months or more the range is the middle 80% (10th to 90th place), so one odd month can't stretch it. */
    const val TRIM_FROM = 6

    enum class Position { BELOW, INSIDE, ABOVE }

    data class Range(val low: Double, val high: Double)

    data class Result(
        val enough: Boolean,
        /** Full months that could be used, and how many are needed. */
        val fullCycles: Int,
        val needed: Int,
        val dayIndex: Int,
        /** Everyday spending from the start of the month to today. */
        val spent: Double,
        /** Same point of earlier months (null when there is not enough history). */
        val now: Range?,
        val position: Position?,
        /** For the chart: range for each day 1..cycleLength (null when not enough), the most recent full month, and this month so far. */
        val band: List<Range>?,
        val lastCycle: List<Double>?,
        val thisCycle: List<Double>,
        /** What earlier months spent from this point to their end, and so the likely total for the month (spent + that). */
        val further: Range?,
        val endTotal: Range?,
    )

    /** A month counts as full when it is over, and the first record is not later than 3 days after it began. */
    fun isFull(c: PastCycle, firstRecordDay: Long?, today: Long): Boolean =
        firstRecordDay != null && c.startDay + c.length <= today && firstRecordDay <= c.startDay + 3

    /** Running total of everyday spending for every day of the month: index 0 is day 1. [upTo] stops the line (days after it are not filled). */
    fun cumulative(startDay: Long, length: Int, perDay: Map<Long, Double>, upTo: Long = Long.MAX_VALUE): List<Double> {
        var sum = 0.0
        val out = ArrayList<Double>(length)
        for (i in 0 until length) {
            val d = startDay + i
            if (d > upTo) break
            sum += perDay[d] ?: 0.0
            out += sum
        }
        return out
    }

    private fun at(cum: List<Double>, dayIndex: Int): Double = if (cum.isEmpty()) 0.0 else cum[(dayIndex.coerceAtLeast(1) - 1).coerceAtMost(cum.size - 1)]

    private fun percentile(sorted: List<Double>, q: Double): Double {
        if (sorted.size == 1) return sorted[0]
        val pos = q * (sorted.size - 1)
        val lo = floor(pos).toInt()
        val hi = min(lo + 1, sorted.size - 1)
        return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo)
    }

    /** Lowest and highest, or (6 months or more) the 10th and 90th place. */
    fun range(values: List<Double>): Range {
        val s = values.sorted()
        return if (s.size >= TRIM_FROM) Range(percentile(s, 0.10), percentile(s, 0.90)) else Range(s.first(), s.last())
    }

    /**
     * [thisPerDay]: everyday spending of the current month by epoch day. [past]: earlier months that [isFull] already passed, oldest first.
     * Money already spent is never changed here: the range only describes the usual path.
     */
    fun compute(cycleStart: Long, cycleLength: Int, today: Long, thisPerDay: Map<Long, Double>, past: List<PastCycle>): Result {
        val dayIndex = (today - cycleStart + 1).toInt().coerceIn(1, max(cycleLength, 1))
        val mine = cumulative(cycleStart, cycleLength, thisPerDay, today)
        val spent = mine.lastOrNull() ?: 0.0
        val cums = past.map { cumulative(it.startDay, it.length, it.perDay) }
        val last = cums.lastOrNull()
        if (past.size < MIN_CYCLES) {
            return Result(false, past.size, MIN_CYCLES, dayIndex, spent, null, null, null, last, mine, null, null)
        }
        val now = range(cums.map { at(it, dayIndex) })
        val position = when {
            spent < now.low - 0.005 -> Position.BELOW
            spent > now.high + 0.005 -> Position.ABOVE
            else -> Position.INSIDE
        }
        val band = (1..cycleLength).map { d -> range(cums.map { at(it, d) }) }
        val remaining = cums.map { (it.lastOrNull() ?: 0.0) - at(it, dayIndex) }
        val further = range(remaining.map { max(it, 0.0) })
        return Result(true, past.size, MIN_CYCLES, dayIndex, spent, now, position, band, last, mine, further, Range(spent + further.low, spent + further.high))
    }
}
