package app.pocketta.core

/**
 * 1.43 "Start over" with choices: each box says what to wipe (true) or keep (false).
 * Categories and wallets are never wiped here (bills and installments point at them); with [txns] wiped the wallet's starting balance goes back to zero.
 */
object FreshStart {
    data class Options(
        /** Spending, income and every old balance (starting balance, corrections, month-end notes). */
        val txns: Boolean = true,
        /** Goals, piggy bank, gold and money reserved by hand. */
        val goals: Boolean = true,
        val installments: Boolean = false,
        val bills: Boolean = false,
        val circles: Boolean = false,
        val loans: Boolean = false,
        /** Salary, raises, savings per month, living cost and household money. */
        val salary: Boolean = false,
        /** Miqrish notes and chat. */
        val notes: Boolean = false,
    ) {
        val anything: Boolean get() = txns || goals || installments || bills || circles || loans || salary || notes
    }

    /** The usual choice: wipe spending and old balances, keep installments, bills, gam'eya, loans and salary. */
    val KEEP_COMMITMENTS = Options()

    val TXN_KEYS = listOf(
        "reconciles", "carries", "monthEndDone", "wealthHistory", "paceAlert", "leakAlert", "limitAlerted", "riseAlerted",
        "repeatDismissed", "exceptionalDismissed", "smsSeen", "piggyAutoDone",
    )
    val GOAL_KEYS = listOf("goalName", "goalAmount", "goalSaved", "goals", "piggy", "piggyTarget", "piggyAuto", "piggyAutoPct", "goldBuys", "reserves")
    val SALARY_KEYS = listOf("salary", "salaryDay", "salaryWallet", "salarySteps", "savingsPerMonth", "livingBase", "livingOverrides", "household")

    /** Setting keys that go back to their default for these options. */
    fun settingKeys(o: Options): Set<String> = buildSet {
        if (o.txns) addAll(TXN_KEYS)
        if (o.goals) addAll(GOAL_KEYS)
        if (o.salary) addAll(SALARY_KEYS)
    }
}
