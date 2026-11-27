import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  Clock,
  HelpCircle,
  Play,
  Square,
  Volume2,
  BellRing,
  MoonStar,
  Check,
  X,
  MapPin,
} from 'lucide-react';
import { PrayerAlertMode, PrayerKey, PrayerSettingConfig, UserProfile } from '../../types';
import {
  ALL_PRAYER_KEYS,
  PRAYER_ARABIC_NAMES,
  getPrayerConfig,
  isObligatoryPrayer,
} from '../../utils/prayerSettings';
import { calculatePrayerTimes } from '../../utils/prayerTimes';
import { soundService } from '../../utils/audioPlayer';

interface PrayerSettingsModalProps {
  isOpen: boolean;
  initialPrayerKey: PrayerKey;
  user: UserProfile;
  onClose: () => void;
  onSaveConfig: (config: PrayerSettingConfig) => void;
  onApplyToAllPrayers: (config: PrayerSettingConfig) => void;
  onOpenLocationSettings?: () => void;
}

const AZAN_VOICE_OPTIONS = [
  { id: 'makkah', label: 'أذان المسجد الحرام (مكة المكرمة)' },
  { id: 'madinah', label: 'أذان المسجد النبوي (المدينة)' },
  { id: 'alaqsa', label: 'أذان المسجد الأقصى' },
  { id: 'cairo', label: 'أذان القاهرة' },
  { id: 'alafasy', label: 'الشيخ مشاري راشد العفاسي' },
  { id: 'abdulbasit', label: 'الشيخ عبد الباسط عبد الصمد' },
  { id: 'hussary', label: 'الشيخ محمود خليل الحصري' },
  { id: 'mohamed_rifaat', label: 'الشيخ محمد رفعت' },
  { id: 'mustafa_ismail', label: 'الشيخ مصطفى إسماعيل' },
  { id: 'nasser_alqatami', label: 'الشيخ ناصر القطامي' },
  { id: 'abdulbasit_fajr', label: 'أذان الفجر — عبد الباسط' },
  { id: 'toubar_fajr', label: 'أذان الفجر — نصر الدين طوبار' },
  { id: 'duha_surah', label: 'سورة الضحى المباركة (لصلاة الضحى)' },
  { id: 'salawat_1', label: 'تنبيه الصلاة على النبي ﷺ' },
];

const PRE_ALERT_VOICE_OPTIONS = [
  { id: 'pre_prayer_15m', label: 'تنبيه قبل الصلاة المخصص' },
  { id: 'salawat_1', label: 'الصلاة على النبي ﷺ (١)' },
  { id: 'salawat_2', label: 'الصلاة على النبي ﷺ (٢)' },
  { id: 'salawat_3', label: 'الصلاة على النبي ﷺ (٣)' },
  { id: 'asmaa_allah_al_husna', label: 'أسماء الله الحسنى' },
];

const ALERT_MODE_OPTIONS: { id: PrayerAlertMode; label: string }[] = [
  { id: 'full_azan', label: 'الأذان الكامل' },
  { id: 'short_tone', label: 'تنبيه صوتي مختصر' },
  { id: 'vibrate_only', label: 'اهتزاز وإشعار فقط' },
  { id: 'silent', label: 'إشعار صامت بدون صوت' },
];

const IQAMA_VOICE_OPTIONS = [
  { id: 'iqama_1', label: 'صوت الإقامة (١) — مشاري العفاسي' },
  { id: 'iqama_2', label: 'صوت الإقامة (٢) — الحصري' },
  { id: 'iqama_3', label: 'صوت الإقامة (٣) — ياسر الدوسري' },
  { id: 'default_iqama', label: 'صوت الإقامة التقليدي' },
  { id: 'none', label: 'بدون إقامة' },
];

