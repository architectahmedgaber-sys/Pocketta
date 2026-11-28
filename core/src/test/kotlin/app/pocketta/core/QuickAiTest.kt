package app.pocketta.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import kotlin.coroutines.Continuation
import kotlin.coroutines.EmptyCoroutineContext
import kotlin.coroutines.startCoroutine

class QuickAiTest {
    private val today = LocalDate.of(2026, 11, 28)

    /** Runs a suspend block that never really suspends (the fakes below answer at once). */
    private fun <T> run(block: suspend () -> T): T {
        var out: kotlin.Result<T>? = null
        block.startCoroutine(Continuation(EmptyCoroutineContext) { out = it })
        return out!!.getOrThrow()
    }

    private fun esc(s: String) = Json.quote(s)

    /** A Messages API answer with [text] as the model's reply. */
    private fun api(text: String, model: String = QuickAi.MODEL, input: Int = 500, output: Int = 80) =
        """{"id":"msg_1","type":"message","role":"assistant","model":${esc(model)},"content":[{"type":"text","text":${esc(text)}}],"stop_reason":"end_turn","usage":{"input_tokens":$input,"output_tokens":$output}}"""

    private fun tx(type: String, amount: String, extra: String = "") =
        """{"type":"$type","amount_egp":$amount,"category":"أكل","person":null,"due_date":null,"date":"2026-11-28","note":"x"$extra}"""

    private class FakeSink : QuickAi.Sink {
        val saved = ArrayList<QuickAi.Proposal>()
        override suspend fun save(p: QuickAi.Proposal) { saved += p }
    }

    private fun parse(vararg items: String) = QuickAi.parseTransactions("""{"transactions":[${items.joinToString(",")}]}""")
    private fun one() = (parse(tx("expense", "60")) as QuickAi.Result.Proposals).items.single()

    // ---------- the pinned model ----------

    @Test fun modelIsPinnedToHaiku() {
        assertEquals("claude-haiku-5-5", QuickAi.MODEL)
        assertTrue(QuickAi.testBody().startsWith("{\"model\":\"claude-haiku-5-5\""))
    }

    // ---------- the model's transactions: strict ----------

