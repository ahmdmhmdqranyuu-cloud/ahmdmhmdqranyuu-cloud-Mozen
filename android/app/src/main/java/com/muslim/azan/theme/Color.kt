package com.muslim.azan.theme

import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

// Unified #00CC8A + Dark Sanctuary Islamic Emerald & Luxury Gold Identity
val EmeraldSanctuary = Color(0xFF042B1E)
val EmeraldMintGlow = Color(0xFF00CC8A)
val EmeraldMintBright = Color(0xFF3CE6AE)
val EmeraldCardDark = Color(0xFF064832)
val EmeraldCardMid = Color(0xFF075B40)
val EmeraldSubSurface = Color(0xFF053D2A)

val EmeraldDeep = Color(0xFF042B1E)
val EmeraldSurface = Color(0xFF064832)
val EmeraldSurfaceLight = Color(0xFF075B40)
val EmeraldPrimary = Color(0xFF00CC8A)
val EmeraldPrimaryDark = Color(0xFF087A50)

val GoldAccent = Color(0xFFC6A04A)
val GoldDark = Color(0xFFC6A04A)
val GoldLight = Color(0xFFDFC477)

val TextPrimary = Color(0xFFF8F5EA)
val TextSecondary = Color(0xFFCBEFE0)
val TextTertiary = Color(0xFFDFC477)
val TextOnAccent = Color(0xFF042B1E)

val CardBackground = Color(0xFF064832)
val CardBorder = Color(0xFFC6A04A)

val ErrorRed = Color(0xFFDFC477)
val SuccessGreen = Color(0xFF00CC8A)

// Background Sanctuary Deep Emerald Gradient (Home & All Screens)
val MuslimPlusCanvasTop = Color(0xFF042B1E)
val MuslimPlusCanvasMid = Color(0xFF053827)
val MuslimPlusCanvasBottom = Color(0xFF042B1E)

val MuslimPlusCanvasBrush: Brush
    get() = Brush.verticalGradient(
        colors = listOf(
            MuslimPlusCanvasTop,
            MuslimPlusCanvasMid,
            MuslimPlusCanvasBottom
        )
    )

// Dark Emerald Sanctuary Cards & Gold / #00CC8A Metallic Rim Surface Palette
val MoazenCardStart = Color(0xFF075B40)
val MoazenCardEnd = Color(0xFF053827)
val MoazenSubCardBg = Color(0xFF042B1E)
val MoazenCardBorder = Color(0xFFC6A04A)
val MoazenInkPrimary = Color(0xFFF8F5EA)
val MoazenInkEmerald = Color(0xFF00CC8A)
val MoazenInkMuted = Color(0xFFCBEFE0)
val MoazenGold = Color(0xFFC6A04A)
val MoazenGoldDark = Color(0xFFDFC477)
val MoazenGoldHighlight = Color(0xFFDFC477)
val MuslimPlusBadgeGreen = Color(0xFF042B1E)
val MuslimPlusPillEmerald = Color(0xFF00CC8A)

val RafeeqGoldBevelBrush: Brush
    get() = Brush.linearGradient(
        colors = listOf(
            Color(0xFFDFC477),
            Color(0xFF00CC8A),
            Color(0xFFC6A04A),
            Color(0xFFDFC477)
        )
    )
