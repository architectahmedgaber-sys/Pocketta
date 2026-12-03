package app.pocketta.core

/**
 * "How was this number worked out?" Two numbers on the app answer different questions:
 * the Available balance is what the budget of this month says is left, "Everything I own" is what the account holds.
 * [bridge] walks from the first to the second with one line for each reason they differ, and whatever is left over
 * is shown as [Bridge.unexplained] so a gap can never hide.
 */
object Explain {
    data class Line(val label: String, val amount: Double)

    data class Bridge(val lines: List<Line>, val unexplained: Double)

    /** Under half a piastre is only floating-point dust. */
    const val EPS = 0.005

    fun bridge(
        available: Double,
        total: Double,
        commitments: Double,
        setAside: Double,
        salaryExpected: Double,
        cashBeforeCycle: Double,
        futureIncome: Double,
        spreadSpent: Double,
        piggy: Double,
        gold: Double,
        carriedIn: Double = 0.0,
    ): Bridge {
        val all = listOf(
            Line("Bills and installments not paid yet", commitments),
            Line("Set aside every month", setAside),
            Line("Salary not received yet", -salaryExpected),
            Line("Money from before this month", cashBeforeCycle),
            // The budget already holds the money carried in from last month, and that money is also inside the cash from before this month: count it once.
            Line("Carried from last month", -carriedIn),
            Line("Income dated after today", -futureIncome),
            Line("Spread bills already paid", -spreadSpent),
            Line("Piggy bank", piggy),
            Line("Gold at today's price", gold),
        )
        val lines = all.filter { kotlin.math.abs(it.amount) >= EPS }
        val rest = total - available - all.sumOf { it.amount }
        return Bridge(lines, if (kotlin.math.abs(rest) < EPS) 0.0 else rest)
    }
}
