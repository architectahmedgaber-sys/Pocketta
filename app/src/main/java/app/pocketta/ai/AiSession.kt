package app.pocketta.ai

import android.content.Context
import app.pocketta.core.Miqrish
import app.pocketta.core.Planning
import app.pocketta.core.QuickAi
import app.pocketta.data.CircleEntity
import app.pocketta.data.HomeState
import app.pocketta.data.Repo
import app.pocketta.data.WeekData
import app.pocketta.data.Source
import app.pocketta.data.Tags
import app.pocketta.data.Txn
import app.pocketta.data.TxType
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate

private fun p(name: String, type: String, desc: String, required: Boolean = false, choices: List<String> = emptyList()) = AiParam(name, type, desc, required, choices)

/** The shape of one transaction card Miqrish proposes (the same fields the confirm cards edit). */
private fun transactionsSchema(): JSONObject {
    val item = JSONObject().put("type", "object")
        .put(
            "properties", JSONObject()
                .put("type", JSONObject().put("type", "string").put("enum", JSONArray(QuickAi.TYPES)))
                .put("amount_egp", JSONObject().put("type", "number").put("description", "Plain number in the base currency"))
                .put("category", JSONObject().put("type", "string").put("description", "A category name from the lists"))
                .put("person", JSONObject().put("type", "string").put("description", "The other person, for loans"))
                .put("due_date", JSONObject().put("type", "string").put("description", "YYYY-MM-DD, loans only"))
                .put("date", JSONObject().put("type", "string").put("description", "YYYY-MM-DD"))
                .put("note", JSONObject().put("type", "string").put("description", "Very short note"))
                .put("tags", JSONObject().put("type", "string").put("description", "Comma separated project tags, only if the user named one"))
        )
        .put("required", JSONArray(listOf("type", "amount_egp", "date")))
    return JSONObject().put("type", "object")
        .put("properties", JSONObject().put("transactions", JSONObject().put("type", "array").put("items", item)))
        .put("required", JSONArray(listOf("transactions")))
}

val aiTools: List<AiTool> = listOf(
    AiTool("get_summary", "This month's money picture: income, spent, available to month end, reserved, free money, budget, upcoming payments.", emptyList(), false),
    AiTool("spent_by_category", "Total spent per category in one month.", listOf(p("months_ago", "integer", "0 = this month, 1 = last month")), false),
    AiTool("list_recent", "The latest transactions with their ids.", listOf(p("limit", "integer", "How many, default 10")), false),
    AiTool("tag_totals", "Totals per tag (a project such as a wedding or a trip).", emptyList(), false),
    AiTool("list_commitments", "Bills, installments, gam'eyas and open loans with amounts, progress and due dates.", emptyList(), false),
    AiTool("can_afford", "What buying something would do to this month (available money, free money and the plan).", listOf(p("price", "number", "The price", true)), false),
    AiTool("remember", "Save one short lasting fact about the user or their words, for next time.", listOf(p("note", "string", "The fact, one short sentence", true)), false),
    AiTool("propose_transactions", "Record money events. The app shows editable cards and the user confirms. Include every event in the message.", emptyList(), true, transactionsSchema()),
    AiTool("pay_installment", "Mark the next installment of a plan as paid.", listOf(p("name", "string", "Installment name", true)), true),
    AiTool("pay_bill", "Mark a bill or subscription as paid now.", listOf(p("name", "string", "Bill name", true)), true),
    AiTool("pay_circle_share", "Mark this month's share of a gam'eya as paid.", listOf(p("name", "string", "Gam'eya name", true)), true),
    AiTool("receive_circle_payout", "Mark that the user collected the gam'eya payout.", listOf(p("name", "string", "Gam'eya name", true)), true),
    AiTool(
        "add_circle", "Start a new gam'eya (savings circle).",
        listOf(
            p("name", "string", "Name", true), p("share", "number", "Monthly share", true), p("months", "integer", "Number of months", true),
            p("my_turn", "integer", "Which month the user collects, 1 = first", true), p("first_due", "string", "Date of the first share, YYYY-MM-DD", true),
        ),
        true,
    ),
    AiTool(
        "update_transaction", "Change a transaction (id from list_recent).",
        listOf(p("id", "integer", "Transaction id", true), p("amount", "number", "New amount"), p("note", "string", "New note"), p("category", "string", "New category name"), p("tags", "string", "Replace the tags (comma separated, empty removes them)")),
        true,
    ),
    AiTool("delete_transaction", "Delete a transaction (id from list_recent).", listOf(p("id", "integer", "Transaction id", true)), true),
)

