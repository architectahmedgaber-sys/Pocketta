package app.pocketta.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import app.pocketta.R
import androidx.compose.ui.unit.dp
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import app.pocketta.i18n.Tr

// Design tokens of the new look: one deep green, one gold accent used sparingly, white cards with a hairline border.
// Muted text is a little darker than the mock-up's #7B827D so it stays at 4.5:1 or more on every surface.
private val LightFallback = lightColorScheme(
    primary = Color(0xFF1F5C48), onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFDCEBE3), onPrimaryContainer = Color(0xFF1F5C48),
    secondary = Color(0xFF1F5C48), onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFDCEBE3), onSecondaryContainer = Color(0xFF1F5C48),
    tertiary = Color(0xFF8F6A1C), tertiaryContainer = Color(0xFFF6EBD0), onTertiaryContainer = Color(0xFF5A4210),
    background = Color(0xFFF6F4EE), onBackground = Color(0xFF1B2420),
    surface = Color(0xFFF6F4EE), onSurface = Color(0xFF1B2420),
    surfaceVariant = Color(0xFFEFEBE0), onSurfaceVariant = Color(0xFF5B665F),
    surfaceContainer = Color(0xFFFFFFFF), surfaceContainerHigh = Color(0xFFFFFFFF), surfaceContainerHighest = Color(0xFFEFEBE0),
    outline = Color(0xFF7C867F), outlineVariant = Color(0xFFE3DECF),
    // Late is terracotta, not an alarm red.
    error = Color(0xFFA9442E), errorContainer = Color(0xFFF6DDD6), onErrorContainer = Color(0xFF6B2415),
)
private val DarkFallback = darkColorScheme(
    primary = Color(0xFF7FCBA8), onPrimary = Color(0xFF0B2A20),
    primaryContainer = Color(0xFF1E3A2F), onPrimaryContainer = Color(0xFFBFE6D3),
    secondary = Color(0xFF7FCBA8), onSecondary = Color(0xFF0B2A20),
    secondaryContainer = Color(0xFF1E3A2F), onSecondaryContainer = Color(0xFFBFE6D3),
    tertiary = Color(0xFFE3C27C), tertiaryContainer = Color(0xFF2A2314), onTertiaryContainer = Color(0xFFE3C27C),
    background = Color(0xFF0E1411), onBackground = Color(0xFFE9E6DB),
    surface = Color(0xFF0E1411), onSurface = Color(0xFFE9E6DB),
    surfaceVariant = Color(0xFF202B26), onSurfaceVariant = Color(0xFF9DAAA2),
    outline = Color(0xFF66746C), outlineVariant = Color(0xFF2A3731),
    surfaceContainer = Color(0xFF17201C), surfaceContainerHigh = Color(0xFF17201C), surfaceContainerHighest = Color(0xFF202B26),
    error = Color(0xFFEE9B87), errorContainer = Color(0xFF3A1F18), onErrorContainer = Color(0xFFF6DDD6),
)

private val Shapes24 = Shapes(
    extraSmall = RoundedCornerShape(8.dp), small = RoundedCornerShape(12.dp), medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(24.dp), extraLarge = RoundedCornerShape(28.dp),
)

@OptIn(androidx.compose.ui.text.ExperimentalTextApi::class)
/** Cairo (SIL Open Font License), bundled as a variable font: one file, every weight, Arabic and Latin. */
val CairoFamily = FontFamily(
    listOf(300, 400, 500, 600, 700).map { w ->
        Font(R.font.cairo, FontWeight(w), variationSettings = FontVariation.Settings(FontVariation.weight(w)))
    }
)

/** Lighter weights (300 for the hero number, 400 body, 500 emphasis) and tabular figures so numbers line up. */
private fun calmTypography(): Typography {
    val base = Typography()
    fun TextStyle.calm(w: FontWeight) = copy(fontFamily = CairoFamily, fontWeight = w, fontFeatureSettings = "tnum")
    return base.copy(
        displayLarge = base.displayLarge.calm(FontWeight.Light), displayMedium = base.displayMedium.calm(FontWeight.Light),
        displaySmall = base.displaySmall.calm(FontWeight.Light),
        headlineLarge = base.headlineLarge.calm(FontWeight.Normal), headlineMedium = base.headlineMedium.calm(FontWeight.Medium),
        headlineSmall = base.headlineSmall.calm(FontWeight.Medium),
        titleLarge = base.titleLarge.calm(FontWeight.Medium), titleMedium = base.titleMedium.calm(FontWeight.Medium),
        titleSmall = base.titleSmall.calm(FontWeight.Medium),
        bodyLarge = base.bodyLarge.calm(FontWeight.Normal), bodyMedium = base.bodyMedium.calm(FontWeight.Normal),
        bodySmall = base.bodySmall.calm(FontWeight.Normal),
        labelLarge = base.labelLarge.calm(FontWeight.Medium), labelMedium = base.labelMedium.calm(FontWeight.Normal),
        labelSmall = base.labelSmall.calm(FontWeight.Normal),
    )
}

/** True while the dark theme is showing (the phone's setting, or the choice made in Settings). */
val LocalDark = staticCompositionLocalOf { false }

val Warn @Composable get() = if (LocalDark.current) Color(0xFFF0C26B) else Color(0xFF8A5A08)
/** Soft chip fill, and the notice fill with its border. */
val NoticeBorder = Color(0xFFE6D3A6)
val GoldLight = Color(0xFFFFFFFF)
/** Cream text on the green hero card. */
val HeroText = Color(0xFFF1F6F2)
val HeroGradient @Composable get() = if (LocalDark.current) listOf(Color(0xFF1E3A2F), Color(0xFF16291F)) else listOf(Color(0xFF1F5C48), Color(0xFF1A4F3D))
/** The gold accent of the new look: hero number, progress bars, the add button. */
/** Money set apart (reserved, saved): gold, darker on light and lighter on dark so it always reads. */
val Reserved @Composable get() = if (LocalDark.current) Color(0xFFE3C27C) else Color(0xFF8F6A1C)
/** Blue for information and expectations. */
val InfoBlue @Composable get() = if (LocalDark.current) Color(0xFF9DBDEB) else Color(0xFF34557F)
val GoldAccent = Color(0xFF8F6A1C)
val Good @Composable get() = if (LocalDark.current) Color(0xFF7FCBA8) else Color(0xFF1F5C48)

/** The big Today card keeps its own strong colours in both themes, with white text on top. */
val HeroGreen = Color(0xFF1F6B4F)
val HeroAmber = Color(0xFF9A5B00)
val HeroRed = Color(0xFFA9442E)

@Composable
fun PockettaTheme(mode: String = "AUTO", lang: String = Tr.EN, content: @Composable () -> Unit) {
    val dark = when (mode) {
        "DARK" -> true
        "LIGHT" -> false
        else -> isSystemInDarkTheme()
    }
    // A fixed Pocketta look (green) instead of the wallpaper colours, so the app has its own identity.
    val scheme = if (dark) DarkFallback else LightFallback
    CompositionLocalProvider(
        LocalDark provides dark,
        LocalLang provides lang,
        LocalLayoutDirection provides if (lang == Tr.AR) LayoutDirection.Rtl else LayoutDirection.Ltr,
    ) {
        MaterialTheme(colorScheme = scheme, shapes = Shapes24, typography = calmTypography(), content = content)
    }
}
