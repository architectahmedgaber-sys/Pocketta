package app.pocketta.core

/**
 * The evening nudges from Miqrish. Pure rules, no network: they run on the phone and never call the AI.
 * (The AI only works when the user taps a nudge and sends the question that opens in the chat.)
 */
object Nudges {
    const val NO_LOG = "nolog"
    const val BUDGET = "budget"
    const val UNUSUAL = "unusual"
    val KINDS = listOf(NO_LOG, BUDGET, UNUSUAL)

    /** Nothing was recorded today (no money event of any kind) and the person has been using the app for a while. */
    fun noLog(todayCount: Int, daysUsed: Int): Boolean = todayCount == 0 && daysUsed >= 3

    /** 85% or more of the month's money is gone or set apart (total = budget, left = free money) while at least 5 days are left. */
    fun budgetNearlyGone(flexTotal: Double, flexLeft: Double, daysLeft: Int): Boolean =
        flexTotal > 0 && (flexTotal - flexLeft) / flexTotal >= 0.85 && flexLeft >= 0 && daysLeft >= 5

    /** Today's spending is at least three times the usual day (average of the last 30 days, which needs 10 days with spending). */
    fun unusualDay(today: Double, previousDaily: List<Double>): Boolean {
        val days = previousDaily.filter { it > 0 }
        if (days.size < 10) return false
        val avg = days.sum() / days.size
        return today >= 3 * avg && today - avg >= 50
    }
}
