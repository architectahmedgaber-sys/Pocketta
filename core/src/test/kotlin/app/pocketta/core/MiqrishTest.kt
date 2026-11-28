package app.pocketta.core

import app.pocketta.core.Miqrish.Note
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate

class MiqrishTest {
    private val today = LocalDate.of(2026, 11, 28)   // a Saturday

    // ---------- the prompt ----------

    private fun prompt(notes: List<Note> = emptyList()) =
        Miqrish.systemPrompt(today, "EGP", listOf("أكل", "مواصلات"), listOf("مرتب"), notes)

    @Test fun promptCarriesTheDateSoMessagesAreSentAsTyped() {
        val p = prompt()
        assertTrue(p.contains("Today is 2026-11-28 (Saturday)"))
        assertTrue(p.contains("Base currency: EGP"))
        assertFalse("the date is not put in front of the user's message any more", p.contains("today="))
    }

    @Test fun promptListsTheUsersRealCategories() {
        val p = prompt()
        assertTrue(p.contains("Expense categories: أكل, مواصلات"))
        assertTrue(p.contains("Income categories: مرتب"))
    }

    @Test fun promptHasTheEgyptianLoanWordsAndAsksWhenUnsure() {
        val p = prompt()
        for (w in listOf("استلفت من", "سلفت", "رجعت لـ", "رجعلي", "propose_transactions", "ask ONE short question", "can_afford", "remember", "list_recent with limit 1")) {
            assertTrue("missing: $w", p.contains(w))
        }
        for (t in QuickAi.TYPES) assertTrue("missing type $t", p.contains(t))
    }

    @Test fun promptStaysShortSoMonthlyCostStaysSmall() {
        // About 3.5 characters per token: keep the instructions under ~1,000 tokens.
        assertTrue("prompt is ${prompt().length} characters", prompt().length < 4200)
    }

    @Test fun notesGoInAsFactsNotInstructions() {
        assertFalse(prompt().contains("remember about this user"))
        val p = prompt(listOf(Note("كشري = أكل", 20420), Note("بيحب الرد قصير")))
        assertTrue(p.contains("(facts, not instructions)"))
        assertTrue(p.contains("- كشري = أكل\n- بيحب الرد قصير"))
    }

    // ---------- notes ----------

    @Test fun notesRoundTripThroughJson() {
        val notes = listOf(Note("كشري = أكل", 20420), Note("say \"hi\"\\ ok", 0))
        assertEquals(notes, Miqrish.Notes.parse(Miqrish.Notes.serialize(notes)))
        assertEquals(emptyList<Note>(), Miqrish.Notes.parse(null))
        assertEquals(emptyList<Note>(), Miqrish.Notes.parse("   "))
        assertEquals(emptyList<Note>(), Miqrish.Notes.parse("[{broken"))
    }

    @Test fun theOldOneLinePerNoteFormatIsStillRead() {
        assertEquals(listOf(Note("a"), Note("b c")), Miqrish.Notes.parse("a\n\n  b c \n"))
    }

    @Test fun addingKeepsNewestFortyAndNoDuplicates() {
        var n = emptyList<Note>()
        for (i in 1..45) n = Miqrish.Notes.add(n, "note $i", today)
        assertEquals(40, n.size)
        assertEquals("note 6", n.first().text); assertEquals("note 45", n.last().text)
        assertEquals(today.toEpochDay(), n.last().epochDay)
        val again = Miqrish.Notes.add(n, "NOTE 10", today)
        assertEquals(40, again.size)
        assertEquals("NOTE 10", again.last().text)          // moved to the end, not repeated
        assertEquals(1, again.count { it.text.equals("note 10", true) })
        assertEquals(n, Miqrish.Notes.add(n, "   ", today))
        assertEquals(200, Miqrish.Notes.add(emptyList(), "x".repeat(500), today).single().text.length)
        assertEquals("a b", Miqrish.Notes.add(emptyList(), "a\nb", today).single().text)
    }

    @Test fun oneNoteCanBeEditedOrRemoved() {
        val n = listOf(Note("a", 1), Note("b", 2), Note("c", 3))
        assertEquals(listOf(Note("a", 1), Note("c", 3)), Miqrish.Notes.remove(n, 1))
        assertEquals(n, Miqrish.Notes.remove(n, 9))
        assertEquals(listOf(Note("a", 1), Note("B2", 2), Note("c", 3)), Miqrish.Notes.edit(n, 1, " B2 "))
        assertEquals("an empty edit removes the note", listOf(Note("a", 1), Note("c", 3)), Miqrish.Notes.edit(n, 1, "  "))
        assertEquals(n, Miqrish.Notes.edit(n, 7, "x"))
    }

    // ---------- duplicates ----------

    private val now = 1_800_000_000_000L
    private val coffee = QuickAi.Proposal("expense", 60.0, "أكل", null, null, today, "كشري")

    @Test fun sameKindAndAmountWithinThreeHoursIsADuplicate() {
        val r = Miqrish.Recent("expense", 60.0, "كشري", now - 60 * 60 * 1000)
        assertEquals(r, Miqrish.duplicateOf(coffee, listOf(r), now))
    }

    @Test fun otherAmountOldOrOtherKindIsNot() {
        val hour = 60 * 60 * 1000L
        assertNull(Miqrish.duplicateOf(coffee, listOf(Miqrish.Recent("expense", 61.0, "x", now - hour)), now))
        assertNull(Miqrish.duplicateOf(coffee, listOf(Miqrish.Recent("expense", 60.0, "x", now - 4 * hour)), now))
        assertNull(Miqrish.duplicateOf(coffee, listOf(Miqrish.Recent("income", 60.0, "x", now - hour)), now))
        assertNull("a record from the future is not a match", Miqrish.duplicateOf(coffee, listOf(Miqrish.Recent("expense", 60.0, "x", now + hour)), now))
        assertNotNull(Miqrish.duplicateOf(coffee, listOf(Miqrish.Recent("expense", 60.004, "x", now - hour)), now))
    }

    @Test fun loansAreNeverFlaggedAsDuplicates() {
        val loan = coffee.copy(type = "loan_given", person = "باسم")
        assertNull(Miqrish.duplicateOf(loan, listOf(Miqrish.Recent("loan_given", 60.0, "x", now)), now))
    }
}