    @Test fun malformedTransactionsAreRejected() {
        val bad = listOf(
            "```json\n${"""{"transactions":[${tx("expense", "60")}]}"""}\n```",   // markdown fence
            """{"transactions":[${tx("expense", "60")}]} thanks""",                // text after
            """{"transactions":[{"type":"expense","amount_egp":60""",               // cut off
            "not json at all", "", "[]", "null",
            """{"transactions":"x"}""",
            """{"transactions":[]}""",
            """{"transactions":[${tx("gift", "5")}]}""",
            """{"transactions":[${tx("expense", "\"60\"")}]}""",
            """{"transactions":[${tx("expense", "0")}]}""",
            """{"transactions":[${tx("expense", "-5")}]}""",
            """{"transactions":[{"type":"expense","amount_egp":5,"category":"أكل","person":null,"due_date":null,"date":"28/11/2026","note":"x"}]}""",
            """{"transactions":[{"type":"expense","amount_egp":5,"category":"أكل","person":null,"due_date":null,"date":"2026-02-30","note":"x"}]}""",
            """{"transactions":[{"type":"loan_given","amount_egp":5,"category":"أخرى","person":"باسم","due_date":"بكرة","date":"2026-11-28","note":"x"}]}""",
            """{"transactions":[{"type":"expense","amount_egp":5,"category":"أكل","person":null,"due_date":null,"note":"x"}]}""",   // no date
        )
        for (b in bad) {
            val r = QuickAi.parseTransactions(b)
            assertTrue("must not be accepted: $b", r is QuickAi.Result.NeedsReview && r.malformed)
        }
    }

    @Test fun tooManyTransactionsAreRejected() {
        val many = (1..21).map { tx("expense", "5") }.toTypedArray()
        assertTrue(parse(*many) is QuickAi.Result.NeedsReview)
        assertTrue(parse(*many.take(20).toTypedArray()) is QuickAi.Result.Proposals)
    }

    @Test fun goodAnswerGivesProposalsInOrder() {
        val text = """{"transactions":[
          {"type":"loan_received","amount_egp":1000,"category":"أخرى","person":"باسم","due_date":"2026-12-01","date":"2026-11-28","note":"سلفة"},
          {"type":"expense","amount_egp":1.5,"category":"مواصلات","person":null,"due_date":"2026-12-01","date":"2026-11-27","note":"ميكروباص"},
          {"type":"loan_repaid_received","amount_egp":200,"category":"أخرى","person":"سامي","due_date":null,"date":"2026-11-28","note":"رجع"}]}"""
        val r = QuickAi.parseTransactions(text) as QuickAi.Result.Proposals
        assertEquals(listOf("loan_received", "expense", "loan_repaid_received"), r.items.map { it.type })
        assertEquals(LocalDate.of(2026, 12, 1), r.items[0].dueDate)
        assertNull("due_date is kept only for loans", r.items[1].dueDate)
        assertEquals(1.5, r.items[1].amountEgp, 0.0)
        assertEquals("سامي", r.items[2].person)
    }

    @Test fun tagsAreCleanedAndCategoryOrNoteMayBeMissing() {
        val r = parse("""{"type":"expense","amount_egp":50,"date":"2026-11-28","tags":" فرح, رحلة|فرح "}""") as QuickAi.Result.Proposals
        assertEquals("فرح|رحلة", r.items.single().tags)
        assertEquals("", r.items.single().category)
        assertEquals("", r.items.single().note)
        assertEquals("", one().tags)
    }

    @Test fun jsonReaderHandlesEscapesAndRejectsJunk() {
        assertEquals("a\"b\\c\né", (Json.parse(""""a\"b\\c\né"""") as String))
        assertEquals(mapOf("a" to listOf(1.0, true, null)), Json.parse("""{"a":[1,true,null]}"""))
        for (b in listOf("{", "[1,]", "{\"a\":1,}", "01", "'a'", "{\"a\" 1}", "[1] x", "NaN", "\"a\nb\"")) {
            try { Json.parse(b); throw AssertionError("accepted: $b") } catch (e: Json.JsonError) { /* expected */ }
        }
    }

    // ---------- usage and cost ----------

    @Test fun costUsesThePrices() {
        assertEquals(0.10, QuickAi.INPUT_USD_PER_MILLION, 0.0)
        assertEquals(0.50, QuickAi.OUTPUT_USD_PER_MILLION, 0.0)
        assertEquals(0.10, QuickAi.costUsd(1_000_000, 0), 1e-12)
        assertEquals(0.50, QuickAi.costUsd(0, 1_000_000), 1e-12)
        assertEquals(0.00009, QuickAi.costUsd(500, 80), 1e-12)
        assertEquals(0.0, QuickAi.costUsd(0, 0), 0.0)
        assertEquals(3.0 + 15.0, QuickAi.costUsd(1_000_000, 1_000_000, 3.0, 15.0), 1e-9)
    }

    @Test fun cacheTokensAreBilledAtTheirOwnPrices() {
        // 2,300 tokens written once, then read: reading costs a tenth of the normal input price.
        assertEquals(2300 * 0.125 / 1e6, QuickAi.costUsd(0, 0, cacheWriteTokens = 2300), 1e-12)
        assertEquals(2300 * 0.01 / 1e6, QuickAi.costUsd(0, 0, cacheReadTokens = 2300), 1e-12)
        assertEquals((100 * 0.10 + 50 * 0.50 + 2300 * 0.01) / 1e6, QuickAi.costUsd(100, 50, cacheReadTokens = 2300), 1e-12)
    }

    @Test fun monthCostAddsOnlyThatMonth() {
        val log = listOf(
            QuickAi.UsageEntry("2026-11", 1_000_000, 0, true),
            QuickAi.UsageEntry("2026-11", 0, 1_000_000, false),   // a discarded answer still costs money
            QuickAi.UsageEntry("2026-11", 0, 0, true, cacheReadTokens = 1_000_000),
            QuickAi.UsageEntry("2026-10", 5_000_000, 5_000_000, true),
        )
        assertEquals(0.61, QuickAi.monthCostUsd(log, "2026-11"), 1e-9)
        assertEquals(3.0, QuickAi.monthCostUsd(log, "2026-10"), 1e-9)
        assertEquals(0.0, QuickAi.monthCostUsd(log, "2026-09"), 0.0)
    }

    @Test fun usageIsReadIncludingCacheTokens() {
        val u = Json.parse("""{"input_tokens":12,"output_tokens":56,"cache_creation_input_tokens":2300,"cache_read_input_tokens":40}""")
        assertEquals(QuickAi.Usage(12, 56, 2300, 40), QuickAi.readUsage((u as Map<*, *>).let { it }))
        assertEquals(QuickAi.Usage(1, 2), QuickAi.readUsage(Json.parse("""{"input_tokens":1,"output_tokens":2}""")))
        assertNull(QuickAi.readUsage(Json.parse("""{"input_tokens":1}""")))
        assertNull(QuickAi.readUsage(Json.parse("""{"input_tokens":-1,"output_tokens":2}""")))
        assertNull(QuickAi.readUsage(null))
    }

    // ---------- nothing is saved without confirmation; editing ----------

    @Test fun nothingIsSavedUntilSaveAll() {
        val sink = FakeSink()
        val items = (parse(tx("expense", "60")) as QuickAi.Result.Proposals).items
        assertTrue("parsing must not save", sink.saved.isEmpty())
        assertEquals(1, run { QuickAi.saveAll(items, sink) })
        assertEquals(60.0, sink.saved.single().amountEgp, 0.0)
    }

    @Test fun anEditedCardIsWhatGetsSaved() {
        val sink = FakeSink()
        run { QuickAi.saveAll(listOf(one().copy(amountEgp = 75.5, category = "مواصلات", note = "تاكسي", date = today.minusDays(1))), sink) }
        val saved = sink.saved.single()
        assertEquals(75.5, saved.amountEgp, 0.0)
        assertEquals("مواصلات", saved.category); assertEquals(today.minusDays(1), saved.date); assertEquals("تاكسي", saved.note)
    }

    @Test fun editingTypePersonAndDueDateIsSavedToo() {
        val sink = FakeSink()
        run { QuickAi.saveAll(listOf(one().copy(type = "loan_given", person = "باسم", dueDate = today.plusDays(10))), sink) }
        val s = sink.saved.single()
        assertEquals("loan_given", s.type); assertEquals("باسم", s.person); assertEquals(today.plusDays(10), s.dueDate)
    }

    @Test fun anAddedCardIsSavedAndADeletedOneIsNot() {
        val sink = FakeSink()
        val items = (parse(tx("expense", "10"), tx("expense", "20")) as QuickAi.Result.Proposals).items
        val added = QuickAi.blankProposal(today).copy(amountEgp = 15.0, note = "عصير")
        run { QuickAi.saveAll(items.drop(1) + added, sink) }
        assertEquals(listOf(20.0, 15.0), sink.saved.map { it.amountEgp })
    }

    @Test fun invalidCardsBlockEverythingAndNothingIsSaved() {
        val sink = FakeSink()
        val bad = listOf(one(), one().copy(amountEgp = 0.0))
        try { run { QuickAi.saveAll(bad, sink) }; throw AssertionError("must fail") } catch (e: IllegalArgumentException) { /* expected */ }
        try { run { QuickAi.saveAll(emptyList(), sink) }; throw AssertionError("must fail") } catch (e: IllegalArgumentException) { /* expected */ }
        assertTrue(sink.saved.isEmpty())
    }

    @Test fun validationFollowsTheAddSheetRules() {
        val ok = QuickAi.Proposal("expense", 5.0, "أكل", null, null, today, "x")
        assertNull(QuickAi.validate(ok))
        assertNull(QuickAi.validate(ok.copy(type = "income")))
        assertTrue(QuickAi.validate(ok.copy(amountEgp = 0.0)) != null)
        assertTrue(QuickAi.validate(ok.copy(amountEgp = -1.0)) != null)
        assertTrue(QuickAi.validate(ok.copy(amountEgp = Double.NaN)) != null)
        for (t in listOf("loan_received", "loan_given", "loan_repaid_given", "loan_repaid_received")) {
            assertTrue("$t needs a person", QuickAi.validate(ok.copy(type = t, person = null)) != null)
            assertTrue(QuickAi.validate(ok.copy(type = t, person = "  ")) != null)
            assertNull(QuickAi.validate(ok.copy(type = t, person = "باسم")))
        }
        assertTrue("due date only for loans", QuickAi.validate(ok.copy(dueDate = today.plusDays(3))) != null)
        assertNull(QuickAi.validate(ok.copy(type = "loan_given", person = "باسم", dueDate = today.plusDays(3))))
        assertTrue("due date before the loan date", QuickAi.validate(ok.copy(type = "loan_given", person = "باسم", dueDate = today.minusDays(1))) != null)
        assertTrue(QuickAi.validate(QuickAi.blankProposal(today)) != null)   // a new blank card needs an amount
    }

    // ---------- the key and the test request ----------

    @Test fun theKeyGoesOnlyToAnthropic() {
        assertTrue(QuickAi.isAnthropicUrl(QuickAi.API_URL))
        assertEquals("api.anthropic.com", QuickAi.API_HOST)
        assertFalse(QuickAi.isAnthropicUrl("https://api.anthropic.com.evil.example/v1/messages"))
        assertFalse(QuickAi.isAnthropicUrl("http://api.anthropic.com/v1/messages"))
        assertFalse(QuickAi.isAnthropicUrl("https://example.com/api.anthropic.com/"))
    }

    @Test fun keyIsShownMaskedWithLastFourOnly() {
        val shown = QuickAi.maskKey("sk-ant-api03-SECRETSECRETSECRET-wxyz")
        assertTrue(shown.endsWith("wxyz"))
        assertFalse(shown.contains("SECRET")); assertFalse(shown.contains("sk-ant"))
        assertEquals("••••", QuickAi.maskKey("abc"))
    }

    @Test fun theTestRequestIsTinyAndPinned() {
        val root = Json.parse(QuickAi.testBody()) as Map<*, *>
        assertEquals("claude-haiku-5-5", root["model"]); assertEquals(1.0, root["max_tokens"])
        assertEquals(setOf("model", "max_tokens", "messages"), root.keys)
        assertTrue(QuickAi.readTest(api("x")) is QuickAi.TestOutcome.Ok)
        assertEquals(QuickAi.Usage(500, 80), (QuickAi.readTest(api("x")) as QuickAi.TestOutcome.Ok).usage)
        assertTrue(QuickAi.readTest(api("x", model = "claude-sonnet-5-5")) is QuickAi.TestOutcome.WrongModel)
        assertTrue(QuickAi.readTest("<html>") is QuickAi.TestOutcome.Unreadable)
    }

    @Test fun deeperModelIsAllowedAndCountedAtItsOwnPrice() {
        assertEquals(setOf("claude-haiku-5-5", "claude-sonnet-5-5"), QuickAi.ALLOWED_MODELS)
        val u = QuickAi.Usage(3000, 600)
        val haiku = QuickAi.usageCostUsd(u, smart = false)
        val sonnet = QuickAi.usageCostUsd(u, smart = true)
        assertEquals((3000 * 0.10 + 600 * 0.50) / 1e6, haiku, 1e-12)
        assertEquals((3000 * 2.00 + 600 * 10.00) / 1e6, sonnet, 1e-12)
        val log = listOf(QuickAi.UsageEntry("2026-11", 3000, 600, true), QuickAi.UsageEntry("2026-11", 3000, 600, true, smart = true))
        assertEquals(haiku + sonnet, QuickAi.monthCostUsd(log, "2026-11"), 1e-12)
    }
}
