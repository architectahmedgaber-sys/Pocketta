package app.pocketta.core

import java.time.LocalDate
import java.time.format.DateTimeParseException

/**
 * The money-event rules behind Miqrish. Everything here is pure (no network, no database) so it can be tested:
 *  - one pinned model, checked in every answer;
 *  - strict reading of the model's transactions, anything else becomes "needs review";
 *  - usage and cost counting (including prompt-cache tokens);
 *  - nothing reaches the [Sink] until the user confirms ([saveAll]).
 * The prompt and the memory live in [Miqrish].
 */
object QuickAi {
    /** The everyday model. Every message uses it unless the user taps "think deeper" for that one message. */
    const val MODEL = "claude-haiku-5-5"
    /** The deeper-thinking model, used only for ONE message when the user asks for it (never automatically, never as a fallback). */
    const val SMART_MODEL = "claude-sonnet-5-5"
    /** The only two models an answer may come from. Anything else is thrown away. */
    val ALLOWED_MODELS = setOf(MODEL, SMART_MODEL)
    const val SMART_INPUT_USD_PER_MILLION = 2.00
    const val SMART_OUTPUT_USD_PER_MILLION = 10.00
    const val SMART_CACHE_WRITE_USD_PER_MILLION = 2.50
    const val SMART_CACHE_READ_USD_PER_MILLION = 0.10
    const val API_URL = "https://api.anthropic.com/v1/messages"
    const val API_VERSION = "2023-06-01"
    const val MAX_TOKENS = 1024

    /** Price per million tokens in US dollars. Source: https://www.anthropic.com/claude-haiku-5-5 . Edit here when the price changes. Cache: writing = 1.25x the input price, reading = 0.1x. */
    const val INPUT_USD_PER_MILLION = 0.10
    const val OUTPUT_USD_PER_MILLION = 0.50
    const val CACHE_WRITE_USD_PER_MILLION = 0.125
    const val CACHE_READ_USD_PER_MILLION = 0.01
    const val PRICE_SOURCE = "https://www.anthropic.com/claude-haiku-5-5"

    const val MAX_TRANSACTIONS = 20

    /** The key is only ever sent to this host (the transport also refuses redirects). */
    const val API_HOST = "api.anthropic.com"
    fun isAnthropicUrl(url: String): Boolean = url.startsWith("https://$API_HOST/")

    /** For showing a saved key: only the last 4 characters are visible. */
    fun maskKey(key: String): String = if (key.length <= 4) "••••" else "••••••••" + key.takeLast(4)

    /** The tiny request behind the "Test" button: same pinned model, one output token, no user data. */
    fun testBody(): String =
        "{\"model\":" + Json.quote(MODEL) + ",\"max_tokens\":1,\"messages\":[{\"role\":\"user\",\"content\":\"hi\"}]}"

    sealed class TestOutcome {
        data class Ok(val usage: Usage?) : TestOutcome()
        data class WrongModel(val got: String?, val usage: Usage?) : TestOutcome()
        object Unreadable : TestOutcome()
    }

    /** Reads the answer of [testBody]: only the model and usage matter. */
    fun readTest(responseBody: String): TestOutcome {
        val root = try { Json.parse(responseBody) } catch (e: Json.JsonError) { null }
        if (root !is Map<*, *>) return TestOutcome.Unreadable
        val usage = readUsage(root["usage"])
        val got = root["model"] as? String
        return if (got == MODEL) TestOutcome.Ok(usage) else TestOutcome.WrongModel(got, usage)
    }

    val TYPES = listOf("expense", "income", "loan_received", "loan_given", "loan_repaid_given", "loan_repaid_received")

    // ---------- Cost ----------

    /** Tokens of one answer. [cacheWriteTokens] / [cacheReadTokens] are the prompt-cache parts, billed at other prices than [inputTokens]. */
    data class Usage(val inputTokens: Long, val outputTokens: Long, val cacheWriteTokens: Long = 0, val cacheReadTokens: Long = 0)

