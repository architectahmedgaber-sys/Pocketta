package app.pocketta.ui

import androidx.compose.foundation.clickable
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.FilterChip
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Search
import app.pocketta.core.LimitLevels
import androidx.compose.foundation.layout.width
import androidx.compose.ui.graphics.Color
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.TextButton
import androidx.compose.ui.platform.LocalContext
import app.pocketta.share.SummaryImage
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.pocketta.core.Budget
import app.pocketta.core.CycleMath
import app.pocketta.core.Money
import app.pocketta.data.Prefs
import app.pocketta.data.Repo
import app.pocketta.data.Source
import app.pocketta.data.Txn
import app.pocketta.data.TxType
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

/** The Month tab: switch month (and peek ahead), income against commitments, commitments, then spending by category. */
@Composable
fun MonthScreen(repo: Repo, nav: Nav, prefs: Prefs, modifier: Modifier) {
    // 0 = this month, 1 = last month, -1 = next month (up to 3 ahead).
    var offset by remember { mutableIntStateOf(0) }
    var openCats by remember { mutableStateOf(setOf<Long>()) }
    var insights by remember { mutableStateOf(false) }
    var homeState by remember { mutableStateOf<app.pocketta.data.HomeState?>(null) }
    var search by remember { mutableStateOf("") }
    val today = LocalDate.now()
    val context = LocalContext.current
    var cycle = CycleMath.cycleFor(today, prefs.cycleStart)
    if (offset >= 0) repeat(offset) { cycle = cycle.previous(prefs.cycleStart) }
    else repeat(-offset) { cycle = CycleMath.cycleFor(cycle.nextStart, prefs.cycleStart) }
    val bills by remember { repo.dao.billsFlow() }.collectAsState(initial = emptyList())
    val insts by remember { repo.dao.installmentsFlow() }.collectAsState(initial = emptyList())
    val circles by remember { repo.dao.circlesFlow() }.collectAsState(initial = emptyList())
    val loans by remember { repo.dao.loansFlow() }.collectAsState(initial = emptyList())
    val loanInst by remember { repo.dao.loanInstallmentsFlow() }.collectAsState(initial = emptyList())
    val txFlow = remember(cycle.start) { repo.dao.txnsFlow(cycle.start.toEpochDay(), cycle.nextStart.toEpochDay()) }
    val catFlow = remember { repo.dao.categoriesFlow() }
    val txns by txFlow.collectAsState(initial = emptyList())
    val categories by catFlow.collectAsState(initial = emptyList())
    val byId = categories.associateBy { it.id }
    fun topOf(id: Long?): Long? = id?.let { byId[it]?.parentId ?: it }

    val prevCycle = cycle.previous(prefs.cycleStart)
    val prevFlow = remember(cycle.start) { repo.dao.txnsFlow(prevCycle.start.toEpochDay(), prevCycle.nextStart.toEpochDay()) }
    val prevTxns by prevFlow.collectAsState(initial = emptyList())
    val prevPerParent = prevTxns.filter { it.type == TxType.EXPENSE && it.source != Source.PIGGY }.groupBy { topOf(it.categoryId) }.mapValues { e -> e.value.sumOf { it.base } }
    var trend by remember { mutableStateOf<List<Pair<String, Double>>>(emptyList()) }
    // Categories that have a monthly limit, with what they spent in the cycle shown (for the Budgets card).
    var limited by remember { mutableStateOf<List<LimitLevels.Item>>(emptyList()) }
    LaunchedEffect(offset, txns, categories) { homeState = if (offset == 0) repo.home() else null }
    LaunchedEffect(offset, txns, categories) { limited = if (offset >= 0) repo.limitedCategorySpend(today, offset) else emptyList() }
    LaunchedEffect(cycle.start, txns) {
        val cs = ArrayList<app.pocketta.core.Cycle>()
        var c = cycle
        cs += c
        repeat(5) { c = c.previous(prefs.cycleStart); cs += c }
        trend = cs.reversed().map { x ->
            x.end.format(shortMonthFmt) to repo.dao.txns(x.start.toEpochDay(), x.nextStart.toEpochDay())  .filter { it.type == TxType.EXPENSE && !it.spread && it.source != Source.PIGGY }.sumOf { it.base }
        }
    }
    val saved = txns.filter { it.source == Source.PIGGY }.sumOf { it.base }
    val expenses = txns.filter { it.type == TxType.EXPENSE && it.source != Source.PIGGY }
    val spent = expenses.sumOf { it.base }
    val income = txns.filter { it.type == TxType.INCOME }.sumOf { it.base }
    val perParent = expenses.groupBy { topOf(it.categoryId) }.mapValues { e -> e.value.sumOf { it.base } }
        .entries.sortedByDescending { it.value }

    // The day-by-day list only appears while searching; categories hold the details otherwise.
    val shown = if (search.isBlank()) emptyList() else txns.filter { t ->
        t.note.contains(search, true) || categoryLabel(categories, t.categoryId).contains(search, true)
    }
    val grouped = shown.groupBy { it.epochDay }.entries.sortedByDescending { it.key }
    // Everything of this cycle by date: salary, bills, instalments, gam'eya, loan instalments and loan income.
    var tlOpen by remember { mutableStateOf(false) }
    var tlSort by remember { mutableIntStateOf(0) }
    val timeline = remember(bills, insts, circles, loans, loanInst, txns, prefs, cycle) {
        val items = buildItems(bills, insts, circles, loans, loanInst, txns, prefs, repo, today, cycle, -offset).toMutableList()
        for (t in txns) if (t.type == TxType.INCOME && t.source == Source.LOAN) {
            items += app.pocketta.core.CItem(app.pocketta.core.CKind.LOAN, t.sourceId, t.note.ifBlank { "Loan" }, "Borrowed", t.base, LocalDate.ofEpochDay(t.epochDay), paid = true, incoming = true)
        }
        items.sortedWith(compareBy({ it.date }, { it.paid }))
    }
    val expectedIncome = timeline.filter { it.incoming }.sumOf { it.amount }
    val commitTotal = timeline.filter { !it.incoming }.sumOf { it.amount }
    val commitLeft = timeline.filter { !it.incoming && !it.paid }.sumOf { it.amount }

    Box(modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize()) {
            item {
                Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = { offset++ }) { Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, contentDescription = "Previous month") }
                    Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(cycle.end.format(monthFmt) + " " + cycle.end.year, style = MaterialTheme.typography.titleLarge)
                        Text("${cycle.start.format(dayFmt)} → ${cycle.end.format(dayFmt)}", style = MaterialTheme.typography.bodySmall)
                    }
                    IconButton(onClick = { if (offset > -12) offset-- }, enabled = offset > -12) {
                        Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = "Next month")
                    }
                    IconButton(onClick = { nav.open(Route.Search) }) { Icon(Icons.Filled.Search, contentDescription = "Search") }
                    if (spent > 0) {
                        TextButton(onClick = {
                            SummaryImage.share(
                                context,
                                SummaryImage.Data(
                                    month = cycle.end.format(monthFmt) + " " + cycle.end.year,
                                    currency = prefs.baseCurrency,
                                    spent = spent,
                                    income = income,
                                    previousSpent = prevTxns.filter { it.type == TxType.EXPENSE && it.source != Source.PIGGY }.sumOf { it.base },
                                    categories = perParent.map { SummaryImage.Slice(byId[it.key]?.name ?: "No category", it.value) },
                                ),
                                prefs.lang,
                            )
                        }) { Text("Share") }
                    }
                }
            }
            item {
                var glanceCarry by remember { mutableStateOf(0.0) }
                LaunchedEffect(offset, cycle, txns, prefs) { glanceCarry = if (offset == 0) repo.cashBefore(prefs, cycle.start.toEpochDay()) else 0.0 }
                MonthGlanceCard(glanceOf(timeline, txns, prefs, cycle, glanceCarry), cycle, prefs, repo, current = offset == 0, modifier = Modifier.padding(horizontal = 16.dp))
                Gap()
            }
            item {
                // The month in layers: what was really spent, the fixed commitments, what is reserved, and what is still free.
                val reservedNow = homeState?.reserved ?: 0.0
                val freeNow = homeState?.free ?: 0.0
                val layerRows = listOf(
                    Triple("Actual spending", expenses.filter { it.source != Source.BILL && it.source != Source.INSTALLMENT && it.source != Source.CIRCLE && it.source != Source.LOAN }.sumOf { it.base }, MaterialTheme.colorScheme.primary),
                    Triple("Fixed commitments", commitTotal, InfoBlue),
                ) + (if (homeState != null) listOf(Triple("Reserved", reservedNow, Reserved), Triple("Free", freeNow, MaterialTheme.colorScheme.outlineVariant)) else emptyList())
                val layerTotal = layerRows.sumOf { it.second.coerceAtLeast(0.0) }
                SectionCard(Modifier.padding(horizontal = 16.dp)) {
                    Label(if (offset < 0) "Planned for this month" else "This month in layers")
                    Gap(8)
                    if (layerTotal > 0) {
                        Row(Modifier.fillMaxWidth().height(10.dp).clip(RoundedCornerShape(6.dp)).background(MaterialTheme.colorScheme.surfaceVariant)) {
                            for ((_, v, c) in layerRows) if (v > 0) Box(Modifier.weight((v / layerTotal).toFloat()).fillMaxHeight().background(c))
                        }
                        Gap(8)
                    }
                    for ((name, v, c) in layerRows) {
                        Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Box(Modifier.size(10.dp).clip(CircleShape).background(c))
                            Column(Modifier.weight(1f)) {
                                Text(name, fontWeight = FontWeight.Medium)
                                Text(
                                    when (name) {
                                        "Actual spending" -> "Everyday spending so far"
                                        "Fixed commitments" -> "Paid ${Money.short(commitTotal - commitLeft)} · ${Money.short(commitLeft)} left"
                                        "Reserved" -> "Set apart for what is coming"
                                        else -> "What is left to spend"
                                    },
                                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            Text(Money.short(v), fontWeight = FontWeight.SemiBold)
                        }
                    }
                    if (expectedIncome > 0 || income > 0) {
                        Text("Income ${Money.short(maxOf(income, 0.0) + timeline.filter { it.incoming && !it.paid }.sumOf { it.amount })}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                Gap()
                SectionCard(Modifier.padding(horizontal = 16.dp), onClick = { nav.open(Route.Trajectory) }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text("Spending path", fontWeight = FontWeight.SemiBold)
                            Text("Everyday spending so far against earlier months, as a range", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Text("›", fontSize = 24.sp, color = MaterialTheme.colorScheme.outline)
                    }
                }
                Gap()
            }
            item {
                Row(Modifier.padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    TextButton(onClick = { nav.open(Route.Report(offset)) }) { Text("Report ›") }
                    TextButton(onClick = { nav.open(Route.MonthPlan) }) { Text("Month plan ›") }
                    TextButton(onClick = { nav.open(Route.Goals) }) { Text("Goals ›") }
                    TextButton(onClick = { nav.open(Route.Piggy) }) { Text("Piggy bank ›") }
                }
            }
            item { Column {
                if (saved > 0) {
                    Gap()
                    SectionCard(Modifier.padding(horizontal = 16.dp)) {
                        Label("Put in piggy bank")
                        Big("🐷 " + Money.short(saved), PiggyColor, size = 22)
                        Text("Counted against what is left, but not as everyday spending.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                Gap()
            } }
            if (perParent.isNotEmpty()) {
                item { TextButton(onClick = { insights = !insights }, modifier = Modifier.padding(horizontal = 12.dp)) { Text(if (insights) "Hide insights" else "More insights ›") } }
            }
            if (perParent.isNotEmpty() && insights) {
                item { Column {
                    DonutCard(perParent.map { DonutItem(byId[it.key]?.name ?: "No category", it.value, byId[it.key]?.monthlyLimit ?: 0.0) }, spent, Modifier.padding(horizontal = 16.dp))
                    Gap()
                    val needWant = app.pocketta.core.NeedWant.split(expenses.map { it.need to it.base })
                    if (needWant.any) {
                        NeedWantCard(needWant, Modifier.padding(horizontal = 16.dp))
                        Gap()
                    }
                    val sums = expenses.groupBy { it.epochDay.toLong() }.mapValues { e -> e.value.sumOf { it.base } }
                    DaysCard((cycle.start.toEpochDay() until cycle.nextStart.toEpochDay()).map { d -> sums[d] ?: 0.0 }, Modifier.padding(horizontal = 16.dp))
                    Gap()
                    CompareCard(perParent.take(5).map { Triple(byId[it.key]?.name ?: "No category", it.value, prevPerParent[it.key] ?: 0.0) }, Modifier.padding(horizontal = 16.dp))
                    Gap()
                    TrendCard(trend, Modifier.padding(horizontal = 16.dp))
                    Gap()
                } }
            }
            if (perParent.isNotEmpty()) {
                item { Column {
                    val sum = LimitLevels.summary(limited)
                    if (sum.total > 0) {
                        SectionCard(Modifier.padding(horizontal = 16.dp)) {
                            Label("Budgets")
                            Gap(6)
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text("${sum.total} categories", Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
                                if (sum.ok > 0) Pill("${sum.ok} on track", Good)
                                if (sum.near > 0) Pill("${sum.near} close", Warn)
                                if (sum.over > 0) Pill("${sum.over} over", MaterialTheme.colorScheme.error)
                            }
                        }
                        Gap()
                    }
                    SectionCard(Modifier.padding(horizontal = 16.dp)) {
                        Label("By category · tap to open")
                        Gap(8)
                        for ((pid, total) in perParent) {
                            val c = pid?.let { byId[it] }
                            val limit = c?.monthlyLimit ?: 0.0
                            val key = pid ?: -1L
                            val isOpen = key in openCats
                            val mine = expenses.filter { topOf(it.categoryId) == pid }.sortedWith(compareByDescending<Txn> { it.epochDay }.thenByDescending { it.createdAt })
                            Column(
                                Modifier.fillMaxWidth().clickable { openCats = if (isOpen) openCats - key else openCats + key }.padding(vertical = 6.dp)
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Initial(c?.name ?: "—", size = 36)
                                    Spacer(Modifier.width(10.dp))
                                    Text(c?.name ?: "No category", Modifier.weight(1f))
                                    Text(
                                        if (limit > 0) "${Money.short(total)} / ${Money.short(limit)}" else "${Money.short(total)} · ${if (spent > 0) (total / spent * 100).toInt() else 0}%",
                                        fontWeight = FontWeight.Medium,
                                    )
                                    Text(if (isOpen) "  ⌃" else "  ⌄", color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Text(
                                    mine.size.toString() + (if (mine.size == 1) " purchase" else " purchases"),
                                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                                val frac = if (limit > 0) (total / limit).toFloat() else if (spent > 0) (total / spent).toFloat() else 0f
                                val color = when (Budget.level(total, limit)) {
                                    Budget.Level.OVER -> MaterialTheme.colorScheme.error
                                    Budget.Level.NEAR -> Warn
                                    else -> MaterialTheme.colorScheme.primary
                                }
                                Gap(4)
                                Progress(frac, color)
                            }
                            if (isOpen) {
                                for (t in mine) TxnRow(t, categories) { nav.open(Route.Add(txnId = t.id)) }
                                if (pid != null) TextButton(onClick = { nav.open(Route.CategoryMonth(categoryId = pid)) }) { Text("Details ›") }
                            }
                        }
                    }
                    Gap()
                } }
            }
            item { Column {
                OutlinedTextField(
                    value = search, onValueChange = { search = it }, singleLine = true,
                    label = { Text("Search notes and categories") },
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
                )
                Gap(4)
            } }
            if (search.isNotBlank() && grouped.isEmpty()) {
                item { Text("Nothing here yet.", Modifier.padding(24.dp), color = MaterialTheme.colorScheme.onSurfaceVariant) }
            }
            for ((day, list) in grouped) {
                item(key = "h$day") {
                    Text(
                        dayTitle(LocalDate.ofEpochDay(day), today) + " · " + Money.short(list.filter { it.type == TxType.EXPENSE }.sumOf { it.base }),
                        style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(start = 16.dp, top = 12.dp, bottom = 2.dp),
                    )
                }
                items(list, key = { it.id }) { t -> TxnRow(t, categories) { nav.open(Route.Add(txnId = t.id)) } }
            }
            // The timeline: every transaction of this month, at the very bottom. Closed until you open it.
            if (search.isBlank() && txns.isNotEmpty()) {
                item(key = "tl-head") {
                    SectionCard(Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) {
                        Row(Modifier.fillMaxWidth().clickable { tlOpen = !tlOpen }, verticalAlignment = Alignment.CenterVertically) {
                            Text("Timeline (${txns.size})", style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                            Text(if (tlOpen) "▲" else "▼")
                        }
                        if (tlOpen) {
                            Row(Modifier.horizontalScroll(rememberScrollState()).padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                for ((i, label) in listOf("Newest", "Oldest", "Biggest", "By category").withIndex()) {
                                    FilterChip(selected = tlSort == i, onClick = { tlSort = i }, label = { Text(label) })
                                }
                            }
                        }
                    }
                }
                if (tlOpen) {
                    val sorted = when (tlSort) {
                        1 -> txns.sortedBy { it.epochDay }
                        2 -> txns.sortedByDescending { it.base }
                        3 -> txns.sortedWith(compareBy({ categoryLabel(categories, it.categoryId) }, { -it.epochDay }))
                        else -> txns.sortedByDescending { it.epochDay }
                    }
                    items(sorted, key = { "tl" + it.id }) { t ->
                        TxnRow(t, categories) { nav.open(Route.Add(txnId = t.id)) }
                    }
                }
            }
            item { Gap(16) }
        }
    }
}

private val weekdayFmt = DateTimeFormatter.ofPattern("EEE, MMM d", Locale.US)

/** Purple for money put in the piggy bank. */
val PiggyColor = androidx.compose.ui.graphics.Color(0xFF6B4FBB)

fun dayTitle(d: LocalDate, today: LocalDate): String = when (d) {
    today -> "Today"
    today.minusDays(1) -> "Yesterday"
    else -> d.format(weekdayFmt)
}

@Composable
fun TxnRow(t: Txn, categories: List<app.pocketta.data.Category>, onClick: () -> Unit) {
    val title = (if (t.source == Source.PIGGY) (if (t.sourceId == Source.GOLD_BUCKET) "🪙 " else "🐷 ") else "") + t.note.ifBlank { categories.firstOrNull { it.id == t.categoryId }?.name ?: if (t.type == TxType.TRANSFER) "Transfer" else "—" }
    val sub = when (t.type) {
        TxType.TRANSFER -> "Transfer"
        else -> categoryLabel(categories, t.categoryId) + (if (t.exceptional) " · Exceptional" else "") + t.tagList.joinToString("") { " · #$it" } +
            listOf(
                when (t.need) { "NEED" -> "Need"; "WANT" -> "Want"; else -> "" },
                when (t.how) { "CASH" -> "Cash"; "CARD" -> "Card"; "WALLET" -> "Wallet"; else -> "" },
                t.place,
            ).filter { it.isNotBlank() }.joinToString("") { " · $it" }
    }
    ListRow(title, sub, icon = categories.firstOrNull { it.id == t.categoryId }?.name ?: title, onClick = onClick) {
        val sign = when (t.type) { TxType.INCOME -> "+"; TxType.EXPENSE -> "−"; else -> "" }
        val text = sign + Money.fmt(t.amount) + if (t.currency != Money.currency) " ${t.currency}" else ""
        Text(
            text, fontWeight = FontWeight.Medium,
            color = if (t.source == Source.PIGGY) PiggyColor else when (t.type) { TxType.INCOME -> Good; TxType.TRANSFER -> MaterialTheme.colorScheme.onSurfaceVariant; else -> MaterialTheme.colorScheme.onSurface },
        )
    }
}
