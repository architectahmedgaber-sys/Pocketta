package app.pocketta.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.OutlinedTextField
import androidx.compose.ui.unit.sp
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.pocketta.core.CycleMath
import app.pocketta.core.Money
import app.pocketta.core.MonthValues
import app.pocketta.core.Ym
import app.pocketta.data.Category
import app.pocketta.data.Prefs
import app.pocketta.data.Repo
import app.pocketta.data.TxType
import kotlinx.coroutines.launch
import java.time.LocalDate

@Composable
fun MoreScreen(repo: Repo, nav: Nav, prefs: Prefs, modifier: Modifier) {
    val scope = rememberCoroutineScope()
    Column(
        modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        MoreSearch { nav.open(Route.Search) }
        MoreGroup("Accounts & wallets") {
            MoreRow(LineIcons.Wallet, "Match my balance", "Type your real balance, see the difference, add what is missing or fix it") { nav.open(Route.Reconcile) }
            MoreRow(LineIcons.Coins, "Currencies & gold", "Convert money and gold, today's prices, your own rates") { nav.open(Route.Currencies) }
        }
        MoreGroup("Categories & tags") {
            MoreRow(LineIcons.Tag, "Categories", "Categories, sub-categories and monthly limits") { nav.open(Route.Categories) }
            MoreRow(LineIcons.Tag, "Tags", "Weddings, trips, projects: see the total of each across categories") { nav.open(Route.Tags) }
            MoreRow(LineIcons.Chart, "Category by month", "Pick a category or tag: total, every day, and all its spending") { nav.open(Route.CategoryMonth()) }
        }
        MoreGroup("Goals & saving") {
            MoreRow(LineIcons.Target, "Goals", "Umra, a car, a laptop, each with its own date") { nav.open(Route.Goals) }
            MoreRow(LineIcons.Wallet, "Piggy bank", "Everything you saved, month by month") { nav.open(Route.Piggy) }
            MoreRow(LineIcons.Calendar, "Month plan", "Every month like your spreadsheet: income, installments, living, what is left") { nav.open(Route.MonthPlan) }
            MoreRow(LineIcons.Wallet, "Income & salary", "Your monthly salary, other income, money set aside") { nav.open(Route.Income) }
            MoreRow(LineIcons.Coins, "Everything I own", "Your money and gold in one number, in dollars and gold, and how it changed") { nav.open(Route.Wealth) }
        }
        MoreGroup("Reports & insights") {
            MoreRow(LineIcons.Chart, "Spending path", "Everyday spending so far against earlier months, as a range") { nav.open(Route.Trajectory) }
            MoreRow(LineIcons.Grid, "Spending layers", "Fixed, essential and optional, the days you spend on, and your buying power") { nav.open(Route.Layers) }
            MoreRow(LineIcons.Scale, "Plan ahead", "Can I afford this? What if I save? When money runs short") { nav.open(Route.Plan) }
            MoreRow(LineIcons.Info, "How was this worked out?", "Available, free and reserved explained with numbers") { nav.open(Route.Explain(0)) }
        }
        MoreGroup("Look & settings") {
            Label("Look")
            Gap(6)
            Choices(listOf("AUTO", "LIGHT", "DARK"), prefs.theme, { when (it) { "LIGHT" -> "☀️ Light"; "DARK" -> "🌙 Dark"; else -> "Auto" } }, { v ->
                scope.launch { repo.set("theme", v) }
            })
            MoreRow(LineIcons.Bell, "Notifications", "Switch each notification on or off, and send a test") { nav.open(Route.Notifications) }
            MoreRow(LineIcons.Cloud, "Settings", "Month start, reminders, fingerprint lock, backup") { nav.open(Route.Settings) }
        }
        Gap(16)
        ResetAllCard(repo, prefs)
    }
}

