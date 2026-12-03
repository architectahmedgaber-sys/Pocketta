package app.pocketta.core

import kotlin.math.abs

/**
 * 1.35: matching a wallet with the real balance. Local only. A match or a fix is written down here with its day;
 * it never counts as spending or income.
 */
data class ReconcileEntry(
    val day: Long,
    val walletId: Long,
    /** MATCH: it already matched. ADJUST: the balance was corrected by [amount]. ADD: matched after adding a missing record. */
    val kind: String,
    /** Signed change made to the balance (0 for MATCH and ADD). */
    val amount: Double,
    val note: String = "",
)

object Reconcile {
    const val MATCH = "MATCH"
    const val ADJUST = "ADJUST"
    const val ADD = "ADD"

    /** Real balance minus the app's balance: negative means the app shows more than there is. */
    fun diff(actual: Double, app: Double): Double = actual - app

    fun isMatched(diff: Double): Boolean = abs(diff) < 0.005

    fun parse(s: String): List<ReconcileEntry> = s.split('\n').mapNotNull { line ->
        val p = line.split('\t')
        if (p.size != 5) return@mapNotNull null
        ReconcileEntry(
            p[0].toLongOrNull() ?: return@mapNotNull null, p[1].toLongOrNull() ?: return@mapNotNull null,
            p[2], p[3].toDoubleOrNull() ?: return@mapNotNull null, p[4],
        )
    }

    fun format(list: List<ReconcileEntry>): String = list.joinToString("\n") {
        listOf(it.day, it.walletId, it.kind, it.amount, it.note.replace('\t', ' ').replace('\n', ' ').trim()).joinToString("\t")
    }

    fun add(list: List<ReconcileEntry>, e: ReconcileEntry, max: Int = 200): List<ReconcileEntry> = (list + e).takeLast(max)

    /** The day this wallet was last matched or fixed, or null when it never was. */
    fun lastDay(list: List<ReconcileEntry>, walletId: Long): Long? = list.filter { it.walletId == walletId }.maxOfOrNull { it.day }

    /** Records to tick against the bank list: those from the last match day (included) until today, newest first. Without a last match, the last [fallbackDays] days. */
    fun <T> since(items: List<T>, lastDay: Long?, today: Long, dayOf: (T) -> Long, fallbackDays: Int = 30, limit: Int = 60): List<T> {
        val from = lastDay ?: (today - fallbackDays)
        return items.filter { dayOf(it) in from..today }.sortedByDescending { dayOf(it) }.take(limit)
    }

    /** What the add-missing sheet starts with: an expense when the app shows more than there is, income when it shows less. */
    fun suggestedType(diff: Double): String = if (diff < 0) "EXPENSE" else "INCOME"
}
