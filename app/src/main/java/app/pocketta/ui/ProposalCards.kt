package app.pocketta.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.TextButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import app.pocketta.core.QuickAi
import app.pocketta.data.Category
import app.pocketta.data.TxType

/** One card on the confirmation screen. Its fields change as the user edits; [id] keeps the card's field state when others are deleted. */
class Draft(val id: Int, p: QuickAi.Proposal) {
    var p by mutableStateOf(p)
}

val typeLabels = listOf(
    "expense" to "مصروف", "income" to "دخل", "loan_received" to "استلفت", "loan_given" to "سلّفت",
    "loan_repaid_given" to "سدّدت لـ", "loan_repaid_received" to "سدّد لي",
)

fun amountText(v: Double) = if (v == 0.0) "" else if (v % 1.0 == 0.0) v.toLong().toString() else v.toString()

/** Accepts Arabic-Indic digits and a comma or Arabic decimal mark. Anything unreadable becomes 0, which the card then flags. */
fun parseAmount(s: String): Double {
    val t = buildString { for (c in s.trim()) append(if (c in '٠'..'٩') ('0' + (c - '٠')) else if (c == '٫' || c == ',') '.' else c) }
    return t.toDoubleOrNull() ?: 0.0
}

/** One editable proposal: type, amount, category (for expense / income), person and due date (for loans), date. */
@Composable
fun ProposalCard(p: QuickAi.Proposal, problem: String?, warning: String?, cats: List<Category>, onChange: (QuickAi.Proposal) -> Unit, onDelete: () -> Unit) {
    var amountField by remember { mutableStateOf(amountText(p.amountEgp)) }
    var pickDate by remember { mutableStateOf(false) }
    var pickDue by remember { mutableStateOf(false) }
    val money = p.type == "expense" || p.type == "income"
    val loan = p.type == "loan_received" || p.type == "loan_given"
    SectionCard {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Dropdown(typeLabels.firstOrNull { it.first == p.type }?.second ?: p.type, typeLabels.map { it.second }) { i ->
                val t = typeLabels[i].first
                val isLoan = t == "loan_received" || t == "loan_given"
                onChange(p.copy(type = t, dueDate = if (isLoan) p.dueDate else null))
            }
            Box(Modifier.weight(1f))
            TextButton(onClick = onDelete) { Text("حذف") }
        }
        Gap(6)
        OutlinedTextField(
            value = amountField, onValueChange = { amountField = it; onChange(p.copy(amountEgp = parseAmount(it))) },
            label = { Text("المبلغ") }, singleLine = true, shape = FieldShape, modifier = Modifier.fillMaxWidth(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        )
        if (money) {
            Gap(6)
            val names = cats.filter { it.kind == (if (p.type == "income") TxType.INCOME else TxType.EXPENSE) }.map { it.name }
            Dropdown(p.category.ifBlank { "اختار تصنيف" }, names) { i -> onChange(p.copy(category = names[i])) }
        }
        if (!money) {
            Gap(6)
            OutlinedTextField(
                value = p.person.orEmpty(), onValueChange = { onChange(p.copy(person = it.ifBlank { null })) },
                label = { Text("الشخص") }, singleLine = true, shape = FieldShape, modifier = Modifier.fillMaxWidth(),
            )
        }
        Gap(6)
        OutlinedTextField(
            value = p.note, onValueChange = { onChange(p.copy(note = it)) },
            label = { Text("ملاحظة") }, singleLine = true, shape = FieldShape, modifier = Modifier.fillMaxWidth(),
        )
        if (p.type == "expense") {
            Gap(6)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                listOf("NEED" to "ضروري", "WANT" to "رفاهية").forEach { (v, l) ->
                    androidx.compose.material3.FilterChip(selected = p.need == v, onClick = { onChange(p.copy(need = if (p.need == v) "" else v)) }, label = { Text(l) })
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                androidx.compose.material3.Checkbox(checked = p.exceptional, onCheckedChange = { onChange(p.copy(exceptional = it)) })
                Text("استثنائي (مرة واحدة)")
            }
        }
        Gap(6)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedButton(onClick = { pickDate = true }) { Text("التاريخ: " + p.date) }
            if (loan) {
                OutlinedButton(onClick = { pickDue = true }) { Text(if (p.dueDate == null) "تاريخ السداد: —" else "السداد: " + p.dueDate) }
                if (p.dueDate != null) TextButton(onClick = { onChange(p.copy(dueDate = null)) }) { Text("مسح") }
            }
        }
        warning?.let { Gap(4); Text("⚠ " + it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.tertiary) }
        problem?.let { Gap(4); Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error) }
    }
    if (pickDate) DayPicker(p.date, { onChange(p.copy(date = it)); pickDate = false }, { pickDate = false })
    if (pickDue) DayPicker(p.dueDate ?: p.date, { onChange(p.copy(dueDate = it)); pickDue = false }, { pickDue = false })
}

/** A button that opens a menu of [items]; [onPick] gets the index tapped. */
@Composable
private fun Dropdown(current: String, items: List<String>, onPick: (Int) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box {
        OutlinedButton(onClick = { open = true }) { Text(current + " ▾") }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            items.forEachIndexed { i, label -> DropdownMenuItem(text = { Text(label) }, onClick = { open = false; onPick(i) }) }
        }
    }
}
