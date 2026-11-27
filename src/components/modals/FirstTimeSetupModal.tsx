import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Sparkles,
  MapPin,
  Volume2,
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Compass,
  Check,
  Globe,
  ShieldCheck,
  Languages,
  Layers,
  BatteryCharging,
  Smartphone,
  Moon,
  Sun,
  RefreshCw,
  AlertCircle,
  Play,
  Square,
  VolumeX,
  Sliders,
} from 'lucide-react';
import { AppSoundPreferences, AppSoundSectionKey, CityLocation, DstMode, SectionAudioConfig, UserProfile } from '../../types';
import {
  CITIES_LIST,
  CALCULATION_METHODS,
  normalizeCalculationMethodId,
  getSavedDstMode,
  setSavedDstMode,
} from '../../utils/prayerTimes';
import {
  searchWorldCities,
  getWorldCountries,
  getWorldRegionsForCountry,
  searchGlobalLocationsOnline,
  savePersistentLocation,
  WorldCity,
} from '../../data/worldCitiesData';
import { EGYPT_GOVERNORATES_DATA } from '../../data/egyptLocationsData';
import {
  AZAN_VOICES,
  FAJR_AZAN_VOICES,
  IQAMA_VOICES,
  MORNING_AZKAR_AUDIO_OPTIONS,
  EVENING_AZKAR_AUDIO_OPTIONS,
  PRE_PRAYER_AUDIO_OPTIONS,
  QURAN_RECITERS,
  SALAWAT_AUDIO_OPTIONS,
  DUHA_AUDIO_FILE,
  soundService,
} from '../../utils/audioPlayer';
import { getPrayerConfig, saveStoredPrayerConfigs } from '../../utils/prayerSettings';
import { reminderScheduler } from '../../utils/reminderScheduler';
import {
  AppLanguage,
  SUPPORTED_LANGUAGES,
  getSavedLanguage,
  setSavedLanguage,
  getTranslation,
  getLanguageDirection,
} from '../../utils/i18n';
import {
  isSmartAzanWidgetEnabled,
  setSmartAzanWidgetEnabled,
} from './SmartAzanIqamaWidget';
import { markFirstRunPermissionsSeen } from './PermissionsModal';
import {
  ManagedPermissionKey,
  PermissionStateMap,
  FirstTimeExtendedSettings,
  getExtendedSetupSettings,
  saveExtendedSetupSettings,
  getSavedPermissionsState,
  verifyAllPermissionsStatus,
  requestOrOpenSpecificPermission,
} from '../../utils/androidPermissionsManager';

interface FirstTimeSetupModalProps {
  isOpen: boolean;
  onComplete: () => void;
  user?: UserProfile;
  onUpdateCity?: (city: CityLocation) => void;
  onUpdateAzanVoice?: (voice: string) => void;
  onUpdateIqamaVoice?: (voice: string) => void;
  onToggleAutoPlayAzan?: (enabled: boolean) => void;
  onUpdateDstMode?: (mode: DstMode) => void;
  onUpdateLanguage?: (lang: AppLanguage) => void;
  onUpdateUser?: (updater: (prev: UserProfile) => UserProfile) => void;
}