@Composable
private fun MoreSearch(onClick: () -> Unit) {
    SectionCard(onClick = onClick) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Icon(LineIcons.Search, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
            Text("Search every screen and setting", color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun MoreGroup(title: String, content: @Composable androidx.compose.foundation.layout.ColumnScope.() -> Unit) {
    SectionCard {
        Label(title)
        Gap(4)
        content()
    }
}

@Composable
private fun MoreRow(icon: androidx.compose.ui.graphics.vector.ImageVector, title: String, sub: String, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).clickable(onClick = onClick).heightIn(min = 56.dp).padding(vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Box(Modifier.size(44.dp).clip(RoundedCornerShape(14.dp)).background(MaterialTheme.colorScheme.secondaryContainer), contentAlignment = Alignment.Center) {
            Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(22.dp))
        }
        Column(Modifier.weight(1f)) {
            Text(title, fontWeight = FontWeight.Medium)
            Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Text("›", fontSize = 24.sp, color = MaterialTheme.colorScheme.outline)
    }
}

@Composable
private fun MoreCard(emoji: String, title: String, sub: String, onClick: () -> Unit) {
    SectionCard(onClick = onClick) {
        Row(Modifier.padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            Box(
                Modifier.size(60.dp).clip(CircleShape).background(MaterialTheme.colorScheme.primaryContainer),
                contentAlignment = Alignment.Center,
            ) { Text(emoji, fontSize = 28.sp) }
            Column(Modifier.weight(1f)) {
                Text(title, fontWeight = FontWeight.Medium, style = MaterialTheme.typography.titleMedium)
                Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Text("›", fontSize = 28.sp, color = MaterialTheme.colorScheme.outline)
        }
    }
}

// ---------------- Income ----------------

@Composable
fun IncomeScreen(repo: Repo, nav: Nav, prefs: Prefs) {
    val scope = rememberCoroutineScope()
    val catFlow = remember { repo.dao.categoriesFlow() }
    val categories by catFlow.collectAsState(initial = emptyList())
    val cycle = CycleMath.cycleFor(LocalDate.now(), prefs.cycleStart)
    val txFlow = remember(cycle.start) { repo.dao.txnsFlow(cycle.start.toEpochDay(), cycle.nextStart.toEpochDay()) }
    val txns by txFlow.collectAsState(initial = emptyList())
    val incomes = txns.filter { it.type == TxType.INCOME }
    val curYm = repo.salaryYm(prefs)
    var salary by remember { mutableStateOf(numText(MonthValues.stepAt(prefs.salarySteps, curYm) ?: prefs.salary)) }
    var fromYm by remember { mutableStateOf(curYm) }
    var day by remember { mutableStateOf(prefs.salaryDay.toString()) }
    var savings by remember { mutableStateOf(numText(prefs.savingsPerMonth)) }
    var household by remember { mutableStateOf(numText(prefs.household)) }
    Scaffold(topBar = { BackBar("Income & salary", { nav.back() }) }) { pad ->
        LazyColumn(Modifier.fillMaxSize().padding(pad)) {
            item {
                SectionCard(Modifier.padding(16.dp)) {
                    Label("Monthly salary")
                    Text("Added by itself every month on its day. Change it here, in one place.", style = MaterialTheme.typography.bodySmall)
                    Gap(8)
                    NumberField("Salary", salary, { salary = it }, suffix = prefs.baseCurrency)
                    Gap(8)
                    DateField("The new salary counts from", Ym.start(fromYm), { if (it != null) fromYm = Ym.of(it) })
                    Text(
                        "This month or earlier: the salary already recorded is corrected too. A later month: it changes then, and nothing before it moves.",
                        style = MaterialTheme.typography.bodySmall,
                    )
                    Gap(8)
                    NumberField("Day of the month it arrives", day, { day = it }, decimal = false)
                    Gap(8)
                    NumberField("Set aside for savings each month (optional)", savings, { savings = it }, suffix = prefs.baseCurrency)
                    Gap(8)
                    NumberField("Household shopping each month (optional)", household, { household = it }, suffix = prefs.baseCurrency)
                    Text("Counted inside Reserved on Today. Groceries you add use this amount first.", style = MaterialTheme.typography.bodySmall)
                    Gap(8)
                    Button(onClick = {
                        scope.launch {
                            repo.set("salaryDay", (day.toIntOrNull() ?: 1).coerceIn(1, 31))
                            repo.set("savingsPerMonth", parseNumber(savings) ?: 0.0)
                            repo.set("household", parseNumber(household) ?: 0.0)
                            repo.changeSalary(parseNumber(salary) ?: 0.0, fromYm)
                        }
                    }) { Text("Save") }
                }
            }
            if (prefs.salarySteps.isNotEmpty()) item {
                SectionCard(Modifier.padding(horizontal = 16.dp, vertical = 4.dp)) {
                    Label("Planned salary changes")
                    for ((ym, v) in prefs.salarySteps.toSortedMap()) {
                        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                            Text("From " + Ym.toMonth(ym).atDay(1).format(monthYearFmt) + ": " + Money.short(v) + " " + prefs.baseCurrency, Modifier.weight(1f))
                            TextButton(onClick = { scope.launch { repo.set("salarySteps", MonthValues.format(prefs.salarySteps - ym)) } }) { Text("Remove") }
                        }
                    }
                }
            }
            item {
                Row(Modifier.padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                    Label("Income this month · ${Money.short(incomes.sumOf { it.base })}", Modifier.weight(1f))
                    OutlinedButton(onClick = { nav.open(Route.Add(type = TxType.INCOME)) }) { Text("Add income") }
                }
            }
            if (incomes.isEmpty()) item { Text("Nothing yet this month.", Modifier.padding(16.dp)) }
            items(incomes, key = { it.id }) { t ->
                TxnRow(t, categories) { nav.open(Route.Add(txnId = t.id)) }
            }
            item {
                Text(
                    "Other income: gam'eya payout, borrowed money (also saved as a debt), side work, gifts. Pick the category when you add it.",
                    style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(16.dp),
                )
            }
        }
    }
}

// ---------------- My balance ----------------

/** "How much money do I have now?" One number for everything: cash, bank and mobile wallet together. */
@Composable
fun BalanceDialog(repo: Repo, prefs: Prefs, current: Double, onClose: () -> Unit) {
    val scope = rememberCoroutineScope()
    var value by remember { mutableStateOf(numText(current)) }
    FormDialog(
        "How much money do I have now?",
        onDismiss = onClose,
        saveEnabled = parseNumber(value) != null,
        onSave = {
            val v = parseNumber(value) ?: 0.0
            // Close only after saving: closing first cancels this scope before the database write finishes.
            scope.launch { repo.setBalance(v * prefs.rateOf(prefs.baseCurrency)); onClose() }
        },
    ) {
        NumberField("My money", value, { value = it }, suffix = prefs.baseCurrency)
        Text("Type the exact total of your cash, bank and mobile wallet. Pocketta records the difference as a balance correction, not as income or spending.", style = MaterialTheme.typography.bodySmall)
    }
}

// ---------------- Categories ----------------

@Composable
fun CategoriesScreen(repo: Repo, nav: Nav) {
    val flow = remember { repo.dao.categoriesFlow() }
    val categories by flow.collectAsState(initial = emptyList())
    var kind by remember { mutableStateOf(TxType.EXPENSE) }
    var editing by remember { mutableStateOf<Category?>(null) }
    val list = categories.filter { it.kind == kind }
    val parents = list.filter { it.parentId == null }
    Scaffold(topBar = {
        BackBar("Categories", { nav.back() }) {
            IconButton(onClick = { editing = Category(name = "", kind = kind, sort = parents.size) }) { Icon(Icons.Filled.Add, contentDescription = "Add category") }
        }
    }) { pad ->
        LazyColumn(Modifier.fillMaxSize().padding(pad)) {
            item {
                Choices(listOf(TxType.EXPENSE, TxType.INCOME), kind, { if (it == TxType.EXPENSE) "Spending" else "Income" }, { kind = it }, Modifier.padding(horizontal = 16.dp))
            }
            for (p in parents) {
                item(key = p.id) {
                    ListRow(p.name, if (p.monthlyLimit > 0) "Limit ${Money.fmt(p.monthlyLimit)} a month" else null, icon = p.name, onClick = { editing = p }) {
                        if (kind == TxType.EXPENSE) TextButton(onClick = { editing = Category(name = "", parentId = p.id, kind = kind) }) { Text("+ Sub") }
                    }
                }
                items(list.filter { it.parentId == p.id }, key = { it.id }) { c ->
                    Row(Modifier.padding(start = 40.dp)) {
                        ListRow(c.name, null, onClick = { editing = c })
                    }
                }
            }
        }
    }
    editing?.let { c ->
        val scope = rememberCoroutineScope()
        var name by remember(c) { mutableStateOf(c.name) }
        var limit by remember(c) { mutableStateOf(numText(c.monthlyLimit)) }
        var emoji by remember(c) { mutableStateOf(c.emoji) }
        FormDialog(
            if (c.id == 0L) (if (c.parentId != null) "New sub-category" else "New category") else c.name,
            onDismiss = { editing = null },
            saveEnabled = name.isNotBlank(),
            onDelete = if (c.id != 0L) ({ scope.launch { repo.dao.updateCategory(c.copy(archived = true)); repo.changed() }; editing = null }) else null,
            onSave = {
                scope.launch {
                    val nc = c.copy(name = name.trim(), monthlyLimit = parseNumber(limit) ?: 0.0, emoji = emoji.trim())
                    if (c.id == 0L) repo.dao.insertCategory(nc) else repo.dao.updateCategory(nc)
                    repo.changed()
                }
                editing = null
            },
        ) {
            TextInput("Name", name, { name = it })
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Initial(emoji.trim().ifEmpty { Emoji.of(name) ?: name })
                OutlinedTextField(
                    value = emoji, onValueChange = { emoji = it.take(12) }, label = { Text("Emoji (empty = chosen from the name)") },
                    singleLine = true, shape = FieldShape, modifier = Modifier.weight(1f),
                )
            }
            Text("Pick one, or type or paste your own.", style = MaterialTheme.typography.bodySmall)
            androidx.compose.foundation.layout.FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                for (e in Emoji.choices) {
                    Box(
                        Modifier.size(42.dp).clip(RoundedCornerShape(12.dp))
                            .background(if (e == emoji.trim()) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceContainer)
                            .clickable { emoji = e },
                        contentAlignment = Alignment.Center,
                    ) { Text(e, fontSize = 22.sp) }
                }
            }
            if (c.parentId == null && c.kind == TxType.EXPENSE) {
                NumberField("Monthly limit (optional)", limit, { limit = it })
                Text("The bar turns amber near the limit and red when you go over.", style = MaterialTheme.typography.bodySmall)
            }
            if (c.id != 0L) Text("Deleting hides it. Past records keep it.", style = MaterialTheme.typography.bodySmall)
        }
    }
}

