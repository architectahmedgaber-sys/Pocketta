package app.pocketta.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.foundation.text.KeyboardOptions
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import app.pocketta.data.Prefs
import app.pocketta.data.Repo
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import kotlinx.coroutines.launch

private val salaryDayFmt = DateTimeFormatter.ofPattern("MMM d")

/** Home card: when the next salary is expected and the "Salary arrived" button that starts the new month. Late: a gentle warning. */
@Composable
fun SalaryArrivedCard(repo: Repo, prefs: Prefs) {
    val version by repo.version.collectAsState()
    var watch by remember { mutableStateOf<Pair<LocalDate?, Int>?>(null) }
    var open by remember { mutableStateOf(false) }
    LaunchedEffect(version, prefs) { watch = repo.salaryWatch() }
    val w = watch ?: return
    val expected = w.first ?: return
    if (!prefs.onboarded || prefs.salary <= 0) return
    val late = w.second
    SectionCard(container = if (late > 0) MaterialTheme.colorScheme.tertiaryContainer else MaterialTheme.colorScheme.surfaceContainer) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Column(Modifier.weight(1f)) {
                if (late > 0) {
                    Text(if (late == 1) "Your salary is 1 day late" else "Your salary is $late days late", fontWeight = FontWeight.Medium)
                    Text("This month keeps going until you press the button.", style = MaterialTheme.typography.bodySmall)
                } else {
                    Text("Next salary expected", fontWeight = FontWeight.Medium)
                    Text(expected.format(salaryDayFmt), fontWeight = FontWeight.Medium)
                    Text("Press when it reaches you. A new month starts then.", style = MaterialTheme.typography.bodySmall)
                }
            }
            if (late > 0) Button(onClick = { open = true }) { Text("Salary arrived") }
            else FilledTonalButton(onClick = { open = true }) { Text("Salary arrived") }
        }
    }
    if (open) SalaryArrivedDialog(repo, prefs) { open = false }
}

/** The day it arrived (today or an earlier day) and the amount. Saves the salary and starts the new month on that day. */
@Composable
fun SalaryArrivedDialog(repo: Repo, prefs: Prefs, onClose: () -> Unit) {
    val scope = rememberCoroutineScope()
    val today = LocalDate.now()
    var day by remember { mutableStateOf(today) }
    var amount by remember { mutableStateOf(repo.salaryFor(prefs, today).takeIf { it > 0 }?.let { fmtInput(it) } ?: "") }
    var error by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text("Salary arrived") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("Spending before this day stays in the old month. From this day on it is the new month.", style = MaterialTheme.typography.bodySmall)
                DateField("The day it arrived", day, { if (it != null) day = it })
                OutlinedTextField(
                    value = amount, onValueChange = { amount = it }, label = { Text("Amount") }, singleLine = true,
                    suffix = { Text(prefs.baseCurrency) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), modifier = Modifier.fillMaxWidth(),
                )
                if (error.isNotEmpty()) Text(error, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
            }
        },
        confirmButton = {
            TextButton(onClick = {
                val v = parseNumber(amount)
                when {
                    v == null || v <= 0 -> error = "Type the salary amount"
                    day.isAfter(today) -> error = "The day can not be in the future"
                    else -> scope.launch {
                        if (repo.salaryArrived(day, v)) onClose() else error = "Pick a day after this month started"
                    }
                }
            }) { Text("Start the new month") }
        },
        dismissButton = { TextButton(onClick = onClose) { Text("Cancel") } },
    )
}

private fun fmtInput(v: Double): String = if (v == Math.floor(v)) v.toLong().toString() else v.toString()
