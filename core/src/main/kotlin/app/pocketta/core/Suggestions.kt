package app.pocketta.core

import kotlin.math.abs

/** One everyday expense, for spotting things that repeat. */
data class Obs(val epochDay: Long, val amount: Double, val note: String, val categoryId: Long?)

/** A bill or reserve the person already has, so the same thing is not suggested twice. */
data class KnownItem(val name: String, val categoryId: Long?, val amount: Double)

data class RepeatSuggestion(
    /** BILL: the same amount every month. RESERVE: a few times a year, so money is set apart a little each month. */
    val kind: String,
    val key: String,
    val name: String,
    val amount: Double,
    val count: Int,
    val days: List<Long>,
    val categoryId: Long?,
    /** For a RESERVE: what to set apart each month (average amount over its average gap). */
    val monthly: Double,
    /** For a BILL: the usual day of the month. */
    val dayOfMonth: Int,
)

/**
 * 1.35: spots spending that repeats and only suggests. Nothing is created without a tap, and what is already a bill or a reserve,
 * or was dismissed (unless the amount changed a lot), is never suggested again.
 */
object Recurring {
    const val BILL = "BILL"
    const val RESERVE = "RESERVE"
    const val MIN_TIMES = 3
    private const val SAME_AMOUNT = 0.15
    private const val WINDOW_DAYS = 400L

    fun dismissKey(s: RepeatSuggestion): String = s.key + "|" + Math.round(s.amount)

    private fun median(v: List<Double>): Double { val s = v.sorted(); return if (s.size % 2 == 1) s[s.size / 2] else (s[s.size / 2 - 1] + s[s.size / 2]) / 2 }

    private fun sameName(a: String, b: String): Boolean {
        val x = TextKey.normalize(a); val y = TextKey.normalize(b)
        if (x.isBlank() || y.isBlank()) return false
        return x == y || (x.length >= 4 && y.contains(x)) || (y.length >= 4 && x.contains(y))
    }

    private fun dismissed(s: RepeatSuggestion, set: Set<String>): Boolean = set.any {
        val i = it.lastIndexOf('|')
        if (i < 0) return@any false
        val amt = it.substring(i + 1).toDoubleOrNull() ?: return@any false
        it.substring(0, i) == s.key && abs(s.amount - amt) <= 0.5 * amt
    }

    fun detect(obs: List<Obs>, bills: List<KnownItem>, reserves: List<KnownItem>, dismissed: Set<String>, today: Long): List<RepeatSuggestion> {
        val out = ArrayList<RepeatSuggestion>()
        val groups = obs.filter { it.amount > 0 && it.epochDay <= today && it.epochDay >= today - WINDOW_DAYS && TextKey.normalize(it.note).length >= 2 }
            .groupBy { TextKey.normalize(it.note) }
        for ((key, rows0) in groups) {
            val med0 = median(rows0.map { it.amount })
            val rows = rows0.filter { abs(it.amount - med0) <= SAME_AMOUNT * med0 }.sortedBy { it.epochDay }
            // Several records on one day are one appearance.
            val days = rows.map { it.epochDay }.distinct()
            if (days.size < MIN_TIMES) continue
            val amount = median(rows.map { it.amount })
            val cat = rows.groupBy { it.categoryId }.maxByOrNull { it.value.size }?.key
            val name = rows.last().note.trim()
            val gaps = days.zipWithNext { a, b -> (b - a).toInt() }
            val monthly = gaps.all { it in 24..38 } && today - days.last() <= 45
            val seasonal = !monthly && gaps.all { it >= 45 }
            if (!monthly && !seasonal) continue
            val avgGap = gaps.average()
            val s = RepeatSuggestion(
                if (monthly) BILL else RESERVE, key, name, amount, days.size, days, cat,
                if (monthly) amount else amount * 30.44 / avgGap,
                java.time.LocalDate.ofEpochDay(days.last()).dayOfMonth,
            )
            if (dismissed(s, dismissed)) continue
            val haveBill = bills.any { sameName(it.name, name) || (cat != null && it.categoryId == cat && abs(it.amount - amount) <= SAME_AMOUNT * amount) }
            val nameReserve = reserves.any { sameName(it.name, name) }
            val catReserve = cat != null && reserves.any { it.categoryId == cat }
            if (haveBill || nameReserve || (!monthly && catReserve)) continue
            out += s
        }
        return out.sortedByDescending { it.amount * it.count }
    }
}

/** 1.35: a big, unusual expense is offered as "exceptional". The person always decides, and can also mark one by hand. */
object Unusual {
    const val TIMES = 5.0
    const val MIN_AMOUNT = 500.0
    const val MIN_SPEND_DAYS = 7
    private const val WINDOW = 60L

    data class Verdict(val times: Double, val usualDay: Double)

    /**
     * [amount] on [day]. [perDay]: everyday spending by epoch day without this record, without exceptional ones and without bills.
     * Needs [MIN_SPEND_DAYS] days with spending before [day]; the usual day is the same median-based pace the rest of the app uses.
     */
    fun check(amount: Double, day: Long, perDay: Map<Long, Double>): Verdict? {
        if (amount < MIN_AMOUNT) return null
        val before = perDay.filter { it.key < day && it.value > 0 }
        if (before.size < MIN_SPEND_DAYS) return null
        val from = maxOf(before.keys.min(), day - WINDOW)
        val rate = Pace.rate((from until day).map { perDay[it] ?: 0.0 })
        if (rate <= 0) return null
        val times = amount / rate
        return if (times >= TIMES) Verdict(times, rate) else null
    }
}