    fun costUsd(
        inputTokens: Long, outputTokens: Long,
        inputPerMillion: Double = INPUT_USD_PER_MILLION, outputPerMillion: Double = OUTPUT_USD_PER_MILLION,
        cacheWriteTokens: Long = 0, cacheReadTokens: Long = 0,
        cacheWritePerMillion: Double = CACHE_WRITE_USD_PER_MILLION, cacheReadPerMillion: Double = CACHE_READ_USD_PER_MILLION,
    ): Double = (inputTokens * inputPerMillion + outputTokens * outputPerMillion +
        cacheWriteTokens * cacheWritePerMillion + cacheReadTokens * cacheReadPerMillion) / 1_000_000.0

    /** One logged request. [month] is "YYYY-MM". [ok] is false when the answer was thrown away. */
    data class UsageEntry(val month: String, val inputTokens: Long, val outputTokens: Long, val ok: Boolean, val cacheWriteTokens: Long = 0, val cacheReadTokens: Long = 0, val smart: Boolean = false)

    /** Cost of one logged request, at the price of the model that answered. */
    fun entryCostUsd(it: UsageEntry): Double =
        if (it.smart) costUsd(it.inputTokens, it.outputTokens, SMART_INPUT_USD_PER_MILLION, SMART_OUTPUT_USD_PER_MILLION, it.cacheWriteTokens, it.cacheReadTokens, SMART_CACHE_WRITE_USD_PER_MILLION, SMART_CACHE_READ_USD_PER_MILLION)
        else costUsd(it.inputTokens, it.outputTokens, cacheWriteTokens = it.cacheWriteTokens, cacheReadTokens = it.cacheReadTokens)

    fun monthCostUsd(entries: List<UsageEntry>, month: String): Double = entries.filter { it.month == month }.sumOf { entryCostUsd(it) }

    /** Cost of one answer from [model], for the little "this answer cost" line. */
    fun usageCostUsd(u: Usage, smart: Boolean): Double = entryCostUsd(UsageEntry("", u.inputTokens, u.outputTokens, true, u.cacheWriteTokens, u.cacheReadTokens, smart))

    /** The usage block of an answer, or null when it is missing or odd. */
    fun readUsage(u: Any?): Usage? {
        if (u !is Map<*, *>) return null
        val i = (u["input_tokens"] as? Double) ?: return null
        val o = (u["output_tokens"] as? Double) ?: return null
        if (i < 0 || o < 0 || i.isNaN() || o.isNaN()) return null
        fun extra(k: String): Long = ((u[k] as? Double)?.takeIf { it >= 0 && !it.isNaN() } ?: 0.0).toLong()
        return Usage(i.toLong(), o.toLong(), extra("cache_creation_input_tokens"), extra("cache_read_input_tokens"))
    }

    /** The usage block of a whole answer body, or null. */
    fun usageOf(responseBody: String): Usage? {
        val root = try { Json.parse(responseBody) } catch (e: Json.JsonError) { null }
        return if (root is Map<*, *>) readUsage(root["usage"]) else null
    }

    // ---------- Transactions ----------

    data class Proposal(
        val type: String, val amountEgp: Double, val category: String, val person: String?,
        val dueDate: LocalDate?, val date: LocalDate, val note: String,
        /** Tags (projects) joined by "|", only when the user named one. */
        val tags: String = "",
        /** "NEED", "WANT" or empty; the user picks it on the confirm card (expenses only). */
        val need: String = "",
        /** A one-off that is not part of the usual everyday pace. */
        val exceptional: Boolean = false,
    )

    sealed class Result {
        data class Proposals(val items: List<Proposal>) : Result()
        /** The model's transactions were not valid. Nothing is proposed. */
        data class NeedsReview(val reason: String, val malformed: Boolean) : Result()
    }

    private fun malformed(why: String) = Result.NeedsReview("مقدرتش أفهم الرد ($why)، راجع الرسالة", true)

