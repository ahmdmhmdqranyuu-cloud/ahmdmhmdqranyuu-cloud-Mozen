import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  RotateCcw,
  MapPin,
  Compass,
  Volume2,
  Play,
  Pause,
  Square,
  Sparkles,
  Sun,
  Moon,
  Clock,
  Info,
  ShieldCheck,
  Globe,
  CheckCircle2,
  Languages,
  Check,
  Sliders,
  X,
  ArrowRight,
  SlidersHorizontal,
  FolderOpen,
  Save,
  AlertTriangle,
  Search,
  RefreshCw,
  Eye,
  BookOpen,
} from 'lucide-react';
import { TimeSliderPicker } from '../common/TimeSliderPicker';
import {
  CALCULATION_METHODS,
  ASR_METHODS,
  HIGH_LATITUDE_RULES,
  calculatePrayerTimes,
  calculateNightThirds,
  detectDaylightSavingStatus,
  getSavedDstMode,
  setSavedDstMode,
} from '../../utils/prayerTimes';
import {
  searchWorldCities,
  getWorldCountries,
  getWorldRegionsForCountry,
  searchGlobalLocationsOnline,
  detectSmartGpsLocation,
  savePersistentLocation,
  getLastSuccessfulGpsLocation,
  resetAllFirstTimeOnboardingFlags,
  WorldCity,
} from '../../data/worldCitiesData';
import { EGYPT_GOVERNORATES_DATA } from '../../data/egyptLocationsData';
import { PermissionsModal, resetFirstRunPermissionsState } from './PermissionsModal';
import {
  isSmartAzanWidgetEnabled,
  setSmartAzanWidgetEnabled,
} from './SmartAzanIqamaWidget';
import {
  AppSoundPreferences,
  AppSoundSectionKey,
  CityLocation,
  DstMode,
  HighLatitudeRule,
  PrayerKey,
  SectionAudioConfig,
  UserProfile,
} from '../../types';
import {
  AZAN_VOICES,
  FAJR_AZAN_VOICES,
  IQAMA_VOICES,
  PRE_PRAYER_AUDIO_OPTIONS,
  MORNING_AZKAR_AUDIO_OPTIONS,
  EVENING_AZKAR_AUDIO_OPTIONS,
  QURAN_RECITERS,
  DUHA_AUDIO_FILE,
  DUA_AFTER_AZAN_AUDIO_FILE,
  soundService,
  SALAWAT_AUDIO_OPTIONS,
  MUSAHARATI_AUDIO_OPTIONS,
} from '../../utils/audioPlayer';
import { AZKAR_LIST } from '../../data/azkarData';

import { reminderScheduler, computeSalawatWindowForDate } from '../../utils/reminderScheduler';
import { ComprehensiveRemindersSettings, RepeatUnit } from '../../types/reminders';
import {
  AppLanguage,
  SUPPORTED_LANGUAGES,
  detectDeviceLanguage,
  getSavedLanguage,
  setSavedLanguage,
  getTranslation,
} from '../../utils/i18n';
import {
  getExtendedSetupSettings,
  saveExtendedSetupSettings,
  ExtendedSetupSettings,
} from '../../utils/androidPermissionsManager';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onUpdateCity: (city: CityLocation) => void;
  onUpdateCalculationMethod: (methodId: string) => void;
  onUpdateAzanVoice: (voice: string) => void;
  onUpdateFajrAzanVoice?: (voice: string) => void;
  onUpdateIqamaVoice?: (voice: string) => void;
  onToggleAutoPlayAzan?: (enabled: boolean) => void;
  onToggleSoundEnabled?: (enabled: boolean) => void;
  onUpdateUser?: (updater: (prev: UserProfile) => UserProfile) => void;
  onOpenFirstTimeSetup?: () => void;
  onLogoutReset?: () => void;
  onTriggerTestSmartAzanWidget?: () => void;
  onOpenPrayerSettings?: (prayerKey: PrayerKey) => void;
}