/** What the screen shows on the confirm cards: the proposals and, for each, a warning (for example "you entered this an hour ago") or null. */
class Review(val items: List<QuickAi.Proposal>, val warnings: List<String?>)

/** The user's key, for the places outside Miqrish that only need to know whether there is one (the Friday card). */
object AiKey {
    fun has(context: Context): Boolean = QuickAiStore(context.applicationContext).hasKey()
}

/**
 * One chat with Miqrish. It asks Claude what to do, runs the tools it picks, and asks the user to confirm before anything is written:
 * money events through [review] (editable cards), every other change through [confirm].
 */
class AiSession(
    private val repo: Repo,
    private val cfg: AiConfig,
    private val store: QuickAiStore,
    /** Shows editable cards and returns the cards as the user left them, or null when the user cancelled. */
    private val review: suspend (Review) -> List<QuickAi.Proposal>?,
    /** Shows what is about to change and returns what the user answered. */
    private val confirm: suspend (String) -> Boolean,
    /** Called with each thing Miqrish says or does, to show in the chat. */
    private val show: (role: String, text: String) -> Unit,
) {
    private val msgs = ArrayList<AiMsg>()
    val history: List<AiMsg> get() = msgs
    fun restore(old: List<AiMsg>) { msgs.clear(); msgs += old }

    /** What the model is told next to a receipt photo. The photo is not saved: after the first answer only this note stays in the chat. */
    private val RECEIPT_NOTE = "[A photo of a receipt is attached. Read the shop, the date and the total, and call propose_transactions with the expenses (one card per sensible category; if the items clearly belong to one category use one card). If the photo is unreadable or has no total, ask the user instead. Never guess an amount.]"

    /**
     * Sends the message exactly as typed. The date and everything else Miqrish needs are in its instructions.
     * [imageB64] is a receipt photo (JPEG, base64). [smart] uses the deeper-thinking model for this one message only.
     * [onCost] gets the estimated cost in US dollars of everything this message used.
     */
    suspend fun send(text: String, imageB64: String? = null, smart: Boolean = false, onCost: (Double) -> Unit = {}) {
        val key = store.key() ?: throw QuickAiHttpError(401)
        val model = if (smart) QuickAi.SMART_MODEL else QuickAi.MODEL
        msgs += if (imageB64 != null) AiMsg.User((text.trim() + "\n" + RECEIPT_NOTE).trim(), imageB64) else AiMsg.User(text)
        val system = systemPrompt()
        var cost = 0.0
        try {
            runRounds(key, system, model, smart) { cost += it }
        } finally {
            // The photo is never kept: not in the chat, not in the saved history.
            val i = msgs.indexOfLast { it is AiMsg.User && it.imageB64 != null }
            if (i >= 0) msgs[i] = AiMsg.User((msgs[i] as AiMsg.User).text.replace(RECEIPT_NOTE, "").trim().ifEmpty { "(receipt photo)" } + " [receipt photo]")
            onCost(cost)
        }
    }

    private suspend fun runRounds(key: String, system: String, model: String, smart: Boolean, addCost: (Double) -> Unit) {
        var rounds = 0
        while (rounds++ < 6) {
            val reply = AiClient.chat(key, system, msgs, aiTools, model) { u, ok -> store.addUsage(u, ok, smart); addCost(QuickAi.usageCostUsd(u, smart)) }
            msgs += AiMsg.Assistant(reply.text, reply.calls)
            if (reply.text.isNotBlank()) show("ai", reply.text)
            if (reply.calls.isEmpty()) return
            val results = ArrayList<ToolResult>()
            for (c in reply.calls) {
                val tool = aiTools.firstOrNull { it.name == c.name }
                val out = when {
                    tool == null -> "Unknown tool"
                    c.name == "propose_transactions" -> proposeTransactions(c.args)
                    tool.write -> {
                        val what = describe(c.name, c.args)
                        if (confirm(what)) {
                            val r = runCatching { run(c.name, c.args) }.getOrElse { "Failed: " + (it.message ?: "error") }
                            show("done", what)
                            r
                        } else "The user said no. Nothing was saved."
                    }
                    else -> runCatching { run(c.name, c.args) }.getOrElse { "Failed: " + (it.message ?: "error") }
                }
                results += ToolResult(c.id, c.name, out)
            }
            msgs += AiMsg.Results(results)
        }
    }

    private suspend fun systemPrompt(): String {
        val pr = repo.prefs()
        val cats = repo.dao.categories().filter { !it.archived }
        val exp = cats.filter { it.kind == TxType.EXPENSE && it.parentId == null }.map { it.name }
        val inc = cats.filter { it.kind == TxType.INCOME }.map { it.name }
        // The app language decides the language of the answers (the shared prompt itself stays the same on web and Android).
        val language = if (pr.lang == "AR") "Egyptian Arabic" else "English"
        return Miqrish.systemPrompt(LocalDate.now(), pr.baseCurrency, exp, inc, cfg.notes()) +
            "\nThe app language is $language: write every answer, question and note in $language, even if the user writes in another language."
    }

    /** The money events: shown as cards, saved only after the user confirms them, exactly as edited. */
    private suspend fun proposeTransactions(args: JSONObject): String {
        val parsed = QuickAi.parseTransactions(args.toString())
        if (parsed !is QuickAi.Result.Proposals) {
            val why = (parsed as QuickAi.Result.NeedsReview).reason
            return "Not valid ($why). Every transaction needs type, amount_egp and date (YYYY-MM-DD). Fix it and call again, or ask the user."
        }
        val now = System.currentTimeMillis()
        val today = LocalDate.now().toEpochDay()
        val recent = repo.dao.txns(today - 1, today + 1).map { Miqrish.Recent(it.type.lowercase(), it.base, it.note, it.createdAt) }
        val warnings = parsed.items.map { pr -> Miqrish.duplicateOf(pr, recent, now)?.let { "شبه مصروف سجلته من شوية (${it.note.ifBlank { "نفس المبلغ" }}). تأكد إنه مش تكرار." } }
        val final = review(Review(parsed.items, warnings)) ?: return "The user cancelled. Nothing was saved."
        return try {
            val n = QuickAi.saveAll(final, QuickAiSink(repo))
            show("done", "اتسجل $n")
            "Saved $n: " + final.joinToString("; ") { "${it.type} ${money(it.amountEgp)} ${it.person ?: it.note}".trim() }
        } catch (e: Exception) {
            "Could not save: " + (e.message ?: "error")
        }
    }

    private fun d(a: JSONObject, k: String): Double? = if (a.has(k) && !a.isNull(k)) a.optDouble(k).takeIf { !it.isNaN() } else null
    private fun s(a: JSONObject, k: String): String = if (a.has(k) && !a.isNull(k)) a.optString(k).trim() else ""
    private fun n(a: JSONObject, k: String): Int? = d(a, k)?.toInt()
    private fun day(a: JSONObject): LocalDate = LocalDate.now().minusDays((n(a, "days_ago") ?: 0).toLong().coerceAtLeast(0))
    private fun date(str: String): LocalDate? = runCatching { LocalDate.parse(str) }.getOrNull()
    private fun money(v: Double) = if (v % 1.0 == 0.0) v.toLong().toString() else String.format("%.2f", v)

    /** One plain sentence about what a write tool is going to do. */
    private fun describe(name: String, a: JSONObject): String = when (name) {
        "pay_installment" -> "Mark the next installment of ${s(a, "name")} as paid"
        "pay_bill" -> "Mark ${s(a, "name")} as paid"
        "pay_circle_share" -> "Mark your share of ${s(a, "name")} as paid"
        "receive_circle_payout" -> "Mark that you collected the payout of ${s(a, "name")}"
        "add_circle" -> "Start a gam'eya ${s(a, "name")}: ${money(d(a, "share") ?: 0.0)} a month for ${n(a, "months")} months, your turn is month ${n(a, "my_turn")}"
        "update_transaction" -> "Change transaction #${n(a, "id")}" + (d(a, "amount")?.let { " · amount ${money(it)}" } ?: "") +
            s(a, "note").let { if (it.isEmpty()) "" else " · note $it" } + s(a, "category").let { if (it.isEmpty()) "" else " · category $it" }
        "delete_transaction" -> "Delete transaction #${n(a, "id")}"
        else -> name
    }

    private suspend fun categoryId(name: String, kind: String): Long? {
        if (name.isBlank()) return null
        val all = repo.dao.categories().filter { it.kind == kind && !it.archived }
        return (all.firstOrNull { it.name.equals(name, true) } ?: all.firstOrNull { it.name.contains(name, true) || name.contains(it.name, true) })?.id
    }

    private suspend fun run(name: String, a: JSONObject): String {
        val dao = repo.dao
        when (name) {
            "get_summary" -> {
                val h = repo.home()
                val up = h.upcoming.take(6).joinToString("; ") { "${it.title} ${money(it.amount)} on ${it.due}" }
                return "Income this month ${money(h.income)}; spent ${money(h.budget.spent)}; budget ${money(h.budget.budget)}; committed (still to pay) ${money(h.budget.committed)}; " +
                    "available to month end ${money(h.budget.left)}; reserved ${money(h.reserved)}; free ${money(h.free)}; days left ${h.budget.daysLeft}; upcoming: ${up.ifEmpty { "none" }}"
            }
            "spent_by_category" -> {
                val ym = LocalDate.now().minusMonths((n(a, "months_ago") ?: 0).toLong().coerceAtLeast(0))
                val from = ym.withDayOfMonth(1)
                val cats = dao.categories().associateBy { it.id }
                val rows = dao.txns(from.toEpochDay(), from.plusMonths(1).toEpochDay()).filter { it.type == TxType.EXPENSE && !it.spread && it.source != app.pocketta.data.Source.PIGGY }
                val by = rows.groupBy { t -> t.categoryId?.let { cats[it] }?.let { c -> (c.parentId?.let { cats[it] } ?: c).name } ?: "Other" }
                    .mapValues { e -> e.value.sumOf { it.base } }.entries.sortedByDescending { it.value }
                return "Month ${from.year}-${from.monthValue}: " + by.joinToString("; ") { "${it.key} ${money(it.value)}" }.ifEmpty { "no spending" } + "; total ${money(by.sumOf { it.value })}"
            }
            "list_recent" -> {
                val lim = (n(a, "limit") ?: 10).coerceIn(1, 30)
                val cats = dao.categories().associateBy { it.id }
                val today = LocalDate.now().toEpochDay()
                val rows = dao.txns(today - 45, today + 1).sortedWith(compareByDescending<Txn> { it.epochDay }.thenByDescending { it.id }).take(lim)
                return JSONArray().apply {
                    rows.forEach { t ->
                        put(JSONObject().put("id", t.id).put("date", LocalDate.ofEpochDay(t.epochDay).toString()).put("type", t.type).put("amount", t.base).put("note", t.note).put("category", t.categoryId?.let { cats[it]?.name } ?: "").put("tags", JSONArray(t.tagList)))
                    }
                }.toString()
            }
            "tag_totals" -> {
                val rows = repo.tagStats()
                return if (rows.isEmpty()) "No tags yet" else JSONArray().apply {
                    rows.forEach { r -> put(JSONObject().put("tag", r.name).put("spent", Math.round(r.spent)).put("earned", Math.round(r.earned)).put("count", r.count).put("by_category", JSONObject().also { o -> r.cats.forEach { (k, v) -> o.put(k, Math.round(v)) } })) }
                }.toString()
            }
            "list_commitments" -> {
                val o = JSONObject()
                o.put("bills", JSONArray().apply { dao.bills().forEach { put(JSONObject().put("name", it.name).put("amount", it.amount).put("next_due", LocalDate.ofEpochDay(it.nextDue).toString())) } })
                o.put("installments", JSONArray().apply { dao.installments().forEach { put(JSONObject().put("name", it.name).put("amount", it.amount).put("paid", it.paid).put("total", it.total)) } })
                o.put("circles", JSONArray().apply {
                    dao.circles().forEach { put(JSONObject().put("name", it.name).put("share", it.share).put("paid", it.paid).put("months", it.months).put("my_turn", it.myTurn).put("payout_received", it.payoutReceived)) }
                })
                o.put("loans", JSONArray().apply {
                    dao.loans().filter { !it.closed }.forEach { put(JSONObject().put("person", it.person).put("direction", it.direction).put("remaining", it.remaining).put("due", it.dueDay?.let { d -> LocalDate.ofEpochDay(d).toString() } ?: "")) }
                })
                return o.toString()
            }
            "can_afford" -> {
                val price = d(a, "price")?.takeIf { it > 0 } ?: return "Missing price"
                val h = repo.home(); val b = h.budget; val pr = repo.prefs()
                val r = Planning.canAfford(price, b.left, h.free, pr.goalAmount, pr.goalSaved, pr.savingsPerMonth)
                return "Verdict ${r.verdict} (YES fits, TIGHT fits the month but takes from reserved money, NO does not fit this month). Price ${money(price)}; " +
                    "available to month end ${money(r.leftBefore)} -> ${money(r.leftAfter)}; free ${money(r.freeBefore)} -> ${money(r.freeAfter)}; shortfall ${money(r.shortfall)}; days left ${b.daysLeft}" +
                    (r.goalDelayMonths?.let { "; the savings goal moves back $it months if the shortfall comes from savings" } ?: "")
            }
            "remember" -> { val note = s(a, "note"); cfg.addNote(note); show("done", "🧠 " + note); return "Saved." }
            "pay_installment" -> {
                val i = dao.installments().firstOrNull { it.name.contains(s(a, "name"), true) || s(a, "name").contains(it.name, true) } ?: return "No installment with that name"
                repo.payInstallment(i); return "Marked ${i.name} paid"
            }
            "pay_bill" -> {
                val b = dao.bills().firstOrNull { it.name.contains(s(a, "name"), true) || s(a, "name").contains(it.name, true) } ?: return "No bill with that name"
                repo.payBill(b); return "Marked ${b.name} paid"
            }
            "pay_circle_share" -> {
                val c = dao.circles().firstOrNull { it.name.contains(s(a, "name"), true) || s(a, "name").contains(it.name, true) } ?: return "No gam'eya with that name"
                repo.payCircle(c); return "Marked the share of ${c.name} paid"
            }
            "receive_circle_payout" -> {
                val c = dao.circles().firstOrNull { it.name.contains(s(a, "name"), true) || s(a, "name").contains(it.name, true) } ?: return "No gam'eya with that name"
                repo.receivePayout(c); return "Marked the payout of ${c.name} collected"
            }
            "add_circle" -> {
                val share = d(a, "share")?.takeIf { it > 0 } ?: return "Missing share"
                val months = n(a, "months")?.takeIf { it > 0 } ?: return "Missing months"
                val turn = (n(a, "my_turn") ?: 1).coerceIn(1, months)
                val first = date(s(a, "first_due")) ?: return "Missing first_due date"
                repo.saveCircle(CircleEntity(name = s(a, "name"), share = share, months = months, myTurn = turn, firstDue = first.toEpochDay()))
                return "Gam'eya saved"
            }
            "update_transaction" -> {
                val t = dao.txn((d(a, "id") ?: 0.0).toLong()) ?: return "No transaction with that id"
                var u = t
                d(a, "amount")?.takeIf { it > 0 }?.let { u = u.copy(amount = it) }
                if (s(a, "note").isNotEmpty()) u = u.copy(note = s(a, "note"))
                categoryId(s(a, "category"), t.type)?.let { u = u.copy(categoryId = it) }
                if (a.has("tags")) u = u.copy(tags = Tags.join(Tags.parse(s(a, "tags"))))
                repo.saveTxn(u); return "Updated"
            }
            "delete_transaction" -> {
                val t = dao.txn((d(a, "id") ?: 0.0).toLong()) ?: return "No transaction with that id"
                repo.deleteTxn(t); return "Deleted"
            }
        }
        return "Unknown tool"
    }
}

