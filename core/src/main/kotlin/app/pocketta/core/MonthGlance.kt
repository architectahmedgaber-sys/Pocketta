package app.pocketta.core

/** Money of one kind in a month: what came in already and what is still expected. */
data class GlanceLine(val received: Double, val expected: Double) {
    val total: Double get() = received + expected
}

/**
 * The month on one card: salary, gam'eya and other income, then commitments, living cost, and what is left.
 * Only adds up what the app already knows; it never changes a balance.
 */
data class MonthGlance(
    val salary: GlanceLine,
    val gameya: GlanceLine,
    val external: GlanceLine,
    val commitments: Double,
    val commitmentsLeft: Double,
    /** Everyday (not commitment) spending so far. */
    val livingSpent: Double,
    /** The living cost number set in Month plan (0 = not set). */
    val livingBudget: Double,
    /** Money left from before this month (after the piggy bank). Only known for the current month; 0 otherwise. */
    val carry: Double = 0.0,
) {
    /** Everything coming in this month, including what was left from the last one. */
    val income: Double get() = carry + salary.total + gameya.total + external.total
    /** What the month counts for living: the set number, or what was really spent if that is more. */
    val livingCounted: Double get() = maxOf(livingSpent, livingBudget)
    /** Income minus commitments minus living: what is kept at the end of the month, counting that you stay inside the living number. */
    val left: Double get() = income - commitments - livingCounted
    /** What this month alone adds, without what was left from before. */
    val monthOnly: Double get() = left - carry
    /** Living cost still allowed after what was already spent (never negative). */
    val livingRoom: Double get() = (livingBudget - livingSpent).coerceAtLeast(0.0)
    val livingLevel: Budget.Level get() = Budget.level(livingSpent, livingBudget)
}

object Glance {
    /** Sub text of the gam'eya payout rows, received or expected. */
    const val GAMEYA = "Gam'eya payout"

    /**
     * Builds the card from the month's commitment rows ([items], from the Commitments list) plus [otherIncome] already received
     * (any income that is not salary, gam'eya or taken out of the piggy bank).
     */
    fun build(items: List<CItem>, otherIncome: Double, livingSpent: Double, livingBudget: Double, carry: Double = 0.0): MonthGlance {
        var salaryIn = 0.0; var salaryOut = 0.0
        var gamIn = 0.0; var gamOut = 0.0
        var extOut = 0.0
        for (i in items) {
            if (!i.incoming) continue
            val gam = i.sub.startsWith(GAMEYA)
            when {
                gam -> if (i.paid) gamIn += i.amount else gamOut += i.amount
                i.kind == CKind.INCOME -> if (i.paid) salaryIn += i.amount else salaryOut += i.amount
                i.kind == CKind.LOAN && !i.paid -> extOut += i.amount
            }
        }
        val commits = items.filter { !it.incoming }
        return MonthGlance(
            salary = GlanceLine(salaryIn, salaryOut), gameya = GlanceLine(gamIn, gamOut),
            external = GlanceLine(otherIncome, extOut),
            commitments = commits.sumOf { it.amount }, commitmentsLeft = commits.filter { !it.paid }.sumOf { it.amount },
            livingSpent = livingSpent, livingBudget = livingBudget, carry = carry.coerceAtLeast(0.0),
        )
    }
}
