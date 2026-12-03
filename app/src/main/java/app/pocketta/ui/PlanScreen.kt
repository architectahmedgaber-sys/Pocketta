package app.pocketta.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.pocketta.core.Decision
import app.pocketta.core.Money
import app.pocketta.core.Ym
import app.pocketta.core.Planning
import app.pocketta.data.CatStat
import app.pocketta.data.PlanData
import app.pocketta.data.Prefs
import app.pocketta.data.Repo
import java.time.LocalDate

/** Three tools for deciding ahead: try a decision, what if I cut something, and what to do when money runs short. */
@Composable
fun PlanScreen(repo: Repo, nav: Nav, prefs: Prefs) {
    val version by repo.version.collectAsState()
    var data by remember { mutableStateOf<PlanData?>(null) }
    LaunchedEffect(version, prefs) { data = repo.planData() }
    Scaffold(topBar = { BackBar("Plan ahead", { nav.back() }) }) { pad ->
        val d = data
        Column(
            Modifier.padding(pad).fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            if (d == null) return@Column
            EmergencyCard(d, prefs.baseCurrency, always = true)
            AffordCard(d, prefs, repo)
            SimulateCard(d, prefs)
            Gap(24)
        }
    }
}

@Composable
private fun PlanLine(label: String, value: String, color: androidx.compose.ui.graphics.Color = androidx.compose.ui.graphics.Color.Unspecified, bold: Boolean = false) {
    Row(Modifier.padding(vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(label, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
        Text(value, color = color, fontWeight = if (bold) FontWeight.Medium else FontWeight.Medium)
    }
}

private fun monthsText(m: Int): String = if (m <= 0) "now" else if (m == 1) "1 month" else "$m months"

/**
 * Try a decision before making it: a big purchase, paying over some months, or joining a new gam'eya.
 * It shows what happens to the available and the free money now, and to the plan of each coming month. Nothing is saved or sent anywhere.
 */
@Composable
fun AffordCard(d: PlanData, p: Prefs, repo: Repo) {
    var text by remember { mutableStateOf("") }
    var monthsText by remember { mutableStateOf("3") }
    var mode by remember { mutableStateOf(Decision.Mode.ONCE) }
    var ahead by remember { mutableStateOf<List<Pair<Int, Double>>>(emptyList()) }
    val version by repo.version.collectAsState()
    LaunchedEffect(version) { ahead = repo.planAhead() }
    val amount = parseNumber(text) ?: 0.0
    val months = (parseNumber(monthsText) ?: 1.0).toInt().coerceIn(1, 60)
    val b = d.home.budget
    val cur = p.baseCurrency
    SectionCard {
        Label("Try a decision")
        Gap(4)
        Text("A big purchase, paying over some months, or a new gam'eya. See what it does before you decide.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Gap(8)
        Choices(listOf(Decision.Mode.ONCE, Decision.Mode.SPLIT, Decision.Mode.SHARE), mode, {
            when (it) { Decision.Mode.ONCE -> "Pay it now"; Decision.Mode.SPLIT -> "Pay over months"; Decision.Mode.SHARE -> "New gam'eya" }
        }, { mode = it })
        Gap(8)
        NumberField(if (mode == Decision.Mode.SHARE) "Share each month" else "Price", text, { text = it }, suffix = cur)
        if (mode != Decision.Mode.ONCE) {
            Gap(8)
            NumberField("Number of months", monthsText, { monthsText = it }, decimal = false)
        }
        if (amount > 0) {
            val r = Decision.simulate(mode, amount, months, b.left, d.home.free, ahead)
            val tone = when (r.verdict) {
                Decision.Verdict.GOOD -> Good
                Decision.Verdict.TIGHT -> Warn
                Decision.Verdict.NO -> MaterialTheme.colorScheme.error
            }
            Gap(10)
            Text(
                when (r.verdict) {
                    Decision.Verdict.GOOD -> "Yes, it fits"
                    Decision.Verdict.TIGHT -> "It fits, but it takes from what you set apart"
                    Decision.Verdict.NO -> "It does not fit"
                },
                color = tone, fontWeight = FontWeight.Medium, style = MaterialTheme.typography.titleMedium,
            )
            Gap(6)
            if (r.months > 1) PlanLine("Each month", Money.short(r.monthly) + " " + cur)
            PlanLine("Available now", Money.short(b.left) + " " + cur)
            PlanLine("Available after", Money.short(r.availableAfter) + " " + cur, color = tone, bold = true)
            PlanLine("Free now", Money.short(d.home.free) + " " + cur)
            PlanLine("Free after", Money.short(r.freeAfter) + " " + cur, color = tone, bold = true)
            if (r.ahead.isNotEmpty()) {
                Gap(6)
                Label("What is left in the coming months")
                for (m in r.ahead) {
                    PlanLine(
                        Ym.start(m.ym).format(monthYearFmt), Money.short(m.before) + " → " + Money.short(m.after) + " " + cur,
                        color = if (m.after < 0) MaterialTheme.colorScheme.error else androidx.compose.ui.graphics.Color.Unspecified, bold = m.after < 0,
                    )
                }
                if (ahead.size < r.months - 1) Text("The plan only looks ${ahead.size} months ahead.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            if (mode == Decision.Mode.SHARE) Text("The payout when it is your turn is not counted here.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (r.availableAfter < 0) {
                val delay = Planning.canAfford(r.monthly, 0.0, b.left, b.daysLeft, p.goalAmount, p.goalSaved, p.savingsPerMonth).goalDelayMonths
                Gap(4)
                Text("It would have to come out of your savings: " + Money.short(-r.availableAfter) + " " + cur, style = MaterialTheme.typography.bodySmall)
                if (delay != null && delay > 0) Text("Your goal moves back " + monthsText(delay), style = MaterialTheme.typography.bodySmall)
            }
            Gap(4)
            Text("Worked out on this phone only. Nothing is saved or sent.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        } else {
            Gap(4)
            Text("Type an amount to see what it does to this month and the next ones", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

/** Cut a category by 10/20/30% and see how much sooner the savings goal comes. */
@Composable
fun SimulateCard(d: PlanData, p: Prefs) {
    val cats = d.categories.filter { it.name !in Planning.fixedCategories && it.monthly(d.dayIndex, d.home.cycle.lengthDays) > 0 }.take(8)
    var picked by remember { mutableStateOf<String?>(null) }
    var percent by remember { mutableStateOf(20) }
    val cur = p.baseCurrency
    SectionCard {
        Label("What if I save?")
        Gap(6)
        if (cats.isEmpty()) {
            Text("Add some spending first, then try cutting a category", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            return@SectionCard
        }
        val cat: CatStat = cats.firstOrNull { it.name == picked } ?: cats.first()
        Choices(cats, cat, { it.name }, { picked = it.name })
        Gap(8)
        Choices(listOf(10, 20, 30, 50), percent, { "$it%" }, { percent = it })
        Gap(8)
        val monthly = cat.monthly(d.dayIndex, d.home.cycle.lengthDays)
        val sim = Planning.simulateCut(monthly, percent, p.goalAmount, p.goalSaved, p.savingsPerMonth)
        PlanLine("You spend per month", Money.short(monthly) + " " + cur)
        PlanLine("You would save per month", Money.short(sim.extraPerMonth) + " " + cur, color = Good, bold = true)
        PlanLine("You would save per year", Money.short(sim.extraPerMonth * 12) + " " + cur)
        if (p.goalAmount <= 0) {
            Gap(4)
            Text("Set a savings goal in Settings to see the date", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        } else if (p.goalSaved >= p.goalAmount) {
            Gap(4)
            Text("Goal reached!", color = Good, fontWeight = FontWeight.Medium)
        } else if (sim.monthsAfter != null) {
            val before = sim.monthsBefore
            val after = sim.monthsAfter!!
            Gap(4)
            if (before != null) PlanLine("Goal date now", Planning.goalDate(d.home.today, before).format(monthYearFmt))
            PlanLine("Goal date with this cut", Planning.goalDate(d.home.today, after).format(monthYearFmt), color = Good, bold = true)
            if (sim.monthsSooner > 0) Text("Sooner by " + monthsText(sim.monthsSooner), color = Good, fontWeight = FontWeight.Medium)
            else if (before == null) Text("Without a monthly saving the goal has no date. This cut gives it one.", style = MaterialTheme.typography.bodySmall)
        }
    }
}

/** Shown when the money will run out before the month ends: when, and what to postpone or cut. */
@Composable
fun EmergencyCard(d: PlanData, cur: String, always: Boolean = false, onClick: (() -> Unit)? = null) {
    val e = d.emergency
    if (e == null) {
        if (always) {
            SectionCard {
                Label("Emergency mode")
                Gap(4)
                Text("Your money should last until the end of the month", color = Good, fontWeight = FontWeight.Medium)
            }
        }
        return
    }
    SectionCard(container = MaterialTheme.colorScheme.errorContainer, onClick = onClick) {
        Label("Emergency mode")
        Gap(4)
        Text("Your money may run out", fontWeight = FontWeight.Medium, style = MaterialTheme.typography.titleMedium)
        Gap(4)
        PlanLine("Money runs out around", e.runOutDate.format(dayFmt), bold = true)
        PlanLine("Days before the month ends", e.daysShort.toString())
        Gap(6)
        PlanLine("Missing by month end", Money.short(e.shortfall) + " " + cur, color = MaterialTheme.colorScheme.error, bold = true)
        if (always) {
            if (e.postpone.isNotEmpty()) {
                Gap(8)
                Label("Postpone if you can")
                for (p in e.postpone) PlanLine(p.name + " · " + p.due.format(dayFmt), Money.short(p.amount) + " " + cur)
            }
            if (e.cuts.isNotEmpty()) {
                Gap(8)
                Label("Spend less on")
                for (c in e.cuts) PlanLine(c.name, "−" + Money.short(c.amount) + " " + cur)
            }
            if (e.uncovered > 0) {
                Gap(8)
                PlanLine("Still missing after this", Money.short(e.uncovered) + " " + cur, color = MaterialTheme.colorScheme.error, bold = true)
                Text("Think about extra income or moving money from savings", style = MaterialTheme.typography.bodySmall)
            } else {
                Gap(8)
                Text("Do both and you reach the end of the month.", color = Good, fontWeight = FontWeight.Medium)
            }
        } else {
            Gap(4)
            Text("Tap to see what to postpone or cut", style = MaterialTheme.typography.bodySmall)
        }
    }
}

/** Home entry: the emergency warning when it applies, otherwise a quiet shortcut to the planning tools. */
@Composable
fun PlanEntryCard(repo: Repo, nav: Nav, prefs: Prefs) {
    val version by repo.version.collectAsState()
    var data by remember { mutableStateOf<PlanData?>(null) }
    LaunchedEffect(version, prefs) { data = repo.planData() }
    val d = data ?: return
    if (d.emergency != null) EmergencyCard(d, prefs.baseCurrency, onClick = { nav.open(Route.Plan) })
    RisesCard(d)
    SectionCard(onClick = { nav.open(Route.Plan) }) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("🧮")
            Column(Modifier.weight(1f)) {
                Text("Plan ahead", fontWeight = FontWeight.Medium)
                Text("Can I afford this? What if I save?", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Box { Text("›", color = MaterialTheme.colorScheme.outline) }
        }
    }
}
