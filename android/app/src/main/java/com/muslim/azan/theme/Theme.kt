package com.muslim.azan.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection

private val MuslimPlusColorScheme = darkColorScheme(
    primary = EmeraldMintGlow,
    onPrimary = EmeraldSanctuary,
    primaryContainer = EmeraldCardDark,
    onPrimaryContainer = GoldLight,
    secondary = GoldLight,
    onSecondary = EmeraldSanctuary,
    secondaryContainer = EmeraldCardMid,
    onSecondaryContainer = GoldLight,
    background = EmeraldSanctuary,
    onBackground = TextPrimary,
    surface = EmeraldCardDark,
    onSurface = TextPrimary,
    surfaceVariant = EmeraldSubSurface,
    onSurfaceVariant = TextSecondary,
    outline = CardBorder
)

@Composable
fun AlMoazenTheme(
    layoutDirection: LayoutDirection = LayoutDirection.Rtl,
    content: @Composable () -> Unit
) {
    CompositionLocalProvider(LocalLayoutDirection provides layoutDirection) {
        MaterialTheme(
            colorScheme = MuslimPlusColorScheme,
            content = content
        )
    }
}