/** The Friday summary written by the user's own AI key: three short lines. Returns null without a key or when the company refuses. */
object AiWeekly {
    suspend fun summary(store: QuickAiStore, currency: String, spent: Double, previous: Double, top: String?, topAmount: Double, free: Double, available: Double, arabic: Boolean): String? {
        val key = store.key() ?: return null
        val system = "You are Miqrish (مِقرِش), a friendly money advisor inside the Pocketta app. Write the Friday summary in " +
            (if (arabic) "short, simple Egyptian Arabic" else "plain English") +
            ". Exactly three short lines: 1) how much was spent in the last 7 days (compare with the 7 days before if given), 2) the biggest category, 3) one practical tip. No greeting, no markdown, no lists."
        val text = "Currency $currency. Last 7 days: spent ${Math.round(spent)}" + (if (previous > 0) ", the 7 days before: ${Math.round(previous)}" else "") +
            ". Biggest category: ${top ?: "none"}" + (if (topAmount > 0) " (${Math.round(topAmount)})" else "") +
            ". Free money this month: ${Math.round(free)} (available to month end: ${Math.round(available)})."
        return runCatching { AiClient.chat(key, system, listOf(AiMsg.User(text)), emptyList()) { u, ok -> store.addUsage(u, ok) }.text.trim() }.getOrNull()?.takeIf { it.isNotEmpty() }
    }
}

