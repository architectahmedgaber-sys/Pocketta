package app.pocketta.data

import java.time.LocalDate

/** One thing that went into a number (a transaction, a bill, a goal). [date] is null when it has none. */
data class ExItem(
    val title: String,
    val date: LocalDate?,
    val amount: Double,
    val transactionId: Long? = null,
    /** +1 adds to the account, -1 leaves it, 0 is a neutral detail. */
    val direction: Int = 0,
    /** Where to continue for a non-transaction detail (commitments, salary, goals). */
    val destination: String? = null,
)

/** One line of a log. [amount] already carries its sign (+ added, − taken away). */
data class ExLine(val label: String, val amount: Double, val note: String = "", val items: List<ExItem> = emptyList(), val bold: Boolean = false)

/** Everything the "how was this worked out?" screens show. */
data class ExplainView(
    val available: Double,
    val availableLines: List<ExLine>,
    val mine: Double,
    val mineLines: List<ExLine>,
    /** Walk from [available] to [mine]. */
    val bridge: List<ExLine>,
    /** What the bridge could not explain (0 when it adds up). */
    val unexplained: Double,
    /** The income dated after today, so the screen can name them. */
    val futureIncome: List<ExItem>,
    val spreadPaid: List<ExItem>,
) {
    val gap: Double get() = available - mine
}
