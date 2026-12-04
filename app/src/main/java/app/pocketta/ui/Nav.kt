package app.pocketta.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.pocketta.data.TxType

sealed interface Route {
    data object Home : Route
    /** Old name of the Month tab; kept so any old link or shortcut still lands on the right screen. */
    data object Spend : Route
    data object Month : Route
    data object Commit : Route
    data object More : Route
    data class Add(
        val txnId: Long = 0, val type: String = TxType.EXPENSE, val category: Long = 0,
        /** Filled in from a receipt photo or a bank message. */
        val amount: Double = 0.0, val note: String = "", val currency: String = "",
        /** Epoch day to record it on (0 = today). Used when a calendar day is tapped. */
        val day: Long = 0L,
        /** The bank-message card this came from (0 = none): it is cleared once the entry is saved. */
        val smsId: Int = 0,
        /** Wallet to record it on (0 = the usual one). Used when matching a balance. */
        val wallet: Long = 0L,
    ) : Route
    data object Income : Route
    data object Tags : Route
    data class TagDetail(val name: String) : Route
    data object Categories : Route
    data object Currencies : Route
    data object Settings : Route
    data object Plan : Route
    /** 1.34: this month split into fixed, essential and optional, plus which days you spend on and buying power. */
    data object Layers : Route
    data object Wealth : Route
    /** 1.35: everyday spending so far against the same point of earlier months (a range). */
    data object Trajectory : Route
    /** 1.35: match a wallet with the real balance. */
    data object Reconcile : Route
    /** "How was this worked out?": [tab] 0 Available, 1 Everything I own, 2 compare. */
    data class Explain(val tab: Int = 0) : Route
    data object Notifications : Route
    data object Piggy : Route
    data object Goals : Route
    data object MonthPlan : Route
    data object Assistant : Route
    /** One month of one category (categoryId) or one tag: its total, every day and all its spending. */
    data class CategoryMonth(val categoryId: Long = 0, val tag: String = "") : Route
    /** The monthly report of the month shown on the Month screen ([offset] cycles back). */
    data class Report(val offset: Int = 0) : Route
    data object Search : Route
    /** 1.43: Start over with choices. */
    data object FreshStart : Route
}

/** Five equal tabs; Today, Month, Commitments, Miqrish, More. Adding a transaction is the "+ Add" button on Today and Month. */
val tabs = listOf(Route.Home, Route.Month, Route.Commit, Route.Assistant, Route.More)

/** A tiny back stack: one tab at the bottom, screens opened on top of it. */
class Nav {
    var stack by mutableStateOf(listOf<Route>(Route.Home))
        private set

    val current: Route get() = stack.last()
    val canGoBack: Boolean get() = stack.size > 1 || stack.first() != Route.Home

    fun tab(r: Route) { stack = listOf(if (r == Route.Spend) Route.Month else r) }
    fun open(r: Route) { if (r in tabs) { tab(r); return }; stack = if (stack.last() is Route.Add && r is Route.Add) stack.dropLast(1) + r else stack + r }
    fun back() { stack = if (stack.size > 1) stack.dropLast(1) else listOf(Route.Home) }
}
