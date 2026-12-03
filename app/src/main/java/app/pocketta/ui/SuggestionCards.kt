package app.pocketta.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.pocketta.core.Money
import app.pocketta.core.Recurring
import app.pocketta.core.RepeatSuggestion
import app.pocketta.core.Reserve
import app.pocketta.core.Unusual
import app.pocketta.data.Bill
import app.pocketta.data.HomeState
import app.pocketta.data.Prefs
import app.pocketta.data.Repo
import app.pocketta.data.Txn
import java.time.LocalDate
import kotlinx.coroutines.launch

/**
 * 1.35: two kinds of quiet suggestion on Today. Nothing is created or changed until you tap, and each can be dismissed:
 * an expense that looks exceptional, and spending that repeats (a bill or a reserve). You can always do both by hand.
 */
@Composable
fun SuggestionCards(repo: Repo, prefs: Prefs, s: HomeState) {
    val scope = rememberCoroutineScope()
    val version by repo.version.collectAsState()
    var ex by remember { mutableStateOf<Pair<Txn, Unusual.Verdict>?>(null) }
    var rep by remember { mutableStateOf<RepeatSuggestion?>(null) }
    LaunchedEffect(version) {
        ex = repo.exceptionalSuggestion()
        rep = repo.repeatSuggestions().firstOrNull()
    }
    var billDraft by remember { mutableStateOf<Bill?>(null) }
    var reserveDraft by remember { mutableStateOf<Reserve?>(null) }
    val cur = prefs.baseCurrency
    ex?.let { (t, v) ->
        SectionCard(container = Warn.copy(alpha = 0.10f)) {
            Text("🔶 This looks exceptional", fontWeight = FontWeight.Medium)
            Gap(4)
            Text(t.note.ifBlank { "Expense" } + " · " + Money.short(t.base) + " " + cur)
            Text(
                "It is about ${v.times.toInt()} times your usual day. Marked exceptional, it still comes off your balance but is left out of your usual spending and the money-lasts guess.",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Gap(8)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = { scope.launch { repo.markExceptional(t, true) } }, modifier = Modifier.weight(1f)) { Text("Yes, exceptional") }
                OutlinedButton(onClick = { scope.launch { repo.markExceptional(t, false) } }, modifier = Modifier.weight(1f)) { Text("No, normal") }
            }
        }
    }
    rep?.let { sg ->
        SectionCard {
            Text(if (sg.kind == Recurring.BILL) "💡 This looks like a monthly bill" else "💡 This keeps coming back", fontWeight = FontWeight.Medium)
            Gap(4)
            Text(sg.name + " · " + Money.short(sg.amount) + " " + cur)
            Text(
                "Seen ${sg.count} times: " + sg.days.takeLast(3).joinToString(", ") { LocalDate.ofEpochDay(it).format(dayFmt) },
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text(
                if (sg.kind == Recurring.BILL) "Suggestion: add it as a monthly bill so it is planned." else "Suggestion: set aside ${Money.short(sg.monthly)} a month so it does not surprise you.",
                style = MaterialTheme.typography.bodySmall,
            )
            Gap(8)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = {
                    if (sg.kind == Recurring.BILL) {
                        var due = LocalDate.ofEpochDay(sg.days.last()).plusMonths(1)
                        while (due.isBefore(LocalDate.now())) due = due.plusMonths(1)
                        billDraft = Bill(name = sg.name, amount = sg.amount, nextDue = due.toEpochDay(), anchorDay = sg.dayOfMonth, categoryId = sg.categoryId)
                    } else {
                        reserveDraft = Reserve(0L, sg.name, Math.round(sg.monthly).toDouble(), sg.categoryId, null, true, LocalDate.now().toEpochDay())
                    }
                }, modifier = Modifier.weight(1f)) { Text(if (sg.kind == Recurring.BILL) "Add as a bill" else "Set it aside") }
                OutlinedButton(onClick = { scope.launch { repo.dismissRepeat(sg) } }, modifier = Modifier.weight(1f)) { Text("Ignore") }
            }
        }
    }
    billDraft?.let { BillEditor(repo, prefs, it) { billDraft = null } }
    reserveDraft?.let { ReserveDialog(repo, s, it, cur) { reserveDraft = null } }
}
