package app.pocketta.ui

import android.content.Intent
import android.widget.Toast
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.pocketta.ai.AiConfig
import app.pocketta.core.FreshStart
import app.pocketta.data.Prefs
import app.pocketta.data.Repo
import app.pocketta.i18n.Tr
import kotlinx.coroutines.launch

/**
 * 1.43 Start over with choices. Every box says what is wiped; the usual choice wipes spending and old balances and keeps
 * installments, bills, gam'eya, loans and the salary. A safety copy is taken first, then the real balance is asked for.
 */
@Composable
fun FreshStartScreen(repo: Repo, nav: Nav, prefs: Prefs) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    var o by remember { mutableStateOf(FreshStart.KEEP_COMMITMENTS) }
    var confirm by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var stage by remember { mutableIntStateOf(0) }
    var balance by remember { mutableStateOf("") }
    var salaryArrived by remember { mutableStateOf(true) }
    var paidMode by remember { mutableIntStateOf(FreshStart.PAID_FROM_START) }
    var full by remember { mutableIntStateOf(0) }
    var undo by remember { mutableStateOf(false) }

    Scaffold(topBar = { BackBar("Start over", { nav.back() }) }) { pad ->
        Column(
            Modifier.padding(pad).fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (stage == 0) {
                Text("Tick what you want deleted. Whatever you leave unticked stays exactly as it is.", style = MaterialTheme.typography.bodyMedium)
                SectionCard {
                    Pick("Spending, income and old balances", "Every record, the starting balance, corrections and month-end notes", o.txns) { o = o.copy(txns = it) }
                    Pick("Goals", null, o.goals) { o = o.copy(goals = it) }
                    Pick("Piggy bank", null, o.piggy) { o = o.copy(piggy = it) }
                    Pick("Gold", "What you bought and saved", o.gold) { o = o.copy(gold = it) }
                    Pick("Reserved money", "Money you set aside by hand", o.reserves) { o = o.copy(reserves = it) }
                    Pick("Category limits", "The categories stay, only their monthly limits go", o.limits) { o = o.copy(limits = it) }
                    Pick("Saved history", "Wealth history and saved prices", o.history) { o = o.copy(history = it) }
                }
                SectionCard {
                    Label("Commitments")
                    Pick("Installments", "Kept with how many you have paid", o.installments) { o = o.copy(installments = it) }
                    Pick("Bills and subscriptions", null, o.bills) { o = o.copy(bills = it) }
                    Pick("Gam'eya", null, o.circles) { o = o.copy(circles = it) }
                    Pick("Loans", "Lent and borrowed money with its repayments", o.loans) { o = o.copy(loans = it) }
                }
                SectionCard {
                    Pick("Salary and living cost setup", "Salary, raises, savings per month, living cost", o.salary) { o = o.copy(salary = it) }
                    Pick("Miqrish notes and chat", null, o.notes) { o = o.copy(notes = it) }
                }
                Text(
                    "Categories, tags, your AI key and the look you chose always stay. A backup is saved automatically first, and you can undo right after.",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                OutlinedButton(onClick = { nav.open(Route.Explain(0)) }, modifier = Modifier.fillMaxWidth()) { Text("Check my numbers first (deletes nothing)") }
                Button(
                    enabled = o.anything && !busy, onClick = { confirm = true }, modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error),
                ) { Text("Start over with these choices") }
                OutlinedButton(onClick = { o = o.copy(txns = true); stage = 1 }, modifier = Modifier.fillMaxWidth()) { Text("I already started over: fix this month's balance, salary and payments") }
                TextButton(onClick = { full = 1 }) { Text("Delete absolutely everything instead", color = MaterialTheme.colorScheme.error) }
            } else {
                SectionCard(container = MaterialTheme.colorScheme.secondaryContainer) {
                    Text("Done ✓", fontWeight = FontWeight.Medium)
                    Text("A backup was saved before deleting.", style = MaterialTheme.typography.bodySmall)
                }
                if (o.txns) {
                    SectionCard {
                        Label("Money you have this month")
                        NumberField("Money you have now, before salary (0 if nothing)", balance, { balance = it }, suffix = prefs.baseCurrency)
                        Pick2("This month's salary has already arrived", "It is added on top of this money. Leave it unticked if it is still coming: it is then counted as expected.", salaryArrived) { salaryArrived = it }
                        Label("This month's installments and bills")
                        Radio("Paid", "They show in the month as paid, once, and come off the money.", paidMode == FreshStart.PAID_FROM_START) { paidMode = FreshStart.PAID_FROM_START }
                        Radio("Not paid yet", "They come off what is left.", paidMode == FreshStart.UNPAID) { paidMode = FreshStart.UNPAID }
                        Gap(8)
                        Button(enabled = parseNumber(balance) != null, onClick = {
                            scope.launch { repo.finishFreshStart(parseNumber(balance)!!, salaryArrived, paidMode); nav.back() }
                        }) { Text("Save my balance") }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedButton(onClick = { undo = true }) { Text("Undo everything") }
                    TextButton(onClick = { nav.back() }) { Text(if (o.txns) "Later" else "Close") }
                }
            }
        }
    }

    if (confirm) ConfirmDialog(
        "Start over?",
        Tr.t("Deleted", prefs.lang) + ": " + wipeList(o, prefs.lang).ifEmpty { Tr.t("nothing", prefs.lang) } + "\n\n" +
            Tr.t("Stays", prefs.lang) + ": " + keepList(o, prefs.lang).ifEmpty { Tr.t("nothing", prefs.lang) } + "\n\n" + Tr.t("A backup is saved first.", prefs.lang),
        "Delete now",
        onConfirm = {
            confirm = false; busy = true
            scope.launch {
                runCatching { repo.safetyCopy() }.onFailure {
                    Toast.makeText(context, Tr.t("Couldn't save the backup", prefs.lang), Toast.LENGTH_LONG).show()
                    busy = false
                    return@launch
                }
                if (o.notes) AiConfig(context).also { it.clearNotes(); it.clearChat() }
                repo.freshStart(o)
                busy = false
                if (o.txns) stage = 1 else { Toast.makeText(context, Tr.t("Done", prefs.lang), Toast.LENGTH_SHORT).show(); nav.back() }
            }
        },
        onDismiss = { confirm = false },
    )

    if (undo) ConfirmDialog(
        "Undo?", "Everything goes back to how it was before you started over. The app restarts.", "Undo",
        onConfirm = {
            undo = false
            scope.launch {
                val f = repo.latestSafetyCopy()
                if (f != null && repo.importFrom(android.net.Uri.fromFile(f))) {
                    val i = context.packageManager.getLaunchIntentForPackage(context.packageName)
                    if (i != null) context.startActivity(Intent.makeRestartActivityTask(i.component))
                    Runtime.getRuntime().exit(0)
                } else Toast.makeText(context, Tr.t("No backup found", prefs.lang), Toast.LENGTH_SHORT).show()
            }
        },
        onDismiss = { undo = false },
    )

    FullResetDialogs(repo, prefs, full) { full = it }
}