const AutoFitBannerTitle: React.FC<{ text: string; isRootTitle?: boolean }> = ({
  text,
  isRootTitle = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [fontSize, setFontSize] = useState<number>(isRootTitle ? 28 : 20);

  const fitText = useCallback(() => {
    const box = containerRef.current;
    const span = textRef.current;
    if (!box || !span) return;

    const maxWidth = Math.max(40, box.clientWidth - 10);
    const maxHeight = Math.max(18, box.clientHeight - 4);
    const maxPx = isRootTitle ? Math.min(34, Math.floor(maxHeight * 0.85)) : Math.min(26, Math.floor(maxHeight * 0.78));
    const minPx = 10;

    let size = Math.max(minPx, maxPx);
    span.style.fontSize = `${size}px`;
    span.style.whiteSpace = text.length <= 16 ? 'nowrap' : 'normal';

    while (size > minPx && (span.scrollWidth > maxWidth || span.scrollHeight > maxHeight)) {
      size -= 1;
      span.style.fontSize = `${size}px`;
    }
    setFontSize(size);
  }, [text, isRootTitle]);

  useEffect(() => {
    fitText();
    const box = containerRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => fitText());
    ro.observe(box);
    return () => ro.disconnect();
  }, [fitText]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex items-center justify-center text-center px-1.5 overflow-hidden"
    >
      <span
        ref={textRef}
        style={{ fontSize: `${fontSize}px` }}
        className="font-cairo font-black text-[#DFC477] leading-[1.12] text-center block max-w-full break-words"
      >
        {text}
      </span>
    </div>
  );
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdateCity,
  onUpdateCalculationMethod,
  onUpdateAzanVoice,
  onUpdateFajrAzanVoice,
  onUpdateIqamaVoice,
  onToggleAutoPlayAzan,
  onToggleSoundEnabled,
  onUpdateUser,
  onOpenFirstTimeSetup,
  onLogoutReset,
  onTriggerTestSmartAzanWidget,
  onOpenPrayerSettings,
}) => {
  // Navigation: null = Main Settings Overview, string = Dedicated Subpage of that widget
  const [activeWidgetId, setActiveWidgetId] = useState<string | null>(null);
  // Inside dedicated subpage: collapsed by default, expandable on click
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);

  const [smartWidgetEnabled, setSmartWidgetEnabled] = useState<boolean>(() =>
    isSmartAzanWidgetEnabled()
  );
  const [extSetup, setExtSetup] = useState<ExtendedSetupSettings>(() =>
    getExtendedSetupSettings()
  );

  // Language & DST states
  const [currentLang, setCurrentLang] = useState<AppLanguage>(
    () => user.language || getSavedLanguage()
  );
  useEffect(() => {
    const resolved = user.language || getSavedLanguage();
    if (resolved !== currentLang) {
      setCurrentLang(resolved);
    }
  }, [user.language, isOpen]);
  const [dstMode, setDstMode] = useState<DstMode>(
    () => user.dstMode || getSavedDstMode()
  );

  // Reminders Settings
  const [reminderSettings, setReminderSettings] = useState<ComprehensiveRemindersSettings>(() =>
    reminderScheduler.getSettings()
  );
  const [playingReminderTrack, setPlayingReminderTrack] = useState<string | null>(null);
  const [azkarSaveToast, setAzkarSaveToast] = useState(false);
  const [toastMessage, setToastMessage] = useState<string>(
    '✓ تم حفظ التعديلات وتحديث الإعدادات تلقائياً'
  );

  // Audition voices
  const [auditioningVoice, setAuditioningVoice] = useState<string | null>(null);
  const [auditioningFajrVoice, setAuditioningFajrVoice] = useState<string | null>(null);
  const [auditioningIqama, setAuditioningIqama] = useState<string | null>(null);
  const [auditioningSoundSection, setAuditioningSoundSection] = useState<AppSoundSectionKey | null>(null);
  const [liveCountdownInfo, setLiveCountdownInfo] = useState<{
    prayerName: string;
    countdownStr: string;
    remainingSeconds: number;
  } | null>(null);

  React.useEffect(() => {
    const handleCountdown = (e: Event) => {
      const custom = e as CustomEvent<{
        countdownStr: string;
        prayerName: string;
        remainingSeconds: number;
      }>;
      if (custom.detail?.countdownStr) {
        setLiveCountdownInfo({
          prayerName: custom.detail.prayerName,
          countdownStr: custom.detail.countdownStr,
          remainingSeconds: custom.detail.remainingSeconds,
        });
      }
    };
    window.addEventListener('pre_prayer_countdown', handleCountdown);
    return () => window.removeEventListener('pre_prayer_countdown', handleCountdown);
  }, []);

  // City & Country & Offline Egypt Governorate search
  const [selectedEgyptGovId, setSelectedEgyptGovId] = useState<string>('gov_cairo');
  const [egyptSearchQuery, setEgyptSearchQuery] = useState<string>('');
  const [selectedCountry, setSelectedCountry] = useState<string>(user.city?.country || '');
  const [selectedState, setSelectedState] = useState<string>('');
  const [citySearch, setCitySearch] = useState('');
  const [onlineSearchResults, setOnlineSearchResults] = useState<WorldCity[]>([]);
  const [onlineSearching, setOnlineSearching] = useState(false);
  const [onlineSearchNotice, setOnlineSearchNotice] = useState<string | null>(null);
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [pendingGpsCity, setPendingGpsCity] = useState<CityLocation | null>(null);
  const [lastSavedGps, setLastSavedGps] = useState<CityLocation | null>(() =>
    getLastSuccessfulGpsLocation()
  );
  const [permissionsModalOpen, setPermissionsModalOpen] = useState(false);
  const [profileNameInput, setProfileNameInput] = useState(user.name || 'أحمد محمد');
  const [saveStatusBanner, setSaveStatusBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [salawatIntervalInput, setSalawatIntervalInput] = useState<string>(() =>
    String(reminderScheduler.getSettings().salawat.repeatInterval || 15)
  );
  const [manualLatInput, setManualLatInput] = useState<string>(() =>
    String(user.city?.latitude ?? 30.0444)
  );
  const [manualLngInput, setManualLngInput] = useState<string>(() =>
    String(user.city?.longitude ?? 31.2357)
  );
  const [manualCityNameInput, setManualCityNameInput] = useState<string>(() =>
    user.city?.name || ''
  );
  const [manualCoordError, setManualCoordError] = useState<string | null>(null);

  useEffect(() => {
    setSalawatIntervalInput(String(reminderSettings.salawat.repeatInterval || 15));
  }, [reminderSettings.salawat.repeatInterval]);

  useEffect(() => {
    if (user.city) {
      setManualLatInput(String(user.city.latitude));
      setManualLngInput(String(user.city.longitude));
      setManualCityNameInput(user.city.name || '');
    }
  }, [user.city?.latitude, user.city?.longitude, user.city?.name]);

  // Azkar Read-Only Preview & Musaharati Audio Preview State
  const [azkarPreviewCategory, setAzkarPreviewCategory] = useState<'sabah' | 'masaa' | null>(null);
  const previewAzkarItems = useMemo(() => {
    if (!azkarPreviewCategory) return [];
    return AZKAR_LIST.filter((item) => item.category === azkarPreviewCategory);
  }, [azkarPreviewCategory]);

  const savedMusaharatiAudio = reminderSettings.musaharati?.audioFile || 'musaharati_1';
  const [pendingMusaharatiAudio, setPendingMusaharatiAudio] = useState<string>(
    () => reminderScheduler.getSettings().musaharati?.audioFile || 'musaharati_1'
  );
  const [musaharatiPreviewId, setMusaharatiPreviewId] = useState<string | null>(null);
  const [musaharatiPreviewState, setMusaharatiPreviewState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [musaharatiDurations, setMusaharatiDurations] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen || activeWidgetId !== 'ramadan_fasting') {
      if (musaharatiPreviewId) {
        soundService.stopAudio();
        setMusaharatiPreviewId(null);
        setMusaharatiPreviewState('idle');
      }
      return;
    }
    setPendingMusaharatiAudio(reminderSettings.musaharati?.audioFile || 'musaharati_1');
    let cancelled = false;
    MUSAHARATI_AUDIO_OPTIONS.forEach((opt) => {
      if (!musaharatiDurations[opt.id]) {
        soundService.getAudioDurationFormatted(opt.filePath).then((dur) => {
          if (!cancelled) {
            setMusaharatiDurations((prev) => ({ ...prev, [opt.id]: dur }));
          }
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeWidgetId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleBack = (e: Event) => {
      e.preventDefault();
      if (azkarPreviewCategory) {
        setAzkarPreviewCategory(null);
        return;
      }
      if (permissionsModalOpen) {
        setPermissionsModalOpen(false);
        return;
      }
      soundService.stopAudio();
      setMusaharatiPreviewId(null);
      setMusaharatiPreviewState('idle');
      if (activeWidgetId !== null) {
        setActiveWidgetId(null);
        setExpandedGroup(null);
      } else {
        onClose();
      }
    };
    window.addEventListener('moazenBackRequested', handleBack);
    return () => window.removeEventListener('moazenBackRequested', handleBack);
  }, [isOpen, azkarPreviewCategory, permissionsModalOpen, activeWidgetId, onClose]);

  const worldCountries = useMemo(() => getWorldCountries(), [onlineSearchResults]);
  const worldRegions = useMemo(
    () => (selectedCountry ? getWorldRegionsForCountry(selectedCountry) : []),
    [selectedCountry, onlineSearchResults]
  );
  const filteredCities = useMemo(
    () => searchWorldCities(citySearch, selectedCountry || undefined, selectedState || undefined),
    [citySearch, selectedCountry, selectedState, onlineSearchResults]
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
        loc.governorate.toLowerCase().includes(q) ||
        loc.type.toLowerCase().includes(q)
    );
  }, [egyptSearchQuery, selectedEgyptGov]);

  if (!isOpen) return null;

  const t = getTranslation(currentLang);
  const isRtl = currentLang === 'ar' || currentLang === 'ur';
  const dstStatus = detectDaylightSavingStatus(new Date(), user.city.timezone);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setAzkarSaveToast(true);
    setTimeout(() => setAzkarSaveToast(false), 2200);
  };

  const handleSaveCurrentSection = (sectionId: string) => {
    try {
      // 1. Flush reminder settings
      reminderScheduler.updateSettings((prev) => ({ ...prev, ...reminderSettings }));
      reminderScheduler.rescheduleAll();

      // 2. Persist user preferences to localStorage
      if (typeof window !== 'undefined') {
        localStorage.setItem('moazen_user_settings', JSON.stringify(user));
      }

      // 3. Trigger native Android Bridge sync if available
      const winBridge = typeof window !== 'undefined'
        ? (window as unknown as { AndroidPrayerBridge?: { syncNativePrayerConfig?: (s: string) => void } }).AndroidPrayerBridge
        : null;

      if (winBridge && typeof winBridge.syncNativePrayerConfig === 'function') {
        const payload = {
          city_latitude: user.city?.latitude || 21.4225,
          city_longitude: user.city?.longitude || 39.8262,
          city_name: user.city?.name || 'مكة المكرمة',
          calc_method: user.calculationMethod || 'makkah',
          asr_method: user.asrJuristicMethod || 'standard',
          high_latitude_rule: user.highLatitudeRule || 'angle_based',
          azan_voice: user.azanVoice || 'makkah',
          fajr_voice: user.fajrAzanVoice || 'abdulbasit_fajr',
          azanSoundEnabled: user.autoPlayAzan !== false,
          pre_prayer_alert_enabled: reminderSettings.prePrayerAlert?.enabled !== false,
          salawat_enabled: reminderSettings.salawat.enabled,
          salawat_auto_after_fajr_iqama: reminderSettings.salawat.autoAfterFajrIqama !== false,
          salawat_time: reminderSettings.salawat.startTime || '06:00',
          salawat_end_time: reminderSettings.salawat.endTime || '23:59',
          salawat_repeat_type: reminderSettings.salawat.repeatType || 'repeat',
          salawat_repeat_interval: reminderSettings.salawat.repeatInterval || 15,
          salawat_repeat_unit: reminderSettings.salawat.repeatUnit || 'minutes',
          salawat_audio: reminderSettings.salawat.audioFile || 'salawat_1',
          salawat_volume_percent: reminderSettings.salawat.volumePercent ?? 85,
          morning_azkar_enabled: reminderSettings.morningAzkar.enabled,
          morning_azkar_time: reminderSettings.morningAzkar.startTime || '08:00',
          evening_azkar_enabled: reminderSettings.eveningAzkar.enabled,
          evening_azkar_time: reminderSettings.eveningAzkar.startTime || '21:00',
          azkar_volume_percent:
            reminderSettings.azkarVolumePercent ??
            reminderSettings.morningAzkar.volumePercent ??
            100,
          musaharati_audio: reminderSettings.musaharati?.audioFile || 'musaharati_1',
        };
        winBridge.syncNativePrayerConfig(JSON.stringify(payload));
      }

      const widgetTitle = widgetsList.find((w) => w.id === sectionId)?.title || 'هذا القسم';
      setSaveStatusBanner({
        type: 'success',
        message: `✓ تم حفظ جميع تعديلات «${widgetTitle}» وتطبيق الجدولة الدائمة في الخلفية بنجاح!`,
      });
      showToast(`✓ تم حفظ تعديلات ${widgetTitle} بنجاح`);
      setTimeout(() => setSaveStatusBanner(null), 4500);
    } catch (err) {
      console.error('Error saving settings:', err);
      setSaveStatusBanner({
        type: 'error',
        message: '✕ حدث خطأ غير متوقع أثناء حفظ التعديلات. يرجى إعادة المحاولة.',
      });
      setTimeout(() => setSaveStatusBanner(null), 4500);
    }
  };

  const handleSelectLanguage = (lang: AppLanguage) => {
    setCurrentLang(lang);
    setSavedLanguage(lang);
    if (onUpdateUser) {
      onUpdateUser((prev) => ({ ...prev, language: lang }));
    }
    const langObj = SUPPORTED_LANGUAGES.find((l) => l.code === lang);
    showToast(`✓ تم تغيير لغة التطبيق إلى ${langObj?.nativeName || lang}`);
  };

  const handleAutoDetectLanguage = () => {
    const detected = detectDeviceLanguage();
    handleSelectLanguage(detected);
  };

  const handleSelectDstMode = (mode: DstMode) => {
    setDstMode(mode);
    setSavedDstMode(mode);
    if (onUpdateUser) {
      onUpdateUser((prev) => ({ ...prev, dstMode: mode }));
    }
    showToast(
      mode === 'auto'
        ? '✓ تم تفعيل الاكتشاف التلقائي للتوقيت الصيفي والشتوي حسب الهاتف'
        : mode === 'summer'
        ? '✓ تم تفعيل التوقيت الصيفي (+60 دقيقة) وتحديث مواقيت الصلاة'
        : '✓ تم تفعيل التوقيت الشتوي القياسي وتحديث مواقيت الصلاة'
    );
  };

  const handleUpdateReminder = (
    updater: (prev: ComprehensiveRemindersSettings) => ComprehensiveRemindersSettings
  ) => {
    reminderScheduler.updateSettings(updater);
    setReminderSettings(reminderScheduler.getSettings());
    showToast('✓ تم حفظ إعدادات التنبيهات وجدولتها بنجاح');
  };

  const resolvedAppSounds: AppSoundPreferences = {
    fajrAzan: user.appSounds?.fajrAzan || {
      enabled: user.prayerAzanEnabled?.fajr !== false,
      trackId: user.fajrAzanVoice || 'abdulbasit_fajr',
      volumePercent: 100,
    },
    regularAzan: user.appSounds?.regularAzan || {
      enabled: user.autoPlayAzan !== false,
      trackId: user.azanVoice || 'makkah',
      volumePercent: 100,
    },
    prePrayer: user.appSounds?.prePrayer || {
      enabled: reminderSettings.prePrayerAlert?.enabled !== false,
      trackId: 'pre_prayer_15m',
      volumePercent: 90,
    },
    azkar: user.appSounds?.azkar || {
      enabled: reminderSettings.morningAzkar.enabled || reminderSettings.eveningAzkar.enabled,
      trackId: reminderSettings.morningAzkar.audioFile || 'azkar_sabah_1',
      secondaryTrackId: reminderSettings.eveningAzkar.audioFile || 'azkar_massa_1',
      volumePercent: reminderSettings.azkarVolumePercent ?? 100,
    },
    tasbihDua: user.appSounds?.tasbihDua || {
      enabled: true,
      trackId: 'salawat_1',
      volumePercent: 85,
    },
    quran: user.appSounds?.quran || {
      enabled: true,
      trackId: 'alafasy',
      volumePercent: 100,
    },
    otherAlerts: user.appSounds?.otherAlerts || {
      enabled: user.iqamaEnabled !== false,
      trackId: user.iqamaVoice || 'iqama_1',
      secondaryTrackId: reminderSettings.salawat.audioFile || 'salawat_1',
      volumePercent: reminderSettings.salawat.volumePercent ?? 85,
    },
  };

  const handleUpdateAppSoundSection = (
    key: AppSoundSectionKey,
    patch: Partial<SectionAudioConfig>
  ) => {
    const updatedSection: SectionAudioConfig = {
      ...resolvedAppSounds[key],
      ...patch,
    };
    const nextSounds: AppSoundPreferences = {
      ...resolvedAppSounds,
      [key]: updatedSection,
    };

    if (onUpdateUser) {
      onUpdateUser((prev) => {
        const nextConfigs = { ...(prev.prayerConfigs || {}) };
        if (key === 'fajrAzan' && nextConfigs.fajr) {
          nextConfigs.fajr = {
            ...nextConfigs.fajr,
            soundEnabled: updatedSection.enabled,
            azanVoice: updatedSection.trackId,
            volumePercent: updatedSection.volumePercent,
          };
        }
        if (key === 'regularAzan') {
          (['dhuhr', 'asr', 'maghrib', 'isha'] as PrayerKey[]).forEach((pk) => {
            if (nextConfigs[pk]) {
              nextConfigs[pk] = {
                ...nextConfigs[pk]!,
                soundEnabled: updatedSection.enabled,
                azanVoice: updatedSection.trackId,
                volumePercent: updatedSection.volumePercent,
              };
            }
          });
        }
        return {
          ...prev,
          appSounds: nextSounds,
          prayerConfigs: nextConfigs,
          fajrAzanVoice: key === 'fajrAzan' ? updatedSection.trackId : prev.fajrAzanVoice,
          azanVoice: key === 'regularAzan' ? updatedSection.trackId : prev.azanVoice,
          autoPlayAzan: key === 'regularAzan' ? updatedSection.enabled : prev.autoPlayAzan,
          prePrayerReminderEnabled:
            key === 'prePrayer' ? updatedSection.enabled : prev.prePrayerReminderEnabled,
          iqamaEnabled: key === 'otherAlerts' ? updatedSection.enabled : prev.iqamaEnabled,
          iqamaSoundEnabled:
            key === 'otherAlerts' ? updatedSection.enabled : prev.iqamaSoundEnabled,
          iqamaVoice: key === 'otherAlerts' ? updatedSection.trackId : prev.iqamaVoice,
        };
      });
    }

    if (key === 'prePrayer') {
      reminderScheduler.updateSettings((prev) => ({
        ...prev,
        prePrayerAlert: {
          ...prev.prePrayerAlert,
          enabled: updatedSection.enabled,
        },
      }));
      setReminderSettings(reminderScheduler.getSettings());
    } else if (key === 'azkar') {
      reminderScheduler.updateSettings((prev) => ({
        ...prev,
        azkarVolumePercent: updatedSection.volumePercent,
        morningAzkar: {
          ...prev.morningAzkar,
          enabled: updatedSection.enabled,
          audioFile: updatedSection.trackId,
          volumePercent: updatedSection.volumePercent,
        },
        eveningAzkar: {
          ...prev.eveningAzkar,
          enabled: updatedSection.enabled,
          audioFile: updatedSection.secondaryTrackId || prev.eveningAzkar.audioFile,
          volumePercent: updatedSection.volumePercent,
        },
      }));
      setReminderSettings(reminderScheduler.getSettings());
    } else if (key === 'otherAlerts') {
      reminderScheduler.updateSettings((prev) => ({
        ...prev,
        salawat: {
          ...prev.salawat,
          audioFile: updatedSection.secondaryTrackId || prev.salawat.audioFile,
          volumePercent: updatedSection.volumePercent,
        },
      }));
      setReminderSettings(reminderScheduler.getSettings());
    }
  };

  const handlePreviewAppSoundSection = (key: AppSoundSectionKey) => {
    if (auditioningSoundSection === key) {
      soundService.stopAudio();
      setAuditioningSoundSection(null);
      return;
    }
    soundService.stopAudio();
    setAuditioningVoice(null);
    setAuditioningFajrVoice(null);
    setAuditioningIqama(null);
    setPlayingReminderTrack(null);
    setAuditioningSoundSection(key);

    const cfg = resolvedAppSounds[key];
    const done = () => setAuditioningSoundSection(null);

    if (key === 'fajrAzan' || key === 'regularAzan') {
      soundService.playAzan(cfg.trackId, key === 'fajrAzan', done, done, cfg.volumePercent);
    } else if (key === 'prePrayer') {
      const opt = PRE_PRAYER_AUDIO_OPTIONS.find((o) => o.id === cfg.trackId) || PRE_PRAYER_AUDIO_OPTIONS[0];
      soundService.playTrack(opt.filePath, opt.id, 'pre_prayer', done, done, cfg.volumePercent);
    } else if (key === 'azkar') {
      const opt = MORNING_AZKAR_AUDIO_OPTIONS.find((o) => o.id === cfg.trackId) || MORNING_AZKAR_AUDIO_OPTIONS[0];
      soundService.playTrack(opt.filePath, opt.id, 'azkar_morning', done, done, cfg.volumePercent);
    } else if (key === 'tasbihDua') {
      const opt = SALAWAT_AUDIO_OPTIONS.find((o) => o.id === cfg.trackId) || SALAWAT_AUDIO_OPTIONS[0];
      soundService.playTrack(opt.filePath, opt.id, 'salawat', done, done, cfg.volumePercent);
    } else if (key === 'quran') {
      const reciter = QURAN_RECITERS.find((r) => r.id === cfg.trackId) || QURAN_RECITERS[0];
      soundService.playTrack(
        `https://cdn.islamic.network/quran/audio/128/${reciter.serverKey}/1.mp3`,
        `quran_${reciter.id}`,
        'recitation',
        done,
        done,
        cfg.volumePercent,
        { forceUserAction: true }
      );
    } else {
      soundService.playIqama(cfg.trackId, done, done, cfg.volumePercent);
    }
  };

  const handleSelectFajrVoice = (voiceId: string) => {
    if (onUpdateFajrAzanVoice) {
      onUpdateFajrAzanVoice(voiceId);
    } else if (onUpdateUser) {
      onUpdateUser((prev) => ({ ...prev, fajrAzanVoice: voiceId }));
    }
    const voiceObj = FAJR_AZAN_VOICES.find((v) => v.id === voiceId);
    showToast(`✓ تم اعتماد ${voiceObj?.name || 'صوت أذان الفجر'} كصوت رسمي لصلاة الفجر`);
  };

  const handleAuditionFajrVoice = (voiceId: string) => {
    if (auditioningFajrVoice === voiceId) {
      soundService.stopAudio();
      setAuditioningFajrVoice(null);
    } else {
      soundService.stopAudio();
      setAuditioningVoice(null);
      setAuditioningIqama(null);
      setPlayingReminderTrack(null);
      setAuditioningFajrVoice(voiceId);
      soundService.playAzan(voiceId, () => setAuditioningFajrVoice(null));
    }
  };

  const handleAuditionVoice = (voiceId: string) => {
    if (auditioningVoice === voiceId) {
      soundService.stopAudio();
      setAuditioningVoice(null);
    } else {
      soundService.stopAudio();
      setAuditioningFajrVoice(null);
      setAuditioningIqama(null);
      setPlayingReminderTrack(null);
      setAuditioningVoice(voiceId);
      soundService.playAzan(voiceId, () => setAuditioningVoice(null));
    }
  };

  const handleAuditionIqama = (iqamaId: string) => {
    if (auditioningIqama === iqamaId) {
      soundService.stopAudio();
      setAuditioningIqama(null);
    } else {
      soundService.stopAudio();
      setAuditioningVoice(null);
      setAuditioningFajrVoice(null);
      setPlayingReminderTrack(null);
      setAuditioningIqama(iqamaId);
      soundService.playIqama(iqamaId, () => setAuditioningIqama(null));
    }
  };

  const handleAuditionReminderAudio = (trackId: string, filePath: string, category: string) => {
    if (playingReminderTrack === trackId) {
      soundService.stopAudio();
      setPlayingReminderTrack(null);
    } else {
      soundService.stopAudio();
      setAuditioningVoice(null);
      setAuditioningFajrVoice(null);
      setAuditioningIqama(null);
      setMusaharatiPreviewId(null);
      setMusaharatiPreviewState('idle');
      setPlayingReminderTrack(trackId);
      soundService.playTrack(filePath, trackId, category, () => setPlayingReminderTrack(null));
    }
  };

  const handleMusaharatiPlayPause = (trackId: string, filePath: string) => {
    if (musaharatiPreviewId === trackId && musaharatiPreviewState === 'playing') {
      if (soundService.pauseAudio()) {
        setMusaharatiPreviewState('paused');
      }
      return;
    }
    if (musaharatiPreviewId === trackId && musaharatiPreviewState === 'paused') {
      if (soundService.resumeAudio()) {
        setMusaharatiPreviewState('playing');
        return;
      }
    }
    // Start a fresh preview (automatically stops any previously playing track)
    soundService.stopAudio();
    setAuditioningVoice(null);
    setAuditioningFajrVoice(null);
    setAuditioningIqama(null);
    setPlayingReminderTrack(null);
    setMusaharatiPreviewId(trackId);
    setMusaharatiPreviewState('playing');
    soundService.playTrack(filePath, trackId, 'musaharati', () => {
      setMusaharatiPreviewId(null);
      setMusaharatiPreviewState('idle');
    });
  };

  const handleStopMusaharatiPreview = () => {
    soundService.stopAudio();
    setMusaharatiPreviewId(null);
    setMusaharatiPreviewState('idle');
  };

  const handleSaveMusaharatiSelection = () => {
    const chosenId = pendingMusaharatiAudio || 'musaharati_1';
    handleUpdateReminder((prev) => ({
      ...prev,
      musaharati: { ...prev.musaharati, audioFile: chosenId },
    }));
    const winBridge =
      typeof window !== 'undefined'
        ? (window as unknown as { AndroidPrayerBridge?: { syncNativePrayerConfig?: (s: string) => void } }).AndroidPrayerBridge
        : null;
    if (winBridge && typeof winBridge.syncNativePrayerConfig === 'function') {
      try {
        winBridge.syncNativePrayerConfig(
          JSON.stringify({
            musaharati_audio: chosenId,
            musaharati_enabled: reminderSettings.musaharati.enabled,
            musaharati_time: reminderSettings.musaharati.time || '03:30',
          })
        );
      } catch {
        // ignore bridge fallback
      }
    }
    showToast('✓ تم حفظ واختيار نغمة المسحراتي الرسمية بنجاح');
  };

  const applyLocationToApp = (city: CityLocation, sourceLabel?: string) => {
    onUpdateCity(city);
    savePersistentLocation(city);
    if (city.recommendedMethod && !user.calculationMethodManuallySelected) {
      if (onUpdateUser) {
        onUpdateUser((prev) => ({
          ...prev,
          calculationMethod: prev.calculationMethodManuallySelected
            ? prev.calculationMethod
            : city.recommendedMethod!,
        }));
      } else {
        onUpdateCalculationMethod(city.recommendedMethod);
      }
    }
    setSelectedCountry(city.country);
    setSelectedState(city.state || '');
    window.dispatchEvent(new CustomEvent('prayerTimesUpdated'));
    showToast(
      `✓ تم اعتماد الموقع وتحديث المواقيت والقبلة والتقويم: ${city.name}${
        sourceLabel ? ` (${sourceLabel})` : ''
      }`
    );
  };

  const handleDetectGps = () => {
    setDetectingGps(true);
    setGpsNotice(null);
    setGpsError(null);

    detectSmartGpsLocation(
      (detectedCity, message) => {
        setDetectingGps(false);
        setPendingGpsCity(detectedCity);
        setLastSavedGps(getLastSuccessfulGpsLocation());
        setGpsNotice(message);
      },
      (errorMsg) => {
        setDetectingGps(false);
        setGpsError(errorMsg);
        setLastSavedGps(getLastSuccessfulGpsLocation());
      },
      { autoSaveActiveLocation: false }
    );
  };

  const handleOnlineWorldSearch = async () => {
    const q = citySearch.trim();
    if (q.length < 2) {
      setOnlineSearchNotice('اكتب حرفين على الأقل للبحث العالمي عبر OpenStreetMap.');
      return;
    }
    setOnlineSearching(true);
    setOnlineSearchNotice(null);
    const countryCode = worldCountries.find((c) => c.country === selectedCountry)?.countryCode;
    const results = await searchGlobalLocationsOnline(q, countryCode);
    setOnlineSearching(false);
    setOnlineSearchResults(results);
    if (results.length === 0) {
      setOnlineSearchNotice('لم يتم العثور على نتائج إضافية أونلاين أو الاتصال غير متاح حاليًا.');
    } else {
      setOnlineSearchNotice(`✓ تم العثور على ${results.length} موقع إضافي وحفظها محليًا للاستخدام دون إنترنت.`);
    }
  };

  const toggleGroup = (groupId: string) => {
    soundService.stopAudio();
    setAuditioningVoice(null);
    setAuditioningFajrVoice(null);
    setAuditioningIqama(null);
    setPlayingReminderTrack(null);
    setExpandedGroup((prev) => (prev === groupId ? null : groupId));
  };

  const ramadanPrayers = calculatePrayerTimes(
    user.city,
    new Date(),
    user.calculationMethod,
    user.asrJuristicMethod || 'standard',
    user.manualPrayerAdjustments || {},
    user.dstMode,
    user.highLatitudeRule || 'angle_based'
  );
  const nightThirds = calculateNightThirds(
    user.city,
    new Date(),
    user.calculationMethod,
    user.asrJuristicMethod || 'standard',
    user.manualPrayerAdjustments || {},
    user.dstMode,
    user.highLatitudeRule || 'angle_based'
  );
  const todayFajrPrayer = ramadanPrayers.find((p) => p.key === 'fajr');
  const todayMaghribPrayer = ramadanPrayers.find((p) => p.key === 'maghrib');
  const imsakLeadMins = reminderSettings.imsakReminder?.minutesBeforeFajr ?? 10;
  const imsakTimeFormatted = todayFajrPrayer
    ? new Date(todayFajrPrayer.timestamp.getTime() - imsakLeadMins * 60000).toLocaleTimeString(
        currentLang === 'ar' ? 'ar-EG' : 'en-US',
        { hour: '2-digit', minute: '2-digit' }
      )
    : '--:--';
  const iftarTimeFormatted = todayMaghribPrayer?.time || '--:--';

  // All 10 Widgets (including dedicated About App section)
  const widgetsList = [
    {
      id: 'profile',
      order: 1,
      title: t.settingsProfile,
      subtitle: user.name || 'أحمد محمد',
      iconImg: '/assets/aistudio/1794629378091_86ac864e.jpg',
      badge: isRtl ? 'الحساب' : 'Profile',
      color: 'from-[#087A50] to-[#064832]',
    },
    {
      id: 'permissions',
      order: 2,
      title: t.settingsPermissions,
      subtitle: isRtl
        ? 'الأذونات الدقيقة • تحسين البطارية • الإشعارات'
        : 'Exact Alarms • Battery Whitelist • Notifications',
      iconImg: '/assets/settings_icons/icon_permissions.jpg',
      badge: isRtl ? 'أمان وخلفية' : 'Background',
      color: 'from-[#126B49] to-[#064832]',
    },
    {
      id: 'location_time',
      order: 3,
      title: t.settingsLocationTime,
      subtitle: `${user.city.name} (${user.city.country}) • ${
        dstMode === 'summer'
          ? (isRtl ? 'صيفي' : 'Summer')
          : dstMode === 'winter'
          ? (isRtl ? 'شتوي' : 'Standard')
          : (isRtl ? 'تلقائي' : 'Auto')
      }`,
      iconImg: '/assets/settings_icons/icon_location.jpg',
      badge: isRtl ? 'فلكي دقيق' : 'Location',
      color: 'from-[#075B40] to-[#064832]',
    },
    {
      id: 'language_appearance',
      order: 4,
      title: t.settingsLanguage,
      subtitle: `${SUPPORTED_LANGUAGES.find((l) => l.code === currentLang)?.nativeName || 'العربية'} (${SUPPORTED_LANGUAGES.find((l) => l.code === currentLang)?.name})`,
      iconImg: '/assets/settings_icons/icon_language.jpg',
      badge: isRtl ? 'اللغة' : 'Language',
      color: 'from-[#087A50] to-[#075B40]',
    },
    {
      id: 'azan_iqama',
      order: 5,
      title: t.settingsAzan,
      subtitle: `${user.autoPlayAzan !== false ? (isRtl ? 'الأذان التلقائي: مفعّل' : 'Auto Azan: On') : (isRtl ? 'الأذان صامت' : 'Silent')} • ${
        (user.fajrAzanVoice && FAJR_AZAN_VOICES.find((v) => v.id === user.fajrAzanVoice)?.name) ||
        AZAN_VOICES.find((v) => v.id === user.azanVoice)?.name ||
        'عبد الباسط عبد الصمد'
      }`,
      iconImg: '/assets/aistudio/1794629551290_c4ed90c5.jpg',
      badge: isRtl ? 'أصوات ومواقيت' : 'Azan Audio',
      color: 'from-[#159568] to-[#075B40]',
    },
    {
      id: 'azkar_reminders',
      order: 6,
      title: t.settingsAzkar,
      subtitle: isRtl
        ? `الصباح ${reminderSettings.morningAzkar.startTime} • المساء ${reminderSettings.eveningAzkar.startTime} • قيام الليل والرقية الشرعية`
        : `Morning ${reminderSettings.morningAzkar.startTime} • Evening ${reminderSettings.eveningAzkar.startTime} • Qiyam & Ruqyah`,
      iconImg: '/assets/settings_icons/icon_azkar.jpg',
      badge: isRtl ? 'تنبيهات وأذكار' : 'Azkar & Qiyam',
      color: 'from-[#087A50] to-[#126B49]',
    },
    {
      id: 'ramadan_fasting',
      order: 7,
      title: t.settingsRamadan,
      subtitle: isRtl
        ? `الإفطار: ${iftarTimeFormatted} • الإمساك: ${imsakTimeFormatted} • مدفع الإفطار والمسحراتي`
        : `Iftar: ${iftarTimeFormatted} • Imsak: ${imsakTimeFormatted}`,
      iconImg: '/assets/settings_icons/icon_ramadan.jpg',
      badge: isRtl ? 'صيام ومدفع' : 'Ramadan',
      color: 'from-[#075B40] to-[#064832]',
    },
    {
      id: 'privacy_policy',
      order: 8,
      title: t.settingsPrivacy,
      subtitle: isRtl
        ? 'المصادر المعتمدة • حماية بياناتك وأمانها دون إنترنت'
        : 'Verified Sources • 100% Offline',
      iconImg: '/assets/aistudio/1794629233882_237cc7a3.jpg',
      badge: isRtl ? 'أمان تام' : 'Privacy',
      color: 'from-[#064832] to-[#075B40]',
    },
    {
      id: 'about_app',
      order: 9,
      title: t.settingsAbout,
      subtitle: t.settingsAboutSub,
      iconImg: '/assets/icons/rafeeq-icon-192.png',
      badge: isRtl ? 'معلومات التطبيق' : 'About',
      color: 'from-[#087A50] to-[#064832]',
    },
    {
      id: 'about_reset',
      order: 10,
      title: t.settingsLogout,
      subtitle: t.settingsLogoutSub,
      iconImg: '/assets/settings_icons/icon_logout.jpg',
      badge: isRtl ? 'إعادة ضبط' : 'Reset',
      color: 'from-[#064832] to-[#075B40]',
    },
  ];

  const currentActiveWidget = widgetsList.find((w) => w.id === activeWidgetId);

  return (
    <>
      <div className="fixed inset-0 z-50 w-screen h-[100dvh] bg-[#042B1E] flex flex-col overflow-hidden animate-fadeIn">
        {/* SINGLE SCROLL CONTAINER with Integrated Synchronized Settings Background */}
        <div
          className="relative z-10 w-full h-full overflow-y-auto overflow-x-hidden smooth-scroll-container scrollbar-none"
          dir={isRtl ? 'rtl' : 'ltr'}
        >
          <div className="relative min-h-full w-full flex flex-col justify-between pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
            <img
              src="/assets/aistudio/_______________________c271e9db.png"
              alt="خلفية الإعدادات"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover object-top pointer-events-none select-none z-0 opacity-45"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#042B1E]/65 via-[#064832]/55 to-[#042B1E]/90 pointer-events-none z-0" />
            <div className="relative z-10 flex-1 flex flex-col">
            {/* TRANSPARENT TOP CONTROLS + UNIFIED EMERALD-GOLD PILL «الإعدادات / Settings» */}
            <div className="relative w-full shrink-0 px-3 pt-2 pb-1 flex flex-col items-center">
              {/* Top corner controls leaving central mosque clear */}
              <div className="w-full flex items-center justify-between">
                {/* Right side in RTL: Subpage Back Button */}
                <div>
                  {activeWidgetId && (
                    <button
                      type="button"
                      onClick={() => {
                        soundService.stopAudio();
                        setMusaharatiPreviewId(null);
                        setMusaharatiPreviewState('idle');
                        setActiveWidgetId(null);
                        setExpandedGroup(null);
                      }}
                      className="moazen-widget px-3 py-1 rounded-full text-[#00CC8A] text-xs font-black flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-sm border border-[#C6A04A]/70 hover:border-[#00CC8A]"
                    >
                      {isRtl ? (
                        <ChevronRight className="w-4 h-4 text-[#00CC8A]" />
                      ) : (
                        <ChevronLeft className="w-4 h-4 text-[#00CC8A]" />
                      )}
                      <span>{isRtl ? 'الرجوع' : t.setupBack}</span>
                    </button>
                  )}
                </div>

                {/* Left side in RTL: Language Switch & Close */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setActiveWidgetId('language_appearance');
                      setExpandedGroup('lang_group_1');
                    }}
                    className="moazen-widget px-2.5 py-1 rounded-full text-[#DFC477] text-xs font-black flex items-center gap-1 transition-all cursor-pointer shadow-sm border border-[#C6A04A]/70 hover:border-[#00CC8A]"
                    title={t.settingsChangeLangTitle}
                  >
                    <Languages className="w-3.5 h-3.5 text-[#00CC8A]" />
                    <span>{SUPPORTED_LANGUAGES.find((l) => l.code === currentLang)?.flag || '🌐'}</span>
                  </button>

                  <button
                    onClick={() => {
                      soundService.stopAudio();
                      setMusaharatiPreviewId(null);
                      setMusaharatiPreviewState('idle');
                      setAzkarPreviewCategory(null);
                      onClose();
                    }}
                    className="moazen-widget w-8 h-8 rounded-full text-[#DFC477] flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-sm border border-[#C6A04A]/70 hover:border-[#00CC8A]"
                    title={t.closeBtn}
                  >
                    <X className="w-4 h-4 text-[#DFC477]" />
                  </button>
                </div>
              </div>

              {/* Clearance beneath top illuminated mosque silhouette so Title Pill aligns directly on the golden curved line while keeping all 10 stacked widgets fit cleanly */}
              <div className={`${!activeWidgetId ? 'h-[clamp(58px,9dvh,88px)]' : 'h-4 sm:h-6'} w-full pointer-events-none`} />

              {/* Centered Unified Emerald-Gold Pill */}
              <div className="moazen-widget w-[54%] max-w-[230px] h-8.5 sm:h-9.5 rounded-full border-[1.5px] border-[#C6A04A] shadow-md flex items-center justify-center px-3 pointer-events-none select-none">
                <AutoFitBannerTitle
                  text={activeWidgetId && currentActiveWidget ? currentActiveWidget.title : t.settingsTitle}
                  isRootTitle={!(activeWidgetId && currentActiveWidget)}
                />
              </div>
            </div>

            {/* SAVE NOTIFICATION TOAST */}
            {azkarSaveToast && (
              <div className="bg-[#00CC8A] text-[#042B1E] text-xs font-black py-2 px-4 text-center shrink-0 shadow-md border-b border-[#C6A04A]/60 animate-fadeIn sticky top-0 z-30">
                {toastMessage}
              </div>
            )}

            {/* CONTENT AREA */}
            <div
              className={`max-w-5xl mx-auto w-full px-3 sm:px-5 flex-1 flex flex-col ${
                !activeWidgetId ? 'justify-between py-0.5 sm:py-1.5' : 'justify-start py-2.5 sm:py-4'
              }`}
            >
              {/* VIEW MODE 1: MAIN SETTINGS OVERVIEW */}
              {!activeWidgetId ? (
                <div className="animate-fadeIn max-w-2xl mx-auto w-full mt-1.5 mb-auto pb-[clamp(64px,11dvh,104px)]">
                  <div className="flex flex-col gap-[4.5px] sm:gap-[5px]">
                    {widgetsList.map((sec) => (
                      <div
                        key={sec.id}
                        onClick={() => {
                          setActiveWidgetId(sec.id);
                          setExpandedGroup(null);
                        }}
                        className="moazen-widget rounded-xl px-2.5 py-[5.5px] sm:px-3 sm:py-[6.5px] min-h-[38px] sm:min-h-[41px] border border-[#C6A04A]/60 flex items-center justify-between cursor-pointer transition-all active:scale-[0.99] group hover:border-[#00CC8A]"
                      >
                        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                          {/* Framed Square Icon filled 100% edge-to-edge */}
                          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#042B1E] border border-[#C6A04A]/75 shadow-sm p-0 shrink-0 overflow-hidden flex items-center justify-center group-hover:scale-105 transition-transform">
                            <img
                              src={sec.iconImg}
                              alt={sec.title}
                              className="w-full h-full object-cover object-center block"
                            />
                          </div>

                          <span className="text-[10px] sm:text-xs font-black w-5 h-5 rounded-full bg-[#042B1E] border border-[#00CC8A]/55 text-[#00CC8A] flex items-center justify-center shrink-0">
                            {sec.order}
                          </span>

                          <div className="min-w-0 flex-1 flex items-center gap-2">
                            <h4 className="text-[11.5px] sm:text-[12.5px] font-black text-[#DFC477] leading-tight truncate">
                              {sec.title}
                            </h4>
                            <span className="hidden sm:inline text-[11px] text-[#CBEFE0]/80 truncate font-sans">
                              — {sec.subtitle}
                            </span>
                          </div>
                        </div>

                        <div className="w-5.5 h-5.5 rounded-full bg-[#042B1E] border border-[#C6A04A]/70 flex items-center justify-center shrink-0 mx-0.5 group-hover:bg-[#00CC8A] group-hover:text-[#042B1E] transition-colors">
                          {isRtl ? (
                            <ChevronLeft className="w-3 h-3 text-[#DFC477] group-hover:text-[#042B1E]" />
                          ) : (
                            <ChevronRight className="w-3 h-3 text-[#DFC477] group-hover:text-[#042B1E]" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                /* VIEW MODE 2: DEDICATED WIDGET SUBPAGE */
                <div className="space-y-3 pb-6 animate-fadeIn">
                  {/* Subpage Breadcrumb Header Card */}
                  {currentActiveWidget && (
                    <div className="moazen-widget rounded-2xl p-3 border border-[#C6A04A]/65 shadow-2xs flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#042B1E] border-2 border-[#C6A04A]/80 p-0 shrink-0 overflow-hidden flex items-center justify-center">
                          <img
                            src={currentActiveWidget.iconImg}
                            alt={currentActiveWidget.title}
                            className="w-full h-full object-cover scale-[1.16] object-center block"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-bold text-[#00CC8A] bg-[#042B1E] px-2 py-0.5 rounded-full border border-[#00CC8A]/45">
                              {currentActiveWidget.badge}
                            </span>
                            <h3 className="text-sm font-black text-[#DFC477] truncate">
                              {currentActiveWidget.title}
                            </h3>
                          </div>
                          <p className="text-[11px] text-[#CBEFE0]/80 mt-0.5 font-sans truncate">
                            {currentActiveWidget.subtitle}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveWidgetId(null)}
                        className="moazen-widget shrink-0 px-3 py-1.5 rounded-xl border border-[#C6A04A]/65 text-[#00CC8A] text-xs font-black transition-all cursor-pointer shadow-xs hover:border-[#00CC8A] active:scale-95"
                      >
                        {t.allSettingsLabel}
                      </button>
                    </div>
                  )}


                {/* 1. Profile Widget Subpage */}
                {activeWidgetId === 'profile' && (
                  <div className="space-y-2.5">
                    {/* Group 1: Username & Profile Name */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('profile_name')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          تعديل اسم المستخدم وبيانات الحساب
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'profile_name' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'profile_name' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-2">
                          <label className="text-xs font-bold text-[#CBEFE0] block">
                            اسم المستخدم:
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={profileNameInput}
                              onChange={(e) => setProfileNameInput(e.target.value)}
                              className="flex-1 p-2.5 text-xs bg-[#064832] border border-[#C6A04A]/55 rounded-xl font-bold text-[#F8F5EA] text-right focus:outline-none focus:border-[#00CC8A]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (onUpdateUser) {
                                  onUpdateUser((prev) => ({ ...prev, name: profileNameInput }));
                                }
                                showToast('✓ تم حفظ اسم المستخدم بنجاح');
                              }}
                              className="bg-[#00CC8A] hover:bg-[#19E09E] text-[#042B1E] text-xs font-black px-4 py-2 rounded-xl cursor-pointer shadow-xs"
                            >
                              حفظ
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 2: First-Time Onboarding Wizard */}
                    {onOpenFirstTimeSetup && (
                      <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                        <button
                          type="button"
                          onClick={() => toggleGroup('profile_setup')}
                          className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                        >
                          <span className="text-xs font-black text-[#F8F5EA]">
                            معالج إعداد التطبيق لأول مرة (الموقع، التوقيت، الأذان)
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#DFC477] transition-transform ${
                              expandedGroup === 'profile_setup' ? 'rotate-180 text-[#00CC8A]' : ''
                            }`}
                          />
                        </button>
                        {expandedGroup === 'profile_setup' && (
                          <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 flex items-center justify-between gap-2">
                            <span className="text-xs text-[#CBEFE0]/85">
                              إعادة تشغيل معالج البدء لضبط المدينة وصوت المؤذن.
                            </span>
                            <button
                              onClick={onOpenFirstTimeSetup}
                              className="bg-[#00CC8A] hover:bg-[#19E09E] text-[#042B1E] text-xs font-black px-3.5 py-2 rounded-xl cursor-pointer shadow-xs shrink-0"
                            >
                              تشغيل المعالج الآن
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* 2. Permissions Widget Subpage */}
                {activeWidgetId === 'permissions' && (
                  <div className="space-y-2.5">
                    {/* Group 1: Battery Whitelist */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('perm_battery')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          استثناء التطبيق من قيود توفير طاقة البطارية
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'perm_battery' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'perm_battery' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-2">
                          <p className="text-[11px] text-[#CBEFE0]/85 leading-relaxed font-sans">
                            ضروري لضمان انطلاق صوت الأذان في موعده الدقيق عند إغلاق التطبيق وقفل
                            الهاتف دون أن يوقفه نظام الأندرويد لتوفير الطاقة.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                typeof window !== 'undefined' &&
                                (window as any).AndroidBridge?.requestIgnoreBatteryOptimizations
                              ) {
                                (window as any).AndroidBridge.requestIgnoreBatteryOptimizations();
                              } else {
                                showToast(
                                  'تطبيق الأندرويد: يرجى فتح الإعدادات > البطارية > استثناء التطبيق'
                                );
                              }
                            }}
                            className="w-full p-2.5 bg-[#00CC8A] hover:bg-[#19E09E] border border-[#00CC8A] rounded-xl text-xs font-black text-[#042B1E] flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
                          >
                            <ShieldCheck className="w-4 h-4 text-[#042B1E]" />
                            <span>فتح إعدادات تحسين البطارية على هاتفك</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Group 2: Exact Alarms */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('perm_alarms')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          إذن التنبيهات الدقيقة (Exact Alarms - AlarmManager)
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'perm_alarms' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'perm_alarms' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-2">
                          <p className="text-[11px] text-[#CBEFE0]/85 leading-relaxed font-sans">
                            يستخدم نظام AlarmManager في نظام أندرويد لجدولة الأذان بالثانية.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                typeof window !== 'undefined' &&
                                (window as any).AndroidBridge?.openExactAlarmSettings
                              ) {
                                (window as any).AndroidBridge.openExactAlarmSettings();
                              } else {
                                showToast('التنبيهات الدقيقة: مفعّلة عبر AlarmManager');
                              }
                            }}
                            className="w-full p-2.5 bg-[#00CC8A] hover:bg-[#19E09E] border border-[#00CC8A] rounded-xl text-xs font-black text-[#042B1E] flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
                          >
                            <Clock className="w-4 h-4 text-[#042B1E]" />
                            <span>تأكيد تفعيل إذن التنبيهات الدقيقة</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Group 3: Comprehensive Wizard */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => setPermissionsModalOpen(true)}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer bg-[#087A50]/45 hover:bg-[#087A50]/65"
                      >
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-[#00CC8A]" />
                          <span className="text-xs font-black text-[#DFC477]">
                            فتح المعالج الشامل لفحص وتفعيل كافة الأذونات
                          </span>
                        </div>
                        <ChevronLeft className="w-4 h-4 text-[#00CC8A]" />
                      </button>
                    </div>
                  </div>
                )}

                {/* 3. Location & Time Subpage */}
                {activeWidgetId === 'location_time' && (
                  <div className="space-y-2.5">
                    {/* Current Active Location Summary Strip */}
                    <div className="moazen-widget rounded-2xl p-3.5 border border-[#00CC8A]/40 shadow-2xs flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#042B1E] text-[#00CC8A] flex items-center justify-center shrink-0 border border-[#C6A04A]/55">
                          <MapPin className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-bold text-[#CBEFE0]/80">الموقع النشط حاليًا:</span>
                            {user.city.isSavedLocation && (
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]">
                                موقع محفوظ
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-black text-[#F8F5EA] truncate">
                            {user.city.name} — {user.city.country}
                            {user.city.state && !user.city.name.includes(user.city.state) ? ` (${user.city.state})` : ''}
                          </p>
                          <p className="text-[10px] text-[#00CC8A] font-mono">
                            {user.city.latitude.toFixed(4)}°, {user.city.longitude.toFixed(4)}°
                            {user.city.district ? ` • ${user.city.district}` : ''}
                            {user.city.neighborhood ? ` • ${user.city.neighborhood}` : ''}
                            {user.city.street ? ` • ${user.city.street}` : ''}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Group 1: GPS Auto Detection */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('loc_gps')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          الكشف التلقائي عن الموقع الدقيق عبر GPS (هجين مع الشبكة)
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'loc_gps' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'loc_gps' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-2.5">
                          <button
                            type="button"
                            onClick={handleDetectGps}
                            disabled={detectingGps}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#00CC8A] hover:bg-[#19E09E] text-[#042B1E] font-black text-xs flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer disabled:opacity-50"
                          >
                            <Compass
                              className={`w-4 h-4 text-[#042B1E] ${detectingGps ? 'animate-spin' : ''}`}
                            />
                            <span>
                              {detectingGps
                                ? 'جاري تحديد موقعك الجغرافي الدقيق عبر GPS...'
                                : 'تحديد الموقع الجغرافي الدقيق الآن عبر GPS'}
                            </span>
                          </button>

                          {/* Detected GPS Details & Explicit Confirmation Card */}
                          {pendingGpsCity && (
                            <div className="moazen-widget p-3 border-2 border-[#00CC8A]/60 rounded-xl space-y-2 shadow-2xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-black text-[#DFC477] flex items-center gap-1.5">
                                  <CheckCircle2 className="w-4 h-4 text-[#00CC8A]" />
                                  {pendingGpsCity.isSavedLocation
                                    ? 'استرجاع آخر موقع محفوظ (موقع محفوظ)'
                                    : 'تم رصد موقعك الجغرافي عبر GPS'}
                                </span>
                                <span
                                  className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                                    pendingGpsCity.isSavedLocation
                                      ? 'bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]'
                                      : 'bg-[#00CC8A]/20 text-[#00CC8A] border border-[#00CC8A]/50'
                                  }`}
                                >
                                  {pendingGpsCity.isSavedLocation ? 'موقع محفوظ' : 'GPS مباشر'}
                                </span>
                              </div>

                              <div className="grid grid-cols-2 gap-1.5 text-[11px] bg-[#042B1E] p-2.5 rounded-lg border border-[#C6A04A]/45">
                                <div>
                                  <span className="text-[#CBEFE0]/75">الدولة: </span>
                                  <strong className="text-[#F8F5EA]">{pendingGpsCity.country}</strong>
                                </div>
                                <div>
                                  <span className="text-[#CBEFE0]/75">المحافظة/المنطقة: </span>
                                  <strong className="text-[#F8F5EA]">{pendingGpsCity.state || '—'}</strong>
                                </div>
                                <div>
                                  <span className="text-[#CBEFE0]/75">المدينة/المركز: </span>
                                  <strong className="text-[#F8F5EA]">{pendingGpsCity.name}</strong>
                                </div>
                                <div>
                                  <span className="text-[#CBEFE0]/75">المنطقة/الحي: </span>
                                  <strong className="text-[#F8F5EA]">
                                    {[pendingGpsCity.district, pendingGpsCity.neighborhood]
                                      .filter(Boolean)
                                      .join(' • ') || '—'}
                                  </strong>
                                </div>
                                {pendingGpsCity.street && (
                                  <div className="col-span-2">
                                    <span className="text-[#CBEFE0]/75">الشارع: </span>
                                    <strong className="text-[#F8F5EA]">{pendingGpsCity.street}</strong>
                                  </div>
                                )}
                                <div className="col-span-2 font-mono text-[10.5px] text-[#00CC8A]">
                                  الإحداثيات: {pendingGpsCity.latitude.toFixed(5)}°, {pendingGpsCity.longitude.toFixed(5)}°
                                  {pendingGpsCity.accuracyMeters ? ` (±${pendingGpsCity.accuracyMeters}م)` : ''}
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    applyLocationToApp(
                                      pendingGpsCity,
                                      pendingGpsCity.isSavedLocation ? 'موقع محفوظ' : 'GPS مباشر'
                                    );
                                    setPendingGpsCity(null);
                                  }}
                                  className="flex-1 py-2 px-3 rounded-lg bg-[#00CC8A] hover:bg-[#19E09E] text-[#042B1E] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <Check className="w-4 h-4 text-[#042B1E]" />
                                  <span>اعتماد وتحديث المواقيت والقبلة والتقويم</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingGpsCity(null)}
                                  className="py-2 px-3 rounded-lg bg-[#042B1E] hover:bg-[#075B40] text-[#F8F5EA] border border-[#C6A04A]/50 text-xs font-bold cursor-pointer"
                                >
                                  إلغاء
                                </button>
                              </div>
                            </div>
                          )}

                          {gpsNotice && !pendingGpsCity && (
                            <div className="p-2.5 bg-[#00CC8A]/15 border border-[#00CC8A]/45 text-[#00CC8A] rounded-xl text-xs font-bold flex items-center justify-between">
                              <span>{gpsNotice}</span>
                              <button
                                type="button"
                                onClick={() => setGpsNotice(null)}
                                className="font-bold text-[#DFC477] px-1"
                              >
                                ×
                              </button>
                            </div>
                          )}

                          {/* Error Card */}
                          {gpsError && (
                            <div className="p-3 bg-[#042B1E] border border-[#C6A04A] rounded-xl space-y-2">
                              <p className="text-xs font-bold text-[#DFC477] flex items-start gap-1.5">
                                <AlertTriangle className="w-4 h-4 text-[#DFC477] shrink-0 mt-0.5" />
                                <span>{gpsError}</span>
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={handleDetectGps}
                                  className="px-3 py-1.5 rounded-lg bg-[#00CC8A] text-[#042B1E] text-[11px] font-black flex items-center gap-1 cursor-pointer"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                  <span>إعادة المحاولة</span>
                                </button>
                                {lastSavedGps && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPendingGpsCity(lastSavedGps);
                                      setGpsError(null);
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-[#064832] hover:bg-[#087A50] text-[#DFC477] border border-[#C6A04A] text-[11px] font-bold cursor-pointer"
                                  >
                                    استخدام آخر موقع محفوظ (موقع محفوظ)
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setExpandedGroup('loc_world')}
                                  className="px-3 py-1.5 rounded-lg bg-[#064832] border border-[#C6A04A]/50 text-[#F8F5EA] text-[11px] font-bold cursor-pointer"
                                >
                                  الاختيار اليدوي من الخريطة العالمية
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Group 2: Prayer Calculation Method & Asr Juristic */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('loc_method')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          طريقة حساب المواقيت الفلكية والمذهب الفقهي
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'loc_method' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'loc_method' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-3">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <label className="text-xs text-[#CBEFE0] font-bold block">
                                الهيئة الفلكية المعتمدة:
                              </label>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                  user.calculationMethodManuallySelected
                                    ? 'bg-[#00CC8A]/15 text-[#00CC8A] border-[#00CC8A]/45'
                                    : 'bg-[#042B1E] text-[#DFC477] border-[#C6A04A]/60'
                                }`}
                              >
                                {user.calculationMethodManuallySelected
                                  ? 'مثبّت يدوياً (لا يتغير بتغيير الموقع)'
                                  : 'مقترح تلقائياً حسب المدينة'}
                              </span>
                            </div>
                            <select
                              value={user.calculationMethod}
                              onChange={(e) => onUpdateCalculationMethod(e.target.value)}
                              className="w-full p-2.5 bg-[#064832] border border-[#C6A04A]/55 rounded-xl text-xs font-bold text-[#F8F5EA] focus:outline-none focus:border-[#00CC8A] min-h-[44px]"
                            >
                              {CALCULATION_METHODS.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                            {user.calculationMethodManuallySelected && onUpdateUser && (
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateUser((prev) => ({
                                    ...prev,
                                    calculationMethodManuallySelected: false,
                                    calculationMethod:
                                      prev.city?.recommendedMethod || prev.calculationMethod || 'egypt',
                                  }));
                                  showToast('✓ تم تفعيل الاقتراح التلقائي لطريقة الحساب حسب المدينة');
                                }}
                                className="text-[11px] font-bold text-[#00CC8A] underline cursor-pointer"
                              >
                                إعادة التفعيل التلقائي حسب المدينة ({user.city?.recommendedMethod ? CALCULATION_METHODS.find((m) => m.id === user.city?.recommendedMethod)?.name : 'الافتراضية'})
                              </button>
                            )}
                          </div>

                          <div className="space-y-1">
                            <label className="text-xs text-[#CBEFE0] font-bold block">
                              مذهب حساب صلاة العصر:
                            </label>
                            <select
                              value={user.asrJuristicMethod || 'standard'}
                              onChange={(e) => {
                                if (onUpdateUser) {
                                  onUpdateUser((prev) => ({
                                    ...prev,
                                    asrJuristicMethod: e.target.value as 'standard' | 'hanafi',
                                  }));
                                }
                              }}
                              className="w-full p-2.5 bg-[#064832] border border-[#C6A04A]/55 rounded-xl text-xs font-bold text-[#F8F5EA] focus:outline-none focus:border-[#00CC8A]"
                            >
                              {ASR_METHODS.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="text-xs text-[#CBEFE0] font-bold block">
                              حساب خطوط العرض العليا والمناطق القطبية:
                            </label>
                            <select
                              value={user.highLatitudeRule || 'angle_based'}
                              onChange={(e) => {
                                const rule = e.target.value as HighLatitudeRule;
                                if (onUpdateUser) {
                                  onUpdateUser((prev) => ({
                                    ...prev,
                                    highLatitudeRule: rule,
                                  }));
                                }
                                window.dispatchEvent(new CustomEvent('prayerTimesUpdated'));
                                showToast('✓ تم تحديث قاعدة خطوط العرض العليا وحساب المواقيت');
                              }}
                              className="w-full p-2.5 bg-[#064832] border border-[#C6A04A]/55 rounded-xl text-xs font-bold text-[#F8F5EA] focus:outline-none focus:border-[#00CC8A]"
                            >
                              {HIGH_LATITUDE_RULES.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name}
                                </option>
                              ))}
                            </select>
                            <p className="text-[10px] text-[#CBEFE0]/80 font-medium">
                              {HIGH_LATITUDE_RULES.find(
                                (r) => r.id === (user.highLatitudeRule || 'angle_based')
                              )?.description}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 2.5: Manual Latitude & Longitude Entry */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('loc_coords')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          إدخال الإحداثيات الجغرافية يدويًا (خط العرض والطول لأي مكان بالعالم)
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'loc_coords' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'loc_coords' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <label className="text-[11px] font-bold text-[#CBEFE0] block mb-1">
                                خط العرض (Latitude: -90 إلى +90)
                              </label>
                              <input
                                type="number"
                                step="any"
                                min={-90}
                                max={90}
                                value={manualLatInput}
                                onChange={(e) => {
                                  setManualLatInput(e.target.value);
                                  setManualCoordError(null);
                                }}
                                placeholder="مثال: 59.9139"
                                className="w-full p-2 bg-[#064832] border border-[#C6A04A]/50 rounded-xl text-xs font-mono text-[#F8F5EA] placeholder:text-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] font-bold text-[#CBEFE0] block mb-1">
                                خط الطول (Longitude: -180 إلى +180)
                              </label>
                              <input
                                type="number"
                                step="any"
                                min={-180}
                                max={180}
                                value={manualLngInput}
                                onChange={(e) => {
                                  setManualLngInput(e.target.value);
                                  setManualCoordError(null);
                                }}
                                placeholder="مثال: 10.7522"
                                className="w-full p-2 bg-[#064832] border border-[#C6A04A]/50 rounded-xl text-xs font-mono text-[#F8F5EA] placeholder:text-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-[11px] font-bold text-[#CBEFE0] block mb-1">
                              اسم الموقع (اختياري)
                            </label>
                            <input
                              type="text"
                              value={manualCityNameInput}
                              onChange={(e) => setManualCityNameInput(e.target.value)}
                              placeholder="مثال: موقع مخصص / أوسلو"
                              className="w-full p-2 bg-[#064832] border border-[#C6A04A]/50 rounded-xl text-xs font-bold text-[#F8F5EA] placeholder:text-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                            />
                          </div>
                          {manualCoordError && (
                            <p className="text-[11px] font-bold text-[#DFC477] bg-[#042B1E] border border-[#C6A04A] rounded-lg px-2.5 py-1.5">
                              {manualCoordError}
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const latNum = parseFloat(manualLatInput);
                              const lngNum = parseFloat(manualLngInput);
                              if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
                                setManualCoordError('خط العرض غير صالح — يجب أن يكون بين -90 و +90.');
                                return;
                              }
                              if (!Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180) {
                                setManualCoordError('خط الطول غير صالح — يجب أن يكون بين -180 و +180.');
                                return;
                              }
                              const absLat = Math.abs(latNum);
                              const recommendedMethod =
                                absLat >= 48
                                  ? 'mwl'
                                  : Math.abs(latNum - 26.8) <= 6 && Math.abs(lngNum - 30.8) <= 6
                                  ? 'egypt'
                                  : Math.abs(latNum - 24.0) <= 9 && Math.abs(lngNum - 45.0) <= 10
                                  ? 'makkah'
                                  : 'mwl';
                              const customCity: CityLocation = {
                                id: `custom_${latNum.toFixed(4)}_${lngNum.toFixed(4)}`,
                                name:
                                  manualCityNameInput.trim() ||
                                  `إحداثيات (${latNum.toFixed(2)}°, ${lngNum.toFixed(2)}°)`,
                                country: 'موقع يدوي',
                                latitude: latNum,
                                longitude: lngNum,
                                timezone: '',
                                recommendedMethod,
                                source: 'manual',
                                isSavedLocation: true,
                              };
                              setManualCoordError(null);
                              applyLocationToApp(customCity, 'إحداثيات يدوية');
                            }}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#00CC8A] hover:bg-[#19E09E] text-[#042B1E] font-black text-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                          >
                            <Check className="w-4 h-4 text-[#042B1E]" />
                            <span>اعتماد الإحداثيات وتحديث المواقيت والقبلة</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Group 3: Daylight Saving Time (DST) */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('loc_dst')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          ضبط التوقيت الصيفي والشتوي (DST)
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'loc_dst' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'loc_dst' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-2">
                          <div className="bg-[#042B1E] grid grid-cols-3 gap-1.5 p-1 rounded-xl border border-[#C6A04A]/45">
                            {[
                              { id: 'auto', label: 'تلقائي (الهاتف)' },
                              { id: 'summer', label: 'صيفي (+60د)' },
                              { id: 'winter', label: 'شتوي قياسي' },
                            ].map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => handleSelectDstMode(m.id as DstMode)}
                                className={`py-2 px-1 text-xs font-black rounded-lg transition-all cursor-pointer ${
                                  dstMode === m.id
                                    ? 'bg-[#00CC8A] text-[#042B1E] shadow-xs'
                                    : 'text-[#CBEFE0]/80 hover:text-[#DFC477]'
                                }`}
                              >
                                {m.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 4: الإعدادات المتقدمة */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenPrayerSettings) {
                            onOpenPrayerSettings('fajr');
                          }
                        }}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35 transition-colors"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-[#042B1E] border border-[#C6A04A]/60 text-[#00CC8A] flex items-center justify-center shrink-0">
                            <SlidersHorizontal className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="text-xs font-black text-[#DFC477] block">
                              الإعدادات المتقدمة
                            </span>
                            <span className="text-[10.5px] text-[#CBEFE0]/80 block">
                              تعديل وقت كل صلاة، صوت الأذان، التذكير، الإقامة، والوضع الصامت
                            </span>
                          </div>
                        </div>
                        <ChevronLeft className="w-4 h-4 text-[#00CC8A] shrink-0" />
                      </button>
                    </div>

                    {/* Group 5: Global Countries, Regions & Cities */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('loc_world')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <div className="flex items-center gap-2">
                          <Globe className="w-4 h-4 text-[#00CC8A]" />
                          <span className="text-xs font-black text-[#F8F5EA]">
                            قاعدة بيانات دول ومدن ومناطق العالم ({worldCountries.length} دولة وإقليم)
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'loc_world' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'loc_world' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <select
                              value={selectedCountry}
                              onChange={(e) => {
                                setSelectedCountry(e.target.value);
                                setSelectedState('');
                              }}
                              className="p-2.5 bg-[#064832] border border-[#C6A04A]/55 rounded-xl text-xs font-bold text-[#F8F5EA] focus:outline-none focus:border-[#00CC8A]"
                            >
                              <option value="">🌍 كافة دول العالم ({worldCountries.length} دولة)</option>
                              {worldCountries.map((c) => (
                                <option key={`${c.countryCode}_${c.country}`} value={c.country}>
                                  [{c.countryCode}] {c.country} — {c.countryEn} ({c.cityCount})
                                </option>
                              ))}
                            </select>

                            <select
                              value={selectedState}
                              onChange={(e) => setSelectedState(e.target.value)}
                              disabled={!selectedCountry || worldRegions.length === 0}
                              className="p-2.5 bg-[#064832] border border-[#C6A04A]/55 rounded-xl text-xs font-bold text-[#F8F5EA] focus:outline-none focus:border-[#00CC8A] disabled:opacity-50"
                            >
                              <option value="">
                                {selectedCountry
                                  ? `📍 كافة المناطق/المحافظات (${worldRegions.length})`
                                  : 'اختر الدولة أولاً لعرض المناطق'}
                              </option>
                              {worldRegions.map((reg) => (
                                <option key={reg.state} value={reg.state}>
                                  {reg.state} ({reg.cityCount})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex gap-2">
                            <div className="relative flex-1">
                              <Search className="w-3.5 h-3.5 text-[#00CC8A] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                placeholder="ابحث بالعربية أو الإنجليزية: مكة، الرياض، القاهرة، حي، قرية..."
                                value={citySearch}
                                onChange={(e) => setCitySearch(e.target.value)}
                                className="w-full pr-8 pl-3 py-2.5 bg-[#064832] border border-[#C6A04A]/55 rounded-xl text-xs text-[#F8F5EA] placeholder:text-[#CBEFE0]/50 focus:outline-none focus:border-[#00CC8A]"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={handleOnlineWorldSearch}
                              disabled={onlineSearching || citySearch.trim().length < 2}
                              className="px-3 py-2 rounded-xl bg-[#00CC8A] hover:bg-[#19E09E] text-[#042B1E] text-xs font-black flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${onlineSearching ? 'animate-spin' : ''}`} />
                              <span>بحث عالمي أونلاين</span>
                            </button>
                          </div>

                          {onlineSearchNotice && (
                            <p className="text-[11px] font-bold text-[#00CC8A] bg-[#00CC8A]/15 border border-[#00CC8A]/40 rounded-lg px-2.5 py-1.5">
                              {onlineSearchNotice}
                            </p>
                          )}

                          <div className="space-y-1 pt-1 max-h-56 overflow-y-auto pr-1">
                            {(onlineSearchResults.length > 0 && citySearch.trim()
                              ? [
                                  ...onlineSearchResults,
                                  ...filteredCities.filter(
                                    (fc) => !onlineSearchResults.some((or) => or.id === fc.id)
                                  ),
                                ]
                              : filteredCities
                            )
                              .slice(0, 120)
                              .map((city) => {
                                const isActive = user.city?.id === city.id;
                                return (
                                  <button
                                    key={city.id}
                                    type="button"
                                    onClick={() => {
                                      const chosenCity: CityLocation = {
                                        id: city.id,
                                        name: city.name,
                                        nameEn: city.nameEn,
                                        country: city.country,
                                        countryEn: city.countryEn,
                                        countryCode: city.countryCode,
                                        state: city.state,
                                        stateEn: city.stateEn,
                                        district: city.district,
                                        neighborhood: city.neighborhood,
                                        street: city.street,
                                        latitude: city.latitude,
                                        longitude: city.longitude,
                                        timezone: city.timezone,
                                        recommendedMethod: city.recommendedMethod,
                                        source: city.source || 'offline',
                                        isSavedLocation: false,
                                      };
                                      applyLocationToApp(
                                        chosenCity,
                                        city.source === 'osm' ? 'بحث عالمي محفوظ' : 'قاعدة بيانات العالم'
                                      );
                                    }}
                                    className={`w-full p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer text-right transition-colors ${
                                      isActive
                                        ? 'bg-[#00CC8A]/20 border-[#00CC8A] font-black text-[#F8F5EA]'
                                        : 'bg-[#064832] hover:bg-[#075B40] border-[#C6A04A]/40 text-[#F8F5EA]'
                                    }`}
                                  >
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="font-bold text-[#F8F5EA]">{city.name}</span>
                                        {city.nameEn && (
                                          <span className="text-[10px] text-[#CBEFE0]/70 font-sans">
                                            ({city.nameEn})
                                          </span>
                                        )}
                                        {city.source === 'osm' && (
                                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#00CC8A]/20 text-[#00CC8A] font-bold">
                                            OSM
                                          </span>
                                        )}
                                      </div>
                                      <span className="text-[10px] text-[#CBEFE0]/70 block">
                                        {city.country}
                                        {city.state ? ` • ${city.state}` : ''}
                                        {city.district ? ` • ${city.district}` : ''}
                                      </span>
                                    </div>
                                    <span className="text-[10px] text-[#DFC477] font-mono shrink-0 mr-2">
                                      {city.latitude.toFixed(2)}°, {city.longitude.toFixed(2)}°
                                    </span>
                                  </button>
                                );
                              })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 6: Egypt Governorates Selector (Offline) */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('loc_egypt')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          محافظات ومدن ومراكز جمهورية مصر العربية (شامل بدون إنترنت)
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'loc_egypt' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'loc_egypt' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <select
                              value={selectedEgyptGovId}
                              onChange={(e) => setSelectedEgyptGovId(e.target.value)}
                              className="p-2.5 bg-[#064832] border border-[#C6A04A]/55 rounded-xl text-xs font-bold text-[#F8F5EA] focus:outline-none focus:border-[#00CC8A]"
                            >
                              {EGYPT_GOVERNORATES_DATA.map((gov) => (
                                <option key={gov.id} value={gov.id}>
                                  {gov.name} ({gov.locations.length} مركز/مدينة)
                                </option>
                              ))}
                            </select>

                            <input
                              type="text"
                              placeholder="ابحث بالاسم: دكرنس، بلقاس، طامية..."
                              value={egyptSearchQuery}
                              onChange={(e) => setEgyptSearchQuery(e.target.value)}
                              className="p-2.5 bg-[#064832] border border-[#C6A04A]/55 rounded-xl text-xs text-[#F8F5EA] placeholder:text-[#CBEFE0]/50 focus:outline-none focus:border-[#00CC8A]"
                            />
                          </div>

                          <div className="space-y-1 pt-1 max-h-44 overflow-y-auto pr-1">
                            {filteredEgyptLocations.map((loc) => (
                              <div
                                key={loc.id}
                                onClick={() => {
                                  const newCity: CityLocation = {
                                    id: loc.id,
                                    name: loc.name,
                                    nameEn: loc.nameEn,
                                    country: 'مصر',
                                    countryEn: 'Egypt',
                                    countryCode: 'EG',
                                    state: loc.governorate,
                                    stateEn: loc.governorateEn,
                                    district: loc.type,
                                    latitude: loc.latitude,
                                    longitude: loc.longitude,
                                    timezone: 'Africa/Cairo',
                                    recommendedMethod: 'egypt',
                                    source: 'offline',
                                    isSavedLocation: false,
                                  };
                                  applyLocationToApp(newCity, 'مصر - أوفلاين');
                                }}
                                className="bg-[#064832] hover:bg-[#075B40] p-2 rounded-xl border border-[#C6A04A]/40 text-xs flex items-center justify-between cursor-pointer transition-colors"
                              >
                                <div>
                                  <span className="font-bold text-[#F8F5EA]">{loc.name}</span>
                                  <span className="text-[10px] text-[#CBEFE0]/75 mr-2">
                                    ({loc.governorate} • {loc.type})
                                  </span>
                                </div>
                                <span className="text-[10px] text-[#00CC8A] font-mono">
                                  {loc.latitude.toFixed(2)}°, {loc.longitude.toFixed(2)}°
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 4. Language & Appearance Subpage */}
                {activeWidgetId === 'language_appearance' && (
                  <div className="space-y-2.5">
                    {/* Group 1: Language selection */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('lang_group_1')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          اختر لغة الواجهة من اللغات المعتمدة
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'lang_group_1' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'lang_group_1' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-2.5">
                          <button
                            type="button"
                            onClick={handleAutoDetectLanguage}
                            className="w-full bg-[#00CC8A] hover:bg-[#19E09E] text-[#042B1E] text-xs font-black py-2 rounded-xl cursor-pointer"
                          >
                            اعتماد لغة الهاتف تلقائياً
                          </button>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {SUPPORTED_LANGUAGES.map((lang) => {
                              const isSelected = currentLang === lang.code;
                              return (
                                <button
                                  key={lang.code}
                                  type="button"
                                  onClick={() => handleSelectLanguage(lang.code)}
                                  className={`p-3 rounded-xl border text-right flex items-center justify-between transition-all cursor-pointer ${
                                    isSelected
                                      ? 'bg-[#00CC8A]/20 border-[#00CC8A] shadow-2xs'
                                      : 'bg-[#064832] border-[#C6A04A]/45 hover:bg-[#075B40]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5">
                                    <span className="text-xl">{lang.flag}</span>
                                    <div>
                                      <span className="text-xs font-black text-[#F8F5EA] block">
                                        {lang.nativeName}
                                      </span>
                                      <span className="text-[10px] text-[#CBEFE0]/75 font-sans">
                                        {lang.name}
                                      </span>
                                    </div>
                                  </div>
                                  {isSelected && <Check className="w-4 h-4 text-[#00CC8A]" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 5. Azan & Iqama Subpage */}
                {activeWidgetId === 'azan_iqama' && (
                  <div className="space-y-2.5">
                    {/* Group 0: 7 Independent App Sound Sections */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azan_7_sections')}
                        className="w-full p-3.5 min-h-[48px] flex items-center justify-between text-right cursor-pointer bg-[#087A50]/35 hover:bg-[#087A50]/55"
                      >
                        <div className="flex items-center gap-2">
                          <Volume2 className="w-4 h-4 text-[#00CC8A]" />
                          <span className="text-xs font-black text-[#DFC477]">
                            إعدادات الأصوات المستقلة (الأقسام الـ 7 ومستوى الصوت)
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'azan_7_sections' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azan_7_sections' && (
                        <div className="p-3.5 bg-[#042B1E]/85 border-t border-[#C6A04A]/45 space-y-2.5">
                          <p className="text-[11px] text-[#CBEFE0] font-semibold">
                            تحكم مستقل كامل في الصوت ومستوى العلو والتشغيل أو الكتم لكل قسم من أقسام رفيق المسلم:
                          </p>
                          {(
                            [
                              {
                                key: 'fajrAzan',
                                title: '1. أذان الفجر',
                                subtitle: 'نداء الفجر «الصلاة خير من النوم»',
                                options: FAJR_AZAN_VOICES.map((v) => ({ id: v.id, label: v.name })),
                              },
                              {
                                key: 'regularAzan',
                                title: '2. أذان باقي الصلوات',
                                subtitle: 'الظهر والعصر والمغرب والعشاء',
                                options: AZAN_VOICES.filter((v) => !v.isFajrOnly).map((v) => ({
                                  id: v.id,
                                  label: v.name,
                                })),
                              },
                              {
                                key: 'prePrayer',
                                title: '3. التنبيه قبل الصلاة',
                                subtitle: 'تنبيه تذكيري قبل دخول الوقت',
                                options: PRE_PRAYER_AUDIO_OPTIONS.map((v) => ({
                                  id: v.id,
                                  label: v.title,
                                })),
                              },
                              {
                                key: 'azkar',
                                title: '4. أذكار الصباح والمساء',
                                subtitle: 'تلاوة أذكار اليوم والليلة',
                                options: [
                                  ...MORNING_AZKAR_AUDIO_OPTIONS.map((v) => ({
                                    id: v.id,
                                    label: v.title,
                                  })),
                                  ...EVENING_AZKAR_AUDIO_OPTIONS.map((v) => ({
                                    id: v.id,
                                    label: v.title,
                                  })),
                                ],
                              },
                              {
                                key: 'tasbihDua',
                                title: '5. التسبيح والأدعية',
                                subtitle: 'صوت التسبيح والأدعية الصوتية',
                                options: SALAWAT_AUDIO_OPTIONS.map((v) => ({
                                  id: v.id,
                                  label: v.title,
                                })),
                              },
                              {
                                key: 'quran',
                                title: '6. القرآن والتلاوات',
                                subtitle: 'قارئ المصحف الشريف والمقارئ',
                                options: QURAN_RECITERS.map((r) => ({
                                  id: r.id,
                                  label: r.name,
                                })),
                              },
                              {
                                key: 'otherAlerts',
                                title: '7. التنبيهات والتذكيرات الأخرى',
                                subtitle: 'الإقامة والصلاة على النبي والتنبيهات',
                                options: IQAMA_VOICES.map((v) => ({
                                  id: v.id,
                                  label: `${v.name} — ${v.muezzin}`,
                                })),
                              },
                            ] as {
                              key: AppSoundSectionKey;
                              title: string;
                              subtitle: string;
                              options: { id: string; label: string }[];
                            }[]
                          ).map((sec) => {
                            const cfg = resolvedAppSounds[sec.key];
                            const isPreviewing = auditioningSoundSection === sec.key;
                            return (
                              <div
                                key={sec.key}
                                className="rounded-xl bg-[#064832] border border-[#C6A04A]/50 p-3 space-y-2 shadow-2xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <h4 className="text-xs font-black text-[#DFC477] truncate">
                                      {sec.title}
                                    </h4>
                                    <p className="text-[10px] text-[#CBEFE0]/75 truncate">
                                      {sec.subtitle}
                                    </p>
                                  </div>
                                  <label className="flex items-center gap-1.5 min-h-[44px] px-1 cursor-pointer shrink-0">
                                    <span className="text-[10px] font-bold text-[#00CC8A]">
                                      {cfg.enabled ? 'مفعّل' : 'مكتوم'}
                                    </span>
                                    <input
                                      type="checkbox"
                                      checked={cfg.enabled}
                                      onChange={(e) =>
                                        handleUpdateAppSoundSection(sec.key, {
                                          enabled: e.target.checked,
                                        })
                                      }
                                      className="w-5 h-5 accent-[#00CC8A] cursor-pointer"
                                    />
                                  </label>
                                </div>

                                <div className="flex items-center gap-2">
                                  <select
                                    value={cfg.trackId}
                                    disabled={!cfg.enabled}
                                    onChange={(e) =>
                                      handleUpdateAppSoundSection(sec.key, {
                                        trackId: e.target.value,
                                      })
                                    }
                                    className="flex-1 min-w-0 min-h-[44px] px-2.5 py-2 rounded-xl bg-[#042B1E] border border-[#C6A04A]/55 text-[11px] font-bold text-[#F8F5EA] disabled:opacity-50 focus:outline-none focus:border-[#00CC8A]"
                                  >
                                    {sec.options.map((opt) => (
                                      <option key={opt.id} value={opt.id}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => handlePreviewAppSoundSection(sec.key)}
                                    className={`min-h-[44px] px-3 rounded-xl text-[11px] font-black flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
                                      isPreviewing
                                        ? 'bg-[#DFC477] text-[#042B1E] border border-[#C6A04A]'
                                        : 'bg-[#00CC8A] text-[#042B1E] hover:bg-[#19E09E]'
                                    }`}
                                  >
                                    {isPreviewing ? (
                                      <>
                                        <Square className="w-3.5 h-3.5 fill-current" />
                                        <span>إيقاف</span>
                                      </>
                                    ) : (
                                      <>
                                        <Play className="w-3.5 h-3.5 fill-current" />
                                        <span>معاينة</span>
                                      </>
                                    )}
                                  </button>
                                </div>

                                <div className="flex items-center gap-2.5 pt-0.5">
                                  <span className="text-[10px] font-bold text-[#CBEFE0] shrink-0">
                                    مستوى الصوت:
                                  </span>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    step={5}
                                    disabled={!cfg.enabled}
                                    value={cfg.volumePercent}
                                    onChange={(e) =>
                                      handleUpdateAppSoundSection(sec.key, {
                                        volumePercent: Number(e.target.value),
                                      })
                                    }
                                    className="flex-1 accent-[#00CC8A] cursor-pointer disabled:opacity-45"
                                  />
                                  <span className="text-[11px] font-black text-[#00CC8A] w-9 text-left tabular-nums">
                                    {cfg.volumePercent}%
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Group 1: General Azan and Sound Switches */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azan_master')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          تفعيل الأذان التلقائي والأصوات العامة
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'azan_master' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azan_master' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-2">
                          {onToggleAutoPlayAzan && (
                            <div className="bg-[#064832] flex items-center justify-between p-2.5 rounded-xl border border-[#C6A04A]/45">
                              <div>
                                <h4 className="text-xs font-bold text-[#F8F5EA]">
                                  رفع الأذان كاملاً تلقائياً عند حلول وقت الصلاة
                                </h4>
                                <p className="text-[10px] text-[#CBEFE0]/70">
                                  تشغيل صوت الأذان كاملاً في موعده
                                </p>
                              </div>
                              <input
                                type="checkbox"
                                checked={user.autoPlayAzan !== false}
                                onChange={(e) => onToggleAutoPlayAzan(e.target.checked)}
                                className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer"
                              />
                            </div>
                          )}

                          {onToggleSoundEnabled && (
                            <div className="bg-[#064832] flex items-center justify-between p-2.5 rounded-xl border border-[#C6A04A]/45">
                              <div>
                                <h4 className="text-xs font-bold text-[#F8F5EA]">
                                  تفعيل الأصوات العامة
                                </h4>
                                <p className="text-[10px] text-[#CBEFE0]/70">
                                  تفعيل كافة التنبيهات الصوتية
                                </p>
                              </div>
                              <input
                                type="checkbox"
                                checked={user.soundEnabled}
                                onChange={(e) => onToggleSoundEnabled(e.target.checked)}
                                className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer"
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Group 2: Standalone Fajr Azan Voice Selection (3 voices) */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azan_fajr')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer bg-[#087A50]/25 hover:bg-[#087A50]/45"
                      >
                        <div className="flex items-center gap-2">
                          <Sun className="w-4 h-4 text-[#DFC477]" />
                          <span className="text-xs font-black text-[#DFC477]">
                            صوت أذان الفجر (قسم مستقل - 3 أصوات مدمجة)
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'azan_fajr' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azan_fajr' && (
                        <div className="p-3.5 bg-[#042B1E]/85 border-t border-[#C6A04A]/45 space-y-2">
                          <p className="text-[11px] text-[#CBEFE0]/85 mb-2 font-sans">
                            اختر صوت أذان الفجر المخصص؛ يشتمل على نداء «الصلاة خير من النوم» ولا
                            يؤثر على أصوات باقي الصلوات.
                          </p>
                          <div className="grid grid-cols-1 gap-2">
                            {FAJR_AZAN_VOICES.map((fv) => {
                              const isSelected =
                                (user.fajrAzanVoice || 'abdulbasit_fajr') === fv.id;
                              return (
                                <div
                                  key={fv.id}
                                  onClick={() => handleSelectFajrVoice(fv.id)}
                                  className={`p-3 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                                    isSelected
                                      ? 'bg-[#00CC8A]/20 border-[#00CC8A] ring-1 ring-[#00CC8A] font-bold text-[#F8F5EA] shadow-2xs'
                                      : 'bg-[#064832] border-[#C6A04A]/40 hover:bg-[#075B40] text-[#F8F5EA]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5">
                                    <div
                                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                        isSelected
                                          ? 'border-[#00CC8A] bg-[#00CC8A]'
                                          : 'border-[#C6A04A]/60 bg-[#042B1E]'
                                      }`}
                                    >
                                      {isSelected && (
                                        <div className="w-1.5 h-1.5 rounded-full bg-[#042B1E]" />
                                      )}
                                    </div>
                                    <div>
                                      <span className="block font-black text-[#F8F5EA]">
                                        {fv.name}
                                      </span>
                                      <span className="text-[10px] text-[#CBEFE0]/70 font-normal">
                                        {fv.muezzin} • {fv.location}
                                      </span>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleAuditionFajrVoice(fv.id);
                                    }}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors ${
                                      auditioningFajrVoice === fv.id
                                        ? 'bg-[#DFC477] text-[#042B1E] border border-[#C6A04A]'
                                        : 'bg-[#042B1E] hover:bg-[#087A50] text-[#00CC8A] border border-[#00CC8A]/45'
                                    }`}
                                  >
                                    {auditioningFajrVoice === fv.id ? (
                                      <>
                                        <Square className="w-3.5 h-3.5 fill-current text-[#042B1E]" />
                                        <span className="text-[10px]">إيقاف</span>
                                      </>
                                    ) : (
                                      <>
                                        <Play className="w-3.5 h-3.5 fill-current text-[#00CC8A]" />
                                        <span className="text-[10px]">استماع</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 3: Azan Voices for Remaining Prayers */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azan_others')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          صوت المؤذن لباقي الصلوات (الظهر، العصر، المغرب، العشاء)
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'azan_others' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azan_others' && (
                        <div className="p-3.5 bg-[#042B1E]/85 border-t border-[#C6A04A]/35 space-y-2">
                          <div className="grid grid-cols-1 gap-1.5 max-h-56 overflow-y-auto pr-1">
                            {AZAN_VOICES.filter((v) => !v.isFajrOnly).map((v) => (
                              <div
                                key={v.id}
                                onClick={() => onUpdateAzanVoice(v.id)}
                                className={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                                  user.azanVoice === v.id
                                    ? 'bg-[#00CC8A]/20 border-[#00CC8A] font-bold text-[#F8F5EA]'
                                    : 'bg-[#064832] border-[#C6A04A]/40 hover:bg-[#075B40] text-[#F8F5EA]'
                                }`}
                              >
                                <div>
                                  <span className="block font-bold">{v.name}</span>
                                  <span className="text-[10px] text-[#CBEFE0]/70 font-normal">
                                    {v.muezzin}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleAuditionVoice(v.id);
                                  }}
                                  className={`px-2.5 py-1.5 rounded-lg cursor-pointer flex items-center gap-1 font-bold ${
                                    auditioningVoice === v.id
                                      ? 'bg-[#DFC477] text-[#042B1E]'
                                      : 'bg-[#042B1E] hover:bg-[#087A50] text-[#00CC8A] border border-[#00CC8A]/45'
                                  }`}
                                >
                                  {auditioningVoice === v.id ? (
                                    <>
                                      <Square className="w-3.5 h-3.5 fill-current" />
                                      <span className="text-[10px]">إيقاف</span>
                                    </>
                                  ) : (
                                    <>
                                      <Play className="w-3.5 h-3.5 fill-current" />
                                      <span className="text-[10px]">استماع</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 4: 15-Minute Pre-Prayer Alert */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azan_preprayer')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-[#00CC8A]" />
                          <span className="text-xs font-black text-[#F8F5EA]">
                            التنبيه الصوتي قبل الصلاة بـ 15 دقيقة
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'azan_preprayer' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azan_preprayer' && (
                        <div className="p-3.5 bg-[#042B1E]/85 border-t border-[#C6A04A]/35 space-y-2">
                          <div className="flex items-center justify-between pb-1.5 border-b border-[#C6A04A]/25">
                            <span className="text-xs font-bold text-[#F8F5EA]">
                              تفعيل التنبيه الصوتي قبل الأذان بـ 15 دقيقة:
                            </span>
                            <input
                              type="checkbox"
                              checked={reminderSettings.prePrayerAlert?.enabled !== false}
                              onChange={(e) => {
                                const val = e.target.checked;
                                handleUpdateReminder((prev) => ({
                                  ...prev,
                                  prePrayerAlert: {
                                    ...prev.prePrayerAlert,
                                    enabled: val,
                                  },
                                }));
                              }}
                              className="w-5 h-5 accent-[#00CC8A] cursor-pointer"
                            />
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (playingReminderTrack === 'pre_prayer_15m') {
                                  soundService.stopAudio();
                                  setPlayingReminderTrack(null);
                                } else {
                                  setPlayingReminderTrack('pre_prayer_15m');
                                  soundService.playPrePrayerAlert(() =>
                                    setPlayingReminderTrack(null)
                                  );
                                }
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors ${
                                playingReminderTrack === 'pre_prayer_15m'
                                  ? 'bg-[#DFC477] text-[#042B1E] border border-[#C6A04A]'
                                  : 'bg-[#00CC8A] hover:bg-[#19E09E] text-[#042B1E]'
                              }`}
                            >
                              {playingReminderTrack === 'pre_prayer_15m' ? (
                                <>
                                  <Square className="w-3.5 h-3.5 fill-current" />
                                  <span>إيقاف المقطع</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3.5 h-3.5 fill-current" />
                                  <span>استماع للمقطع الصوتي</span>
                                </>
                              )}
                            </button>

                            <span className="text-[10px] text-[#00CC8A] font-bold bg-[#064832] border border-[#00CC8A]/40 px-2 py-1 rounded-lg">
                              يعمل بدون إنترنت
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 5: Iqama Voices */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azan_iqama_group')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          أصوات إقامة الصلاة المدمجة
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'azan_iqama_group'
                              ? 'rotate-180 text-[#00CC8A]'
                              : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azan_iqama_group' && (
                        <div className="p-3.5 bg-[#042B1E]/85 border-t border-[#C6A04A]/35 space-y-1.5">
                          {IQAMA_VOICES.map((iq) => {
                            const isSelected = (user.iqamaVoice || 'iqama_1') === iq.id;
                            return (
                              <div
                                key={iq.id}
                                onClick={() => {
                                  if (onUpdateIqamaVoice) onUpdateIqamaVoice(iq.id);
                                  else if (onUpdateUser)
                                    onUpdateUser((prev) => ({ ...prev, iqamaVoice: iq.id }));
                                }}
                                className={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                                  isSelected
                                    ? 'bg-[#00CC8A]/20 border-[#00CC8A] font-bold text-[#F8F5EA]'
                                    : 'bg-[#064832] border-[#C6A04A]/40 hover:bg-[#075B40] text-[#F8F5EA]'
                                }`}
                              >
                                <div>
                                  <span className="block font-bold">{iq.name}</span>
                                  <span className="text-[10px] text-[#CBEFE0]/70 block font-normal">
                                    {iq.muezzin}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleAuditionIqama(iq.id);
                                  }}
                                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                                    auditioningIqama === iq.id
                                      ? 'bg-[#DFC477] text-[#042B1E]'
                                      : 'bg-[#042B1E] hover:bg-[#087A50] text-[#00CC8A] border border-[#00CC8A]/45'
                                  }`}
                                >
                                  {auditioningIqama === iq.id ? (
                                    <>
                                      <Square className="w-3.5 h-3.5 fill-current" />
                                      <span className="text-[10px]">إيقاف</span>
                                    </>
                                  ) : (
                                    <>
                                      <Play className="w-3.5 h-3.5 fill-current" />
                                      <span className="text-[10px]">استماع</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Group 6: Duha Prayer & Short Dua Audio Files */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs p-3.5 space-y-2.5">
                      <span className="text-xs font-black text-[#DFC477] block">
                        ملفات صلاة الضحى والدعاء القصير المدمجة
                      </span>

                      <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-bold text-[#F8F5EA] block">
                            ملف صلاة الضحى (سورة الضحى)
                          </span>
                          <span className="text-[10px] text-[#CBEFE0]/70 block">
                            يعمل تلقائيًا عند دخول وقت صلاة الضحى
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleAuditionReminderAudio('duha_surah', DUHA_AUDIO_FILE, 'duha')
                          }
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 ${
                            playingReminderTrack === 'duha_surah'
                              ? 'bg-[#DFC477] text-[#042B1E] border-[#C6A04A]'
                              : 'bg-[#064832] border-[#C6A04A]/50 hover:bg-[#087A50] text-[#DFC477]'
                          }`}
                        >
                          {playingReminderTrack === 'duha_surah' ? (
                            <>
                              <Square className="w-3.5 h-3.5 fill-current" />
                              <span className="text-[10px]">إيقاف</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current text-[#00CC8A]" />
                              <span className="text-[10px]">استماع</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-bold text-[#F8F5EA] block">
                            الدعاء القصير بعد الأذان والصلاة
                          </span>
                          <span className="text-[10px] text-[#CBEFE0]/70 block">
                            يعمل تلقائيًا بعد انتهاء الأذان عند تفعيله
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleAuditionReminderAudio(
                              'dua_after_azan',
                              DUA_AFTER_AZAN_AUDIO_FILE,
                              'dua_after'
                            )
                          }
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 ${
                            playingReminderTrack === 'dua_after_azan'
                              ? 'bg-[#DFC477] text-[#042B1E] border-[#C6A04A]'
                              : 'bg-[#064832] border-[#C6A04A]/50 hover:bg-[#087A50] text-[#DFC477]'
                          }`}
                        >
                          {playingReminderTrack === 'dua_after_azan' ? (
                            <>
                              <Square className="w-3.5 h-3.5 fill-current" />
                              <span className="text-[10px]">إيقاف</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current text-[#00CC8A]" />
                              <span className="text-[10px]">استماع</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* 6. Azkar & Reminders Subpage */}
                {activeWidgetId === 'azkar_reminders' && (
                  <div className="space-y-2.5">
                    {/* Group 1: Morning & Evening Azkar */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azkar_sabah_massa')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          أذكار الصباح وأذكار المساء (تصل مرة واحدة في موعدها)
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'azkar_sabah_massa'
                              ? 'rotate-180 text-[#00CC8A]'
                              : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azkar_sabah_massa' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-2.5">
                          {/* Morning Azkar */}
                          <div className="bg-[#064832] rounded-2xl p-3 border border-[#C6A04A]/55 shadow-2xs space-y-2.5">
                            <div className="flex items-center justify-between pb-2 border-b border-[#C6A04A]/25">
                              <div className="flex items-center gap-2">
                                <Sun className="w-4 h-4 text-[#DFC477]" />
                                <div>
                                  <h5 className="text-xs font-black text-[#DFC477]">أذكار الصباح المباركة</h5>
                                  <span className="text-[10px] text-[#CBEFE0]/75 font-sans">
                                    تصل مرة واحدة يومياً في موعدها المحدد
                                  </span>
                                </div>
                              </div>
                              <input
                                type="checkbox"
                                checked={reminderSettings.morningAzkar.enabled}
                                onChange={(e) =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    morningAzkar: {
                                      ...prev.morningAzkar,
                                      enabled: e.target.checked,
                                    },
                                  }))
                                }
                                className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer"
                              />
                            </div>
                            {reminderSettings.morningAzkar.enabled && (
                              <TimeSliderPicker
                                label="موعد أذكار الصباح"
                                sublabel="حرك المنزلق لضبط الساعة والدقيقة بدقة (الافتراضي 08:00)"
                                value={reminderSettings.morningAzkar.startTime || '08:00'}
                                onChange={(newTime) =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    morningAzkar: {
                                      ...prev.morningAzkar,
                                      startTime: newTime,
                                    },
                                  }))
                                }
                              />
                            )}
                          </div>

                          {/* Evening Azkar */}
                          <div className="bg-[#064832] rounded-2xl p-3 border border-[#C6A04A]/55 shadow-2xs space-y-2.5">
                            <div className="flex items-center justify-between pb-2 border-b border-[#C6A04A]/25">
                              <div className="flex items-center gap-2">
                                <Moon className="w-4 h-4 text-[#00CC8A]" />
                                <div>
                                  <h5 className="text-xs font-black text-[#DFC477]">أذكار المساء المباركة</h5>
                                  <span className="text-[10px] text-[#CBEFE0]/75 font-sans">
                                    تصل مرة واحدة يومياً في موعدها المحدد
                                  </span>
                                </div>
                              </div>
                              <input
                                type="checkbox"
                                checked={reminderSettings.eveningAzkar.enabled}
                                onChange={(e) =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    eveningAzkar: {
                                      ...prev.eveningAzkar,
                                      enabled: e.target.checked,
                                    },
                                  }))
                                }
                                className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer"
                              />
                            </div>
                            {reminderSettings.eveningAzkar.enabled && (
                              <TimeSliderPicker
                                label="موعد أذكار المساء"
                                sublabel="حرك المنزلق لضبط الساعة والدقيقة بدقة (الافتراضي 21:00)"
                                value={reminderSettings.eveningAzkar.startTime || '21:00'}
                                onChange={(newTime) =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    eveningAzkar: {
                                      ...prev.eveningAzkar,
                                      startTime: newTime,
                                    },
                                  }))
                                }
                              />
                            )}
                          </div>

                          {/* Independent Azkar Volume Control */}
                          <div className="bg-[#064832] rounded-2xl p-3 border border-[#C6A04A]/55 shadow-2xs space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <Volume2 className="w-4 h-4 text-[#00CC8A]" />
                                <div>
                                  <h5 className="text-xs font-black text-[#F8F5EA]">
                                    مستوى صوت أذكار الصباح والمساء (مستقل)
                                  </h5>
                                  <span className="text-[10px] text-[#CBEFE0]/70 block">
                                    لا يؤثر على مستوى صوت الأذان أو الصلاة على النبي ﷺ
                                  </span>
                                </div>
                              </div>
                              <span className="text-xs font-black font-mono text-[#00CC8A] bg-[#042B1E] border border-[#00CC8A]/45 px-2 py-0.5 rounded-lg">
                                {reminderSettings.azkarVolumePercent ??
                                  reminderSettings.morningAzkar.volumePercent ??
                                  100}
                                %
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={5}
                              value={
                                reminderSettings.azkarVolumePercent ??
                                reminderSettings.morningAzkar.volumePercent ??
                                100
                              }
                              onChange={(e) => {
                                const vol = Number(e.target.value);
                                handleUpdateReminder((prev) => ({
                                  ...prev,
                                  azkarVolumePercent: vol,
                                  morningAzkar: { ...prev.morningAzkar, volumePercent: vol },
                                  eveningAzkar: { ...prev.eveningAzkar, volumePercent: vol },
                                }));
                              }}
                              className="w-full accent-[#00CC8A] cursor-pointer"
                            />
                          </div>

                          {/* Read-Only Morning & Evening Azkar Preview Card */}
                          <div className="bg-[#064832] rounded-2xl p-3 border border-[#C6A04A]/65 shadow-2xs space-y-2.5">
                            <div className="flex items-center gap-2">
                              <BookOpen className="w-4 h-4 text-[#00CC8A]" />
                              <div>
                                <h5 className="text-xs font-black text-[#DFC477]">
                                  معاينة نصوص الأذكار داخل الإعدادات
                                </h5>
                                <span className="text-[10px] text-[#CBEFE0]/80 block font-sans">
                                  تصفح أذكار الصباح والمساء كاملة مع عدد التكرارات والفضل (للقراءة فقط دون تغيير العداد)
                                </span>
                              </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => setAzkarPreviewCategory('sabah')}
                                className="w-full py-2.5 px-3 rounded-xl bg-[#00CC8A] hover:bg-[#19E09E] text-[#042B1E] text-xs font-black flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-[0.98] cursor-pointer"
                              >
                                <Sun className="w-3.5 h-3.5 text-[#042B1E]" />
                                <span>معاينة أذكار الصباح</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setAzkarPreviewCategory('masaa')}
                                className="w-full py-2.5 px-3 rounded-xl bg-[#042B1E] hover:bg-[#075B40] text-[#DFC477] text-xs font-black flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-[0.98] cursor-pointer border border-[#C6A04A]"
                              >
                                <Moon className="w-3.5 h-3.5 text-[#DFC477]" />
                                <span>معاينة أذكار المساء</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 2: Salawat on the Prophet ﷺ */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azkar_salawat')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-black text-[#F8F5EA] truncate">
                            تذكير الصلاة على النبي ﷺ (تكرار دوري أو موعد يومي)
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              reminderSettings.salawat.enabled
                                ? 'bg-[#00CC8A]/20 text-[#00CC8A] border border-[#00CC8A]/45'
                                : 'bg-[#042B1E] text-[#CBEFE0]/65'
                            }`}
                          >
                            {reminderSettings.salawat.enabled
                              ? reminderSettings.salawat.repeatType === 'once'
                                ? `يومياً ${reminderSettings.salawat.startTime || '08:00'}`
                                : `كل ${reminderSettings.salawat.repeatInterval} ${
                                    reminderSettings.salawat.repeatUnit === 'hours'
                                      ? 'ساعة'
                                      : 'دقيقة'
                                  }`
                              : 'معطّل'}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'azkar_salawat' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azkar_salawat' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-3.5">
                          {/* 1. Master Toggle */}
                          <div className="bg-[#064832] flex items-center justify-between p-2.5 rounded-xl border border-[#C6A04A]/45">
                            <div>
                              <span className="text-xs font-bold text-[#F8F5EA] block">
                                تفعيل التذكير الصوتي بالصلاة على النبي ﷺ
                              </span>
                              <span className="text-[10px] text-[#CBEFE0]/70 font-sans block">
                                يعمل في الخلفية بصوت هادئ وإشعار قياسي دون إيقاظ شاشة الهاتف
                              </span>
                            </div>
                            <input
                              type="checkbox"
                              checked={reminderSettings.salawat.enabled}
                              onChange={(e) =>
                                handleUpdateReminder((prev) => ({
                                  ...prev,
                                  salawat: { ...prev.salawat, enabled: e.target.checked },
                                }))
                              }
                              className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer"
                            />
                          </div>

                          {/* 2. Mode Selector */}
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-[#CBEFE0] block">
                              نمط التذكير:
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    salawat: { ...prev.salawat, repeatType: 'repeat' },
                                  }))
                                }
                                className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 cursor-pointer transition-all ${
                                  reminderSettings.salawat.repeatType !== 'once'
                                    ? 'bg-[#00CC8A]/20 border-[#00CC8A] text-[#00CC8A] ring-1 ring-[#00CC8A]'
                                    : 'bg-[#064832] border-[#C6A04A]/45 text-[#CBEFE0]/80 hover:bg-[#075B40]'
                                }`}
                              >
                                <span>تكرار دوري مستمر</span>
                                <span className="text-[10px] font-normal opacity-80">
                                  كل فترة زمنية (دقيقة / ساعة)
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    salawat: { ...prev.salawat, repeatType: 'once' },
                                  }))
                                }
                                className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 cursor-pointer transition-all ${
                                  reminderSettings.salawat.repeatType === 'once'
                                    ? 'bg-[#00CC8A]/20 border-[#00CC8A] text-[#00CC8A] ring-1 ring-[#00CC8A]'
                                    : 'bg-[#064832] border-[#C6A04A]/45 text-[#CBEFE0]/80 hover:bg-[#075B40]'
                                }`}
                              >
                                <span>موعد يومي محدد</span>
                                <span className="text-[10px] font-normal opacity-80">
                                  مرة واحدة يومياً في ساعة ثابتة
                                </span>
                              </button>
                            </div>
                          </div>

                          {/* 3. Time Pickers */}
                          {reminderSettings.salawat.repeatType === 'once' ? (
                            <TimeSliderPicker
                              label="موعد التنبيه اليومي الثابت بالصلاة على النبي ﷺ"
                              sublabel="حرك المنزلق لاختيار الساعة والدقيقة (تنبيه هادئ بالخلفية)"
                              value={reminderSettings.salawat.startTime || '08:00'}
                              onChange={(newTime) =>
                                handleUpdateReminder((prev) => ({
                                  ...prev,
                                  salawat: {
                                    ...prev.salawat,
                                    startTime: newTime,
                                  },
                                }))
                              }
                            />
                          ) : (
                            <div className="space-y-3">
                              <div className="bg-[#064832] p-3 rounded-xl border border-[#C6A04A]/45 flex items-center justify-between text-xs">
                                <div>
                                  <span className="font-bold text-[#F8F5EA] block">
                                    تكرار التذكير كل:
                                  </span>
                                  <span className="text-[10px] text-[#CBEFE0]/70 block">
                                    حدد الفارق الزمني بين كل تذكير
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    value={salawatIntervalInput}
                                    onChange={(e) => {
                                      const digits = e.target.value.replace(/[^0-9]/g, '').slice(0, 3);
                                      setSalawatIntervalInput(digits);
                                      if (digits !== '') {
                                        const parsed = parseInt(digits, 10);
                                        if (parsed >= 1) {
                                          const clamped = Math.min(240, parsed);
                                          handleUpdateReminder((prev) => ({
                                            ...prev,
                                            salawat: {
                                              ...prev.salawat,
                                              repeatInterval: clamped,
                                            },
                                          }));
                                        }
                                      }
                                    }}
                                    onBlur={() => {
                                      const parsed = parseInt(salawatIntervalInput, 10);
                                      const clamped = isNaN(parsed) || parsed < 1 ? 15 : Math.min(240, parsed);
                                      setSalawatIntervalInput(String(clamped));
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        salawat: {
                                          ...prev.salawat,
                                          repeatInterval: clamped,
                                        },
                                      }));
                                    }}
                                    className="w-16 bg-[#042B1E] border border-[#C6A04A]/55 rounded-lg px-2 py-1.5 text-xs font-bold text-center font-mono text-[#00CC8A] focus:outline-none focus:border-[#00CC8A]"
                                  />
                                  <select
                                    value={reminderSettings.salawat.repeatUnit || 'minutes'}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        salawat: {
                                          ...prev.salawat,
                                          repeatUnit: e.target.value as RepeatUnit,
                                        },
                                      }))
                                    }
                                    className="bg-[#042B1E] border border-[#C6A04A]/55 rounded-lg px-2 py-1.5 text-xs font-bold text-[#F8F5EA]"
                                  >
                                    <option value="minutes">دقيقة</option>
                                    <option value="hours">ساعة</option>
                                  </select>
                                </div>
                              </div>

                              {(() => {
                                const autoMode = reminderSettings.salawat.autoAfterFajrIqama !== false;
                                const previewWin = computeSalawatWindowForDate(
                                  new Date(),
                                  reminderSettings.salawat,
                                  user.city,
                                  user
                                );
                                return (
                                  <div className="space-y-3">
                                    <div className="bg-[#064832] p-3 rounded-xl border border-[#C6A04A]/55 space-y-1.5">
                                      <div className="flex items-center justify-between gap-2">
                                        <div>
                                          <span className="text-xs font-bold text-[#DFC477] block">
                                            بدء تلقائي بعد إقامة الفجر وحتى منتصف الليل (00:00)
                                          </span>
                                          <span className="text-[10px] text-[#CBEFE0]/75 block">
                                            يبدأ تلقائياً بعد انتهاء إقامة صلاة الفجر مباشرة ويستمر حتى 00:00
                                          </span>
                                        </div>
                                        <input
                                          type="checkbox"
                                          checked={autoMode}
                                          onChange={(e) =>
                                            handleUpdateReminder((prev) => ({
                                              ...prev,
                                              salawat: {
                                                ...prev.salawat,
                                                autoAfterFajrIqama: e.target.checked,
                                                endTime: '23:59',
                                              },
                                            }))
                                          }
                                          className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer shrink-0"
                                        />
                                      </div>
                                      <p className="text-[10.5px] font-bold text-[#00CC8A] bg-[#042B1E] border border-[#00CC8A]/40 rounded-lg px-2.5 py-1">
                                        {autoMode
                                          ? `النافذة النشطة اليوم تلقائياً: من ${previewWin.startTimeStr} (بعد إقامة الفجر) حتى 00:00 منتصف الليل`
                                          : `النافذة اليدوية اليوم: من ${previewWin.startTimeStr} حتى ${previewWin.endTimeStr}`}
                                      </p>
                                    </div>

                                    {!autoMode && (
                                      <>
                                        <TimeSliderPicker
                                          label="يبدأ التذكير الدوري من الساعة (يدوي)"
                                          sublabel="بداية نافذة التذكيرات اليومية"
                                          value={reminderSettings.salawat.startTime || '06:00'}
                                          onChange={(newTime) =>
                                            handleUpdateReminder((prev) => ({
                                              ...prev,
                                              salawat: {
                                                ...prev.salawat,
                                                startTime: newTime,
                                              },
                                            }))
                                          }
                                        />

                                        <TimeSliderPicker
                                          label="ينتهي التذكير الدوري عند الساعة (يدوي)"
                                          sublabel="نهاية نافذة التذكيرات اليومية (الافتراضي 23:59 قبل منتصف الليل)"
                                          value={reminderSettings.salawat.endTime || '23:59'}
                                          onChange={(newTime) =>
                                            handleUpdateReminder((prev) => ({
                                              ...prev,
                                              salawat: {
                                                ...prev.salawat,
                                                endTime: newTime,
                                              },
                                            }))
                                          }
                                        />
                                      </>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                          )}

                          {/* Independent Salawat Volume Slider */}
                          <div className="bg-[#064832] rounded-2xl p-3 border border-[#C6A04A]/55 shadow-2xs space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <Volume2 className="w-4 h-4 text-[#00CC8A]" />
                                <div>
                                  <h5 className="text-xs font-black text-[#F8F5EA]">
                                    مستوى صوت الصلاة على النبي ﷺ (مستقل)
                                  </h5>
                                  <span className="text-[10px] text-[#CBEFE0]/70 block">
                                    مستقل تماماً عن صوت الأذان والأذكار
                                  </span>
                                </div>
                              </div>
                              <span className="text-xs font-black font-mono text-[#00CC8A] bg-[#042B1E] border border-[#00CC8A]/45 px-2 py-0.5 rounded-lg">
                                {reminderSettings.salawat.volumePercent ?? 85}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={5}
                              value={reminderSettings.salawat.volumePercent ?? 85}
                              onChange={(e) => {
                                const vol = Number(e.target.value);
                                handleUpdateReminder((prev) => ({
                                  ...prev,
                                  salawat: { ...prev.salawat, volumePercent: vol },
                                }));
                              }}
                              className="w-full accent-[#00CC8A] cursor-pointer"
                            />
                          </div>

                          {/* 4. Audio Selection */}
                          <div className="space-y-1.5 pt-1">
                            <label className="text-[11px] font-bold text-[#CBEFE0] block">
                              صيغة التسجيل الصوتي للصلاة على النبي ﷺ:
                            </label>
                            {SALAWAT_AUDIO_OPTIONS.map((opt) => {
                              const isSelected =
                                reminderSettings.salawat.audioFile === opt.id ||
                                reminderSettings.salawat.audioFile === opt.filePath;
                              return (
                                <div
                                  key={opt.id}
                                  onClick={() =>
                                    handleUpdateReminder((prev) => ({
                                      ...prev,
                                      salawat: { ...prev.salawat, audioFile: opt.id },
                                    }))
                                  }
                                  className={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                                    isSelected
                                      ? 'bg-[#00CC8A]/20 border-[#00CC8A] font-bold text-[#F8F5EA] ring-1 ring-[#00CC8A]'
                                      : 'bg-[#064832] border-[#C6A04A]/40 hover:bg-[#075B40] text-[#F8F5EA]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div
                                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                        isSelected
                                          ? 'border-[#00CC8A] bg-[#00CC8A]'
                                          : 'border-[#C6A04A]/60 bg-[#042B1E]'
                                      }`}
                                    >
                                      {isSelected && (
                                        <div className="w-1.5 h-1.5 rounded-full bg-[#042B1E]" />
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <span className="block font-black text-[#F8F5EA] truncate">
                                        {opt.title}
                                      </span>
                                      <span className="text-[10px] text-[#CBEFE0]/70 block truncate font-sans">
                                        {opt.description}
                                      </span>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleAuditionReminderAudio(opt.id, opt.filePath, 'salawat');
                                    }}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                                      playingReminderTrack === opt.id
                                        ? 'bg-[#DFC477] text-[#042B1E] border border-[#C6A04A]'
                                        : 'bg-[#042B1E] hover:bg-[#087A50] text-[#00CC8A] border border-[#00CC8A]/45'
                                    }`}
                                  >
                                    {playingReminderTrack === opt.id ? (
                                      <>
                                        <Square className="w-3.5 h-3.5 fill-current" />
                                        <span className="text-[10px]">إيقاف</span>
                                      </>
                                    ) : (
                                      <>
                                        <Play className="w-3.5 h-3.5 fill-current" />
                                        <span className="text-[10px]">استماع</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 3: Qiyam al-Layl */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azkar_qiyam')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          قيام الليل وحساب أثلاث الليل الشرعية
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'azkar_qiyam' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azkar_qiyam' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-2.5">
                          {/* Grid */}
                          <div className="bg-[#064832] grid grid-cols-3 gap-1.5 text-center p-2.5 rounded-xl border border-[#C6A04A]/45">
                            <div>
                              <span className="text-[9px] font-bold text-[#CBEFE0]/75 block">
                                الثلث الأول
                              </span>
                              <span className="text-xs font-black text-[#F8F5EA] font-sans block mt-0.5 tabular-nums">
                                {nightThirds.firstThirdEndFormatted}
                              </span>
                            </div>
                            <div>
                              <span className="text-[9px] font-bold text-[#CBEFE0]/75 block">
                                منتصف الليل
                              </span>
                              <span className="text-xs font-black text-[#00CC8A] font-sans block mt-0.5 tabular-nums">
                                {nightThirds.midnightFormatted}
                              </span>
                            </div>
                            <div>
                              <span className="text-[9px] font-black text-[#DFC477] block">
                                الثلث الأخير
                              </span>
                              <span className="text-xs font-black text-[#DFC477] font-sans block mt-0.5 tabular-nums">
                                {nightThirds.lastThirdStartFormatted}
                              </span>
                            </div>
                          </div>

                          {/* First Third */}
                          <div className="bg-[#064832] p-2.5 rounded-xl border border-[#C6A04A]/45 flex items-center justify-between">
                            <span className="text-xs font-bold text-[#F8F5EA]">
                              تنبيه الثلث الأول (سورة المزمل)
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  if (playingReminderTrack === 'qiyam_first_third') {
                                    soundService.stopAudio();
                                    setPlayingReminderTrack(null);
                                  } else {
                                    setPlayingReminderTrack('qiyam_first_third');
                                    soundService.playQiyamFirstThird(() =>
                                      setPlayingReminderTrack(null)
                                    );
                                  }
                                }}
                                className="px-2 py-1 rounded bg-[#042B1E] hover:bg-[#087A50] text-xs font-bold text-[#00CC8A] border border-[#00CC8A]/45 cursor-pointer"
                              >
                                {playingReminderTrack === 'qiyam_first_third' ? 'إيقاف' : 'معاينة'}
                              </button>
                              <input
                                type="checkbox"
                                checked={reminderSettings.qiyam?.firstThirdEnabled !== false}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    qiyam: { ...prev.qiyam, firstThirdEnabled: checked },
                                  }));
                                }}
                                className="w-4 h-4 accent-[#00CC8A]"
                              />
                            </div>
                          </div>

                          {/* Last Third */}
                          <div className="bg-[#064832] p-2.5 rounded-xl border border-[#C6A04A] flex items-center justify-between">
                            <span className="text-xs font-black text-[#DFC477]">
                              تنبيه الثلث الأخير والأسحار
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  if (playingReminderTrack === 'qiyam_last_third') {
                                    soundService.stopAudio();
                                    setPlayingReminderTrack(null);
                                  } else {
                                    setPlayingReminderTrack('qiyam_last_third');
                                    soundService.playQiyamLastThird(() =>
                                      setPlayingReminderTrack(null)
                                    );
                                  }
                                }}
                                className="px-2 py-1 rounded bg-[#042B1E] hover:bg-[#087A50] text-xs font-bold text-[#DFC477] border border-[#C6A04A]/55 cursor-pointer"
                              >
                                {playingReminderTrack === 'qiyam_last_third' ? 'إيقاف' : 'معاينة'}
                              </button>
                              <input
                                type="checkbox"
                                checked={reminderSettings.qiyam?.lastThirdEnabled !== false}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    qiyam: { ...prev.qiyam, lastThirdEnabled: checked },
                                  }));
                                }}
                                className="w-4 h-4 accent-[#00CC8A]"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Ruqyah moved to RuqyahModal */}
                  </div>
                )}

                {/* 7. Ramadan & Fasting Subpage */}
                {activeWidgetId === 'ramadan_fasting' && (
                  <div className="space-y-2.5">
                    {/* Group 1: Iftar & Cannon */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('ramadan_iftar')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          موعد الإفطار وتنبيه مدفع الإفطار
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'ramadan_iftar' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'ramadan_iftar' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-2">
                          <div className="bg-[#064832] rounded-xl p-3 border border-[#C6A04A]/45 flex items-center justify-between">
                            <div>
                              <h5 className="text-xs font-bold text-[#F8F5EA]">
                                تنبيه الإفطار (المغرب: {iftarTimeFormatted})
                              </h5>
                            </div>
                            <input
                              type="checkbox"
                              checked={reminderSettings.iftarReminder?.enabled ?? true}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                handleUpdateReminder((prev) => ({
                                  ...prev,
                                  iftarReminder: {
                                    ...(prev.iftarReminder || { enabled: true }),
                                    enabled: checked,
                                  },
                                }));
                              }}
                              className="w-4 h-4 accent-[#00CC8A]"
                            />
                          </div>

                          <div className="bg-[#064832] rounded-xl p-3 border border-[#C6A04A]/45 flex items-center justify-between">
                            <div>
                              <h5 className="text-xs font-bold text-[#F8F5EA]">
                                صوت مدفع الإفطار (قبل المغرب بـ 16 ثانية)
                              </h5>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleAuditionReminderAudio(
                                    'iftar_cannon_1',
                                    '/audio/iftar_cannon.mp3',
                                    'cannon'
                                  )
                                }
                                className="p-1.5 rounded-lg bg-[#042B1E] hover:bg-[#087A50] text-xs font-bold text-[#00CC8A] border border-[#00CC8A]/45 cursor-pointer"
                              >
                                {playingReminderTrack === 'iftar_cannon_1'
                                  ? 'إيقاف'
                                  : 'تجربة الصوت'}
                              </button>
                              <input
                                type="checkbox"
                                checked={reminderSettings.iftarCannon.enabled}
                                onChange={(e) =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    iftarCannon: { ...prev.iftarCannon, enabled: e.target.checked },
                                  }))
                                }
                                className="w-4 h-4 accent-[#00CC8A]"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 2: Suhur & Musaharati */}
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('ramadan_suhur')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          موعد الإمساك وصوت المسحراتي
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'ramadan_suhur' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'ramadan_suhur' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-2">
                          <div className="bg-[#064832] rounded-xl p-3 border border-[#C6A04A]/45 flex items-center justify-between">
                            <div>
                              <h5 className="text-xs font-bold text-[#F8F5EA]">
                                تنبيه الإمساك قبل الفجر ({imsakTimeFormatted})
                              </h5>
                            </div>
                            <select
                              value={imsakLeadMins}
                              onChange={(e) =>
                                handleUpdateReminder((prev) => ({
                                  ...prev,
                                  imsakReminder: {
                                    ...(prev.imsakReminder || {
                                      enabled: true,
                                      minutesBeforeFajr: 10,
                                    }),
                                    minutesBeforeFajr: Number(e.target.value) || 10,
                                  },
                                }))
                              }
                              className="bg-[#042B1E] border border-[#C6A04A]/55 rounded-lg px-2 py-1 text-xs font-bold text-[#F8F5EA]"
                            >
                              <option value={5}>5 دقائق</option>
                              <option value={10}>10 دقائق</option>
                              <option value={15}>15 دقيقة</option>
                              <option value={20}>20 دقيقة</option>
                            </select>
                          </div>

                          <div className="bg-[#064832] rounded-2xl p-3.5 border border-[#C6A04A]/55 shadow-2xs space-y-3">
                            <div className="flex items-center justify-between pb-2 border-b border-[#C6A04A]/25">
                              <div>
                                <h5 className="text-xs font-black text-[#DFC477]">صوت ونداء المسحراتي</h5>
                                <span className="text-[10px] text-[#CBEFE0]/70 font-sans block">
                                  إيقاظ رمضاني عذب بالدف والتسبيح قبل الإمساك
                                </span>
                              </div>
                              <input
                                type="checkbox"
                                checked={reminderSettings.musaharati.enabled}
                                onChange={(e) =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    musaharati: { ...prev.musaharati, enabled: e.target.checked },
                                  }))
                                }
                                className="w-5 h-5 accent-[#00CC8A] rounded cursor-pointer"
                              />
                            </div>
                            {reminderSettings.musaharati.enabled && (
                              <TimeSliderPicker
                                label="موعد نداء المسحراتي"
                                sublabel="حرك المنزلق لضبط وقت إيقاظ السحور"
                                value={reminderSettings.musaharati.time || '03:30'}
                                onChange={(newTime) =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    musaharati: { ...prev.musaharati, time: newTime },
                                  }))
                                }
                              />
                            )}

                            {/* Musaharati Audio Preview & Explicit Save Selection */}
                            <div className="pt-2 border-t border-[#C6A04A]/25 space-y-2.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-black text-[#DFC477]">
                                  معاينة واختيار نغمة المسحراتي:
                                </span>
                                <span className="text-[10px] text-[#CBEFE0]/70 font-sans">
                                  استمع قبل الاعتماد
                                </span>
                              </div>

                              <div className="space-y-2">
                                {MUSAHARATI_AUDIO_OPTIONS.map((opt) => {
                                  const isPendingSelected = pendingMusaharatiAudio === opt.id;
                                  const isCommitted = savedMusaharatiAudio === opt.id;
                                  const isThisPlaying =
                                    musaharatiPreviewId === opt.id && musaharatiPreviewState === 'playing';
                                  const isThisPaused =
                                    musaharatiPreviewId === opt.id && musaharatiPreviewState === 'paused';
                                  const durLabel = musaharatiDurations[opt.id];

                                  return (
                                    <div
                                      key={opt.id}
                                      onClick={() => setPendingMusaharatiAudio(opt.id)}
                                      className={`p-3 rounded-xl border text-xs cursor-pointer transition-all space-y-2 ${
                                        isPendingSelected
                                          ? 'bg-[#00CC8A]/20 border-[#00CC8A] ring-1 ring-[#00CC8A]'
                                          : 'bg-[#042B1E] border-[#C6A04A]/40 hover:bg-[#075B40]'
                                      }`}
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                          <div
                                            className={`w-4 h-4 mt-0.5 rounded-full border flex items-center justify-center shrink-0 ${
                                              isPendingSelected
                                                ? 'border-[#00CC8A] bg-[#00CC8A]'
                                                : 'border-[#C6A04A]/60 bg-[#064832]'
                                            }`}
                                          >
                                            {isPendingSelected && (
                                              <div className="w-1.5 h-1.5 rounded-full bg-[#042B1E]" />
                                            )}
                                          </div>
                                          <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                              <span className="font-black text-[#F8F5EA]">
                                                {opt.title}
                                              </span>
                                              {isCommitted && (
                                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#00CC8A]/20 text-[#00CC8A] border border-[#00CC8A]/40">
                                                  المعتمد حالياً
                                                </span>
                                              )}
                                              {durLabel && durLabel !== '--:--' && (
                                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-[#064832] border border-[#C6A04A]/60 text-[#DFC477]">
                                                  {durLabel}
                                                </span>
                                              )}
                                            </div>
                                            <span className="text-[10px] text-[#CBEFE0]/70 block mt-0.5 font-sans">
                                              {opt.description}
                                            </span>
                                          </div>
                                        </div>
                                      </div>

                                      {/* Play / Pause / Stop Controls */}
                                      <div
                                        className="flex items-center justify-end gap-1.5 pt-1"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <button
                                          type="button"
                                          onClick={() => handleMusaharatiPlayPause(opt.id, opt.filePath)}
                                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                                            isThisPlaying
                                              ? 'bg-[#DFC477] text-[#042B1E] border border-[#C6A04A]'
                                              : isThisPaused
                                              ? 'bg-[#00CC8A]/20 text-[#00CC8A] border border-[#00CC8A]/45'
                                              : 'bg-[#064832] hover:bg-[#087A50] text-[#00CC8A] border border-[#00CC8A]/40'
                                          }`}
                                        >
                                          {isThisPlaying ? (
                                            <>
                                              <Pause className="w-3.5 h-3.5 fill-current" />
                                              <span>إيقاف مؤقت</span>
                                            </>
                                          ) : isThisPaused ? (
                                            <>
                                              <Play className="w-3.5 h-3.5 fill-current" />
                                              <span>متابعة</span>
                                            </>
                                          ) : (
                                            <>
                                              <Play className="w-3.5 h-3.5 fill-current" />
                                              <span>تشغيل</span>
                                            </>
                                          )}
                                        </button>

                                        {(isThisPlaying || isThisPaused) && (
                                          <button
                                            type="button"
                                            onClick={handleStopMusaharatiPreview}
                                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 bg-[#064832] hover:bg-[#087A50] text-[#DFC477] border border-[#C6A04A] cursor-pointer transition-colors"
                                          >
                                            <Square className="w-3 h-3 fill-current" />
                                            <span>إيقاف</span>
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>

                              <button
                                type="button"
                                onClick={handleSaveMusaharatiSelection}
                                className={`w-full py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                                  pendingMusaharatiAudio !== savedMusaharatiAudio
                                    ? 'bg-[#00CC8A] hover:bg-[#19E09E] text-[#042B1E] shadow-sm'
                                    : 'bg-[#042B1E] hover:bg-[#075B40] text-[#DFC477] border border-[#C6A04A]'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>
                                  {pendingMusaharatiAudio !== savedMusaharatiAudio
                                    ? 'حفظ واعتماد الصوت المختار للمسحراتي'
                                    : 'تم اعتماد هذا الصوت للمسحراتي ✓'}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 8. Privacy Policy Subpage */}
                {activeWidgetId === 'privacy_policy' && (
                  <div className="space-y-2.5">
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('privacy_terms')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          سياسة الخصوصية وحماية بياناتك (100% Offline)
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'privacy_terms' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'privacy_terms' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-2">
                          <p className="text-xs text-[#DFC477] leading-relaxed font-semibold">
                            يعمل تطبيق رفيق المسلم بمنهجية العمل المحلي أولاً (Offline-First) بدون حسابات
                            تسجيل أو إعلانات أو شبكات تتبع أو بيع للبيانات:
                          </p>
                          <p className="text-[11px] text-[#CBEFE0]/85 leading-relaxed">
                            • تُحسب مواقيت الصلاة واتجاه القبلة والأذكار والتسبيحات وتُحفظ محلياً داخل جهازك.
                            <br />• الموقع الجغرافي (GPS أو البحث عن مدينة): يُرسل فقط عند طلبك عبر HTTPS إلى OpenStreetMap Nominatim لتحويل الإحداثيات إلى اسم مدينة.
                            <br />• معلم القرآن «شيخي» والميكروفون: لا يُسجّل ولا يُرفع الصوت إلا عند ضغطك على زر التسميع للمراجعة القرآنية.
                            <br />• البث والخلفيات: التلاوات (mp3quran.net / everyayah.com) والخلفيات (Wikimedia / Pexels) تُحمّل عبر HTTPS عند استخدامها أونلاين فقط.
                          </p>
                          <div className="p-3 bg-[#00CC8A]/15 rounded-xl border border-[#00CC8A]/45 text-xs font-bold text-[#00CC8A] flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#00CC8A]" />
                            <span>خالٍ تماماً من الإعلانات وأدوات التتبع</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 9. About App Subpage */}
                {activeWidgetId === 'about_app' && (
                  <div className="space-y-2.5">
                    <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/65 shadow-2xs space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-2xl bg-[#042B1E] border-2 border-[#C6A04A] overflow-hidden shrink-0">
                          <img
                            src="/assets/icons/rafeeq-icon-192.png"
                            alt="حول التطبيق"
                            className="w-full h-full object-cover object-center block"
                          />
                        </div>
                        <div>
                          <h4 className="text-sm font-black text-[#DFC477]">
                            تطبيق رفيق المسلم
                          </h4>
                          <p className="text-xs font-bold text-[#00CC8A] mt-0.5">
                            الإصدار 2.2.0 • مؤذنك الإسلامي .. رفيقك في طريق الإيمان
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-[#CBEFE0]/85 leading-relaxed">
                        رفيق المسلم اليومي الشامل في كل مكان بالعالم؛ يجمع بين دقة مواقيت الصلاة الفلكية،
                        الأذان التلقائي، القرآن الكريم بالتفسير الميسر، معلم القرآن الذكي «شيخي» للتسميع
                        والحفظ، حصن المسلم، البوصلة، ومكتبة الخلفيات والأذكار الإسلامية بدون إعلانات.
                      </p>
                    </div>

                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('about_sources')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          المصادر العلمية والشرعية المعتمدة
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'about_sources' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'about_sources' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-1.5 text-xs text-[#CBEFE0]/85">
                          <p>
                            • القرآن الكريم برواية حفص عن عاصم (مجمع الملك فهد لطباعة المصحف الشريف)
                          </p>
                          <p>• التفسير الميسر كاملاً (مجمع الملك فهد لطباعة المصحف الشريف)</p>
                          <p>• صحيح البخاري، صحيح مسلم، والأربعون النووية للإمام النووي</p>
                          <p>
                            • حصن المسلم من أذكار الكتاب والسنة للشيخ سعيد بن علي بن وهف القحطاني
                          </p>
                          <p>• الحسابات الفلكية لمواقيت الصلاة (أم القرى، الهيئة المصرية، رابطة العالم الإسلامي، ISNA)</p>
                        </div>
                      )}
                    </div>

                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('about_features')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          أبرز قدرات ومزايا التطبيق
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'about_features' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'about_features' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-1.5 text-xs text-[#CBEFE0]/85">
                          <p>• قاعدة بيانات شاملة تضم أكثر من 205 دول ومئات المحافظات والمدن حول العالم</p>
                          <p>• تحديد موقع هجين (GPS + شبكة + عنوان تفصيلي) وحفظ آخر موقع موثوق</p>
                          <p>• إعدادات مستقلة لكل صلاة (تعديل الوقت بالدقائق، صوت المؤذن، التذكير قبل الأذان، والإقامة)</p>
                          <p>• نظام التسميع والحفظ الذكي «شيخي» مع لوحة إحصائيات متقدمة</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 10. Logout & Reset Subpage */}
                {activeWidgetId === 'about_reset' && (
                  <div className="space-y-2.5">
                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('reset_sources')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#F8F5EA]">
                          المصادر العلمية والشرعية المعتمدة
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'reset_sources' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'reset_sources' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-1.5 text-xs text-[#CBEFE0]/85">
                          <p>
                            • القرآن الكريم برواية حفص عن عاصم (مجمع الملك فهد لطباعة المصحف
                            الشريف)
                          </p>
                          <p>• التفسير الميسر كاملاً (مجمع الملك فهد لطباعة المصحف الشريف)</p>
                          <p>• صحيح البخاري، صحيح مسلم، والأربعون النووية للإمام النووي</p>
                          <p>
                            • حصن المسلم من أذكار الكتاب والسنة للشيخ سعيد بن علي بن وهف القحطاني
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="moazen-widget rounded-2xl border border-[#C6A04A]/55 overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('reset_action')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#087A50]/35"
                      >
                        <span className="text-xs font-black text-[#DFC477]">
                          تسجيل الخروج وإعادة ضبط التطبيق إلى حالته الأولى
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#DFC477] transition-transform ${
                            expandedGroup === 'reset_action' ? 'rotate-180 text-[#00CC8A]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'reset_action' && (
                        <div className="p-3.5 bg-[#042B1E]/80 border-t border-[#C6A04A]/35 space-y-2">
                          <p className="text-xs text-[#CBEFE0]/80">
                            سيؤدي هذا الإجراء إلى مسح التخصيصات والعودة إلى شاشة الإعداد الأولية
                            للتطبيق.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              soundService.stopAudio();
                              resetFirstRunPermissionsState();
                              resetAllFirstTimeOnboardingFlags();
                              reminderScheduler.setCompletedFirstTimeSetup(false);
                              if (onLogoutReset) onLogoutReset();
                              else onClose();
                            }}
                            className="w-full py-2.5 px-4 bg-[#064832] hover:bg-[#087A50] text-[#DFC477] border border-[#C6A04A] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span>تأكيد إعادة الضبط والخروج</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Save Feedback Banner if triggered */}
                {saveStatusBanner && (
                  <div
                    className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2 animate-fadeIn shadow-sm border ${
                      saveStatusBanner.type === 'success'
                        ? 'bg-[#00CC8A]/20 text-[#00CC8A] border-[#00CC8A]/45'
                        : 'bg-[#042B1E] text-[#DFC477] border-[#C6A04A]'
                    }`}
                  >
                    {saveStatusBanner.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-[#00CC8A] shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-[#DFC477] shrink-0" />
                    )}
                    <span>{saveStatusBanner.message}</span>
                  </div>
                )}

                {/* Explicit "حفظ التعديلات" (Save Changes) Action Button */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => handleSaveCurrentSection(activeWidgetId)}
                    className="w-full py-3.5 px-4 rounded-2xl bg-[#00CC8A] hover:bg-[#19E09E] text-[#042B1E] font-black text-xs sm:text-sm shadow-md hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 border border-[#00CC8A]"
                  >
                    <Save className="w-4 h-4 text-[#042B1E]" />
                    <span>{t.saveChangesInSectionLabel(currentActiveWidget?.title || t.settingsTitle)}</span>
                  </button>
                </div>

                {/* Back to Overview button at bottom of subpage */}
                <button
                  type="button"
                  onClick={() => {
                    soundService.stopAudio();
                    setMusaharatiPreviewId(null);
                    setMusaharatiPreviewState('idle');
                    setActiveWidgetId(null);
                    setExpandedGroup(null);
                  }}
                  className="moazen-widget w-full py-3 text-[#DFC477] rounded-2xl text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-all border border-[#C6A04A]/70 hover:border-[#00CC8A] active:scale-[0.98]"
                >
                  {isRtl ? (
                    <ChevronRight className="w-4 h-4 text-[#00CC8A]" />
                  ) : (
                    <ChevronLeft className="w-4 h-4 text-[#00CC8A]" />
                  )}
                  <span>{t.backToAllSettingsLabel}</span>
                </button>
              </div>
            )}
          </div>
            </div>
          </div>
        </div>
      </div>

      {/* Read-Only Morning / Evening Azkar Preview Modal */}
      {azkarPreviewCategory && (
        <div
          className="fixed inset-0 z-[70] bg-[#042B1E]/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn"
          dir="rtl"
          onClick={() => setAzkarPreviewCategory(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[86dvh] bg-[#064832] rounded-3xl border-2 border-[#C6A04A] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-4 py-3.5 islamic-emerald-header text-white flex items-center justify-between shrink-0 border-b border-[#C6A04A]/65">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#042B1E]/60 border border-[#C6A04A] flex items-center justify-center shrink-0">
                  {azkarPreviewCategory === 'sabah' ? (
                    <Sun className="w-4 h-4 text-[#DFC477]" />
                  ) : (
                    <Moon className="w-4 h-4 text-[#00CC8A]" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black text-[#DFC477] truncate">
                    {azkarPreviewCategory === 'sabah'
                      ? 'معاينة أذكار الصباح المباركة'
                      : 'معاينة أذكار المساء المباركة'}
                  </h3>
                  <span className="text-[10px] text-[#00CC8A] block font-sans">
                    وضع القراءة والمعاينة فقط • {previewAzkarItems.length} ذكراً
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAzkarPreviewCategory(null)}
                className="w-8 h-8 rounded-full bg-[#042B1E]/60 hover:bg-[#042B1E] flex items-center justify-center transition-colors cursor-pointer shrink-0 border border-[#C6A04A]/50"
                title="إغلاق المعاينة"
              >
                <X className="w-4 h-4 text-[#DFC477]" />
              </button>
            </div>

            {/* Read-Only Notice */}
            <div className="px-4 py-2 bg-[#042B1E] border-b border-[#C6A04A]/45 text-[11px] font-bold text-[#CBEFE0] flex items-center gap-1.5 shrink-0">
              <Eye className="w-3.5 h-3.5 text-[#00CC8A] shrink-0" />
              <span>هذه المعاينة للعرض والقراءة فقط ولا تؤثر على عدّاد الأذكار أو أوقات التذكير.</span>
            </div>

            {/* Azkar Cards List */}
            <div className="flex-1 overflow-y-auto smooth-scroll-container p-3 sm:p-4 space-y-3 bg-gradient-to-b from-[#042B1E] to-[#064832]">
              {previewAzkarItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/55 shadow-xs space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#C6A04A]/35">
                    <span className="text-[11px] font-black text-[#DFC477]">
                      ذكر رقم {idx + 1}
                    </span>
                    <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-[#00CC8A] text-[#042B1E] border border-[#00CC8A]">
                      التكرار: {item.count} {item.count === 1 ? 'مرة' : item.count <= 10 ? 'مرات' : 'مرة'}
                    </span>
                  </div>

                  <p className="text-lg sm:text-xl font-quran leading-loose font-bold text-[#F8F5EA] select-text">
                    {item.text}
                  </p>

                  {item.fadl && (
                    <div className="p-2.5 rounded-xl bg-[#042B1E]/85 border border-[#00CC8A]/35 text-[11px] sm:text-xs text-[#CBEFE0] leading-relaxed font-semibold">
                      <span className="font-black text-[#00CC8A]">الفضل: </span>
                      {item.fadl}
                    </div>
                  )}

                  {item.source && (
                    <div className="text-[10px] text-[#DFC477]/80 font-sans">
                      المصدر: {item.source}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Footer Close */}
            <div className="p-3 bg-[#042B1E] border-t border-[#C6A04A]/45 shrink-0">
              <button
                type="button"
                onClick={() => setAzkarPreviewCategory(null)}
                className="w-full py-2.5 rounded-xl bg-[#00CC8A] hover:bg-[#19E09E] text-[#042B1E] text-xs font-black cursor-pointer transition-colors"
              >
                إغلاق المعاينة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Standalone Full Permissions Management Page */}
      <PermissionsModal
        isOpen={permissionsModalOpen}
        onClose={() => setPermissionsModalOpen(false)}
        onUpdateCity={onUpdateCity}
      />
    </>
  );
};