    /** The model's transactions, as the JSON text `{"transactions":[...]}`. Anything off (bad type, amount, date, shape) is rejected. */
    fun parseTransactions(text: String): Result {
        val root = try { Json.parse(text) } catch (e: Json.JsonError) { return malformed("not JSON") }
        if (root !is Map<*, *>) return malformed("not an object")
        val list = root["transactions"] as? List<*> ?: return malformed("no transactions")
        if (list.isEmpty()) return malformed("empty")
        if (list.size > MAX_TRANSACTIONS) return malformed("too many")
        val out = ArrayList<Proposal>()
        for (raw in list) {
            val o = raw as? Map<*, *> ?: return malformed("item")
            val type = o["type"] as? String
            if (type == null || type !in TYPES) return malformed("type")
            val amount = (o["amount_egp"] ?: o["amount"]) as? Double
            if (amount == null || amount.isNaN() || amount.isInfinite() || amount <= 0 || amount > 1e9) return malformed("amount")
            val category = (o["category"] as? String) ?: ""
            val note = (o["note"] as? String) ?: ""
            val person = if (!o.containsKey("person") || o["person"] == null) null else (o["person"] as? String ?: return malformed("person"))
            val date = isoDate(o["date"]) ?: return malformed("date")
            val dueRaw = o["due_date"]
            val due = if (dueRaw == null) null else (isoDate(dueRaw) ?: return malformed("due_date"))
            val isLoan = type == "loan_received" || type == "loan_given"
            val tags = (o["tags"] as? String).orEmpty().split(',', '|').map { it.trim() }.filter { it.isNotEmpty() }.distinct().joinToString("|")
            out += Proposal(type, amount, category.trim(), person?.trim()?.ifEmpty { null }, if (isLoan) due else null, date, note.trim(), tags)
        }
        return Result.Proposals(out)
    }

    private fun isoDate(v: Any?): LocalDate? {
        val s = v as? String ?: return null
        if (!Regex("\\d{4}-\\d{2}-\\d{2}").matches(s)) return null
        return try { LocalDate.parse(s) } catch (e: DateTimeParseException) { null }
    }

    // ---------- Confirmation: nothing is saved before it ----------

    /** Where confirmed transactions go (the database). Only [saveAll] ever calls it. */
    fun interface Sink { suspend fun save(p: Proposal) }

    /** Why a proposal (as the user may have edited it) cannot be saved, in Arabic, or null when it is fine. The same rules as the add sheet: a positive amount, and a loan needs a person. */
    fun validate(p: Proposal): String? {
        if (p.type !in TYPES) return "نوع المعاملة مش مظبوط"
        if (p.amountEgp.isNaN() || p.amountEgp.isInfinite() || p.amountEgp <= 0 || p.amountEgp > 1e9) return "اكتب مبلغ أكبر من صفر"
        val needsPerson = p.type != "expense" && p.type != "income"
        if (needsPerson && p.person.isNullOrBlank()) return "اكتب اسم الشخص"
        val loan = p.type == "loan_received" || p.type == "loan_given"
        if (p.dueDate != null && !loan) return "تاريخ السداد للسلف بس"
        if (p.dueDate != null && p.dueDate.isBefore(p.date)) return "تاريخ السداد قبل تاريخ المعاملة"
        return null
    }

    /** A blank card for "add a missing one". It is not valid until the user types an amount. */
    fun blankProposal(today: LocalDate) = Proposal("expense", 0.0, "", null, null, today, "")

    /**
     * "Confirm all": saves exactly [final], the cards as the user left them (edited, deleted ones missing, added ones present),
     * never the original model output. The only place a transaction is handed to the database.
     * If any card is invalid nothing is saved and the call fails, so the screen can show what to fix.
     */
    suspend fun saveAll(final: List<Proposal>, sink: Sink): Int {
        require(final.isNotEmpty()) { "nothing to save" }
        final.forEach { p -> validate(p)?.let { throw IllegalArgumentException(it) } }
        for (p in final) sink.save(p)
        return final.size
    }
}

