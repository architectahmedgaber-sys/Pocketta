package app.pocketta.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import app.pocketta.ai.AiConfig
import app.pocketta.ai.AiMsg
import app.pocketta.ai.AiSession
import app.pocketta.ai.QUICK_AI_OFFLINE
import app.pocketta.ai.QuickAiHttpError
import app.pocketta.ai.QuickAiSink
import app.pocketta.ai.QuickAiStore
import app.pocketta.ai.Review
import app.pocketta.ai.WrongModelException
import app.pocketta.core.Nudges
import app.pocketta.core.QuickAi
import app.pocketta.data.Category
import app.pocketta.data.Prefs
import app.pocketta.data.Repo
import app.pocketta.i18n.Tr
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.format.DateTimeFormatter

private class Bubble(val role: String, val text: String)

/** A question waiting in Miqrish's box, put there by tapping a Miqrish notification. It is only typed in; the user sends it. */
object MiqrishLink {
    var prompt by mutableStateOf<String?>(null)
}

/** The cards of one set of money events, waiting for the user. [done] gets the cards as edited, or null when the user cancels. */
private class ReviewUi(val drafts: List<Draft>, val warnings: List<String?>, val done: CompletableDeferred<List<QuickAi.Proposal>?>)

/** A plain microphone, drawn from the standard Material shape. */
private val MicIcon: ImageVector = ImageVector.Builder("mic", 24.dp, 24.dp, 24f, 24f).addPath(
    pathData = PathParser().parsePathString(
        "M12,14c1.66,0 2.99,-1.34 2.99,-3L15,5c0,-1.66 -1.34,-3 -3,-3S9,3.34 9,5v6c0,1.66 1.34,3 3,3zM17.3,11c0,3 -2.54,5.1 -5.3,5.1S6.7,14 6.7,11L5,11c0,3.41 2.72,6.23 6,6.72L11,21h2v-3.28c3.28,-0.48 6,-3.3 6,-6.72h-1.7z"
    ).toNodes(),
    fill = SolidColor(Color.Black),
).build()

private val quickReplies = listOf(
    "How much did I spend today?", "What is coming up?", "How much is left this month?", "Can I afford a phone for 8000?", "Undo the last thing I saved",
)

private fun bubblesOf(history: List<AiMsg>): List<Bubble> = history.mapNotNull {
    when (it) {
        is AiMsg.User -> Bubble("me", it.text)
        is AiMsg.Assistant -> if (it.text.isNotBlank()) Bubble("ai", it.text) else null
        is AiMsg.Results -> null
    }
}

private fun usd(v: Double) = if (v < 0.01) String.format("%.5f", v) else String.format("%.3f", v)

/** This month's estimated cost, counted from the token numbers in each answer (cached tokens at their lower prices). */
private fun costLine(store: QuickAiStore): String =
    "هذا الشهر: حوالي $" + usd(store.monthCostUsd()) + " (" + store.monthRequests() + " طلب). تقدير على سعر $" +
        QuickAi.INPUT_USD_PER_MILLION + " لكل مليون توكن دخل و $" + QuickAi.OUTPUT_USD_PER_MILLION + " لكل مليون توكن خرج."

