package app.pocketta.core

import java.time.LocalDate

/**
 * 1.43 "Start over" with choices: each box says what to wipe (true) or keep (false).
 * Categories and wallets are never wiped here (bills and installments point at them); with [txns] wiped the wallet's starting balance goes back to zero.
 */
object FreshStart {
    data class Options(
        /** Spending, income and every old balance (starting balance, corrections, month-end notes). */
        val txns: Boolean = true,
        /** Goals. */
        val goals: Boolean = true,
        val piggy: Boolean = true,
        val gold: Boolean = true,
        /** Money reserved by hand. */
        val reserves: Boolean = true,
        /** Monthly limits set on categories (the categories stay). */
        val limits: Boolean = false,
        /** Saved wealth history and gold/price history. */
        val history: Boolean = true,
        val installments: Boolean = false,
        val bills: Boolean = false,
        val circles: Boolean = false,
        val loans: Boolean = false,
        /** Salary, raises, savings per month, living cost and household money. */
        val salary: Boolean = false,
        /** Miqrish notes and chat. */
        val notes: Boolean = false,
    ) {
        val anything: Boolean get() = txns || goals || piggy || gold || reserves || limits || history || installments || bills || circles || loans || salary || notes
    }

    /** The usual choice: wipe spending and old balances, keep installments, bills, gam'eya, loans and salary. */
    val KEEP_COMMITMENTS = Options()

    /** What the typed balance means for this month's payments (see Repo.finishFreshStart). */
    const val UNPAID = 0
    const val PAID_NOW = 1
    const val PAID_FROM_START = 2

    val TXN_KEYS = listOf(
        "reconciles", "carries", "monthEndDone", "wealthHistory", "paceAlert", "leakAlert", "limitAlerted", "riseAlerted",
        "repeatDismissed", "exceptionalDismissed", "smsSeen", "piggyAutoDone", "salaryHeld",
    )
    val GOAL_KEYS = listOf("goalName", "goalAmount", "goalSaved", "goals")
    val PIGGY_KEYS = listOf("piggy", "piggyTarget", "piggyAuto", "piggyAutoPct", "piggyAutoDone")
    val GOLD_KEYS = listOf("goldBuys")
    val RESERVE_KEYS = listOf("reserves")
    val HISTORY_KEYS = listOf("wealthHistory", "priceLog")
    val SALARY_KEYS = listOf("salary", "salaryDay", "salaryWallet", "salarySteps", "savingsPerMonth", "livingBase", "livingOverrides", "household")

    /** Setting keys that go back to their default for these options. */
    fun settingKeys(o: Options): Set<String> = buildSet {
        if (o.txns) addAll(TXN_KEYS)
        if (o.goals) addAll(GOAL_KEYS)
        if (o.piggy) addAll(PIGGY_KEYS)
        if (o.gold) addAll(GOLD_KEYS)
        if (o.reserves) addAll(RESERVE_KEYS)
        if (o.history) addAll(HISTORY_KEYS)
        if (o.salary) addAll(SALARY_KEYS)
    }

    /**
     * After a fresh start the person may say this month's installments are not paid yet. [paid] goes back while the last paid
     * due date ([dueOf] of paid - 1) falls on or after [cycleStart], so earlier months stay paid.
     */
    fun unpaidThisMonth(paid: Int, cycleStart: LocalDate, dueOf: (Int) -> LocalDate): Int {
        var p = paid
        while (p > 0 && !dueOf(p - 1).isBefore(cycleStart)) p--
        return p
    }

    /** A monthly bill already paid this month has its next due date in a later month: the due date it had before, or null when nothing was paid this month. */
    fun unpaidBillDue(nextDue: LocalDate, anchorDay: Int, cycleStart: LocalDate, nextStart: LocalDate): LocalDate? {
        val m = nextDue.minusMonths(1).withDayOfMonth(1)
        val prev = m.withDayOfMonth(anchorDay.coerceIn(1, m.lengthOfMonth()))
        return if (!prev.isBefore(cycleStart) && prev.isBefore(nextStart) && !nextDue.isBefore(nextStart)) prev else null
    }
}