/** A small strict JSON reader (the core module has no JSON library). Numbers are Doubles. */
internal object Json {
    class JsonError(msg: String) : Exception(msg)

    fun quote(s: String): String {
        val b = StringBuilder("\"")
        for (c in s) when {
            c == '"' -> b.append("\\\"")
            c == '\\' -> b.append("\\\\")
            c == '\n' -> b.append("\\n")
            c == '\r' -> b.append("\\r")
            c == '\t' -> b.append("\\t")
            c < ' ' -> b.append(String.format("\\u%04x", c.code))
            else -> b.append(c)
        }
        return b.append('"').toString()
    }

    fun parse(s: String): Any? {
        val p = Reader(s)
        p.ws()
        val v = p.value(0)
        p.ws()
        if (p.i != s.length) throw JsonError("extra text")
        return v
    }

    private class Reader(val s: String) {
        var i = 0
        fun ws() { while (i < s.length && (s[i] == ' ' || s[i] == '\n' || s[i] == '\r' || s[i] == '\t')) i++ }
        fun fail(m: String): Nothing = throw JsonError("$m at $i")

        fun value(depth: Int): Any? {
            if (depth > 40) fail("too deep")
            if (i >= s.length) fail("end")
            return when (s[i]) {
                '{' -> obj(depth)
                '[' -> arr(depth)
                '"' -> str()
                't' -> lit("true", true)
                'f' -> lit("false", false)
                'n' -> lit("null", null)
                else -> num()
            }
        }

        fun lit(w: String, v: Any?): Any? { if (!s.startsWith(w, i)) fail("bad literal"); i += w.length; return v }

        fun num(): Double {
            val m = Regex("-?(0|[1-9]\\d*)(\\.\\d+)?([eE][+-]?\\d+)?").matchAt(s, i) ?: fail("bad number")
            i += m.value.length
            return m.value.toDouble()
        }

        fun str(): String {
            i++
            val b = StringBuilder()
            while (true) {
                if (i >= s.length) fail("open string")
                val c = s[i++]
                when {
                    c == '"' -> return b.toString()
                    c == '\\' -> {
                        if (i >= s.length) fail("open string")
                        when (val e = s[i++]) {
                            '"' -> b.append('"'); '\\' -> b.append('\\'); '/' -> b.append('/')
                            'b' -> b.append('\b'); 'f' -> b.append('\u000c'); 'n' -> b.append('\n'); 'r' -> b.append('\r'); 't' -> b.append('\t')
                            'u' -> {
                                if (i + 4 > s.length) fail("bad escape")
                                b.append(s.substring(i, i + 4).toIntOrNull(16)?.toChar() ?: fail("bad escape")); i += 4
                            }
                            else -> fail("bad escape '$e'")
                        }
                    }
                    c < ' ' -> fail("control char")
                    else -> b.append(c)
                }
            }
        }

        fun arr(depth: Int): List<Any?> {
            i++
            val out = ArrayList<Any?>()
            ws()
            if (i < s.length && s[i] == ']') { i++; return out }
            while (true) {
                ws(); out += value(depth + 1); ws()
                if (i >= s.length) fail("open array")
                if (s[i] == ',') { i++; continue }
                if (s[i] == ']') { i++; return out }
                fail("bad array")
            }
        }

        fun obj(depth: Int): Map<String, Any?> {
            i++
            val out = LinkedHashMap<String, Any?>()
            ws()
            if (i < s.length && s[i] == '}') { i++; return out }
            while (true) {
                ws()
                if (i >= s.length || s[i] != '"') fail("bad key")
                val k = str(); ws()
                if (i >= s.length || s[i] != ':') fail("no colon")
                i++; ws()
                out[k] = value(depth + 1); ws()
                if (i >= s.length) fail("open object")
                if (s[i] == ',') { i++; continue }
                if (s[i] == '}') { i++; return out }
                fail("bad object")
            }
        }
    }
}