export const PrayerSettingsModal: React.FC<PrayerSettingsModalProps> = ({
  isOpen,
  initialPrayerKey,
  user,
  onClose,
  onSaveConfig,
  onApplyToAllPrayers,
  onOpenLocationSettings,
}) => {
  const [selectedKey, setSelectedKey] = useState<PrayerKey>(initialPrayerKey || 'fajr');
  const [draft, setDraft] = useState<PrayerSettingConfig>(() =>
    getPrayerConfig(user, initialPrayerKey || 'fajr')
  );
  const [previewPlayingTag, setPreviewPlayingTag] = useState<string | null>(null);
  const [helpDialog, setHelpDialog] = useState<{ title: string; body: string } | null>(null);
  const [showApplyAllConfirm, setShowApplyAllConfirm] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const target = ALL_PRAYER_KEYS.includes(initialPrayerKey) ? initialPrayerKey : 'fajr';
      setSelectedKey(target);
      setDraft(getPrayerConfig(user, target));
      setShowApplyAllConfirm(false);
    }
    return () => {
      soundService.stopAudio();
      setPreviewPlayingTag(null);
    };
  }, [isOpen, initialPrayerKey]);

  const switchPrayerTab = (key: PrayerKey) => {
    soundService.stopAudio();
    setPreviewPlayingTag(null);
    setSelectedKey(key);
    setDraft(getPrayerConfig(user, key));
  };

  // Compute astronomical (0-offset), adjusted time for selected prayer, and all 7 prayer times for tabs
  const { astroTimeStr, adjustedTimeStr, allPrayerTimesMap } = useMemo(() => {
    const now = new Date();
    const zeroMap = { ...(user.manualPrayerAdjustments || {}), [selectedKey]: 0 };
    const astroList = calculatePrayerTimes(
      user.city,
      now,
      user.calculationMethod,
      user.asrJuristicMethod || 'standard',
      zeroMap,
      user.dstMode,
      user.highLatitudeRule
    );
    const adjMap = { ...(user.manualPrayerAdjustments || {}), [selectedKey]: draft.offsetMinutes };
    const adjList = calculatePrayerTimes(
      user.city,
      now,
      user.calculationMethod,
      user.asrJuristicMethod || 'standard',
      adjMap,
      user.dstMode,
      user.highLatitudeRule
    );
    const timesMap: Partial<Record<PrayerKey, string>> = {};
    for (const p of adjList) {
      timesMap[p.key] = p.time;
    }
    const aTime = astroList.find((p) => p.key === selectedKey)?.time || '--:--';
    const bTime = adjList.find((p) => p.key === selectedKey)?.time || '--:--';
    return { astroTimeStr: aTime, adjustedTimeStr: bTime, allPrayerTimesMap: timesMap };
  }, [user, selectedKey, draft.offsetMinutes]);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  };

  const playSoundPreview = (
    tag: string,
    kind: 'azan' | 'pre' | 'iqama' | 'dua_after',
    trackId: string
  ) => {
    if (previewPlayingTag === tag) {
      soundService.stopAudio();
      setPreviewPlayingTag(null);
      return;
    }
    if (trackId === 'none') {
      showToast('تم إيقاف صوت الإقامة لهذه الصلاة');
      return;
    }
    setPreviewPlayingTag(tag);
    const onDone = () => setPreviewPlayingTag(null);
    if (kind === 'azan') {
      if (trackId === 'duha_surah') {
        soundService.playDuha(onDone, onDone, draft.volumePercent);
        return;
      }
      const durationMs = draft.alertMode === 'short_tone' ? 12000 : undefined;
      soundService.playAzan(
        trackId,
        selectedKey === 'fajr',
        onDone,
        onDone,
        draft.volumePercent,
        durationMs
      );
    } else if (kind === 'pre') {
      soundService.playPrePrayerAlert(onDone, onDone, trackId, draft.volumePercent);
    } else if (kind === 'dua_after') {
      soundService.playDuaAfterAzan(onDone, onDone, draft.volumePercent);
    } else {
      soundService.playIqama(trackId, onDone, onDone, draft.volumePercent);
    }
  };

  const obligatory = isObligatoryPrayer(selectedKey);
  const offsetSign = draft.offsetMinutes > 0 ? `+${draft.offsetMinutes}` : `${draft.offsetMinutes}`;

  return (
    <div
      className="fixed inset-0 z-50 muslim-plus-canvas flex flex-col overflow-hidden select-none animate-fadeIn"
      dir="rtl"
    >
      <div className="w-full h-full max-w-2xl mx-auto flex flex-col relative">
        {/* Emerald Sanctuary Header with #00CC8A & Luxury Gold Rim */}
        <div className="islamic-emerald-header text-[#F8F5EA] px-4 pt-3 pb-2.5 border-b-2 border-[#C6A04A] shadow-sm shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                onClick={() => {
                  soundService.stopAudio();
                  onClose();
                }}
                className="w-9 h-9 rounded-full bg-[#042B1E]/75 hover:bg-[#042B1E] border border-[#DFC477]/65 flex items-center justify-center text-[#DFC477] transition-colors cursor-pointer shrink-0"
                aria-label="رجوع"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-black font-cairo text-[#DFC477] truncate">
                  مواقيت الصلاة والإعدادات المتقدمة • {PRAYER_ARABIC_NAMES[selectedKey]}
                </h2>
                <p className="text-[10px] text-[#CBEFE0]/85 font-bold truncate">
                  {user.city.name} - {user.city.country}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenLocationSettings && (
                <button
                  type="button"
                  onClick={() => {
                    soundService.stopAudio();
                    onOpenLocationSettings();
                  }}
                  className="px-2.5 py-1 rounded-full bg-[#042B1E]/80 hover:bg-[#042B1E] border border-[#C6A04A]/70 text-[#00CC8A] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                  title="تغيير المدينة أو طريقة الحساب"
                >
                  <MapPin className="w-3 h-3 text-[#DFC477]" />
                  <span>المدينة</span>
                </button>
              )}
              <Clock className="w-4 h-4 text-[#00CC8A] shrink-0" />
            </div>
          </div>

          {/* 7 Prayer Tabs with Live Times */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pt-2.5 pb-0.5">
            {ALL_PRAYER_KEYS.map((key) => {
              const isSelected = key === selectedKey;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => switchPrayerTab(key)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 border flex flex-col items-center leading-tight ${
                    isSelected
                      ? 'bg-[#00CC8A] text-[#042B1E] border-[#DFC477] shadow-[0_0_10px_rgba(0,204,138,0.4)] font-black'
                      : 'bg-[#042B1E]/75 text-[#F8F5EA] border-[#C6A04A]/45 hover:border-[#00CC8A]/70'
                  }`}
                >
                  <span>{PRAYER_ARABIC_NAMES[key]}</span>
                  <span
                    className={`text-[9.5px] font-mono tabular-nums mt-0.5 ${
                      isSelected ? 'text-[#042B1E] font-black' : 'text-[#00CC8A] font-bold'
                    }`}
                  >
                    {allPrayerTimesMap[key] || '--:--'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Status Toast */}
        {toastMsg && (
          <div className="bg-[#042B1E] text-[#00CC8A] border-b border-[#C6A04A] text-xs font-bold py-2 px-4 text-center shadow-sm shrink-0">
            {toastMsg}
          </div>
        )}

        {/* Scrollable Controls Body */}
        <div className="flex-1 overflow-y-auto p-4 pb-28 space-y-3.5">
          {/* Summary Card: Astro vs Adjusted Time */}
          <div className="moazen-widget text-[#F8F5EA] rounded-2xl p-3.5 border border-[#C6A04A] shadow-xs flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] text-[#CBEFE0]/80 block">الوقت الفلكي المحسوب</span>
              <strong className="text-lg font-extrabold font-sans tabular-nums text-[#DFC477]">
                {astroTimeStr}
              </strong>
            </div>

            <div className="moazen-widget-sub px-3 py-1 rounded-xl border border-[#C6A04A]/70 text-center">
              <span className="text-[10px] text-[#CBEFE0]/80 block">التصحيح</span>
              <strong className="text-xs font-black text-[#00CC8A] font-sans tabular-nums">
                {offsetSign} د
              </strong>
            </div>

            <div className="text-left">
              <span className="text-[11px] text-[#CBEFE0]/80 block">الوقت بعد التعديل</span>
              <strong className="text-lg font-extrabold font-sans tabular-nums text-[#00CC8A]">
                {adjustedTimeStr}
              </strong>
            </div>
          </div>

          {/* 1. Manual Minute Adjustment (-60..+60) */}
          <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/75 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-[#DFC477]">
                  تصحيح وقت {PRAYER_ARABIC_NAMES[selectedKey]} يدويًا بالدقائق
                </h4>
                <p className="text-[11px] text-[#CBEFE0]/80">
                  تقديم (+) أو تأخير (-) الوقت من -60 إلى +60 دقيقة
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setHelpDialog({
                    title: 'تصحيح وقت الصلاة يدويًا',
                    body: 'يمكنك تقديم أو تأخير موعد هذه الصلاة بالدقائق ليتطابق تمامًا مع أذان المسجد القريب منك، ويتحدث العداد التنازلي والتنبيهات فورًا.',
                  })
                }
                className="p-1.5 rounded-full bg-[#042B1E] text-[#00CC8A] border border-[#C6A04A]/50 hover:bg-[#064832] cursor-pointer"
                title="مساعدة"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setDraft((d) => ({ ...d, offsetMinutes: Math.max(-60, d.offsetMinutes - 1) }))
                }
                className="w-9 h-9 rounded-xl bg-[#042B1E] hover:bg-[#064832] text-[#00CC8A] border border-[#C6A04A]/65 font-black text-base cursor-pointer shrink-0"
              >
                -
              </button>

              <input
                type="range"
                min={-60}
                max={60}
                step={1}
                value={draft.offsetMinutes}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, offsetMinutes: Number(e.target.value) }))
                }
                className="flex-1 accent-[#00CC8A] cursor-pointer"
              />

              <button
                type="button"
                onClick={() =>
                  setDraft((d) => ({ ...d, offsetMinutes: Math.min(60, d.offsetMinutes + 1) }))
                }
                className="w-9 h-9 rounded-xl bg-[#042B1E] hover:bg-[#064832] text-[#00CC8A] border border-[#C6A04A]/65 font-black text-base cursor-pointer shrink-0"
              >
                +
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-[#F8F5EA]">
                القيمة المختارة: <span className="text-[#00CC8A] tabular-nums">{offsetSign} دقيقة</span>
              </span>
              {draft.offsetMinutes !== 0 && (
                <button
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, offsetMinutes: 0 }))}
                  className="text-[#DFC477] font-bold hover:underline cursor-pointer"
                >
                  إعادة للصفـر
                </button>
              )}
            </div>
          </div>

          {/* 2. Enable Azan at Prayer Time + Volume Slider */}
          <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/75 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-[#00CC8A] shrink-0" />
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#DFC477]">
                    تفعيل الأذان / التنبيه عند دخول الوقت
                  </h4>
                  <p className="text-[11px] text-[#CBEFE0]/80">
                    {obligatory
                      ? 'تشغيل صوت الأذان والإشعار عند دخول وقت هذه الصلاة'
                      : 'تفعيل تنبيه صوتي لطيف عند دخول هذا الوقت'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setHelpDialog({
                      title: 'تفعيل الأذان وقت الصلاة',
                      body: 'عند إيقاف هذا الخيار لن ينطلق الأذان التلقائي لهذه الصلاة فقط، بينما تستمر باقي الصلوات حسب إعداداتها الخاصة.',
                    })
                  }
                  className="p-1.5 rounded-full bg-[#042B1E] text-[#00CC8A] border border-[#C6A04A]/50 hover:bg-[#064832] cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, soundEnabled: !d.soundEnabled }))}
                  className={`w-12 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                    draft.soundEnabled ? 'bg-[#00CC8A]' : 'bg-[#042B1E] border border-[#C6A04A]/50'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full shadow-xs transition-transform ${
                      draft.soundEnabled
                        ? 'bg-[#042B1E] -translate-x-6'
                        : 'bg-[#DFC477] translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Volume Control */}
            <div className="pt-2 border-t border-[#C6A04A]/35 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#F8F5EA]">
                  مستوى صوت الأذان:{' '}
                  <strong className="text-[#00CC8A] font-sans tabular-nums">
                    {draft.volumePercent}%
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => playSoundPreview('azan_preview', 'azan', draft.azanVoice)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                    previewPlayingTag === 'azan_preview'
                      ? 'bg-[#00CC8A] text-[#042B1E] border border-[#DFC477]'
                      : 'bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/65 hover:border-[#00CC8A]'
                  }`}
                >
                  {previewPlayingTag === 'azan_preview' ? (
                    <>
                      <Square className="w-3 h-3 fill-current" />
                      <span>إيقاف</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 fill-current" />
                      <span>معاينة الصوت</span>
                    </>
                  )}
                </button>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={draft.volumePercent}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, volumePercent: Number(e.target.value) }))
                }
                className="w-full accent-[#00CC8A] cursor-pointer"
              />
            </div>

            {/* Azan Voice & Alert Mode Dropdowns */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-[#F8F5EA]">
                    صوت المؤذن لهذه الصلاة
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setHelpDialog({
                        title: 'اختيار صوت الأذان',
                        body: 'اختر صوت المؤذن الخاص بهذه الصلاة تحديدًا دون التأثير على بقية الصلوات إلا إذا اخترت تعميم الإعدادات.',
                      })
                    }
                    className="text-[#00CC8A] cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </button>
                </div>
                <select
                  value={draft.azanVoice}
                  onChange={(e) => setDraft((d) => ({ ...d, azanVoice: e.target.value }))}
                  className="w-full bg-[#042B1E] border border-[#C6A04A]/65 rounded-xl px-3 py-2 text-xs font-bold text-[#F8F5EA] focus:outline-none focus:border-[#00CC8A]"
                >
                  {AZAN_VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-[#F8F5EA]">
                    طريقة التنبيه عند الأذان
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setHelpDialog({
                        title: 'طريقة التنبيه',
                        body: 'اختر بين تشغيل الأذان كاملًا، أو تنبيه صوتي مختصر، أو اهتزاز وإشعار فقط، أو إشعار صامت.',
                      })
                    }
                    className="text-[#00CC8A] cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </button>
                </div>
                <select
                  value={draft.alertMode}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, alertMode: e.target.value as PrayerAlertMode }))
                  }
                  className="w-full bg-[#042B1E] border border-[#C6A04A]/65 rounded-xl px-3 py-2 text-xs font-bold text-[#F8F5EA] focus:outline-none focus:border-[#00CC8A]"
                >
                  {ALERT_MODE_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 3. Pre-Prayer Reminder + Minutes + Voice */}
          <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/75 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-[#DFC477] shrink-0" />
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#DFC477]">
                    التذكير الصوتي قبل الصلاة
                  </h4>
                  <p className="text-[11px] text-[#CBEFE0]/80">
                    تنبيه للاستعداد والوضوء قبل دخول الوقت بدقائق محددة
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setHelpDialog({
                      title: 'التذكير الصوتي قبل الصلاة',
                      body: 'يُصدر صوتًا تذكيريًا لطيفًا قبل دخول وقت الصلاة بعدد الدقائق الذي تحدده للاستعداد والوضوء.',
                    })
                  }
                  className="p-1.5 rounded-full bg-[#042B1E] text-[#00CC8A] border border-[#C6A04A]/50 hover:bg-[#064832] cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, preAlertEnabled: !d.preAlertEnabled }))}
                  className={`w-12 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                    draft.preAlertEnabled ? 'bg-[#00CC8A]' : 'bg-[#042B1E] border border-[#C6A04A]/50'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full shadow-xs transition-transform ${
                      draft.preAlertEnabled
                        ? 'bg-[#042B1E] -translate-x-6'
                        : 'bg-[#DFC477] translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {draft.preAlertEnabled && (
              <div className="space-y-3 pt-2 border-t border-[#C6A04A]/35">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-bold text-[#F8F5EA]">عدد الدقائق قبل الأذان:</span>
                    <strong className="text-[#00CC8A] tabular-nums">{draft.preAlertMinutes} دقيقة</strong>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={60}
                    step={1}
                    value={draft.preAlertMinutes}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, preAlertMinutes: Number(e.target.value) }))
                    }
                    className="w-full accent-[#00CC8A] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-[#F8F5EA]">
                      صوت التنبيه قبل الأذان
                    </label>
                    <button
                      type="button"
                      onClick={() => playSoundPreview('pre_preview', 'pre', draft.preAlertVoice)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                        previewPlayingTag === 'pre_preview'
                          ? 'bg-[#00CC8A] text-[#042B1E] border border-[#DFC477]'
                          : 'bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/65 hover:border-[#00CC8A]'
                      }`}
                    >
                      {previewPlayingTag === 'pre_preview' ? (
                        <>
                          <Square className="w-3 h-3 fill-current" />
                          <span>إيقاف</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 fill-current" />
                          <span>معاينة</span>
                        </>
                      )}
                    </button>
                  </div>
                  <select
                    value={draft.preAlertVoice}
                    onChange={(e) => setDraft((d) => ({ ...d, preAlertVoice: e.target.value }))}
                    className="w-full bg-[#042B1E] border border-[#C6A04A]/65 rounded-xl px-3 py-2 text-xs font-bold text-[#F8F5EA] focus:outline-none focus:border-[#00CC8A]"
                  >
                    {PRE_ALERT_VOICE_OPTIONS.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* 4. Silent During Prayer + Iqama Voice + Dua After Prayer */}
          <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/75 shadow-xs space-y-3.5">
            {/* Silent during prayer */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MoonStar className="w-4 h-4 text-[#00CC8A] shrink-0" />
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#DFC477]">
                    وضع الصامت أثناء وقت الصلاة
                  </h4>
                  <p className="text-[11px] text-[#CBEFE0]/80">
                    تهدئة التنبيهات أثناء أداء الصلاة ثم إعادة الصوت تلقائيًا
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setHelpDialog({
                      title: 'وضع الصامت أثناء الصلاة',
                      body: 'يقوم تلقائيًا بكتم رنين الهاتف لمدة 15 دقيقة بعد دخول وقت الصلاة حفاظًا على الخشوع في المسجد ثم يعيده لوضعه السابق (يعمل بصلاحية عدم الإزعاج على أندرويد).',
                    })
                  }
                  className="p-1.5 rounded-full bg-[#042B1E] text-[#00CC8A] border border-[#C6A04A]/50 hover:bg-[#064832] cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((d) => ({ ...d, silentDuringPrayer: !d.silentDuringPrayer }))
                  }
                  className={`w-12 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                    draft.silentDuringPrayer
                      ? 'bg-[#00CC8A]'
                      : 'bg-[#042B1E] border border-[#C6A04A]/50'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full shadow-xs transition-transform ${
                      draft.silentDuringPrayer
                        ? 'bg-[#042B1E] -translate-x-6'
                        : 'bg-[#DFC477] translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Iqama Voice */}
            <div className="pt-2.5 border-t border-[#C6A04A]/35">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-bold text-[#DFC477]">صوت الإقامة</label>
                  <button
                    type="button"
                    onClick={() =>
                      setHelpDialog({
                        title: 'صوت الإقامة',
                        body: 'تشغيل صوت إقامة الصلاة بعد الأذان بالمدة المحددة (15 دقيقة للصلوات و7 دقائق للمغرب)، أو اختيار «بدون إقامة» لإيقافها.',
                      })
                    }
                    className="text-[#00CC8A] cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => playSoundPreview('iqama_preview', 'iqama', draft.iqamaVoice)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                    previewPlayingTag === 'iqama_preview'
                      ? 'bg-[#00CC8A] text-[#042B1E] border border-[#DFC477]'
                      : 'bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/65 hover:border-[#00CC8A]'
                  }`}
                >
                  {previewPlayingTag === 'iqama_preview' ? (
                    <>
                      <Square className="w-3 h-3 fill-current" />
                      <span>إيقاف</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 fill-current" />
                      <span>معاينة</span>
                    </>
                  )}
                </button>
              </div>
              <select
                value={draft.iqamaVoice}
                onChange={(e) => setDraft((d) => ({ ...d, iqamaVoice: e.target.value }))}
                className="w-full bg-[#042B1E] border border-[#C6A04A]/65 rounded-xl px-3 py-2 text-xs font-bold text-[#F8F5EA] focus:outline-none focus:border-[#00CC8A]"
              >
                {IQAMA_VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Dua After Prayer */}
            <div className="pt-2.5 border-t border-[#C6A04A]/35 flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-[#DFC477]">
                  دعاء ما بعد الأذان والصلاة (الدعاء القصير)
                </h4>
                <p className="text-[11px] text-[#CBEFE0]/80">
                  تشغيل الدعاء القصير المدمج وإشعار الذكر بعد انتهاء الأذان والصلوات
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    playSoundPreview('dua_after_preview', 'dua_after', 'dua_after_azan')
                  }
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                    previewPlayingTag === 'dua_after_preview'
                      ? 'bg-[#00CC8A] text-[#042B1E] border border-[#DFC477]'
                      : 'bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/65 hover:border-[#00CC8A]'
                  }`}
                >
                  {previewPlayingTag === 'dua_after_preview' ? (
                    <>
                      <Square className="w-3 h-3 fill-current" />
                      <span>إيقاف</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 fill-current" />
                      <span>معاينة</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setHelpDialog({
                      title: 'دعاء ما بعد الأذان والصلاة',
                      body: 'يُشغّل الدعاء القصير المدمج ويُظهر إشعارًا يذكّرك بدعاء الوسيلة بعد انتهاء الأذان.',
                    })
                  }
                  className="p-1.5 rounded-full bg-[#042B1E] text-[#00CC8A] border border-[#C6A04A]/50 hover:bg-[#064832] cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      duaAfterPrayerEnabled: !d.duaAfterPrayerEnabled,
                    }))
                  }
                  className={`w-12 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                    draft.duaAfterPrayerEnabled
                      ? 'bg-[#00CC8A]'
                      : 'bg-[#042B1E] border border-[#C6A04A]/50'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full shadow-xs transition-transform ${
                      draft.duaAfterPrayerEnabled
                        ? 'bg-[#042B1E] -translate-x-6'
                        : 'bg-[#DFC477] translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* 5. «هل صليت؟» Post-Prayer Check-in Reminder (5 min after Iqama / time) */}
          <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/75 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-[#00CC8A] shrink-0" />
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#DFC477]">
                    {user.language === 'en'
                      ? 'Prayer Follow-up Reminder ("Have you prayed?")'
                      : 'تذكير متابعة الصلاة «هل صليت؟»'}
                  </h4>
                  <p className="text-[11px] text-[#CBEFE0]/80">
                    {user.language === 'en'
                      ? 'Gentle notification 5 min after Iqama (or 5 min after prayer time if Iqama is off)'
                      : 'إشعار تذكيري لطيف بعد 5 دقائق من الإقامة (أو بعد 5 دقائق من الوقت إذا لم توجد إقامة)'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setHelpDialog({
                      title: user.language === 'en' ? 'Have you prayed? Reminder' : 'تذكير «هل صليت؟»',
                      body:
                        user.language === 'en'
                          ? 'Sends one daily notification per enabled prayer 5 minutes after Iqama (or 5 minutes after the prayer time if no Iqama is set). Tapping it opens the Prayer Times page.'
                          : 'يرسل إشعارًا لطيفًا مرة واحدة يوميًا بعد 5 دقائق من وقت الإقامة (أو بعد 5 دقائق من وقت الصلاة/الضحى/الشروق إذا لم تكن هناك إقامة)، ولا يؤثر على الأذان.',
                    })
                  }
                  className="p-1.5 rounded-full bg-[#042B1E] text-[#00CC8A] border border-[#C6A04A]/50 hover:bg-[#064832] cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      didYouPrayEnabled: d.didYouPrayEnabled === false,
                    }))
                  }
                  className={`w-12 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                    draft.didYouPrayEnabled !== false
                      ? 'bg-[#00CC8A]'
                      : 'bg-[#042B1E] border border-[#C6A04A]/50'
                  }`}
                  aria-label="تفعيل تذكير هل صليت"
                >
                  <span
                    className={`block w-5 h-5 rounded-full shadow-xs transition-transform ${
                      draft.didYouPrayEnabled !== false
                        ? 'bg-[#042B1E] -translate-x-6'
                        : 'bg-[#DFC477] translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Bottom Save («حفظ التغييرات») / Back («رجوع») Bar */}
        <div className="bg-[#042B1E] border-t-2 border-[#C6A04A]/70 px-4 py-3 flex items-center gap-2.5 shadow-lg shrink-0">
          <button
            type="button"
            onClick={() => {
              soundService.stopAudio();
              setShowApplyAllConfirm(true);
            }}
            className="flex-1 bg-[#00CC8A] hover:bg-[#00B87B] text-[#042B1E] font-black text-sm py-2.5 px-4 rounded-xl border border-[#DFC477] shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4 text-[#042B1E]" />
            <span>حفظ التغييرات</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundService.stopAudio();
              onClose();
            }}
            className="moazen-widget px-5 py-2.5 text-[#F8F5EA] font-bold text-sm rounded-xl transition-colors cursor-pointer"
          >
            رجوع
          </button>
        </div>

        {/* Help Explanation Dialog */}
        {helpDialog && (
          <div className="fixed inset-0 z-50 bg-[#042B1E]/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
            <div className="moazen-widget rounded-2xl max-w-sm w-full p-5 shadow-2xl border-2 border-[#C6A04A] space-y-3 text-right">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-black font-cairo text-[#DFC477]">
                  {helpDialog.title}
                </h4>
                <button
                  onClick={() => setHelpDialog(null)}
                  className="p-1 rounded-full hover:bg-[#042B1E] text-[#00CC8A] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[#CBEFE0]/90 leading-relaxed">{helpDialog.body}</p>
              <button
                onClick={() => setHelpDialog(null)}
                className="w-full py-2 bg-[#00CC8A] hover:bg-[#00B87B] text-[#042B1E] rounded-xl text-xs font-black cursor-pointer"
              >
                فهمت
              </button>
            </div>
          </div>
        )}

        {/* Confirmation Dialog: Apply new settings to all prayers or current prayer only? */}
        {showApplyAllConfirm && (
          <div className="fixed inset-0 z-50 bg-[#042B1E]/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
            <div className="moazen-widget rounded-2xl max-w-sm w-full p-5 shadow-2xl border-2 border-[#C6A04A] space-y-4 text-right">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <h4 className="text-sm font-black font-cairo text-[#DFC477] leading-snug">
                    هل تريد تطبيق الإعدادات الجديدة على جميع الصلوات؟
                  </h4>
                  <p className="text-[11px] text-[#CBEFE0]/85 leading-relaxed">
                    إعدادات {PRAYER_ARABIC_NAMES[selectedKey]} — اختر نطاق حفظ التغييرات لاعتمادها وجدولتها مباشرة.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowApplyAllConfirm(false)}
                  className="p-1 rounded-full hover:bg-[#042B1E] text-[#00CC8A] cursor-pointer shrink-0"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onApplyToAllPrayers(draft);
                    setShowApplyAllConfirm(false);
                    if (typeof window !== 'undefined') {
                      window.dispatchEvent(
                        new CustomEvent('prayerSettingsSavedToast', {
                          detail: '✓ تم حفظ وتطبيق الإعدادات الجديدة على جميع الصلوات بنجاح',
                        })
                      );
                    }
                    onClose();
                  }}
                  className="w-full bg-[#00CC8A] hover:bg-[#00B87B] text-[#042B1E] font-black text-xs py-2.5 px-3 rounded-xl border border-[#DFC477] transition-colors cursor-pointer text-center"
                >
                  نعم، تطبيق الإعدادات على جميع الصلوات.
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSaveConfig(draft);
                    setShowApplyAllConfirm(false);
                    if (typeof window !== 'undefined') {
                      window.dispatchEvent(
                        new CustomEvent('prayerSettingsSavedToast', {
                          detail: `✓ تم حفظ التغييرات لصلاة ${PRAYER_ARABIC_NAMES[selectedKey]} فقط بنجاح`,
                        })
                      );
                    }
                    onClose();
                  }}
                  className="w-full bg-[#042B1E] hover:bg-[#064832] text-[#F8F5EA] font-bold text-xs py-2.5 px-3 rounded-xl border border-[#C6A04A] transition-colors cursor-pointer text-center"
                >
                  لا، حفظ التغييرات للصلاة الحالية فقط.
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
