package app.pocketta.data

import android.content.Context
import android.net.Uri
import androidx.room.withTransaction
import app.pocketta.core.Budget
import app.pocketta.core.FreshStart
import app.pocketta.core.Reconcile
import app.pocketta.core.Unusual
import app.pocketta.core.Recurring
import app.pocketta.core.Obs
import app.pocketta.core.RepeatSuggestion
import app.pocketta.core.ReconcileEntry
import app.pocketta.core.PastCycle
import app.pocketta.core.KnownItem
import app.pocketta.core.Trajectory
import app.pocketta.core.Explain
import app.pocketta.core.FavEntry
import app.pocketta.core.Favourite
import app.pocketta.core.Favourites
import app.pocketta.core.SmartDefaults
import app.pocketta.core.SmsCard
import app.pocketta.core.SmsCards
import app.pocketta.core.TextKey
import app.pocketta.core.Money
import app.pocketta.core.BudgetInput
import app.pocketta.core.BudgetResult
import app.pocketta.core.Circle
import app.pocketta.ui.Emoji
import app.pocketta.core.Cycle
import app.pocketta.core.MonthEnd
import app.pocketta.core.CycleMath
import app.pocketta.core.Frequency
import app.pocketta.core.LimitAlerts
import app.pocketta.core.LimitLevels
import app.pocketta.core.MonthReport
import app.pocketta.core.CsvExport
import app.pocketta.ui.categoryLabel as csvCategoryLabel
import app.pocketta.core.InstallmentPlan
import app.pocketta.core.Gold
import app.pocketta.core.GoldBuy
import app.pocketta.core.GoalList
import app.pocketta.core.Piggy
import app.pocketta.core.SavingsGoal
import app.pocketta.core.Planning
import app.pocketta.core.PlanInput
import app.pocketta.core.PlanBill
import app.pocketta.core.PlanInstallment
import app.pocketta.core.PlanCircle
import app.pocketta.core.Instalment
import app.pocketta.core.LoanSchedule
import app.pocketta.core.PlanLoan
import app.pocketta.core.PlanMonth
import app.pocketta.core.MonthPlanner
import app.pocketta.core.Ym
import app.pocketta.core.MonthValues
import app.pocketta.core.WealthLog
import app.pocketta.core.WealthPoint
import app.pocketta.core.Recurrence
import app.pocketta.core.Streak
import app.pocketta.core.AlertGate
import app.pocketta.core.Alerts
import app.pocketta.core.Leak
import app.pocketta.core.LeakGroup
import app.pocketta.core.Leaks
import app.pocketta.core.Pace
import app.pocketta.core.PaceAlert
import app.pocketta.core.Power
import app.pocketta.core.PriceSnap
import app.pocketta.core.Reserve
import app.pocketta.core.Reserves
import app.pocketta.core.SpendRow
import app.pocketta.core.Tier
import app.pocketta.core.TierItem
import app.pocketta.core.TierSummary
import app.pocketta.core.Tiers
import app.pocketta.core.Weekdays
import app.pocketta.core.StreakResult
import app.pocketta.widget.Widgets
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.time.LocalDate
import java.time.YearMonth

/** Something due soon: a bill, an installment, a circle share or a loan. */
data class Upcoming(
    val kind: String,
    val id: Long,
    val title: String,
    val subtitle: String,
    val amount: Double,
    val due: LocalDate,
    /** Money coming back to me (a loan I gave). */
    val incoming: Boolean = false,
    /** A quarterly/yearly bill that is already set aside every month. */
    val spread: Boolean = false,
)

data class HomeState(
    val prefs: Prefs,
    val cycle: Cycle,
    val today: LocalDate,
    val budget: BudgetResult,
    val days: List<Pair<LocalDate, Double>>,
    /** A usual spending day (median based, no exceptional spending). Only used to show which days were light or heavy; never a limit. */
    val dayReference: Double,
    val upcoming: List<Upcoming>,
    val setAside: Double,
    val income: Double,
    val salaryExpected: Double,
    val streak: StreakResult? = null,
    /** 1.34: money kept apart by hand, what is free after it, and the plan lines behind it. */
    val reserved: Double = 0.0,
    val free: Double = 0.0,
    val reserves: List<ReserveView> = emptyList(),
    /** What is left of the monthly household shopping amount (it counts inside [reserved]). */
    val householdLeft: Double = 0.0,
    /** A normal day's spending (median based, without the exceptional ones) and when it runs the money out (days from today, null = it lasts). */
    val usualDay: Double = 0.0,
    val runOutDays: Int? = null,
    val predictionReady: Boolean = false,
    val paceAlert: app.pocketta.core.PaceAlert? = null,
    val leak: app.pocketta.core.Leak? = null,
)

/** 1.35: the spending path. [pins] are the days (1-based) of exceptional spending this month; [lastSamePoint] is the previous full month at the same day. */
data class TrajectoryView(
    val result: app.pocketta.core.Trajectory.Result, val cycleStart: Long, val cycleLength: Int,
    val exceptional: Double, val pins: List<Int>, val lastSamePoint: Double?, val left: Double,
)

/** A reserve with what was already really spent from it. */
data class ReserveView(val reserve: app.pocketta.core.Reserve, val matched: Double, val remaining: Double, val categoryName: String?)

/** One line of the spending layers: a category (or a kind of fixed payment) and what was spent in it. [catId] is null for fixed payments. */
data class LayerItem(val catId: Long?, val name: String, val amount: Double, val tier: app.pocketta.core.Tier)

data class Layers(val total: Double, val tiers: List<app.pocketta.core.TierSummary>, val items: List<LayerItem>)

/** This month so far against last month's same days, in money, dollars and gold. [change] is null when last month has no spending to compare with. */
data class PowerView(val change: app.pocketta.core.Power.Change?, val spentNow: Double, val spentBefore: Double, val days: Int)

/** One top-level category: spent so far this cycle and the usual per month (average of the last 3 cycles that had spending, 0 if none). */
data class CatStat(val name: String, val spentSoFar: Double, val usual: Double) {
    /** Best guess of what the category costs in a normal month. */
    fun monthly(dayIndex: Int, cycleLength: Int): Double =
        if (usual > 0) usual else if (dayIndex > 0) spentSoFar / dayIndex * cycleLength else spentSoFar
}

data class PlanData(
    val home: HomeState,
    val categories: List<CatStat>,
    val everydaySpent: Double,
    val dayIndex: Int,
    /** Bills and subscriptions still to come this cycle that could wait a month. */
    val postponable: List<Planning.Postponable>,
) {
    val emergency: Planning.Emergency?
        get() = Planning.emergency(
            home.today, home.cycle, home.budget, everydaySpent, dayIndex, postponable,
            categories.map { Planning.CategorySpend(it.name, it.spentSoFar) },
        )
    val rises: List<Planning.Rise>
        get() = Planning.priceRises(
            categories.map { Planning.CategoryTrend(it.name, it.spentSoFar, it.usual) }, dayIndex, home.cycle.lengthDays,
        )
}

data class WealthView(
    val cash: Double,
    val gold: Double,
    val total: Double,
    val dollars: Double?,
    /** Gold-equivalent grams (21k) of the total, null when the gold price isn't known. */
    val goldGrams: Double?,
    val history: List<WealthPoint>,
    /** This month's salary when its day hasn't posted it yet; not part of the total. */
    val salaryComing: Double = 0.0,
    /** Money moved into the piggy bank (it is still yours, so it counts in the total). */
    val piggyHeld: Double = 0.0,
)

/** A repeated expense (same note and amount) offered as a one-tap button. */
data class Suggestion(val note: String, val amount: Double)

/** The last 7 days against the 7 before, for the weekly card. */
data class WeekData(val spent: Double, val previous: Double, val topCategory: String?, val daysUnder: Int, val topAmount: Double = 0.0)

/** One group of payments that can be marked paid together (a provider, credit cards, gam'eya, bills). */
data class PayItem(val kind: String, val id: Long, val name: String, val n: Int, val amount: Double, val each: Double? = null)
data class PayGroup(val key: String, val title: String, val items: List<PayItem>) { val total: Double get() = items.sumOf { it.amount } }
/** What is needed to undo a bulk payment. */
data class PayUndo(val txnIds: List<Long>, val billDue: List<Pair<Long, Long>>)

/** Everything saved under one tag. */
data class TagStat(val name: String, val spent: Double, val earned: Double, val count: Int, val cats: List<Pair<String, Double>>, val last: Long)