/** Miqrish: one assistant, one key, one box. Type or speak anything: it records (with cards you confirm), answers, changes, and asks when it is not sure. */
@Composable
fun AssistantScreen(repo: Repo, nav: Nav, prefs: Prefs, modifier: Modifier = Modifier) {
    val ctx = LocalContext.current
    val store = remember { QuickAiStore(ctx).also { it.importLegacy(ctx) } }
    val cfg = remember { AiConfig(ctx) }
    val sink = remember { QuickAiSink(repo) }
    val scope = rememberCoroutineScope()
    val bubbles = remember { mutableStateListOf<Bubble>().also { it.addAll(bubblesOf(cfg.chat())) } }
    var reviewUi by remember { mutableStateOf<ReviewUi?>(null) }
    var pending by remember { mutableStateOf<Pair<String, CompletableDeferred<Boolean>>?>(null) }
    var busy by remember { mutableStateOf(false) }
    var hasKey by remember { mutableStateOf(store.hasKey()) }
    var settings by remember { mutableStateOf(false) }
    var input by remember { mutableStateOf("") }
    var voiceNote by remember { mutableStateOf<String?>(null) }
    var smart by remember { mutableStateOf(false) }
    val linked = MiqrishLink.prompt
    LaunchedEffect(linked) { if (linked != null) { input = linked; MiqrishLink.prompt = null } }
    var chatId by remember { mutableStateOf(0) }
    var confirmNew by remember { mutableStateOf(false) }
    var cats by remember { mutableStateOf<List<Category>>(emptyList()) }
    var problems by remember { mutableStateOf<Map<Int, String?>>(emptyMap()) }
    val listState = rememberLazyListState()

    LaunchedEffect(Unit) { cats = repo.dao.categories().filter { !it.archived } }
    val review = reviewUi
    val snapshot = review?.drafts?.map { it.id to it.p }.orEmpty()
    LaunchedEffect(snapshot) { problems = snapshot.associate { (id, p) -> id to (QuickAi.validate(p) ?: sink.problem(p)) } }

    val session = remember(chatId) {
        AiSession(
            repo, cfg, store,
            review = { r ->
                val d = CompletableDeferred<List<QuickAi.Proposal>?>()
                var next = 1
                reviewUi = ReviewUi(r.items.map { Draft(next++, it) }, r.warnings, d)
                val out = d.await()
                reviewUi = null
                out
            },
            confirm = { what ->
                val d = CompletableDeferred<Boolean>()
                pending = what to d
                val ok = d.await()
                pending = null
                ok
            },
            show = { role, text -> bubbles.add(Bubble(role, text)) },
        ).also { it.restore(cfg.chat()) }
    }
    LaunchedEffect(bubbles.size, busy, reviewUi) { val n = bubbles.size + (if (reviewUi != null) 1 else 0); if (n > 0) listState.animateScrollToItem(n - 1) }

    val listen = rememberVoiceInput(prefs.lang, onText = { input = (input + " " + it).trim(); voiceNote = null }, onMessage = { voiceNote = it.ifBlank { null } }, allowOnline = cfg.googleVoice)

    fun send(text: String, photo: String? = null) {
        val msg = text.trim()
        if ((msg.isEmpty() && photo == null) || busy) return
        val deeper = smart
        input = ""; voiceNote = null; smart = false
        bubbles.add(Bubble("me", (if (photo != null) "🧾 " else "") + (if (deeper) "🧠 " else "") + msg.ifEmpty { "صورة فاتورة" }))
        busy = true
        scope.launch {
            try {
                session.send(msg, photo, deeper) { spentUsd ->
                    if (deeper || photo != null) bubbles.add(Bubble("cost", "تكلفة الرد ده حوالي $" + usd(spentUsd) + (if (deeper) " (تفكير أعمق)" else "")))
                }
            } catch (e: QuickAiHttpError) {
                bubbles.add(Bubble("error", e.friendly()))
            } catch (e: WrongModelException) {
                bubbles.add(Bubble("error", "الرد جه من موديل غير المتوقع فاتجاهلته. مفيش حاجة اتسجلت."))
            } catch (e: Exception) {
                bubbles.add(Bubble("error", QUICK_AI_OFFLINE))
            } finally {
                busy = false
                cfg.saveChat(session.history)
            }
        }
    }

    fun sendPhoto(uri: android.net.Uri?) {
        if (uri == null || busy) return
        scope.launch {
            val b64 = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) { app.pocketta.ai.ReceiptPhoto.encode(ctx, uri) }
            if (b64 == null) voiceNote = "مقدرتش أقرا الصورة. جرّب صورة تانية."
            else send(input, b64)
        }
    }
    var photoUri by remember { mutableStateOf<android.net.Uri?>(null) }
    val takePhoto = androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.TakePicture()) { ok -> if (ok) sendPhoto(photoUri) }
    val pickPhoto = androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.GetContent()) { sendPhoto(it) }
    fun startCamera() {
        val dir = java.io.File(ctx.cacheDir, "receipts").apply { mkdirs() }
        val f = java.io.File(dir, "m" + System.currentTimeMillis() + ".jpg")
        photoUri = androidx.core.content.FileProvider.getUriForFile(ctx, ctx.packageName + ".files", f)
        takePhoto.launch(photoUri!!)
    }

    Scaffold(modifier = modifier, contentWindowInsets = androidx.compose.foundation.layout.WindowInsets(0, 0, 0, 0), topBar = {
        TabBar("Miqrish") {
            if (hasKey && !settings && bubbles.isNotEmpty()) TextButton(onClick = { confirmNew = true }, enabled = !busy) { Text("＋ New chat") }
            if (hasKey) TextButton(onClick = { settings = !settings }) { Text(if (settings) "Chat" else "Settings") }
        }
    }) { pad ->
        Column(Modifier.padding(pad).fillMaxSize()) {
            if (!hasKey || settings) {
                MiqrishSettings(store, cfg, repo, prefs.weeklyAiOn, Modifier.weight(1f)) {
                    hasKey = store.hasKey()
                    if (!hasKey) settings = false
                    else if (bubbles.isEmpty()) settings = false
                }
            } else {
                Column(Modifier.weight(1f).fillMaxSize().imePadding()) {
                    LazyColumn(Modifier.weight(1f).fillMaxWidth(), state = listState, contentPadding = androidx.compose.foundation.layout.PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        if (bubbles.isEmpty()) item {
                            SectionCard {
                                Text("Hi, I'm Miqrish, your money assistant.", style = MaterialTheme.typography.titleMedium)
                                Gap(6)
                                Text("Write anything in your own words: record, ask or change. I ask when I am not sure, and nothing is saved until you confirm.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                        items(bubbles.toList()) { b -> BubbleView(b) }
                        if (review != null) item {
                            ReviewCards(review, problems, cats)
                        }
                        if (busy && review == null) item { CircularProgressIndicator(Modifier.padding(8.dp)) }
                    }
                    if (smart) Text("تفكير أعمق (سونيت) للرسالة الجاية بس. أغلى حوالي ١٥ مرة من الرد العادي.", Modifier.padding(horizontal = 16.dp), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.tertiary)
                    voiceNote?.let { Text(it, Modifier.padding(horizontal = 16.dp), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                    if (!busy && input.isBlank() && review == null) Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        for (q in quickReplies) OutlinedButton(onClick = { send(Tr.t(q, prefs.lang)) }) { Text(q, style = MaterialTheme.typography.bodySmall) }
                    }
                    Row(Modifier.fillMaxWidth().padding(12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        IconButton(onClick = { listen() }, enabled = !busy) { Icon(MicIcon, contentDescription = Tr.t("Speak", prefs.lang)) }
                        IconButton(onClick = { startCamera() }, enabled = !busy) { Text("📷") }
                        IconButton(onClick = { pickPhoto.launch("image/*") }, enabled = !busy) { Text("🖼") }
                        IconButton(onClick = { smart = !smart }, enabled = !busy) { Text(if (smart) "🧠" else "💡") }
                        OutlinedTextField(
                            value = input, onValueChange = { input = it }, modifier = Modifier.weight(1f), shape = FieldShape,
                            placeholder = { Text("Write to Miqrish") }, minLines = 1, maxLines = 5,
                            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                        )
                        Button(onClick = { send(input) }, enabled = input.isNotBlank() && !busy) { Text("Send") }
                    }
                }
            }
        }
    }

    if (confirmNew) {
        AlertDialog(
            onDismissRequest = { confirmNew = false },
            title = { Text("Start a new chat?") },
            text = { Text("This clears the current chat only. Your spending and what Miqrish learned about you stay saved.") },
            confirmButton = { TextButton(onClick = { bubbles.clear(); pending = null; reviewUi?.done?.complete(null); cfg.clearChat(); chatId++; confirmNew = false }) { Text("Yes, start new") } },
            dismissButton = { TextButton(onClick = { confirmNew = false }) { Text("No") } },
        )
    }

    pending?.let { (what, d) ->
        AlertDialog(
            onDismissRequest = { d.complete(false) },
            title = { Text("Save this?") },
            text = { Text(what) },
            confirmButton = { TextButton(onClick = { d.complete(true) }) { Text("Yes, save") } },
            dismissButton = { TextButton(onClick = { d.complete(false) }) { Text("No") } },
        )
    }
}

/** Editable cards for the money events Miqrish understood. "Confirm all" is the only thing that saves them. */
@Composable
private fun ReviewCards(r: ReviewUi, problems: Map<Int, String?>, cats: List<Category>) {
    val cards = remember(r) { mutableStateListOf<Draft>().also { it.addAll(r.drafts) } }
    var nextId by remember(r) { mutableStateOf((r.drafts.maxOfOrNull { it.id } ?: 0) + 1) }
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Label("Review and confirm")
        cards.forEach { d ->
            key(d.id) {
                ProposalCard(d.p, problems[d.id], r.warnings.getOrNull(r.drafts.indexOf(d)), cats, onChange = { d.p = it }, onDelete = { cards.remove(d) })
            }
        }
        OutlinedButton(onClick = { cards.add(Draft(nextId++, QuickAi.blankProposal(LocalDate.now()))) }) { Text("＋ Add one") }
        val ready = cards.isNotEmpty() && cards.all { problems[it.id] == null }
        Button(enabled = ready, modifier = Modifier.fillMaxWidth(), onClick = { r.done.complete(cards.map { it.p }) }) { Text(Tr.t("Confirm all", LocalLang.current) + " (" + cards.size + ")") }
        TextButton(onClick = { r.done.complete(null) }) { Text("Cancel") }
    }
}

@Composable
private fun BubbleView(b: Bubble) {
    val mine = b.role == "me"
    val bg = when (b.role) {
        "me" -> MaterialTheme.colorScheme.primary
        "done" -> MaterialTheme.colorScheme.tertiaryContainer
        "error" -> MaterialTheme.colorScheme.errorContainer
        "cost" -> Color.Transparent
        else -> MaterialTheme.colorScheme.surfaceContainer
    }
    val fg = when (b.role) {
        "me" -> MaterialTheme.colorScheme.onPrimary
        "done" -> MaterialTheme.colorScheme.onTertiaryContainer
        "error" -> MaterialTheme.colorScheme.onErrorContainer
        "cost" -> MaterialTheme.colorScheme.onSurfaceVariant
        else -> MaterialTheme.colorScheme.onSurface
    }
    Box(Modifier.fillMaxWidth(), contentAlignment = if (mine) Alignment.CenterEnd else Alignment.CenterStart) {
        Box(Modifier.clip(RoundedCornerShape(16.dp)).background(bg).padding(horizontal = 14.dp, vertical = 10.dp)) {
            Text((if (b.role == "done" && !b.text.startsWith("🧠")) "✓ " else "") + b.text, color = fg)
        }
    }
}

/** The key (one, encrypted), this month's cost, the Friday summary switch, and what Miqrish learned: each note can be edited, deleted or added by hand. */
@Composable
private fun MiqrishSettings(store: QuickAiStore, cfg: AiConfig, repo: Repo, weeklyOn: Boolean, modifier: Modifier, onKeyChanged: () -> Unit) {
    var weeklyState by remember { mutableStateOf(weeklyOn) }
    var notesVersion by remember { mutableStateOf(0) }
    var costVersion by remember { mutableStateOf(0) }
    var editing by remember { mutableStateOf<Int?>(null) }   // index of the note being edited, -1 = a new one
    val scope = rememberCoroutineScope()
    Column(modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        QuickAiSetup(store) { costVersion++; onKeyChanged() }
        if (store.hasKey()) {
            SectionCard {
                Label("Cost")
                Gap(6)
                Text(remember(costVersion) { costLine(store) }, style = MaterialTheme.typography.bodySmall)
                Gap(4)
                Text("الموديل العادي: " + QuickAi.MODEL + ". زرار 💡 بيستخدم " + QuickAi.SMART_MODEL + " للرسالة الجاية بس. مصدر الأسعار: " + QuickAi.PRICE_SOURCE, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            SectionCard {
                Label("Friday summary")
                Gap(6)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("Let Miqrish write my Friday summary (uses a little of your key's balance)", Modifier.weight(1f))
                    Switch(checked = weeklyState, onCheckedChange = { v -> weeklyState = v; scope.launch { repo.set("weeklyAiOn", v) } })
                }
            }
        }
        if (store.hasKey()) {
            SectionCard {
                Label("إشعارات مقرش (الساعة ٨ مساءً)")
                Gap(6)
                Text("بتتحسب جوه الموبايل من أرقامك. مفيش أي نداء للذكاء ومفيش تكلفة.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                var nv by remember { mutableStateOf(0) }
                for ((kind, label) in listOf(Nudges.NO_LOG to "لو مسجلتش حاجة النهارده", Nudges.BUDGET to "لو فلوس الشهر المرنة قربت تخلص", Nudges.UNUSUAL to "لو مصروف النهارده أعلى من العادة")) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(label, Modifier.weight(1f))
                        Switch(checked = remember(nv) { cfg.nudgeOn(kind) }, onCheckedChange = { cfg.setNudge(kind, it); nv++ })
                    }
                }
            }
            SectionCard {
                Label("الصوت")
                Gap(6)
                var gv by remember { mutableStateOf(cfg.googleVoice) }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("استخدم خدمة جوجل للصوت (أدق في العربي، والصوت بيروح لجوجل). لو قفلته بيستخدم الموبايل بس.", Modifier.weight(1f))
                    Switch(checked = gv, onCheckedChange = { gv = it; cfg.googleVoice = it })
                }
            }
        }
        SectionCard {
            Label("What Miqrish learned about you")
            Gap(6)
            val notes = remember(notesVersion) { cfg.notes() }
            if (notes.isEmpty()) Text("Nothing yet. When you correct it or tell it a habit, it remembers here.", color = MaterialTheme.colorScheme.onSurfaceVariant)
            notes.forEachIndexed { i, n ->
                Row(Modifier.fillMaxWidth().padding(vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(n.text, style = MaterialTheme.typography.bodyMedium)
                        if (n.epochDay > 0) Text(
                            LocalDate.ofEpochDay(n.epochDay).format(DateTimeFormatter.ofPattern("d MMM yyyy")),
                            style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    TextButton(onClick = { editing = i }) { Text("Edit") }
                    TextButton(onClick = { cfg.removeNote(i); notesVersion++ }) { Text("Delete") }
                }
            }
            Gap(6)
            OutlinedButton(onClick = { editing = -1 }) { Text("＋ Add a note") }
            if (notes.isNotEmpty()) TextButton(onClick = { cfg.clearNotes(); notesVersion++ }) { Text("Forget everything") }
        }
    }
    editing?.let { idx ->
        var text by remember(idx) { mutableStateOf(if (idx >= 0) cfg.notes().getOrNull(idx)?.text.orEmpty() else "") }
        AlertDialog(
            onDismissRequest = { editing = null },
            title = { Text(if (idx >= 0) "Edit note" else "Add a note") },
            text = { OutlinedTextField(value = text, onValueChange = { text = it }, shape = FieldShape, modifier = Modifier.fillMaxWidth(), placeholder = { Text("koshary = Food") }) },
            confirmButton = { TextButton(onClick = { if (idx >= 0) cfg.editNote(idx, text) else cfg.addNote(text); notesVersion++; editing = null }, enabled = text.isNotBlank()) { Text("Save") } },
            dismissButton = { TextButton(onClick = { editing = null }) { Text("Cancel") } },
        )
    }
}