/** Keeps the AI-written Friday summary: made once per week from the user's own key, saved in settings, shared by the card and the morning message. */
object AiWeeklyStore {
    /** The week that already failed in this run of the app, so the card and the morning message do not keep retrying (and paying) after an error. */
    @Volatile private var failedWeek: Long = -1

    fun weekKey(today: LocalDate): Long = today.toEpochDay() - ((today.dayOfWeek.value - 5 + 7) % 7)

    /** The saved text for this week, or a fresh one when there is a key. Null when there is neither. */
    suspend fun ensure(context: android.content.Context, repo: Repo, s: HomeState, w: WeekData, generate: Boolean = true): String? {
        val p = s.prefs
        val key = weekKey(s.today)
        if (p.weeklyAiWeek == key && p.weeklyAiText.isNotBlank()) return p.weeklyAiText
        if (!generate || !p.weeklyAiOn || w.spent <= 0 || failedWeek == key) return null
        val b = s.budget
        val text = AiWeekly.summary(QuickAiStore(context.applicationContext), p.baseCurrency, w.spent, w.previous, w.topCategory, w.topAmount, s.free, b.left, p.lang == "AR")
        if (text == null) { failedWeek = key; return null }
        repo.set("weeklyAiWeek", key)
        repo.set("weeklyAiText", text)
        return text
    }
}