class Repo private constructor(private val app: Context) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private val db: AppDb get() = AppDb.get(app)
    val dao: MoneyDao get() = db.dao()

    private val _version = MutableStateFlow(0)
    /** Goes up after every change, so screens that compute totals know to recompute. */
    val version: StateFlow<Int> = _version

    fun prefsFlow(): Flow<Prefs> = dao.settingsFlow().map { Prefs.from(it) }
    suspend fun prefs(): Prefs = Prefs.from(dao.settings())

    /** Hands the user's own category icons to the screens that draw them. */
    suspend fun refreshEmoji() { Emoji.setCustom(dao.categories().filter { !it.archived }.map { it.name to it.emoji }) }

    fun changed() {
        _version.value = _version.value + 1
        scope.launch { runCatching { refreshEmoji() } }
        scope.launch { runCatching { Widgets.updateAll(app) } }
    }

    /**
     * Change the main currency. Old amounts are not converted: only the symbol and decimals change.
     * Online rates and gold were converted into the old currency, so they are dropped (the caller fetches them again).
     */
    suspend fun setCurrency(currency: String, country: String) {
        val p = prefs()
        val cur = currency.trim().uppercase().take(4)
        if (cur.isEmpty()) return
        dao.put(SettingRow("country", country))
        if (cur != p.baseCurrency) {
            dao.put(SettingRow("baseCurrency", cur))
            for (k in listOf("onlineRates", "prevOnlineRates", "gold", "prevGold")) dao.put(SettingRow(k, ""))
            dao.put(SettingRow("ratesFetchedAt", "0"))
            dao.put(SettingRow("autoCurrencies", (p.autoCurrencies.filter { it != cur } + (if (cur == "USD") emptyList() else listOf("USD"))).distinct().joinToString(",")))
        }
        Money.setCurrency(cur)
        changed()
    }

    suspend fun set(key: String, value: Any) {
        dao.put(SettingRow(key, value.toString()))
        changed()
    }

    /**
     * "Start over": deletes everything the person entered. Only the look (theme) and the language stay.
     * The AI key lives in its own private file and is not touched here.
     */
    suspend fun resetAll() = withContext(Dispatchers.IO) {
        val keep = dao.settings().filter { it.key == "theme" || it.key == "lang" }
        db.withTransaction {
            val raw = db.openHelper.writableDatabase
            for (t in listOf("txns", "bills", "installments", "circles", "loan_installments", "loans", "categories", "wallets", "settings")) raw.execSQL("DELETE FROM $t")
            keep.forEach { dao.put(it) }
        }
        Money.setCurrency("EGP")
        ensureSeeded()
        changed()
    }

    /**
     * 1.43 "Start over" with choices ([o]: true = wipe). Categories and wallets stay (bills and installments point at them).
     * With the money records wiped, the starting balance goes back to zero until the person types the real one ([finishFreshStart]).
     */
    suspend fun freshStart(o: FreshStart.Options) = withContext(Dispatchers.IO) {
        db.withTransaction {
            val raw = db.openHelper.writableDatabase
            if (o.txns) { raw.execSQL("DELETE FROM txns"); raw.execSQL("UPDATE wallets SET opening = 0") }
            if (o.limits) raw.execSQL("UPDATE categories SET monthlyLimit = 0")
            if (o.installments) raw.execSQL("DELETE FROM installments")
            if (o.bills) raw.execSQL("DELETE FROM bills")
            if (o.circles) raw.execSQL("DELETE FROM circles")
            if (o.loans) { raw.execSQL("DELETE FROM loan_installments"); raw.execSQL("DELETE FROM loans") }
            val keys = FreshStart.settingKeys(o)
            if (keys.isNotEmpty()) raw.execSQL("DELETE FROM settings WHERE key IN (" + keys.joinToString(",") { "'$it'" } + ")")
        }
        ensureSeeded()
        changed()
    }

    /** A copy of the whole database in the app's own folder, taken before a fresh start. Only the newest three are kept. */
    suspend fun safetyCopy(): File = withContext(Dispatchers.IO) {
        val dir = File(app.filesDir, "backups").also { it.mkdirs() }
        val f = File(dir, "before-fresh-start-${System.currentTimeMillis()}.db")
        exportTo(Uri.fromFile(f))
        dir.listFiles { x -> x.name.startsWith("before-fresh-start-") }?.sortedByDescending { it.name }?.drop(3)?.forEach { it.delete() }
        f
    }

    fun latestSafetyCopy(): File? = File(app.filesDir, "backups").listFiles { x -> x.name.startsWith("before-fresh-start-") }?.maxByOrNull { it.name }

    /**
     * After a fresh start: what is true right now. [paidMode] says what the typed [balance] means for this month's payments:
     * [FreshStart.UNPAID] they are not paid yet (they go back to unpaid and come off Available),
     * [FreshStart.PAID_NOW] they are paid and the balance is what is in hand now (they show in the month as paid, nothing more comes off),
     * [FreshStart.PAID_FROM_START] they are paid but the balance is the money before the month's salary and payments: salary is added
     * and the payments are written back as real records, so they come off it.
     * Salary not arrived: no salary record, it stays "still coming" (counted once).
     */
    suspend fun finishFreshStart(balance: Double, salaryArrived: Boolean, paidMode: Int) = withContext(Dispatchers.IO) {
        val p = prefs()
        val today = LocalDate.now()
        val cycle = CycleMath.cycleFor(today, p.cycleStart)
        val cStart = cycle.start.toEpochDay(); val cNext = cycle.nextStart.toEpochDay()
        // Starting money typed in an earlier run is replaced, never added to. Unless the balance is "from before the month", nothing is carried over from last month.
        dao.allTxns().filter { it.source == Source.OPENING }.forEach { dao.deleteTxn(it) }
        if (paidMode == FreshStart.PAID_NOW) dao.wallets().forEach { if (it.opening != 0.0) dao.updateWallet(it.copy(opening = 0.0)) }
        val replayInst = HashMap<Long, Int>(); val replayCircle = HashMap<Long, Int>(); val replayBill = ArrayList<Long>()
        val origInst = HashMap<Long, Int>(); val origCircle = HashMap<Long, Int>(); val origBill = HashMap<Long, Long>()
        suspend fun cycleRecords(source: String, id: Long) = dao.allTxns().filter { it.type == TxType.EXPENSE && it.source == source && it.sourceId == id && it.epochDay in cStart until cNext }
        // Repeating this flow must not pay anything twice: an installment, gam'eya share or monthly bill is recorded once per month.
        // Records beyond the number of due dates in this month (left by earlier runs) are removed first.
        for (i in dao.installments()) {
            val plan = InstallmentPlan(i.amount, i.total, i.paid, LocalDate.ofEpochDay(i.firstDue))
            val allowed = (0 until i.total).count { plan.dueOf(it).toEpochDay() in cStart until cNext }
            cycleRecords(Source.INSTALLMENT, i.id).sortedBy { it.id }.drop(allowed.coerceAtLeast(1)).forEach { dao.deleteTxn(it) }
        }
        for (c in dao.circles()) {
            val plan = InstallmentPlan(c.share, c.months, c.paid, LocalDate.ofEpochDay(c.firstDue))
            val skip = Circle(c.share, c.months, c.myTurn, c.paid, LocalDate.ofEpochDay(c.firstDue)).skip
            val allowed = (0 until c.months).count { it != skip && plan.dueOf(it).toEpochDay() in cStart until cNext }
            cycleRecords(Source.CIRCLE, c.id).sortedBy { it.id }.drop(allowed.coerceAtLeast(1)).forEach { dao.deleteTxn(it) }
        }
        for (b in dao.bills()) if (b.frequency == "MONTHLY") cycleRecords(Source.BILL, b.id).sortedBy { it.id }.drop(1).forEach { dao.deleteTxn(it) }
        run {
            for (i in dao.installments()) {
                val n = FreshStart.unpaidThisMonth(i.paid, cycle.start) { InstallmentPlan(i.amount, i.total, i.paid, LocalDate.ofEpochDay(i.firstDue)).dueOf(it) }
                if (n != i.paid) { dao.updateInstallment(i.copy(paid = n)); replayInst[i.id] = i.paid - n; origInst[i.id] = i.paid }
            }
            for (c in dao.circles()) {
                val n = FreshStart.unpaidThisMonth(c.paid, cycle.start) { InstallmentPlan(c.share, c.months, c.paid, LocalDate.ofEpochDay(c.firstDue)).dueOf(it) }
                if (n != c.paid) { dao.updateCircle(c.copy(paid = n)); replayCircle[c.id] = c.paid - n; origCircle[c.id] = c.paid }
            }
            // Loan repayments ticked this month go back to unpaid too (the loan owes them again).
            for (r in dao.loanInstallments().filter { it.paidDay != null && it.paidDay in cStart until cNext && it.paidAmount > 0.004 }) {
                dao.updateLoanInstallment(r.copy(paidAmount = 0.0, paidDay = null))
                dao.loans().firstOrNull { it.id == r.loanId }?.let { l -> dao.updateLoan(l.copy(repaid = (l.repaid - r.paidAmount).coerceAtLeast(0.0), closed = false)) }
            }
            for (b in dao.bills()) {
                if (b.frequency != "MONTHLY") continue
                FreshStart.unpaidBillDue(LocalDate.ofEpochDay(b.nextDue), b.anchorDay, cycle.start, cycle.nextStart)?.let { dao.updateBill(b.copy(nextDue = it.toEpochDay())); replayBill += b.id; origBill[b.id] = b.nextDue }
            }
        }
        val salaryCat = categoryNamed("Salary", TxType.INCOME)
        val mineIncome = dao.allTxns().filter { it.type == TxType.INCOME && it.epochDay in cStart until cNext }
        if (paidMode != FreshStart.PAID_NOW) {
            // The balance is the money before this month's salary: take the salary record out first, it is added back below.
            mineIncome.filter { it.source == Source.SALARY || (salaryCat != null && it.categoryId == salaryCat && it.source == Source.NONE) }.forEach { dao.deleteTxn(it) }
        } else if (salaryArrived) {
            // A salary the person already typed in by hand this month counts as the salary record, so it is never added twice.
            if (mineIncome.none { it.source == Source.SALARY }) mineIncome.firstOrNull { salaryCat != null && it.categoryId == salaryCat && it.source == Source.NONE }?.let { dao.updateTxn(it.copy(source = Source.SALARY)) }
        } else {
            mineIncome.filter { it.source == Source.SALARY }.forEach { dao.deleteTxn(it) }
        }
        dao.put(SettingRow("salaryHeld", if (salaryArrived) "0" else cStart.toString()))
        suspend fun replay() {
            // Only what has no record yet this month is written, then the paid count goes back to what it was.
            for (i in dao.installments()) {
                val k = replayInst[i.id] ?: continue
                repeat((k - cycleRecords(Source.INSTALLMENT, i.id).size).coerceAtLeast(0)) { payInstallment(dao.installments().first { x -> x.id == i.id }) }
                dao.installments().first { x -> x.id == i.id }.let { dao.updateInstallment(it.copy(paid = origInst[i.id]!!)) }
            }
            for (c in dao.circles()) {
                val k = replayCircle[c.id] ?: continue
                repeat((k - cycleRecords(Source.CIRCLE, c.id).size).coerceAtLeast(0)) { payCircle(dao.circles().first { x -> x.id == c.id }) }
                dao.circles().first { x -> x.id == c.id }.let { dao.updateCircle(it.copy(paid = origCircle[c.id]!!)) }
            }
            for (id2 in replayBill) dao.bills().firstOrNull { it.id == id2 }?.let { b ->
                if (cycleRecords(Source.BILL, id2).isNotEmpty()) dao.updateBill(b.copy(nextDue = origBill[id2]!!)) else payBill(b, day = LocalDate.ofEpochDay(b.nextDue))
            }
        }
        suspend fun dropRecords() {
            // "Not paid yet": the records of what went back to unpaid are removed, so nothing is counted as both paid and due.
            for ((id, k) in replayInst) cycleRecords(Source.INSTALLMENT, id).sortedByDescending { it.id }.take(k).forEach { dao.deleteTxn(it) }
            for ((id, k) in replayCircle) cycleRecords(Source.CIRCLE, id).sortedByDescending { it.id }.take(k).forEach { dao.deleteTxn(it) }
            for (id in replayBill) cycleRecords(Source.BILL, id).forEach { dao.deleteTxn(it) }
        }
        if (paidMode == FreshStart.UNPAID) dropRecords()
        suspend fun setOpening(): Long {
            val p2 = prefs(); val id = defaultWallet(p2); val w = dao.wallets().first { it.id == id }
            val delta = balance - walletBalance(id)
            if (!Reconcile.isMatched(delta)) dao.updateWallet(w.copy(opening = w.opening + delta / p2.rateOf(w.currency)))
            return id
        }
        suspend fun setStartingMoney(): Long {
            // The typed balance is the whole truth: money this month starts with, not "left from last month".
            val p2 = prefs(); val id = defaultWallet(p2)
            val delta = balance - walletBalance(id)
            if (delta > 0.005) dao.insertTxn(Txn(type = TxType.INCOME, amount = delta, currency = p2.baseCurrency, walletId = id, note = "Starting balance", epochDay = cStart, source = Source.OPENING))
            else if (!Reconcile.isMatched(delta)) { val w = dao.wallets().first { it.id == id }; dao.updateWallet(w.copy(opening = w.opening + delta / p2.rateOf(w.currency))) }
            return id
        }
        val wid: Long
        if (paidMode != FreshStart.PAID_NOW) {
            // The typed money is this month's money (never "left from last month"), then salary and payments on top.
            wid = setStartingMoney()
            if (salaryArrived) postSalaryNow()
            if (paidMode == FreshStart.PAID_FROM_START) replay()
        } else {
            if (salaryArrived) postSalaryNow()
            // Paid payments are written as real records (so the month shows them), then the balance is set to what the person typed.
            if (paidMode == FreshStart.PAID_NOW) replay()
            wid = setStartingMoney()
        }
        logReconcile(ReconcileEntry(today.toEpochDay(), wid, Reconcile.MATCH, 0.0, "Starting balance after a fresh start"))
        changed()
    }

    // ---------- Seed ----------

    suspend fun ensureSeeded() {
        if (dao.categories().isNotEmpty()) return
        var sort = 0
        for ((name, subs) in EXPENSE_SEED) {
            val pid = dao.insertCategory(Category(name = name, kind = TxType.EXPENSE, sort = sort++))
            subs.forEachIndexed { i, s -> dao.insertCategory(Category(name = s, parentId = pid, kind = TxType.EXPENSE, sort = i)) }
        }
        for (name in INCOME_SEED) dao.insertCategory(Category(name = name, kind = TxType.INCOME, sort = sort++))
        changed()
    }

    suspend fun categoryNamed(name: String, kind: String): Long? =
        dao.categories().firstOrNull { it.name.equals(name, true) && it.kind == kind && !it.archived }?.id
            ?: dao.categories().firstOrNull { it.name.equals(name, true) && it.kind == kind }?.id

    private suspend fun defaultWallet(p: Prefs): Long {
        val ws = dao.wallets().filter { !it.archived }
        return ws.firstOrNull { it.id == p.lastWallet }?.id ?: ws.firstOrNull()?.id ?: dao.wallets().firstOrNull()?.id ?: dao.insertWallet(Wallet(name = "Money", currency = p.baseCurrency))
    }

    /** "How much money do I have now?": moves the opening balance so the one total matches what the person says. */
    suspend fun setBalance(target: Double) {
        val p = prefs()
        val id = defaultWallet(p)
        val w = dao.wallets().first { it.id == id }
        val current = walletTotal(p)
        val delta = target - current
        if (!Reconcile.isMatched(delta)) {
            dao.updateWallet(w.copy(opening = w.opening + delta / p.rateOf(w.currency)))
            logReconcile(ReconcileEntry(LocalDate.now().toEpochDay(), id, Reconcile.ADJUST, delta, "Balance correction from Everything I own"))
        }
        changed()
    }

    /** The wallet new money records go to unless told otherwise. */
    suspend fun newRecordWallet(): Long = defaultWallet(prefs())

    // ---------- Transactions ----------

    suspend fun saveTxn(t0: Txn): Long {
        val t = (if (t0.walletId == 0L) t0.copy(walletId = defaultWallet(prefs())) else t0).copy(tags = Tags.join(t0.tagList))
        val id = if (t.id == 0L) dao.insertTxn(t) else {
            val old = dao.txn(t.id)
            dao.updateTxn(t)
            if (old != null && old.source == Source.LOAN) dao.loan(old.sourceId)?.let { l ->
                val isRepayment = (l.lent && old.type == TxType.INCOME) || (!l.lent && old.type == TxType.EXPENSE)
                val repaid = if (isRepayment) (l.repaid + t.amount - old.amount).coerceAtLeast(0.0) else l.repaid
                val amount = if (isRepayment) l.amount else t.amount
                dao.updateLoan(l.copy(amount = amount, repaid = repaid, closed = repaid >= amount - 0.001))
                if (isRepayment) applyToInstalments(l.id, t.amount - old.amount, LocalDate.ofEpochDay(t.epochDay), t.walletId)
            }
            if (old != null && old.source == Source.PIGGY) piggyApply(old.sourceId, t.base - old.base)
            if (old != null && old.source == Source.PIGGYOUT) piggyApply(old.sourceId, old.base - t.base)
            t.id
        }
        if (t.type == TxType.EXPENSE && t.categoryId != null && t.source == Source.NONE) dao.put(SettingRow("lastCategory", t.categoryId.toString()))
        dao.put(SettingRow("lastWallet", t.walletId.toString()))
        changed()
        return id
    }

    suspend fun deleteTxn(t: Txn) {
        dao.deleteTxn(t)
        when (t.source) {
            Source.INSTALLMENT -> dao.installment(t.sourceId)?.let { dao.updateInstallment(it.copy(paid = (it.paid - 1).coerceAtLeast(0))) }
            Source.CIRCLE -> dao.circle(t.sourceId)?.let {
                if (t.type == TxType.INCOME) dao.updateCircle(it.copy(payoutReceived = false))
                else dao.updateCircle(it.copy(paid = it.asCircle().let { c -> (it.paid - 1).let { n -> if (n == c.skip && n > 0) n - 1 else n } }.coerceAtLeast(0)))
            }
            Source.PIGGY -> piggyApply(t.sourceId, -t.base)
            Source.PIGGYOUT -> piggyApply(t.sourceId, t.base)
            Source.LOAN -> dao.loan(t.sourceId)?.let { l ->
                // A repayment (money moving the other way) is undone; deleting the loan's first record leaves the loan.
                val isRepayment = (l.lent && t.type == TxType.INCOME) || (!l.lent && t.type == TxType.EXPENSE)
                if (isRepayment) {
                    val repaid = (l.repaid - t.amount).coerceAtLeast(0.0)
                    dao.updateLoan(l.copy(repaid = repaid, closed = repaid >= l.amount - 0.001))
                    applyToInstalments(l.id, -t.amount, LocalDate.ofEpochDay(t.epochDay), t.walletId)
                }
            }
        }
        changed()
    }

    /**
     * Guesses the category for a quick note like "koshary". It learns: the category you used most often for the same
     * word wins (a tie goes to the latest), so after two "koshary" entries under Food the third needs no tap.
     * Falls back to a category with that name. Everything is worked out on the phone from your own entries.
     */
    suspend fun guessCategory(note: String, type: String): Long? {
        if (note.isBlank()) return null
        val key = TextKey.normalize(note)
        val history = dao.allTxns()
            .filter { it.type == type && it.categoryId != null && it.source == Source.NONE && TextKey.normalize(it.note) == key }
            .map { it.categoryId!! to it.epochDay }
        SmartDefaults.mostFrequent(history)?.let { return it }
        dao.lastWithNote(type, note.trim())?.categoryId?.let { return it }
        val alias = mapOf("مرتب" to "salary", "مرتبي" to "salary", "راتب" to "salary", "راتبي" to "salary", "قبضت" to "salary")
        val words = key.split(' ').map { alias[it] ?: it }.filter { it.length >= 3 }
        return dao.categories().filter { it.kind == type && !it.archived }.firstOrNull { c ->
            val n = c.name.lowercase()
            words.any { w -> n == w || n.startsWith(w) || w.startsWith(n) }
        }?.id
    }

    /** Saves an expense typed as a sentence ("koshary 60"). Picks the category from the words, else the last one used. */
    suspend fun quickExpense(note: String, amount: Double, daysAgo: Int = 0): Txn {
        val p = prefs()
        val cat = guessCategory(note, TxType.EXPENSE) ?: p.lastCategory.takeIf { it != 0L }
        val t = Txn(
            type = TxType.EXPENSE, amount = amount, currency = p.baseCurrency, rate = 1.0, walletId = defaultWallet(p),
            categoryId = cat, note = note.trim(), epochDay = LocalDate.now().minusDays(daysAgo.toLong()).toEpochDay(),
        )
        return t.copy(id = saveTxn(t))
    }

    /** Expenses you type again and again, so they can be added with one tap. */
    suspend fun suggestions(today: LocalDate = LocalDate.now()): List<Suggestion> {
        val from = today.minusDays(60).toEpochDay()
        val cur = prefs().baseCurrency
        return dao.txns(from, today.toEpochDay() + 1)
            .filter { it.type == TxType.EXPENSE && it.source == Source.NONE && it.note.isNotBlank() && it.currency == cur }
            .groupBy { it.note.trim().lowercase() to it.amount }
            .filter { it.value.size >= 2 }
            .entries.sortedByDescending { it.value.size }
            .take(4)
            .map { Suggestion(it.value.first().note.trim(), it.key.second) }
    }

    suspend fun week(today: LocalDate, dayReference: Double): WeekData {
        val from = today.minusDays(6).toEpochDay()
        val to = today.toEpochDay() + 1
        val now = dao.txns(from, to).filter { it.type == TxType.EXPENSE && !it.spread && it.source != Source.PIGGY && it.source != Source.LOAN }
        val before = dao.txns(from - 7, from).filter { it.type == TxType.EXPENSE && !it.spread && it.source != Source.PIGGY && it.source != Source.LOAN }
        val cats = dao.categories().associateBy { it.id }
        fun topName(id: Long?): String? = id?.let { cats[it] }?.let { c -> (c.parentId?.let { cats[it] } ?: c).name }
        val top = now.groupBy { topName(it.categoryId) }.filterKeys { it != null }
            .mapValues { e -> e.value.sumOf { it.base } }.maxByOrNull { it.value }?.key
        val perDay = now.groupBy { it.epochDay }.mapValues { e -> e.value.sumOf { it.base } }
        var under = 0
        if (dayReference > 0) for (d in from until to) if ((perDay[d] ?: 0.0) <= dayReference) under++
        val topAmount = now.filter { topName(it.categoryId) == top && top != null }.sumOf { it.base }
        return WeekData(now.sumOf { it.base }, before.sumOf { it.base }, top, under, topAmount)
    }

    // ---------- Bills ----------

    suspend fun saveBill(b: Bill) { if (b.id == 0L) dao.insertBill(b) else dao.updateBill(b); changed() }
    suspend fun deleteBill(b: Bill) { dao.deleteBill(b); changed() }

    suspend fun estimate(b: Bill): Double =
        if (!b.variable) b.amount
        else dao.txnsFor(Source.BILL, b.id, 3).map { it.amount }.ifEmpty { listOf(b.amount) }.average()

    suspend fun payBill(b: Bill, amount: Double? = null, day: LocalDate = LocalDate.now()) {
        val p = prefs()
        val f = Frequency.parse(b.frequency)
        dao.insertTxn(
            Txn(
                type = TxType.EXPENSE, amount = amount ?: estimate(b), currency = b.currency, rate = p.rateOf(b.currency),
                walletId = b.walletId ?: defaultWallet(p),
                categoryId = b.categoryId ?: categoryNamed(if (b.kind == "SUB") "Subscriptions" else "Bills", TxType.EXPENSE),
                note = b.name, epochDay = day.toEpochDay(), source = Source.BILL, sourceId = b.id,
                spread = Recurrence.isSpread(f, b.everyN),
            )
        )
        skipBill(b)
    }

    suspend fun skipBill(b: Bill) {
        val f = Frequency.parse(b.frequency)
        dao.updateBill(b.copy(nextDue = Recurrence.next(LocalDate.ofEpochDay(b.nextDue), f, b.everyN, b.anchorDay).toEpochDay()))
        changed()
    }

    // ---------- Installments ----------

    suspend fun saveInstallment(i: Installment) { if (i.id == 0L) dao.insertInstallment(i) else dao.updateInstallment(i); changed() }
    suspend fun deleteInstallment(i: Installment) { dao.deleteInstallment(i); changed() }

    suspend fun payInstallment(i: Installment, dayOrNull: LocalDate? = null) {
        if (i.paid >= i.total) return
        val p = prefs()
        val today = LocalDate.now()
        val due = InstallmentPlan(i.amount, i.total, i.paid, LocalDate.ofEpochDay(i.firstDue)).dueOf(i.paid)
        val day = dayOrNull ?: if (due.isBefore(today)) due else today
        dao.insertTxn(
            Txn(
                type = TxType.EXPENSE, amount = i.amount, walletId = i.walletId ?: defaultWallet(p),
                categoryId = categoryNamed("Installments", TxType.EXPENSE), note = i.name,
                epochDay = day.toEpochDay(), source = Source.INSTALLMENT, sourceId = i.id,
            )
        )
        dao.updateInstallment(i.copy(paid = i.paid + 1))
        changed()
    }

    // ---------- Circles ----------

    private fun CircleEntity.asCircle() = Circle(share, months, myTurn, paid, LocalDate.ofEpochDay(firstDue))

    /** The share of my own turn month is never paid, so the paid count steps over it. */
    private fun CircleEntity.skipped(): CircleEntity { val n = asCircle().skipTurn(); return if (n != paid) copy(paid = n) else this }

    suspend fun saveCircle(c: CircleEntity) { val x = c.skipped(); if (x.id == 0L) dao.insertCircle(x) else dao.updateCircle(x); changed() }

    /** Old gam'eyas: moves the paid count past the turn month when it was sitting on it. */
    suspend fun skipCircleTurns() {
        var any = false
        for (c in dao.circles()) { val x = c.skipped(); if (x !== c) { dao.updateCircle(x); any = true } }
        if (any) changed()
    }
    suspend fun deleteCircle(c: CircleEntity) { dao.deleteCircle(c); changed() }

    /** Recorded on the day the share was due when that day has passed, so an old gam'eya's shares land in their own months, not today. */
    suspend fun payCircle(c0: CircleEntity, dayOrNull: LocalDate? = null) {
        val c = c0.skipped()
        if (c.paid >= c.months) { if (c !== c0) { dao.updateCircle(c); changed() }; return }
        val p = prefs()
        val today = LocalDate.now()
        val due = Circle(c.share, c.months, c.myTurn, c.paid, LocalDate.ofEpochDay(c.firstDue)).plan.dueOf(c.paid)
        val day = dayOrNull ?: if (due.isBefore(today)) due else today
        dao.insertTxn(
            Txn(
                type = TxType.EXPENSE, amount = c.share, walletId = c.walletId ?: defaultWallet(p),
                categoryId = categoryNamed("Gam'eya", TxType.EXPENSE), note = "${c.name} share",
                epochDay = day.toEpochDay(), source = Source.CIRCLE, sourceId = c.id,
            )
        )
        dao.updateCircle(c.copy(paid = c.paid + 1).skipped())
        changed()
    }

    /** Recorded on the payout day when it has passed, so collecting an old payout does not land in this month. */
    suspend fun receivePayout(c: CircleEntity, dayOrNull: LocalDate? = null) {
        if (c.payoutReceived) return
        val p = prefs()
        val today = LocalDate.now()
        val payDay = Circle(c.share, c.months, c.myTurn, c.paid, LocalDate.ofEpochDay(c.firstDue)).payoutDate
        val day = dayOrNull ?: if (payDay.isBefore(today)) payDay else today
        dao.insertTxn(
            Txn(
                type = TxType.INCOME, amount = c.asCircle().payout, walletId = c.walletId ?: defaultWallet(p),
                categoryId = categoryNamed("Gam'eya payout", TxType.INCOME), note = "${c.name} payout",
                epochDay = day.toEpochDay(), source = Source.CIRCLE, sourceId = c.id,
            )
        )
        dao.updateCircle(c.copy(payoutReceived = true).skipped())
        changed()
    }

    // ---------- Loans ----------

    private fun LoanInstallment.toCore() = Instalment(id, LocalDate.ofEpochDay(dueDay), amount, paidAmount)

    /**
     * Borrowing: the money is income in the month it came (a money record dated [day]); every repayment is a commitment in the month it is due.
     * Lending is the mirror: an expense in its month, each expected repayment is money coming in.
     * [schedule] is the planned repayments (date, amount); with only [due] it is one lump; with neither the loan has no date yet.
     */
    suspend fun addLoan(
        person: String, lent: Boolean, amount: Double, walletId: Long?, day: LocalDate,
        due: LocalDate?, note: String, recordMoney: Boolean = true,
        schedule: List<Pair<LocalDate, Double>> = emptyList(), countInBudget: Boolean = true,
    ): Long {
        val p = prefs()
        val plan = if (schedule.isNotEmpty()) schedule else due?.let { listOf(it to amount) } ?: emptyList()
        val id = dao.insertLoan(
            Loan(
                person = person, direction = if (lent) "LENT" else "BORROWED", amount = amount, epochDay = day.toEpochDay(),
                dueDay = plan.firstOrNull()?.first?.toEpochDay(), note = note,
                recordedIncome = recordMoney, scheduleType = if (plan.size > 1) "INSTALLMENTS" else "LUMP", countInBudget = countInBudget,
            )
        )
        plan.forEach { (d, a) -> dao.insertLoanInstallment(LoanInstallment(loanId = id, dueDay = d.toEpochDay(), amount = a)) }
        if (recordMoney) {
            dao.insertTxn(
                Txn(
                    type = if (lent) TxType.EXPENSE else TxType.INCOME, amount = amount, walletId = walletId ?: defaultWallet(p),
                    categoryId = if (lent) categoryNamed("Loans", TxType.EXPENSE) else categoryNamed("Borrowed", TxType.INCOME),
                    note = if (lent) "Lent to $person" else "Borrowed from $person",
                    epochDay = day.toEpochDay(), source = Source.LOAN, sourceId = id,
                )
            )
        }
        changed()
        return id
    }

    suspend fun updateLoan(l: Loan) { dao.updateLoan(l); changed() }
    /** Deleting a loan also removes the money records it made, so wallets and the budget stay right. */
    suspend fun deleteLoan(l: Loan) { dao.deleteTxnsFor(Source.LOAN, l.id); dao.deleteInstallmentsOfLoan(l.id); dao.deleteLoan(l); changed() }

    /** Was the loan's first money record made? (Switching "the money came to my wallet" off makes none.) */
    @Suppress("RedundantSuspendModifier")
    suspend fun loanRecorded(l: Loan): Boolean = l.recordedIncome

    /** The instalments of a loan as core objects, oldest first. */
    suspend fun loanSchedule(loanId: Long): List<LoanInstallment> = dao.installmentsOfLoan(loanId)

    /** Moves paid amounts on the instalments: [delta] > 0 settles the oldest unpaid first, < 0 takes back from the latest paid. */
    private suspend fun applyToInstalments(loanId: Long, delta: Double, day: LocalDate, walletId: Long?) {
        val rows = dao.installmentsOfLoan(loanId)
        if (rows.isEmpty()) return
        val before = rows.map { it.toCore() }
        val after = LoanSchedule.applyDelta(before, delta).associateBy { it.id }
        for (r in rows) {
            val n = after[r.id] ?: continue
            if (LoanSchedule.same(n.paid, r.paidAmount)) continue
            dao.updateLoanInstallment(
                if (delta > 0) r.copy(paidAmount = n.paid, paidDay = day.toEpochDay(), walletId = walletId ?: r.walletId)
                else r.copy(paidAmount = n.paid, paidDay = if (n.paid < 0.005) null else r.paidDay)
            )
        }
    }

    /** Fixes a loan's person or amount. Its first money record follows, so the balance stays right; only the unpaid instalments are rebuilt. */
    suspend fun editLoan(l: Loan, person: String, amount: Double) {
        val first = if (l.lent) TxType.EXPENSE else TxType.INCOME
        val newAmount = if (amount > 0) amount else l.amount
        dao.allTxns().filter { it.source == Source.LOAN && it.sourceId == l.id }.forEach { t ->
            if (t.type == first) dao.updateTxn(t.copy(amount = newAmount, note = if (l.lent) "Lent to $person" else "Borrowed from $person"))
            else if (person != l.person) dao.updateTxn(t.copy(note = if (l.lent) "$person paid back" else "Paid back $person"))
        }
        if (kotlin.math.abs(newAmount - l.amount) > 0.004) {
            val rows = dao.installmentsOfLoan(l.id)
            val open = rows.filter { it.remaining > 0.004 }
            if (open.isNotEmpty()) {
                // A part-paid instalment is cut down to what was paid; untouched ones are rebuilt for what is left.
                open.filter { it.paidAmount > 0.004 }.forEach { dao.updateLoanInstallment(it.copy(amount = it.paidAmount)) }
                open.filter { it.paidAmount <= 0.004 }.forEach { dao.deleteLoanInstallment(it.id) }
                val kept = rows.filter { it.paidAmount > 0.004 }.map { Instalment(it.id, LocalDate.ofEpochDay(it.dueDay), it.paidAmount, it.paidAmount) }
                val firstOpen = LocalDate.ofEpochDay(open.minOf { it.dueDay })
                LoanSchedule.regenerate(kept, newAmount, open.size.coerceAtLeast(1), firstOpen)
                    .forEach { (d, a) -> dao.insertLoanInstallment(LoanInstallment(loanId = l.id, dueDay = d.toEpochDay(), amount = a)) }
            }
        }
        dao.updateLoan(l.copy(person = person, amount = newAmount, closed = l.repaid >= newAmount - 0.001))
        changed()
    }

    /** Gives a loan that had no date a repayment plan: [count] monthly instalments from [first] for what is still owed. */
    suspend fun setRepayment(l: Loan, first: LocalDate, count: Int = 1) {
        val plan = LoanSchedule.generate(l.remaining, count.coerceAtLeast(1), first)
        dao.installmentsOfLoan(l.id).filter { it.paidAmount <= 0.004 }.forEach { dao.deleteLoanInstallment(it.id) }
        plan.forEach { (d, a) -> dao.insertLoanInstallment(LoanInstallment(loanId = l.id, dueDay = d.toEpochDay(), amount = a)) }
        dao.updateLoan(l.copy(dueDay = first.toEpochDay(), scheduleType = if (plan.size > 1) "INSTALLMENTS" else "LUMP"))
        changed()
    }

    /** "I paid" / "Got it": settles the next unpaid instalment (all that is left when the loan has no schedule). */
    suspend fun payNextInstalment(l: Loan, walletId: Long? = null, day: LocalDate = LocalDate.now()) {
        val next = LoanSchedule.next(dao.installmentsOfLoan(l.id).map { it.toCore() })
        loanPayment(l, next?.remaining ?: l.remaining, walletId, day)
    }

    suspend fun loanPayment(l: Loan, amount0: Double, walletId: Long? = null, day: LocalDate = LocalDate.now()) {
        val p = prefs()
        // Paying more than is left counts only what is left, so "repaid" and the instalments always agree.
        val amount = minOf(amount0, l.remaining)
        if (amount < 0.005) return
        // If the loan never touched the balance, paying it back must not touch it either.
        if (loanRecorded(l)) dao.insertTxn(
            Txn(
                type = if (l.lent) TxType.INCOME else TxType.EXPENSE, amount = amount, walletId = walletId ?: defaultWallet(p),
                categoryId = if (l.lent) categoryNamed("Loan repaid", TxType.INCOME) else categoryNamed("Loans", TxType.EXPENSE),
                note = if (l.lent) "${l.person} paid back" else "Paid back ${l.person}",
                epochDay = day.toEpochDay(), source = Source.LOAN, sourceId = l.id,
            )
        )
        applyToInstalments(l.id, amount, day, walletId)
        val repaid = l.repaid + amount
        dao.updateLoan(l.copy(repaid = repaid, closed = repaid >= l.amount - 0.001))
        changed()
    }

    // ---------- Salary ----------

    fun salaryDateIn(cycle: Cycle, day: Int): LocalDate? {
        // A month that began the day the salary arrived: that day is the salary day.
        if (CycleMath.isArrival(cycle.start)) return cycle.start
        val m = YearMonth.from(cycle.start)
        return listOf(m, m.plusMonths(1)).map { CycleMath.startIn(it, day) }.firstOrNull { cycle.contains(it) }
    }

    /** The salary for the month of [d]: the latest planned change at or before it, else the normal salary. */
    fun salaryFor(p: Prefs, d: LocalDate): Double = MonthValues.stepAt(p.salarySteps, Ym.of(d)) ?: p.salary

    /** The month (as [Ym]) the current salary belongs to. */
    fun salaryYm(p: Prefs, today: LocalDate = LocalDate.now()): Int {
        val cycle = CycleMath.cycleFor(today, p.cycleStart)
        if (CycleMath.isArrival(cycle.start)) return Ym.of(CycleMath.labelMonth(cycle.start, p.cycleStart).atDay(1))
        return Ym.of(salaryDateIn(cycle, p.salaryDay) ?: today)
    }

    /**
     * The one place the salary changes. From this month (or earlier): the normal salary becomes [amount] and the salary already
     * recorded this month is corrected, so it is not counted twice. From a later month: the salary changes then and nothing else moves.
     */
    suspend fun changeSalary(amount: Double, fromYm: Int) {
        val p = prefs()
        val cur = salaryYm(p)
        if (fromYm <= cur) {
            set("salary", amount)
            set("salarySteps", MonthValues.format(p.salarySteps.filterKeys { it > cur }))
            val cycle = CycleMath.cycleFor(LocalDate.now(), p.cycleStart)
            dao.txns(cycle.start.toEpochDay(), cycle.nextStart.toEpochDay()).firstOrNull { it.source == Source.SALARY }?.let { t ->
                if (Math.abs(t.amount - amount) > 0.004) { dao.updateTxn(t.copy(amount = amount)); changed() }
            }
        } else {
            set("salarySteps", MonthValues.format(p.salarySteps + (fromYm to amount)))
        }
        ensureSalary()
    }

    /** Writes the salary record of [cycle] on [d] unless this month already has one. Returns true if it wrote one. */
    private suspend fun postSalaryRecord(p: Prefs, cycle: Cycle, d: LocalDate, amount: Double): Boolean {
        if (amount <= 0) return false
        if (dao.countSource(Source.SALARY, cycle.start.toEpochDay(), cycle.nextStart.toEpochDay()) > 0) return false
        val wallet = dao.wallets().firstOrNull { it.id == p.salaryWallet && !it.archived }?.id ?: defaultWallet(p)
        dao.insertTxn(
            Txn(
                type = TxType.INCOME, amount = amount, walletId = wallet, categoryId = categoryNamed("Salary", TxType.INCOME),
                note = "Salary", epochDay = d.toEpochDay(), source = Source.SALARY,
            )
        )
        changed()
        return true
    }

    /**
     * The salary is never recorded by itself any more: the person presses "Salary arrived" ([salaryArrived]).
     * This only runs once per install: it saves the month that is running now as the first month that starts on a saved day,
     * so nothing in it changes. (A brand new install gets this month's salary written once, the way it always was.)
     */
    suspend fun ensureSalary(today: LocalDate = LocalDate.now()) {
        val p = prefs()
        if (!p.onboarded || p.cycleStarts.isNotBlank()) return
        val cycle = CycleMath.cycleFor(today, p.cycleStart)
        val d = salaryDateIn(cycle, p.salaryDay)
        if (d != null && p.salaryHeld != cycle.start.toEpochDay() && !today.isBefore(d)) postSalaryRecord(p, cycle, d, salaryFor(p, d))
        set("cycleStarts", CycleMath.formatArrivals(listOf(cycle.start.toEpochDay())))
    }

    /** Fresh start: writes this month's salary now (it has arrived), in the month that is running. */
    suspend fun postSalaryNow(today: LocalDate = LocalDate.now()) {
        ensureSalary(today)
        val p = prefs()
        val cycle = CycleMath.cycleFor(today, p.cycleStart)
        val d = salaryDateIn(cycle, p.salaryDay) ?: cycle.start
        postSalaryRecord(p, cycle, d, salaryFor(p, d))
    }

    /** When the next salary is expected and how many days late it is (0 = not late). */
    suspend fun salaryWatch(today: LocalDate = LocalDate.now()): Pair<LocalDate?, Int> {
        val p = prefs()
        return CycleMath.expectedArrival(p.cycleStart) to CycleMath.salaryLateDays(today, p.cycleStart)
    }

    /**
     * "Salary arrived": writes the salary on [day] and starts the new month that day. What was spent before [day] stays in the old month,
     * from [day] on it is the new one. Payments made early for next month on the day the salary was expected move to [day].
     * Returns false if [day] is not after the last month's start or is in the future.
     */
    suspend fun salaryArrived(day: LocalDate, amount: Double, today: LocalDate = LocalDate.now()): Boolean {
        ensureSalary(today)
        val p = prefs()
        val last = CycleMath.arrivalDays().lastOrNull() ?: return false
        val running = CycleMath.cycleFor(today, p.cycleStart)
        if (running.start.toEpochDay() == last && dao.countSource(Source.SALARY, running.start.toEpochDay(), running.nextStart.toEpochDay()) == 0 && amount > 0 && !day.isBefore(running.start) && !day.isAfter(today)) {
            // This month began without its salary (after "Start over"): the salary belongs to the month that is running.
            postSalaryRecord(p, running, day, amount)
            dao.put(SettingRow("salaryHeld", "0"))
            return true
        }
        if (!day.isAfter(LocalDate.ofEpochDay(last)) || day.isAfter(today) || amount <= 0) return false
        val expected = CycleMath.expectedArrival(p.cycleStart)
        CycleMath.setArrivals(CycleMath.arrivalDays() + day.toEpochDay())
        val cycle = CycleMath.cycleFor(day, p.cycleStart)
        db.withTransaction {
            val wallet = dao.wallets().firstOrNull { it.id == p.salaryWallet && !it.archived }?.id ?: defaultWallet(p)
            dao.insertTxn(Txn(type = TxType.INCOME, amount = amount, walletId = wallet, categoryId = categoryNamed("Salary", TxType.INCOME), note = "Salary", epochDay = day.toEpochDay(), source = Source.SALARY))
            if (expected != null && expected.isBefore(day)) {
                for (t in dao.txns(expected.toEpochDay(), expected.toEpochDay() + 1)) {
                    if (t.source == Source.BILL || t.source == Source.INSTALLMENT || t.source == Source.CIRCLE || t.source == Source.LOAN) dao.updateTxn(t.copy(epochDay = day.toEpochDay()))
                }
            }
            dao.put(SettingRow("cycleStarts", CycleMath.formatArrivals(CycleMath.arrivalDays())))
            dao.put(SettingRow("salaryHeld", "0"))
        }
        changed()
        return cycle.start == day
    }

    // ---------- Totals ----------

    /** Everything unpaid that falls due before [to], including anything overdue. */
    suspend fun upcoming(p: Prefs, to: LocalDate): List<Upcoming> {
        val out = ArrayList<Upcoming>()
        val epoch = LocalDate.ofEpochDay(0)
        for (b in dao.bills()) {
            val f = Frequency.parse(b.frequency)
            val est = estimate(b) * p.rateOf(b.currency)
            val first = LocalDate.ofEpochDay(b.nextDue)
            for (d in Recurrence.occurrences(first, f, b.everyN, first, to, b.anchorDay)) {
                out += Upcoming("BILL", b.id, b.name, Recurrence.describe(f, b.everyN), est, d, spread = Recurrence.isSpread(f, b.everyN))
            }
        }
        for (i in dao.installments()) {
            val plan = InstallmentPlan(i.amount, i.total, i.paid, LocalDate.ofEpochDay(i.firstDue))
            plan.unpaidDueIn(epoch, to).forEachIndexed { k, d ->
                out += Upcoming("INSTALLMENT", i.id, i.name, "${i.paid + k + 1} of ${i.total} · ${i.type}", i.amount, d)
            }
        }
        for (c in dao.circles()) {
            val circle = Circle(c.share, c.months, c.myTurn, c.paid, LocalDate.ofEpochDay(c.firstDue))
            circle.unpaidDueIn(epoch, to).forEachIndexed { k, d ->
                out += Upcoming("CIRCLE", c.id, "${c.name} share", "Month ${circle.dueMonthNumber(d)} of ${c.months}", c.share, d)
            }
        }
        val schedules = dao.loanInstallments().groupBy { it.loanId }
        for (l in dao.loans()) {
            if (l.closed) continue
            // Borrowed money that never came to the wallet counts in the budget only when the person chose so.
            if (!l.lent && !l.recordedIncome && !l.countInBudget) continue
            val all = schedules[l.id].orEmpty().sortedBy { it.dueDay }
            val done = all.count { it.remaining < 0.005 }
            all.filter { it.remaining >= 0.005 && it.dueDay < to.toEpochDay() }.forEachIndexed { k, r ->
                out += Upcoming(
                    "LOAN", l.id, if (l.lent) "${l.person} pays you back" else "Pay back ${l.person}",
                    if (all.size > 1) "${done + k + 1} of ${all.size}" else if (l.lent) "They owe you" else "You owe",
                    r.remaining, LocalDate.ofEpochDay(r.dueDay), incoming = l.lent,
                )
            }
        }
        return out.sortedBy { it.due }
    }

    /** Money in all wallets just before [startEpoch]: what you started with, plus income, minus spending, of every earlier day. */
    suspend fun cashBefore(p: Prefs, startEpoch: Long): Double {
        var total = dao.wallets().sumOf { it.opening * p.rateOf(it.currency) }
        for (t in dao.allTxns()) if (t.epochDay < startEpoch) when (t.type) {
            TxType.EXPENSE -> total -= t.base
            TxType.INCOME -> total += t.base
            TxType.TRANSFER -> {}
        }
        return total
    }

    suspend fun home(today: LocalDate = LocalDate.now()): HomeState {
        val p = prefs()
        val cycle = CycleMath.cycleFor(today, p.cycleStart)
        val t0 = today.toEpochDay()
        val txns = dao.txns(cycle.start.toEpochDay(), cycle.nextStart.toEpochDay())
        val income = txns.filter { it.type == TxType.INCOME }.sumOf { it.base }
        val spending = txns.filter { it.type == TxType.EXPENSE && !it.spread && it.epochDay <= t0 }
        val spentBefore = spending.filter { it.epochDay < t0 }.sumOf { it.base }
        val spentToday = spending.filter { it.epochDay == t0 }.sumOf { it.base }
        // An exceptional one-off still comes off the balance, but it is not part of the usual everyday pace.
        val everyday = spending.filter { it.source == Source.NONE && !it.exceptional }.sumOf { it.base }
        // Bills, installments, circle shares and loan payments cover the whole month: they leave the budget but are no day's own spending.
        fun fixed(t: Txn) = t.source == Source.BILL || t.source == Source.INSTALLMENT || t.source == Source.CIRCLE || t.source == Source.LOAN
        val salaryPosted = txns.any { it.source == Source.SALARY }
        val salaryExpected = salaryDateIn(cycle, p.salaryDay)?.let { sd -> if (!salaryPosted) salaryFor(p, sd) else 0.0 } ?: 0.0
        val all = upcoming(p, cycle.nextStart.plusDays(35))
        val commitments = all.filter { !it.incoming && !it.spread && it.due.isBefore(cycle.nextStart) }.sumOf { it.amount }
        val setAside = dao.bills().filter { Recurrence.isSpread(Frequency.parse(it.frequency), it.everyN) }
            .sumOf { Recurrence.monthlyShare(it.amount * p.rateOf(it.currency), Frequency.parse(it.frequency), it.everyN) } + p.savingsPerMonth + p.goals.sumOf { it.monthly }
        val groceries = if (p.household > 0) categoryNamed("Groceries", TxType.EXPENSE) else null
        val householdSpent = if (groceries != null) spending.filter { it.source == Source.NONE && !it.exceptional && it.categoryId == groceries }.sumOf { it.base } else 0.0
        val result = Budget.compute(
            BudgetInput(
                cycle = cycle, today = today, incomeReceived = income, salaryExpected = salaryExpected, setAside = setAside,
                spentBeforeToday = spentBefore, spentToday = spentToday, commitments = commitments, everydaySpent = everyday,
                household = p.household, householdSpent = householdSpent,
                // Available starts from the money really in the account before this month (it can be less than zero), not from a typed carry.
                carryIn = cashBefore(p, cycle.start.toEpochDay()),
            )
        )
        val streak = streakNow(p, today, result, cycle)
        val perDay = spending.filter { !fixed(it) }.groupBy { it.epochDay }.mapValues { e -> e.value.sumOf { it.base } }
        val days = cycle.days().filter { !it.isAfter(today) }.map { it to (perDay[it.toEpochDay()] ?: 0.0) }

        // 1.34: reserved money, free money, the "money runs out" guess and the gentle alerts.
        val cats = dao.categories().associateBy { it.id }
        val reserves = reserveViews(p, cycle, today, cats)
        val counted = reserves.filter { Reserves.counts(it.reserve, cycle.nextStart.toEpochDay()) }
        // Household shopping kept apart each month is a reserve too: what is left of it comes off the free money.
        val householdLeft = if (p.household > 0) (p.household - householdSpent).coerceAtLeast(0.0) else 0.0
        val reserved = counted.sumOf { it.remaining } + householdLeft
        val usualPerDay = cycle.days().filter { !it.isAfter(today) }.map { d ->
            spending.filter { it.epochDay == d.toEpochDay() && it.source == Source.NONE && !it.exceptional }.sumOf { it.base }
        }
        val rate = Pace.rate(usualPerDay)
        val dayIndex = cycle.dayIndex(today)
        val onceReserved = counted.filter { !it.reserve.gradual }.sumOf { it.remaining }
        val runOut = Pace.runOutIn(result.left - onceReserved, rate, result.daysLeft, dayIndex)
        var paceShown: PaceAlert? = null
        var leakShown: Leak? = null
        if (p.gentleAlerts) {
            val cs = cycle.start.toEpochDay()
            val pa = Alerts.pace(dayIndex, cycle.lengthDays, result.flexSpent, result.flexTotal)
            val (ps, paceShow) = AlertGate.check(p.paceAlert, cs, t0, pa != null)
            if (ps != p.paceAlert) dao.put(SettingRow("paceAlert", ps))
            if (paceShow) paceShown = pa
            val lk = leakNow(p, cycle, spending, cats, result.budget)
            val (ls, leakShow) = AlertGate.check(p.leakAlert, cs, t0, lk != null)
            if (ls != p.leakAlert) dao.put(SettingRow("leakAlert", ls))
            if (leakShow) leakShown = lk
        }
        return HomeState(
            prefs = p, cycle = cycle, today = today, budget = result, days = days,
            dayReference = rate,
            upcoming = all.filter { it.due.isBefore(today.plusDays(35)) }, setAside = setAside, income = income, salaryExpected = salaryExpected, streak = streak,
            reserved = reserved, free = Reserves.free(result.left, reserved), reserves = reserves, householdLeft = householdLeft,
            usualDay = rate, runOutDays = runOut, predictionReady = dayIndex >= Pace.MIN_DAYS && rate > 0,
            paceAlert = paceShown, leak = leakShown,
        )
    }

    private fun topAndLeaf(id: Long?, cats: Map<Long, Category>): Set<Long> {
        if (id == null) return emptySet()
        return setOfNotNull(id, cats[id]?.parentId)
    }

    /** Every reserve with what was really spent from it (spending in its category, not counting bills and instalments). */
    private suspend fun reserveViews(p: Prefs, cycle: Cycle, today: LocalDate, cats: Map<Long, Category>): List<ReserveView> {
        if (p.reserves.isEmpty()) return emptyList()
        val from = p.reserves.minOf { it.createdDay }.coerceAtMost(cycle.start.toEpochDay())
        val rows = dao.txns(from, today.toEpochDay() + 1)
            .filter { it.type == TxType.EXPENSE && !it.spread && it.source == Source.NONE }
            .map { SpendRow(it.epochDay, topAndLeaf(it.categoryId, cats), it.base) }
        return p.reserves.map { r ->
            val m = Reserves.matched(r, rows, cycle.start.toEpochDay(), today.toEpochDay())
            ReserveView(r, m, Reserves.remaining(r, m), r.categoryId?.let { cats[it]?.name })
        }
    }

    /** The layer of a category: your own choice for it or its parent, else the default by name. */
    private fun tierOf(id: Long?, cats: Map<Long, Category>, p: Prefs): Tier {
        val c = id?.let { cats[it] } ?: return Tier.OPTIONAL
        val parent = c.parentId?.let { cats[it] }
        return p.tiers[c.id] ?: parent?.let { p.tiers[it.id] } ?: Tiers.defaultFor(c.name, parent?.name)
    }

    /** Big monthly items to compare the small spending with: bills (monthly share), instalments and circle shares still running. */
    private suspend fun monthlyCommitments(p: Prefs): List<Pair<String, Double>> {
        val out = ArrayList<Pair<String, Double>>()
        for (b in dao.bills()) out += b.name to Recurrence.monthlyShare(b.amount * p.rateOf(b.currency), Frequency.parse(b.frequency), b.everyN)
        for (i in dao.installments()) if (i.paid < i.total) out += i.name to i.amount
        for (c in dao.circles()) if (c.paid < c.months) out += c.name to c.share
        return out.filter { it.second > 0 }
    }

    private suspend fun leakNow(p: Prefs, cycle: Cycle, spending: List<Txn>, cats: Map<Long, Category>, budget: Double): Leak? {
        val small = Leaks.smallLimit(budget)
        val groups = spending.filter { it.source == Source.NONE && it.base <= small && tierOf(it.categoryId, cats, p) == Tier.OPTIONAL }
            .groupBy { it.categoryId }
            .map { (id, l) -> LeakGroup(id?.let { cats[it]?.name } ?: "Other", l.size, l.sumOf { it.base }) }
        return Leaks.detect(groups, monthlyCommitments(p))
    }

    // ----- Reserved money -----

    suspend fun saveReserve(r: Reserve) {
        val list = prefs().reserves
        val next = if (r.id == 0L) list + r.copy(id = Reserves.nextId(list)) else list.map { if (it.id == r.id) r else it }
        dao.put(SettingRow("reserves", Reserves.format(next)))
        changed()
    }

    suspend fun deleteReserve(id: Long) {
        dao.put(SettingRow("reserves", Reserves.format(prefs().reserves.filter { it.id != id })))
        changed()
    }

    suspend fun reserveDone(id: Long) {
        dao.put(SettingRow("reserves", Reserves.format(prefs().reserves.map { if (it.id == id) it.copy(done = true) else it })))
        changed()
    }

    /** What the home screen would show if [r] were added: used by the add screen's preview. */
    suspend fun reserveCategories(): List<Category> = dao.categories().filter { !it.archived && it.kind == TxType.EXPENSE && it.parentId == null }

    // ----- 1.35: spending path, matching a wallet, suggestions -----

    /** Everyday spending: no bills, instalments, loans, piggy, spread bills or exceptional ones. */
    private fun isEveryday(t: Txn) = t.type == TxType.EXPENSE && !t.spread && t.source == Source.NONE && !t.exceptional

    suspend fun trajectory(today: LocalDate = LocalDate.now()): TrajectoryView {
        val p = prefs()
        val cycle = CycleMath.cycleFor(today, p.cycleStart)
        val all = dao.allTxns()
        val first = all.minOfOrNull { it.epochDay }
        val t0 = today.toEpochDay()
        val every = all.filter { isEveryday(it) }
        fun perDay(c: Cycle) = every.filter { it.epochDay >= c.start.toEpochDay() && it.epochDay < c.nextStart.toEpochDay() }
            .groupBy { it.epochDay }.mapValues { e -> e.value.sumOf { it.base } }
        val past = ArrayList<PastCycle>()
        var c = cycle
        repeat(12) {
            c = c.previous(p.cycleStart)
            val pc = PastCycle(c.start.toEpochDay(), c.lengthDays, perDay(c))
            if (Trajectory.isFull(pc, first, t0)) past.add(0, pc)
        }
        val result = Trajectory.compute(cycle.start.toEpochDay(), cycle.lengthDays, t0, perDay(cycle), past)
        val exceptional = all.filter {
            it.type == TxType.EXPENSE && !it.spread && it.source == Source.NONE && it.exceptional &&
                it.epochDay >= cycle.start.toEpochDay() && it.epochDay <= t0
        }
        val pins = exceptional.map { it.epochDay - cycle.start.toEpochDay() + 1 }.map { it.toInt() }
        // The earlier month at the same point (for the plain comparison while there is not enough history).
        val dayIndex = result.dayIndex
        val prev = past.lastOrNull()
        val prevSame = prev?.let { pc -> Trajectory.cumulative(pc.startDay, pc.length, pc.perDay).let { cum -> cum.getOrNull(dayIndex - 1) ?: cum.lastOrNull() } }
        val left = home(today).budget.left
        return TrajectoryView(result, cycle.start.toEpochDay(), cycle.lengthDays, exceptional.sumOf { it.base }, pins, prevSame, left)
    }

    suspend fun walletBalance(walletId: Long, today: LocalDate = LocalDate.now()): Double {
        val p = prefs()
        val last = today.toEpochDay()
        var total = dao.wallets().firstOrNull { it.id == walletId }?.let { it.opening * p.rateOf(it.currency) } ?: 0.0
        for (t in dao.allTxns()) if (t.epochDay <= last) when (t.type) {
            TxType.EXPENSE -> if (t.walletId == walletId) total -= t.base
            TxType.INCOME -> if (t.walletId == walletId) total += t.base
            TxType.TRANSFER -> { if (t.walletId == walletId) total -= t.base; if (t.toWalletId == walletId) total += t.base }
        }
        return total
    }

    /** Records on this wallet from its last match (or the last 30 days) until today. */
    suspend fun reconcileRecords(walletId: Long, today: LocalDate = LocalDate.now()): List<Txn> {
        val last = Reconcile.lastDay(prefs().reconciles, walletId)
        val mine = dao.allTxns().filter { it.walletId == walletId || it.toWalletId == walletId }
        return Reconcile.since(mine, last, today.toEpochDay(), { it.epochDay })
    }

    private suspend fun logReconcile(e: ReconcileEntry) {
        dao.put(SettingRow("reconciles", Reconcile.format(Reconcile.add(prefs().reconciles, e))))
    }

    /** The balance already matches (or a missing record was added): only write it down. */
    suspend fun reconcileMatched(walletId: Long, kind: String = Reconcile.MATCH, today: LocalDate = LocalDate.now()) {
        logReconcile(ReconcileEntry(today.toEpochDay(), walletId, kind, 0.0))
        changed()
    }

    /**
     * An explicit fix: the wallet's balance becomes [actual] (in the main currency). It is not spending and not income,
     * so nothing in the month, the pace or the range changes. Written in the match log with its amount.
     */
    suspend fun reconcileAdjust(walletId: Long, actual: Double, note: String, today: LocalDate = LocalDate.now()) {
        val p = prefs()
        val w = dao.wallets().firstOrNull { it.id == walletId } ?: return
        val delta = actual - walletBalance(walletId, today)
        if (Reconcile.isMatched(delta)) { reconcileMatched(walletId, today = today); return }
        dao.updateWallet(w.copy(opening = w.opening + delta / p.rateOf(w.currency)))
        logReconcile(ReconcileEntry(today.toEpochDay(), walletId, Reconcile.ADJUST, delta, note))
        changed()
    }

    /** Bills and reserves already there, so the same thing is not suggested twice. */
    suspend fun repeatSuggestions(today: LocalDate = LocalDate.now()): List<RepeatSuggestion> {
        val p = prefs()
        val obs = dao.allTxns().filter { isEveryday(it) && it.note.isNotBlank() }.map { Obs(it.epochDay, it.base, it.note, it.categoryId) }
        val bills = dao.bills().map { KnownItem(it.name, it.categoryId, it.amount * p.rateOf(it.currency)) }
        val reserves = p.reserves.filter { !it.done }.map { KnownItem(it.name, it.categoryId, it.amount) }
        return Recurring.detect(obs, bills, reserves, p.repeatDismissed, today.toEpochDay())
    }

    suspend fun dismissRepeat(s: RepeatSuggestion) {
        val next = (prefs().repeatDismissed + Recurring.dismissKey(s)).toList().takeLast(200)
        dao.put(SettingRow("repeatDismissed", next.joinToString("\n")))
        changed()
    }

    /** The newest recent expense that looks exceptional and was not decided yet, with how many usual days it is. */
    suspend fun exceptionalSuggestion(today: LocalDate = LocalDate.now()): Pair<Txn, Unusual.Verdict>? {
        val p = prefs()
        val t0 = today.toEpochDay()
        val all = dao.allTxns()
        val every = all.filter { isEveryday(it) }
        val candidates = every.filter { it.epochDay in (t0 - 3)..t0 && it.id !in p.exceptionalDismissed }.sortedByDescending { it.id }
        for (t in candidates) {
            val perDay = every.filter { it.id != t.id && it.epochDay < t.epochDay }.groupBy { it.epochDay }.mapValues { e -> e.value.sumOf { it.base } }
            Unusual.check(t.base, t.epochDay, perDay)?.let { return t to it }
        }
        return null
    }

    suspend fun markExceptional(t: Txn, yes: Boolean) {
        if (yes) saveTxn(t.copy(exceptional = true))
        else {
            dao.put(SettingRow("exceptionalDismissed", (prefs().exceptionalDismissed + t.id).toList().takeLast(300).joinToString(",")))
            changed()
        }
    }

    // ----- Gentle alerts -----

    suspend fun closeAlert(kind: String, today: LocalDate = LocalDate.now()) {
        val p = prefs()
        val cs = CycleMath.cycleFor(today, p.cycleStart).start.toEpochDay()
        val key = if (kind == "pace") "paceAlert" else "leakAlert"
        val old = if (kind == "pace") p.paceAlert else p.leakAlert
        dao.put(SettingRow(key, AlertGate.close(old, cs, today.toEpochDay())))
        changed()
    }

    // ----- Spending layers -----

    suspend fun setTier(categoryId: Long, tier: Tier) {
        val m = prefs().tiers.toMutableMap()
        m[categoryId] = tier
        dao.put(SettingRow("tiers", Tiers.format(m)))
        changed()
    }

    /** This month's spending split into fixed, essential and optional. Piggy bank moves and salary are not spending. */
    suspend fun layers(offset: Int = 0, today: LocalDate = LocalDate.now()): Layers {
        val p = prefs()
        val cats = dao.categories().associateBy { it.id }
        val cycle = CycleMath.cycleFor(today, p.cycleStart).let { c -> var x = c; repeat(offset) { x = CycleMath.cycleFor(x.start.minusDays(1), p.cycleStart) }; x }
        val spend = dao.txns(cycle.start.toEpochDay(), cycle.nextStart.toEpochDay())
            .filter { it.type == TxType.EXPENSE && !it.spread && it.source != Source.PIGGY && it.source != Source.SALARY }
        val items = ArrayList<LayerItem>()
        val fixedNames = mapOf(Source.BILL to "Bills", Source.INSTALLMENT to "Installments", Source.CIRCLE to "Gam'eya", Source.LOAN to "Loan payments")
        for ((src, name) in fixedNames) {
            val sum = spend.filter { it.source == src }.sumOf { it.base }
            if (sum > 0) items += LayerItem(null, name, sum, Tier.FIXED)
        }
        spend.filter { it.source == Source.NONE }.groupBy { it.categoryId }.forEach { (id, l) ->
            items += LayerItem(id, id?.let { cats[it]?.name } ?: "Other", l.sumOf { it.base }, tierOf(id, cats, p))
        }
        val tiers = Tier.values().map { t ->
            val mine = items.filter { it.tier == t }.sortedByDescending { it.amount }
            TierSummary(t, mine.sumOf { it.amount }, mine.map { TierItem(it.name, it.amount) })
        }
        return Layers(items.sumOf { it.amount }, tiers, items.sortedByDescending { it.amount })
    }

    // ----- Which days of the week -----

    suspend fun weekdays(today: LocalDate = LocalDate.now()): Weekdays.Result? {
        val perDay = HashMap<Long, Double>()
        for (t in dao.allTxns()) if (t.type == TxType.EXPENSE && !t.spread && t.source == Source.NONE && !t.exceptional) perDay[t.epochDay] = (perDay[t.epochDay] ?: 0.0) + t.base
        return Weekdays.distribution(perDay, today.toEpochDay())
    }

    // ----- Buying power -----

    /** Everyday spending so far this month against the same days last month; prices come from the daily saved dollar and gold prices. */
    suspend fun power(today: LocalDate = LocalDate.now()): PowerView {
        val p = prefs()
        val cycle = CycleMath.cycleFor(today, p.cycleStart)
        val prev = CycleMath.cycleFor(cycle.start.minusDays(1), p.cycleStart)
        val days = cycle.dayIndex(today).coerceAtLeast(1)
        suspend fun everyday(from: Long, to: Long) = dao.txns(from, to).filter { it.type == TxType.EXPENSE && !it.spread && it.source == Source.NONE && !it.exceptional }.sumOf { it.base }
        val now = everyday(cycle.start.toEpochDay(), today.toEpochDay() + 1)
        val before = everyday(prev.start.toEpochDay(), prev.start.toEpochDay() + days)
        val usd = (if (p.autoRates) p.onlineRates["USD"] else null) ?: p.rates["USD"] ?: 0.0
        val nowSnap = PriceSnap(today.toEpochDay(), usd, p.gold["21"] ?: 0.0)
        val beforeSnap = Power.priceIn(p.priceLog, prev.start.toEpochDay(), prev.nextStart.toEpochDay() - 1)
        return PowerView(Power.change(now, before, nowSnap, beforeSnap), now, before, days)
    }

    // ----- Decision simulator -----

    /** What the plan leaves in each of the next months (month number, money left), for the simulator. */
    suspend fun planAhead(today: LocalDate = LocalDate.now()): List<Pair<Int, Double>> {
        val nowYm = Ym.of(today)
        return monthPlan(0, 36, today).filter { it.ym > nowYm }.map { it.ym to it.remaining }
    }

    private suspend fun streakNow(p: Prefs, today: LocalDate, b: BudgetResult, cycle: Cycle): StreakResult? {
        if (b.flexTotal <= 0) return null
        val t0 = today.toEpochDay()
        val all = dao.allTxns().filter { it.type == TxType.EXPENSE && !it.spread && it.source == Source.NONE }
        val first = all.minOfOrNull { it.epochDay } ?: return null
        if (t0 - first < 2) return null
        val groceries = if (p.household > 0) categoryNamed("Groceries", TxType.EXPENSE) else null
        val perDay = all.filter { it.epochDay in (t0 - 130)..t0 && (groceries == null || it.categoryId != groceries) }
            .groupBy { it.epochDay }.mapValues { e -> e.value.sumOf { it.base } }
        return Streak.compute(perDay, t0, b.flexTotal / cycle.lengthDays * 7, first)
    }

    /** Current balance of every wallet, in the base currency. */
    fun balancesFlow(): Flow<Map<Long, Double>> = combine(dao.walletsFlow(), dao.allTxnsFlow(), prefsFlow()) { ws, txns, p ->
        val m = HashMap<Long, Double>()
        for (w in ws) m[w.id] = w.opening * p.rateOf(w.currency)
        for (t in txns) when (t.type) {
            TxType.EXPENSE -> m[t.walletId] = (m[t.walletId] ?: 0.0) - t.base
            TxType.INCOME -> m[t.walletId] = (m[t.walletId] ?: 0.0) + t.base
            TxType.TRANSFER -> {
                m[t.walletId] = (m[t.walletId] ?: 0.0) - t.base
                t.toWalletId?.let { m[it] = (m[it] ?: 0.0) + t.base }
            }
        }
        m
    }

    // ---------- Planning ----------

    suspend fun planData(today: LocalDate = LocalDate.now()): PlanData {
        val h = home(today)
        val p = h.prefs
        val cats = dao.categories().associateBy { it.id }
        fun top(id: Long?): String? = id?.let { cats[it] }?.let { c -> (c.parentId?.let { cats[it] } ?: c).name }
        suspend fun totals(from: LocalDate, toExclusive: LocalDate, upTo: LocalDate? = null): Map<String, Double> =
            dao.txns(from.toEpochDay(), toExclusive.toEpochDay())
                .filter { it.type == TxType.EXPENSE && !it.spread && (upTo == null || it.epochDay <= upTo.toEpochDay()) }
                .groupBy { top(it.categoryId) ?: "Other" }.mapValues { e -> e.value.sumOf { it.base } }
        val now = totals(h.cycle.start, h.cycle.nextStart, today)
        val past = ArrayList<Map<String, Double>>()
        var c = h.cycle
        repeat(3) { c = c.previous(p.cycleStart); past += totals(c.start, c.nextStart) }
        val withData = past.filter { it.isNotEmpty() }
        val stats = (now.keys + withData.flatMap { it.keys }).distinct().map { name ->
            CatStat(name, now[name] ?: 0.0, if (withData.isEmpty()) 0.0 else withData.sumOf { it[name] ?: 0.0 } / withData.size)
        }.sortedByDescending { maxOf(it.usual, it.spentSoFar) }
        val everyday = dao.txns(h.cycle.start.toEpochDay(), today.toEpochDay() + 1)
            .filter { it.type == TxType.EXPENSE && !it.spread && it.source == Source.NONE && !it.exceptional }.sumOf { it.base }
        val postponable = h.upcoming.filter { it.kind == "BILL" && !it.incoming && !it.spread && it.due.isAfter(today) && it.due.isBefore(h.cycle.nextStart) }
            .map { Planning.Postponable(it.title, it.amount, it.due) }
        return PlanData(h, stats, everyday, h.cycle.dayIndex(today), postponable)
    }

    // ---------- Month plan ----------

    /** The month-by-month plan: [past] finished months from what really happened, this month as what happened plus what is still due, then [future] months of what is expected. */
    suspend fun monthPlan(past: Int = 3, future: Int = 12, today: LocalDate = LocalDate.now()): List<PlanMonth> {
        val p = prefs()
        val nowYm = Ym.of(today)
        val input = PlanInput(
            salaryBase = p.salary, salarySteps = p.salarySteps, livingBase = p.livingBase, livingOverrides = p.livingOverrides,
            bills = dao.bills().map {
                PlanBill(
                    it.name, it.amount * p.rateOf(it.currency), Frequency.parse(it.frequency), it.everyN,
                    LocalDate.ofEpochDay(it.nextDue), it.anchorDay,
                )
            },
            installments = dao.installments().map {
                PlanInstallment(
                    it.name, it.amount, it.total, it.paid, LocalDate.ofEpochDay(it.firstDue), it.type.equals("Credit card", ignoreCase = true),
                )
            },
            circles = dao.circles().map {
                PlanCircle(it.name, it.share, it.months, it.myTurn, it.paid, LocalDate.ofEpochDay(it.firstDue), it.payoutReceived)
            },
            loans = dao.loanInstallments().let { all ->
                val byLoan = all.groupBy { it.loanId }
                dao.loans().filter { !it.closed && (it.lent || it.recordedIncome || it.countInBudget) }.flatMap { l ->
                    // One line per unpaid instalment, so every future month shows its own repayment.
                    byLoan[l.id].orEmpty().filter { it.remaining >= 0.005 }.map { PlanLoan(l.person, it.remaining, LocalDate.ofEpochDay(it.dueDay), l.lent) }
                }
            },
        )
        val projected = MonthPlanner.project(input, nowYm, future + 1).associateBy { it.ym }
        val rows = ArrayList<PlanMonth>()
        for (ym in (nowYm - past)..(nowYm + future)) {
            val from = Ym.start(ym).toEpochDay()
            val to = Ym.endExclusive(ym).toEpochDay()
            val tx = dao.txns(from, to).filter { it.type != TxType.TRANSFER }
            val a = actualMonth(ym, tx)
            val proj = projected[ym]
            rows += when {
                ym < nowYm -> a
                proj == null -> a
                else -> {
                    // This month: what already happened plus what is still due (unpaid things only), and living cost is the bigger of the plan and what was spent.
                    proj.copy(
                        salary = a.salary + (if (a.salary > 0) 0.0 else proj.salary),
                        payout = a.payout + proj.payout,
                        loansIn = a.loansIn + proj.loansIn,
                        bills = a.bills + proj.bills,
                        installments = a.installments + proj.installments,
                        cards = a.cards + proj.cards,
                        circleShares = a.circleShares + proj.circleShares,
                        loansOut = a.loansOut + proj.loansOut,
                        living = maxOf(proj.living, a.living),
                    )
                }
            }
        }
        return MonthPlanner.withCumulative(rows)
    }

    private fun actualMonth(ym: Int, tx: List<Txn>): PlanMonth {
        val inc = tx.filter { it.type == TxType.INCOME }
        val exp = tx.filter { it.type == TxType.EXPENSE }
        fun sum(l: List<Txn>, src: String) = l.filter { it.source == src }.sumOf { it.base }
        val payout = sum(inc, Source.CIRCLE)
        val loansIn = sum(inc, Source.LOAN)
        val committedSources = setOf(Source.BILL, Source.INSTALLMENT, Source.CIRCLE, Source.LOAN, Source.PIGGY)
        return PlanMonth(
            ym = ym, actual = true,
            salary = inc.sumOf { it.base } - payout - loansIn - sum(inc, Source.PIGGYOUT),
            payout = payout, loansIn = loansIn,
            bills = sum(exp, Source.BILL), installments = sum(exp, Source.INSTALLMENT), cards = 0.0,
            circleShares = sum(exp, Source.CIRCLE), loansOut = sum(exp, Source.LOAN),
            living = exp.filter { it.source !in committedSources }.sumOf { it.base },
        )
    }

    // ---------- Tags (projects) ----------

    suspend fun allTags(): List<String> =
        dao.allTxns().flatMap { it.tagList }.groupingBy { it }.eachCount().entries.sortedByDescending { it.value }.map { it.key }

    suspend fun tagStats(): List<TagStat> {
        val cats = dao.categories().associateBy { it.id }
        fun top(id: Long?): String = id?.let { cats[it] }?.let { c -> (c.parentId?.let { cats[it] } ?: c).name } ?: "No category"
        val out = LinkedHashMap<String, MutableList<Txn>>()
        for (t in dao.allTxns()) { if (t.type == TxType.TRANSFER) continue; for (g in t.tagList) out.getOrPut(g) { ArrayList() } += t }
        return out.map { (name, l) ->
            val exp = l.filter { it.type == TxType.EXPENSE }
            TagStat(name, exp.sumOf { it.base }, l.filter { it.type == TxType.INCOME }.sumOf { it.base }, l.size,
                exp.groupBy { top(it.categoryId) }.mapValues { e -> e.value.sumOf { it.base } }.entries.sortedByDescending { it.value }.map { it.key to it.value },
                l.maxOf { it.epochDay })
        }.sortedByDescending { it.last }
    }

    suspend fun txnsWithTag(tag: String): List<Txn> = dao.allTxns().filter { tag in it.tagList }.sortedByDescending { it.epochDay }

    suspend fun renameTag(from: String, to: String) {
        val n = Tags.normalize(listOf(to)).firstOrNull() ?: return
        for (t in dao.allTxns()) if (from in t.tagList) dao.updateTxn(t.copy(tags = Tags.join(t.tagList.map { if (it == from) n else it })))
        changed()
    }

    suspend fun removeTag(name: String) {
        for (t in dao.allTxns()) if (name in t.tagList) dao.updateTxn(t.copy(tags = Tags.join(t.tagList - name)))
        changed()
    }

    // ---------- Pay a whole group at once ----------

    /** Payments of each group (provider, credit cards, gam'eya, bills...) due up to the end of the month that contains [monthStart]. */
    suspend fun groupPayments(monthStart: LocalDate): List<PayGroup> {
        val p = prefs()
        val end = CycleMath.cycleFor(monthStart, p.cycleStart).nextStart
        val groups = LinkedHashMap<String, Pair<String, MutableList<PayItem>>>()
        fun add(key: String, title: String, item: PayItem) { groups.getOrPut(key) { title to ArrayList() }.second += item }
        for (b in dao.bills()) {
            val n = Recurrence.occurrences(LocalDate.ofEpochDay(b.nextDue), Frequency.parse(b.frequency), b.everyN, LocalDate.ofEpochDay(b.nextDue), end, b.anchorDay).size
            if (n > 0) add(if (b.kind == "SUB") "subs" else "bills", if (b.kind == "SUB") "Subscriptions" else "Bills", PayItem("BILL", b.id, b.name, n, estimate(b) * p.rateOf(b.currency) * n))
        }
        for (i in dao.installments()) {
            val n = InstallmentPlan(i.amount, i.total, i.paid, LocalDate.ofEpochDay(i.firstDue)).unpaidDueIn(LocalDate.of(1970, 1, 1), end).size
            if (n == 0) continue
            val card = i.type.equals("credit card", true)
            val label = i.provider.trim().ifEmpty { i.type }
            add(if (card) "cards" else "p:" + label.lowercase(), if (card) "Credit cards" else label, PayItem("INSTALLMENT", i.id, i.name, n, i.amount * n))
        }
        for (c in dao.circles()) {
            val n = Circle(c.share, c.months, c.myTurn, c.paid, LocalDate.ofEpochDay(c.firstDue)).unpaidDueIn(LocalDate.of(1970, 1, 1), end).size
            if (n > 0) add("circles", "Gam'eya", PayItem("CIRCLE", c.id, c.name, n, c.share * n))
        }
        return groups.map { (k, v) -> PayGroup(k, v.first, v.second) }.sortedByDescending { it.total }
    }

    /** Marks every item of a group as paid. Returns what is needed to undo it. */
    suspend fun payGroup(g: PayGroup, day: LocalDate? = null): PayUndo {
        val before = dao.allTxns().map { it.id }.toSet()
        val billDue = ArrayList<Pair<Long, Long>>()
        for (item in g.items) repeat(item.n) {
            when (item.kind) {
                "BILL" -> dao.bill(item.id)?.let { b -> billDue += b.id to b.nextDue; payBill(b, item.each, day ?: LocalDate.now()) }
                "INSTALLMENT" -> dao.installment(item.id)?.let { x -> payInstallment(x, day) }
                "CIRCLE" -> dao.circle(item.id)?.let { x -> payCircle(x, day) }
            }
        }
        return PayUndo(dao.allTxns().filter { it.id !in before }.map { it.id }, billDue)
    }

    suspend fun undoPayGroup(u: PayUndo) {
        for (id in u.txnIds.reversed()) dao.txn(id)?.let { deleteTxn(it) }
        for ((id, due) in u.billDue.reversed()) dao.bill(id)?.let { dao.updateBill(it.copy(nextDue = due)) }
        changed()
    }

    // ---------- Wealth ----------

    /** The log behind the Available balance and Everything I own, worked out from the same data as the two numbers. */
    suspend fun explain(today: LocalDate = LocalDate.now()): ExplainView {
        val p = prefs()
        val h = home(today)
        val w = wealth()
        val b = h.budget
        val t0 = today.toEpochDay()
        val start = h.cycle.start.toEpochDay()
        val next = h.cycle.nextStart.toEpochDay()
        val names = dao.categories().associate { it.id to it.name }
        val txns = dao.allTxns()
        fun item(t: Txn) = ExItem(
            t.note.ifBlank { names[t.categoryId] ?: "Other" }, LocalDate.ofEpochDay(t.epochDay), t.base,
            transactionId = t.id,
            direction = if (t.type == TxType.INCOME) 1 else if (t.type == TxType.EXPENSE) -1 else 0,
        )
        val inCycle = txns.filter { it.epochDay in start until next }
        val incomeCycle = inCycle.filter { it.type == TxType.INCOME }
        val spentCycle = inCycle.filter { it.type == TxType.EXPENSE && !it.spread && it.epochDay <= t0 }
        val future = incomeCycle.filter { it.epochDay > t0 }
        val spreadPaid = inCycle.filter { it.type == TxType.EXPENSE && it.spread && it.epochDay <= t0 }
        val beforeCycle = txns.filter { it.epochDay < start && it.type != TxType.TRANSFER }
        val openingAfterCorrections = dao.wallets().sumOf { it.opening * p.rateOf(it.currency) }
        val adjustments = p.reconciles.filter { it.kind == Reconcile.ADJUST }
        val correctionTotal = adjustments.sumOf { it.amount }
        val opening = openingAfterCorrections - correctionTotal
        val beforeCycleItems = listOf(ExItem("Starting balance (older corrections are inside it)", null, opening, direction = 1)) +
            beforeCycle.sortedByDescending { it.epochDay }.map(::item)
        val commitItems = upcoming(p, h.cycle.nextStart.plusDays(35)).filter { !it.incoming && !it.spread && it.due.isBefore(h.cycle.nextStart) }
            .map { ExItem(it.title, it.due, it.amount, direction = -1, destination = "commitments") }
        val setAsideItems = ArrayList<ExItem>()
        for (bl in dao.bills()) {
            val f = Frequency.parse(bl.frequency)
            if (Recurrence.isSpread(f, bl.everyN)) setAsideItems += ExItem(bl.name, null, Recurrence.monthlyShare(bl.amount * p.rateOf(bl.currency), f, bl.everyN), direction = -1, destination = "commitments")
        }
        if (p.savingsPerMonth > 0) setAsideItems += ExItem("Savings", null, p.savingsPerMonth, direction = -1, destination = "income")
        for (g in p.goals) if (g.monthly > 0) setAsideItems += ExItem(g.name, null, g.monthly, direction = -1, destination = "goals")

        val cashBeforeLine = cashBefore(p, start)
        val availableLines = listOf(
            ExLine("Income received this month", h.income, "Counts every income dated in this month", incomeCycle.sortedByDescending { it.epochDay }.map(::item)),
            ExLine("Money from before this month", cashBeforeLine - correctionTotal, if (cashBeforeLine < -0.005) "Below zero: more was spent before this month than the starting balance and income you recorded. Open the line, then add the missing starting balance or income" else "What you had when this month started: starting balance plus earlier income, minus earlier spending", beforeCycleItems),
            ExLine("Balance corrections", correctionTotal, "Saved separately; not counted as income or spending", adjustments.map {
                ExItem(it.note.ifBlank { "Balance correction" }, LocalDate.ofEpochDay(it.day), Math.abs(it.amount), direction = if (it.amount >= 0) 1 else -1)
            }),
            ExLine("Salary still expected", h.salaryExpected, "Counted in the budget, but not in your account until it arrives"),
            ExLine("Set aside every month", -h.setAside, "Monthly share of yearly and quarterly bills, savings and goals", setAsideItems),
            ExLine("Spent so far this month", -b.spent, "Not counting bills paid from the set-aside money", spentCycle.sortedByDescending { it.epochDay }.map(::item)),
            ExLine("Bills and installments not paid yet", -b.committed, "Due before this month ends", commitItems),
        ).filter { Math.abs(it.amount) >= 0.005 || it.items.isNotEmpty() }

        val incomeAll = txns.filter { it.type == TxType.INCOME && it.epochDay <= t0 }
        val expenseAll = txns.filter { it.type == TxType.EXPENSE && it.epochDay <= t0 }
        val mineLines = listOf(
            ExLine("Balance you started with", opening, "The starting balance before later corrections"),
            ExLine("Balance corrections", correctionTotal, "Saved separately; not counted as income or spending", adjustments.map {
                ExItem(it.note.ifBlank { "Balance correction" }, LocalDate.ofEpochDay(it.day), Math.abs(it.amount), direction = if (it.amount >= 0) 1 else -1)
            }),
            ExLine("All income until today", incomeAll.sumOf { it.base }, incomeAll.size.toString() + " entries", incomeAll.sortedByDescending { it.epochDay }.map(::item)),
            ExLine("All spending until today", -expenseAll.sumOf { it.base }, expenseAll.size.toString() + " entries", expenseAll.sortedByDescending { it.epochDay }.map(::item)),
            ExLine("Money in my account", w.cash, bold = true),
            ExLine("In my piggy bank", w.piggyHeld),
            ExLine("Gold at today's price", w.gold),
        ).filter { Math.abs(it.amount) >= 0.005 || it.bold }

        val br = Explain.bridge(
            available = b.left, total = w.total, commitments = b.committed, setAside = h.setAside, salaryExpected = h.salaryExpected,
            futureIncome = future.sumOf { it.base }, spreadSpent = spreadPaid.sumOf { it.base },
            piggy = w.piggyHeld, gold = w.gold,
        )
        val bridgeLines = br.lines.map { l ->
            when (l.label) {
                "Income dated after today" -> ExLine(l.label, l.amount, "In the budget, not in your account until its date", future.map { item(it).copy(direction = -1) })
                "Spread bills already paid" -> ExLine(l.label, l.amount, "Taken from your account, not from this month's budget", spreadPaid.map(::item))
                "Salary not received yet" -> ExLine(l.label, l.amount, "In the budget, not in your account yet")
                "Bills and installments not paid yet" -> ExLine(l.label, l.amount, "Still in your account, already taken from the budget", commitItems.map { it.copy(direction = 1) })
                "Set aside every month" -> ExLine(l.label, l.amount, "Still in your account, already taken from the budget", setAsideItems.map { it.copy(direction = 1) })
                else -> ExLine(l.label, l.amount)
            }
        }
        return ExplainView(
            available = b.left, availableLines = availableLines, mine = w.total, mineLines = mineLines,
            bridge = bridgeLines, unexplained = br.unexplained, futureIncome = future.map(::item), spreadPaid = spreadPaid.map(::item),
        )
    }

    /** Money in all wallets, in the base currency. Records dated after today have not happened yet, so they are not counted. */
    suspend fun walletTotal(p: Prefs, today: LocalDate = LocalDate.now()): Double {
        // One balance: old wallets (even hidden ones) all add into it.
        var total = dao.wallets().sumOf { it.opening * p.rateOf(it.currency) }
        val last = today.toEpochDay()
        for (t in dao.allTxns()) if (t.epochDay <= last) when (t.type) {
            TxType.EXPENSE -> total -= t.base
            TxType.INCOME -> total += t.base
            TxType.TRANSFER -> {}
        }
        return total
    }

    /** What you own: the account balance, the piggy bank, and gold at today's price, also in dollars and gold. */
    suspend fun wealth(): WealthView {
        val p = prefs()
        val today = LocalDate.now()
        val last = today.toEpochDay()
        val cash = walletTotal(p, today)
        val gold = Gold.summary(p.goldBuys, p.gold)?.value ?: 0.0
        val txns = dao.allTxns()
        // Piggy money is already out of the account balance, so it is added back once. Gold has its own line.
        val piggyHeld = txns.filter { it.epochDay <= last && it.sourceId != Source.GOLD_BUCKET }
            .sumOf { when (it.source) { Source.PIGGY -> it.base; Source.PIGGYOUT -> -it.base; else -> 0.0 } }
        val total = cash + piggyHeld + gold
        val usdRate = p.rates["USD"] ?: p.onlineRates["USD"]
        val cycle = CycleMath.cycleFor(today, p.cycleStart)
        val posted = dao.countSource(Source.SALARY, cycle.start.toEpochDay(), cycle.nextStart.toEpochDay()) > 0
        val coming = salaryDateIn(cycle, p.salaryDay)?.let { sd -> if (!posted) salaryFor(p, sd) else 0.0 } ?: 0.0
        return WealthView(salaryComing = coming,
            cash = cash, piggyHeld = piggyHeld, gold = gold, total = total,
            dollars = Planning.inDollars(total, usdRate),
            goldGrams = Planning.inGoldGrams(total, p.gold["21"]),
            history = wealthHistory(p, txns, today),
        )
    }

    /** The chart is worked out from the account (not from saved snapshots), so a balance you fix by hand moves the whole line and nothing jumps. */
    private suspend fun wealthHistory(p: Prefs, txns: List<Txn>, today: LocalDate): List<WealthPoint> {
        val opening = dao.wallets().sumOf { it.opening * p.rateOf(it.currency) }
        val moves = ArrayList<Pair<Long, Double>>()
        for (t in txns) {
            val piggy = (t.source == Source.PIGGY || t.source == Source.PIGGYOUT) && t.sourceId != Source.GOLD_BUCKET
            if (piggy) continue // out of the account and into the piggy bank: you still own it
            when (t.type) {
                TxType.EXPENSE -> moves += t.epochDay to -t.base
                TxType.INCOME -> moves += t.epochDay to t.base
            }
        }
        for (b in p.goldBuys) p.gold[b.karat]?.let { moves += b.epochDay to b.grams * it }
        return WealthLog.derive(opening, moves, today.toEpochDay())
    }

    private suspend fun goldCategory(kind: String): Long {
        ensureSeeded()
        val name = if (kind == TxType.INCOME) "Gold sold" else "Gold"
        return categoryNamed(name, kind) ?: dao.insertCategory(Category(name = name, kind = kind, sort = 99))
    }

    /** Bought gold: it is written down, and (unless it was a gift or old gold) the money leaves the account. Saved, not spent. */
    suspend fun buyGold(karat: String, grams: Double, pricePerGram: Double, fromBalance: Boolean = true, epochDay: Long = LocalDate.now().toEpochDay()): Boolean {
        if (grams <= 0 || pricePerGram <= 0) return false
        val p = prefs()
        dao.put(SettingRow("goldBuys", Gold.format(p.goldBuys + GoldBuy(karat, grams, pricePerGram, epochDay))))
        if (fromBalance) dao.insertTxn(Txn(type = TxType.EXPENSE, amount = grams * pricePerGram, currency = p.baseCurrency, rate = 1.0, walletId = defaultWallet(p),
            categoryId = goldCategory(TxType.EXPENSE), note = "Gold bought: " + Money.fmt(grams) + " g karat " + karat, epochDay = epochDay, source = Source.PIGGY, sourceId = Source.GOLD_BUCKET))
        changed()
        return true
    }

    /** Sold gold: the grams leave the list (oldest first) and the money comes into the account. False when you don't hold that much. */
    suspend fun sellGold(karat: String, grams: Double, pricePerGram: Double, epochDay: Long = LocalDate.now().toEpochDay()): Boolean {
        if (grams <= 0 || pricePerGram <= 0) return false
        val p = prefs()
        val (rest, _) = Gold.sell(p.goldBuys, karat, grams) ?: return false
        dao.put(SettingRow("goldBuys", Gold.format(rest)))
        dao.insertTxn(Txn(type = TxType.INCOME, amount = grams * pricePerGram, currency = p.baseCurrency, rate = 1.0, walletId = defaultWallet(p),
            categoryId = goldCategory(TxType.INCOME), note = "Gold sold: " + Money.fmt(grams) + " g karat " + karat, epochDay = epochDay, source = Source.PIGGYOUT, sourceId = Source.GOLD_BUCKET))
        changed()
        return true
    }

    // ---------- Piggy bank and goals ----------

    /** Puts [amount] into the piggy bank (negative takes it out), dated today. */
    suspend fun piggyAdd(amount: Double) {
        if (amount == 0.0) return
        val p = prefs()
        val next = Piggy.add(p.piggy, LocalDate.now().toEpochDay(), amount)
        dao.put(SettingRow("piggy", Piggy.format(next)))
        changed()
    }

    suspend fun saveGoals(list: List<SavingsGoal>) {
        dao.put(SettingRow("goals", GoalList.format(list)))
        changed()
    }

    /** Adds to the main savings goal. The money also goes into the piggy bank, since it is saved. */
    suspend fun addToMainGoal(amount: Double) {
        if (amount <= 0) return
        val p = prefs()
        dao.put(SettingRow("goalSaved", (p.goalSaved + amount).toString()))
        piggyAdd(amount)
    }

    /** Adds to one of the extra goals, and to the piggy bank. */
    suspend fun addToGoal(id: Long, amount: Double) {
        if (amount <= 0) return
        val p = prefs()
        saveGoals(p.goals.map { if (it.id == id) it.copy(saved = it.saved + amount) else it })
        piggyAdd(amount)
    }

    // ---------- Piggy bank as a kind of spending ----------

    /** Moves [amount] into (or out of) the piggy bank and the goal it belongs to. goalId: -1 = general piggy bank, 0 = main goal, n = extra goal. */
    private suspend fun piggyApply(goalId: Long, amount: Double) {
        if (amount == 0.0 || goalId == Source.GOLD_BUCKET) return
        val p = prefs()
        if (goalId == 0L) dao.put(SettingRow("goalSaved", (p.goalSaved + amount).coerceAtLeast(0.0).toString()))
        else if (goalId > 0L) dao.put(SettingRow("goals", GoalList.format(p.goals.map { if (it.id == goalId) it.copy(saved = (it.saved + amount).coerceAtLeast(0.0)) else it })))
        val next = Piggy.add(p.piggy, LocalDate.now().toEpochDay(), amount)
        dao.put(SettingRow("piggy", Piggy.format(next)))
    }

    /** The "Piggy bank" categories are made when first needed, so old data works too. */
    private suspend fun piggyCategory(kind: String): Long {
        ensureSeeded()
        val name = if (kind == TxType.INCOME) "From piggy bank" else "Piggy bank"
        return categoryNamed(name, kind) ?: dao.insertCategory(Category(name = name, kind = kind, sort = 99))
    }

    /** "Piggy" as a kind of spending: recorded with the expenses, counts against what is left, and goes into the piggy bank by itself. */
    suspend fun savePiggy(amount: Double, goalId: Long = -1, epochDay: Long = LocalDate.now().toEpochDay(), note: String = ""): Boolean {
        if (amount <= 0) return false
        val p = prefs()
        dao.insertTxn(Txn(type = TxType.EXPENSE, amount = amount, currency = p.baseCurrency, rate = 1.0, walletId = defaultWallet(p),
            categoryId = piggyCategory(TxType.EXPENSE), note = note.ifBlank { "Piggy bank" }, epochDay = epochDay, source = Source.PIGGY, sourceId = goalId))
        piggyApply(goalId, amount)
        changed()
        return true
    }

    /** Takes money back out of the piggy bank and records it as income "From piggy bank". */
    suspend fun takeFromPiggy(amount: Double, goalId: Long = -1, epochDay: Long = LocalDate.now().toEpochDay()): Boolean {
        if (amount <= 0) return false
        val p = prefs()
        dao.insertTxn(Txn(type = TxType.INCOME, amount = amount, currency = p.baseCurrency, rate = 1.0, walletId = defaultWallet(p),
            categoryId = piggyCategory(TxType.INCOME), note = "From piggy bank", epochDay = epochDay, source = Source.PIGGYOUT, sourceId = goalId))
        piggyApply(goalId, -amount)
        changed()
        return true
    }

    /**
     * End of the month: moves the chosen part of what is left to the piggy bank. The rest carries on by itself (Available starts from
     * the real balance), so nothing else is recorded and nothing is counted twice. Answered once per month.
     * [choice] is PIGGY (all), CARRY (none), FIXED or PCT with [value]. Returns the amount moved.
     */
    suspend fun monthEndApply(choice: String, left: Double, cycle: Cycle, remember: Boolean = false, value: Double = 0.0): Double {
        val p = prefs()
        val key = cycle.start.toEpochDay()
        if (p.monthEndDone == key) return 0.0
        val amount = MonthEnd.piggyAmount(choice, value, left)
        if (amount > 0) savePiggy(amount, note = "Piggy bank (end of month)")
        dao.put(SettingRow("monthEndDone", key.toString()))
        if (remember) {
            dao.put(SettingRow("monthEndMode", choice))
            if (choice == MonthEnd.FIXED || choice == MonthEnd.PCT) dao.put(SettingRow("monthEndValue", value.toString()))
        }
        changed()
        return amount
    }

    /** After the salary arrives: the amount planned for the piggy bank this cycle (0 = nothing to ask). Never moves by itself. */
    suspend fun piggyAutoDue(today: LocalDate = LocalDate.now()): Double {
        val p = prefs()
        if (p.piggyAuto <= 0 && p.piggyAutoPct <= 0) return 0.0
        val cycle = CycleMath.cycleFor(today, p.cycleStart)
        if (p.piggyAutoDone == cycle.start.toEpochDay()) return 0.0
        val salary = dao.txns(cycle.start.toEpochDay(), cycle.nextStart.toEpochDay()).firstOrNull { it.source == Source.SALARY } ?: return 0.0
        val amount = if (p.piggyAuto > 0) p.piggyAuto else Math.round(salary.base * p.piggyAutoPct / 100.0).toDouble()
        return amount.coerceAtLeast(0.0)
    }

    suspend fun piggyAutoAnswer(yes: Boolean, today: LocalDate = LocalDate.now()) {
        val amount = piggyAutoDue(today)
        if (amount <= 0) return
        if (yes) savePiggy(amount, note = "Piggy bank (monthly)")
        val p = prefs()
        dao.put(SettingRow("piggyAutoDone", CycleMath.cycleFor(today, p.cycleStart).start.toEpochDay().toString()))
        changed()
    }

    /** Things bought lately (same name, last price): the add screen offers them as one-tap chips. */
    data class RecentItem(val note: String, val amount: Double, val categoryId: Long?)

    suspend fun recentItems(limit: Int = 6): List<RecentItem> {
        val since = LocalDate.now().toEpochDay() - 90
        val p = prefs()
        val seen = LinkedHashMap<String, MutableList<Txn>>()
        for (t in dao.allTxns().sortedWith(compareByDescending<Txn> { it.epochDay }.thenByDescending { it.createdAt })) {
            if (t.type != TxType.EXPENSE || t.source != Source.NONE || t.note.isBlank() || t.epochDay < since) continue
            seen.getOrPut(t.note.trim().lowercase()) { ArrayList() } += t
        }
        return seen.values.sortedByDescending { it.size }.take(limit).map { l ->
            val t = l.first()
            RecentItem(t.note.trim(), if (t.currency == p.baseCurrency) t.amount else t.base, t.categoryId)
        }
    }

    // ---------- Favourites (add sheet chips) ----------

    private suspend fun setting(key: String): String = dao.settings().firstOrNull { it.key == key }?.value.orEmpty()

    /** Up to 6 chips: what you add most often in the last 60 days. Chips you removed stay removed. */
    suspend fun favourites(today: LocalDate = LocalDate.now()): List<Favourite> {
        val p = prefs()
        val hidden = setting("favHidden").split('\n').filter { it.isNotEmpty() }.toSet()
        val entries = dao.allTxns()
            .filter { it.type == TxType.EXPENSE && it.source == Source.NONE && it.currency == p.baseCurrency }
            .map { FavEntry(it.note, it.categoryId, it.amount, it.epochDay) }
        return Favourites.top(entries, today.toEpochDay(), hidden)
    }

    suspend fun hideFavourite(f: Favourite) {
        val hidden = (setting("favHidden").split('\n').filter { it.isNotEmpty() } + f.key).distinct().takeLast(100)
        set("favHidden", hidden.joinToString("\n"))
    }

    /** One tap on a chip: a new expense dated today. Returns it so the screen can offer Undo. */
    suspend fun addFavourite(f: Favourite, today: LocalDate = LocalDate.now()): Txn {
        val p = prefs()
        val t = Txn(
            type = TxType.EXPENSE, amount = f.amount, currency = p.baseCurrency, rate = 1.0, walletId = defaultWallet(p),
            categoryId = f.categoryId, note = f.note, epochDay = today.toEpochDay(),
        )
        return t.copy(id = saveTxn(t))
    }

    /** Puts back a transaction that was just deleted (same id) and redoes what deleting it reversed. For Undo. */
    suspend fun restoreTxn(t: Txn) {
        if (dao.txn(t.id) != null) return
        dao.insertTxn(t)
        when (t.source) {
            Source.INSTALLMENT -> dao.installment(t.sourceId)?.let { dao.updateInstallment(it.copy(paid = it.paid + 1)) }
            Source.CIRCLE -> dao.circle(t.sourceId)?.let {
                if (t.type == TxType.INCOME) dao.updateCircle(it.copy(payoutReceived = true)) else dao.updateCircle(it.copy(paid = it.paid + 1).skipped())
            }
            Source.PIGGY -> piggyApply(t.sourceId, t.base)
            Source.PIGGYOUT -> piggyApply(t.sourceId, -t.base)
            Source.LOAN -> dao.loan(t.sourceId)?.let { l ->
                val isRepayment = (l.lent && t.type == TxType.INCOME) || (!l.lent && t.type == TxType.EXPENSE)
                if (isRepayment) {
                    val repaid = l.repaid + t.amount
                    dao.updateLoan(l.copy(repaid = repaid, closed = repaid >= l.amount - 0.001))
                    applyToInstalments(l.id, t.amount, LocalDate.ofEpochDay(t.epochDay), t.walletId)
                }
            }
        }
        changed()
    }

    // ---------- Bank messages waiting as "ready to add" cards ----------

    suspend fun smsCards(): List<SmsCard> = SmsCards.decode(setting("smsPending"))

    suspend fun addSmsCard(c: SmsCard) {
        set("smsPending", SmsCards.encode(SmsCards.add(smsCards(), c)))
    }

    suspend fun dismissSmsCard(id: Int) {
        set("smsPending", SmsCards.encode(SmsCards.remove(smsCards(), id)))
    }

    /** The one tap that saves a card as an expense. Never called without a tap. */
    suspend fun acceptSmsCard(c: SmsCard): Txn {
        val p = prefs()
        val cur = if (c.currency in p.currencies) c.currency else p.baseCurrency
        val cat = (if (c.merchant.isNotBlank()) guessCategory(c.merchant, TxType.EXPENSE) else null) ?: p.lastCategory.takeIf { it != 0L }
        val t = Txn(
            type = TxType.EXPENSE, amount = c.amount, currency = cur, rate = p.rateOf(cur), walletId = defaultWallet(p),
            categoryId = cat, note = c.merchant.trim(), epochDay = c.epochDay,
        )
        val saved = t.copy(id = saveTxn(t))
        dismissSmsCard(c.id)
        return saved
    }

    /** One month of one category (or tag): its spending, last month's total, and the top-level categories to pick from. */
    data class CategoryMonth(val txns: List<Txn>, val total: Double, val previousTotal: Double, val limit: Double, val cycle: Cycle)

    suspend fun categoryMonth(categoryId: Long?, tag: String?, offset: Int, today: LocalDate = LocalDate.now()): CategoryMonth {
        val p = prefs()
        var cycle = CycleMath.cycleFor(today, p.cycleStart)
        repeat(offset) { cycle = cycle.previous(p.cycleStart) }
        val prev = cycle.previous(p.cycleStart)
        val cats = dao.categories().associateBy { it.id }
        fun topOf(id: Long?): Long? = id?.let { cats[it] }?.let { it.parentId ?: it.id }
        fun mine(t: Txn) = t.type == TxType.EXPENSE && t.source != Source.PIGGY && t.source != Source.LOAN && (if (tag != null) t.tagList.contains(tag) else topOf(t.categoryId) == categoryId)
        val now = dao.txns(cycle.start.toEpochDay(), cycle.nextStart.toEpochDay()).filter { mine(it) }
            .sortedWith(compareByDescending<Txn> { it.epochDay }.thenByDescending { it.createdAt })
        val before = dao.txns(prev.start.toEpochDay(), prev.nextStart.toEpochDay()).filter { mine(it) }
        return CategoryMonth(now, now.sumOf { it.base }, before.sumOf { it.base }, categoryId?.let { cats[it]?.monthlyLimit } ?: 0.0, cycle)
    }

    /** Top-level expense categories whose spending this cycle is above their monthly limit, as (category, spent). */
    suspend fun categoriesOverLimit(today: LocalDate = LocalDate.now()): List<Pair<Category, Double>> {
        val p = prefs()
        val cycle = CycleMath.cycleFor(today, p.cycleStart)
        val cats = dao.categories().filter { it.kind == TxType.EXPENSE }.associateBy { it.id }
        val limited = cats.values.filter { it.parentId == null && it.monthlyLimit > 0 && !it.archived }
        if (limited.isEmpty()) return emptyList()
        val byTop = HashMap<Long, Double>()
        for (t in dao.txns(cycle.start.toEpochDay(), cycle.nextStart.toEpochDay())) {
            if (t.type != TxType.EXPENSE || t.spread || t.source == Source.PIGGY || t.source == Source.LOAN || t.categoryId == null) continue
            val c = cats[t.categoryId] ?: continue
            val top = c.parentId ?: c.id
            byTop[top] = (byTop[top] ?: 0.0) + t.base
        }
        return limited.mapNotNull { c -> byTop[c.id]?.takeIf { LimitAlerts.isOver(it, c.monthlyLimit) }?.let { c to it } }
    }

    /** Every top-level expense category with a monthly limit, with what it spent in the cycle ([offset] 0 = this one, 1 = the one before). Same spend rule as [categoriesOverLimit]. */
    suspend fun limitedCategorySpend(today: LocalDate = LocalDate.now(), offset: Int = 0): List<LimitLevels.Item> {
        val p = prefs()
        var cycle = CycleMath.cycleFor(today, p.cycleStart)
        repeat(offset) { cycle = cycle.previous(p.cycleStart) }
        val cats = dao.categories().filter { it.kind == TxType.EXPENSE }.associateBy { it.id }
        val limited = cats.values.filter { it.parentId == null && it.monthlyLimit > 0 && !it.archived }
        if (limited.isEmpty()) return emptyList()
        val byTop = HashMap<Long, Double>()
        for (t in dao.txns(cycle.start.toEpochDay(), cycle.nextStart.toEpochDay())) {
            if (t.type != TxType.EXPENSE || t.spread || t.source == Source.PIGGY || t.source == Source.LOAN || t.categoryId == null) continue
            val c = cats[t.categoryId] ?: continue
            val top = c.parentId ?: c.id
            byTop[top] = (byTop[top] ?: 0.0) + t.base
        }
        return limited.map { c -> LimitLevels.Item(c.id, byTop[c.id] ?: 0.0, c.monthlyLimit) }
    }

    /** A bill that was recorded by itself. */
    data class AutoPosted(val name: String, val amount: Double, val currency: String, val day: LocalDate)

    /** Records every fixed bill with autoPost that is due, each on its own due date (at most 12 per bill). Safe to call often: payBill moves nextDue on. */
    suspend fun autoPostBills(today: LocalDate = LocalDate.now()): List<AutoPosted> {
        val posted = ArrayList<AutoPosted>()
        for (start in dao.bills()) {
            if (!start.autoPost || start.variable || !start.active) continue
            var b = start
            var n = 0
            while (n < 12 && !LocalDate.ofEpochDay(b.nextDue).isAfter(today)) {
                val day = LocalDate.ofEpochDay(b.nextDue)
                payBill(b, null, day)
                posted += AutoPosted(b.name, estimate(b), b.currency, day)
                b = dao.bill(b.id) ?: break
                n++
            }
        }
        return posted
    }

    /** The monthly report for the cycle [offset] cycles back, compared with the one before it. */
    data class ReportData(val cycle: Cycle, val previous: Cycle, val report: MonthReport.Report, val categories: List<Pair<String, Double>>)

    suspend fun monthReport(offset: Int, today: LocalDate = LocalDate.now()): ReportData {
        val p = prefs()
        var cycle = CycleMath.cycleFor(today, p.cycleStart)
        repeat(offset) { cycle = cycle.previous(p.cycleStart) }
        val prev = cycle.previous(p.cycleStart)
        val cats = dao.categories().associateBy { it.id }
        fun topName(id: Long?): String = id?.let { cats[it] }?.let { c -> (c.parentId?.let { pid -> cats[pid] } ?: c).name }.orEmpty()
        fun conv(l: List<Txn>) = l.map { MonthReport.Tx(it.type, it.base, topName(it.categoryId), it.note.ifBlank { topName(it.categoryId) }, it.epochDay, it.source) }
        val now = dao.txns(cycle.start.toEpochDay(), cycle.nextStart.toEpochDay())
        val before = dao.txns(prev.start.toEpochDay(), prev.nextStart.toEpochDay())
        val nowTx = conv(now)
        val all = nowTx.filter { it.type == TxType.EXPENSE && it.source != Source.PIGGY && it.source != Source.LOAN }
            .groupBy { it.cat }.map { (n, l) -> n to l.sumOf { it.base } }.sortedByDescending { it.second }
        return ReportData(cycle, prev, MonthReport.build(nowTx, conv(before), cycle.lengthDays), all)
    }

    /** Saves the transactions from [fromDay] to [toDay] (both included) as a CSV file that Excel and Google Sheets open. */
    suspend fun exportCsvTo(uri: Uri, fromDay: Long, toDay: Long) = withContext(Dispatchers.IO) {
        val p = prefs()
        val cats = dao.categories()
        val wallets = dao.wallets().associateBy { it.id }
        val rows = dao.txns(fromDay, toDay + 1).sortedWith(compareBy<Txn> { it.epochDay }.thenBy { it.id }).map {
            CsvExport.Row(
                it.epochDay, it.type, it.amount, it.currency, it.rate,
                if (it.categoryId == null) "" else csvCategoryLabel(cats, it.categoryId),
                wallets[it.walletId]?.name.orEmpty(), it.note, it.tagList,
            )
        }
        val text = CsvExport.build(rows, p.baseCurrency)
        val out = app.contentResolver.openOutputStream(uri, "wt") ?: error("Can't write to that file")
        out.use { it.write(text.toByteArray(Charsets.UTF_8)) }
    }

    /** What you spend in a normal month: the average of the last 3 finished cycles that had spending, else this cycle so far. */
    suspend fun monthlySpend(today: LocalDate = LocalDate.now()): Double {
        val p = prefs()
        var cycle = CycleMath.cycleFor(today, p.cycleStart)
        suspend fun total(c: Cycle) = dao.txns(c.start.toEpochDay(), c.nextStart.toEpochDay())
            .filter { it.type == TxType.EXPENSE && !it.spread && it.source != Source.PIGGY && it.source != Source.LOAN }.sumOf { it.base }
        val past = ArrayList<Double>()
        repeat(3) {
            cycle = cycle.previous(p.cycleStart)
            total(cycle).takeIf { it > 0 }?.let { past += it }
        }
        if (past.isNotEmpty()) return past.average()
        return total(CycleMath.cycleFor(today, p.cycleStart))
    }

    // ---------- Backup ----------

    suspend fun exportTo(uri: Uri) = withContext(Dispatchers.IO) {
        db.openHelper.writableDatabase.query("PRAGMA wal_checkpoint(FULL)").use { it.moveToFirst() }
        val f = app.getDatabasePath(AppDb.NAME)
        val out = app.contentResolver.openOutputStream(uri, "wt") ?: error("Can't write to that file")
        out.use { o -> f.inputStream().use { it.copyTo(o) } }
    }

    /** Saves everything as the portable JSON file that the web app can restore too. */
    suspend fun exportJsonTo(uri: Uri) = withContext(Dispatchers.IO) {
        val text = PortableBackup.write(PortableBackup.Data(
            dao.wallets(), dao.categories(), dao.allTxns(), dao.bills(), dao.installments(), dao.circles(), dao.loans(), dao.settings(), dao.loanInstallments(),
        ))
        val out = app.contentResolver.openOutputStream(uri, "wt") ?: error("Can't write to that file")
        out.use { it.write(text.toByteArray(Charsets.UTF_8)) }
    }

    /** Replaces all data with a portable JSON file (from this app or the web app). Returns false when the file isn't one. */
    private suspend fun importJsonText(text: String): Boolean {
        val d = PortableBackup.read(text) ?: return false
        val keep = dao.settings().filter { it.key !in PortableBackup.KEYS }
        db.withTransaction {
            val raw = db.openHelper.writableDatabase
            for (t in listOf("txns", "bills", "installments", "circles", "loan_installments", "loans", "categories", "wallets", "settings")) raw.execSQL("DELETE FROM $t")
            d.wallets.forEach { dao.insertWallet(it) }
            d.categories.forEach { dao.insertCategory(it) }
            d.txns.forEach { dao.insertTxn(it) }
            d.bills.forEach { dao.insertBill(it) }
            d.installments.forEach { dao.insertInstallment(it) }
            d.circles.forEach { dao.insertCircle(it) }
            d.loans.forEach { dao.insertLoan(it) }
            d.loanInstallments.forEach { dao.insertLoanInstallment(it) }
            (keep + d.settings).forEach { dao.put(it) }
        }
        return true
    }

    /** Replaces all data with portable JSON text (used by cloud sync). No restart needed. */
    suspend fun importPortable(text: String): Boolean = withContext(Dispatchers.IO) { importJsonText(text) }

    /** Replaces all data with a backup file. The app must restart after this. */
    suspend fun importFrom(uri: Uri): Boolean = withContext(Dispatchers.IO) {
        val tmp = File(app.cacheDir, "restore.db")
        val input = app.contentResolver.openInputStream(uri) ?: return@withContext false
        input.use { i -> tmp.outputStream().use { i.copyTo(it) } }
        val header = tmp.inputStream().use { s -> ByteArray(16).also { s.read(it) } }
        if (!String(header, Charsets.US_ASCII).startsWith("SQLite format 3")) {
            // Not a phone backup: it may be the JSON file from the web app (or "Save for web" on a phone).
            val ok = runCatching { importJsonText(tmp.readText(Charsets.UTF_8).removePrefix("\uFEFF")) }.getOrDefault(false)
            tmp.delete()
            return@withContext ok
        }
        AppDb.closeForRestore()
        val target = app.getDatabasePath(AppDb.NAME)
        File(target.path + "-wal").delete()
        File(target.path + "-shm").delete()
        tmp.copyTo(target, overwrite = true)
        tmp.delete()
        true
    }

    /** Saves a backup to the file the user picked, when it's due (or always when [force]). */
    suspend fun autoBackupIfDue(force: Boolean = false): Boolean {
        val p = prefs()
        if (p.backupUri.isEmpty() || (!force && p.autoBackup == "OFF")) return false
        val every = if (p.autoBackup == "WEEKLY") 7 * 86_400_000L else 86_400_000L - 3_600_000L
        if (!force && System.currentTimeMillis() - p.lastBackup < every) return false
        return runCatching {
            exportTo(Uri.parse(p.backupUri))
            dao.put(SettingRow("lastBackup", System.currentTimeMillis().toString()))
            changed()
        }.isSuccess
    }

    suspend fun markBackedUp() {
        dao.put(SettingRow("lastBackup", System.currentTimeMillis().toString()))
        changed()
    }

    companion object {
        @Volatile private var inst: Repo? = null
        fun get(context: Context): Repo = inst ?: synchronized(this) {
            inst ?: Repo(context.applicationContext).also { inst = it; it.scope.launch { runCatching { it.refreshEmoji() } } }
        }

        val EXPENSE_SEED: List<Pair<String, List<String>>> = listOf(
            "Food" to listOf("Groceries", "Eating out", "Delivery", "Coffee"),
            "Transport" to listOf("Uber / Careem", "Microbus / Metro", "Fuel", "Parking", "Car service"),
            "Home" to listOf("Rent", "Maintenance", "Cleaning", "Furniture"),
            "Bills" to listOf("Electricity", "Water", "Gas", "Internet", "Mobile"),
            "Subscriptions" to emptyList(),
            "Health" to listOf("Doctor", "Pharmacy", "Lab tests"),
            "Shopping" to listOf("Clothes", "Electronics", "Home stuff"),
            "Family" to emptyList(),
            "Education" to emptyList(),
            "Fun" to listOf("Outings", "Trips", "Games"),
            "Personal care" to emptyList(),
            "Gifts & charity" to emptyList(),
            "Installments" to emptyList(),
            "Gam'eya" to emptyList(),
            "Loans" to emptyList(),
            "Other" to emptyList(),
        )
        val INCOME_SEED = listOf("Salary", "Gam'eya payout", "Borrowed", "Loan repaid", "Side work", "Gift", "Other income")
    }
}