// ---------------- Currencies ----------------

private val knownCurrencies = listOf("USD", "EUR", "SAR", "AED", "KWD", "GBP", "QAR", "TRY", "JOD", "OMR", "BHD", "CHF", "CAD", "AUD", "CNY", "JPY")

@Composable
fun CurrenciesScreen(repo: Repo, nav: Nav, prefs: Prefs) {
    val scope = rememberCoroutineScope()
    var code by remember { mutableStateOf("") }
    var rate by remember { mutableStateOf("") }
    var base by remember { mutableStateOf(prefs.baseCurrency) }
    var pickCountry by remember { mutableStateOf(false) }
    val country0 = app.pocketta.core.Countries.find(prefs.country, prefs.baseCurrency)
    var refreshing by remember { mutableStateOf(false) }
    Scaffold(topBar = { BackBar("Currencies & gold", { nav.back() }) }) { pad ->
        Column(
            Modifier.fillMaxSize().padding(pad).padding(16.dp).verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            ConverterCard(prefs)
            SectionCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("Today's rates from the internet", fontWeight = FontWeight.Medium)
                        Text(
                            if (prefs.ratesUpdated.isNotEmpty()) "Updated ${prefs.ratesUpdated.take(10)}" else "Not downloaded yet",
                            style = MaterialTheme.typography.bodySmall,
                        )
                    }
                    androidx.compose.material3.Switch(checked = prefs.autoRates, onCheckedChange = { v -> scope.launch { repo.set("autoRates", v) } })
                }
                if (prefs.autoRates) {
                    Gap(8)
                    Text("Show these in the app", style = MaterialTheme.typography.labelLarge)
                    androidx.compose.foundation.layout.FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        for (c in knownCurrencies) {
                            val on = c in prefs.autoCurrencies
                            androidx.compose.material3.FilterChip(
                                selected = on,
                                onClick = {
                                    val next = if (on) prefs.autoCurrencies - c else prefs.autoCurrencies + c
                                    scope.launch { repo.set("autoCurrencies", next.joinToString(",")) }
                                },
                                label = { Text(c) },
                            )
                        }
                    }
                    Gap(8)
                    for (c in prefs.autoCurrencies) {
                        prefs.onlineRates[c]?.let { r ->
                            Row {
                                Text("1 $c", Modifier.weight(1f))
                                Text(
                                    "${Money.fmt(r)} ${prefs.baseCurrency}" + if (prefs.isManual(c)) " (you set ${Money.fmt(prefs.rates[c] ?: 0.0)})" else "",
                                    fontWeight = FontWeight.Medium,
                                )
                            }
                        }
                    }
                    if (prefs.gold.isNotEmpty()) {
                        Gap(8)
                        Text("Gold, per gram", style = MaterialTheme.typography.labelLarge)
                        for (k in listOf("24", "21", "18")) {
                            prefs.gold[k]?.let { g ->
                                Row {
                                    Text("Karat $k", Modifier.weight(1f))
                                    Text("${Money.short(g)} ${prefs.baseCurrency}", fontWeight = FontWeight.Medium)
                                }
                            }
                        }
                        Text("From the world gold price and the dollar rate. Shops may differ a little.", style = MaterialTheme.typography.bodySmall)
                    }
                    TextButton(enabled = !refreshing, onClick = {
                        refreshing = true
                        scope.launch { app.pocketta.data.Online.refreshRates(repo, force = true); refreshing = false }
                    }) { Text(if (refreshing) "Updating..." else "Update now") }
                }
            }
            GoldSection(repo, nav, prefs)
            SectionCard {
                Label("Your own rates")
                Text("A rate you type here always wins over the internet one.", style = MaterialTheme.typography.bodySmall)
                for ((c, r) in prefs.rates.toSortedMap()) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("1 $c = ${Money.fmt(r)} ${prefs.baseCurrency}", Modifier.weight(1f))
                        TextButton(onClick = { code = c; rate = numText(r) }) { Text("Edit") }
                        TextButton(onClick = { scope.launch { repo.set("rates", Prefs.formatRates(prefs.rates - c)) } }) { Text("Remove") }
                    }
                }
                Gap(4)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TextInput("Code (USD)", code, { code = it.uppercase().take(4) }, Modifier.weight(1f))
                    NumberField("Rate", rate, { rate = it }, Modifier.weight(1f))
                }
                val r = parseNumber(rate)
                Button(
                    enabled = code.isNotBlank() && r != null && r > 0 && code != prefs.baseCurrency,
                    onClick = {
                        scope.launch { repo.set("rates", Prefs.formatRates(prefs.rates + (code.trim() to (r ?: 1.0)))) }
                        code = ""; rate = ""
                    },
                ) { Text("Save rate") }
            }
            SectionCard {
                Label("Main currency")
                val country = app.pocketta.core.Countries.find(prefs.country, prefs.baseCurrency)
                val ar = LocalLang.current == app.pocketta.i18n.Tr.AR
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        (country?.let { it.flag + " " + (if (ar) it.ar else it.en) + " · " } ?: "") + prefs.baseCurrency,
                        Modifier.weight(1f), fontWeight = FontWeight.Medium,
                    )
                    TextButton(onClick = { pickCountry = true }) { Text("Change") }
                }
                Text("Numbers look like: ${Money.fmt(1234.5678)} ${prefs.baseCurrency}", style = MaterialTheme.typography.bodySmall)
                Text("Everything is totalled in this currency. Internet rates and gold are converted to it.", style = MaterialTheme.typography.bodySmall)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    TextInput("Another currency (code)", base, { base = it.uppercase().take(4) }, Modifier.weight(1f))
                    TextButton(onClick = {
                        scope.launch {
                            if (base.isNotBlank()) { repo.setCurrency(base.trim(), ""); app.pocketta.data.Online.refreshRates(repo, true) }
                        }
                    }) { Text("Save") }
                }
            }
            if (pickCountry) {
                var sel by remember { mutableStateOf(country0?.code ?: "") }
                androidx.compose.material3.AlertDialog(
                    onDismissRequest = { pickCountry = false },
                    title = { Text("Pick your country") },
                    text = {
                        Column(Modifier.verticalScroll(rememberScrollState())) {
                            CountryPicker(sel) { c -> sel = c.code }
                            Text("Changing the currency does not convert your old amounts, only the symbol and decimals.", style = MaterialTheme.typography.bodySmall)
                        }
                    },
                    confirmButton = {
                        TextButton(onClick = {
                            val c = app.pocketta.core.Countries.choices.firstOrNull { it.code == sel }
                            pickCountry = false
                            if (c != null) scope.launch {
                                repo.setCurrency(c.currency, if (c.code.startsWith("CUR:")) "" else c.code)
                                app.pocketta.data.Online.refreshRates(repo, true)
                            }
                        }) { Text("Save") }
                    },
                    dismissButton = { TextButton(onClick = { pickCountry = false }) { Text("Cancel") } },
                )
            }
        }
    }
}

