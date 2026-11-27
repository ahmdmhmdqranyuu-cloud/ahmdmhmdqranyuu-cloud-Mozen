package com.muslim.azan

import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.KeyEvent
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Mosque
import androidx.compose.material.icons.filled.NotificationsOff
import androidx.compose.material.icons.filled.OpenInNew
import androidx.compose.material3.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.muslim.azan.data.NativePreferences
import com.muslim.azan.service.VolumeKeyStopPolicy
import com.muslim.azan.theme.*
import com.muslim.azan.ui.components.MoazenWidgetCard

/**
 * Full-screen lock-screen Azan Alert Activity launched via fullScreenIntent on incoming Azan
 * so the user sees the prayer alert and can stop the Azan immediately even when locked.
 */
class AzanAlertActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT)
        )
        super.onCreate(savedInstanceState)
        configureLockScreenDisplay()

        val title = intent?.getStringExtra("title") ?: "حان الآن موعد الأذان"
        val body = intent?.getStringExtra("body") ?: "الله أكبر • حي على الصلاة، حي على الفلاح"
        val cityName = intent?.getStringExtra("cityName") ?: ""

        if (intent?.getBooleanExtra("autoStartAzanAudio", false) == true && !AzkarAudioService.isPlayingNow) {
            val svcIntent = Intent(this, AzkarAudioService::class.java).apply {
                putExtra("section", intent?.getStringExtra("section") ?: "prayer_azan")
                putExtra("prayerName", intent?.getStringExtra("prayerName") ?: "")
                putExtra("cityName", cityName)
                putExtra("title", title)
                putExtra("body", body)
                putExtra("audioTrackId", intent?.getStringExtra("audioTrackId") ?: "makkah")
                putExtra("volumePercent", intent?.getIntExtra("volumePercent", 100) ?: 100)
                putExtra("autoPlay", true)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(svcIntent)
            } else {
                startService(svcIntent)
            }
        }

        setContent {
            AlMoazenTheme {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                listOf(Color(0xFF042B1E), Color(0xFF053827), Color(0xFF064832))
                            )
                        )
                        .safeDrawingPadding()
                        .padding(24.dp),
                    contentAlignment = Alignment.Center
                ) {
                    MoazenWidgetCard(
                        cornerRadius = 28.dp,
                        borderColor = MoazenGold,
                        borderWidth = 1.5.dp,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(28.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(16.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(76.dp)
                                    .clip(CircleShape)
                                    .background(MoazenInkEmerald.copy(alpha = 0.12f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Mosque,
                                    contentDescription = null,
                                    tint = MoazenInkEmerald,
                                    modifier = Modifier.size(42.dp)
                                )
                            }

                            Text(
                                text = "تطبيق رفيق المسلم",
                                color = MoazenGoldDark,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold
                            )

                            Text(
                                text = title,
                                color = MoazenInkPrimary,
                                fontSize = 24.sp,
                                fontWeight = FontWeight.Bold,
                                textAlign = TextAlign.Center
                            )

                            Text(
                                text = body,
                                color = MoazenInkMuted,
                                fontSize = 15.sp,
                                lineHeight = 22.sp,
                                textAlign = TextAlign.Center
                            )

                            if (cityName.isNotEmpty()) {
                                Text(
                                    text = "حسب التوقيت المحلي لمدينة $cityName",
                                    color = MoazenInkEmerald,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }

                            Spacer(modifier = Modifier.height(8.dp))

                            Button(
                                onClick = {
                                    runCatching {
                                        if (AzkarAudioService.isPlayingNow) {
                                            val stopIntent = Intent(this@AzanAlertActivity, AzkarAudioService::class.java).apply {
                                                action = AzkarAudioService.ACTION_STOP_AUDIO
                                            }
                                            startService(stopIntent)
                                        }
                                    }
                                    finish()
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = MoazenInkEmerald),
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(52.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.NotificationsOff,
                                    contentDescription = null,
                                    tint = TextOnAccent,
                                    modifier = Modifier.size(20.dp)
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = "إيقاف الأذان وإغلاق التنبيه",
                                    color = TextOnAccent,
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }

                            OutlinedButton(
                                onClick = {
                                    val mainIntent = Intent(this@AzanAlertActivity, MainActivity::class.java).apply {
                                        flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
                                    }
                                    startActivity(mainIntent)
                                    finish()
                                },
                                border = BorderStroke(1.dp, MoazenCardBorder),
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(48.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.OpenInNew,
                                    contentDescription = null,
                                    tint = MoazenInkEmerald,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = "فتح تطبيق رفيق المسلم",
                                    color = MoazenInkEmerald,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    @Suppress("DEPRECATION")
    private fun configureLockScreenDisplay() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
                    WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
            )
        }
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        val prefs = NativePreferences(this)
        if (keyCode == KeyEvent.KEYCODE_VOLUME_DOWN &&
            VolumeKeyStopPolicy.shouldStopAzanOnVolumeDown(
                settingEnabled = prefs.volumeKeyStopsAzan,
                servicePlayingNow = AzkarAudioService.isPlayingNow,
                activeSection = AzkarAudioService.currentSection
            )
        ) {
            runCatching {
                if (AzkarAudioService.isPlayingNow) {
                    val stopIntent = Intent(this, AzkarAudioService::class.java).apply {
                        action = AzkarAudioService.ACTION_STOP_AUDIO
                    }
                    startService(stopIntent)
                }
            }
            finish()
            return true
        }
        return super.onKeyDown(keyCode, event)
    }
}
