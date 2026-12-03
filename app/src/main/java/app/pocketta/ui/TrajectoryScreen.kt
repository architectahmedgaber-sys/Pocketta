package app.pocketta.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.pocketta.core.Money
import app.pocketta.core.Trajectory
import app.pocketta.data.Prefs
import app.pocketta.data.Repo
import app.pocketta.data.TrajectoryView

/**
 * 1.35 "Spending path": everyday spending so far against the same point of earlier months, as a range
 * (spending comes in lumps, so one line would mislead). No limit and no daily number. With fewer than 3 full months it says so and shows no range.
 */
@Composable
fun TrajectoryScreen(repo: Repo, nav: Nav, prefs: Prefs) {
    val version by repo.version.collectAsState()
    var tv by remember { mutableStateOf<TrajectoryView?>(null) }
    LaunchedEffect(version) { tv = repo.trajectory() }
    var how by remember { mutableStateOf(false) }
    val cur = prefs.baseCurrency
    Scaffold(topBar = { BackBar("Spending path", { nav.back() }) }) { pad ->
        Column(
            Modifier.padding(pad).fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            val v = tv ?: return@Column
            val r = v.result
            SectionCard {
                Label("Everyday spending so far this month")
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Big(Money.short(r.spent) + " " + cur, size = 30)
                        Text("Day ${r.dayIndex} of ${v.cycleLength}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    when (r.position) {
                        Trajectory.Position.INSIDE -> Pill("Inside your usual range", Good)
                        Trajectory.Position.ABOVE -> Pill("Above your usual range", Warn)
                        Trajectory.Position.BELOW -> Pill("Below your usual range", Good)
                        null -> {}
                    }
                }
                if (r.now != null) {
                    Gap(4)
                    Text("The same point in earlier months:", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(Money.short(r.now!!.low) + " – " + Money.short(r.now!!.high) + " " + cur, fontWeight = FontWeight.Medium)
                }
                Gap(8)
                PathChart(v)
                Gap(4)
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    if (r.enough) Text("▮ Range of earlier months", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary.copy(alpha = 0.6f))
                    else if (r.lastCycle != null) Text("··· Last full month", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text("— This month", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                    if (v.pins.isNotEmpty()) Text("● Exceptional", style = MaterialTheme.typography.labelSmall, color = Warn)
                }
            }
            if (!r.enough) {
                SectionCard {
                    Text("The range is not ready yet", fontWeight = FontWeight.Medium)
                    Gap(4)
                    Text(
                        "A range needs at least ${r.needed} full months, so it is honest and not a guess from one month. A guess for the end of the month shows with it.",
                        style = MaterialTheme.typography.bodySmall,
                    )
                    Gap(8)
                    Progress((r.fullCycles.toFloat() / r.needed).coerceIn(0f, 1f))
                    Text("${r.fullCycles} of ${r.needed} full months", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    if (v.lastSamePoint != null) {
                        Gap(8)
                        Row {
                            Text("Last full month, same day", Modifier.weight(1f), style = MaterialTheme.typography.bodySmall)
                            Text(Money.short(v.lastSamePoint) + " " + cur, fontWeight = FontWeight.Medium)
                        }
                        Text("Only to compare, not a measure.", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                Text(
                    "Meanwhile, the guess for when your money lasts on Today works as before.",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            if (v.exceptional > 0.004) {
                SectionCard {
                    Row { Text("Exceptional this month", Modifier.weight(1f)); Text(Money.short(v.exceptional) + " " + cur, fontWeight = FontWeight.Medium, color = Warn) }
                    Text("It came off your balance, but it is left out of the usual path.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Gap(6)
                    Row { Text("Everything that left your balance", Modifier.weight(1f)); Text(Money.short(r.spent + v.exceptional) + " " + cur, fontWeight = FontWeight.Medium) }
                    Text("Everyday plus exceptional", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            if (r.enough && r.endTotal != null && r.further != null) {
                SectionCard(container = MaterialTheme.colorScheme.secondaryContainer) {
                    Label("Likely by the end of the month (a guess)")
                    Gap(4)
                    Row { Text("Everyday spending in total", Modifier.weight(1f)); Text(Money.short(r.endTotal!!.low) + " – " + Money.short(r.endTotal!!.high), fontWeight = FontWeight.Medium) }
                    Gap(4)
                    Row {
                        Column(Modifier.weight(1f)) {
                            Text("Left of your available money")
                            Text("If the rest of the month goes like earlier months", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Text(Money.short(v.left - r.further!!.high) + " – " + Money.short(v.left - r.further!!.low), fontWeight = FontWeight.Medium)
                    }
                }
            }
            Text(
                "Spending comes in lumps, so this is a range, not a line. It is information only: no limit, no daily number.",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            TextButton(onClick = { how = !how }) { Text(if (how) "Hide how it is worked out" else "How is this worked out?") }
            if (how) {
                SectionCard {
                    Text("Counted: everyday spending (food, transport and so on).", style = MaterialTheme.typography.bodySmall)
                    Gap(4)
                    Text("Not counted in the usual path (but still off your balance): exceptional spending, bills, instalments, circles, loans, piggy bank and transfers.", style = MaterialTheme.typography.bodySmall)
                    Gap(4)
                    Text("The range: for each day, the total spent by that day in every earlier full month. With fewer than 6 months it is the lowest to the highest; with 6 or more it is the middle 80%.", style = MaterialTheme.typography.bodySmall)
                    Gap(4)
                    Text("The guess for the end: what you have spent, plus what earlier months spent after this day.", style = MaterialTheme.typography.bodySmall)
                }
            }
        }
    }
}

@Composable
private fun PathChart(v: TrajectoryView) {
    val r = v.result
    val primary = MaterialTheme.colorScheme.primary
    val grey = MaterialTheme.colorScheme.onSurfaceVariant
    val amber = Warn
    val maxV = maxOf(
        1.0,
        (r.band?.maxOfOrNull { it.high } ?: 0.0),
        (r.lastCycle?.maxOrNull() ?: 0.0),
        (r.thisCycle.maxOrNull() ?: 0.0),
        (r.endTotal?.high ?: 0.0),
    ) * 1.08
    Canvas(Modifier.fillMaxWidth().height(170.dp)) {
        val w = size.width
        val h = size.height
        val span = (v.cycleLength - 1).coerceAtLeast(1)
        fun px(day: Int): Float = w * (day - 1) / span
        fun py(value: Double): Float = (h - (value / maxV * h)).toFloat()
        // Base line.
        drawLine(grey.copy(alpha = 0.25f), Offset(0f, h - 1f), Offset(w, h - 1f), strokeWidth = 2f)
        r.band?.let { band ->
            val p = Path()
            band.forEachIndexed { i, b -> if (i == 0) p.moveTo(px(1), py(b.high)) else p.lineTo(px(i + 1), py(b.high)) }
            for (i in band.indices.reversed()) p.lineTo(px(i + 1), py(band[i].low))
            p.close()
            drawPath(p, primary.copy(alpha = 0.18f))
        }
        r.lastCycle?.takeIf { r.band == null && it.isNotEmpty() }?.let { last ->
            val p = Path()
            last.forEachIndexed { i, y -> if (i == 0) p.moveTo(px(1), py(y)) else p.lineTo(px(i + 1), py(y)) }
            drawPath(p, grey.copy(alpha = 0.7f), style = Stroke(width = 4f, cap = StrokeCap.Round, pathEffect = PathEffect.dashPathEffect(floatArrayOf(4f, 12f))))
        }
        val mine = r.thisCycle
        if (mine.isNotEmpty()) {
            val p = Path()
            mine.forEachIndexed { i, y -> if (i == 0) p.moveTo(px(1), py(y)) else p.lineTo(px(i + 1), py(y)) }
            drawPath(p, primary, style = Stroke(width = 7f, cap = StrokeCap.Round))
            drawCircle(primary, 11f, Offset(px(mine.size), py(mine.last())))
        }
        for (d in v.pins) if (d in 1..mine.size) drawCircle(amber, 10f, Offset(px(d), py(mine[d - 1])))
    }
}