private fun items(o: FreshStart.Options, wiped: Boolean, lang: String): String = listOf(
    "Spending and income" to o.txns, "Goals" to o.goals, "Piggy bank" to o.piggy, "Gold" to o.gold, "Reserved money" to o.reserves, "Category limits" to o.limits, "Saved history" to o.history, "Installments" to o.installments, "Bills" to o.bills,
    "Gam'eya" to o.circles, "Loans" to o.loans, "Salary setup" to o.salary, "Miqrish notes" to o.notes,
).filter { it.second == wiped }.joinToString("، ".takeIf { lang == "AR" } ?: ", ") { Tr.t(it.first, lang) }

private fun wipeList(o: FreshStart.Options, lang: String) = items(o, true, lang)
private fun keepList(o: FreshStart.Options, lang: String) = items(o, false, lang)

@Composable
private fun Pick(title: String, sub: String?, on: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Checkbox(checked = on, onCheckedChange = onChange)
        Column(Modifier.weight(1f)) {
            Text(title, fontWeight = FontWeight.Medium)
            Text(
                (if (on) "Will be deleted" else "Stays") + (if (sub != null) " · $sub" else ""),
                style = MaterialTheme.typography.bodySmall, color = if (on) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
private fun Pick2(title: String, sub: String, on: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Checkbox(checked = on, onCheckedChange = onChange)
        Column(Modifier.weight(1f)) {
            Text(title, fontWeight = FontWeight.Medium)
            Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun Radio(title: String, sub: String, on: Boolean, onPick: () -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        RadioButton(selected = on, onClick = onPick)
        Column(Modifier.weight(1f)) {
            Text(title, fontWeight = FontWeight.Medium)
            Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}
