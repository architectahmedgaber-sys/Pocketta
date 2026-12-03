package app.pocketta.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.pocketta.core.Money
import app.pocketta.core.Reconcile
import app.pocketta.data.Prefs
import app.pocketta.data.Repo
import app.pocketta.data.Txn
import app.pocketta.data.TxType
import java.time.LocalDate
import kotlinx.coroutines.launch

/**
 * 1.35 "Match my balance": type the real balance of a wallet, see the difference, tick the records against your bank list,
 * then add a missing record or write down an explicit fix. Nothing goes to a bank; everything stays on the phone.
 * A fix is not spending and not income.
 */
@Composable
fun ReconcileScreen(repo: Repo, nav: Nav, prefs: Prefs) {
    val scope = rememberCoroutineScope()
    val version by repo.version.collectAsState()
    val walletsFlow = remember { repo.dao.walletsFlow() }
    val wallets by walletsFlow.collectAsState(initial = emptyList())
    var walletId by remember { mutableLongStateOf(0L) }
    LaunchedEffect(wallets.size) {
        if (walletId == 0L || wallets.none { it.id == walletId }) walletId = wallets.firstOrNull { it.id == prefs.lastWallet }?.id ?: wallets.firstOrNull()?.id ?: 0L
    }
    var balance by remember { mutableStateOf(0.0) }
    var records by remember { mutableStateOf<List<Txn>>(emptyList()) }
    LaunchedEffect(version, walletId) {
        if (walletId != 0L) { balance = repo.walletBalance(walletId); records = repo.reconcileRecords(walletId) }
    }
    var actual by remember { mutableStateOf("") }
    var ticked by remember { mutableStateOf(setOf<Long>()) }
    var fixing by remember { mutableStateOf(false) }
    val cur = prefs.baseCurrency
    val actualValue = parseNumber(actual)
    val diff = actualValue?.let { Reconcile.diff(it, balance) }
    val last = Reconcile.lastDay(prefs.reconciles, walletId)
    val history = prefs.reconciles.filter { it.walletId == walletId }.takeLast(5).reversed()

    Scaffold(topBar = { BackBar("Match my balance", { nav.back() }) }) { pad ->
        Column(
            Modifier.padding(pad).fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (wallets.size > 1) Choices(wallets, wallets.firstOrNull { it.id == walletId }, { it.name }, { walletId = it.id; actual = ""; ticked = emptySet() })
            SectionCard {
                Label("Balance in the app")
                Big(Money.fmt(balance) + " " + cur, size = 30)
                Text(
                    if (last == null) "Never matched" else "Matched " + LocalDate.ofEpochDay(last).format(dayFmt),
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            NumberField("Real balance (from your bank app or your pocket)", actual, { actual = it }, suffix = cur)
            if (diff != null) {
                if (Reconcile.isMatched(diff)) {
                    SectionCard(container = MaterialTheme.colorScheme.secondaryContainer) {
                        Text("It matches ✓", fontWeight = FontWeight.Medium)
                        Gap(8)
                        Button(onClick = { scope.launch { repo.reconcileMatched(walletId); actual = ""; ticked = emptySet() } }) { Text("Save this match") }
                    }
                } else {
                    SectionCard(container = MaterialTheme.colorScheme.tertiaryContainer) {
                        Label("Difference")
                        Big((if (diff > 0) "+" else "−") + Money.fmt(Math.abs(diff)) + " " + cur, color = if (diff < 0) MaterialTheme.colorScheme.error else Good, size = 28)
                        Text(
                            if (diff < 0) "The app shows more than there is. Maybe an expense was not recorded."
                            else "The app shows less than there is. Maybe an income was not recorded.",
                            style = MaterialTheme.typography.bodySmall,
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = { nav.open(Route.Add(type = Reconcile.suggestedType(diff), amount = Math.abs(diff), wallet = walletId)) },
                            modifier = Modifier.weight(1f),
                        ) { Text("Add a missing record") }
                        Button(onClick = { fixing = true }, modifier = Modifier.weight(1f)) { Text("Fix the difference") }
                    }
                }
            }
            SectionCard {
                Label(if (last == null) "Records from the last 30 days" else "Records since the last match")
                Text("Tick the ones you see on your bank list.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                if (records.isEmpty()) Text("No records in this time.", style = MaterialTheme.typography.bodySmall)
                for (t in records) {
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = t.id in ticked, onCheckedChange = { on -> ticked = if (on) ticked + t.id else ticked - t.id })
                        Column(Modifier.weight(1f)) {
                            Text(t.note.ifBlank { when (t.type) { TxType.INCOME -> "Income"; TxType.TRANSFER -> "Transfer"; else -> "Expense" } }, maxLines = 1)
                            Text(LocalDate.ofEpochDay(t.epochDay).format(dayFmt), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        val plus = t.type == TxType.INCOME || (t.type == TxType.TRANSFER && t.toWalletId == walletId)
                        Text((if (plus) "+" else "−") + Money.fmt(t.base), fontWeight = FontWeight.Medium, color = if (plus) Good else MaterialTheme.colorScheme.onSurface)
                    }
                }
                if (records.isNotEmpty()) Text("${ticked.size} of ${records.size} ticked", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            if (history.isNotEmpty()) {
                SectionCard {
                    Label("Match history")
                    for (h in history) Row(Modifier.fillMaxWidth().padding(top = 4.dp)) {
                        Text(LocalDate.ofEpochDay(h.day).format(dayFmt), Modifier.weight(1f), style = MaterialTheme.typography.bodySmall)
                        Text(
                            if (h.kind == Reconcile.ADJUST) "Fixed " + (if (h.amount > 0) "+" else "−") + Money.fmt(Math.abs(h.amount)) else "Matched",
                            style = MaterialTheme.typography.bodySmall,
                        )
                    }
                }
            }
            Text("Nothing is sent to a bank. You type the number yourself and it stays on your phone.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
    if (fixing && actualValue != null) {
        var note by remember { mutableStateOf("") }
        FormDialog(
            "Fix the difference", onDismiss = { fixing = false }, saveLabel = "Write down the fix",
            onSave = { scope.launch { repo.reconcileAdjust(walletId, actualValue, note); actual = ""; ticked = emptySet() }; fixing = false },
        ) {
            Text("Not sure where the difference came from? The balance becomes the real one and the fix is written down with its day.", style = MaterialTheme.typography.bodySmall)
            Row { Text("Before", Modifier.weight(1f)); Text(Money.fmt(balance) + " " + cur) }
            Row { Text("Fix", Modifier.weight(1f)); Text((if (actualValue - balance > 0) "+" else "−") + Money.fmt(Math.abs(actualValue - balance)) + " " + cur) }
            Row { Text("After", Modifier.weight(1f)); Text(Money.fmt(actualValue) + " " + cur, fontWeight = FontWeight.Medium) }
            Text("This changes the recorded account balance and may change Available. It is kept as a separate correction, not as income or spending, so your spending history stays accurate.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            TextInput("Note (optional)", note, { note = it })
        }
    }
}
