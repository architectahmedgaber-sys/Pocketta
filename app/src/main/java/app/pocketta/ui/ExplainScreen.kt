package app.pocketta.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.pocketta.core.Money
import app.pocketta.data.ExItem
import app.pocketta.data.ExLine
import app.pocketta.data.ExplainView
import app.pocketta.data.Prefs
import app.pocketta.data.Repo
import java.util.Locale

/** Two decimals on purpose: this screen is about the small differences that the rounded numbers on Today hide. */
private fun two(v: Double): String = String.format(Locale.US, "%,.2f", Math.abs(v))
private fun signed(v: Double): String = (if (v > 0.004) "+" else if (v < -0.004) "−" else "") + two(v)

/** Lines whose only job is to show a number drifting away from the other one (not the planned differences). */
private val watch = setOf("Income dated after today", "Spread bills already paid")

/** "How was this worked out?": the Available, Everything I own, and a side-by-side of the two. */
@Composable
fun ExplainScreen(repo: Repo, nav: Nav, prefs: Prefs, startTab: Int) {
    val version by repo.version.collectAsState()
    var ev by remember { mutableStateOf<ExplainView?>(null) }
    LaunchedEffect(version) { ev = repo.explain() }
    var tab by remember { mutableStateOf(startTab) }
    val cur = prefs.baseCurrency
    Scaffold(topBar = { BackBar("How was this worked out?", { nav.back() }) }) { pad ->
        Column(
            Modifier.padding(pad).fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                for ((i, label) in listOf("Available", "Everything I own", "Compare the two").withIndex()) {
                    FilterChip(selected = tab == i, onClick = { tab = i }, label = { Text(label, maxLines = 2, style = MaterialTheme.typography.labelMedium) }, modifier = Modifier.weight(1f))
                }
            }
            val v = ev ?: return@Column
            when (tab) {
                0 -> {
                    Hero("Available", v.available, cur)
                    Text("What you can still spend until the month ends. It includes the money you had before this month, then accounts for income, spending, commitments and money set aside.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    SectionCard { for (l in v.availableLines) LogLine(l, nav) }
                    TotalRow("Available", v.available, cur)
                    TextButton2("Review the balance behind this number") { nav.open(Route.Wealth) }
                    TextButton2("Compare with Everything I own") { tab = 2 }
                }
                1 -> {
                    Hero("Everything I own", v.mine, cur)
                    Text("What is really there today: your account, your piggy bank and your gold. Money that has not arrived yet is not counted.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    SectionCard { for (l in v.mineLines) LogLine(l, nav) }
                    TotalRow("Everything I own", v.mine, cur)
                    TextButton2("Correct my real balance") { nav.open(Route.Wealth) }
                    TextButton2("Compare with Available") { tab = 2 }
                }
                else -> {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Box2(Modifier.weight(1f), "Available", v.available)
                        Box2(Modifier.weight(1f), "Everything I own", v.mine)
                    }
                    val shownA = Money.short(v.available)
                    val shownB = Money.short(v.mine)
                    if (shownA != shownB && Math.abs(v.gap) < 1.5) {
                        Text("Today shows whole numbers, so $shownA and $shownB look further apart than they are. The real gap is " + two(v.gap) + ".", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Label("From Available to Everything I own")
                    SectionCard {
                        LogLine(ExLine("Available", v.available, bold = true), nav)
                        for (l in v.bridge) LogLine(l, nav, highlight = l.label in watch)
                        if (v.unexplained != 0.0) LogLine(ExLine("Not explained", v.unexplained, "Something is missing here. Review the lines above and correct the source."), nav, highlight = true)
                    }
                    TotalRow("Everything I own", v.mine, cur)
                    if (v.unexplained != 0.0) TextButton2("Correct my real balance") { nav.open(Route.Wealth) }
                    val drift = v.bridge.filter { it.label in watch }
                    Column(
                        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(MaterialTheme.colorScheme.tertiaryContainer).padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        if (Math.abs(v.gap) < 0.005) {
                            Text("The two numbers are the same.", fontWeight = FontWeight.Medium)
                        } else if (drift.isEmpty() && v.unexplained == 0.0) {
                            Row { Text("The two numbers differ by", Modifier.weight(1f), fontWeight = FontWeight.Medium); Text(two(v.gap) + " " + cur, fontWeight = FontWeight.Medium) }
                            Text("Every line above is planned: they answer different questions, so they are not meant to be equal.", style = MaterialTheme.typography.bodySmall)
                        } else {
                            Text("Where the two drift apart", fontWeight = FontWeight.Medium)
                            for (d in drift) Row { Text(d.label, Modifier.weight(1f), style = MaterialTheme.typography.bodySmall); Text(signed(d.amount) + " " + cur, style = MaterialTheme.typography.bodySmall) }
                            if (v.unexplained != 0.0) Row { Text("Not explained", Modifier.weight(1f), style = MaterialTheme.typography.bodySmall); Text(signed(v.unexplained) + " " + cur, style = MaterialTheme.typography.bodySmall) }
                            Text("Tap a highlighted line to see which entries.", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }
            Gap(24)
        }
    }
}

@Composable
private fun Hero(label: String, value: Double, cur: String) {
    SectionCard {
        Label(label)
        Big(two(value) + " " + cur, size = 32)
    }
}

@Composable
private fun Box2(modifier: Modifier, label: String, value: Double) {
    Column(modifier.clip(RoundedCornerShape(16.dp)).background(MaterialTheme.colorScheme.surfaceContainer).padding(12.dp)) {
        Label(label)
        Big(two(value), size = 22)
    }
}

@Composable
private fun TotalRow(label: String, value: Double, cur: String) {
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(MaterialTheme.colorScheme.primaryContainer).padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, Modifier.weight(1f), fontWeight = FontWeight.Medium)
        Text(two(value) + " " + cur, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun TextButton2(text: String, onClick: () -> Unit) {
    androidx.compose.material3.OutlinedButton(onClick = onClick, modifier = Modifier.fillMaxWidth()) { Text(text) }
}

/** Where a line without entries can be changed: the real balance, the salary setup, the piggy bank or gold. */
private fun lineFix(label: String): String? = when (label) {
    "Balance you started with", "Money in my account", "Money from before this month" -> "balance"
    "Salary still expected", "Salary not received yet" -> "income"
    "In my piggy bank" -> "piggy"
    "Gold at today's price" -> "gold"
    else -> null
}

/** One line of a log. A line with entries opens when tapped. */
@Composable
private fun LogLine(l: ExLine, nav: Nav, highlight: Boolean = false) {
    var open by remember { mutableStateOf(false) }
    val has = l.items.isNotEmpty()
    val bg = if (highlight) Modifier.clip(RoundedCornerShape(10.dp)).background(Color(0x33F2B600)) else Modifier
    Column(Modifier.fillMaxWidth().then(bg).then(if (has) Modifier.clickable { open = !open } else Modifier).padding(vertical = 10.dp, horizontal = if (highlight) 8.dp else 0.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text((if (has) (if (open) "▾ " else "▸ ") else "") + tr(l.label), style = MaterialTheme.typography.bodyLarge, fontWeight = if (l.bold) FontWeight.Medium else FontWeight.Normal)
                if (l.note.isNotEmpty()) Text(tr(l.note), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            val c = if (l.bold) Color.Unspecified else if (l.amount > 0.004) Good else if (l.amount < -0.004) MaterialTheme.colorScheme.error else Color.Unspecified
            Text(if (l.bold) two(l.amount) else signed(l.amount), color = c, fontWeight = FontWeight.Medium)
        }
        val fix = lineFix(l.label)
        if (fix != null) androidx.compose.material3.OutlinedButton(
            onClick = {
                when (fix) {
                    "balance" -> nav.open(Route.Wealth)
                    "income" -> nav.open(Route.Income)
                    "piggy" -> nav.open(Route.Piggy)
                    "gold" -> nav.open(Route.Currencies)
                }
            },
            modifier = Modifier.padding(top = 6.dp),
        ) { Text("Edit") }
        if (open) for (i in l.items.take(60)) ItemRow(i, nav)
        if (open && l.items.size > 60) Text("Showing the first 60", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun ItemRow(i: ExItem, nav: Nav) {
    val canOpen = i.transactionId != null || i.destination != null
    val open: () -> Unit = {
        when {
            i.transactionId != null -> nav.open(Route.Add(txnId = i.transactionId))
            i.destination == "commitments" -> nav.tab(Route.Commit)
            i.destination == "income" -> nav.open(Route.Income)
            i.destination == "goals" -> nav.open(Route.Goals)
        }
    }
    // A big, clear row: a 56dp touch target with the name and date on the left, the amount, and an "Edit" button when it can be changed.
    Row(
        Modifier.fillMaxWidth().padding(top = 6.dp).clip(RoundedCornerShape(14.dp)).background(MaterialTheme.colorScheme.surfaceContainer)
            .then(if (canOpen) Modifier.clickable(onClick = open) else Modifier)
            .heightIn(min = 56.dp).padding(start = 14.dp, end = 8.dp, top = 8.dp, bottom = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Column(Modifier.weight(1f)) {
            Text(tr(i.title), style = MaterialTheme.typography.bodyLarge)
            i.date?.let { Text(it.dayOfMonth.toString() + "/" + it.monthValue, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        }
        val v = i.amount * i.direction
        val c = if (i.direction == 0) Color.Unspecified else if (v > 0.004) Good else if (v < -0.004) MaterialTheme.colorScheme.error else Color.Unspecified
        Text(if (i.direction == 0) two(i.amount) else signed(i.amount * i.direction), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold, color = c)
        if (canOpen) androidx.compose.material3.FilledTonalButton(onClick = open, contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 14.dp)) { Text("Edit") }
    }
}