@Composable
fun OnboardingScreen(repo: Repo, onDone: () -> Unit) {
    val scope = rememberCoroutineScope()
    var start by remember { mutableStateOf("1") }
    var salary by remember { mutableStateOf("") }
    var salaryDay by remember { mutableStateOf("1") }
    var savings by remember { mutableStateOf("") }
    var balance by remember { mutableStateOf("") }
    var lock by remember { mutableStateOf(false) }
    var picked by remember { mutableStateOf(app.pocketta.core.Countries.all.first()) }
    Scaffold { pad ->
        Column(
            Modifier.fillMaxSize().padding(pad).padding(24.dp).verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Text("Pocketta", style = MaterialTheme.typography.displaySmall, fontWeight = FontWeight.Medium, color = MaterialTheme.colorScheme.primary)
            Choices(listOf("EN", "AR"), LocalLang.current, { if (it == "AR") "العربية" else "English" }, { v -> scope.launch { repo.set("lang", v) } })
            Text("Four answers and you are in. Everything else (bank messages, cloud backup, categories, widgets) is offered later, when it is useful. Your data stays on your phone.")
            Text("Your country and currency", fontWeight = FontWeight.Medium)
            CountryPicker(picked.code) { picked = it }
            NumberField("Monthly salary (optional)", salary, { salary = it }, suffix = picked.currency)
            NumberField("Salary day of the month", salaryDay, { salaryDay = it }, decimal = false)
            Text("Your month starts on the salary day. You can change all of this later in Settings.", style = MaterialTheme.typography.bodySmall)
            Button(onClick = {
                scope.launch {
                    repo.setCurrency(picked.currency, if (picked.code.startsWith("CUR:")) "" else picked.code)
                    repo.ensureSeeded()
                    repo.set("cycleStart", (salaryDay.toIntOrNull() ?: 1).coerceIn(1, 31))
                    repo.set("salary", parseNumber(salary) ?: 0.0)
                    repo.set("salaryDay", (salaryDay.toIntOrNull() ?: 1).coerceIn(1, 31))
                    repo.set("savingsPerMonth", parseNumber(savings) ?: 0.0)
                    repo.set("lock", lock)
                    parseNumber(balance)?.takeIf { it > 0 }?.let { repo.setBalance(it) }
                    repo.set("onboarded", true)
                    repo.ensureSalary()
                    onDone()
                }
            }, modifier = Modifier.padding(top = 8.dp)) { Text("Start") }
        }
    }
}

