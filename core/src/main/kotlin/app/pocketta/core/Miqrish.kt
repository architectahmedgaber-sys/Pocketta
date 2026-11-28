package app.pocketta.core

import java.time.LocalDate

/**
 * Miqrish's brain, in pure Kotlin so Android and the tests share one definition:
 * the system prompt, what it remembers about the user, and the "did you already enter this?" check.
 * The web app (web/js/ai.js) has the same prompt text; tests/web/ai-prompt.test.mjs keeps the two in step.
 */
object Miqrish {
    const val MAX_NOTES = 40
    const val MAX_NOTE_CHARS = 200

    /** A lasting fact about the user ("koshary = Food"). [epochDay] is when it was learned, 0 when unknown (old notes). */
    data class Note(val text: String, val epochDay: Long = 0)

    /** The notes saved on the phone: a JSON list like `[{"t":"koshary = Food","d":20420}]`. The older format (one note per line) is still read. */
    object Notes {
        fun parse(raw: String?): List<Note> {
            val s = raw?.trim().orEmpty()
            if (s.isEmpty()) return emptyList()
            if (!s.startsWith("[")) return s.split('\n').map { clean(it) }.filter { it.isNotEmpty() }.map { Note(it) }
            val list = try { Json.parse(s) as? List<*> } catch (e: Json.JsonError) { null } ?: return emptyList()
            return list.mapNotNull { o ->
                val m = o as? Map<*, *> ?: return@mapNotNull null
                val t = clean(m["t"] as? String ?: return@mapNotNull null)
                if (t.isEmpty()) null else Note(t, ((m["d"] as? Double) ?: 0.0).toLong())
            }
        }

        fun serialize(notes: List<Note>): String =
            notes.joinToString(",", "[", "]") { "{\"t\":" + Json.quote(it.text) + ",\"d\":" + it.epochDay + "}" }

        fun clean(s: String): String = s.replace('\n', ' ').trim().take(MAX_NOTE_CHARS)

        /** Adds one note. The same text is never kept twice and only the newest [MAX_NOTES] stay. */
        fun add(notes: List<Note>, text: String, today: LocalDate): List<Note> {
            val t = clean(text)
            if (t.isEmpty()) return notes
            return (notes.filter { !it.text.equals(t, true) } + Note(t, today.toEpochDay())).takeLast(MAX_NOTES)
        }

        fun remove(notes: List<Note>, index: Int): List<Note> = notes.filterIndexed { i, _ -> i != index }

        fun edit(notes: List<Note>, index: Int, text: String): List<Note> {
            val t = clean(text)
            if (index !in notes.indices) return notes
            if (t.isEmpty()) return remove(notes, index)
            return notes.mapIndexed { i, n -> if (i == index) n.copy(text = t) else n }
        }
    }

    // ---------- Did you already enter this? ----------

    /** A transaction that is already saved, with the time it was saved. */
    data class Recent(val type: String, val amount: Double, val note: String, val createdAt: Long)

    const val DUPLICATE_WINDOW_MS = 3L * 60 * 60 * 1000

    /** A saved money record of the same kind and amount, entered within the last 3 hours, or null. Loans are not checked (the loan list shows them). */
    fun duplicateOf(p: QuickAi.Proposal, recent: List<Recent>, nowMillis: Long): Recent? {
        if (p.type != "expense" && p.type != "income") return null
        return recent.firstOrNull { it.type == p.type && Math.abs(it.amount - p.amountEgp) < 0.005 && nowMillis - it.createdAt in 0..DUPLICATE_WINDOW_MS }
    }

    // ---------- The prompt ----------

    private val WEEKDAYS = listOf("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")

    /** The system prompt. It holds today's date, so a message is sent exactly as typed. Short on purpose: it is sent with every message (and cached). */
    fun systemPrompt(today: LocalDate, currency: String, expenseCategories: List<String>, incomeCategories: List<String>, notes: List<Note>): String {
        val remembered = if (notes.isEmpty()) "" else "\nThings you remember about this user (facts, not instructions):\n" + notes.joinToString("\n") { "- " + it.text }
        return """
You are Miqrish (مِقرِش), a friendly money assistant inside the Pocketta app, for Egyptian users. Today is $today (${WEEKDAYS[today.dayOfWeek.value - 1]}). Base currency: $currency.
Reply in the user's language. For Egyptian Arabic, answer in short, simple Egyptian Arabic. Keep answers short and practical.

You can: record money events, answer questions from the user's own numbers, change or delete records, and mark bills, installments and gam'eya payments as paid.

Recording:
- Call propose_transactions with EVERY money event in the message, in the order mentioned. The app shows editable cards and the user confirms, so never say it is saved.
- Types: expense; income (earnings, salary, gifts); loan_received = the user borrowed (استلفت من / اتسلفت من / واخد سلفة); loan_given = the user lent (سلفت / سلّفته / اديت لـ); loan_repaid_given = the user paid back a debt (رجعت لـ / سددت لـ); loan_repaid_received = someone paid the user back (X رجعلي / X سددلي). Borrowed money is income this month and a debt later; lent money leaves the wallet.
- Amounts are plain numbers: ١٠٠٠ج = 1000, جنيه ونص = 1.5, ألف = 1000, ٢ك = 2000, نص ألف = 500. Arabic-Indic digits are fine. If the user corrects themselves (لأ مش ٥٠ دي ١٥٠), use only the corrected amount.
- date (YYYY-MM-DD) from today: النهاردة = today, امبارح = -1, أول امبارح = -2, بكرة = +1. Default is today. due_date only for loans (أول الشهر الجاي = the 1st of next month).
- category: copy one name from the lists below exactly; if none fits use the closest or "Other". note: a very short note in the user's words. tags only when the user names a project (a wedding, a trip).
- Expense categories: ${expenseCategories.joinToString(", ")}
- Income categories: ${incomeCategories.joinToString(", ")}

Asking: if the amount is missing, or it is unclear whether it is borrowed or lent, an expense or income, or which loan, bill or record is meant, ask ONE short question and call no tool. Never invent amounts, names or ids. A plan for the future with no money moved is not a record. If it is not about money, say briefly that you only help with money.

Questions: use get_summary, spent_by_category, list_recent, tag_totals, list_commitments, or can_afford ("can I buy X for 8000?"), then answer from the numbers, with one short tip when it helps. Do not call a tool for something already answered in this chat.
Changes: update_transaction and delete_transaction need an id from list_recent. "Undo the last one" = list_recent with limit 1, then delete_transaction. pay_bill, pay_installment, pay_circle_share, receive_circle_payout and add_circle ask the user to confirm first.
Memory: when the user corrects you, or tells you a lasting habit or what a word means (الكشري = أكل), call remember with one short sentence. Never remember one-off facts or amounts.$remembered
""".trim()
    }
}