export const FirstTimeSetupModal: React.FC<FirstTimeSetupModalProps> = ({
  isOpen,
  onComplete,
  user,
  onUpdateCity,
  onToggleAutoPlayAzan,
  onUpdateDstMode,
  onUpdateLanguage,
  onUpdateUser,
}) => {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);

  // Extended Setup Settings (auto-saved on every change)
  const [extSettings, setExtSettings] = useState<FirstTimeExtendedSettings>(() =>
    getExtendedSetupSettings()
  );

  // Permissions state (auto-verified on mount & on return from phone settings)
  const [permState, setPermState] = useState<PermissionStateMap>(() =>
    getSavedPermissionsState()
  );
  const [attemptedPerms, setAttemptedPerms] = useState<Record<string, boolean>>({});
  const [skippedPerms, setSkippedPerms] = useState<Record<string, boolean>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [privacyError, setPrivacyError] = useState<boolean>(false);
  const [showPrivacyDetails, setShowPrivacyDetails] = useState<boolean>(false);

  // Page 1 UI toggles
  const [showLanguagePicker, setShowLanguagePicker] = useState<boolean>(false);
  const [showManualLocationPicker, setShowManualLocationPicker] = useState<boolean>(false);
  const [manualLocationTab, setManualLocationTab] = useState<'egypt' | 'world'>('egypt');
  const [selectedEgyptGovId, setSelectedEgyptGovId] = useState<string>('gov_cairo');
  const [egyptSearchQuery, setEgyptSearchQuery] = useState<string>('');

  const [selectedCity, setSelectedCity] = useState<CityLocation>(
    user?.city || CITIES_LIST[0]
  );
  const [selectedCalcMethod, setSelectedCalcMethod] = useState<string>(() =>
    normalizeCalculationMethodId(user?.calculationMethod || user?.city?.recommendedMethod || 'egypt')
  );
  const [calcMethodManuallyConfirmed, setCalcMethodManuallyConfirmed] = useState<boolean>(
    Boolean(user?.calculationMethodManuallySelected)
  );
  const [appSounds, setAppSounds] = useState<AppSoundPreferences>(() => ({
    fajrAzan: user?.appSounds?.fajrAzan || { enabled: true, trackId: user?.fajrAzanVoice || 'abdulbasit_fajr', volumePercent: 100 },
    regularAzan: user?.appSounds?.regularAzan || { enabled: true, trackId: user?.azanVoice || 'makkah', volumePercent: 100 },
    prePrayer: user?.appSounds?.prePrayer || { enabled: user?.prePrayerReminderEnabled !== false, trackId: 'pre_prayer_15m', volumePercent: 90 },
    azkar: user?.appSounds?.azkar || { enabled: true, trackId: 'azkar_sabah_1', secondaryTrackId: 'azkar_massa_1', volumePercent: 100 },
    tasbihDua: user?.appSounds?.tasbihDua || { enabled: true, trackId: 'salawat_1', volumePercent: 85 },
    quran: user?.appSounds?.quran || { enabled: true, trackId: 'alafasy', volumePercent: 100 },
    otherAlerts: user?.appSounds?.otherAlerts || { enabled: user?.iqamaEnabled !== false, trackId: user?.iqamaVoice || 'iqama_1', secondaryTrackId: 'salawat_1', volumePercent: 85 },
  }));
  const [previewPlayingSection, setPreviewPlayingSection] = useState<AppSoundSectionKey | null>(null);
  const [selectedDstMode] = useState<DstMode>(
    () => user?.dstMode || getSavedDstMode()
  );
  const [selectedLang, setSelectedLang] = useState<AppLanguage>(
    () => user?.language || getSavedLanguage()
  );
  const t = getTranslation(selectedLang);
  const dir = getLanguageDirection(selectedLang);
  const [selectedCountry, setSelectedCountry] = useState<string>('');
  const [selectedState, setSelectedState] = useState<string>('');
  const [citySearch, setCitySearch] = useState('');
  const [onlineResults, setOnlineResults] = useState<WorldCity[]>([]);
  const [onlineSearching, setOnlineSearching] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);

  const worldCountries = useMemo(() => getWorldCountries(), [onlineResults]);
  const worldRegions = useMemo(
    () => (selectedCountry ? getWorldRegionsForCountry(selectedCountry) : []),
    [selectedCountry, onlineResults]
  );
  const filteredCities = useMemo(
    () => searchWorldCities(citySearch, selectedCountry || undefined, selectedState || undefined),
    [citySearch, selectedCountry, selectedState, onlineResults]
  );

  const selectedEgyptGov = useMemo(
    () =>
      EGYPT_GOVERNORATES_DATA.find((g) => g.id === selectedEgyptGovId) ||
      EGYPT_GOVERNORATES_DATA[0],
    [selectedEgyptGovId]
  );

  const filteredEgyptLocations = useMemo(() => {
    const q = egyptSearchQuery.trim().toLowerCase();
    if (!q) return selectedEgyptGov.locations;
    return EGYPT_GOVERNORATES_DATA.flatMap((g) => g.locations).filter(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        loc.nameEn.toLowerCase().includes(q) ||
        loc.governorate.toLowerCase().includes(q)
    );
  }, [egyptSearchQuery, selectedEgyptGov]);

  // Auto-verify permissions on open & when returning from Android settings
  const refreshPermissions = useCallback(async () => {
    const verified = await verifyAllPermissionsStatus();
    setPermState(verified);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    refreshPermissions();

    const handleReturnFromSettings = () => {
      if (document.visibilityState === 'visible') {
        refreshPermissions();
        setStatusMessage('تم التحقق تلقائياً من حالة الأذونات بعد العودة إلى التطبيق ✓');
        setTimeout(() => setStatusMessage(null), 3200);
      }
    };

    window.addEventListener('focus', handleReturnFromSettings);
    window.addEventListener('pageshow', handleReturnFromSettings);
    window.addEventListener('androidPermissionsResume', handleReturnFromSettings);
    document.addEventListener('visibilitychange', handleReturnFromSettings);

    return () => {
      window.removeEventListener('focus', handleReturnFromSettings);
      window.removeEventListener('pageshow', handleReturnFromSettings);
      window.removeEventListener('androidPermissionsResume', handleReturnFromSettings);
      document.removeEventListener('visibilitychange', handleReturnFromSettings);
    };
  }, [isOpen, refreshPermissions]);

  if (!isOpen) return null;

  const updateExt = (
    updater: (prev: FirstTimeExtendedSettings) => FirstTimeExtendedSettings
  ) => {
    setExtSettings((prev) => {
      const next = saveExtendedSetupSettings(updater(prev));
      return next;
    });
  };

  // Handle granting any of the 4 official permissions (Location, Notifications, Overlay, Battery)
  const handleGrantPermission = async (permKey: ManagedPermissionKey) => {
    if (permKey === 'location') setDetectingGps(true);
    setAttemptedPerms((prev) => ({ ...prev, [permKey]: true }));
    setSkippedPerms((prev) => ({ ...prev, [permKey]: false }));

    const result = await requestOrOpenSpecificPermission(permKey, {
      onLocationDetected: (detectedCity) => {
        setSelectedCity(detectedCity);
        savePersistentLocation(detectedCity);
        onUpdateCity?.(detectedCity);
        if (!calcMethodManuallyConfirmed && detectedCity.recommendedMethod) {
          setSelectedCalcMethod(normalizeCalculationMethodId(detectedCity.recommendedMethod));
        }
      },
    });

    if (permKey === 'location') setDetectingGps(false);

    const updated = await verifyAllPermissionsStatus();
    setPermState(updated);
    if (result.message) {
      setStatusMessage(result.message);
      setTimeout(() => setStatusMessage(null), 4000);
    }
  };

  const handleSelectManualCity = (city: CityLocation) => {
    setSelectedCity(city);
    savePersistentLocation(city);
    onUpdateCity?.(city);
    if (!calcMethodManuallyConfirmed && city.recommendedMethod) {
      setSelectedCalcMethod(normalizeCalculationMethodId(city.recommendedMethod));
    }
    setStatusMessage(`تم اختيار وحفظ الموقع يدوياً: ${city.name} (${city.country}) ✓`);
    setTimeout(() => setStatusMessage(null), 2800);
  };

  const handleOnlineSearch = async () => {
    const q = citySearch.trim();
    if (q.length < 2) return;
    setOnlineSearching(true);
    const code = worldCountries.find((c) => c.country === selectedCountry)?.countryCode;
    const found = await searchGlobalLocationsOnline(q, code);
    setOnlineSearching(false);
    setOnlineResults(found);
    if (found.length > 0) {
      setStatusMessage(`✓ تم العثور على ${found.length} موقع عالمي وحفظها للاستخدام دون إنترنت`);
      setTimeout(() => setStatusMessage(null), 2800);
    }
  };

  const handleSelectAppLanguage = (lang: AppLanguage) => {
    setSelectedLang(lang);
    setSavedLanguage(lang);
    onUpdateLanguage?.(lang);
    const langObj = SUPPORTED_LANGUAGES.find((l) => l.code === lang);
    setStatusMessage(`تم حفظ لغة التطبيق: ${langObj?.nativeName || lang} ✓`);
    setTimeout(() => setStatusMessage(null), 2500);
  };

  const updateSoundSection = (
    key: AppSoundSectionKey,
    patch: Partial<SectionAudioConfig>
  ) => {
    setAppSounds((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  };

  const handlePreviewSectionAudio = (sectionKey: AppSoundSectionKey) => {
    if (previewPlayingSection === sectionKey) {
      soundService.stopAudio();
      setPreviewPlayingSection(null);
      return;
    }
    soundService.stopAudio();
    const cfg = appSounds[sectionKey];
    const vol = Math.max(10, cfg.volumePercent);
    setPreviewPlayingSection(sectionKey);
    const onDone = () => setPreviewPlayingSection(null);
    if (sectionKey === 'fajrAzan') {
      soundService.playAzan(cfg.trackId, true, onDone, onDone, vol, 18000);
    } else if (sectionKey === 'regularAzan') {
      soundService.playAzan(cfg.trackId, false, onDone, onDone, vol, 18000);
    } else if (sectionKey === 'prePrayer') {
      soundService.playPrePrayerAlert(onDone, onDone, cfg.trackId, vol);
    } else if (sectionKey === 'azkar') {
      soundService.playAzkarSabah(cfg.trackId, onDone, vol);
    } else if (sectionKey === 'tasbihDua') {
      soundService.playSalawat(cfg.trackId, onDone, vol);
    } else if (sectionKey === 'quran') {
      soundService.playTrack(DUHA_AUDIO_FILE, 'quran_preview', 'recitation', onDone, onDone, vol, {
        forceUserAction: true,
      });
    } else {
      soundService.playIqama(cfg.trackId, onDone, onDone, vol);
    }
  };

  // Sync settings to UserProfile & ReminderScheduler
  const persistCurrentChoices = (markCompleted: boolean) => {
    soundService.stopAudio();
    setPreviewPlayingSection(null);
    setSavedDstMode(selectedDstMode);
    setSavedLanguage(selectedLang);
    setSmartAzanWidgetEnabled(extSettings.landscapeAzanScreenEnabled);
    savePersistentLocation(selectedCity);

    onUpdateCity?.(selectedCity);
    onToggleAutoPlayAzan?.(extSettings.azanNotificationsEnabled);
    onUpdateDstMode?.(selectedDstMode);
    onUpdateLanguage?.(selectedLang);

    // Sync independent 7-section volumes & enabled flags into reminderScheduler and per-prayer configs
    reminderScheduler.updateSettings((prev) => ({
      ...prev,
      azkarVolumePercent: appSounds.azkar.volumePercent,
      prePrayerAlert: {
        ...prev.prePrayerAlert,
        enabled: appSounds.prePrayer.enabled,
        audioFileId: appSounds.prePrayer.trackId,
        volumePercent: appSounds.prePrayer.volumePercent,
      },
      morningAzkar: {
        ...prev.morningAzkar,
        enabled: appSounds.azkar.enabled,
        audioFileId: appSounds.azkar.trackId,
        volumePercent: appSounds.azkar.volumePercent,
      },
      eveningAzkar: {
        ...prev.eveningAzkar,
        enabled: appSounds.azkar.enabled,
        audioFileId: appSounds.azkar.secondaryTrackId || 'azkar_massa_1',
        volumePercent: appSounds.azkar.volumePercent,
      },
      salawat: {
        ...prev.salawat,
        enabled: appSounds.otherAlerts.enabled,
        audioFileId: appSounds.otherAlerts.secondaryTrackId || 'salawat_1',
        volumePercent: appSounds.otherAlerts.volumePercent,
      },
    }));

    if (onUpdateUser) {
      onUpdateUser((prev) => {
        const syncedPrayerConfigs = { ...(prev.prayerConfigs || {}) };
        (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).forEach((pk) => {
          const base = getPrayerConfig(prev, pk);
          const isFajr = pk === 'fajr';
          const sec = isFajr ? appSounds.fajrAzan : appSounds.regularAzan;
          syncedPrayerConfigs[pk] = {
            ...base,
            soundEnabled: extSettings.prayerAlerts[pk] && sec.enabled,
            azanVoice: sec.trackId,
            volumePercent: sec.volumePercent,
            preAlertEnabled: appSounds.prePrayer.enabled,
            preAlertVoice: appSounds.prePrayer.trackId,
            iqamaVoice: appSounds.otherAlerts.enabled ? appSounds.otherAlerts.trackId : 'none',
          };
        });
        saveStoredPrayerConfigs(syncedPrayerConfigs);

        return {
          ...prev,
          city: selectedCity,
          calculationMethod: selectedCalcMethod,
          calculationMethodManuallySelected: calcMethodManuallyConfirmed || markCompleted ? true : prev.calculationMethodManuallySelected,
          language: selectedLang,
          dstMode: selectedDstMode,
          fajrAzanVoice: appSounds.fajrAzan.trackId,
          azanVoice: appSounds.regularAzan.trackId,
          iqamaVoice: appSounds.otherAlerts.trackId,
          iqamaEnabled: appSounds.otherAlerts.enabled,
          iqamaSoundEnabled: appSounds.otherAlerts.enabled,
          prePrayerReminderEnabled: appSounds.prePrayer.enabled,
          soundEnabled: appSounds.fajrAzan.enabled || appSounds.regularAzan.enabled,
          autoPlayAzan: extSettings.azanNotificationsEnabled && (appSounds.fajrAzan.enabled || appSounds.regularAzan.enabled),
          prayerNotificationsEnabled: extSettings.azanNotificationsEnabled,
          appSounds,
          prayerConfigs: syncedPrayerConfigs,
          prayerAzanEnabled: {
            fajr: extSettings.prayerAlerts.fajr && appSounds.fajrAzan.enabled,
            sunrise: extSettings.prayerAlerts.sunrise,
            duha: extSettings.prayerAlerts.duha,
            dhuhr: extSettings.prayerAlerts.dhuhr && appSounds.regularAzan.enabled,
            asr: extSettings.prayerAlerts.asr && appSounds.regularAzan.enabled,
            maghrib: extSettings.prayerAlerts.maghrib && appSounds.regularAzan.enabled,
            isha: extSettings.prayerAlerts.isha && appSounds.regularAzan.enabled,
          },
          onboardingCompleted: markCompleted ? true : prev.onboardingCompleted,
        };
      });
    }

    if (markCompleted) {
      markFirstRunPermissionsSeen();
      reminderScheduler.setCompletedFirstTimeSetup(true);
    }
  };

  const handleNextStep = () => {
    if (currentStep === 1 && !extSettings.privacyPolicyAccepted) {
      setPrivacyError(true);
      setStatusMessage('يرجى وضع علامة صح للموافقة على سياسة الخصوصية للمتابعة.');
      return;
    }
    setPrivacyError(false);
    persistCurrentChoices(false);
    if (currentStep < 6) {
      setCurrentStep((s) => (s + 1) as 1 | 2 | 3 | 4 | 5 | 6);
    } else {
      persistCurrentChoices(true);
      onComplete();
    }
  };

  const handleSkipStep = () => {
    if (currentStep === 1 && !extSettings.privacyPolicyAccepted) {
      setPrivacyError(true);
      setStatusMessage('الموافقة على سياسة الخصوصية مطلوبة في الصفحة الأولى قبل المتابعة.');
      return;
    }
    setPrivacyError(false);
    persistCurrentChoices(currentStep === 6);
    if (currentStep < 6) {
      setCurrentStep((s) => (s + 1) as 1 | 2 | 3 | 4 | 5 | 6);
    } else {
      onComplete();
    }
  };

  const handleFinishSetup = () => {
    if (!extSettings.privacyPolicyAccepted) {
      setCurrentStep(1);
      setPrivacyError(true);
      return;
    }
    persistCurrentChoices(true);
    onComplete();
  };

  const isAr = selectedLang === 'ar' || selectedLang === 'ur';

  const stepTitles: Record<1 | 2 | 3 | 4 | 5 | 6, { title: string; subtitle: string; tab: string }> = {
    1: {
      title: `${t.setupStep} 1: ${isAr ? 'الموقع وطريقة الحساب' : 'Location & Calc Method'}`,
      subtitle: isAr ? 'حدّد مدينتك والجهة الفلكية لبلدك' : 'Choose your city and official prayer calculation method',
      tab: isAr ? 'الموقع والحساب' : 'Location',
    },
    2: {
      title: `${t.setupStep} 2: ${isAr ? 'أصوات التطبيق المستقلة (7 أقسام)' : '7-Section App Sounds'}`,
      subtitle: isAr ? 'خصص واستمع واضبط مستوى الصوت لكل قسم بشكل مستقل' : 'Customize, preview & set volume independently for all 7 sections',
      tab: isAr ? 'الأصوات الـ7' : '7 Sounds',
    },
    3: {
      title: `${t.setupStep} 3: ${t.setupStep2Title}`,
      subtitle: t.setupStep2Sub,
      tab: t.setupStep2Tab,
    },
    4: {
      title: `${t.setupStep} 4: ${t.setupStep3Title}`,
      subtitle: t.setupStep3Sub,
      tab: t.setupStep3Tab,
    },
    5: {
      title: `${t.setupStep} 5: ${t.setupStep4Title}`,
      subtitle: t.setupStep4Sub,
      tab: t.setupStep4Tab,
    },
    6: {
      title: `${t.setupStep} 6: ${t.setupStep5Title}`,
      subtitle: t.setupStep5Sub,
      tab: t.setupStep5Tab,
    },
  };

  const renderPermissionActionBox = (config: {
    permKey: ManagedPermissionKey;
    title: string;
    benefitExplanation: string;
    grantButtonText: string;
    isLoading?: boolean;
  }) => {
    const isGranted = permState[config.permKey];
    const wasAttempted = attemptedPerms[config.permKey];
    const wasSkipped = skippedPerms[config.permKey];

    return (
      <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/45 shadow-xs space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#00CC8A] shrink-0" />
            <h4 className="text-xs sm:text-sm font-black text-[#DFC477]">{config.title}</h4>
          </div>

          {isGranted ? (
            <span className="inline-flex items-center gap-1 text-xs font-black text-[#042B1E] bg-[#00CC8A] border border-[#DFC477]/65 px-3 py-1 rounded-full shrink-0">
              <CheckCircle2 className="w-4 h-4 text-[#042B1E]" />
              <span>{t.setupActivated}</span>
            </span>
          ) : wasSkipped ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#CBEFE0]/80 bg-[#042B1E] border border-[#C6A04A]/40 px-2.5 py-1 rounded-full shrink-0">
              <span>{t.setupSkipped}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#DFC477] bg-[#042B1E] border border-[#C6A04A] px-2.5 py-1 rounded-full shrink-0">
              <AlertCircle className="w-3.5 h-3.5 text-[#DFC477]" />
              <span>{t.setupPending}</span>
            </span>
          )}
        </div>

        {/* Pre-explanation of permission benefit before directing to phone settings */}
        <div className="moazen-widget-sub rounded-xl p-3 border border-[#C6A04A]/40 text-xs text-[#F8F5EA]/90 leading-relaxed">
          <strong className="text-[#00CC8A] block mb-0.5">{t.setupBenefitWhy}</strong>
          {config.benefitExplanation}
        </div>

        {/* Grant / Retry / Skip Controls */}
        {isGranted ? (
          <div className="bg-[#042B1E] border border-[#00CC8A]/50 rounded-xl p-2.5 flex items-center justify-between text-xs font-bold text-[#00CC8A]">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#00CC8A] shrink-0" />
              <span>{t.setupGrantedSuccess}</span>
            </span>
            <button
              type="button"
              onClick={() => handleGrantPermission(config.permKey)}
              className="text-[11px] text-[#DFC477] underline cursor-pointer"
            >
              {t.setupRefresh}
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={config.isLoading}
                onClick={() => handleGrantPermission(config.permKey)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#00CC8A] hover:bg-[#159568] text-[#042B1E] text-xs font-black flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                {config.isLoading ? (
                  <RefreshCw className="w-4 h-4 animate-spin text-[#042B1E]" />
                ) : (
                  <Check className="w-4 h-4 text-[#042B1E]" />
                )}
                <span>
                  {wasAttempted ? `${t.setupRetry} (${config.grantButtonText})` : config.grantButtonText}
                </span>
              </button>

              {wasAttempted && (
                <button
                  type="button"
                  onClick={() =>
                    setSkippedPerms((prev) => ({ ...prev, [config.permKey]: true }))
                  }
                  className="py-2.5 px-3.5 rounded-xl bg-[#042B1E] hover:bg-[#075B40] border border-[#C6A04A]/45 text-[#DFC477] text-xs font-bold cursor-pointer shrink-0"
                >
                  {t.setupSkip}
                </button>
              )}
            </div>

            {wasAttempted && !isGranted && (
              <p className="text-[11px] text-[#DFC477] bg-[#042B1E] border border-[#C6A04A] rounded-lg px-2.5 py-1.5">
                {selectedLang === 'ar'
                  ? 'لم يتم رصد تفعيل الإذن بعد. يمكنك الضغط على «إعادة المحاولة» للانتقال مباشرة إلى صفحة الإذن، أو الضغط على «تخطي» والمتابعة.'
                  : 'Permission activation not detected yet. Tap "Retry" to open settings directly or "Skip" to proceed.'}
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  const currentLangObj =
    SUPPORTED_LANGUAGES.find((l) => l.code === selectedLang) || SUPPORTED_LANGUAGES[0];

  return (
    <div
      className="fixed inset-0 z-[100] w-screen h-[100dvh] muslim-plus-canvas flex flex-col select-none animate-fadeIn overflow-hidden"
      dir={dir}
    >
      <div className="w-full h-full max-w-2xl mx-auto flex flex-col muslim-plus-canvas overflow-hidden">
        {/* Full-Screen Top Header */}
        <div className="islamic-emerald-header text-[#F8F5EA] px-4 pt-5 pb-3.5 shrink-0 shadow-xs border-b-2 border-[#C6A04A]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl bg-[#042B1E]/90 text-[#00CC8A] border border-[#00CC8A]/65 flex items-center justify-center font-black text-sm shadow-xs shrink-0">
                {currentStep}/6
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-black font-cairo text-[#F8F5EA]">
                  {stepTitles[currentStep].title}
                </h2>
                <p className="text-[11px] text-[#CBEFE0] mt-0.5">
                  {stepTitles[currentStep].subtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSkipStep}
              className="bg-[#042B1E]/85 hover:bg-[#042B1E] border border-[#DFC477]/65 text-xs text-[#DFC477] px-3.5 min-h-[44px] rounded-xl transition-all cursor-pointer font-bold shrink-0"
            >
              {t.setupSkip}
            </button>
          </div>

          {/* 6-Page Progress Bar */}
          <div className="grid grid-cols-6 gap-1.5 mt-3 pt-2.5 border-t border-[#C6A04A]/45">
            {([1, 2, 3, 4, 5, 6] as const).map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => {
                  if (step > 1 && !extSettings.privacyPolicyAccepted) {
                    setPrivacyError(true);
                    setStatusMessage(
                      selectedLang === 'ar'
                        ? 'يرجى الموافقة على سياسة الخصوصية في الصفحة الأولى أولاً'
                        : 'Please accept the privacy policy on the first page first'
                    );
                    return;
                  }
                  setCurrentStep(step);
                }}
                className="space-y-1 text-start cursor-pointer"
              >
                <div
                  className={`h-2 rounded-full transition-all ${
                    step < currentStep
                      ? 'bg-[#00CC8A]'
                      : step === currentStep
                      ? 'bg-[#DFC477]'
                      : 'bg-[#042B1E]/75'
                  }`}
                />
                <span
                  className={`text-[9.5px] font-bold block truncate ${
                    step === currentStep ? 'text-[#DFC477]' : step < currentStep ? 'text-[#00CC8A]' : 'text-[#CBEFE0]/80'
                  }`}
                >
                  {stepTitles[step].tab}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Real-time Status Toast Banner */}
        {statusMessage && (
          <div className="bg-[#042B1E] text-[#00CC8A] border-b border-[#00CC8A]/45 text-xs font-bold py-2 px-4 text-center shrink-0 animate-fadeIn">
            {statusMessage}
          </div>
        )}

        {/* Main Scrollable Full-Screen Page Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-right">
          {/* =========================================================
              PAGE 1: اللغة والموقع + سياسة الخصوصية الإجبارية
          ========================================================= */}
          {currentStep === 1 && (
            <div className="space-y-3.5">
              {/* 1. Button that opens App Language selection on click */}
              <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/45 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-[#042B1E] border border-[#C6A04A]/45 text-[#DFC477] flex items-center justify-center">
                      <Languages className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-xs sm:text-sm font-black text-[#DFC477]">
                        {t.setupAppLanguage}
                      </h3>
                      <span className="text-[11px] text-[#CBEFE0]/80">
                        {t.setupCurrentLang}: {currentLangObj.flag} {currentLangObj.nativeName}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowLanguagePicker((v) => !v)}
                    className="px-3.5 py-2 rounded-xl bg-[#00CC8A] hover:bg-[#159568] text-[#042B1E] text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <span>{t.setupChooseLangBtn}</span>
                    {showLanguagePicker ? (
                      <ChevronUp className="w-4 h-4 text-[#042B1E]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#042B1E]" />
                    )}
                  </button>
                </div>

                {showLanguagePicker && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#C6A04A]/30 animate-fadeIn">
                    {SUPPORTED_LANGUAGES.map((l) => {
                      const isSel = selectedLang === l.code;
                      return (
                        <button
                          key={l.code}
                          type="button"
                          onClick={() => handleSelectAppLanguage(l.code)}
                          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer transition-all ${
                            isSel
                              ? 'bg-[#00CC8A] border-[#DFC477] text-[#042B1E]'
                              : 'bg-[#042B1E] border-[#C6A04A]/40 text-[#CBEFE0] hover:border-[#00CC8A]/60'
                          }`}
                        >
                          <span>
                            {l.flag} {l.nativeName}
                          </span>
                          {isSel && <Check className="w-3.5 h-3.5 text-[#042B1E]" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 2. Current Location Summary + Button that opens Manual Location Picker */}
              <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/45 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-[#042B1E] border border-[#00CC8A]/45 text-[#00CC8A] flex items-center justify-center">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[10px] text-[#CBEFE0]/80 font-bold block">
                        {t.setupCurrentLocationSelected}:
                      </span>
                      <h3 className="text-sm font-black text-[#DFC477]">
                        {selectedCity.name} — {selectedCity.country}
                      </h3>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowManualLocationPicker((v) => !v)}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#C6A04A] to-[#DFC477] hover:opacity-95 text-[#042B1E] border border-[#DFC477] text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0"
                  >
                    <Globe className="w-4 h-4" />
                    <span>{t.setupManualLocationBtn}</span>
                    {showManualLocationPicker ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Collapsible Manual Location Selector (Countries, Cities & Offline Egypt Database) */}
                {showManualLocationPicker && (
                  <div className="pt-3 border-t border-[#C6A04A]/30 space-y-3 animate-fadeIn">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setManualLocationTab('egypt')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                          manualLocationTab === 'egypt'
                            ? 'bg-[#00CC8A] text-[#042B1E] border-[#DFC477]'
                            : 'bg-[#042B1E] text-[#CBEFE0] border-[#C6A04A]/40'
                        }`}
                      >
                        {t.setupEgyptGovs}
                      </button>
                      <button
                        type="button"
                        onClick={() => setManualLocationTab('world')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                          manualLocationTab === 'world'
                            ? 'bg-[#00CC8A] text-[#042B1E] border-[#DFC477]'
                            : 'bg-[#042B1E] text-[#CBEFE0] border-[#C6A04A]/40'
                        }`}
                      >
                        {t.setupWorldCities} ({worldCountries.length})
                      </button>
                    </div>

                    {manualLocationTab === 'egypt' ? (
                      <div className="space-y-2">
                        <select
                          value={selectedEgyptGovId}
                          onChange={(e) => setSelectedEgyptGovId(e.target.value)}
                          className="w-full p-2.5 text-xs bg-[#042B1E] border border-[#C6A04A]/50 rounded-xl font-bold text-[#F8F5EA]"
                        >
                          {EGYPT_GOVERNORATES_DATA.map((gov) => (
                            <option key={gov.id} value={gov.id}>
                              محافظة {gov.name} ({gov.locations.length} مدينة ومركز وقرية)
                            </option>
                          ))}
                        </select>

                        <input
                          type="text"
                          value={egyptSearchQuery}
                          onChange={(e) => setEgyptSearchQuery(e.target.value)}
                          placeholder="ابحث عن محافظتك أو مدينتك أو مركزك أو قريتك..."
                          className="w-full p-2.5 text-xs bg-[#042B1E] border border-[#C6A04A]/50 rounded-xl text-[#F8F5EA] placeholder:text-[#CBEFE0]/50"
                        />

                        <div className="moazen-widget-sub max-h-48 overflow-y-auto space-y-1 p-1.5 rounded-xl border border-[#C6A04A]/40">
                          {filteredEgyptLocations.map((loc) => (
                            <button
                              key={loc.id}
                              type="button"
                              onClick={() =>
                                handleSelectManualCity({
                                  id: loc.id,
                                  name: `${loc.name} (${loc.governorate})`,
                                  country: 'مصر',
                                  latitude: loc.latitude,
                                  longitude: loc.longitude,
                                  timezone: 'Africa/Cairo',
                                })
                              }
                              className={`w-full text-right p-2 rounded-lg text-xs flex items-center justify-between cursor-pointer ${
                                selectedCity.id === loc.id
                                  ? 'bg-[#00CC8A] text-[#042B1E] font-bold'
                                  : 'hover:bg-[#075B40] text-[#F8F5EA]'
                              }`}
                            >
                              <span>
                                {loc.name} — <span className="opacity-75">محافظة {loc.governorate}</span>
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded bg-[#042B1E]/50">
                                {loc.type}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            value={selectedCountry}
                            onChange={(e) => {
                              setSelectedCountry(e.target.value);
                              setSelectedState('');
                            }}
                            className="w-full p-2.5 text-xs bg-[#042B1E] border border-[#C6A04A]/50 rounded-xl font-bold text-[#F8F5EA]"
                          >
                            <option value="">🌍 جميع دول العالم ({worldCountries.length} دولة)</option>
                            {worldCountries.map((c) => (
                              <option key={`${c.countryCode}_${c.country}`} value={c.country}>
                                [{c.countryCode}] {c.country} ({c.countryEn})
                              </option>
                            ))}
                          </select>

                          <select
                            value={selectedState}
                            onChange={(e) => setSelectedState(e.target.value)}
                            disabled={!selectedCountry || worldRegions.length === 0}
                            className="w-full p-2.5 text-xs bg-[#042B1E] border border-[#C6A04A]/50 rounded-xl font-bold text-[#F8F5EA] disabled:opacity-50"
                          >
                            <option value="">
                              {selectedCountry
                                ? `📍 كافة المناطق/المحافظات (${worldRegions.length})`
                                : 'اختر الدولة أولاً'}
                            </option>
                            {worldRegions.map((reg) => (
                              <option key={reg.state} value={reg.state}>
                                {reg.state} ({reg.cityCount})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={citySearch}
                            onChange={(e) => setCitySearch(e.target.value)}
                            placeholder="ابحث عن المدينة أو الدولة أو الحي (مكة، الرياض، القاهرة، دبي)..."
                            className="flex-1 p-2.5 text-xs bg-[#042B1E] border border-[#C6A04A]/50 rounded-xl text-[#F8F5EA] placeholder:text-[#CBEFE0]/50"
                          />
                          <button
                            type="button"
                            onClick={handleOnlineSearch}
                            disabled={onlineSearching || citySearch.trim().length < 2}
                            className="px-3 py-2 rounded-xl bg-[#00CC8A] hover:bg-[#159568] text-[#042B1E] text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${onlineSearching ? 'animate-spin' : ''}`} />
                            <span>أونلاين</span>
                          </button>
                        </div>

                        <div className="moazen-widget-sub max-h-48 overflow-y-auto space-y-1 p-1.5 rounded-xl border border-[#C6A04A]/40">
                          {(onlineResults.length > 0 && citySearch.trim()
                            ? [
                                ...onlineResults,
                                ...filteredCities.filter((fc) => !onlineResults.some((or) => or.id === fc.id)),
                              ]
                            : filteredCities
                          )
                            .slice(0, 100)
                            .map((city) => (
                              <button
                                key={city.id}
                                type="button"
                                onClick={() => handleSelectManualCity(city)}
                                className={`w-full text-right p-2 rounded-lg text-xs flex items-center justify-between cursor-pointer ${
                                  selectedCity.id === city.id
                                    ? 'bg-[#00CC8A] text-[#042B1E] font-bold'
                                    : 'hover:bg-[#075B40] text-[#F8F5EA]'
                                }`}
                              >
                                <span className="truncate">
                                  {city.name}
                                  {city.state ? ` • ${city.state}` : ''}
                                </span>
                                <span className="text-[10px] opacity-80 shrink-0 mr-2">{city.country}</span>
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 3. Explicit Calculation Method Selector (Locked when selected manually) */}
              <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/45 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-[#042B1E] border border-[#C6A04A]/45 text-[#DFC477] flex items-center justify-center shrink-0">
                      <Compass className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-xs sm:text-sm font-black text-[#DFC477]">
                        {isAr ? 'طريقة حساب مواقيت الصلاة لبلدك' : 'Prayer Calculation Method for Your Country'}
                      </h3>
                      <p className="text-[11px] text-[#CBEFE0]/80">
                        {calcMethodManuallyConfirmed
                          ? isAr
                            ? '✓ مثبّتة باختيارك اليدوي (لن يتغير تلقائياً)'
                            : '✓ Locked manually (GPS will not override)'
                          : isAr
                          ? 'مقترحة حسب مدينتك — يمكنك التأكيد أو اختيار هيئة بلدك'
                          : 'Suggested by location — select or confirm your authority'}
                      </p>
                    </div>
                  </div>
                </div>

                <select
                  value={selectedCalcMethod}
                  onChange={(e) => {
                    setSelectedCalcMethod(e.target.value);
                    setCalcMethodManuallyConfirmed(true);
                  }}
                  className="w-full min-h-[44px] px-3 py-2 text-xs font-bold text-[#F8F5EA] bg-[#042B1E] border border-[#C6A04A]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00CC8A]/40"
                >
                  {CALCULATION_METHODS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'egypt', label: isAr ? 'المصرية' : 'Egypt' },
                      { id: 'makkah', label: isAr ? 'أم القرى' : 'Umm Al-Qura' },
                      { id: 'mwl', label: isAr ? 'الرابطة' : 'MWL' },
                      { id: 'dubai', label: isAr ? 'دبي/الخليج' : 'Dubai' },
                      { id: 'uoif', label: 'UOIF 12°' },
                      { id: 'diyanet', label: isAr ? 'تركيا' : 'Diyanet' },
                    ].map((preset) => {
                      const active = selectedCalcMethod === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setSelectedCalcMethod(preset.id);
                            setCalcMethodManuallyConfirmed(true);
                          }}
                          className={`min-h-[36px] px-2.5 py-1 rounded-xl text-[11px] font-bold border cursor-pointer transition-all ${
                            active
                              ? 'bg-[#00CC8A] text-[#042B1E] border-[#DFC477]'
                              : 'bg-[#042B1E] text-[#CBEFE0] border-[#C6A04A]/50 hover:border-[#00CC8A]/60'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  {!calcMethodManuallyConfirmed && (
                    <button
                      type="button"
                      onClick={() => setCalcMethodManuallyConfirmed(true)}
                      className="min-h-[36px] px-3 py-1 rounded-xl bg-[#042B1E] hover:bg-[#075B40] text-[#DFC477] border border-[#C6A04A] text-[11px] font-bold cursor-pointer"
                    >
                      {isAr ? 'اعتماد الطريقة' : 'Confirm Method'}
                    </button>
                  )}
                </div>
              </div>

              {/* 4. Auto Location Detection using Accurate Location Permission */}
              {renderPermissionActionBox({
                permKey: 'location',
                title: selectedLang === 'ar' ? 'تحديد الموقع تلقائيًا باستخدام إذن الموقع الدقيق (GPS)' : 'Automatic Location via GPS Permission',
                benefitExplanation: t.permLocationBenefitText,
                grantButtonText: t.setupDetectGpsBtn,
                isLoading: detectingGps,
              })}

              {/* 4. Mandatory Privacy Policy Checkbox */}
              <div
                className={`moazen-widget rounded-2xl p-4 border-2 shadow-xs space-y-2.5 transition-all ${
                  privacyError
                    ? 'border-[#DFC477] bg-[#042B1E]'
                    : extSettings.privacyPolicyAccepted
                    ? 'border-[#00CC8A]'
                    : 'border-[#C6A04A]/45'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <label className="flex items-start gap-3 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={extSettings.privacyPolicyAccepted}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setPrivacyError(false);
                        updateExt((prev) => ({
                          ...prev,
                          privacyPolicyAccepted: checked,
                        }));
                      }}
                      className="w-5 h-5 mt-0.5 accent-[#00CC8A] rounded cursor-pointer shrink-0"
                    />
                    <div>
                      <span className="text-xs sm:text-sm font-black text-[#DFC477] block">
                        {t.setupPrivacyTitle}{' '}
                        <span className="text-[#00CC8A] text-[11px] font-bold">
                          {selectedLang === 'ar' ? '(إجباري للمتابعة)' : '(Required)'}
                        </span>
                      </span>
                      <p className="text-[11px] text-[#CBEFE0]/80 mt-0.5 leading-relaxed">
                        {t.setupPrivacyAgreementLabel}
                      </p>
                    </div>
                  </label>

                  <button
                    type="button"
                    onClick={() => setShowPrivacyDetails((v) => !v)}
                    className="text-[11px] font-bold text-[#00CC8A] underline shrink-0 cursor-pointer"
                  >
                    {showPrivacyDetails ? t.setupPrivacyHideDetails : t.setupPrivacyViewDetails}
                  </button>
                </div>

                {showPrivacyDetails && (
                  <div className="moazen-widget-sub p-3 rounded-xl border border-[#C6A04A]/40 text-[11px] text-[#CBEFE0] leading-relaxed space-y-1">
                    <p>
                      {selectedLang === 'ar'
                        ? '• يعمل التطبيق بنظام Offline-First وجميع الحسابات الفلكية تتم داخل هاتفك.'
                        : '• Offline-First design: all astronomical calculations run locally on device.'}
                    </p>
                    <p>
                      {selectedLang === 'ar'
                        ? '• يُستخدم إذن الموقع الجغرافي حصرياً لحساب مواقيت الصلاة واتجاه القبلة.'
                        : '• Geographic location is strictly used for prayer times and Qibla angle.'}
                    </p>
                    <p>
                      {selectedLang === 'ar'
                        ? '• لا يتم بيع أو إرسال بياناتك الشخصية أو إحداثيات موقعك إلى أي خوادم إعلانية.'
                        : '• Zero tracking: your personal data and coordinates are never shared.'}
                    </p>
                  </div>
                )}

                {privacyError && (
                  <p className="text-xs font-bold text-[#DFC477] bg-[#042B1E] border border-[#C6A04A] rounded-xl px-3 py-2 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-[#DFC477] shrink-0" />
                    <span>يجب وضع علامة صح في مربع الموافقة على سياسة الخصوصية للانتقال للصفحة التالية.</span>
                  </p>
                )}
              </div>
            </div>
          )}

          {/* =========================================================
              PAGE 2: الأصوات الـ 7 المستقلة للتطبيق
          ========================================================= */}
          {currentStep === 2 && (
            <div className="space-y-3">
              <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/45 space-y-1.5">
                <div className="flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-[#00CC8A]" />
                  <h3 className="text-sm font-black text-[#DFC477]">
                    {isAr ? 'تخصيص أصوات التطبيق المستقلة (7 أقسام)' : 'Independent Sound Configuration (7 Sections)'}
                  </h3>
                </div>
                <p className="text-[11px] text-[#CBEFE0]/80 leading-relaxed">
                  {isAr
                    ? 'اختر المقطع الصوتي ومستوى الصوت (%) أو كتم الصوت لكل قسم بشكل مستقل، مع معاينة فورية.'
                    : 'Choose voice/track, set independent volume (0–100%), or mute each of the 7 app audio sections.'}
                </p>
              </div>

              {(
                [
                  {
                    key: 'fajrAzan' as AppSoundSectionKey,
                    titleAr: '1. أذان الفجر المستقل',
                    titleEn: '1. Fajr Azan (Independent)',
                    descAr: 'صوت أذان الفجر («الصلاة خير من النوم»)',
                    descEn: 'Dedicated Fajr call to prayer',
                    options: FAJR_AZAN_VOICES.map((v) => ({ id: v.id, label: v.name })),
                  },
                  {
                    key: 'regularAzan' as AppSoundSectionKey,
                    titleAr: '2. أذان باقي الصلوات (الظهر، العصر، المغرب، العشاء)',
                    titleEn: '2. Regular Prayers Azan',
                    descAr: 'صوت المؤذن للصلوات الأربع',
                    descEn: 'Dhuhr, Asr, Maghrib & Isha Azan voice',
                    options: AZAN_VOICES.filter((v) => !v.isFajrOnly).map((v) => ({ id: v.id, label: v.name })),
                  },
                  {
                    key: 'prePrayer' as AppSoundSectionKey,
                    titleAr: '3. تنبيه ما قبل الصلاة',
                    titleEn: '3. Pre-Prayer Reminder',
                    descAr: 'التنبيه قبل دخول وقت الصلاة بـ 15 دقيقة',
                    descEn: 'Alert played 15 minutes before prayer',
                    options: [
                      ...PRE_PRAYER_AUDIO_OPTIONS.map((v) => ({ id: v.id, label: v.title })),
                      ...SALAWAT_AUDIO_OPTIONS.map((v) => ({ id: v.id, label: v.title })),
                    ],
                  },
                  {
                    key: 'azkar' as AppSoundSectionKey,
                    titleAr: '4. أذكار الصباح والمساء',
                    titleEn: '4. Morning & Evening Azkar',
                    descAr: 'تنبيهات وتلاوة أذكار الصباح والمساء',
                    descEn: 'Morning & Evening Azkar audio',
                    options: [
                      ...MORNING_AZKAR_AUDIO_OPTIONS.map((v) => ({ id: v.id, label: v.title })),
                      ...EVENING_AZKAR_AUDIO_OPTIONS.map((v) => ({ id: v.id, label: v.title })),
                    ],
                  },
                  {
                    key: 'tasbihDua' as AppSoundSectionKey,
                    titleAr: '5. أصوات السبحة والأدعية',
                    titleEn: '5. Tasbih & Duas Sounds',
                    descAr: 'مؤثر نقر السبحة وصوت الدعاء',
                    descEn: 'Tasbih haptic/click & Dua audio',
                    options: SALAWAT_AUDIO_OPTIONS.map((v) => ({ id: v.id, label: v.title })),
                  },
                  {
                    key: 'quran' as AppSoundSectionKey,
                    titleAr: '6. القرآن الكريم والتلاوات',
                    titleEn: '6. Holy Quran & Recitations',
                    descAr: 'القارئ الافتراضي ومستوى صوت التلاوة',
                    descEn: 'Default reciter & recitation volume',
                    options: QURAN_RECITERS.map((r) => ({ id: r.id, label: r.name })),
                  },
                  {
                    key: 'otherAlerts' as AppSoundSectionKey,
                    titleAr: '7. باقي التنبيهات (الإقامة والصلاة على النبي ﷺ)',
                    titleEn: '7. Other Alerts (Iqama & Salawat)',
                    descAr: 'أصوات الإقامة والتذكير بالصلاة على النبي ﷺ',
                    descEn: 'Iqama & periodic Salawat reminder sounds',
                    options: [
                      ...IQAMA_VOICES.map((v) => ({ id: v.id, label: v.name })),
                      ...SALAWAT_AUDIO_OPTIONS.map((v) => ({ id: v.id, label: `الصلاة على النبي: ${v.title}` })),
                    ],
                  },
                ]
              ).map((sec) => {
                const cfg = appSounds[sec.key];
                const isPlaying = previewPlayingSection === sec.key;
                return (
                  <div key={sec.key} className="moazen-widget rounded-2xl p-3.5 border border-[#C6A04A]/45 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-xs sm:text-sm font-black text-[#DFC477]">
                          {isAr ? sec.titleAr : sec.titleEn}
                        </h4>
                        <p className="text-[11px] text-[#CBEFE0]/75">
                          {isAr ? sec.descAr : sec.descEn}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateSoundSection(sec.key, { enabled: !cfg.enabled })}
                        className={`min-h-[40px] px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border cursor-pointer shrink-0 transition-all ${
                          cfg.enabled
                            ? 'bg-[#00CC8A] text-[#042B1E] border-[#DFC477]'
                            : 'bg-[#042B1E] text-[#DFC477] border-[#C6A04A]/60'
                        }`}
                      >
                        {cfg.enabled ? (
                          <>
                            <Volume2 className="w-3.5 h-3.5 text-[#042B1E]" />
                            <span>{isAr ? 'مفعّل' : 'Enabled'}</span>
                          </>
                        ) : (
                          <>
                            <VolumeX className="w-3.5 h-3.5 text-[#C6A04A]" />
                            <span>{isAr ? 'مكتوم' : 'Muted'}</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        value={cfg.trackId}
                        onChange={(e) => updateSoundSection(sec.key, { trackId: e.target.value })}
                        className="flex-1 min-h-[44px] px-3 py-2 text-xs font-bold text-[#F8F5EA] bg-[#042B1E] border border-[#C6A04A]/50 rounded-xl"
                      >
                        {sec.options.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => handlePreviewSectionAudio(sec.key)}
                        className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 border cursor-pointer shrink-0 transition-all ${
                          isPlaying
                            ? 'bg-[#DFC477] text-[#042B1E] border-[#DFC477]'
                            : 'bg-[#042B1E] text-[#00CC8A] border-[#C6A04A] hover:bg-[#075B40]'
                        }`}
                      >
                        {isPlaying ? (
                          <>
                            <Square className="w-3.5 h-3.5 fill-current" />
                            <span>{isAr ? 'إيقاف' : 'Stop'}</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5 fill-current text-[#00CC8A]" />
                            <span>{isAr ? 'تجربة' : 'Preview'}</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-3 pt-1">
                      <span className="text-[11px] font-bold text-[#CBEFE0]/80 shrink-0">
                        {isAr ? 'مستوى الصوت:' : 'Volume:'}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={cfg.volumePercent}
                        onChange={(e) =>
                          updateSoundSection(sec.key, { volumePercent: Number(e.target.value) })
                        }
                        className="flex-1 accent-[#00CC8A] cursor-pointer h-2"
                      />
                      <span className="text-xs font-black text-[#00CC8A] font-mono w-10 text-end">
                        {cfg.volumePercent}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* =========================================================
              PAGE 3: التنبيهات والإشعارات
          ========================================================= */}
          {currentStep === 3 && (
            <div className="space-y-3.5">
              {/* 1. Alerts for Fajr, Sunrise, Duha, Dhuhr, Asr, Maghrib, Isha */}
              <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/45 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b border-[#C6A04A]/25 pb-2.5">
                  <div className="flex items-center gap-2">
                    <BellRing className="w-5 h-5 text-[#00CC8A]" />
                    <div>
                      <h3 className="text-xs sm:text-sm font-black text-[#DFC477]">
                        إعداد تنبيهات الصلوات والشروق والضحى
                      </h3>
                      <span className="text-[11px] text-[#CBEFE0]/80">
                        اختر الأوقات التي ترغب في تلقي تنبيهات لها
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { key: 'fajr' as const, label: 'تنبيه صلاة الفجر', sub: 'أذان وتنبيه الفجر الصادق' },
                    { key: 'sunrise' as const, label: 'تنبيه الشروق', sub: 'موعد شروق الشمس وانتهاء وقت الفجر' },
                    { key: 'duha' as const, label: 'تنبيه صلاة الضحى', sub: 'صلاة الأوابين بعد الشروق بـ 20 دقيقة' },
                    { key: 'dhuhr' as const, label: 'تنبيه صلاة الظهر', sub: 'أذان وتنبيه صلاة الظهر' },
                    { key: 'asr' as const, label: 'تنبيه صلاة العصر', sub: 'أذان وتنبيه صلاة العصر' },
                    { key: 'maghrib' as const, label: 'تنبيه صلاة المغرب', sub: 'أذان وتنبيه صلاة المغرب والإفطار' },
                    { key: 'isha' as const, label: 'تنبيه صلاة العشاء', sub: 'أذان وتنبيه صلاة العشاء' },
                  ].map((item) => {
                    const isChecked = extSettings.prayerAlerts[item.key];
                    return (
                      <label
                        key={item.key}
                        className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                          isChecked
                            ? 'bg-[#075B40] border-[#00CC8A]'
                            : 'bg-[#042B1E] border-[#C6A04A]/40'
                        }`}
                      >
                        <div>
                          <span className="text-xs font-bold text-[#F8F5EA] block">
                            {item.label}
                          </span>
                          <span className="text-[10px] text-[#CBEFE0]/75">{item.sub}</span>
                        </div>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            const val = e.target.checked;
                            updateExt((prev) => ({
                              ...prev,
                              prayerAlerts: {
                                ...prev.prayerAlerts,
                                [item.key]: val,
                              },
                            }));
                          }}
                          className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* 2. Enable / Disable Azan Notifications & Qiyam al-Layl */}
              <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/45 shadow-xs space-y-3">
                <h3 className="text-xs sm:text-sm font-black text-[#DFC477] border-b border-[#C6A04A]/25 pb-2">
                  إشعارات الأذان وتنبيه قيام الليل
                </h3>

                <label className="moazen-widget-sub p-3 rounded-xl border border-[#C6A04A]/40 flex items-center justify-between cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <Volume2 className="w-4 h-4 text-[#00CC8A]" />
                    <div>
                      <span className="text-xs font-black text-[#F8F5EA] block">
                        تفعيل إشعارات وصوت الأذان الكامل
                      </span>
                      <span className="text-[10px] text-[#CBEFE0]/75">
                        تشغيل الأذان وإظهار تنبيه الصلاة عند حلول الوقت
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={extSettings.azanNotificationsEnabled}
                    onChange={(e) => {
                      const val = e.target.checked;
                      updateExt((prev) => ({
                        ...prev,
                        azanNotificationsEnabled: val,
                      }));
                    }}
                    className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer"
                  />
                </label>

                <div className="moazen-widget-sub p-3 rounded-xl border border-[#C6A04A]/40 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Moon className="w-4 h-4 text-[#DFC477]" />
                      <div>
                        <span className="text-xs font-black text-[#F8F5EA] block">
                          تفعيل تنبيه وإشعارات قيام الليل (الثلث الأخير)
                        </span>
                        <span className="text-[10px] text-[#CBEFE0]/75">
                          تذكير يومي بصلاة التهجد والوتر والاستغفار بالأسحار
                        </span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={extSettings.qiyamNightAlertEnabled}
                      onChange={(e) => {
                        const val = e.target.checked;
                        updateExt((prev) => ({
                          ...prev,
                          qiyamNightAlertEnabled: val,
                        }));
                      }}
                      className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer"
                    />
                  </div>

                  {extSettings.qiyamNightAlertEnabled && (
                    <div className="flex items-center justify-between pt-2 border-t border-[#C6A04A]/30">
                      <span className="text-xs font-bold text-[#CBEFE0]">
                        موعد تنبيه قيام الليل:
                      </span>
                      <input
                        type="time"
                        value={extSettings.qiyamNightTime}
                        onChange={(e) =>
                          updateExt((prev) => ({
                            ...prev,
                            qiyamNightTime: e.target.value,
                          }))
                        }
                        className="bg-[#042B1E] border border-[#C6A04A]/55 text-[#00CC8A] rounded-lg px-2.5 py-1 text-xs font-bold font-mono"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* 3. Request Notification Permission */}
              {renderPermissionActionBox({
                permKey: 'notifications',
                title: selectedLang === 'ar' ? 'طلب إذن الإشعارات الرسمية' : 'Notification Permission',
                benefitExplanation: t.permNotificationBenefitText,
                grantButtonText: selectedLang === 'ar' ? 'منح إذن الإشعارات الآن' : 'Grant Notification Permission',
              })}
            </div>
          )}

          {/* =========================================================
              PAGE 4: التحكم وشاشة الأذان
          ========================================================= */}
          {currentStep === 4 && (
            <div className="space-y-3.5">
              <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/45 shadow-xs space-y-3">
                <h3 className="text-xs sm:text-sm font-black text-[#DFC477] border-b border-[#C6A04A]/25 pb-2">
                  {selectedLang === 'ar' ? 'إعدادات التحكم بالأذان وشاشة الأذان التفاعلية' : 'Azan Controls & Interactive Display'}
                </h3>

                {/* 1. Stop Azan using Volume Down button */}
                <label className="moazen-widget-sub p-3.5 rounded-xl border border-[#C6A04A]/40 flex items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#042B1E] border border-[#00CC8A]/45 text-[#00CC8A] flex items-center justify-center shrink-0">
                      <Volume2 className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs sm:text-sm font-black text-[#F8F5EA] block">
                        {t.setupVolDownHeading}
                      </span>
                      <p className="text-[11px] text-[#CBEFE0]/75 mt-0.5 leading-relaxed">
                        {t.setupVolDownDesc}
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={extSettings.volumeDownStopsAzan}
                    onChange={(e) => {
                      const val = e.target.checked;
                      updateExt((prev) => ({
                        ...prev,
                        volumeDownStopsAzan: val,
                      }));
                    }}
                    className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer shrink-0"
                  />
                </label>

                {/* 2. Interactive Azan Screen in Landscape / Horizontal Mode */}
                <label className="moazen-widget-sub p-3.5 rounded-xl border border-[#C6A04A]/40 flex items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#042B1E] border border-[#C6A04A]/45 text-[#DFC477] flex items-center justify-center shrink-0">
                      <Smartphone className="w-4 h-4 rotate-90" />
                    </div>
                    <div>
                      <span className="text-xs sm:text-sm font-black text-[#F8F5EA] block">
                        {t.setupLandscapeHeading}
                      </span>
                      <p className="text-[11px] text-[#CBEFE0]/75 mt-0.5 leading-relaxed">
                        {t.setupLandscapeDesc}
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={extSettings.landscapeAzanScreenEnabled}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setSmartAzanWidgetEnabled(val);
                      updateExt((prev) => ({
                        ...prev,
                        landscapeAzanScreenEnabled: val,
                      }));
                    }}
                    className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer shrink-0"
                  />
                </label>
              </div>

              {/* 3. Request Display Over Other Apps Permission */}
              {renderPermissionActionBox({
                permKey: 'overlay',
                title: selectedLang === 'ar' ? 'طلب إذن الظهور فوق التطبيقات الأخرى' : 'Display Over Other Apps Permission',
                benefitExplanation: t.permOverlayBenefitText,
                grantButtonText: selectedLang === 'ar' ? 'منح إذن الظهور فوق التطبيقات' : 'Grant Overlay Permission',
              })}
            </div>
          )}

          {/* =========================================================
              PAGE 5: العمل في الخلفية
          ========================================================= */}
          {currentStep === 5 && (
            <div className="space-y-3.5">
              {/* 1. Persistent Notification toggle */}
              <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/45 shadow-xs space-y-3">
                <h3 className="text-xs sm:text-sm font-black text-[#DFC477] border-b border-[#C6A04A]/25 pb-2">
                  {selectedLang === 'ar' ? 'الإشعار الدائم واستمرارية العمل في الخلفية' : 'Persistent Notification & Background Operation'}
                </h3>

                <label className="moazen-widget-sub p-3.5 rounded-xl border border-[#C6A04A]/40 flex items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#042B1E] border border-[#00CC8A]/45 text-[#00CC8A] flex items-center justify-center shrink-0">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs sm:text-sm font-black text-[#F8F5EA] block">
                        {t.setupPersistentHeading}
                      </span>
                      <p className="text-[11px] text-[#CBEFE0]/75 mt-0.5 leading-relaxed">
                        {t.setupPersistentDesc}
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={extSettings.persistentNotificationEnabled}
                    onChange={(e) => {
                      const val = e.target.checked;
                      updateExt((prev) => ({
                        ...prev,
                        persistentNotificationEnabled: val,
                      }));
                    }}
                    className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer shrink-0"
                  />
                </label>
              </div>

              {/* 2. Request Battery Optimization Exemption */}
              {renderPermissionActionBox({
                permKey: 'battery',
                title: selectedLang === 'ar' ? 'طلب استثناء التطبيق من تحسينات البطارية' : 'Battery Optimization Exemption',
                benefitExplanation: t.permBatteryBenefitText,
                grantButtonText: selectedLang === 'ar' ? 'منح استثناء تحسينات البطارية' : 'Grant Battery Exemption',
              })}

              <div className="bg-[#042B1E] border border-[#00CC8A]/45 rounded-2xl p-3.5 text-xs text-[#CBEFE0] leading-relaxed">
                <strong className="font-black text-[#00CC8A] block mb-0.5">
                  {selectedLang === 'ar' ? '✓ الخطوة التالية والأخيرة:' : '✓ Next & Final Step:'}
                </strong>
                {selectedLang === 'ar'
                  ? 'إعداد نافذة الأذان العائمة فوق التطبيقات والظهور على شاشة القفل وإضاءة الشاشة.'
                  : 'Configure floating prayer alerts, lock screen appearance, and exact alarms.'}
              </div>
            </div>
          )}

          {/* =========================================================
              PAGE 6: نافذة الأذان العائمة والظهور على شاشة القفل
          ========================================================= */}
          {currentStep === 6 && (
            <div className="space-y-3.5">
              {/* Feature Explanation & 4 Independent Control Switches */}
              <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/45 shadow-xs space-y-3">
                <div className="flex items-start gap-2.5 border-b border-[#C6A04A]/25 pb-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#00CC8A] text-[#042B1E] border border-[#DFC477]/50 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-black text-[#DFC477]">
                      {t.setupFloatingAzanHeading}
                    </h3>
                    <p className="text-[11px] text-[#CBEFE0]/80 mt-1 leading-relaxed">
                      {t.setupFloatingAzanDesc}
                    </p>
                  </div>
                </div>

                {/* 4 Independent Switches (Requirement 6) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="moazen-widget-sub p-3 rounded-xl border border-[#C6A04A]/40 flex items-center justify-between gap-2 cursor-pointer">
                    <div>
                      <span className="text-xs font-black text-[#F8F5EA] block">
                        {t.setupFloatingAzanHeading}
                      </span>
                      <span className="text-[10px] text-[#CBEFE0]/75">
                        {t.setupFloatingAzanDesc.slice(0, 40)}...
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={extSettings.floatingAzanWindowEnabled}
                      onChange={(e) => {
                        const val = e.target.checked;
                        setSmartAzanWidgetEnabled(val);
                        updateExt((prev) => ({
                          ...prev,
                          floatingAzanWindowEnabled: val,
                        }));
                      }}
                      className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer shrink-0"
                    />
                  </label>

                  <label className="moazen-widget-sub p-3 rounded-xl border border-[#C6A04A]/40 flex items-center justify-between gap-2 cursor-pointer">
                    <div>
                      <span className="text-xs font-black text-[#F8F5EA] block">
                        {t.setupLockScreenHeading}
                      </span>
                      <span className="text-[10px] text-[#CBEFE0]/75">
                        {t.setupLockScreenDesc}
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={extSettings.lockScreenAzanEnabled}
                      onChange={(e) => {
                        const val = e.target.checked;
                        updateExt((prev) => ({
                          ...prev,
                          lockScreenAzanEnabled: val,
                        }));
                      }}
                      className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer shrink-0"
                    />
                  </label>

                  <label className="moazen-widget-sub p-3 rounded-xl border border-[#C6A04A]/40 flex items-center justify-between gap-2 cursor-pointer">
                    <div>
                      <span className="text-xs font-black text-[#F8F5EA] block">
                        {t.setupWakeScreenHeading}
                      </span>
                      <span className="text-[10px] text-[#CBEFE0]/75">
                        {t.setupWakeScreenDesc}
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={extSettings.wakeScreenOnAzanEnabled}
                      onChange={(e) => {
                        const val = e.target.checked;
                        updateExt((prev) => ({
                          ...prev,
                          wakeScreenOnAzanEnabled: val,
                        }));
                      }}
                      className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer shrink-0"
                    />
                  </label>

                  <label className="moazen-widget-sub p-3 rounded-xl border border-[#C6A04A]/40 flex items-center justify-between gap-2 cursor-pointer">
                    <div>
                      <span className="text-xs font-black text-[#F8F5EA] block">
                        {selectedLang === 'ar' ? 'تشغيل صوت الأذان' : 'Enable Azan Audio'}
                      </span>
                      <span className="text-[10px] text-[#CBEFE0]/75">
                        {selectedLang === 'ar' ? 'تشغيل الأذان بالتزامن مع النافذة' : 'Play Azan synchronized with alerts'}
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={extSettings.azanSoundEnabled}
                      onChange={(e) => {
                        const val = e.target.checked;
                        onToggleAutoPlayAzan?.(val);
                        updateExt((prev) => ({
                          ...prev,
                          azanSoundEnabled: val,
                          azanNotificationsEnabled: val,
                        }));
                      }}
                      className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer shrink-0"
                    />
                  </label>
                </div>
              </div>

              {/* 1. Display Over Other Apps (SYSTEM_ALERT_WINDOW) */}
              {renderPermissionActionBox({
                permKey: 'overlay',
                title: selectedLang === 'ar' ? '1. إذن الظهور فوق التطبيقات الأخرى (SYSTEM_ALERT_WINDOW)' : '1. Display Over Other Apps Permission (SYSTEM_ALERT_WINDOW)',
                benefitExplanation: t.permOverlayBenefitText,
                grantButtonText: selectedLang === 'ar' ? 'فتح إعدادات الظهور فوق التطبيقات ومنح الإذن' : 'Open Overlay Settings',
              })}

              {/* 2. Notifications Permission */}
              {renderPermissionActionBox({
                permKey: 'notifications',
                title: selectedLang === 'ar' ? '2. إذن الإشعارات الرسمية (POST_NOTIFICATIONS)' : '2. Notifications Permission (POST_NOTIFICATIONS)',
                benefitExplanation: t.permNotificationBenefitText,
                grantButtonText: selectedLang === 'ar' ? 'منح إذن الإشعارات من إعدادات الهاتف' : 'Grant Notification Permission',
              })}

              {/* 3. Exact Alarms Permission (SCHEDULE_EXACT_ALARM) */}
              {renderPermissionActionBox({
                permKey: 'exact_alarm',
                title: selectedLang === 'ar' ? '3. إذن المنبهات الدقيقة (SCHEDULE_EXACT_ALARM)' : '3. Exact Alarms Permission (SCHEDULE_EXACT_ALARM)',
                benefitExplanation: t.permExactAlarmBenefitText,
                grantButtonText: selectedLang === 'ar' ? 'فتح إعدادات المنبهات الدقيقة ومنح الإذن' : 'Open Exact Alarms Settings',
              })}

              {/* 4. Lock Screen Display Permission (USE_FULL_SCREEN_INTENT) */}
              {renderPermissionActionBox({
                permKey: 'lock_screen',
                title: selectedLang === 'ar' ? '4. إذن الظهور على شاشة القفل وإضاءة الشاشة (Full Screen Intent)' : '4. Lock Screen Display Permission (Full Screen Intent)',
                benefitExplanation: t.permLockScreenBenefitText,
                grantButtonText: selectedLang === 'ar' ? 'فتح إعدادات شاشة القفل ومنح الإذن' : 'Open Lock Screen Settings',
              })}

              <div className="bg-[#042B1E] border border-[#00CC8A]/45 rounded-2xl p-3.5 text-xs text-[#CBEFE0] leading-relaxed">
                <strong className="font-black text-[#00CC8A] block mb-0.5">
                  {selectedLang === 'ar' ? '✓ ملاحظة مهمة:' : '✓ Important Note:'}
                </strong>
                {selectedLang === 'ar'
                  ? 'يمكنك تخطي هذه الصفحة الآن وتفعيل أو تعديل أي ميزة أو إذن لاحقًا من داخل صفحة الإعدادات، وستعمل بقية وظائف التطبيق بصورة طبيعية تمامًا.'
                  : 'You can skip this page now and configure any permission or setting later in Settings, while all other app features remain fully operational.'}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Navigation Bar: Previous | Skip | Next / Finish */}
        <div className="p-4 bg-[#064832] border-t-2 border-[#C6A04A]/55 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2">
            {currentStep > 1 && (
              <button
                type="button"
                onClick={() => setCurrentStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5 | 6)}
                className="min-h-[44px] py-2.5 px-4 rounded-xl border border-[#C6A04A]/65 text-xs font-bold text-[#DFC477] hover:bg-[#042B1E] flex items-center gap-1 transition-all cursor-pointer"
              >
                {dir === 'rtl' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                <span>{t.setupBack}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSkipStep}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-[#042B1E] hover:bg-[#075B40] border border-[#C6A04A]/45 text-[#CBEFE0] text-xs font-bold transition-all cursor-pointer"
            >
              {t.setupSkip}
            </button>
          </div>

          {currentStep < 6 ? (
            <button
              type="button"
              onClick={handleNextStep}
              className="min-h-[44px] py-2.5 px-6 rounded-xl bg-[#00CC8A] hover:bg-[#159568] text-[#042B1E] text-xs font-black flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
            >
              <span>{t.setupNext}</span>
              {dir === 'rtl' ? <ChevronLeft className="w-4 h-4 text-[#042B1E]" /> : <ChevronRight className="w-4 h-4 text-[#042B1E]" />}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinishSetup}
              className="min-h-[44px] py-2.5 px-7 rounded-xl bg-[#00CC8A] hover:bg-[#159568] text-[#042B1E] border border-[#DFC477] text-xs sm:text-sm font-black flex items-center gap-2 shadow-md transition-all cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{t.setupFinish}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
