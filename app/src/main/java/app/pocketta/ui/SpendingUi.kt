package app.pocketta.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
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
import androidx.compose.ui.unit.sp
import app.pocketta.core.Leak
import app.pocketta.core.Money
import app.pocketta.core.PaceAlert
import app.pocketta.core.Reserve
import app.pocketta.core.Tier
import app.pocketta.core.Weekdays
import app.pocketta.data.Category
import app.pocketta.data.HomeState
import app.pocketta.data.Layers
import app.pocketta.data.Prefs
import app.pocketta.data.Repo
import app.pocketta.data.ReserveView
import kotlinx.coroutines.launch
import java.time.LocalDate

/** The three numbers under the green card: free = available − reserved, then the free money and the money kept apart by hand. */
@Composable
fun FreeMoneyBlock(s: HomeState, repo: Repo, cur: String, compact: Boolean = false) {
    var adding by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf<Reserve?>(null) }
    val warm = Reserved
    if (!compact) {
    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
        EqCell("Free for real", Money.short(s.free), Modifier.weight(1f), if (s.free < 0) MaterialTheme.colorScheme.error else Good)
        Text("=", color = MaterialTheme.colorScheme.onSurfaceVariant)
        EqCell("Available", Money.short(s.budget.left), Modifier.weight(1f), MaterialTheme.colorScheme.onSurface)
        Text("−", color = MaterialTheme.colorScheme.onSurfaceVariant)
        EqCell("Reserved", Money.short(s.reserved), Modifier.weight(1f), warm)
    }
    SectionCard(container = if (s.free < 0) MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.secondaryContainer) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("Free for real", fontWeight = FontWeight.Medium)
                Text("What you can spend without touching your plans", style = MaterialTheme.typography.bodySmall)
            }
            Text(Money.short(s.free) + " " + cur, fontSize = 26.sp, fontWeight = FontWeight.Medium, color = if (s.free < 0) MaterialTheme.colorScheme.error else Good, maxLines = 1)
        }
        Gap(4)
        Text("It can be 0 one day and spent all at once the next. There is no number for each day.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    }
    SectionCard {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Label("Reserved for what is coming", Modifier.weight(1f))
            TextButton(onClick = { adding = true }) { Text("+ Add") }
        }
        val shown = s.reserves.filter { !it.reserve.done }
        if (s.householdLeft > 0) {
            Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("🛒 Household shopping", maxLines = 1)
                    Text("Groceries use it first · taken off little by little", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Text(Money.short(s.householdLeft), fontWeight = FontWeight.Medium, color = Reserved)
            }
        }
        if (shown.isEmpty() && s.householdLeft <= 0) {
            Text("Money you set apart for a trip, a gift or a month of orders. It comes off the free money until you really spend it.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        for (v in shown) ReserveRow(v, s.today, cur) { editing = v.reserve }
    }
    if (adding) ReserveDialog(repo, s, null, cur) { adding = false }
    editing?.let { r -> ReserveDialog(repo, s, r, cur) { editing = null } }
}

@Composable
private fun EqCell(label: String, value: String, modifier: Modifier, color: Color) {
    Column(
        modifier.clip(RoundedCornerShape(14.dp)).background(MaterialTheme.colorScheme.surfaceContainer).padding(horizontal = 6.dp, vertical = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
        Text(value, fontSize = 17.sp, fontWeight = FontWeight.Medium, color = color, maxLines = 1, style = androidx.compose.ui.text.TextStyle(fontFeatureSettings = "tnum"))
    }
}

@Composable
private fun ReserveRow(v: ReserveView, today: LocalDate, cur: String, onClick: () -> Unit) {
    val r = v.reserve
    val emoji = v.categoryName?.let { Emoji.of(it) } ?: "📌"
    Column(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(vertical = 6.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("$emoji ${r.name}", maxLines = 1)
                val sub = when {
                    v.matched > 0 && r.gradual -> "Spent ${Money.short(v.matched)} · taken off little by little"
                    v.matched > 0 -> "Spent ${Money.short(v.matched)} of ${Money.short(r.amount)}"
                    r.gradual -> "Spent 0 · taken off little by little"
                    r.dueDay != null -> "Expected " + LocalDate.ofEpochDay(r.dueDay!!).format(dayFmt)
                    else -> "Set apart"
                }
                Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Text(Money.short(v.remaining), fontWeight = FontWeight.Medium, color = Reserved)
        }
        if (r.gradual && r.amount > 0) Progress((v.matched / r.amount).toFloat().coerceIn(0f, 1f), color = Color(0xFFD9A620), modifier = Modifier.padding(top = 4.dp).width(160.dp))
    }
}

/** Add or edit money kept apart: amount, what for, a rough date, once or monthly, and a preview of the numbers. */
@Composable
internal fun ReserveDialog(repo: Repo, s: HomeState, existing: Reserve?, cur: String, onClose: () -> Unit) {
    val scope = rememberCoroutineScope()
    var cats by remember { mutableStateOf<List<Category>>(emptyList()) }
    LaunchedEffect(Unit) { cats = repo.reserveCategories() }
    var amount by remember { mutableStateOf(existing?.let { numText(it.amount) } ?: "") }
    var catId by remember { mutableStateOf(existing?.categoryId) }
    var name by remember { mutableStateOf(existing?.name ?: "") }
    var due by remember { mutableStateOf(existing?.dueDay?.let { LocalDate.ofEpochDay(it) }) }
    var gradual by remember { mutableStateOf(existing?.gradual ?: false) }
    val value = parseNumber(amount) ?: 0.0
    val old = s.reserves.firstOrNull { it.reserve.id == existing?.id }?.remaining ?: 0.0
    val reservedAfter = (s.reserved - old + value).coerceAtLeast(0.0)
    FormDialog(
        title = if (existing == null || existing.id == 0L) "Set money apart for something coming" else "Edit what is set apart",
        onDismiss = onClose, saveEnabled = value > 0 && (catId != null || name.isNotBlank()), saveLabel = "Set it apart",
        onDelete = if (existing == null || existing.id == 0L) null else fun() { scope.launch { repo.deleteReserve(existing.id); onClose() } },
        onSave = {
            scope.launch {
                val cat = cats.firstOrNull { it.id == catId }
                repo.saveReserve(
                    Reserve(
                        existing?.id ?: 0L, name.trim().ifBlank { cat?.name ?: "Reserved" }, value, catId, due?.toEpochDay(), gradual,
                        existing?.createdDay ?: LocalDate.now().toEpochDay(), existing?.done ?: false,
                    )
                )
                onClose()
            }
        },
    ) {
        NumberField("Amount", amount, { amount = it }, suffix = cur)
        Label("What for?")
        Choices(cats, cats.firstOrNull { it.id == catId }, { (Emoji.of(it.name)?.plus(" ") ?: "") + it.name }, { c -> catId = if (catId == c.id) null else c.id; if (name.isBlank() || cats.any { x -> x.name == name }) name = if (catId == null) "" else c.name })
        TextInput("Name", name, { name = it })
        DateField("Rough date (optional)", due, { due = it }, allowClear = true)
        Choices(listOf(false, true), gradual, { if (it) "Spent little by little, every month" else "One time" }, { gradual = it })
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f)).padding(10.dp)) {
            Text("After setting it apart:", style = MaterialTheme.typography.labelMedium)
            Text(
                "Available ${Money.short(s.budget.left)} · Reserved ${Money.short(reservedAfter)} · Free ${Money.short(s.budget.left - reservedAfter)}",
                style = MaterialTheme.typography.bodySmall,
            )
        }
        Text("When you really spend in that category, this turns into real spending by itself. It is never counted twice.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** The calm blue pace card. Shows once, closes for the month, can be switched off in Settings. */
@Composable
fun PaceCard(a: PaceAlert, onClose: () -> Unit, onDetails: () -> Unit) {
    val blue = Color(0xFF4A76B8)
    SectionCard(container = blue.copy(alpha = 0.10f)) {
        Row(verticalAlignment = Alignment.Top) {
            Column(Modifier.weight(1f)) {
                Text("🌤️ A glimpse of your spending pace", fontWeight = FontWeight.Medium)
                Gap(4)
                Text("You spent ${a.percent}% of your essential and optional money in the first ${a.days} days of the month.")
            }
            TextButton(onClick = onClose) { Text("✕") }
        }
        Gap(6)
        Progress((a.percent / 100f).coerceIn(0f, 1f), color = blue)
        Row(Modifier.fillMaxWidth().padding(top = 2.dp)) {
            Text("Spent ${Money.short(a.spent)}", Modifier.weight(1f), style = MaterialTheme.typography.bodySmall)
            Text("of ${Money.short(a.total)}", style = MaterialTheme.typography.bodySmall)
        }
        Gap(6)
        Text("The first week is often higher than the rest of the month. This is only a heads-up so you see the picture.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        OutlinedButton(onClick = onDetails, modifier = Modifier.fillMaxWidth().padding(top = 8.dp)) { Text("See the details") }
    }
}

/** Small spending that adds up close to a big commitment. */
@Composable
fun LeakCard(l: Leak, cur: String, onClose: () -> Unit, onDetails: () -> Unit) {
    val amber = Reserved
    SectionCard(container = amberBg) {
        Row(verticalAlignment = Alignment.Top) {
            Column(Modifier.weight(1f)) {
                Text("💧 Small spending that adds up", fontWeight = FontWeight.Medium)
                Gap(4)
                Text("${l.groups.joinToString(" and ") { it.name }} this month came to ${Money.short(l.total)} $cur, close to ${l.versusName}.")
            }
            TextButton(onClick = onClose) { Text("✕") }
        }
        Gap(6)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            LeakCell(l.groups.joinToString(" + ") { it.name }, Money.short(l.total), Modifier.weight(1f))
            Text("≈", color = amber, fontWeight = FontWeight.Medium)
            LeakCell(l.versusName, Money.short(l.versusAmount), Modifier.weight(1f))
        }
        Gap(6)
        Text("${l.count} small purchases, each one hardly shows on its own.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        for (g in l.groups) {
            Row(Modifier.fillMaxWidth().padding(top = 4.dp)) {
                Text("${Emoji.of(g.name) ?: "•"} ${g.name}", Modifier.weight(1f))
                Text("${g.count} times · ${Money.short(g.total)}", style = MaterialTheme.typography.bodySmall)
            }
        }
        Gap(8)
        Text("If you cut them by 20% you would save about ${Money.short(l.saveAt20)} $cur a month. Only a suggestion, the choice is yours.", style = MaterialTheme.typography.bodySmall, color = Good)
        OutlinedButton(onClick = onDetails, modifier = Modifier.fillMaxWidth().padding(top = 8.dp)) { Text("See spending layers") }
    }
}

@Composable
private fun LeakCell(name: String, value: String, modifier: Modifier) {
    Column(modifier.clip(RoundedCornerShape(12.dp)).background(MaterialTheme.colorScheme.surface).padding(8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(name, style = MaterialTheme.typography.labelSmall, maxLines = 1, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, fontWeight = FontWeight.Medium, maxLines = 1)
    }
}

// ---------- Spending layers, weekdays and buying power ----------

private val amberBg: Color @Composable get() = if (LocalDark.current) MaterialTheme.colorScheme.surfaceContainer else Color(0xFFFFF8E6)
private val fixedGrey = Color(0xFF8A97A1)
private val essentialGreen = Color(0xFF1D6A50)
private val optionalGold = Color(0xFFD9A620)

private fun tierColor(t: Tier) = when (t) { Tier.FIXED -> fixedGrey; Tier.ESSENTIAL -> essentialGreen; Tier.OPTIONAL -> optionalGold }

@Composable
fun LayersScreen(repo: Repo, nav: Nav, prefs: Prefs) {
    val version by repo.version.collectAsState()
    var layers by remember { mutableStateOf<Layers?>(null) }
    var week by remember { mutableStateOf<Weekdays.Result?>(null) }
    var power by remember { mutableStateOf<app.pocketta.data.PowerView?>(null) }
    var move by remember { mutableStateOf<app.pocketta.data.LayerItem?>(null) }
    val scope = rememberCoroutineScope()
    LaunchedEffect(version, prefs) { layers = repo.layers(); week = repo.weekdays(); power = repo.power() }
    val cur = prefs.baseCurrency
    Scaffold(topBar = { BackBar("Spending layers", { nav.back() }) }) { pad ->
        val l = layers
        Column(Modifier.padding(pad).fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            if (l == null) return@Column
            SectionCard(container = MaterialTheme.colorScheme.primaryContainer) {
                Text("Spent this month", style = MaterialTheme.typography.labelMedium)
                Text(Money.short(l.total) + " " + cur, fontSize = 34.sp, fontWeight = FontWeight.Light)
                Text("Split into 3 layers", style = MaterialTheme.typography.bodySmall)
            }
            if (l.total > 0) {
                Row(Modifier.fillMaxWidth().height(14.dp).clip(RoundedCornerShape(7.dp))) {
                    for (t in l.tiers) if (t.total > 0) Box(Modifier.weight(t.total.toFloat()).fillMaxSize().background(tierColor(t.tier)))
                }
            }
            for (t in l.tiers) {
                val title = when (t.tier) { Tier.FIXED -> "🔒 Fixed"; Tier.ESSENTIAL -> "🍽️ Essential"; Tier.OPTIONAL -> "🎈 Optional" }
                val note = when (t.tier) {
                    Tier.FIXED -> "Fixed, nothing to cut"
                    Tier.ESSENTIAL -> "Needed, a little saving may be possible"
                    Tier.OPTIONAL -> "⭐ This is the layer you can cut from"
                }
                SectionCard(container = if (t.tier == Tier.OPTIONAL) amberBg else MaterialTheme.colorScheme.surfaceContainer) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(title, Modifier.weight(1f), fontWeight = FontWeight.Medium)
                        if (l.total > 0) Pill("${Math.round(t.total / l.total * 100)}%", tierColor(t.tier))
                        Text("  " + Money.short(t.total), fontWeight = FontWeight.Medium)
                    }
                    for (item in l.items.filter { it.tier == t.tier }) {
                        Row(
                            Modifier.fillMaxWidth().then(if (item.catId != null) Modifier.clickable { move = item } else Modifier).padding(vertical = 5.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text("${Emoji.of(item.name) ?: "•"} ${item.name}", Modifier.weight(1f), maxLines = 1)
                            Text(Money.short(item.amount), style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                    Gap(2)
                    Text(note, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            Text("Only a picture of the month, with no limit and no daily numbers. Tap a line to move it to another layer.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            WeekdaysCard(week)
            PowerCard(power, prefs)
            Gap(24)
        }
    }
    move?.let { item ->
        FormDialog(title = item.name, onDismiss = { move = null }, onSave = { move = null }, saveLabel = "Close") {
            Text("Which layer does it belong to?", style = MaterialTheme.typography.bodySmall)
            Choices(listOf(Tier.ESSENTIAL, Tier.OPTIONAL), item.tier, { if (it == Tier.ESSENTIAL) "🍽️ Essential" else "🎈 Optional" }, { t ->
                scope.launch { item.catId?.let { repo.setTier(it, t) }; move = null }
            })
        }
    }
}

private val weekdayNames = listOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")

/** On which days of the week most of the everyday spending happens. Information only: no budget, no limit. */
@Composable
fun WeekdaysCard(w: Weekdays.Result?) {
    SectionCard {
        Label("Which days you spend on")
        Gap(6)
        if (w == null) {
            Text("This shows after a few weeks of spending, so one odd week doesn't decide it.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            return@SectionCard
        }
        Text("Most of your spending happens on", style = MaterialTheme.typography.bodySmall)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(vertical = 4.dp)) {
            Pill(weekdayNames[w.top], Good)
            Pill(weekdayNames[w.second], Good)
        }
        Row(Modifier.fillMaxWidth().height(90.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.Bottom) {
            val max = (w.shares.maxOrNull() ?: 1.0).coerceAtLeast(0.01)
            for (i in 0..6) {
                Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Bottom) {
                    Text("${Math.round(w.shares[i] * 100)}%", style = MaterialTheme.typography.labelSmall)
                    Box(Modifier.fillMaxWidth().height((52 * (w.shares[i] / max)).dp.coerceAtLeast(3.dp)).clip(RoundedCornerShape(4.dp)).background(if (i == w.top || i == w.second) Good else MaterialTheme.colorScheme.outlineVariant))
                    Text(weekdayNames[i], style = MaterialTheme.typography.labelSmall)
                }
            }
        }
        Gap(4)
        Text("Everyday spending only, without bills, instalments and exceptional ones. Information, not a limit.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

private fun pct(x: Double): String {
    val v = Math.round(Math.abs(x) * 100).toInt()
    return "$v%"
}

/** This month's everyday spending against last month's same days, in money, dollars and gold, from the prices saved on the phone. */
@Composable
fun PowerCard(p: app.pocketta.data.PowerView?, prefs: Prefs) {
    SectionCard {
        Label("Spending and buying power")
        Gap(6)
        val c = p?.change
        if (p == null || c == null) {
            Text("This needs spending in the same days of last month to compare with.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            return@SectionCard
        }
        Text("The first ${p.days} days of this month against the same days of last month", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Gap(4)
        PowerLine("In ${prefs.baseCurrency}", c.money)
        PowerLine("In dollars", c.dollars)
        PowerLine("In gold", c.gold)
        Gap(4)
        val g = c.gold
        if (g != null) {
            val money = c.money
            Text(
                when {
                    money > 0.005 && g < -0.005 -> "You spent ${pct(money)} more in ${prefs.baseCurrency}, but less in gold."
                    money > 0.005 -> "You spent ${pct(money)} more in ${prefs.baseCurrency}, and more in gold too."
                    money < -0.005 && g > 0.005 -> "You spent ${pct(money)} less in ${prefs.baseCurrency}, but more in gold."
                    money < -0.005 -> "You spent ${pct(money)} less in ${prefs.baseCurrency}, and less in gold too."
                    else -> "About the same as last month."
                },
                fontWeight = FontWeight.Medium,
            )
        }
        Text("Prices are the ones the app saved each day on this phone. A price that was not saved shows Not available.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun PowerLine(label: String, change: Double?) {
    Row(Modifier.fillMaxWidth().padding(vertical = 2.dp)) {
        Text(label, Modifier.weight(1f))
        if (change == null) Text("Not available", color = MaterialTheme.colorScheme.onSurfaceVariant)
        else Text((if (change >= 0) "+" else "−") + pct(change), fontWeight = FontWeight.Medium, color = if (change > 0.005) Warn else if (change < -0.005) Good else MaterialTheme.colorScheme.onSurface)
    }
}
