package app.pocketta.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.pocketta.core.CItem
import app.pocketta.core.Budget
import app.pocketta.core.Cycle
import app.pocketta.core.Glance
import app.pocketta.core.MonthGlance
import app.pocketta.core.MonthValues
import app.pocketta.core.Money
import app.pocketta.core.Ym
import app.pocketta.data.Prefs
import app.pocketta.data.Repo
import app.pocketta.data.Source
import app.pocketta.data.Txn
import app.pocketta.data.TxType
import kotlinx.coroutines.launch

/** The card's numbers for one month: [items] are the month's commitment rows, [txns] its real transactions. [carry] is what was left from before (current month only). */
fun glanceOf(items: List<CItem>, txns: List<Txn>, prefs: Prefs, cycle: Cycle, carry: Double): MonthGlance {
    val fixed = setOf(Source.BILL, Source.INSTALLMENT, Source.CIRCLE, Source.LOAN)
    val living = txns.filter { it.type == TxType.EXPENSE && it.source != Source.PIGGY && it.source !in fixed }.sumOf { it.base }
    val other = txns.filter { it.type == TxType.INCOME && it.source != Source.SALARY && it.source != Source.CIRCLE && it.source != Source.PIGGYOUT }.sumOf { it.base }
    val ym = Ym.of(cycle.end)
    val limit = prefs.livingOverrides[ym] ?: prefs.livingBase
    return Glance.build(items, other, living, limit, carry)
}

/** The month in one look: what comes in, commitments, what is left of the living cost number, and what is kept at the end. */
@Composable
fun MonthGlanceCard(g: MonthGlance, cycle: Cycle, prefs: Prefs, repo: Repo, current: Boolean, modifier: Modifier = Modifier) {
    val scope = rememberCoroutineScope()
    val cur = prefs.baseCurrency
    val ym = Ym.of(cycle.end)
    var edit by remember { mutableStateOf(false) }
    val muted = MaterialTheme.colorScheme.onSurfaceVariant

    @Composable
    fun line(name: String, sub: String?, chip: String?, amount: Double, plus: Boolean, color: Color = Color.Unspecified) {
        Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Column(Modifier.weight(1f)) {
                Text(name, fontWeight = FontWeight.Medium)
                if (sub != null) Text(sub, style = MaterialTheme.typography.bodySmall, color = muted)
            }
            if (chip != null) Text(chip, style = MaterialTheme.typography.labelSmall, color = muted)
            Text((if (plus && amount > 0) "+" else if (!plus && amount > 0) "−" else "") + Money.short(amount), fontWeight = FontWeight.SemiBold, color = color)
        }
    }

    SectionCard(modifier) {
        Label("This month at a glance")
        Gap(4)
        if (current) line("Left from last month", null, null, g.carry, true, Good)
        line("Salary", null, if (g.salary.expected > 0 && g.salary.received == 0.0) "Expected" else if (g.salary.received > 0) "Received" else null, g.salary.total, true, Good)
        line("Gam'eya", null, if (g.gameya.expected > 0) "Expected" else if (g.gameya.received > 0) "Received" else null, g.gameya.total, true, Good)
        line("Other income", if (g.external.expected > 0) "Received ${Money.short(g.external.received)} · expected ${Money.short(g.external.expected)}" else null, null, g.external.total, true, Good)
        Row(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
            Text("Total income", fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
            Text(Money.short(g.income), fontWeight = FontWeight.Bold, color = Good)
        }
        Gap(4)
        line("Commitments this month", "Paid ${Money.short(g.commitments - g.commitmentsLeft)} · ${Money.short(g.commitmentsLeft)} left", null, g.commitments, false)
        Gap(8)

        // The living cost number: a limit you stay inside. What is left of it is the big number.
        val level = g.livingLevel
        val tone = when (level) { Budget.Level.OVER -> MaterialTheme.colorScheme.error; Budget.Level.NEAR -> Warn; else -> Good }
        SectionCard(Modifier, container = MaterialTheme.colorScheme.secondaryContainer, onClick = { edit = true }) {
            if (g.livingBudget > 0) {
                val left = g.livingBudget - g.livingSpent
                Label(if (left < 0) "Over the living cost by" else "Living cost left")
                Big(Money.short(kotlin.math.abs(left)) + " " + cur, color = if (left < 0) MaterialTheme.colorScheme.error else Color.Unspecified, size = 30)
                Gap(6)
                val frac = (g.livingSpent / g.livingBudget).toFloat().coerceIn(0f, 1f)
                Row(Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(6.dp)).background(MaterialTheme.colorScheme.surfaceVariant)) {
                    if (frac > 0f) Box(Modifier.weight(frac).fillMaxHeight().background(tone))
                    if (frac < 1f) Box(Modifier.weight(1f - frac).fillMaxHeight())
                }
                Gap(4)
                Text("Spent ${Money.short(g.livingSpent)} · limit ${Money.short(g.livingBudget)}", style = MaterialTheme.typography.bodySmall, color = muted)
                if (level == Budget.Level.NEAR) Text("You are close to the living cost limit", style = MaterialTheme.typography.bodySmall, color = tone)
                if (level == Budget.Level.OVER) Text("You went over the living cost", style = MaterialTheme.typography.bodySmall, color = tone)
            } else {
                Label("Living cost")
                Text("Set the amount you will not go over this month", fontWeight = FontWeight.Medium)
                Text("Tap to set it. Spent so far ${Money.short(g.livingSpent)}", style = MaterialTheme.typography.bodySmall, color = muted)
            }
        }
        Gap(8)
        SectionCard(Modifier) {
            Label(if (current) "Kept at the end of the month" else "This month adds")
            Big(Money.short(g.left) + " " + cur, color = if (g.left < 0) MaterialTheme.colorScheme.error else Good, size = 28)
            Text("Income ${Money.short(g.income)} − commitments ${Money.short(g.commitments)} − living ${Money.short(g.livingCounted)}", style = MaterialTheme.typography.bodySmall, color = muted)
            Text("Counts that you stay inside the living cost", style = MaterialTheme.typography.bodySmall, color = muted)
        }
    }

    if (edit) {
        var t by remember(ym) { mutableStateOf(numText(prefs.livingOverrides[ym] ?: prefs.livingBase)) }
        val v = parseNumber(t)
        FormDialog(
            "Living cost", onDismiss = { edit = false },
            saveEnabled = v != null && v >= 0,
            onDelete = if (prefs.livingOverrides.containsKey(ym)) ({
                scope.launch { repo.set("livingOverrides", MonthValues.format(prefs.livingOverrides - ym)) }; edit = false
            }) else null,
            onSave = {
                scope.launch {
                    if (prefs.livingBase <= 0.0 && prefs.livingOverrides.isEmpty()) repo.set("livingBase", v ?: 0.0)
                    else repo.set("livingOverrides", MonthValues.format(prefs.livingOverrides + (ym to (v ?: 0.0))))
                }
                edit = false
            },
        ) {
            Text("The amount you will not go over this month. Next months keep the normal one.", style = MaterialTheme.typography.bodySmall)
            NumberField("Living cost", t, { t = it }, suffix = cur)
        }
    }
}