/** Gold you bought: grams and the price you paid, with profit or loss against today's price. */
@Composable
private fun GoldSection(repo: Repo, nav: Nav, prefs: Prefs) {
    val scope = rememberCoroutineScope()
    val buys = prefs.goldBuys
    val summary = app.pocketta.core.Gold.summary(buys, prefs.gold)
    fun save(list: List<app.pocketta.core.GoldBuy>) { scope.launch { repo.set("goldBuys", app.pocketta.core.Gold.format(list)) } }
    SectionCard {
        Label("My gold")
        Text("Your gold and its profit or loss against today's price. Buy and sell in the piggy bank.", style = MaterialTheme.typography.bodySmall)
        if (summary != null) {
            Gap(4)
            val up = summary.profit >= 0
            val color = if (up) androidx.compose.ui.graphics.Color(0xFF1F8A4C) else androidx.compose.ui.graphics.Color(0xFFC62828)
            Text(
                (if (up) "Profit " else "Loss ") + Money.short(kotlin.math.abs(summary.profit)) + " " + prefs.baseCurrency,
                fontWeight = FontWeight.Medium, color = color, style = MaterialTheme.typography.titleMedium,
            )
            Text((if (up) "+" else "−") + Money.fmt(kotlin.math.abs(summary.percent)) + "%", color = color, style = MaterialTheme.typography.bodySmall)
            Text(
                Money.fmt(summary.grams) + " g · Paid " + Money.short(summary.cost) + " · Worth " + Money.short(summary.value) + " " + prefs.baseCurrency,
                style = MaterialTheme.typography.bodySmall,
            )
        } else if (buys.isNotEmpty()) {
            Text("Today's gold price isn't downloaded yet.", style = MaterialTheme.typography.bodySmall)
        }
        for ((i, b) in buys.withIndex()) {
            Divider()
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Karat ${b.karat} · ${Money.fmt(b.grams)} g", fontWeight = FontWeight.Medium)
                    Text("Bought at ${Money.fmt(b.pricePerGram)} per gram", style = MaterialTheme.typography.bodySmall)
                    app.pocketta.core.Gold.profit(b, prefs.gold)?.let { pr ->
                        Text(
                            (if (pr >= 0) "Profit " else "Loss ") + Money.short(kotlin.math.abs(pr)) + " " + prefs.baseCurrency,
                            style = MaterialTheme.typography.bodySmall,
                            color = if (pr >= 0) androidx.compose.ui.graphics.Color(0xFF1F8A4C) else androidx.compose.ui.graphics.Color(0xFFC62828),
                        )
                    }
                }
                TextButton(onClick = { save(buys.filterIndexed { j, _ -> j != i }) }) { Text("Remove") }
            }
        }
        Gap(8)
        Button(onClick = { nav.open(Route.Piggy) }) { Text("Bought or sold gold? Go to the piggy bank") }
        prefs.gold["21"]?.let { Text("Today's price per gram (karat 21): ${Money.short(it)} ${prefs.baseCurrency}", style = MaterialTheme.typography.bodySmall) }
    }
}
