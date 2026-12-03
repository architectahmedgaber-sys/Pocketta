package app.pocketta.ui

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.addPathNodes
import androidx.compose.ui.unit.dp

/** One consistent set of thin line icons (24 grid, 1.8 stroke) for the bar and the lists. Emoji stay for categories only. */
object LineIcons {
    private fun make(name: String, path: String): ImageVector =
        ImageVector.Builder(name = name, defaultWidth = 24.dp, defaultHeight = 24.dp, viewportWidth = 24f, viewportHeight = 24f)
            .addPath(
                pathData = addPathNodes(path), stroke = SolidColor(Color.Black), strokeLineWidth = 1.8f,
                strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round,
            ).build()

    val Home = make("home", "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z")
    val Calendar = make("calendar", "M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4")
    val Checklist = make("checklist", "M9 6h11 M9 12h11 M9 18h11 M3.5 6l1.5 1.5L7 5 M3.5 12l1.5 1.5L7 11 M3.5 18l1.5 1.5L7 17")
    val Sparkle = make("sparkle", "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z M19 16v4 M17 18h4")
    val Grid = make("grid", "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z")
    val Plus = make("plus", "M12 5v14 M5 12h14")
    val Info = make("info", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 11v6 M12 7.5v.5")
    val Wallet = make("wallet", "M3 7a2 2 0 0 1 2-2h13v4 M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z M16 14.5h.5")
    val Tag = make("tag", "M3 12V4h8l10 10-8 8z M7.5 8v.5")
    val Target = make("target", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z")
    val Chart = make("chart", "M4 20V4 M4 20h16 M8 16v-5 M13 16V8 M18 16v-8")
    val Sliders = make("sliders", "M4 7h10 M18 7h2 M14 5v4 M4 17h2 M10 17h10 M6 15v4 M4 12h16")
    val Bell = make("bell", "M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z M10 21h4")
    val Cloud = make("cloud", "M7 18a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17 8.5a4.75 4.75 0 0 1 0 9.5z")
    val Search = make("search", "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M20 20l-4-4")
    val Scale = make("scale", "M12 4v16 M7 20h10 M5 7h14 M5 7l-3 7a3 3 0 0 0 6 0z M19 7l-3 7a3 3 0 0 0 6 0z")
    val Doc = make("doc", "M6 3h9l4 4v14H6z M14 3v5h5 M9 13h7 M9 17h7")
    val Coins = make("coins", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M9 9.5c0-1 1-1.5 3-1.5s3 .5 3 1.5-1 1.5-3 1.5-3 .5-3 1.5 1 1.5 3 1.5 3-.5 3-1.5")
    val Repeat = make("repeat", "M4 11V9a3 3 0 0 1 3-3h13 M17 3l3 3-3 3 M20 13v2a3 3 0 0 1-3 3H4 M7 21l-3-3 3-3")
    val Check = make("check", "M5 12.5l4.5 4.5L19 7.5")
}
