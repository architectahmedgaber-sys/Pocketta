package app.pocketta.core

/**
 * End of the month: what to do with the money that is left. Two choices only: into the piggy bank, or on to the next month.
 * "On to the next month" is kept as a list "cycleStartEpochDay=amount;..." and added to that month's budget.
 */
object MonthEnd {
    const val ASK = "ASK"
    const val PIGGY = "PIGGY"
    const val CARRY = "CARRY"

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

    /** The mode is one of the three words; anything else means ask. */
    fun mode(s: String): String = if (s == PIGGY || s == CARRY) s else ASK
}
