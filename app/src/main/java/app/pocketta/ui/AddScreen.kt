package app.pocketta.ui

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.material3.OutlinedButton
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.heightIn
import app.pocketta.core.CycleMath
import app.pocketta.core.LimitLevels
import app.pocketta.core.Money
import app.pocketta.core.Favourite
import app.pocketta.core.QuickIntentParser
import app.pocketta.core.QuickKind
import app.pocketta.core.QuickText
import app.pocketta.data.Category
import app.pocketta.data.Prefs
import app.pocketta.data.Repo
import app.pocketta.data.Source
import app.pocketta.data.Txn
import app.pocketta.data.Tags
import app.pocketta.data.TxType
import app.pocketta.notify.Notifier
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.time.LocalDate

/** The third kind on the add screen: money put in the piggy bank. It is saved as an expense that does not count as spending. */
const val PIGGY = "PIGGY"

@Composable
fun AddScreen(repo: Repo, nav: Nav, prefs: Prefs, route: Route.Add) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val categoriesFlow = remember { repo.dao.categoriesFlow() }
    val categories by categoriesFlow.collectAsState(initial = emptyList())

    var editing by remember { mutableStateOf<Txn?>(null) }
    var type by remember { mutableStateOf(route.type) }
    var input by remember { mutableStateOf("") }
    var noteField by remember { mutableStateOf("") }
    var categoryId by remember { mutableStateOf<Long?>(null) }
    var parentId by remember { mutableStateOf<Long?>(null) }
    var pickedByHand by remember { mutableStateOf(false) }
    var walletId by remember { mutableLongStateOf(0L) }
    var toWalletId by remember { mutableLongStateOf(0L) }
    var currency by remember { mutableStateOf(prefs.baseCurrency) }
    var date by remember { mutableStateOf(if (route.day != 0L) LocalDate.ofEpochDay(route.day) else LocalDate.now()) }
    var person by remember { mutableStateOf("") }
    var dueDate by remember { mutableStateOf<LocalDate?>(null) }
    var tagsText by remember { mutableStateOf("") }
    var knownTags by remember { mutableStateOf<List<String>>(emptyList()) }
    LaunchedEffect(Unit) { knownTags = repo.allTags().take(10) }
    var loaded by remember { mutableStateOf(route.txnId == 0L) }
    // Piggy bank as a kind of spending: where it goes (-1 = general piggy bank, 0 = main goal, n = another goal).
    var goal by remember { mutableLongStateOf(-1L) }
    var need by remember { mutableStateOf("") }
    var how by remember { mutableStateOf("") }
    var place by remember { mutableStateOf("") }
    var exceptional by remember { mutableStateOf(false) }
    var recent by remember { mutableStateOf<List<Repo.RecentItem>>(emptyList()) }
    LaunchedEffect(Unit) { recent = repo.recentItems() }
    // Favourites: the things you add most often lately, one tap each.
    var favs by remember { mutableStateOf<List<Favourite>>(emptyList()) }
    LaunchedEffect(Unit) { favs = repo.favourites() }
    var typeByHand by remember { mutableStateOf(false) }
    // New entries start with one sentence, then a review you can change; the extra fields stay folded until asked for.
    val simple = route.txnId == 0L && route.smsId == 0 && (route.type == TxType.EXPENSE || route.type == TxType.INCOME)
    var reviewing by remember { mutableStateOf(route.amount > 0 || route.note.isNotBlank() || route.category != 0L || route.day != 0L || route.wallet != 0L) }
    var detailsOpen by remember { mutableStateOf(false) }
    var loanOpen by remember { mutableStateOf(false) }
    val focus = remember { FocusRequester() }
    val amountFocus = remember { FocusRequester() }
    LaunchedEffect(route.txnId) { if (route.txnId == 0L) runCatching { amountFocus.requestFocus() } }

    // Load the transaction being edited, or pick sensible defaults for a new one.
    LaunchedEffect(route.txnId, categories.isNotEmpty()) {
        if (categories.isEmpty()) return@LaunchedEffect
        if (route.txnId != 0L && editing == null) {
            val t = repo.dao.txn(route.txnId) ?: return@LaunchedEffect
            editing = t
            type = t.type
            input = numText(t.amount)
            noteField = t.note
            tagsText = t.tagList.joinToString(", ")
            need = t.need; how = t.how; place = t.place; exceptional = t.exceptional
            categoryId = t.categoryId
            parentId = categories.firstOrNull { it.id == t.categoryId }?.let { it.parentId ?: it.id }
            pickedByHand = true
            walletId = t.walletId
            toWalletId = t.toWalletId ?: 0L
            currency = t.currency
            date = LocalDate.ofEpochDay(t.epochDay)
            loaded = true
        } else if (walletId == 0L) {
            walletId = if (route.wallet != 0L) route.wallet else repo.newRecordWallet()
            if (route.amount > 0 && input.isEmpty()) input = numText(route.amount)
            if (route.note.isNotBlank() && noteField.isEmpty()) noteField = route.note
            if (route.currency.isNotBlank() && route.currency in prefs.currencies) currency = route.currency
            val wanted = if (route.category != 0L) route.category else prefs.lastCategory
            if (type == TxType.EXPENSE && wanted != 0L) {
                val c = categories.firstOrNull { it.id == wanted && !it.archived }
                if (c != null) { categoryId = c.id; parentId = c.parentId ?: c.id }
            }
        }
    }

    // Receipt photo: read the total and fill in the amount.
    var receiptUri by remember { mutableStateOf<android.net.Uri?>(null) }
    var scanState by remember { mutableStateOf<String?>(null) }
    fun readReceipt(uri: android.net.Uri?) {
        if (uri == null) return
        scanState = "Reading the receipt..."
        scope.launch {
            val text = app.pocketta.scan.ReceiptScanner.read(context, uri)
            val total = text?.let { app.pocketta.core.ReceiptParser.total(it) }
            if (total != null) {
                input = numText(total)
                scanState = "Found " + Money.fmt(total) + ". Check it is right."
            } else {
                scanState = "Could not find an amount. Type it in."
            }
        }
    }
    val takePhoto = androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.TakePicture()) { ok ->
        if (ok) readReceipt(receiptUri) else scanState = null
    }
    val pickPhoto = androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.GetContent()) { readReceipt(it) }
    fun startCamera() {
        val dir = java.io.File(context.cacheDir, "receipts").apply { mkdirs() }
        val f = java.io.File(dir, "r" + System.currentTimeMillis() + ".jpg")
        val uri = androidx.core.content.FileProvider.getUriForFile(context, context.packageName + ".files", f)
        receiptUri = uri
        takePhoto.launch(uri)
    }

    // Typing "koshary 60" in the note works too: the number becomes the amount when the keypad is empty.
    val quick = QuickText.parse(noteField)
    val typedAmount = parseNumber(input)?.takeIf { it > 0 }
    val amount = typedAmount ?: quick.amount?.takeIf { it > 0 }
    val note = if (typedAmount == null && quick.amount != null) quick.note else noteField.trim()
    // What the sentence means: expense, income, or a loan (a loan always shows its schedule before anything is saved).
    val intent = QuickIntentParser.parse(noteField)
    val loanIntent = editing == null && !typeByHand && type == TxType.EXPENSE && (intent.kind == QuickKind.BORROWED || intent.kind == QuickKind.LENT)
    LaunchedEffect(intent.kind, noteField.isBlank()) {
        if (editing != null || typeByHand || noteField.isBlank() || type == PIGGY || type == TxType.TRANSFER) return@LaunchedEffect
        val want = if (intent.kind == QuickKind.INCOME) TxType.INCOME else TxType.EXPENSE
        if (want != type) { type = want; categoryId = null; parentId = null; pickedByHand = false }
    }

    // Guess the category from the words typed ("koshary" -> Food).
    LaunchedEffect(quick.note, type) {
        if (pickedByHand || quick.note.isBlank() || type == TxType.TRANSFER) return@LaunchedEffect
        delay(250)
        val guess = repo.guessCategory(quick.note, type)
        if (guess != null) {
            categoryId = guess
            parentId = categories.firstOrNull { it.id == guess }?.let { it.parentId ?: it.id }
        }
    }

    val kindCats = categories.filter { it.kind == (if (type == TxType.INCOME) TxType.INCOME else TxType.EXPENSE) && it.name != "Piggy bank" && it.name != "From piggy bank" }
    val parents = kindCats.filter { it.parentId == null }
    val subs = kindCats.filter { it.parentId != null && it.parentId == parentId }
    val catName = categories.firstOrNull { it.id == categoryId }?.name
    val isBorrowed = type == TxType.INCOME && catName.equals("Borrowed", true) && editing == null

    val canSave = amount != null && amount > 0 && walletId != 0L &&
        (loanIntent || type == TxType.TRANSFER || type == PIGGY || categoryId != null) &&
        (!isBorrowed || person.isNotBlank())

    fun save(another: Boolean = false) {
        if (!canSave || amount == null) return
        if (loanIntent) { loanOpen = true; return }
        scope.launch {
            if (type == PIGGY) {
                repo.savePiggy(amount * prefs.rateOf(currency), goalId = goal, epochDay = date.toEpochDay(), note = note)
                repo.dao.allTxns().filter { it.source == Source.PIGGY }.maxByOrNull { it.id }?.let { last ->
                    UndoBus.show("Saved") { repo.dao.txn(last.id)?.let { repo.deleteTxn(it) } }
                }
                nav.back()
                return@launch
            }
            if (isBorrowed) {
                repo.addLoan(person.trim(), lent = false, amount = amount * prefs.rateOf(currency), walletId = walletId, day = date, due = dueDate, note = note)
            } else {
                val base = editing ?: Txn(type = type, amount = 0.0, walletId = walletId, epochDay = date.toEpochDay())
                val oldCopy = editing
                val savedId = repo.saveTxn(
                    base.copy(
                        type = type, amount = amount, currency = currency, rate = prefs.rateOf(currency),
                        walletId = walletId, toWalletId = if (type == TxType.TRANSFER) toWalletId else null,
                        categoryId = if (type == TxType.TRANSFER) null else categoryId,
                        note = note, epochDay = date.toEpochDay(), tags = Tags.join(Tags.parse(tagsText)),
                        need = if (prefs.addNeed && type == TxType.EXPENSE) need else base.need,
                        how = if (prefs.addHow) how else base.how,
                        place = if (prefs.addWhere) place.trim() else base.place,
                        exceptional = type == TxType.EXPENSE && exceptional,
                    )
                )
                if (type == TxType.EXPENSE && editing == null) checkOverBudget(context, repo, prefs)
                // Undo puts it back the way it was: a new entry is removed, an edited one gets its old values.
                if (oldCopy == null) UndoBus.show("Saved") { repo.dao.txn(savedId)?.let { repo.deleteTxn(it) } }
                else UndoBus.show("Saved") { repo.saveTxn(oldCopy) }
                if (route.smsId != 0) repo.dismissSmsCard(route.smsId)
            }
            if (another && editing == null) {
                input = ""; noteField = ""; categoryId = null; parentId = null; pickedByHand = false; tagsText = ""
                need = ""; how = ""; place = ""; exceptional = false; reviewing = false; detailsOpen = false; typeByHand = false
            } else nav.back()
        }
    }

    val listen = rememberVoiceInput(prefs.lang, onText = { noteField = it }, onMessage = { scanState = it.ifBlank { null } }, allowOnline = true)
    LaunchedEffect(simple, reviewing) { if (simple && !reviewing) runCatching { focus.requestFocus() } }
    val title = when {
        editing != null -> "Edit"
        type == TxType.INCOME -> "Add income"
        type == TxType.TRANSFER -> "Move money"
        type == PIGGY -> "Put in piggy bank"
        else -> "Add expense"
    }
    Scaffold(
        topBar = {
            BackBar(title, { nav.back() }) {
                editing?.let { t ->
                    IconButton(onClick = { scope.launch { repo.deleteTxn(t); UndoBus.show("Deleted") { repo.restoreTxn(t) }; nav.back() } }) {
                        Icon(Icons.Filled.Delete, contentDescription = "Delete")
                    }
                }
            }
        },
    ) { pad ->
        Column(Modifier.fillMaxSize().padding(pad).imePadding()) {
            Column(
                Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                if (simple && !reviewing) {
                    SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                        val kinds = listOf(TxType.EXPENSE to "Expense", TxType.INCOME to "Income")
                        kinds.forEachIndexed { i, (t, label) ->
                            SegmentedButton(
                                selected = type == t, onClick = { type = t; typeByHand = true; categoryId = null; parentId = null; pickedByHand = false },
                                shape = SegmentedButtonDefaults.itemShape(i, kinds.size),
                            ) { Text(label) }
                        }
                    }
                    Label("Write it like you speak")
                    OutlinedTextField(
                        value = noteField, onValueChange = { noteField = it },
                        placeholder = { Text("taxi 80") },
                        textStyle = MaterialTheme.typography.headlineSmall,
                        minLines = 2, shape = FieldShape,
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done, capitalization = KeyboardCapitalization.Sentences),
                        keyboardActions = KeyboardActions(onDone = { if (noteField.isNotBlank()) reviewing = true }),
                        modifier = Modifier.fillMaxWidth().focusRequester(focus),
                    )
                    Text("Examples: taxi 80 · coffee 100 · rent 4000 on the 1st", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    if (favs.isNotEmpty() && type == TxType.EXPENSE) {
                        Label("Quick repeat")
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            for (f in favs) FavChip(
                                f.note + " " + Money.fmt(f.amount),
                                onTap = {
                                    scope.launch {
                                        val t = repo.addFavourite(f)
                                        checkOverBudget(context, repo, prefs)
                                        UndoBus.show("Saved") { repo.deleteTxn(t) }
                                        nav.back()
                                    }
                                },
                                onHold = { scope.launch { repo.hideFavourite(f); favs = repo.favourites() } },
                            )
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                        androidx.compose.material3.FilledTonalButton(onClick = { listen() }, modifier = Modifier.weight(1f).heightIn(min = 56.dp)) { Text("🎤 Voice") }
                        if (type == TxType.EXPENSE) {
                            androidx.compose.material3.FilledTonalButton(onClick = { startCamera(); reviewing = true }, modifier = Modifier.weight(1f).heightIn(min = 56.dp)) { Text("Receipt") }
                        }
                    }
                    scanState?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                } else {
                if (editing?.source.let { it != null && it != Source.NONE }) {
                    Text("This was recorded from a bill, installment, gam'eya or loan.", style = MaterialTheme.typography.bodySmall)
                }
                if (editing == null && type == TxType.EXPENSE && favs.isNotEmpty()) {
                    Label("Your usual: tap to add, hold to remove")
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        for (f in favs) FavChip(
                            f.note + " " + Money.fmt(f.amount),
                            onTap = {
                                scope.launch {
                                    val t = repo.addFavourite(f)
                                    checkOverBudget(context, repo, prefs)
                                    UndoBus.show("Saved") { repo.deleteTxn(t) }
                                    nav.back()
                                }
                            },
                            onHold = { scope.launch { repo.hideFavourite(f); favs = repo.favourites() } },
                        )
                    }
                }
                val micButton: (@Composable () -> Unit)? = if (editing == null) { { TextButton(onClick = { listen() }) { Text("🎤") } } } else null
                OutlinedTextField(
                    value = noteField,
                    onValueChange = { noteField = it },
                    placeholder = { Text(if (type == TxType.EXPENSE) "Type it: koshary 60, salary 9000, borrowed 3000 from Sam" else "Note (optional)") },
                    singleLine = true,
                    shape = FieldShape,
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done, capitalization = KeyboardCapitalization.Sentences),
                    keyboardActions = KeyboardActions(onDone = { save() }),
                    trailingIcon = micButton,
                    modifier = Modifier.fillMaxWidth().focusRequester(focus),
                )
                if (editing == null && noteField.isNotBlank()) {
                    val hint = when {
                        loanIntent -> if (intent.kind == QuickKind.BORROWED) "A loan: you borrowed. You will see the repayment schedule before anything is saved."
                            else "A loan: you lent. You will see the repayment schedule before anything is saved."
                        !intent.confident && amount == null -> "Add an amount, for example: coffee 30"
                        !intent.confident -> "Not sure what this is: pick the type and category below."
                        else -> null
                    }
                    hint?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                }
                if (editing == null && noteField.isNotBlank() && intent.confident && amount != null && !loanIntent && type != PIGGY && type != TxType.TRANSFER) {
                    Column(
                        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(MaterialTheme.colorScheme.secondaryContainer).padding(12.dp),
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text("Understood", fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.primary)
                            Text(if (type == TxType.INCOME) "Income" else "Expense", color = MaterialTheme.colorScheme.onSecondaryContainer)
                            Text(Money.fmt(amount) + " " + currency, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSecondaryContainer)
                        }
                        Text("Change anything below, then save.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSecondaryContainer)
                    }
                }
                SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                    val types = if (type == TxType.TRANSFER) listOf(TxType.TRANSFER to "Transfer") else if (editing != null) listOf(TxType.EXPENSE to "Expense", TxType.INCOME to "Income") else listOf(TxType.EXPENSE to "Expense", TxType.INCOME to "Income", PIGGY to "🐷 Piggy bank")
                    types.forEachIndexed { i, (t, label) ->
                        SegmentedButton(
                            selected = type == t,
                            onClick = { if (t != type) { type = t; typeByHand = true; categoryId = null; parentId = null; pickedByHand = false } },
                            shape = SegmentedButtonDefaults.itemShape(i, types.size),
                        ) { Text(label) }
                    }
                }
                // Amount, big and centered, with the currency next to it.
                Column(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp))
                        .background(if (type == TxType.INCOME) MaterialTheme.colorScheme.tertiaryContainer else MaterialTheme.colorScheme.primaryContainer)
                        .padding(vertical = 18.dp, horizontal = 16.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Row(verticalAlignment = Alignment.Bottom) {
                        // A normal text field: the phone's own keyboard opens in number mode. "Next" jumps to the note.
                        val numStyle = MaterialTheme.typography.displaySmall.copy(
                            fontSize = 40.sp, fontWeight = FontWeight.Medium, textAlign = TextAlign.Center,
                            color = MaterialTheme.colorScheme.onPrimaryContainer,
                        )
                        androidx.compose.foundation.text.BasicTextField(
                            value = input,
                            onValueChange = { v ->
                                val t = v.replace(',', '.').replace('٫', '.').filter { it.isDigit() || it == '.' }
                                if (t.count { it == '.' } <= 1 && t.substringAfter('.', "").length <= 2 && t.length <= 10) input = t
                            },
                            singleLine = true,
                            textStyle = numStyle,
                            cursorBrush = androidx.compose.ui.graphics.SolidColor(MaterialTheme.colorScheme.onPrimaryContainer),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal, imeAction = ImeAction.Next),
                            keyboardActions = KeyboardActions(onNext = { runCatching { focus.requestFocus() } }),
                            decorationBox = { inner ->
                                Box(Modifier.widthIn(min = 60.dp), contentAlignment = Alignment.Center) {
                                    if (input.isEmpty()) Text(amount?.let { Money.fmt(it) } ?: "0", style = numStyle.copy(color = MaterialTheme.colorScheme.onSurfaceVariant))
                                    inner()
                                }
                            },
                            modifier = Modifier.width(IntrinsicSize.Min).focusRequester(amountFocus),
                        )
                        Text(" $currency", fontSize = 18.sp, modifier = Modifier.padding(bottom = 8.dp), color = MaterialTheme.colorScheme.onPrimaryContainer)
                    }
                    if (currency != prefs.baseCurrency && amount != null) {
                        Text("= ${Money.fmt(amount * prefs.rateOf(currency))} ${prefs.baseCurrency}", style = MaterialTheme.typography.bodySmall)
                    }
                    if (prefs.currencies.size > 1) {
                        Row(Modifier.horizontalScroll(rememberScrollState()).padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            for (c in prefs.currencies) {
                                FilterChip(selected = currency == c, onClick = { currency = c }, label = { Text(c) })
                            }
                        }
                    }
                }
                if (type == TxType.EXPENSE && editing == null) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        androidx.compose.material3.OutlinedButton(onClick = { startCamera() }, modifier = Modifier.weight(1f)) { Text("Scan receipt") }
                        androidx.compose.material3.OutlinedButton(onClick = { pickPhoto.launch("image/*") }, modifier = Modifier.weight(1f)) { Text("From gallery") }
                    }
                    scanState?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                }
                if (type == TxType.EXPENSE && editing == null && recent.isNotEmpty()) {
                    Label("Bought before: tap one")
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        for (r in recent) {
                            FilterChip(
                                selected = false,
                                onClick = {
                                    input = numText(r.amount); noteField = r.note
                                    val c = categories.firstOrNull { it.id == r.categoryId }
                                    if (c != null) { categoryId = c.id; parentId = c.parentId ?: c.id; pickedByHand = true }
                                },
                                label = { Text(r.note + " · " + Money.fmt(r.amount)) },
                            )
                        }
                    }
                }
                if (type == PIGGY) {
                    Label("Goes to")
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(selected = goal == -1L, onClick = { goal = -1L }, label = { Text("General piggy bank") })
                        if (prefs.goalAmount > 0) FilterChip(selected = goal == 0L, onClick = { goal = 0L }, label = { Text(prefs.goalName.ifBlank { "My goal" }) })
                        for (g in prefs.goals) FilterChip(selected = goal == g.id, onClick = { goal = g.id }, label = { Text(g.name) })
                    }
                }
                if (type != TxType.TRANSFER && type != PIGGY) {
                    Label("Category")
                    CategoryGrid(parents, parentId) { c -> parentId = c.id; categoryId = c.id; pickedByHand = true }
                    if (subs.isNotEmpty()) {
                        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            for (c in subs) {
                                FilterChip(
                                    selected = categoryId == c.id,
                                    onClick = { categoryId = if (categoryId == c.id) parentId else c.id; pickedByHand = true },
                                    label = { Text((Emoji.of(c.name)?.plus(" ") ?: "") + c.name) },
                                )
                            }
                        }
                    }
                }
                if (isBorrowed) {
                    FieldGroup("Who lent you the money") {
                        TextInput("Borrowed from", person, { person = it })
                        DateField("Pay back by (optional)", dueDate, { dueDate = it }, allowClear = true)
                        Text("This also goes to Owe → Loans as money you owe.", style = MaterialTheme.typography.bodySmall)
                    }
                }
                if (type != PIGGY) {
                if (simple) Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(MaterialTheme.colorScheme.surfaceContainer)
                        .clickable { detailsOpen = !detailsOpen }.padding(horizontal = 16.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f)) {
                        Text("Optional details", fontWeight = FontWeight.Medium)
                        Text("Need or want, tags, one-off, how and where", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Text(if (detailsOpen) "⌃" else "⌄", fontSize = 20.sp)
                }
                if (!simple || detailsOpen) {
                if (prefs.addNeed && type == TxType.EXPENSE) {
                    Label("Need or want?")
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(selected = need == "NEED", onClick = { need = if (need == "NEED") "" else "NEED" }, label = { Text("Need") })
                        FilterChip(selected = need == "WANT", onClick = { need = if (need == "WANT") "" else "WANT" }, label = { Text("Want") })
                    }
                }
                if (prefs.addHow) {
                    Label(if (type == TxType.INCOME) "Received how?" else "Paid how?")
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        for ((k, l) in listOf("CASH" to "Cash", "CARD" to "Card", "WALLET" to "Mobile wallet")) {
                            FilterChip(selected = how == k, onClick = { how = if (how == k) "" else k }, label = { Text(l) })
                        }
                    }
                }
                if (prefs.addWhere) {
                    TextInput(if (type == TxType.INCOME) "Came from" else "Where", place, { place = it })
                }
                if (type == TxType.EXPENSE) {
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text("Exceptional (one-off)")
                            Text("A big one-off, like a trip or a repair. It still comes off your balance, but it is left out of your usual pace and the \"money runs out\" guess.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        androidx.compose.material3.Switch(checked = exceptional, onCheckedChange = { exceptional = it })
                    }
                }
                Label("Tags (optional)")
                OutlinedTextField(
                    value = tagsText, onValueChange = { tagsText = it },
                    placeholder = { Text("wedding, trip") }, singleLine = true, shape = FieldShape, modifier = Modifier.fillMaxWidth(),
                )
                if (knownTags.isNotEmpty()) {
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        for (g in knownTags) {
                            val on = g in Tags.parse(tagsText)
                            FilterChip(
                                selected = on,
                                onClick = { val l = Tags.parse(tagsText); tagsText = (if (on) l - g else l + g).joinToString(", ") },
                                label = { Text("#$g") },
                            )
                        }
                    }
                }
                }
                val today = LocalDate.now()
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    FilterChip(selected = date == today, onClick = { date = today }, label = { Text("Today") })
                    FilterChip(selected = date == today.minusDays(1), onClick = { date = today.minusDays(1) }, label = { Text("Yesterday") })
                    var pick by remember { mutableStateOf(false) }
                    FilterChip(
                        selected = date != today && date != today.minusDays(1),
                        onClick = { pick = true },
                        label = { Text(if (date != today && date != today.minusDays(1)) date.format(dayFmt) else "Other day") },
                    )
                    if (pick) DayPicker(date, { date = it; pick = false }, { pick = false })
                }
                }
                Gap(4)
                }
            }
            if (simple && !reviewing) {
                Button(
                    onClick = { reviewing = true }, enabled = noteField.isNotBlank() || input.isNotBlank(),
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp).height(54.dp),
                    shape = RoundedCornerShape(18.dp),
                ) { Text("Review before saving", fontSize = 17.sp) }
            } else {
                Button(
                    onClick = { save() }, enabled = canSave,
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp).height(54.dp),
                    shape = RoundedCornerShape(18.dp),
                ) { Text(if (editing != null) "Save changes" else if (type == PIGGY) "Save in piggy bank" else if (loanIntent) "Next: see the schedule" else "Save", fontSize = 17.sp) }
                if (simple && !loanIntent) androidx.compose.material3.OutlinedButton(
                    onClick = { save(another = true) }, enabled = canSave,
                    modifier = Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, bottom = 10.dp).height(50.dp),
                    shape = RoundedCornerShape(18.dp),
                ) { Text("Save and add another") }
            }
        }
    }
    if (loanOpen) {
        NewLoanDialog(
            repo, prefs, initLent = intent.kind == QuickKind.LENT, initPerson = intent.person, initAmount = amount?.let { numText(it) }.orEmpty(),
            onSaved = { nav.back() }, onClose = { loanOpen = false },
        )
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun FavChip(text: String, onTap: () -> Unit, onHold: () -> Unit) {
    Box(
        Modifier.clip(RoundedCornerShape(16.dp)).background(MaterialTheme.colorScheme.surfaceContainer)
            .combinedClickable(onClick = onTap, onLongClick = onHold).padding(horizontal = 14.dp, vertical = 9.dp),
    ) { Text(text, style = MaterialTheme.typography.labelLarge, maxLines = 1) }
}

@Composable
private fun CategoryGrid(items: List<Category>, selected: Long?, onPick: (Category) -> Unit) {
    BoxWithConstraints(Modifier.fillMaxWidth()) {
        val perRow = if (maxWidth > 500.dp) 6 else 4
        val gap = 8.dp
        val w = (maxWidth - gap * (perRow - 1)) / perRow
        FlowRow(horizontalArrangement = Arrangement.spacedBy(gap), verticalArrangement = Arrangement.spacedBy(gap)) {
            for (c in items) {
                val on = c.id == selected
                Column(
                    Modifier.width(w).clip(RoundedCornerShape(16.dp))
                        .background(if (on) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceContainer)
                        .clickable { onPick(c) }.padding(vertical = 10.dp, horizontal = 4.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(Emoji.of(c.name) ?: Emoji.initial(c.name), fontSize = 24.sp)
                    Text(
                        c.name, style = MaterialTheme.typography.labelMedium, maxLines = 1, overflow = TextOverflow.Ellipsis,
                        fontWeight = if (on) FontWeight.Medium else FontWeight.Normal,
                        color = if (on) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSurface,
                    )
                }
            }
        }
    }
}

@Composable
private fun WalletRow(wallets: List<Pair<Long, String>>, selected: Long, onPick: (Long) -> Unit) {
    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        for ((id, name) in wallets) {
            FilterChip(
                selected = id == selected, onClick = { onPick(id) },
                label = { Text((Emoji.of(name)?.plus(" ") ?: "") + name) },
            )
        }
    }
}

@Composable
fun DayPicker(date: LocalDate, onPick: (LocalDate) -> Unit, onDismiss: () -> Unit) {
    val state = rememberDatePickerState(initialSelectedDateMillis = date.toEpochDay() * 86_400_000L)
    DatePickerDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            TextButton(onClick = { state.selectedDateMillis?.let { onPick(LocalDate.ofEpochDay(Math.floorDiv(it, 86_400_000L))) } ?: onDismiss() }) { Text("OK") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    ) { DatePicker(state = state) }
}

/** After an expense: say so once per level (80% = close, 100% = over) per cycle when a category reaches its monthly limit. */
suspend fun checkCategoryLimits(context: Context, repo: Repo) {
    val p = repo.prefs()
    if (!p.limitAlert) return
    val items = repo.limitedCategorySpend()
    if (items.isEmpty()) return
    val day = CycleMath.cycleFor(LocalDate.now(), p.cycleStart).start.toEpochDay()
    val r = LimitLevels.fresh(day, p.limitAlerted, items)
    if (r.fresh.isEmpty()) return
    repo.set("limitAlerted", r.state)
    val cats = repo.dao.categories().associateBy { it.id }
    for (f in r.fresh) {
        val c = cats[f.id] ?: continue
        val spent = items.firstOrNull { it.id == f.id }?.spent ?: continue
        Notifier.categoryLimit(context, c.id, c.name, spent, c.monthlyLimit, p.baseCurrency, p.lang, f.level)
    }
}

suspend fun checkOverBudget(context: Context, repo: Repo, prefs: Prefs) {
    runCatching { checkCategoryLimits(context, repo) }
    if (!prefs.budgetAlert) return
    val h = repo.home()
    val b = h.budget
    if (h.free >= 0 || b.budget <= 0) return
    val key = "overAlert"
    val today = h.today.toString()
    if (repo.dao.settings().firstOrNull { it.key == key }?.value == today) return
    repo.set(key, today)
    Notifier.overBudget(context, -h.free, prefs.baseCurrency, prefs.lang)
}

fun categoryLabel(categories: List<Category>, id: Long?): String {
    val c = categories.firstOrNull { it.id == id } ?: return "No category"
    val parent = c.parentId?.let { pid -> categories.firstOrNull { it.id == pid } }
    return if (parent != null) "${parent.name} · ${c.name}" else c.name
}
