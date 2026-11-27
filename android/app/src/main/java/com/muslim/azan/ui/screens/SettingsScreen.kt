package com.muslim.azan.ui.screens

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.MediaMetadataRetriever
import android.os.Build
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.annotation.DrawableRes
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import com.muslim.azan.AlarmScheduleTracker
import com.muslim.azan.AlarmScheduler
import com.muslim.azan.AzkarAudioService
import com.muslim.azan.BootReceiver
import com.muslim.azan.R
import com.muslim.azan.data.CountrySummary
import com.muslim.azan.data.GpsLocationResult
import com.muslim.azan.data.LocationPrecision
import com.muslim.azan.data.MediaFileManager
import com.muslim.azan.data.NativeDataManager
import com.muslim.azan.data.NativePreferences
import com.muslim.azan.data.PermissionMonitorNotifier
import com.muslim.azan.data.SystemPermissionHelper
import com.muslim.azan.model.CityLocation
import com.muslim.azan.service.NativeAudioPlayerManager
import com.muslim.azan.theme.*
import com.muslim.azan.ui.components.MoazenSubWidgetBox
import com.muslim.azan.ui.components.MoazenWidgetCard
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Locale

@Composable
fun SettingsScreen(
    prefs: NativePreferences,
    onBack: () -> Unit,
    onReopenOnboarding: (() -> Unit)? = null,
    onLanguageChanged: (String) -> Unit = {}
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val coroutineScope = rememberCoroutineScope()

    var expandedSection by remember { mutableStateOf<Int?>(null) }
    var permissionRefreshTick by remember { mutableIntStateOf(0) }
    var selectedLanguage by remember { mutableStateOf(prefs.language) }
    LaunchedEffect(prefs.language) {
        selectedLanguage = prefs.language
    }
    val isEnglish = selectedLanguage == "en"

    // Live audio test diagnostics state
    var isAudioTestingNow by remember { mutableStateOf(AzkarAudioService.isPlayingNow) }
    var activeAudioLabel by remember { mutableStateOf(AzkarAudioService.activeTrackLabel) }
    var audioTestWarning by remember { mutableStateOf(AzkarAudioService.lastAudioError) }
    var scheduleOutcomeState by remember { mutableStateOf(AlarmScheduleTracker.loadOutcome(context)) }
    var bgTestStatusState by remember { mutableStateOf(AlarmScheduleTracker.loadBackgroundTestStatus(context)) }
    var audioDiagState by remember { mutableStateOf(AlarmScheduleTracker.loadAudioDiagnostic(context)) }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                permissionRefreshTick++
                isAudioTestingNow = AzkarAudioService.isPlayingNow
                activeAudioLabel = AzkarAudioService.activeTrackLabel
                audioTestWarning = AzkarAudioService.lastAudioError
                scheduleOutcomeState = AlarmScheduleTracker.loadOutcome(context)
                bgTestStatusState = AlarmScheduleTracker.loadBackgroundTestStatus(context)
                audioDiagState = AlarmScheduleTracker.loadAudioDiagnostic(context)
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
        }
    }

    DisposableEffect(context) {
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(ctx: Context?, intent: Intent?) {
                when (intent?.action) {
                    AzkarAudioService.ACTION_AUDIO_STATE_CHANGED -> {
                        isAudioTestingNow = intent.getBooleanExtra("playing", false)
                        activeAudioLabel = intent.getStringExtra("label") ?: ""
                        audioTestWarning = intent.getStringExtra("error")
                        audioDiagState = AlarmScheduleTracker.loadAudioDiagnostic(context)
                    }
                    AlarmScheduleTracker.ACTION_BG_TEST_STATE_CHANGED -> {
                        val json = intent.getStringExtra("statusJson")
                        bgTestStatusState = AlarmScheduleTracker.BackgroundTestStatus.fromJson(json)
                            ?: AlarmScheduleTracker.loadBackgroundTestStatus(context)
                        scheduleOutcomeState = AlarmScheduleTracker.loadOutcome(context)
                        audioDiagState = AlarmScheduleTracker.loadAudioDiagnostic(context)
                    }
                }
            }
        }
        val filter = IntentFilter().apply {
            addAction(AzkarAudioService.ACTION_AUDIO_STATE_CHANGED)
            addAction(AlarmScheduleTracker.ACTION_BG_TEST_STATE_CHANGED)
        }
        ContextCompat.registerReceiver(
            context,
            receiver,
            filter,
            ContextCompat.RECEIVER_NOT_EXPORTED
        )
        onDispose {
            runCatching { context.unregisterReceiver(receiver) }
        }
    }

    // Reactive preference states
    var selectedCityName by remember { mutableStateOf(prefs.cityName) }
    var currentLat by remember { mutableDoubleStateOf(prefs.latitude) }
    var currentLng by remember { mutableDoubleStateOf(prefs.longitude) }
    var activeLocationSource by remember { mutableStateOf(prefs.activeLocationSource) }
    var activeLocationHierarchy by remember { mutableStateOf(prefs.activeLocationHierarchy) }
    var activeLocationPrecision by remember { mutableStateOf(prefs.activeLocationPrecision) }
    var activeLocationAccuracyMeters by remember { mutableIntStateOf(prefs.activeLocationAccuracyMeters) }

    var citySearchQuery by remember { mutableStateOf("") }
    var selectedCountryFilter by remember { mutableStateOf<String?>(null) }
    var selectedStateFilter by remember { mutableStateOf<String?>(null) }
    var showCountryDropdown by remember { mutableStateOf(false) }
    var showStateDropdown by remember { mutableStateOf(false) }
    var countryFilterQuery by remember { mutableStateOf("") }

    var isDetectingGps by remember { mutableStateOf(false) }
    var gpsStatusDetail by remember { mutableStateOf<String?>(null) }
    var gpsErrorText by remember { mutableStateOf<String?>(null) }
    var gpsDeviceDisabledError by remember { mutableStateOf(false) }
    var pendingGpsResult by remember { mutableStateOf<GpsLocationResult?>(null) }
    var savedGpsBackup by remember { mutableStateOf(prefs.getLastGpsResult()) }

    var worldCities by remember { mutableStateOf(NativeDataManager.defaultCities) }
    var onlineSearchResults by remember { mutableStateOf<List<CityLocation>>(emptyList()) }
    var isSearchingOnline by remember { mutableStateOf(false) }
    var onlineSearchError by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        worldCities = withContext(Dispatchers.IO) {
            NativeDataManager.getAllCitiesIncludingCached(context, prefs)
        }
    }

    var azanSoundEnabled by remember { mutableStateOf(prefs.azanSoundEnabled) }
    var prePrayerAlertEnabled by remember { mutableStateOf(prefs.prePrayerAlertEnabled) }
    var volumeKeyStopsAzan by remember { mutableStateOf(prefs.volumeKeyStopsAzan) }
    var selectedAzanVoice by remember { mutableStateOf(prefs.azanVoice) }
    var backgroundTestScheduledNote by remember { mutableStateOf<String?>(null) }

    // 7-Section Independent App Sound Controls + Calculation Method lock
    var selectedCalcMethod by remember { mutableStateOf(prefs.calculationMethod) }
    var calcMethodManuallyLocked by remember { mutableStateOf(prefs.calculationMethodManuallySet) }
    var fajrSoundEnabled by remember { mutableStateOf(prefs.fajrSoundEnabled) }
    var selectedFajrVoice by remember { mutableStateOf(prefs.fajrVoice) }
    var fajrVolumePercent by remember { mutableIntStateOf(prefs.fajrVolumePercent) }
    var regularAzanVolumePercent by remember { mutableIntStateOf(prefs.regularAzanVolumePercent) }
    var prePrayerMinutes by remember { mutableIntStateOf(prefs.prePrayerMinutes) }
    var prePrayerVolumePercent by remember { mutableIntStateOf(prefs.prePrayerVolumePercent) }
    var azkarSoundEnabled by remember { mutableStateOf(prefs.azkarSoundEnabled) }
    var tasbihClickSoundEnabled by remember { mutableStateOf(prefs.tasbihClickSoundEnabled) }
    var duaAudioEnabled by remember { mutableStateOf(prefs.duaAudioEnabled) }
    var tasbihDuaVolumePercent by remember { mutableIntStateOf(prefs.tasbihDuaVolumePercent) }
    var quranAudioEnabled by remember { mutableStateOf(prefs.quranAudioEnabled) }
    var quranVolumePercent by remember { mutableIntStateOf(prefs.quranVolumePercent) }
    var iqamaEnabled by remember { mutableStateOf(prefs.iqamaEnabled) }
    var selectedIqamaVoice by remember { mutableStateOf(prefs.iqamaVoice) }
    var otherAlertsVolumePercent by remember { mutableIntStateOf(prefs.otherAlertsVolumePercent) }

    var highLatitudeRule by remember { mutableStateOf(prefs.highLatitudeRule) }
    var manualLatText by remember { mutableStateOf(String.format(Locale.US, "%.4f", prefs.latitude)) }
    var manualLngText by remember { mutableStateOf(String.format(Locale.US, "%.4f", prefs.longitude)) }
    var manualLocationLabel by remember { mutableStateOf("") }
    var manualCoordError by remember { mutableStateOf<String?>(null) }

    var salawatEnabled by remember { mutableStateOf(prefs.salawatEnabled) }
    var salawatAutoAfterFajr by remember { mutableStateOf(prefs.salawatAutoAfterFajrIqama) }
    var salawatStartTime by remember { mutableStateOf(prefs.salawatTime) }
    var salawatEndTime by remember { mutableStateOf(prefs.salawatEndTime) }
    var salawatRepeatType by remember { mutableStateOf(prefs.salawatRepeatType) }
    var salawatRepeatUnit by remember { mutableStateOf(prefs.salawatRepeatUnit) }
    var salawatIntervalStr by remember { mutableStateOf(prefs.salawatRepeatInterval.toString()) }
    var salawatVolumePercent by remember { mutableIntStateOf(prefs.salawatVolumePercent) }
    var morningAzkarEnabled by remember { mutableStateOf(prefs.morningAzkarEnabled) }
    var eveningAzkarEnabled by remember { mutableStateOf(prefs.eveningAzkarEnabled) }
    var azkarVolumePercent by remember { mutableIntStateOf(prefs.azkarVolumePercent) }
    var musaharatiEnabled by remember { mutableStateOf(prefs.musaharatiEnabled) }
    var azkarPreviewCategory by remember { mutableStateOf<String?>(null) }

    var savedMusaharatiAudio by remember { mutableStateOf(prefs.musaharatiAudio) }
    var pendingMusaharatiAudio by remember { mutableStateOf(prefs.musaharatiAudio) }
    var musaharatiPreviewTrackId by remember { mutableStateOf<String?>(null) }
    var musaharatiDurations by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    val playerIsPlaying by NativeAudioPlayerManager.isPlaying.collectAsState()

    LaunchedEffect(expandedSection) {
        if (expandedSection == 7) {
            savedMusaharatiAudio = prefs.musaharatiAudio
            pendingMusaharatiAudio = prefs.musaharatiAudio
            if (musaharatiDurations.isEmpty()) {
                val loaded = withContext(Dispatchers.IO) {
                    val map = mutableMapOf<String, String>()
                    listOf("musaharati_1", "musaharati_2").forEach { trackId ->
                        val retriever = MediaMetadataRetriever()
                        try {
                            val afd = context.assets.openFd("audio/${trackId}.mp3")
                            retriever.setDataSource(afd.fileDescriptor, afd.startOffset, afd.length)
                            afd.close()
                            val durMs = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
                            if (durMs > 0L) {
                                val totalSec = (durMs / 1000L).toInt()
                                map[trackId] = String.format(Locale.US, "%02d:%02d", totalSec / 60, totalSec % 60)
                            }
                        } catch (_: Exception) {
                        } finally {
                            runCatching { retriever.release() }
                        }
                    }
                    map
                }
                if (loaded.isNotEmpty()) {
                    musaharatiDurations = loaded
                }
            }
        } else if (musaharatiPreviewTrackId != null) {
            NativeAudioPlayerManager.stop()
            musaharatiPreviewTrackId = null
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            if (musaharatiPreviewTrackId != null) {
                NativeAudioPlayerManager.stop()
                musaharatiPreviewTrackId = null
            }
        }
    }

    var showResetConfirmDialog by remember { mutableStateOf(false) }

    val permStatus = remember(expandedSection, permissionRefreshTick) {
        SystemPermissionHelper.checkPermissions(context)
    }

    fun launchAudioTest(
        trackId: String,
        label: String,
        section: String = "prayer_azan",
        volumePercent: Int = 100
    ) {
        val testIntent = Intent(context, AzkarAudioService::class.java).apply {
            putExtra("section", section)
            putExtra("prayerName", label)
            putExtra("title", "تجربة: $label")
            putExtra("cityName", selectedCityName)
            putExtra("audioTrackId", trackId)
            putExtra("volumePercent", volumePercent.coerceIn(0, 100))
            putExtra("autoPlay", true)
            putExtra("isTestAlarm", true)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(testIntent)
        } else {
            context.startService(testIntent)
        }
    }

    fun applyGpsResult(gps: GpsLocationResult) {
        val hierarchy = listOf(
            gps.country,
            gps.governorate,
            gps.city,
            gps.district,
            gps.neighborhood,
            gps.street
        ).filter { it.isNotBlank() }.distinct().joinToString(" • ")

        val sourceTag = if (gps.isSavedFallback) "saved_gps" else "gps"
        val precisionTag = if (gps.isPreciseLocation) LocationPrecision.PRECISE.code else LocationPrecision.APPROXIMATE.code
        prefs.setGpsLocation(
            nameAr = gps.cityName,
            lat = gps.latitude,
            lng = gps.longitude,
            timezoneId = gps.timezoneId,
            sourceTag = sourceTag,
            hierarchyText = hierarchy,
            precisionTag = precisionTag,
            accuracyMeters = gps.accuracyMeters,
            updatedAtMs = gps.detectedAtMs
        )
        prefs.suggestCalculationMethodIfNotManual(gps.calcMethod)
        selectedCalcMethod = prefs.calculationMethod
        calcMethodManuallyLocked = prefs.calculationMethodManuallySet

        selectedCityName = gps.cityName
        currentLat = gps.latitude
        currentLng = gps.longitude
        activeLocationSource = sourceTag
        activeLocationHierarchy = hierarchy
        activeLocationPrecision = precisionTag
        activeLocationAccuracyMeters = gps.accuracyMeters
        pendingGpsResult = null
        gpsErrorText = null
        gpsDeviceDisabledError = false

        val accStr = if (gps.accuracyMeters > 0) " • دقة ±${gps.accuracyMeters}م" else ""
        val prefix = if (gps.isSavedFallback) "تم اعتماد موقع محفوظ: " else "تم اعتماد الموقع الدقيق: "
        gpsStatusDetail = String.format(
            Locale.US,
            "%s%.4f, %.4f%s",
            prefix,
            gps.latitude,
            gps.longitude,
            accStr
        )
        coroutineScope.launch(Dispatchers.IO) {
            BootReceiver.recalculateAndScheduleAll(context.applicationContext)
        }
        Toast.makeText(
            context,
            "تم اعتماد (${gps.cityName}) وتحديث مواقيت الصلاة والقبلة",
            Toast.LENGTH_SHORT
        ).show()
    }

    fun runGpsDetection() {
        gpsErrorText = null
        gpsDeviceDisabledError = false
        if (!SystemPermissionHelper.isDeviceLocationEnabled(context)) {
            gpsDeviceDisabledError = true
            gpsErrorText = "خدمة الموقع (GPS) مغلقة في الهاتف. فعّل GPS ثم أعد المحاولة أو استخدم آخر موقع محفوظ."
            return
        }
        isDetectingGps = true
        gpsStatusDetail = null
        coroutineScope.launch {
            val result = SystemPermissionHelper.detectAndSaveGpsLocation(context, prefs, autoSave = false)
            isDetectingGps = false
            result.onSuccess { gps ->
                pendingGpsResult = gps
                savedGpsBackup = prefs.getLastGpsResult()
                gpsErrorText = null
                gpsDeviceDisabledError = false
            }.onFailure { err ->
                gpsErrorText = err.message ?: "تعذر التقاط إشارة GPS حاليًا"
                savedGpsBackup = prefs.getLastGpsResult()
            }
        }
    }

    val locationPermLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        permissionRefreshTick++
        val granted = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            grants[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        if (granted) {
            runGpsDetection()
        } else {
            gpsErrorText = "تم رفض إذن الموقع. يرجى السماح بصلاحية الموقع الدقيق أو اختيار مدينتك يدويًا."
            savedGpsBackup = prefs.getLastGpsResult()
        }
        PermissionMonitorNotifier.evaluateAndSyncNotifications(context.applicationContext, prefs.language)
    }

    val micPermLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        permissionRefreshTick++
        Toast.makeText(
            context,
            if (granted) "تم تفعيل إذن الميكروفون للتسميع الذكي" else "يرجى السماح بالميكروفون من إعدادات التطبيق",
            Toast.LENGTH_SHORT
        ).show()
    }

    fun toggleSection(index: Int) {
        expandedSection = if (expandedSection == index) null else index
    }

    BackHandler(
        enabled = azkarPreviewCategory != null ||
            showResetConfirmDialog ||
            showCountryDropdown ||
            showStateDropdown ||
            expandedSection != null
    ) {
        when {
            azkarPreviewCategory != null -> azkarPreviewCategory = null
            showResetConfirmDialog -> showResetConfirmDialog = false
            showCountryDropdown -> showCountryDropdown = false
            showStateDropdown -> showStateDropdown = false
            expandedSection != null -> {
                if (musaharatiPreviewTrackId != null) {
                    NativeAudioPlayerManager.stop()
                    musaharatiPreviewTrackId = null
                }
                expandedSection = null
            }
        }
    }

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val viewportMinHeight = maxHeight
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = viewportMinHeight)
            ) {
                Image(
                    painter = painterResource(id = R.drawable.bg_settings_fullscreen),
                    contentDescription = "خلفية الإعدادات",
                    contentScale = ContentScale.Crop,
                    alignment = Alignment.TopCenter,
                    modifier = Modifier.matchParentSize()
                )

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 6.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    val settingsPillTitle = remember(selectedLanguage) {
                        when (selectedLanguage) {
                            "en" -> "Settings"
                            "fr" -> "Paramètres"
                            "tr" -> "Ayarlar"
                            "ur" -> "ترتیبات"
                            "id" -> "Pengaturan"
                            "es" -> "Ajustes"
                            "ru" -> "Настройки"
                            else -> "الإعدادات"
                        }
                    }

                    val goldenLineSpacer = if (expandedSection == null) {
                        (viewportMinHeight * 0.155f - 74.dp).coerceIn(44.dp, 88.dp)
                    } else {
                        8.dp
                    }

                    // Unified Ivory-Cream Back Button + Centered Ivory-Gold Pill ("الإعدادات / Settings") aligned on the golden curved arc
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .statusBarsPadding()
                            .padding(horizontal = 12.dp, vertical = 3.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.Start,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            MoazenWidgetCard(
                                cornerRadius = 18.dp,
                                borderColor = MoazenCardBorder,
                                borderWidth = 1.dp,
                                elevation = 4.dp,
                                onClick = {
                                    if (expandedSection != null) {
                                        expandedSection = null
                                    } else {
                                        onBack()
                                    }
                                },
                                modifier = Modifier.size(34.dp)
                            ) {
                                Box(
                                    modifier = Modifier.fillMaxSize(),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = if (isEnglish) Icons.Default.ArrowBack else Icons.Default.ArrowForward,
                                        contentDescription = if (isEnglish) "Back" else "رجوع",
                                        tint = MoazenInkEmerald,
                                        modifier = Modifier.size(18.dp)
                                    )
                                }
                            }
                        }

                        Spacer(modifier = Modifier.height(goldenLineSpacer))

                        // Centered Ivory-Cream Pill with Gold Border & Subtle Islamic Ornament
                        BoxWithConstraints(
                            modifier = Modifier.padding(horizontal = 24.dp)
                        ) {
                            val density = LocalDensity.current
                            val pillWidthDp = (maxWidth).coerceIn(175.dp, 248.dp)
                            val adaptiveFontSp = remember(pillWidthDp, density.fontScale) {
                                (pillWidthDp.value / 10.6f).coerceIn(16f, 19.5f).sp
                            }
                            MoazenWidgetCard(
                                cornerRadius = 20.dp,
                                borderColor = MoazenCardBorder,
                                borderWidth = 1.5.dp,
                                elevation = 5.dp,
                                modifier = Modifier
                                    .width(pillWidthDp)
                                    .height(36.dp)
                            ) {
                                Box(
                                    modifier = Modifier.fillMaxSize(),
                                    contentAlignment = Alignment.Center
                                ) {
                                    @Suppress("DEPRECATION")
                                    Text(
                                        text = settingsPillTitle,
                                        color = MoazenInkEmerald,
                                        fontSize = adaptiveFontSp,
                                        fontWeight = FontWeight.Bold,
                                        textAlign = TextAlign.Center,
                                        maxLines = 1,
                                        softWrap = false,
                                        overflow = TextOverflow.Ellipsis,
                                        style = TextStyle(
                                            lineHeight = (adaptiveFontSp.value * 1.15f).sp,
                                            platformStyle = PlatformTextStyle(includeFontPadding = false)
                                        )
                                    )
                                }
                            }
                        }
                    }

                // Single-screen 10 stacked rows when no section is expanded + bottom breathing room for green mosque artwork
                if (expandedSection == null) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        Box(modifier = Modifier.padding(horizontal = 12.dp)) {
                            CompactSettingsOverviewGrid(
                                selectedCityName = selectedCityName,
                                selectedLanguage = selectedLanguage,
                                onSelectSection = { sectionIndex -> expandedSection = sectionIndex }
                            )
                        }
                        Spacer(modifier = Modifier.height(72.dp))
                    }
                } else {
                    MoazenWidgetCard(
                        cornerRadius = 14.dp,
                        borderColor = MoazenCardBorder,
                        borderWidth = 1.dp,
                        elevation = 3.dp,
                        onClick = {
                            if (musaharatiPreviewTrackId != null) {
                                NativeAudioPlayerManager.stop()
                                musaharatiPreviewTrackId = null
                            }
                            expandedSection = null
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                Icons.Default.GridView,
                                contentDescription = null,
                                tint = MoazenInkEmerald,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = if (isEnglish) "Back to All Settings" else "العودة لجميع أقسام الإعدادات",
                                color = MoazenInkEmerald,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }

        // Section 1: Profile & Stats
        if (expandedSection == 1) {
            SettingsCollapsibleCard(
                title = "1. الملف الشخصي والإحصائيات",
                icon = Icons.Default.Person,
                iconResId = R.drawable.ic_settings_profile,
                isExpanded = true,
                onToggle = { toggleSection(1) },
                modifier = Modifier.padding(horizontal = 14.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(text = "إجمالي التسبيحات المسجلة:", color = MoazenInkMuted, fontSize = 13.sp)
                        Text(text = "${prefs.totalTasbihCount} تسبيحة", color = MoazenInkEmerald, fontWeight = FontWeight.Bold)
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(text = "آخر سورة تمت قراءتها:", color = MoazenInkMuted, fontSize = 13.sp)
                        val s = NativeDataManager.surahs.find { it.number == prefs.lastReadSurah }
                        Text(text = "سورة ${s?.nameArabic ?: "الفاتحة"}", color = MoazenInkPrimary, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        // Section 2: Permissions & Overlay
        if (expandedSection == 2) {
            SettingsCollapsibleCard(
                title = "2. الأذونات وصلاحيات النظام",
                icon = Icons.Default.Security,
                iconResId = R.drawable.ic_settings_permissions,
                isExpanded = true,
                onToggle = { toggleSection(2) },
                modifier = Modifier.padding(horizontal = 14.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "لضمان تشغيل الأذان والأذكار والنافذة العائمة في الخلفية وعلى الشاشة المقفلة (Android 14-16):",
                        color = MoazenInkMuted,
                        fontSize = 12.sp
                    )

                    PermissionStatusLine("إذن الإشعارات:", permStatus.notificationsGranted)
                    PermissionStatusLine("إذن المنبهات الدقيقة:", permStatus.exactAlarmsGranted)
                    PermissionStatusLine("الظهور فوق التطبيقات:", permStatus.overlayGranted)
                    PermissionStatusLine(
                        "استثناء توفير البطارية:",
                        permStatus.batteryUnrestricted,
                        falseText = "مقيد (يُنصح بالاستثناء)",
                        falseColor = MoazenGoldDark
                    )
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                        PermissionStatusLine("الظهور على شاشة القفل:", permStatus.fullScreenIntentGranted)
                    }
                    PermissionStatusLine("إذن الميكروفون (شيخي):", permStatus.microphoneGranted)

                    if (onReopenOnboarding != null) {
                        Button(
                            onClick = onReopenOnboarding,
                            colors = ButtonDefaults.buttonColors(containerColor = MoazenGoldDark),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("فتح معالج الإعداد السريع لأول مرة", color = TextOnAccent, fontWeight = FontWeight.Bold)
                        }
                    }

                    if (!permStatus.microphoneGranted) {
                        Button(
                            onClick = { micPermLauncher.launch(Manifest.permission.RECORD_AUDIO) },
                            colors = ButtonDefaults.buttonColors(containerColor = MoazenInkEmerald.copy(alpha = 0.1f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("تفعيل إذن الميكروفون للتسميع", color = MoazenInkEmerald, fontWeight = FontWeight.Bold)
                        }
                    }

                    Button(
                        onClick = { SystemPermissionHelper.openNotificationSettings(context) },
                        colors = ButtonDefaults.buttonColors(containerColor = MoazenInkEmerald.copy(alpha = 0.08f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("إعدادات إشعارات التطبيق", color = MoazenInkPrimary, fontWeight = FontWeight.Medium)
                    }

                    Button(
                        onClick = { SystemPermissionHelper.openExactAlarmSettings(context) },
                        colors = ButtonDefaults.buttonColors(containerColor = MoazenInkEmerald.copy(alpha = 0.08f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("إذن التنبيهات الدقيقة (Exact Alarms)", color = MoazenInkPrimary, fontWeight = FontWeight.Medium)
                    }

                    Button(
                        onClick = { SystemPermissionHelper.openOverlaySettings(context) },
                        colors = ButtonDefaults.buttonColors(containerColor = MoazenInkEmerald.copy(alpha = 0.08f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("إذن الظهور فوق التطبيقات الأخرى (Overlay)", color = MoazenInkPrimary, fontWeight = FontWeight.Medium)
                    }

                    Button(
                        onClick = { SystemPermissionHelper.openBatteryOptimizationSettings(context) },
                        colors = ButtonDefaults.buttonColors(containerColor = MoazenInkEmerald.copy(alpha = 0.08f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("تحسين استهلاك البطارية (عدم إيقاف التطبيق)", color = MoazenInkPrimary, fontWeight = FontWeight.Medium)
                    }

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                        Button(
                            onClick = { SystemPermissionHelper.openFullScreenIntentSettings(context) },
                            colors = ButtonDefaults.buttonColors(containerColor = MoazenInkEmerald.copy(alpha = 0.08f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("إذن الظهور على شاشة القفل (Full Screen Intent)", color = MoazenInkPrimary, fontWeight = FontWeight.Medium)
                        }
                    }

                    Button(
                        onClick = {
                            if (!SystemPermissionHelper.checkPermissions(context).overlayGranted) {
                                Toast.makeText(
                                    context,
                                    "يرجى تفعيل إذن «الظهور فوق التطبيقات الأخرى» أولًا",
                                    Toast.LENGTH_LONG
                                ).show()
                                SystemPermissionHelper.openOverlaySettings(context)
                            } else {
                                val overlayIntent = Intent(context, AzkarAudioService::class.java).apply {
                                    action = AzkarAudioService.ACTION_SHOW_OVERLAY_TEST
                                    putExtra("title", "تجربة نافذة الأذان العائمة")
                                    putExtra("body", "تظهر هذه النافذة فوق أي تطبيق مفتوح عند دخول وقت الأذان في $selectedCityName")
                                }
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                    context.startForegroundService(overlayIntent)
                                } else {
                                    context.startService(overlayIntent)
                                }
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = MoazenInkEmerald),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Default.Layers, contentDescription = null, tint = TextOnAccent, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("تجربة النافذة العائمة فوق التطبيقات", color = TextOnAccent, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        // Section 3: Location, Smart GPS Confirmation & Global Countries/Regions/Cities DB + Online OSM
        if (expandedSection == 3) {
            SettingsCollapsibleCard(
                title = "3. تحديد الموقع ومدن العالم",
                icon = Icons.Default.LocationOn,
                iconResId = R.drawable.ic_settings_location,
                isExpanded = true,
                onToggle = { toggleSection(3) },
                modifier = Modifier.padding(horizontal = 14.dp)
            ) {
                val countries = remember(worldCities) {
                    NativeDataManager.getCountries(context, prefs)
                }
                val filteredCountries = remember(countries, countryFilterQuery) {
                    val nq = NativeDataManager.normalizeArabic(countryFilterQuery)
                    if (nq.isEmpty()) countries else countries.filter {
                        NativeDataManager.normalizeArabic(it.countryAr).contains(nq) ||
                            NativeDataManager.normalizeArabic(it.countryEn).contains(nq)
                    }
                }
                val statesForSelectedCountry = remember(worldCities, selectedCountryFilter) {
                    selectedCountryFilter?.let {
                        NativeDataManager.getStatesForCountry(context, prefs, it)
                    } ?: emptyList()
                }
                val filteredCities = remember(
                    worldCities,
                    citySearchQuery,
                    selectedCountryFilter,
                    selectedStateFilter
                ) {
                    NativeDataManager.searchCities(
                        context = context,
                        prefs = prefs,
                        query = citySearchQuery,
                        countryFilter = selectedCountryFilter,
                        stateFilter = selectedStateFilter,
                        limit = 80
                    )
                }
                val selectedCountrySummary = remember(countries, selectedCountryFilter) {
                    countries.find { it.countryAr == selectedCountryFilter }
                }

                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    // Active Location Strip
                    MoazenSubWidgetBox(
                        cornerRadius = 12.dp,
                        borderColor = MoazenGold.copy(alpha = 0.55f),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "الموقع النشط حاليًا",
                                    color = MoazenInkMuted,
                                    fontSize = 11.sp
                                )
                                Surface(
                                    shape = RoundedCornerShape(6.dp),
                                    color = MoazenInkEmerald.copy(alpha = 0.1f)
                                ) {
                                    val accBadge = if (activeLocationAccuracyMeters > 0) " • ±${activeLocationAccuracyMeters}م" else ""
                                    val sourceBadge = when {
                                        activeLocationSource == "gps" && activeLocationPrecision == LocationPrecision.PRECISE.code -> "GPS دقيق$accBadge"
                                        activeLocationSource == "gps" -> "موقع تقريبي$accBadge"
                                        activeLocationSource == "saved_gps" -> "موقع محفوظ$accBadge"
                                        activeLocationSource == "online" -> "بحث عالمي"
                                        else -> "اختيار يدوي"
                                    }
                                    Text(
                                        text = sourceBadge,
                                        color = MoazenInkEmerald,
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                                    )
                                }
                            }
                            Text(
                                text = selectedCityName,
                                color = MoazenInkPrimary,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold
                            )
                            if (activeLocationHierarchy.isNotBlank()) {
                                Text(
                                    text = activeLocationHierarchy,
                                    color = MoazenInkMuted,
                                    fontSize = 11.sp
                                )
                            }
                            Text(
                                text = String.format(Locale.US, "الإحداثيات: %.4f°, %.4f°", currentLat, currentLng),
                                color = MoazenInkMuted,
                                fontSize = 11.sp
                            )
                        }
                    }

                    // Calculation Method Selector with Manual Lock (10 Supported Methods)
                    MoazenSubWidgetBox(
                        cornerRadius = 12.dp,
                        borderColor = MoazenGold.copy(alpha = 0.65f),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(10.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = if (isEnglish) "Calculation Method" else "طريقة حساب المواقيت الفلكية:",
                                    color = MoazenInkEmerald,
                                    fontSize = 12.5.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                Surface(
                                    shape = RoundedCornerShape(6.dp),
                                    color = if (calcMethodManuallyLocked) MoazenInkEmerald.copy(alpha = 0.12f) else MoazenGold.copy(alpha = 0.22f)
                                ) {
                                    Text(
                                        text = if (calcMethodManuallyLocked) {
                                            if (isEnglish) "Manual Lock" else "مثبّت يدويًا"
                                        } else {
                                            if (isEnglish) "Auto Suggested" else "مقترح تلقائيًا"
                                        },
                                        color = if (calcMethodManuallyLocked) MoazenInkEmerald else MoazenGoldDark,
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                                    )
                                }
                            }
                            val calcMethods = listOf(
                                "egypt" to if (isEnglish) "Egyptian General Authority" else "الهيئة المصرية العامة للمساحة",
                                "umm_al_qura" to if (isEnglish) "Umm Al-Qura University, Makkah" else "تقويم أم القرى - مكة المكرمة",
                                "mwl" to if (isEnglish) "Muslim World League" else "رابطة العالم الإسلامي",
                                "dubai" to if (isEnglish) "UAE Awqaf / Gulf Region" else "الشؤون الإسلامية والأوقاف (الإمارات)",
                                "uoif" to if (isEnglish) "UOIF France (12°/12°)" else "اتحاد المنظمات الإسلامية في فرنسا",
                                "karachi" to if (isEnglish) "Univ. of Islamic Sciences, Karachi" else "جامعة العلوم الإسلامية بكراتشي",
                                "isna" to if (isEnglish) "ISNA North America" else "الجمعية الإسلامية لأمريكا الشمالية",
                                "kuwait" to if (isEnglish) "Kuwait Ministry of Awqaf" else "وزارة الأوقاف - الكويت",
                                "qatar" to if (isEnglish) "Qatar Calendar" else "التقويم القطري",
                                "diyanet" to if (isEnglish) "Diyanet Turkey" else "رئاسة الشؤون الدينية التركية"
                            )
                            calcMethods.chunked(2).forEach { pair ->
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    pair.forEach { (key, label) ->
                                        val isSel = selectedCalcMethod == key
                                        Surface(
                                            shape = RoundedCornerShape(9.dp),
                                            color = if (isSel) MuslimPlusPillEmerald else EmeraldSanctuary.copy(alpha = 0.85f),
                                            border = BorderStroke(1.dp, if (isSel) MoazenGold else MoazenCardBorder),
                                            modifier = Modifier
                                                .weight(1f)
                                                .defaultMinSize(minHeight = 44.dp)
                                                .clip(RoundedCornerShape(9.dp))
                                                .clickable {
                                                    selectedCalcMethod = key
                                                    calcMethodManuallyLocked = true
                                                    prefs.setCalculationMethodManually(key)
                                                    coroutineScope.launch(Dispatchers.IO) {
                                                        BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                                    }
                                                }
                                        ) {
                                            Box(
                                                contentAlignment = Alignment.Center,
                                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 6.dp)
                                            ) {
                                                Text(
                                                    text = label,
                                                    color = if (isSel) TextOnAccent else MoazenInkPrimary,
                                                    fontSize = 10.5.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    textAlign = TextAlign.Center,
                                                    maxLines = 2,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                            if (calcMethodManuallyLocked) {
                                TextButton(
                                    onClick = {
                                        prefs.calculationMethodManuallySet = false
                                        calcMethodManuallyLocked = false
                                        Toast.makeText(
                                            context,
                                            if (isEnglish) "Auto-suggestion enabled for future city changes" else "تم تفعيل الاقتراح التلقائي عند تغيير المدينة",
                                            Toast.LENGTH_SHORT
                                        ).show()
                                    },
                                    contentPadding = PaddingValues(horizontal = 4.dp, vertical = 2.dp)
                                ) {
                                    Text(
                                        text = if (isEnglish) "Unlock & follow city suggestion next time" else "إلغاء التثبيت اليدوي واتباع اقتراح المدينة عند التغيير",
                                        color = MoazenInkEmerald,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                        }
                    }

                    // High Latitude Rule & Manual Global Coordinates Box
                    MoazenSubWidgetBox(
                        cornerRadius = 12.dp,
                        borderColor = MoazenCardBorder,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(10.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                text = "قاعدة خطوط العرض العليا (للمدن الشمالية والجنوبية):",
                                color = MoazenInkEmerald,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold
                            )
                            val highLatOptions = listOf(
                                "angle_based" to "زاوية فلكية (موصى به)",
                                "one_seventh" to "سُبع الليل",
                                "middle_of_night" to "منتصف الليل",
                                "safe_latitude" to "خط آمن 48.5°"
                            )
                            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                highLatOptions.chunked(2).forEach { rowItems ->
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        rowItems.forEach { (ruleKey, ruleLabel) ->
                                            val sel = highLatitudeRule == ruleKey
                                            Surface(
                                                shape = RoundedCornerShape(9.dp),
                                                color = if (sel) MuslimPlusPillEmerald else EmeraldSanctuary.copy(alpha = 0.85f),
                                                border = BorderStroke(1.dp, if (sel) MoazenGold else MoazenCardBorder),
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .clip(RoundedCornerShape(9.dp))
                                                    .clickable {
                                                        highLatitudeRule = ruleKey
                                                        prefs.highLatitudeRule = ruleKey
                                                        coroutineScope.launch(Dispatchers.IO) {
                                                            BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                                        }
                                                    }
                                            ) {
                                                Text(
                                                    text = ruleLabel,
                                                    color = if (sel) TextOnAccent else MoazenInkPrimary,
                                                    fontSize = 11.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    textAlign = TextAlign.Center,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis,
                                                    modifier = Modifier.padding(vertical = 7.dp, horizontal = 4.dp)
                                                )
                                            }
                                        }
                                    }
                                }
                            }

                            HorizontalDivider(color = MoazenCardBorder, thickness = 1.dp)

                            Text(
                                text = "إدخال الإحداثيات يدويًا (لأي نقطة في العالم):",
                                color = MoazenInkEmerald,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                OutlinedTextField(
                                    value = manualLatText,
                                    onValueChange = {
                                        manualLatText = it
                                        manualCoordError = null
                                    },
                                    label = { Text("خط العرض (-90..90)", fontSize = 10.sp) },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Text),
                                    modifier = Modifier.weight(1f)
                                )
                                OutlinedTextField(
                                    value = manualLngText,
                                    onValueChange = {
                                        manualLngText = it
                                        manualCoordError = null
                                    },
                                    label = { Text("خط الطول (-180..180)", fontSize = 10.sp) },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Text),
                                    modifier = Modifier.weight(1f)
                                )
                            }
                            OutlinedTextField(
                                value = manualLocationLabel,
                                onValueChange = { manualLocationLabel = it },
                                label = { Text("اسم الموقع الاختياري (مثال: أوسلو - النرويج)", fontSize = 11.sp) },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            if (manualCoordError != null) {
                                Text(
                                    text = manualCoordError ?: "",
                                    color = ErrorRed,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                            OutlinedButton(
                                onClick = {
                                    val parsedLat = manualLatText.trim().replace(',', '.').toDoubleOrNull()
                                    val parsedLng = manualLngText.trim().replace(',', '.').toDoubleOrNull()
                                    if (parsedLat == null || parsedLng == null || parsedLat < -90.0 || parsedLat > 90.0 || parsedLng < -180.0 || parsedLng > 180.0) {
                                        manualCoordError = "يرجى إدخال إحداثيات صحيحة (العرض بين -90 و 90، والطول بين -180 و 180)"
                                        return@OutlinedButton
                                    }
                                    val customName = manualLocationLabel.trim().ifBlank {
                                        String.format(Locale.US, "موقع مخصص (%.2f°, %.2f°)", parsedLat, parsedLng)
                                    }
                                    prefs.cityName = customName
                                    prefs.latitude = parsedLat
                                    prefs.longitude = parsedLng
                                    prefs.cityTimezoneId = ""
                                    prefs.activeLocationSource = "manual"
                                    prefs.activeLocationHierarchy = String.format(Locale.US, "إحداثيات يدوية: %.4f°, %.4f°", parsedLat, parsedLng)
                                    selectedCityName = customName
                                    currentLat = parsedLat
                                    currentLng = parsedLng
                                    activeLocationSource = "manual"
                                    activeLocationHierarchy = prefs.activeLocationHierarchy
                                    manualCoordError = null
                                    coroutineScope.launch(Dispatchers.IO) {
                                        BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                    }
                                    Toast.makeText(context, "تم حفظ الإحداثيات وحساب المواقيت بنجاح", Toast.LENGTH_SHORT).show()
                                },
                                border = BorderStroke(1.dp, MoazenInkEmerald),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(Icons.Default.MyLocation, contentDescription = null, tint = MoazenInkEmerald, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("تطبيق الإحداثيات وحساب المواقيت", color = MoazenInkEmerald, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }

                    if (gpsStatusDetail != null) {
                        Text(
                            text = gpsStatusDetail ?: "",
                            color = MoazenInkEmerald,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }

                    // Primary GPS Detection Button
                    Button(
                        onClick = {
                            if (SystemPermissionHelper.checkPermissions(context).locationGranted) {
                                runGpsDetection()
                            } else {
                                locationPermLauncher.launch(
                                    arrayOf(
                                        Manifest.permission.ACCESS_FINE_LOCATION,
                                        Manifest.permission.ACCESS_COARSE_LOCATION
                                    )
                                )
                            }
                        },
                        enabled = !isDetectingGps,
                        colors = ButtonDefaults.buttonColors(containerColor = MoazenInkEmerald),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        if (isDetectingGps) {
                            CircularProgressIndicator(
                                color = TextOnAccent,
                                strokeWidth = 2.dp,
                                modifier = Modifier.size(18.dp)
                            )
                        } else {
                            Icon(Icons.Default.MyLocation, contentDescription = null, tint = TextOnAccent, modifier = Modifier.size(18.dp))
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (isDetectingGps) "جاري تحديد موقعك الدقيق عبر GPS..." else "تحديد موقعي التلقائي الدقيق (GPS)",
                            color = TextOnAccent,
                            fontWeight = FontWeight.Bold
                        )
                    }

                    // Pending GPS Confirmation Panel (displays Country, Governorate, City, District, Neighborhood, Street, Coords, Accuracy)
                    pendingGpsResult?.let { pending ->
                        MoazenSubWidgetBox(
                            cornerRadius = 12.dp,
                            borderColor = if (pending.isSavedFallback) MoazenGold else MoazenInkEmerald,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = if (pending.isSavedFallback) "استعادة آخر موقع محفوظ" else "تم التقاط موقعك الدقيق بنجاح",
                                        color = if (pending.isSavedFallback) MoazenGoldDark else MoazenInkEmerald,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                    if (pending.isSavedFallback) {
                                        Surface(
                                            shape = RoundedCornerShape(6.dp),
                                            color = MoazenGold.copy(alpha = 0.2f)
                                        ) {
                                            Text(
                                                text = "موقع محفوظ",
                                                color = MoazenGoldDark,
                                                fontSize = 10.sp,
                                                fontWeight = FontWeight.Bold,
                                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                                            )
                                        }
                                    }
                                }

                                if (pending.country.isNotBlank()) {
                                    LocationDetailRow("الدولة:", pending.country)
                                }
                                if (pending.governorate.isNotBlank()) {
                                    LocationDetailRow("المحافظة / الولاية:", pending.governorate)
                                }
                                if (pending.city.isNotBlank()) {
                                    LocationDetailRow("المدينة:", pending.city)
                                }
                                if (pending.district.isNotBlank()) {
                                    LocationDetailRow("المنطقة / المركز:", pending.district)
                                }
                                if (pending.neighborhood.isNotBlank()) {
                                    LocationDetailRow("الحي:", pending.neighborhood)
                                }
                                if (pending.street.isNotBlank()) {
                                    LocationDetailRow("الشارع:", pending.street)
                                }
                                LocationDetailRow(
                                    "الإحداثيات:",
                                    String.format(Locale.US, "%.5f°, %.5f°", pending.latitude, pending.longitude)
                                )
                                if (pending.accuracyMeters > 0) {
                                    LocationDetailRow("دقة التحديد:", "±${pending.accuracyMeters} متر")
                                }

                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(top = 4.dp),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Button(
                                        onClick = { applyGpsResult(pending) },
                                        colors = ButtonDefaults.buttonColors(containerColor = MoazenInkEmerald),
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Icon(Icons.Default.Check, contentDescription = null, tint = TextOnAccent, modifier = Modifier.size(16.dp))
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(
                                            text = "اعتماد وتحديث المواقيت",
                                            color = TextOnAccent,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                    OutlinedButton(
                                        onClick = { pendingGpsResult = null },
                                        border = BorderStroke(1.dp, MoazenCardBorder)
                                    ) {
                                        Text("إلغاء", color = MoazenInkMuted, fontSize = 12.sp)
                                    }
                                }
                            }
                        }
                    }

                    // Non-destructive GPS Error Panel
                    if (gpsErrorText != null) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = EmeraldSanctuary.copy(alpha = 0.9f),
                            border = BorderStroke(1.dp, Color(0xFFC6A04A).copy(alpha = 0.75f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Text(
                                    text = gpsErrorText ?: "",
                                    color = GoldLight,
                                    fontSize = 12.sp,
                                    lineHeight = 18.sp
                                )
                                Text(
                                    text = "تم الإبقاء على موقعك الحالي ($selectedCityName) دون تغيير.",
                                    color = MoazenInkMuted,
                                    fontSize = 11.sp
                                )
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Button(
                                        onClick = { runGpsDetection() },
                                        colors = ButtonDefaults.buttonColors(containerColor = MoazenInkEmerald),
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Text("إعادة المحاولة", color = TextOnAccent, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                    }
                                    if (gpsDeviceDisabledError) {
                                        OutlinedButton(
                                            onClick = { SystemPermissionHelper.openLocationSourceSettings(context) },
                                            border = BorderStroke(1.dp, MoazenInkEmerald),
                                            modifier = Modifier.weight(1f)
                                        ) {
                                            Text("تفعيل GPS", color = MoazenInkEmerald, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                        }
                                    }
                                }
                                if (savedGpsBackup != null) {
                                    OutlinedButton(
                                        onClick = {
                                            pendingGpsResult = savedGpsBackup?.copy(isSavedFallback = true)
                                            gpsErrorText = null
                                        },
                                        border = BorderStroke(1.dp, MoazenInkEmerald.copy(alpha = 0.6f)),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Icon(Icons.Default.History, contentDescription = null, tint = MoazenInkEmerald, modifier = Modifier.size(16.dp))
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text(
                                            text = "استخدام آخر موقع محفوظ (${savedGpsBackup?.cityName ?: "موقع محفوظ"})",
                                            color = MoazenInkEmerald,
                                            fontSize = 12.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                            }
                        }
                    }

                    HorizontalDivider(color = MoazenCardBorder, thickness = 1.dp)

                    // Hierarchical Selectors: Country -> Governorate/State -> Cities
                    Text(
                        text = "الاختيار الهرمي العالمي (${countries.size} دولة • ${worldCities.size} مدينة ومنطقة):",
                        color = MoazenInkEmerald,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        // Country Dropdown Trigger
                        OutlinedButton(
                            onClick = {
                                showCountryDropdown = !showCountryDropdown
                                showStateDropdown = false
                            },
                            border = BorderStroke(1.dp, if (selectedCountryFilter != null) MoazenInkEmerald else MoazenCardBorder),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.Public, contentDescription = null, tint = MoazenInkEmerald, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = selectedCountryFilter ?: "كل الدول (${countries.size})",
                                color = MoazenInkPrimary,
                                fontSize = 12.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f)
                            )
                            Icon(
                                imageVector = if (showCountryDropdown) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                                contentDescription = null,
                                tint = MoazenInkMuted,
                                modifier = Modifier.size(16.dp)
                            )
                        }

                        // State/Governorate Dropdown Trigger (if country selected has states)
                        if (statesForSelectedCountry.isNotEmpty()) {
                            OutlinedButton(
                                onClick = {
                                    showStateDropdown = !showStateDropdown
                                    showCountryDropdown = false
                                },
                                border = BorderStroke(1.dp, if (selectedStateFilter != null) MoazenInkEmerald else MoazenCardBorder),
                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Icon(Icons.Default.Map, contentDescription = null, tint = MoazenInkEmerald, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = selectedStateFilter ?: "كل المحافظات (${statesForSelectedCountry.size})",
                                    color = MoazenInkPrimary,
                                    fontSize = 12.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f)
                                )
                                Icon(
                                    imageVector = if (showStateDropdown) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                                    contentDescription = null,
                                    tint = MoazenInkMuted,
                                    modifier = Modifier.size(16.dp)
                                )
                            }
                        }
                    }

                    // Quick Country Chips
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        val quickCountries = listOf(null to "الكل", "مصر" to "مصر", "المملكة العربية السعودية" to "السعودية", "الإمارات العربية المتحدة" to "الإمارات", "الأردن" to "الأردن", "المغرب" to "المغرب")
                        quickCountries.forEach { (cVal, cLabel) ->
                            val isAct = selectedCountryFilter == cVal
                            FilterChip(
                                selected = isAct,
                                onClick = {
                                    selectedCountryFilter = cVal
                                    selectedStateFilter = null
                                    showCountryDropdown = false
                                    showStateDropdown = false
                                },
                                label = { Text(cLabel, fontSize = 11.sp) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = MoazenInkEmerald,
                                    selectedLabelColor = TextOnAccent,
                                    containerColor = EmeraldSanctuary.copy(alpha = 0.85f),
                                    labelColor = MoazenInkPrimary
                                )
                            )
                        }
                    }

                    // Expanded Country Picker Panel
                    AnimatedVisibility(visible = showCountryDropdown) {
                        MoazenSubWidgetBox(
                            cornerRadius = 10.dp,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                OutlinedTextField(
                                    value = countryFilterQuery,
                                    onValueChange = { countryFilterQuery = it },
                                    placeholder = { Text("ابحث عن دولة...", color = MoazenInkMuted, fontSize = 12.sp) },
                                    singleLine = true,
                                    colors = OutlinedTextFieldDefaults.colors(
                                        focusedBorderColor = MoazenInkEmerald,
                                        unfocusedBorderColor = MoazenCardBorder,
                                        focusedTextColor = MoazenInkPrimary,
                                        unfocusedTextColor = MoazenInkPrimary
                                    ),
                                    modifier = Modifier.fillMaxWidth()
                                )
                                filteredCountries.take(30).forEach { cSummary: CountrySummary ->
                                    val isSel = selectedCountryFilter == cSummary.countryAr
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(if (isSel) MoazenInkEmerald else EmeraldSanctuary.copy(alpha = 0.85f))
                                            .clickable {
                                                selectedCountryFilter = cSummary.countryAr
                                                selectedStateFilter = null
                                                showCountryDropdown = false
                                                countryFilterQuery = ""
                                            }
                                            .padding(horizontal = 10.dp, vertical = 8.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(cSummary.countryAr, color = if (isSel) TextOnAccent else MoazenInkPrimary, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                                            if (cSummary.countryEn.isNotBlank()) {
                                                Text(cSummary.countryEn, color = if (isSel) TextOnAccent.copy(alpha = 0.82f) else MoazenInkMuted, fontSize = 10.sp)
                                            }
                                        }
                                        Text(
                                            text = if (cSummary.statesCount > 0) "${cSummary.statesCount} منطقة • ${cSummary.citiesCount} مدينة" else "${cSummary.citiesCount} مدينة",
                                            color = if (isSel) TextOnAccent else MoazenGoldDark,
                                            fontSize = 10.sp
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // Expanded State/Governorate Picker Panel
                    AnimatedVisibility(visible = showStateDropdown && statesForSelectedCountry.isNotEmpty()) {
                        MoazenSubWidgetBox(
                            cornerRadius = 10.dp,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(if (selectedStateFilter == null) MoazenInkEmerald else EmeraldSanctuary.copy(alpha = 0.85f))
                                        .clickable {
                                            selectedStateFilter = null
                                            showStateDropdown = false
                                        }
                                        .padding(horizontal = 10.dp, vertical = 8.dp)
                                ) {
                                    Text("كل المحافظات / الولايات", color = if (selectedStateFilter == null) TextOnAccent else MoazenInkPrimary, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                                }
                                statesForSelectedCountry.forEach { stateName ->
                                    val isStateSel = selectedStateFilter == stateName
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(if (isStateSel) MoazenInkEmerald else EmeraldSanctuary.copy(alpha = 0.85f))
                                            .clickable {
                                                selectedStateFilter = stateName
                                                showStateDropdown = false
                                            }
                                            .padding(horizontal = 10.dp, vertical = 8.dp)
                                    ) {
                                        Text(stateName, color = if (isStateSel) TextOnAccent else MoazenInkPrimary, fontSize = 12.sp)
                                    }
                                }
                            }
                        }
                    }

                    // Global Search Input + Online Search Button
                    OutlinedTextField(
                        value = citySearchQuery,
                        onValueChange = {
                            citySearchQuery = it
                            onlineSearchError = null
                        },
                        placeholder = {
                            Text(
                                "ابحث عن أي مدينة، مركز، حي أو قرية بالعالم...",
                                color = MoazenInkMuted,
                                fontSize = 12.sp
                            )
                        },
                        leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = MoazenInkEmerald) },
                        trailingIcon = {
                            if (citySearchQuery.isNotEmpty()) {
                                IconButton(onClick = {
                                    citySearchQuery = ""
                                    onlineSearchResults = emptyList()
                                    onlineSearchError = null
                                }) {
                                    Icon(Icons.Default.Close, contentDescription = "مسح", tint = MoazenInkMuted)
                                }
                            }
                        },
                        singleLine = true,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = MoazenInkEmerald,
                            unfocusedBorderColor = MoazenCardBorder,
                            focusedTextColor = MoazenInkPrimary,
                            unfocusedTextColor = MoazenInkPrimary
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )

                    if (citySearchQuery.trim().length >= 2) {
                        OutlinedButton(
                            onClick = {
                                isSearchingOnline = true
                                onlineSearchError = null
                                coroutineScope.launch {
                                    val res = NativeDataManager.searchOnlineOsm(
                                        context = context,
                                        prefs = prefs,
                                        query = citySearchQuery,
                                        countryCode = selectedCountrySummary?.countryCode
                                    )
                                    isSearchingOnline = false
                                    res.onSuccess { list ->
                                        onlineSearchResults = list
                                        worldCities = withContext(Dispatchers.IO) {
                                            NativeDataManager.getAllCitiesIncludingCached(context, prefs)
                                        }
                                        if (list.isEmpty()) {
                                            onlineSearchError = "لم يتم العثور على نتائج إضافية عبر الإنترنت لـ «$citySearchQuery»"
                                        }
                                    }.onFailure { err ->
                                        onlineSearchError = err.message ?: "تعذر البحث أونلاين، تأكد من اتصال الإنترنت"
                                    }
                                }
                            },
                            enabled = !isSearchingOnline,
                            border = BorderStroke(1.dp, MoazenInkEmerald.copy(alpha = 0.7f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            if (isSearchingOnline) {
                                CircularProgressIndicator(color = MoazenInkEmerald, strokeWidth = 2.dp, modifier = Modifier.size(16.dp))
                            } else {
                                Icon(Icons.Default.TravelExplore, contentDescription = null, tint = MoazenInkEmerald, modifier = Modifier.size(17.dp))
                            }
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = if (isSearchingOnline) "جاري البحث العالمي عبر الإنترنت..." else "بحث عالمي أونلاين عن «${citySearchQuery.trim()}»",
                                color = MoazenInkEmerald,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }

                    if (onlineSearchError != null) {
                        Text(text = onlineSearchError ?: "", color = MoazenGoldDark, fontSize = 11.sp, fontWeight = FontWeight.Medium)
                    }

                    val displayCities = remember(filteredCities, onlineSearchResults) {
                        if (onlineSearchResults.isEmpty()) {
                            filteredCities
                        } else {
                            val ids = onlineSearchResults.map { it.id }.toSet()
                            onlineSearchResults + filteredCities.filterNot { it.id in ids }
                        }
                    }

                    Text(
                        text = if (citySearchQuery.isBlank() && selectedCountryFilter == null)
                            "المدن العالمية والمحفوظة (${displayCities.size} من ${worldCities.size}):"
                        else
                            "النتائج المطابقة (${displayCities.size}):",
                        color = MoazenInkMuted,
                        fontSize = 12.sp
                    )

                    displayCities.forEach { city ->
                        CitySelectionRow(
                            city = city,
                            isSelected = selectedCityName == city.nameAr || selectedCityName == "${city.nameAr} - ${city.country}",
                            onSelect = {
                                val fullDisplayName = if (city.country.isNotBlank() && !city.nameAr.contains(city.country)) {
                                    "${city.nameAr} - ${city.country}"
                                } else {
                                    city.nameAr
                                }
                                prefs.setCity(city)
                                prefs.cityName = fullDisplayName
                                selectedCityName = fullDisplayName
                                selectedCalcMethod = prefs.calculationMethod
                                calcMethodManuallyLocked = prefs.calculationMethodManuallySet
                                currentLat = city.latitude
                                currentLng = city.longitude
                                activeLocationSource = prefs.activeLocationSource
                                activeLocationHierarchy = prefs.activeLocationHierarchy
                                gpsStatusDetail = null
                                gpsErrorText = null
                                pendingGpsResult = null
                                coroutineScope.launch(Dispatchers.IO) {
                                    BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                }
                                Toast.makeText(
                                    context,
                                    "تم تحديد $fullDisplayName وضبط المواقيت وطريقة الحساب",
                                    Toast.LENGTH_SHORT
                                ).show()
                            }
                        )
                    }
                }
            }
        }

        // Section 4: Language (Arabic RTL / English LTR + Device Locale Detection)
        if (expandedSection == 4) {
            SettingsCollapsibleCard(
                title = if (isEnglish) "4. App Language & Layout Direction" else "4. لغة التطبيق والواجهة",
                icon = Icons.Default.Language,
                iconResId = R.drawable.ic_settings_language,
                isExpanded = true,
                onToggle = { toggleSection(4) },
                modifier = Modifier.padding(horizontal = 14.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = if (isEnglish)
                            "Choose your preferred interface language and text direction (RTL / LTR). Quranic verses and authentic Arabic Azkar texts remain preserved in Arabic script."
                        else
                            "اختر لغة الواجهة واتجاه العرض (RTL / LTR)، مع الحفاظ على نصوص القرآن الكريم والأذكار والأحاديث بالرسم العربي الأصلي.",
                        color = MoazenInkMuted,
                        fontSize = 11.5.sp,
                        lineHeight = 17.sp
                    )

                    val languageChoices = remember {
                        listOf(
                            Triple("ar", "العربية (RTL)", "اللغة الافتراضية • من اليمين إلى اليسار"),
                            Triple("en", "English (LTR)", "Left-to-Right Interface & Labels")
                        )
                    }

                    languageChoices.forEach { (code, titleText, descText) ->
                        val isSelectedLang = selectedLanguage == code
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = if (isSelectedLang) MoazenInkEmerald else EmeraldSanctuary.copy(alpha = 0.85f),
                            border = BorderStroke(
                                width = if (isSelectedLang) 1.5.dp else 1.dp,
                                color = if (isSelectedLang) MoazenGold else MoazenCardBorder
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .clickable {
                                    prefs.language = code
                                    selectedLanguage = code
                                    onLanguageChanged(code)
                                    Toast.makeText(
                                        context,
                                        if (code == "en") "Language switched to English (LTR)" else "تم التبديل إلى العربية (RTL)",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                }
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 12.dp, vertical = 10.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text(
                                        text = titleText,
                                        color = if (isSelectedLang) TextOnAccent else MoazenInkPrimary,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                    Text(
                                        text = descText,
                                        color = if (isSelectedLang) TextOnAccent.copy(alpha = 0.85f) else MoazenInkMuted,
                                        fontSize = 10.5.sp
                                    )
                                }
                                if (isSelectedLang) {
                                    Icon(
                                        imageVector = Icons.Default.CheckCircle,
                                        contentDescription = null,
                                        tint = TextOnAccent,
                                        modifier = Modifier.size(20.dp)
                                    )
                                }
                            }
                        }
                    }

                    OutlinedButton(
                        onClick = {
                            val sysLang = if (Locale.getDefault().language == "en") "en" else "ar"
                            prefs.language = sysLang
                            selectedLanguage = sysLang
                            onLanguageChanged(sysLang)
                            Toast.makeText(
                                context,
                                if (sysLang == "en") "Detected system language: English" else "تم تطبيق لغة النظام: العربية",
                                Toast.LENGTH_SHORT
                            ).show()
                        },
                        border = BorderStroke(1.dp, MoazenCardBorder),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Default.Translate, contentDescription = null, tint = MoazenInkEmerald, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (isEnglish) "Auto-Detect Device Language" else "تطبيق لغة الهاتف تلقائيًا",
                            color = MoazenInkEmerald,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }

        // Section 5: Azan Settings & Comprehensive Sound Tester
        if (expandedSection == 5) {
            SettingsCollapsibleCard(
                title = "5. إعدادات الأذان واختبار الأصوات",
                icon = Icons.Default.VolumeUp,
                iconResId = R.drawable.ic_settings_azan,
                isExpanded = true,
                onToggle = { toggleSection(5) },
                modifier = Modifier.padding(horizontal = 14.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("تشغيل صوت الأذان تلقائيًا:", color = MoazenInkPrimary, fontSize = 13.sp)
                        Switch(
                            checked = azanSoundEnabled,
                            onCheckedChange = {
                                azanSoundEnabled = it
                                prefs.azanSoundEnabled = it
                                coroutineScope.launch(Dispatchers.IO) {
                                    BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                }
                            },
                            colors = SwitchDefaults.colors(checkedThumbColor = TextOnAccent, checkedTrackColor = MoazenInkEmerald)
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("تنبيه قبل الصلاة بـ 15 دقيقة:", color = MoazenInkPrimary, fontSize = 13.sp)
                        Switch(
                            checked = prePrayerAlertEnabled,
                            onCheckedChange = {
                                prePrayerAlertEnabled = it
                                prefs.prePrayerAlertEnabled = it
                                coroutineScope.launch(Dispatchers.IO) {
                                    BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                }
                            },
                            colors = SwitchDefaults.colors(checkedThumbColor = TextOnAccent, checkedTrackColor = MoazenInkEmerald)
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("إيقاف الأذان بزر خفض الصوت:", color = MoazenInkPrimary, fontSize = 13.sp)
                            Text(
                                "عند الضغط على زر خفض الصوت أثناء الأذان يكتمه فورًا دون إيقاف القرآن",
                                color = MoazenInkMuted,
                                fontSize = 10.5.sp
                            )
                        }
                        Switch(
                            checked = volumeKeyStopsAzan,
                            onCheckedChange = {
                                volumeKeyStopsAzan = it
                                prefs.volumeKeyStopsAzan = it
                            },
                            colors = SwitchDefaults.colors(checkedThumbColor = TextOnAccent, checkedTrackColor = MoazenInkEmerald)
                        )
                    }

                    // 7-Section Independent App Sound & Volume Controls (Rafeeq Al-Muslim)
                    MoazenSubWidgetBox(
                        cornerRadius = 12.dp,
                        borderColor = MoazenGold.copy(alpha = 0.65f),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(10.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                text = if (isEnglish)
                                    "Independent App Sounds (7 Sections)"
                                else
                                    "أصوات التطبيق المستقلة (7 أقسام ومستوى الصوت):",
                                color = MoazenInkEmerald,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold
                            )

                            @Composable
                            fun SevenSectionItem(
                                title: String,
                                enabled: Boolean,
                                onEnabledChange: (Boolean) -> Unit,
                                volumePercent: Int,
                                onVolumeChange: (Int) -> Unit,
                                voiceOptions: List<Pair<String, String>>,
                                selectedVoice: String,
                                onSelectVoice: (String) -> Unit,
                                onPreview: () -> Unit
                            ) {
                                Surface(
                                    shape = RoundedCornerShape(10.dp),
                                    color = EmeraldSanctuary.copy(alpha = 0.88f),
                                    border = BorderStroke(1.dp, MoazenCardBorder),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column(
                                        modifier = Modifier.padding(8.dp),
                                        verticalArrangement = Arrangement.spacedBy(4.dp)
                                    ) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(title, color = MoazenInkPrimary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                                IconButton(onClick = onPreview, modifier = Modifier.size(34.dp)) {
                                                    Icon(Icons.Default.PlayArrow, contentDescription = null, tint = MoazenInkEmerald)
                                                }
                                                Switch(
                                                    checked = enabled,
                                                    onCheckedChange = onEnabledChange,
                                                    colors = SwitchDefaults.colors(checkedThumbColor = TextOnAccent, checkedTrackColor = MoazenInkEmerald)
                                                )
                                            }
                                        }
                                        if (voiceOptions.isNotEmpty()) {
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .horizontalScroll(rememberScrollState()),
                                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                                            ) {
                                                voiceOptions.forEach { (id, label) ->
                                                    val sel = selectedVoice == id
                                                    Surface(
                                                        shape = RoundedCornerShape(7.dp),
                                                        color = if (sel) MuslimPlusPillEmerald else EmeraldCardDark,
                                                        border = BorderStroke(1.dp, if (sel) MoazenGold else MoazenCardBorder),
                                                        modifier = Modifier
                                                            .clip(RoundedCornerShape(7.dp))
                                                            .clickable(enabled = enabled) { onSelectVoice(id) }
                                                    ) {
                                                        Text(
                                                            text = label,
                                                            color = if (sel) TextOnAccent else MoazenInkPrimary,
                                                            fontSize = 10.sp,
                                                            fontWeight = FontWeight.SemiBold,
                                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp)
                                                        )
                                                    }
                                                }
                                            }
                                        }
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                                        ) {
                                            Text("الصوت:", color = MoazenInkMuted, fontSize = 10.5.sp)
                                            Slider(
                                                value = volumePercent.toFloat(),
                                                enabled = enabled,
                                                onValueChange = { onVolumeChange(it.toInt().coerceIn(0, 100)) },
                                                valueRange = 0f..100f,
                                                colors = SliderDefaults.colors(
                                                    thumbColor = MoazenGold,
                                                    activeTrackColor = MoazenInkEmerald
                                                ),
                                                modifier = Modifier.weight(1f)
                                            )
                                            Text("$volumePercent%", color = MoazenInkEmerald, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                        }
                                    }
                                }
                            }

                            SevenSectionItem(
                                title = "1. أذان الفجر",
                                enabled = fajrSoundEnabled,
                                onEnabledChange = {
                                    fajrSoundEnabled = it
                                    prefs.fajrSoundEnabled = it
                                    coroutineScope.launch(Dispatchers.IO) { BootReceiver.recalculateAndScheduleAll(context.applicationContext) }
                                },
                                volumePercent = fajrVolumePercent,
                                onVolumeChange = {
                                    fajrVolumePercent = it
                                    prefs.fajrVolumePercent = it
                                },
                                voiceOptions = listOf(
                                    "abdulbasit_fajr" to "عبد الباسط فجر",
                                    "toubar_fajr" to "نصر الدين طوبار",
                                    "fajr" to "فجر الحرم"
                                ),
                                selectedVoice = selectedFajrVoice,
                                onSelectVoice = {
                                    selectedFajrVoice = it
                                    prefs.fajrVoice = it
                                    coroutineScope.launch(Dispatchers.IO) { BootReceiver.recalculateAndScheduleAll(context.applicationContext) }
                                },
                                onPreview = { launchAudioTest(selectedFajrVoice, "أذان الفجر", "prayer_azan", fajrVolumePercent) }
                            )

                            SevenSectionItem(
                                title = "2. أذان باقي الصلوات",
                                enabled = azanSoundEnabled,
                                onEnabledChange = {
                                    azanSoundEnabled = it
                                    prefs.azanSoundEnabled = it
                                    coroutineScope.launch(Dispatchers.IO) { BootReceiver.recalculateAndScheduleAll(context.applicationContext) }
                                },
                                volumePercent = regularAzanVolumePercent,
                                onVolumeChange = {
                                    regularAzanVolumePercent = it
                                    prefs.regularAzanVolumePercent = it
                                },
                                voiceOptions = listOf(
                                    "makkah" to "مكة",
                                    "madinah" to "المدينة",
                                    "cairo" to "القاهرة",
                                    "alaqsa" to "الأقصى",
                                    "alafasy" to "العفاسي"
                                ),
                                selectedVoice = selectedAzanVoice,
                                onSelectVoice = {
                                    selectedAzanVoice = it
                                    prefs.azanVoice = it
                                    coroutineScope.launch(Dispatchers.IO) { BootReceiver.recalculateAndScheduleAll(context.applicationContext) }
                                },
                                onPreview = { launchAudioTest(selectedAzanVoice, "الأذان المختار", "prayer_azan", regularAzanVolumePercent) }
                            )

                            SevenSectionItem(
                                title = "3. التنبيه قبل الصلاة",
                                enabled = prePrayerAlertEnabled,
                                onEnabledChange = {
                                    prePrayerAlertEnabled = it
                                    prefs.prePrayerAlertEnabled = it
                                    coroutineScope.launch(Dispatchers.IO) { BootReceiver.recalculateAndScheduleAll(context.applicationContext) }
                                },
                                volumePercent = prePrayerVolumePercent,
                                onVolumeChange = {
                                    prePrayerVolumePercent = it
                                    prefs.prePrayerVolumePercent = it
                                },
                                voiceOptions = listOf(
                                    "10" to "قبل 10 دقائق",
                                    "15" to "قبل 15 دقيقة",
                                    "20" to "قبل 20 دقيقة"
                                ),
                                selectedVoice = prePrayerMinutes.toString(),
                                onSelectVoice = {
                                    val mins = it.toIntOrNull() ?: 15
                                    prePrayerMinutes = mins
                                    prefs.prePrayerMinutes = mins
                                    coroutineScope.launch(Dispatchers.IO) { BootReceiver.recalculateAndScheduleAll(context.applicationContext) }
                                },
                                onPreview = { launchAudioTest("pre_prayer_15m", "تنبيه قبل الصلاة", "prePrayerAlert", prePrayerVolumePercent) }
                            )

                            SevenSectionItem(
                                title = "4. أذكار الصباح والمساء",
                                enabled = azkarSoundEnabled,
                                onEnabledChange = {
                                    azkarSoundEnabled = it
                                    prefs.azkarSoundEnabled = it
                                    coroutineScope.launch(Dispatchers.IO) { BootReceiver.recalculateAndScheduleAll(context.applicationContext) }
                                },
                                volumePercent = azkarVolumePercent,
                                onVolumeChange = {
                                    azkarVolumePercent = it
                                    prefs.azkarVolumePercent = it
                                },
                                voiceOptions = listOf(
                                    "azkar_sabah" to "أذكار الصباح",
                                    "azkar_massa" to "أذكار المساء"
                                ),
                                selectedVoice = prefs.morningAzkarAudio,
                                onSelectVoice = { prefs.morningAzkarAudio = it },
                                onPreview = { launchAudioTest("azkar_sabah", "أذكار الصباح", "morningAzkar", azkarVolumePercent) }
                            )

                            SevenSectionItem(
                                title = "5. التسبيح والأدعية",
                                enabled = tasbihClickSoundEnabled || duaAudioEnabled,
                                onEnabledChange = {
                                    tasbihClickSoundEnabled = it
                                    duaAudioEnabled = it
                                    prefs.tasbihClickSoundEnabled = it
                                    prefs.duaAudioEnabled = it
                                },
                                volumePercent = tasbihDuaVolumePercent,
                                onVolumeChange = {
                                    tasbihDuaVolumePercent = it
                                    prefs.tasbihDuaVolumePercent = it
                                },
                                voiceOptions = listOf(
                                    "salawat_1" to "صلاة على النبي 1",
                                    "salawat_2" to "صلاة على النبي 2"
                                ),
                                selectedVoice = prefs.duaAudioVoice,
                                onSelectVoice = { prefs.duaAudioVoice = it },
                                onPreview = { launchAudioTest(prefs.duaAudioVoice, "التسبيح والأدعية", "salawat", tasbihDuaVolumePercent) }
                            )

                            SevenSectionItem(
                                title = "6. القرآن والتلاوات",
                                enabled = quranAudioEnabled,
                                onEnabledChange = {
                                    quranAudioEnabled = it
                                    prefs.quranAudioEnabled = it
                                },
                                volumePercent = quranVolumePercent,
                                onVolumeChange = {
                                    quranVolumePercent = it
                                    prefs.quranVolumePercent = it
                                },
                                voiceOptions = emptyList(),
                                selectedVoice = "",
                                onSelectVoice = {},
                                onPreview = { launchAudioTest("qiyam_first_third", "تلاوة قرآنية", "prayer_azan", quranVolumePercent) }
                            )

                            SevenSectionItem(
                                title = "7. الإقامة والتنبيهات الأخرى",
                                enabled = iqamaEnabled,
                                onEnabledChange = {
                                    iqamaEnabled = it
                                    prefs.iqamaEnabled = it
                                    coroutineScope.launch(Dispatchers.IO) { BootReceiver.recalculateAndScheduleAll(context.applicationContext) }
                                },
                                volumePercent = otherAlertsVolumePercent,
                                onVolumeChange = {
                                    otherAlertsVolumePercent = it
                                    prefs.otherAlertsVolumePercent = it
                                },
                                voiceOptions = listOf(
                                    "iqama_1" to "إقامة 1",
                                    "iqama_2" to "إقامة 2",
                                    "iqama_3" to "إقامة 3"
                                ),
                                selectedVoice = selectedIqamaVoice,
                                onSelectVoice = {
                                    selectedIqamaVoice = it
                                    prefs.iqamaVoice = it
                                    coroutineScope.launch(Dispatchers.IO) { BootReceiver.recalculateAndScheduleAll(context.applicationContext) }
                                },
                                onPreview = { launchAudioTest(selectedIqamaVoice, "صوت الإقامة", "iqama", otherAlertsVolumePercent) }
                            )
                        }
                    }

                    // Live Sound Diagnostics Banner
                    if (isAudioTestingNow || audioTestWarning != null) {
                        MoazenSubWidgetBox(
                            cornerRadius = 10.dp,
                            borderColor = if (audioTestWarning != null) MoazenGold else MoazenInkEmerald.copy(alpha = 0.55f),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                if (isAudioTestingNow) {
                                    Text(
                                        text = "جاري التشغيل الآن: $activeAudioLabel",
                                        color = MoazenInkEmerald,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                                if (audioTestWarning != null) {
                                    Text(
                                        text = audioTestWarning ?: "",
                                        color = MoazenGoldDark,
                                        fontSize = 12.sp
                                    )
                                }
                            }
                        }
                    }

                    Text("صوت المؤذن المختار (اضغط لاختيار أو تجربة الصوت):", color = MoazenInkEmerald, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                    val azanVoices = listOf(
                        "makkah" to "أذان المسجد الحرام (مكة)",
                        "madinah" to "أذان المسجد النبوي (المدينة)",
                        "alaqsa" to "أذان المسجد الأقصى",
                        "cairo" to "أذان القاهرة (الشيخ محمد رفعت/الشعشاعي)",
                        "alafasy" to "الشيخ مشاري العفاسي"
                    )
                    azanVoices.forEach { (voiceKey, voiceLabel) ->
                        val isVoiceSelected = selectedAzanVoice == voiceKey
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(8.dp))
                                .background(if (isVoiceSelected) MoazenInkEmerald else EmeraldSanctuary.copy(alpha = 0.85f))
                                .border(1.dp, MoazenCardBorder, RoundedCornerShape(8.dp))
                                .clickable {
                                    selectedAzanVoice = voiceKey
                                    prefs.azanVoice = voiceKey
                                    coroutineScope.launch(Dispatchers.IO) {
                                        BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                    }
                                    Toast.makeText(context, "تم اختيار: $voiceLabel", Toast.LENGTH_SHORT).show()
                                }
                                .padding(horizontal = 10.dp, vertical = 6.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = voiceLabel,
                                color = if (isVoiceSelected) TextOnAccent else MoazenInkPrimary,
                                fontSize = 12.sp,
                                fontWeight = if (isVoiceSelected) FontWeight.Bold else FontWeight.Medium,
                                modifier = Modifier.weight(1f)
                            )
                            IconButton(
                                onClick = {
                                    selectedAzanVoice = voiceKey
                                    prefs.azanVoice = voiceKey
                                    launchAudioTest(voiceKey, voiceLabel, "prayer_azan")
                                },
                                modifier = Modifier.size(34.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.PlayArrow,
                                    contentDescription = "تجربة $voiceLabel",
                                    tint = if (isVoiceSelected) TextOnAccent else MoazenInkEmerald
                                )
                            }
                        }
                    }

                    Text("اختبار باقي أصوات التنبيهات والأذكار:", color = MoazenInkEmerald, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                    val extraSounds = listOf(
                        Triple("abdulbasit_fajr", "أذان الفجر", "prayer_azan"),
                        Triple("iqama_1", "صوت الإقامة", "iqama"),
                        Triple("pre_prayer_15m", "تنبيه قبل الصلاة", "prePrayerAlert"),
                        Triple("azkar_sabah", "أذكار الصباح", "morningAzkar"),
                        Triple("azkar_massa", "أذكار المساء", "eveningAzkar"),
                        Triple("salawat_1", "الصلاة على النبي", "salawat"),
                        Triple("musaharati_1", "المسحراتي", "musaharati"),
                        Triple("iftar_cannon", "مدفع الإفطار", "iftar")
                    )
                    extraSounds.chunked(2).forEach { pair ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            pair.forEach { (trackId, label, section) ->
                                OutlinedButton(
                                    onClick = { launchAudioTest(trackId, label, section) },
                                    border = BorderStroke(1.dp, MoazenCardBorder),
                                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 6.dp),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Icon(Icons.Default.PlayArrow, contentDescription = null, tint = MoazenInkEmerald, modifier = Modifier.size(15.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text(label, color = MoazenInkPrimary, fontSize = 11.sp, maxLines = 1)
                                }
                            }
                        }
                    }

                    // Genuine 5-second AlarmManager background test
                    Button(
                        onClick = {
                            if (!permStatus.exactAlarmsGranted) {
                                Toast.makeText(
                                    context,
                                    "تنبيه: إذن المنبهات الدقيقة غير مفعّل — سيُستخدم الوضع البديل إن أمكن",
                                    Toast.LENGTH_LONG
                                ).show()
                            }
                            val scheduledAt = AlarmScheduler.scheduleBackgroundTestAlarm(
                                context,
                                selectedAzanVoice,
                                selectedCityName,
                                5
                            )
                            bgTestStatusState = AlarmScheduleTracker.loadBackgroundTestStatus(context)
                            scheduleOutcomeState = AlarmScheduleTracker.loadOutcome(context)
                            if (scheduledAt > 0L) {
                                val modeLabel = bgTestStatusState?.scheduleMode?.arabicLabel ?: "جدولة النظام"
                                backgroundTestScheduledNote = "تمت جدولة الاختبار عبر ($modeLabel) — صغّر التطبيق أو اقفل الشاشة الآن؛ سيصل التنبيه بعد 5 ثوانٍ."
                                Toast.makeText(
                                    context,
                                    "تمت الجدولة ($modeLabel).. صغّر التطبيق الآن",
                                    Toast.LENGTH_LONG
                                ).show()
                            } else {
                                val failReason = bgTestStatusState?.failureReason?.takeIf { it.isNotBlank() }
                                    ?: "تعذر جدولة الاختبار في النظام"
                                backgroundTestScheduledNote = "فشلت جدولة الاختبار: $failReason"
                                Toast.makeText(context, failReason, Toast.LENGTH_LONG).show()
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = MoazenInkEmerald),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Default.Schedule, contentDescription = null, tint = TextOnAccent, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "اختبار حقيقي في الخلفية (بعد 5 ثوانٍ)",
                            color = TextOnAccent,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp
                        )
                    }

                    if (backgroundTestScheduledNote != null) {
                        Text(
                            text = backgroundTestScheduledNote ?: "",
                            color = if (bgTestStatusState?.state == "failed") ErrorRed else MoazenInkEmerald,
                            fontSize = 12.sp,
                            lineHeight = 18.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }

                    // Real OS ScheduleOutcome & Background Test Status Diagnostics
                    val diagOutcome = scheduleOutcomeState
                    val diagTest = bgTestStatusState
                    if (diagOutcome != null || diagTest != null) {
                        MoazenSubWidgetBox(
                            cornerRadius = 10.dp,
                            borderColor = if (diagTest?.state == "failed" || (diagOutcome != null && diagOutcome.failedCount > 0 && diagOutcome.scheduledCount == 0)) {
                                ErrorRed.copy(alpha = 0.6f)
                            } else {
                                MoazenGold.copy(alpha = 0.6f)
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Text(
                                    text = "تشخيص نظام الجدولة والاختبار الحقيقي:",
                                    color = MoazenInkEmerald,
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                if (diagOutcome != null) {
                                    Text(
                                        text = "جدول الصلوات: ${diagOutcome.scheduledCount}/${diagOutcome.totalCandidates} مؤكد • ${diagOutcome.primaryMode.arabicLabel}",
                                        color = MoazenInkPrimary,
                                        fontSize = 11.sp
                                    )
                                    Text(
                                        text = if (diagOutcome.exactPermissionGranted) "صلاحية المنبه الدقيق: مفعّلة ✓" else "صلاحية المنبه الدقيق: معطّلة (يُستخدم الوضع البديل)",
                                        color = if (diagOutcome.exactPermissionGranted) MoazenInkEmerald else MoazenGoldDark,
                                        fontSize = 10.5.sp
                                    )
                                    if (diagOutcome.lastFailureReason.isNotBlank()) {
                                        Text(
                                            text = "سبب التحويل / الخطأ: ${diagOutcome.lastFailureReason}",
                                            color = ErrorRed,
                                            fontSize = 10.5.sp
                                        )
                                    }
                                }
                                if (diagTest != null && diagTest.state != "idle") {
                                    val stateAr = when (diagTest.state) {
                                        "scheduled" -> "مجدول بانتظار الإطلاق"
                                        "receiver_fired" -> "تم استلام المنبه في الخلفية ✓"
                                        "playing" -> "جاري التشغيل من الخلفية ✓"
                                        "completed" -> "اكتمل الاختبار الحقيقي بنجاح ✓"
                                        "failed" -> "فشل الاختبار الخلفي ✗"
                                        else -> diagTest.state
                                    }
                                    Text(
                                        text = "حالة آخر اختبار: $stateAr (${diagTest.scheduleMode.arabicLabel})",
                                        color = if (diagTest.state == "failed") ErrorRed else MoazenInkEmerald,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                    if (diagTest.playbackDetail.isNotBlank()) {
                                        Text(
                                            text = diagTest.playbackDetail,
                                            color = MoazenInkMuted,
                                            fontSize = 10.5.sp
                                        )
                                    }
                                    if (diagTest.failureReason.isNotBlank()) {
                                        Text(
                                            text = "سبب الفشل: ${diagTest.failureReason}",
                                            color = ErrorRed,
                                            fontSize = 10.5.sp
                                        )
                                    }
                                }
                                val diagAudio = audioDiagState
                                if (diagAudio != null && diagAudio.recordedAtMs > 0L) {
                                    val statusText = when {
                                        diagAudio.startedOk -> "بدأ التشغيل الصوتي الفعلي (${diagAudio.resolvedFileName}) ✓"
                                        diagAudio.preparedOk -> "تم تحضير المشغل بانتظار بدء الصوت (${diagAudio.resolvedFileName})"
                                        else -> "تعذر بدء الصوت: ${diagAudio.errorReason}"
                                    }
                                    Text(
                                        text = "تشخيص مشغل الصوت: $statusText",
                                        color = if (diagAudio.startedOk) MoazenInkEmerald else if (diagAudio.preparedOk) MoazenGoldDark else ErrorRed,
                                        fontSize = 10.5.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                    if (diagAudio.fallbackUsed) {
                                        Text(
                                            text = "تم استخدام صوت بديل مضمون للقسم (${diagAudio.section})",
                                            color = MoazenGoldDark,
                                            fontSize = 10.sp
                                        )
                                    }
                                    if (diagAudio.focusWarning.isNotBlank()) {
                                        Text(
                                            text = diagAudio.focusWarning,
                                            color = MoazenGoldDark,
                                            fontSize = 10.sp
                                        )
                                    }
                                }
                            }
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Button(
                            onClick = { launchAudioTest(selectedAzanVoice, "الأذان المختار", "prayer_azan") },
                            colors = ButtonDefaults.buttonColors(containerColor = MoazenInkEmerald.copy(alpha = 0.1f)),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.PlayArrow, contentDescription = null, tint = MoazenInkEmerald, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("تشغيل فوري", color = MoazenInkEmerald, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        }
                        Button(
                            onClick = {
                                val stopIntent = Intent(context, AzkarAudioService::class.java).apply {
                                    action = AzkarAudioService.ACTION_STOP_AUDIO
                                }
                                context.startService(stopIntent)
                                backgroundTestScheduledNote = null
                                isAudioTestingNow = false
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = ErrorRed.copy(alpha = 0.12f)),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.Stop, contentDescription = null, tint = ErrorRed, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("إيقاف الصوت", color = GoldLight, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        }
                    }
                }
            }
        }

        // Section 6: Azkar Reminders & Salawat Numeric Interval Controls
        if (expandedSection == 6) {
            SettingsCollapsibleCard(
                title = "6. التحكم في الأذكار والصلوات",
                icon = Icons.Default.Alarm,
                iconResId = R.drawable.ic_settings_azkar,
                isExpanded = true,
                onToggle = { toggleSection(6) },
                modifier = Modifier.padding(horizontal = 14.dp)
            ) {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("تذكير الصلاة على النبي ﷺ الدوري:", color = MoazenInkPrimary, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                            Switch(
                                checked = salawatEnabled,
                                onCheckedChange = {
                                    salawatEnabled = it
                                    prefs.salawatEnabled = it
                                    coroutineScope.launch(Dispatchers.IO) {
                                        BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                    }
                                },
                                colors = SwitchDefaults.colors(checkedThumbColor = TextOnAccent, checkedTrackColor = MoazenInkEmerald)
                            )
                        }

                        if (salawatEnabled) {
                            MoazenSubWidgetBox(
                                cornerRadius = 12.dp,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(
                                    modifier = Modifier.padding(10.dp),
                                    verticalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Text(
                                        text = "نمط التنبيه والمدة الزمنية:",
                                        color = MoazenInkEmerald,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        listOf("repeat" to "تكرار دوري", "once" to "مرة يوميًا").forEach { (typeKey, typeLabel) ->
                                            val sel = salawatRepeatType == typeKey
                                            Surface(
                                                shape = RoundedCornerShape(10.dp),
                                                color = if (sel) MuslimPlusPillEmerald else EmeraldSanctuary.copy(alpha = 0.85f),
                                                border = BorderStroke(1.dp, if (sel) MoazenGold else MoazenCardBorder),
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .clip(RoundedCornerShape(10.dp))
                                                    .clickable {
                                                        salawatRepeatType = typeKey
                                                        prefs.salawatRepeatType = typeKey
                                                        coroutineScope.launch(Dispatchers.IO) {
                                                            BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                                        }
                                                    }
                                            ) {
                                                Text(
                                                    text = typeLabel,
                                                    color = if (sel) TextOnAccent else MoazenInkPrimary,
                                                    fontSize = 12.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    textAlign = TextAlign.Center,
                                                    modifier = Modifier.padding(vertical = 8.dp)
                                                )
                                            }
                                        }
                                    }

                                    if (salawatRepeatType == "repeat") {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            OutlinedTextField(
                                                value = salawatIntervalStr,
                                                onValueChange = { raw ->
                                                    val digits = raw.filter { it.isDigit() }.take(3)
                                                    salawatIntervalStr = digits
                                                    val parsed = digits.toIntOrNull()
                                                    if (parsed != null && parsed in 1..240) {
                                                        prefs.salawatRepeatInterval = parsed
                                                        coroutineScope.launch(Dispatchers.IO) {
                                                            BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                                        }
                                                    }
                                                },
                                                label = { Text("كل (1 - 240)", fontSize = 11.sp) },
                                                singleLine = true,
                                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                                colors = OutlinedTextFieldDefaults.colors(
                                                    focusedBorderColor = MoazenInkEmerald,
                                                    unfocusedBorderColor = MoazenCardBorder,
                                                    focusedTextColor = MoazenInkPrimary,
                                                    unfocusedTextColor = MoazenInkPrimary
                                                ),
                                                modifier = Modifier.weight(1f)
                                            )

                                            Row(
                                                modifier = Modifier.weight(1.2f),
                                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                                            ) {
                                                listOf("minutes" to "دقيقة", "hours" to "ساعة").forEach { (uKey, uLabel) ->
                                                    val sel = salawatRepeatUnit == uKey
                                                    Surface(
                                                        shape = RoundedCornerShape(10.dp),
                                                        color = if (sel) MuslimPlusPillEmerald else EmeraldSanctuary.copy(alpha = 0.85f),
                                                        border = BorderStroke(1.dp, if (sel) MoazenGold else MoazenCardBorder),
                                                        modifier = Modifier
                                                            .weight(1f)
                                                            .clip(RoundedCornerShape(10.dp))
                                                            .clickable {
                                                                salawatRepeatUnit = uKey
                                                                prefs.salawatRepeatUnit = uKey
                                                                val clamped = (salawatIntervalStr.toIntOrNull() ?: 15).coerceIn(1, 240)
                                                                salawatIntervalStr = clamped.toString()
                                                                prefs.salawatRepeatInterval = clamped
                                                                coroutineScope.launch(Dispatchers.IO) {
                                                                    BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                                                }
                                                            }
                                                    ) {
                                                        Text(
                                                            text = uLabel,
                                                            color = if (sel) TextOnAccent else MoazenInkPrimary,
                                                            fontSize = 12.sp,
                                                            fontWeight = FontWeight.Bold,
                                                            textAlign = TextAlign.Center,
                                                            modifier = Modifier.padding(vertical = 12.dp)
                                                        )
                                                    }
                                                }
                                            }
                                        }
                                    }

                                    HorizontalDivider(color = MoazenCardBorder, thickness = 1.dp)

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = "بدء تلقائي بعد إقامة الفجر حتى 00:00",
                                                color = MoazenInkPrimary,
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                            Text(
                                                text = if (salawatAutoAfterFajr)
                                                    "يعمل تلقائيًا بعد إقامة الفجر ويتوقف منتصف الليل"
                                                else
                                                    "نطاق يدوي: من $salawatStartTime إلى $salawatEndTime",
                                                color = MoazenInkMuted,
                                                fontSize = 10.5.sp
                                            )
                                        }
                                        Switch(
                                            checked = salawatAutoAfterFajr,
                                            onCheckedChange = {
                                                salawatAutoAfterFajr = it
                                                prefs.salawatAutoAfterFajrIqama = it
                                                coroutineScope.launch(Dispatchers.IO) {
                                                    BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                                }
                                            },
                                            colors = SwitchDefaults.colors(checkedThumbColor = TextOnAccent, checkedTrackColor = MoazenInkEmerald)
                                        )
                                    }

                                    if (!salawatAutoAfterFajr) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            listOf(
                                                Triple("05:00", "23:59", "05:00 - 00:00"),
                                                Triple("06:00", "23:59", "06:00 - 00:00"),
                                                Triple("08:00", "22:00", "08:00 - 22:00")
                                            ).forEach { (startOpt, endOpt, labelOpt) ->
                                                val sel = salawatStartTime == startOpt && salawatEndTime == endOpt
                                                Surface(
                                                    shape = RoundedCornerShape(8.dp),
                                                    color = if (sel) MuslimPlusPillEmerald else EmeraldSanctuary.copy(alpha = 0.85f),
                                                    border = BorderStroke(1.dp, if (sel) MoazenGold else MoazenCardBorder),
                                                    modifier = Modifier
                                                        .weight(1f)
                                                        .clip(RoundedCornerShape(8.dp))
                                                        .clickable {
                                                            salawatStartTime = startOpt
                                                            salawatEndTime = endOpt
                                                            prefs.salawatTime = startOpt
                                                            prefs.salawatEndTime = endOpt
                                                            coroutineScope.launch(Dispatchers.IO) {
                                                                BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                                            }
                                                        }
                                                ) {
                                                    Text(
                                                        text = labelOpt,
                                                        color = if (sel) TextOnAccent else MoazenInkPrimary,
                                                        fontSize = 10.sp,
                                                        fontWeight = FontWeight.Bold,
                                                        textAlign = TextAlign.Center,
                                                        modifier = Modifier.padding(vertical = 6.dp)
                                                    )
                                                }
                                            }
                                        }
                                    }

                                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text("مستوى صوت الصلاة على النبي:", color = MoazenInkEmerald, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                                            Text("$salawatVolumePercent%", color = MoazenInkPrimary, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                                        }
                                        Slider(
                                            value = salawatVolumePercent.toFloat(),
                                            onValueChange = {
                                                salawatVolumePercent = it.toInt().coerceIn(0, 100)
                                                prefs.salawatVolumePercent = salawatVolumePercent
                                            },
                                            onValueChangeFinished = {
                                                coroutineScope.launch(Dispatchers.IO) {
                                                    BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                                }
                                            },
                                            valueRange = 0f..100f,
                                            colors = SliderDefaults.colors(
                                                thumbColor = MoazenInkEmerald,
                                                activeTrackColor = MoazenInkEmerald,
                                                inactiveTrackColor = MoazenCardBorder
                                            )
                                        )
                                    }
                                }
                            }
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("أذكار الصباح (الساعة ${prefs.morningAzkarTime}):", color = MoazenInkPrimary, fontSize = 13.sp)
                            Switch(
                                checked = morningAzkarEnabled,
                                onCheckedChange = {
                                    morningAzkarEnabled = it
                                    prefs.morningAzkarEnabled = it
                                    coroutineScope.launch(Dispatchers.IO) {
                                        BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                    }
                                },
                                colors = SwitchDefaults.colors(checkedThumbColor = TextOnAccent, checkedTrackColor = MoazenInkEmerald)
                            )
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("أذكار المساء (الساعة ${prefs.eveningAzkarTime}):", color = MoazenInkPrimary, fontSize = 13.sp)
                            Switch(
                                checked = eveningAzkarEnabled,
                                onCheckedChange = {
                                    eveningAzkarEnabled = it
                                    prefs.eveningAzkarEnabled = it
                                    coroutineScope.launch(Dispatchers.IO) {
                                        BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                    }
                                },
                                colors = SwitchDefaults.colors(checkedThumbColor = TextOnAccent, checkedTrackColor = MoazenInkEmerald)
                            )
                        }

                        MoazenSubWidgetBox(
                            cornerRadius = 12.dp,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalArrangement = Arrangement.spacedBy(2.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text("مستوى صوت أذكار الصباح والمساء:", color = MoazenInkEmerald, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                                    Text("$azkarVolumePercent%", color = MoazenInkPrimary, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                                }
                                Slider(
                                    value = azkarVolumePercent.toFloat(),
                                    onValueChange = {
                                        azkarVolumePercent = it.toInt().coerceIn(0, 100)
                                        prefs.azkarVolumePercent = azkarVolumePercent
                                    },
                                    onValueChangeFinished = {
                                        coroutineScope.launch(Dispatchers.IO) {
                                            BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                        }
                                    },
                                    valueRange = 0f..100f,
                                    colors = SliderDefaults.colors(
                                        thumbColor = MoazenInkEmerald,
                                        activeTrackColor = MoazenInkEmerald,
                                        inactiveTrackColor = MoazenCardBorder
                                    )
                                )
                            }
                        }

                        Text("معاينة فورية للأصوات:", color = MoazenInkEmerald, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedButton(
                                onClick = { launchAudioTest("azkar_sabah", "أذكار الصباح", "morningAzkar", azkarVolumePercent) },
                                border = BorderStroke(1.dp, MoazenCardBorder),
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 6.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Icon(Icons.Default.PlayArrow, contentDescription = null, tint = MoazenInkEmerald, modifier = Modifier.size(15.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("أذكار الصباح", color = MoazenInkPrimary, fontSize = 11.sp, maxLines = 1)
                            }
                            OutlinedButton(
                                onClick = { launchAudioTest("azkar_massa", "أذكار المساء", "eveningAzkar", azkarVolumePercent) },
                                border = BorderStroke(1.dp, MoazenCardBorder),
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 6.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Icon(Icons.Default.PlayArrow, contentDescription = null, tint = MoazenInkEmerald, modifier = Modifier.size(15.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("أذكار المساء", color = MoazenInkPrimary, fontSize = 11.sp, maxLines = 1)
                            }
                        }
                        OutlinedButton(
                            onClick = { launchAudioTest("salawat_1", "الصلاة على النبي ﷺ", "salawat", salawatVolumePercent) },
                            border = BorderStroke(1.dp, MoazenCardBorder),
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 6.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Default.PlayArrow, contentDescription = null, tint = MoazenInkEmerald, modifier = Modifier.size(15.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("تجربة صوت الصلاة على النبي ﷺ ($salawatVolumePercent%)", color = MoazenInkPrimary, fontSize = 11.sp, maxLines = 1)
                        }

                        HorizontalDivider(color = MoazenCardBorder, thickness = 1.dp)

                        Text("معاينة نصوص الأذكار (للقراءة فقط):", color = MoazenInkEmerald, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Button(
                                onClick = { azkarPreviewCategory = "sabah" },
                                colors = ButtonDefaults.buttonColors(containerColor = MuslimPlusPillEmerald),
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Icon(Icons.Default.WbSunny, contentDescription = null, tint = TextOnAccent, modifier = Modifier.size(15.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("معاينة أذكار الصباح", color = TextOnAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            OutlinedButton(
                                onClick = { azkarPreviewCategory = "masaa" },
                                border = BorderStroke(1.dp, MoazenGold),
                                colors = ButtonDefaults.outlinedButtonColors(containerColor = EmeraldSanctuary.copy(alpha = 0.9f)),
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Icon(Icons.Default.NightsStay, contentDescription = null, tint = MoazenGoldDark, modifier = Modifier.size(15.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("معاينة أذكار المساء", color = MoazenInkEmerald, fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                        }
                    }
                }
        }

        // Section 7: Ramadan Settings
        if (expandedSection == 7) {
            SettingsCollapsibleCard(
                title = "7. إعدادات رمضان والسحور",
                icon = Icons.Default.NightsStay,
                iconResId = R.drawable.ic_settings_ramadan,
                isExpanded = true,
                onToggle = { toggleSection(7) },
                modifier = Modifier.padding(horizontal = 14.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("تنبيه نداء المسحراتي قبل الفجر:", color = MoazenInkPrimary, fontSize = 13.sp)
                        Switch(
                            checked = musaharatiEnabled,
                            onCheckedChange = {
                                musaharatiEnabled = it
                                prefs.musaharatiEnabled = it
                                coroutineScope.launch(Dispatchers.IO) {
                                    BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                                }
                            },
                            colors = SwitchDefaults.colors(checkedThumbColor = TextOnAccent, checkedTrackColor = MoazenInkEmerald)
                        )
                    }

                    HorizontalDivider(color = MoazenCardBorder, thickness = 1.dp)

                    Text(
                        text = "معاينة واختيار نغمة المسحراتي:",
                        color = MoazenInkEmerald,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold
                    )

                    val musaharatiTracks = remember {
                        listOf(
                            Triple("musaharati_1", "أغنية المسحراتي الرمضانية للأطفال", "«اصحى يا نايم وصحي النوم ده احنا بقينا في شهر الصوم..»"),
                            Triple("musaharati_2", "مسحراتي التراث - الشيخ سيد مكاوي", "«اصحى يا نايم وحد الدايم.. مسحراتي أنادي أهل الزمن من حارتي»")
                        )
                    }

                    musaharatiTracks.forEach { (trackId, trackTitle, trackDesc) ->
                        val isPendingSelected = pendingMusaharatiAudio == trackId
                        val isSavedCurrent = savedMusaharatiAudio == trackId
                        val isThisActive = musaharatiPreviewTrackId == trackId
                        val isThisPlaying = isThisActive && playerIsPlaying
                        val durationLabel = musaharatiDurations[trackId]

                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(if (isPendingSelected) EmeraldCardMid else EmeraldSanctuary.copy(alpha = 0.85f))
                                .border(
                                    width = if (isPendingSelected) 1.5.dp else 1.dp,
                                    color = if (isPendingSelected) MoazenInkEmerald else MoazenCardBorder,
                                    shape = RoundedCornerShape(12.dp)
                                )
                                .clickable { pendingMusaharatiAudio = trackId }
                                .padding(10.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                RadioButton(
                                    selected = isPendingSelected,
                                    onClick = { pendingMusaharatiAudio = trackId },
                                    colors = RadioButtonDefaults.colors(selectedColor = MoazenInkEmerald)
                                )
                                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Text(
                                            text = trackTitle,
                                            color = MoazenInkPrimary,
                                            fontSize = 12.5.sp,
                                            fontWeight = FontWeight.Bold,
                                            modifier = Modifier.weight(1f, fill = false),
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        if (!durationLabel.isNullOrBlank()) {
                                            Surface(
                                                shape = RoundedCornerShape(6.dp),
                                                color = EmeraldCardDark,
                                                border = BorderStroke(0.75.dp, MoazenGold.copy(alpha = 0.55f))
                                            ) {
                                                Text(
                                                    text = durationLabel,
                                                    color = MoazenGoldDark,
                                                    fontSize = 10.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 1.dp)
                                                )
                                            }
                                        }
                                    }
                                    Text(
                                        text = trackDesc,
                                        color = MoazenInkMuted,
                                        fontSize = 10.5.sp,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    if (isSavedCurrent) {
                                        Text(
                                            text = "المعتمد حاليًا",
                                            color = MoazenInkEmerald,
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                }
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.End,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                OutlinedButton(
                                    onClick = {
                                        if (isThisActive) {
                                            NativeAudioPlayerManager.togglePlayPause()
                                        } else {
                                            musaharatiPreviewTrackId = trackId
                                            NativeAudioPlayerManager.playAssetAudio(
                                                context = context,
                                                assetPath = "audio/${trackId}.mp3",
                                                title = trackTitle,
                                                subtitle = "معاينة صوت المسحراتي"
                                            )
                                        }
                                    },
                                    border = BorderStroke(1.dp, if (isThisActive) MoazenInkEmerald else MoazenGold.copy(alpha = 0.6f)),
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                    shape = RoundedCornerShape(8.dp)
                                ) {
                                    Icon(
                                        imageVector = if (isThisPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                                        contentDescription = null,
                                        tint = MoazenInkEmerald,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text(
                                        text = when {
                                            isThisPlaying -> "إيقاف مؤقت"
                                            isThisActive -> "متابعة"
                                            else -> "تشغيل"
                                        },
                                        color = MoazenInkEmerald,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }

                                if (isThisActive) {
                                    Spacer(modifier = Modifier.width(6.dp))
                                    OutlinedButton(
                                        onClick = {
                                            NativeAudioPlayerManager.stop()
                                            musaharatiPreviewTrackId = null
                                        },
                                        border = BorderStroke(1.dp, ErrorRed.copy(alpha = 0.65f)),
                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                        shape = RoundedCornerShape(8.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.Stop,
                                            contentDescription = null,
                                            tint = ErrorRed,
                                            modifier = Modifier.size(15.dp)
                                        )
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text("إيقاف", color = ErrorRed, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    }

                    Button(
                        onClick = {
                            prefs.musaharatiAudio = pendingMusaharatiAudio
                            savedMusaharatiAudio = pendingMusaharatiAudio
                            coroutineScope.launch(Dispatchers.IO) {
                                BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                            }
                            Toast.makeText(context, "تم حفظ واختيار صوت المسحراتي بنجاح", Toast.LENGTH_SHORT).show()
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (pendingMusaharatiAudio != savedMusaharatiAudio) MuslimPlusPillEmerald else MoazenInkEmerald
                        ),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Default.Check, contentDescription = null, tint = TextOnAccent, modifier = Modifier.size(17.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (pendingMusaharatiAudio != savedMusaharatiAudio) "حفظ واختيار الصوت" else "تم حفظ هذا الصوت ✓",
                            color = TextOnAccent,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }

        // Section 8: Transparent Privacy Policy & Data Disclosure
        if (expandedSection == 8) {
            SettingsCollapsibleCard(
                title = if (isEnglish) "8. Privacy Policy & Data Safety" else "8. سياسة الخصوصية وحماية البيانات",
                icon = Icons.Default.PrivacyTip,
                iconResId = R.drawable.ic_settings_privacy,
                isExpanded = true,
                onToggle = { toggleSection(8) },
                modifier = Modifier.padding(horizontal = 14.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = if (isEnglish)
                            "Rafeeq Al-Muslim operates offline-first with ZERO ads, ZERO ad trackers, ZERO user accounts, and ZERO data selling:"
                        else
                            "يعمل تطبيق رفيق المسلم بمنهجية العمل المحلي أولًا (Offline-First) دون أي إعلانات أو تتبع إعلاني أو حسابات تسجيل أو بيع للبيانات:",
                        color = MoazenInkEmerald,
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Bold,
                        lineHeight = 18.sp
                    )
                    Text(
                        text = if (isEnglish)
                            "• On-Device Storage: Prayer times, Qibla calculations, Azkar, bookmarks, and settings are computed and stored locally on your device.\n" +
                                "• Optional Location (GPS / City Search): Your coordinates or search query are sent via HTTPS to OpenStreetMap Nominatim only when you request GPS reverse-geocoding or online city search.\n" +
                                "• Optional Microphone (Smart Sheikh): Microphone audio is recorded ONLY when you press Record and submitted exclusively if you choose AI recitation feedback.\n" +
                                "• Optional Media Streams: Quran MP3 streaming (mp3quran.net / everyayah.com) and wallpapers (Wikimedia / Pexels) use HTTPS only when accessed online."
                        else
                            "• التخزين المحلي: تُحسب مواقيت الصلاة واتجاه القبلة والأذكار والإشارات المرجعية وتُحفظ محليًا على جهازك.\n" +
                                "• الموقع الجغرافي الاختياري (GPS والبحث): لا تُرسل إحداثياتك إلا عند طلبك المباشر لتحديد الموقع أو البحث عن مدينة عبر OpenStreetMap (HTTPS) لترجمة اسم المدينة فقط.\n" +
                                "• الميكروفون الاختياري (معلم القرآن «شيخي»): لا يتم التسجيل إلا عند ضغطك على زر التسميع، ولا يُرسل التسجيل الصوتي للتحليل إلا بمبادرة منك.\n" +
                                "• المحتوى الاختياري عبر الإنترنت: بث تلاوات المصحف (mp3quran.net / everyayah.com) والخلفيات (Wikimedia / Pexels) يتم عبر اتصال مشفّر HTTPS عند استخدامها.",
                        color = MoazenInkMuted,
                        fontSize = 11.5.sp,
                        lineHeight = 18.sp
                    )
                }
            }
        }

        // Section 9: About App (حول التطبيق)
        if (expandedSection == 9) {
            SettingsCollapsibleCard(
                title = "9. حول التطبيق",
                icon = Icons.Default.Info,
                iconResId = R.drawable.ic_rafeeq_app_icon,
                isExpanded = true,
                onToggle = { toggleSection(9) },
                modifier = Modifier.padding(horizontal = 14.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = "تطبيق رفيق المسلم (الإصدار 2.2.0)",
                        color = MoazenInkEmerald,
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp
                    )
                    Text(
                        text = "تطبيق إسلامي شامل صدقة جارية خالصة لوجه الله تعالى بدون أي إعلانات.",
                        color = MoazenInkPrimary,
                        fontSize = 12.sp
                    )
                    Text(
                        text = "• المصادر المعتمدة: القرآن الكريم والتفسير الميسر (مجمع الملك فهد)، صحيح البخاري ومسلم، وحصن المسلم.",
                        color = MoazenInkMuted,
                        fontSize = 11.sp,
                        lineHeight = 17.sp
                    )
                    Text(
                        text = "• المزايا: مواقيت فلكية دقيقة، أذان في الخلفية وعلى شاشة القفل، GPS هجين، 211 دولة وإقليمًا، ومُعلّم القرآن الذكي «شيخي».",
                        color = MoazenInkMuted,
                        fontSize = 11.sp,
                        lineHeight = 17.sp
                    )
                }
            }
        }

        // Section 10: Storage & Reset
        if (expandedSection == 10) {
            SettingsCollapsibleCard(
                title = "10. تسجيل الخروج وإعادة الضبط",
                icon = Icons.Default.CleaningServices,
                iconResId = R.drawable.ic_settings_logout,
                isExpanded = true,
                onToggle = { toggleSection(10) },
                modifier = Modifier.padding(horizontal = 14.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "تنظيف الملفات المؤقتة فقط دون المساس بالمفضلات أو المحفوظات:",
                        color = MoazenInkMuted,
                        fontSize = 12.sp
                    )
                    Button(
                        onClick = {
                            val freed = MediaFileManager.cleanTemporaryCache(context)
                            Toast.makeText(context, "تم تنظيف $freed بايت من الملفات المؤقتة بنجاح", Toast.LENGTH_SHORT).show()
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = MuslimPlusPillEmerald),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("تنظيف الذاكرة المؤقتة (Cache Cleanup)", color = TextOnAccent, fontWeight = FontWeight.Bold)
                    }

                    HorizontalDivider(color = MoazenCardBorder, thickness = 1.dp)

                    Text(
                        text = "إعادة ضبط الموقع والإشعارات إلى الإعدادات الافتراضية الآمنة:",
                        color = MoazenInkMuted,
                        fontSize = 12.sp
                    )
                    OutlinedButton(
                        onClick = { showResetConfirmDialog = true },
                        border = BorderStroke(1.dp, ErrorRed.copy(alpha = 0.65f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Default.RestartAlt, contentDescription = null, tint = ErrorRed, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("إعادة ضبط إعدادات التطبيق", color = ErrorRed, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
                }
            }
        }
    }

    if (azkarPreviewCategory != null) {
        val previewItems = remember(azkarPreviewCategory) {
            if (azkarPreviewCategory == "sabah") NativeDataManager.sampleMorningAzkar
            else NativeDataManager.sampleEveningAzkar
        }
        val isMorning = azkarPreviewCategory == "sabah"
        Dialog(
            onDismissRequest = { azkarPreviewCategory = null },
            properties = DialogProperties(usePlatformDefaultWidth = false)
        ) {
            Surface(
                shape = RoundedCornerShape(22.dp),
                color = EmeraldSanctuary,
                border = BorderStroke(1.5.dp, MoazenGold),
                modifier = Modifier
                    .fillMaxWidth(0.94f)
                    .fillMaxHeight(0.84f)
            ) {
                Column(modifier = Modifier.fillMaxSize()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(MuslimPlusPillEmerald)
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(
                                imageVector = if (isMorning) Icons.Default.WbSunny else Icons.Default.NightsStay,
                                contentDescription = null,
                                tint = TextOnAccent,
                                modifier = Modifier.size(20.dp)
                            )
                            Column {
                                Text(
                                    text = if (isMorning) "معاينة أذكار الصباح المباركة" else "معاينة أذكار المساء المباركة",
                                    color = TextOnAccent,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "للقراءة والمعاينة فقط • ${previewItems.size} أذكار",
                                    color = TextOnAccent.copy(alpha = 0.85f),
                                    fontSize = 10.5.sp
                                )
                            }
                        }
                        IconButton(onClick = { azkarPreviewCategory = null }) {
                            Icon(Icons.Default.Close, contentDescription = "إغلاق", tint = TextOnAccent)
                        }
                    }

                    Text(
                        text = "معاينة للقراءة فقط — لا تؤثر على عدّاد الأذكار أو التنبيهات المجدولة.",
                        color = MoazenInkEmerald,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(EmeraldCardDark)
                            .padding(horizontal = 14.dp, vertical = 8.dp)
                    )

                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .verticalScroll(rememberScrollState())
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        previewItems.forEachIndexed { idx, zikr ->
                            MoazenWidgetCard(
                                cornerRadius = 16.dp,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(
                                    modifier = Modifier.padding(12.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            text = "ذكر رقم ${idx + 1}",
                                            color = MoazenInkEmerald,
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                        Surface(
                                            shape = RoundedCornerShape(10.dp),
                                            color = MuslimPlusPillEmerald
                                        ) {
                                            Text(
                                                text = "التكرار: ${zikr.count} ${if (zikr.count == 1) "مرة" else "مرات"}",
                                                color = TextOnAccent,
                                                fontSize = 10.sp,
                                                fontWeight = FontWeight.Bold,
                                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                            )
                                        }
                                    }
                                    Text(
                                        text = zikr.textArabic,
                                        color = MoazenInkPrimary,
                                        fontSize = 16.sp,
                                        lineHeight = 26.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                    if (zikr.fadl.isNotBlank()) {
                                        Text(
                                            text = "الفضل: ${zikr.fadl}",
                                            color = MoazenInkEmerald,
                                            fontSize = 11.5.sp,
                                            fontWeight = FontWeight.Medium
                                        )
                                    }
                                    if (zikr.source.isNotBlank()) {
                                        Text(
                                            text = "المصدر: ${zikr.source}",
                                            color = MoazenInkMuted,
                                            fontSize = 10.sp
                                        )
                                    }
                                }
                            }
                        }
                    }

                    Button(
                        onClick = { azkarPreviewCategory = null },
                        colors = ButtonDefaults.buttonColors(containerColor = MuslimPlusPillEmerald),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(12.dp)
                    ) {
                        Text("إغلاق المعاينة", color = TextOnAccent, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }

    if (showResetConfirmDialog) {
        AlertDialog(
            onDismissRequest = { showResetConfirmDialog = false },
            containerColor = MoazenCardEnd,
            title = {
                Text("تأكيد إعادة الضبط", color = MoazenInkEmerald, fontWeight = FontWeight.Bold)
            },
            text = {
                Text(
                    "هل تريد استعادة إعدادات الموقع والتنبيهات الافتراضية؟",
                    color = MoazenInkMuted,
                    fontSize = 13.sp
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        prefs.cityName = "مكة المكرمة"
                        prefs.latitude = 21.4225
                        prefs.longitude = 39.8262
                        prefs.cityTimezoneId = "Asia/Riyadh"
                        prefs.calculationMethod = "umm_al_qura"
                        prefs.azanVoice = "makkah"
                        prefs.salawatEnabled = true
                        prefs.salawatRepeatInterval = 15
                        prefs.salawatRepeatUnit = "minutes"
                        prefs.salawatRepeatType = "repeat"
                        selectedCityName = prefs.cityName
                        currentLat = prefs.latitude
                        currentLng = prefs.longitude
                        salawatEnabled = true
                        salawatIntervalStr = "15"
                        salawatRepeatUnit = "minutes"
                        salawatRepeatType = "repeat"
                        showResetConfirmDialog = false
                        coroutineScope.launch(Dispatchers.IO) {
                            BootReceiver.recalculateAndScheduleAll(context.applicationContext)
                        }
                        Toast.makeText(context, "تمت استعادة الإعدادات الافتراضية بنجاح", Toast.LENGTH_SHORT).show()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = ErrorRed)
                ) {
                    Text("إعادة الضبط", color = TextOnAccent, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showResetConfirmDialog = false }) {
                    Text("إلغاء", color = MoazenInkEmerald, fontWeight = FontWeight.Bold)
                }
            }
        )
    }
}

private data class CompactSettingsTileItem(
    val index: Int,
    val title: String,
    val subtitle: String,
    val icon: ImageVector,
    @DrawableRes val iconResId: Int? = null
)

@Composable
private fun CompactSettingsOverviewGrid(
    selectedCityName: String,
    selectedLanguage: String,
    onSelectSection: (Int) -> Unit
) {
    val isEnglish = selectedLanguage == "en"
    val items = remember(selectedCityName, selectedLanguage) {
        if (isEnglish) {
            listOf(
                CompactSettingsTileItem(1, "Profile & Stats", "Khatma & Tasbih Totals", Icons.Default.Person, R.drawable.ic_settings_profile),
                CompactSettingsTileItem(2, "App Permissions", "Alarms, Notifications & Battery", Icons.Default.Security, R.drawable.ic_settings_permissions),
                CompactSettingsTileItem(3, "Location & Time", selectedCityName, Icons.Default.LocationOn, R.drawable.ic_settings_location),
                CompactSettingsTileItem(4, "Language & RTL/LTR", "English (LTR)", Icons.Default.Language, R.drawable.ic_settings_language),
                CompactSettingsTileItem(5, "Azan & Iqama Audio", "Muezzins & Audio Tester", Icons.Default.VolumeUp, R.drawable.ic_settings_azan),
                CompactSettingsTileItem(6, "Azkar & Salawat", "Morning, Evening & Salawat", Icons.Default.Alarm, R.drawable.ic_settings_azkar),
                CompactSettingsTileItem(7, "Ramadan & Suhoor", "Musaharati & Imsak", Icons.Default.NightsStay, R.drawable.ic_settings_ramadan),
                CompactSettingsTileItem(8, "Privacy Policy", "Transparent Data Disclosure", Icons.Default.PrivacyTip, R.drawable.ic_settings_privacy),
                CompactSettingsTileItem(9, "About Rafeeq Al-Muslim", "Version & Trusted Sources", Icons.Default.Info, R.drawable.ic_rafeeq_app_icon),
                CompactSettingsTileItem(10, "Storage & Reset", "Cache Cleanup & Defaults", Icons.Default.CleaningServices, R.drawable.ic_settings_logout)
            )
        } else {
            listOf(
                CompactSettingsTileItem(1, "الملف الشخصي", "الإحصائيات والختمة", Icons.Default.Person, R.drawable.ic_settings_profile),
                CompactSettingsTileItem(2, "الأذونات والصلاحيات", "البطارية والتنبيهات", Icons.Default.Security, R.drawable.ic_settings_permissions),
                CompactSettingsTileItem(3, "تحديد الموقع والوقت", selectedCityName, Icons.Default.LocationOn, R.drawable.ic_settings_location),
                CompactSettingsTileItem(4, "اختيار اللغة", "العربية (RTL)", Icons.Default.Language, R.drawable.ic_settings_language),
                CompactSettingsTileItem(5, "إعدادات الأذان والإقامة", "الأصوات والاختبار", Icons.Default.VolumeUp, R.drawable.ic_settings_azan),
                CompactSettingsTileItem(6, "التحكم في الأذكار", "الصباح والمساء", Icons.Default.Alarm, R.drawable.ic_settings_azkar),
                CompactSettingsTileItem(7, "إعدادات رمضان والسحور", "المسحراتي والإمساك", Icons.Default.NightsStay, R.drawable.ic_settings_ramadan),
                CompactSettingsTileItem(8, "سياسة الخصوصية", "إفصاح شفاف دون تتبع", Icons.Default.PrivacyTip, R.drawable.ic_settings_privacy),
                CompactSettingsTileItem(9, "حول التطبيق", "الإصدار والمصادر", Icons.Default.Info, R.drawable.ic_rafeeq_app_icon),
                CompactSettingsTileItem(10, "تسجيل الخروج وإعادة الضبط", "التخزين والإعدادات", Icons.Default.CleaningServices, R.drawable.ic_settings_logout)
            )
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        items.forEach { item ->
            MoazenWidgetCard(
                cornerRadius = 12.dp,
                elevation = 2.dp,
                onClick = { onSelectSection(item.index) },
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 40.dp)
                        .padding(horizontal = 10.dp, vertical = 5.5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(7.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(26.dp)
                            .clip(RoundedCornerShape(7.dp))
                            .border(1.dp, MoazenCardBorder, RoundedCornerShape(7.dp)),
                        contentAlignment = Alignment.Center
                    ) {
                        if (item.iconResId != null) {
                            Image(
                                painter = painterResource(id = item.iconResId),
                                contentDescription = item.title,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                        } else {
                            Icon(
                                imageVector = item.icon,
                                contentDescription = null,
                                tint = MoazenInkEmerald,
                                modifier = Modifier.size(15.dp)
                            )
                        }
                    }

                    Box(
                        modifier = Modifier
                            .size(20.dp)
                            .clip(CircleShape)
                            .background(MuslimPlusBadgeGreen),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "${item.index}",
                            color = MoazenInkEmerald,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1
                        )
                    }

                    Column(modifier = Modifier.weight(1f)) {
                        @Suppress("DEPRECATION")
                        Text(
                            text = item.title,
                            color = MoazenInkEmerald,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            style = TextStyle(
                                lineHeight = 14.sp,
                                platformStyle = PlatformTextStyle(includeFontPadding = false)
                            )
                        )
                        @Suppress("DEPRECATION")
                        Text(
                            text = item.subtitle,
                            color = MoazenInkMuted,
                            fontSize = 9.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            style = TextStyle(
                                lineHeight = 11.sp,
                                platformStyle = PlatformTextStyle(includeFontPadding = false)
                            )
                        )
                    }

                    Box(
                        modifier = Modifier
                            .size(21.dp)
                            .clip(CircleShape)
                            .background(MoazenSubCardBg)
                            .border(1.dp, MoazenCardBorder, CircleShape),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = if (isEnglish) Icons.Default.ChevronRight else Icons.Default.ChevronLeft,
                            contentDescription = null,
                            tint = MoazenInkEmerald,
                            modifier = Modifier.size(13.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun LocationDetailRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(text = label, color = MoazenInkMuted, fontSize = 11.sp)
        Spacer(modifier = Modifier.width(8.dp))
        Text(
            text = value,
            color = MoazenInkPrimary,
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold,
            textAlign = TextAlign.End
        )
    }
}

@Composable
private fun CitySelectionRow(
    city: CityLocation,
    isSelected: Boolean,
    onSelect: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(8.dp))
            .background(if (isSelected) MoazenInkEmerald else EmeraldSanctuary.copy(alpha = 0.85f))
            .border(1.dp, if (isSelected) MoazenInkEmerald else MoazenCardBorder, RoundedCornerShape(8.dp))
            .clickable(onClick = onSelect)
            .padding(10.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "${city.nameAr} - ${city.country}",
                    color = if (isSelected) TextOnAccent else MoazenInkPrimary,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold
                )
                if (city.isCachedOnline) {
                    Surface(
                        shape = RoundedCornerShape(4.dp),
                        color = if (isSelected) EmeraldSanctuary.copy(alpha = 0.22f) else MoazenGold.copy(alpha = 0.22f)
                    ) {
                        Text(
                            text = "أونلاين",
                            color = if (isSelected) TextOnAccent else MoazenGoldDark,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp)
                        )
                    }
                }
            }
            val subLine = listOfNotNull(
                city.stateAr.takeIf { it.isNotBlank() },
                city.district.takeIf { it.isNotBlank() },
                city.nameEn.takeIf { it.isNotBlank() }
            ).joinToString(" • ")
            if (subLine.isNotEmpty()) {
                Text(
                    text = subLine,
                    color = if (isSelected) TextOnAccent.copy(alpha = 0.82f) else MoazenInkMuted,
                    fontSize = 10.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
        Text(
            text = when (city.recommendedCalcMethod) {
                "egypt" -> "المصرية"
                "mwl" -> "الرابطة"
                "isna" -> "أمريكا ش"
                "karachi" -> "كراتشي"
                "dubai" -> "الخليج"
                else -> "أم القرى"
            },
            color = if (isSelected) TextOnAccent else MoazenGoldDark,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold
        )
    }
}

@Composable
private fun PermissionStatusLine(
    label: String,
    granted: Boolean,
    falseText: String = "مطلوب التفعيل",
    falseColor: Color = ErrorRed
) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, color = MoazenInkPrimary, fontSize = 12.sp)
        Text(
            if (granted) "مفعّل ✓" else falseText,
            color = if (granted) MoazenInkEmerald else falseColor,
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold
        )
    }
}

@Composable
fun SettingsCollapsibleCard(
    title: String,
    icon: ImageVector,
    isExpanded: Boolean,
    onToggle: () -> Unit,
    @DrawableRes iconResId: Int? = null,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit
) {
    MoazenWidgetCard(
        cornerRadius = 16.dp,
        modifier = modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onToggle() },
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    Box(
                        modifier = Modifier
                            .size(48.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .border(1.5.dp, MoazenGold, RoundedCornerShape(12.dp)),
                        contentAlignment = Alignment.Center
                    ) {
                        if (iconResId != null) {
                            Image(
                                painter = painterResource(id = iconResId),
                                contentDescription = title,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                        } else {
                            Icon(
                                imageVector = icon,
                                contentDescription = null,
                                tint = MoazenInkEmerald,
                                modifier = Modifier.size(28.dp)
                            )
                        }
                    }
                    Spacer(modifier = Modifier.width(12.dp))
                    Text(
                        text = title,
                        color = MoazenInkPrimary,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
                Icon(
                    imageVector = if (isExpanded) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                    contentDescription = null,
                    tint = MoazenInkMuted
                )
            }

            AnimatedVisibility(visible = isExpanded) {
                Column(modifier = Modifier.padding(top = 14.dp)) {
                    HorizontalDivider(color = MoazenCardBorder, thickness = 1.dp)
                    Spacer(modifier = Modifier.height(14.dp))
                    content()
                }
            }
        }
    }
}
