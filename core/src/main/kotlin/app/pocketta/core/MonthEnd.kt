package app.pocketta.core

/**
 * End of the month: what to do with the money that is left. It carries on to the next month by itself; the only choice is how much
 * of it to move to the piggy bank (all, none, a fixed amount, or a percent).
 * The old per-month list "cycleStartEpochDay=amount;..." is still read so old data is not lost, but it no longer changes the budget.
 */
object MonthEnd {
    const val ASK = "ASK"
    const val PIGGY = "PIGGY"
    const val CARRY = "CARRY"
    /** Always move a fixed amount (or all that is left if it is less). */
    const val FIXED = "FIXED"
    /** Always move a percent of what is left. */
    const val PCT = "PCT"

    fun parse(s: String): Map<Long, Double> = s.split(';').mapNotNull {
        val p = it.split('=')
        val d = p.getOrNull(0)?.toLongOrNull()
        val v = p.getOrNull(1)?.toDoubleOrNull()
        if (p.size == 2 && d != null && v != null && v != 0.0) d to v else null
    }.toMap()

    fun format(m: Map<Long, Double>): String = m.entries.sortedBy { it.key }.joinToString(";") { "${it.key}=${Math.round(it.value * 100) / 100.0}" }

    fun carryIn(s: String, cycleStartEpoch: Long): Double = parse(s)[cycleStartEpoch] ?: 0.0

    fun withCarry(s: String, cycleStartEpoch: Long, amount: Double): String =
        format(parse(s).toMutableMap().also { if (amount > 0) it[cycleStartEpoch] = amount else it.remove(cycleStartEpoch) })

    /** The mode is one of the known words; anything else means ask. */
    fun mode(s: String): String = if (s == PIGGY || s == CARRY || s == FIXED || s == PCT) s else ASK

    /**
     * How much goes to the piggy bank at the end of the month. What is left always carries on to the next month by itself
     * (Available starts from the real balance), so only the part that moves is recorded, once. PIGGY moves all of it, CARRY none.
     */
    fun piggyAmount(mode: String, value: Double, left: Double): Double {
        if (!(left > 0)) return 0.0
        val raw = when (mode) {
            PIGGY -> left
            FIXED -> minOf(maxOf(value, 0.0), left)
            PCT -> left * value.coerceIn(0.0, 100.0) / 100.0
            else -> 0.0
        }
        return Math.floor(raw * 100) / 100.0
    }
}
