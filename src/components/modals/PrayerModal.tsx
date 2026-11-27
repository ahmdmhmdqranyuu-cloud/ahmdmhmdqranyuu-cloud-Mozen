import React, { useState, useEffect } from 'react';
import {
  X,
  Volume2,
  CheckCircle,
  VolumeX,
  Moon,
  Sun,
  Clock,
  ChevronRight,
  BellRing,
  Play,
  Square,
  SlidersHorizontal,
} from 'lucide-react';
import { CityLocation, PrayerKey, UserProfile } from '../../types';
import {
  calculatePrayerTimes,
  calculateNightThirds,
  getNextPrayerInfo,
  getActiveIqamaCountdown,
  DEFAULT_IQAMA_MINUTES,
  formatIqamaTime,
  ActiveIqamaCountdown,
  CALCULATION_METHODS,
  ASR_METHODS,
} from '../../utils/prayerTimes';
import { hasUserConfirmedLocation } from '../../data/worldCitiesData';
import { soundService, AZAN_VOICES, IQAMA_VOICES } from '../../utils/audioPlayer';

interface PrayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  city: CityLocation;
  user: UserProfile;
  onTogglePrayerToday: (prayer: PrayerKey) => void;
  onUpdateIqamaVoice?: (voice: string) => void;
  onUpdateCalculationMethod?: (methodId: string) => void;
  onOpenLocationSettings?: () => void;
  onOpenPrayerSettings?: (prayerKey: PrayerKey) => void;
}

const QADA_STORAGE_KEY = 'moazen_qada_counts_v1';

export const PrayerModal: React.FC<PrayerModalProps> = ({
  isOpen,
  onClose,
  city,
  user,
  onTogglePrayerToday,
  onUpdateIqamaVoice,
  onUpdateCalculationMethod,
  onOpenLocationSettings,
  onOpenPrayerSettings,
}) => {
  const [playingVoice, setPlayingVoice] = useState<string | null>(null);
  const [playingIqamaVoice, setPlayingIqamaVoice] = useState<string | null>(null);
  const [activeIqama, setActiveIqama] = useState<ActiveIqamaCountdown | null>(null);
  const [qadaCounts, setQadaCounts] = useState<Partial<Record<PrayerKey, number>>>(() => {
    try {
      const saved = localStorage.getItem(QADA_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      fajr: 0,
      sunrise: 0,
      duha: 0,
      dhuhr: 0,
      asr: 0,
      maghrib: 0,
      isha: 0,
    };
  });

  const iqamaIntervals = user.iqamaIntervals || DEFAULT_IQAMA_MINUTES;

  useEffect(() => {
    if (!isOpen) return;
    const updateCountdown = () => {
      const now = new Date();
      const calculated = calculatePrayerTimes(
        city,
        now,
        user.calculationMethod || 'egypt',
        user.asrJuristicMethod || 'standard',
        user.manualPrayerAdjustments || {},
        user.dstMode
      );
      const countdown = getActiveIqamaCountdown(calculated, iqamaIntervals, now);
      setActiveIqama(countdown);
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [isOpen, city, iqamaIntervals, user.calculationMethod, user.asrJuristicMethod, user.manualPrayerAdjustments, user.dstMode]);

  if (!isOpen) return null;

  const prayers = calculatePrayerTimes(
    city,
    new Date(),
    user.calculationMethod || 'egypt',
    user.asrJuristicMethod || 'standard',
    user.manualPrayerAdjustments || {},
    user.dstMode
  );
  const nextInfo = getNextPrayerInfo(prayers);
  const activeMethodObj =
    CALCULATION_METHODS.find((m) => m.id === (user.calculationMethod || 'egypt')) ||
    CALCULATION_METHODS[0];
  const activeAsrObj =
    ASR_METHODS.find((a) => a.id === (user.asrJuristicMethod || 'standard')) ||
    ASR_METHODS[0];
  const isConfirmedLocation = hasUserConfirmedLocation();

  const handlePlayVoice = (voiceId: string) => {
    setPlayingIqamaVoice(null);
    if (playingVoice === voiceId) {
      soundService.stopAudio();
      setPlayingVoice(null);
    } else {
      const vol = user.appSounds?.regularAzan?.volumePercent ?? 100;
      setPlayingVoice(voiceId);
      soundService.playAzan(voiceId, false, () => setPlayingVoice(null), undefined, vol);
    }
  };

  const handlePlayIqamaOption = (iqamaId: string) => {
    setPlayingVoice(null);
    if (playingIqamaVoice === iqamaId) {
      soundService.stopAudio();
      setPlayingIqamaVoice(null);
    } else {
      const vol = user.appSounds?.otherAlerts?.volumePercent ?? 90;
      setPlayingIqamaVoice(iqamaId);
      soundService.playIqama(iqamaId, () => setPlayingIqamaVoice(null), undefined, vol);
    }
  };

  const handleUpdateQada = (key: PrayerKey, delta: number) => {
    setQadaCounts((prev) => {
      const updated = {
        ...prev,
        [key]: Math.max(0, (prev[key] || 0) + delta),
      };
      try {
        localStorage.setItem(QADA_STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const nightThirds = calculateNightThirds(
    city,
    new Date(),
    user.calculationMethod || 'egypt',
    user.asrJuristicMethod || 'standard',
    user.manualPrayerAdjustments || {},
    user.dstMode
  );
  const midnightTimeStr = nightThirds.midnightFormatted;
  const lastThirdStr = nightThirds.lastThirdStartFormatted;

  return (
    <div className="fixed inset-0 z-50 muslim-plus-canvas flex flex-col overflow-hidden select-none animate-fadeIn">
      <div className="w-full h-full max-w-2xl mx-auto flex flex-col overflow-hidden relative">
        {/* Emerald Mosque Sanctuary Header with Luxury Gold Rim */}
        <div className="islamic-emerald-header text-white px-4 pt-5 pb-3.5 flex items-center justify-between shadow-sm border-b-2 border-[#C6A04A] shrink-0" dir="rtl">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                soundService.stopAudio();
                onClose();
              }}
              className="w-11 h-11 rounded-full bg-[#042B1E]/75 hover:bg-[#042B1E] border border-[#00CC8A]/60 flex items-center justify-center text-[#00CC8A] transition-colors cursor-pointer"
              aria-label="رجوع"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-bold font-cairo text-white">مواقيت الصلاة والأذان والإقامة</h2>
              <p className="text-[11px] text-[#CBEFE0]">
                {city.name} - {city.country} • {activeMethodObj.name.split('(')[0].trim()}
              </p>
            </div>
          </div>
          <Clock className="w-5 h-5 text-[#00CC8A]" />
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 pb-24 space-y-4">
          {/* Default Location Transparency Alert if user hasn't confirmed or detected location yet */}
          {!isConfirmedLocation && (
            <div
              onClick={onOpenLocationSettings}
              className="moazen-widget border-2 border-[#C6A04A] rounded-2xl p-3 text-right flex items-center justify-between gap-2 cursor-pointer"
              dir="rtl"
            >
              <div>
                <span className="text-xs font-black text-[#DFC477] block">
                  تنبيه شفافية الموقع: يتم عرض مواقيت الموقع الافتراضي ({city.name})
                </span>
                <span className="text-[11px] text-[#CBEFE0]/80 block mt-0.5">
                  اضغط هنا لتحديد موقعك الفعلي عبر GPS أو اختيار محافظتك ومدينتك أو قريتك يدويًا دون إنترنت.
                </span>
              </div>
              <span className="text-[11px] font-black bg-[#00CC8A] text-[#042B1E] border border-[#DFC477] px-3 py-1.5 rounded-xl shrink-0">
                تحديد الموقع
              </span>
            </div>
          )}

          {/* Top City & Countdown Summary Card with Luxury Gold Frame */}
          <div className="moazen-widget moazen-widget-featured relative rounded-2xl p-5 text-[#F8F5EA] text-center overflow-hidden">
            <div className="relative z-10">
              <span className="inline-block text-xs bg-[#042B1E] text-[#DFC477] font-bold px-3 py-1 rounded-full mb-2 border border-[#C6A04A]/65">
                {city.name} - {city.country} ({city.latitude.toFixed(2)}°N, {city.longitude.toFixed(2)}°E)
              </span>
              <h3 className="text-2xl font-bold font-cairo text-[#DFC477] my-1">
                صلاة {nextInfo.nextPrayer.name}
              </h3>
              <p className="text-3xl font-extrabold font-sans tracking-tight text-[#00CC8A] tabular-nums">
                بعد {nextInfo.countdownStr}
              </p>
              <span className="text-xs text-[#CBEFE0] font-bold block mt-1.5">
                موعد الأذان: {nextInfo.nextPrayer.time}
              </span>
              <span className="text-[10.5px] text-[#DFC477]/90 font-bold block mt-1">
                طريقة الحساب: {activeMethodObj.name} • {activeAsrObj.id === 'hanafi' ? 'المذهب الحنفي' : 'المذهب الشافعي (الجمهور)'}
              </span>

              {onUpdateCalculationMethod && (
                <div className="mt-3 pt-2.5 border-t border-[#C6A04A]/40 text-right" dir="rtl">
                  <label className="text-[10.5px] font-black text-[#DFC477] block mb-1">
                    الهيئة الفلكية المعتمدة (يُحفظ اختيارك يدويًا دون تغيير تلقائي):
                  </label>
                  <select
                    value={user.calculationMethod || 'egypt'}
                    onChange={(e) => onUpdateCalculationMethod(e.target.value)}
                    className="w-full p-2 rounded-xl bg-[#042B1E] border border-[#C6A04A] text-xs font-bold text-[#F8F5EA] focus:outline-none focus:border-[#00CC8A]"
                  >
                    {CALCULATION_METHODS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Active Live Iqama Countdown Card */}
          {activeIqama && (
            <div className="islamic-emerald-header rounded-2xl p-4 text-white shadow-xl border-2 border-[#00CC8A] text-center animate-pulse">
              <div className="flex items-center justify-center gap-1.5 text-xs font-black text-[#DFC477]">
                <BellRing className="w-4 h-4 text-[#00CC8A]" />
                <span>حان وقت الأذان • جارٍ العد التنازلي لإقامة صلاة {activeIqama.prayerName}</span>
              </div>
              <div className="my-2 text-3xl font-black font-sans tracking-tight text-[#00CC8A] tabular-nums">
                {activeIqama.countdownStr}
              </div>
              <p className="text-[11px] text-[#CBEFE0]">
                أذان: {activeIqama.azanTimeStr} • موعد الإقامة: {activeIqama.iqamaTimeStr}
              </p>
              <button
                onClick={() => handlePlayIqamaOption(user.iqamaVoice || 'iqama_1')}
                className="mt-2.5 inline-flex items-center gap-1.5 bg-[#00CC8A] hover:brightness-110 text-[#042B1E] font-black text-xs px-3.5 py-1.5 rounded-full shadow-sm cursor-pointer transition-transform active:scale-95"
              >
                {playingIqamaVoice ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{playingIqamaVoice ? 'إيقاف صوت الإقامة' : 'تشغيل صوت الإقامة الآن'}</span>
              </button>
            </div>
          )}

          {/* Daily Schedule List */}
          <div className="moazen-widget rounded-2xl p-4 border-2 border-[#C6A04A]/85 space-y-2.5">
            <div className="flex items-center justify-between pb-2 border-b border-[#C6A04A]/40">
              <div>
                <h4 className="text-xs font-bold text-[#DFC477]">جدول صلوات اليوم ومواعيد الإقامة</h4>
                <p className="text-[10px] text-[#CBEFE0]/80">
                  إقامة الفجر والظهر والعصر والعشاء بعد 15 دقيقة • المغرب بعد 7 دقائق
                </p>
              </div>
              <span className="text-[10px] text-[#00CC8A] font-bold">
                حدّد الصلوات المكتملة
              </span>
            </div>

            {prayers.map((prayer) => {
              const isChecked = user.prayersToday?.[prayer.key] || false;
              const isUpcoming = prayer.key === nextInfo.nextPrayer.key;
              const isIqamaActive = activeIqama?.prayerKey === prayer.key;
              const intervalMins =
                prayer.key === 'maghrib'
                  ? 7
                  : prayer.key === 'sunrise' || prayer.key === 'duha'
                  ? 0
                  : 15;
              const iqamaStr =
                intervalMins > 0 ? formatIqamaTime(prayer.timestamp, intervalMins) : null;

              return (
                <div
                  key={prayer.key}
                  onClick={() => onOpenPrayerSettings?.(prayer.key)}
                  className={`relative overflow-hidden flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${
                    isIqamaActive
                      ? 'bg-[#042B1E] border-2 border-[#DFC477] ring-1 ring-[#00CC8A]'
                      : isUpcoming
                      ? 'bg-[#00CC8A]/15 border-2 border-[#00CC8A] shadow-xs'
                      : 'moazen-widget-sub border-[#C6A04A]/50 hover:border-[#00CC8A]'
                  }`}
                >
                  <div className="relative z-10 flex items-center gap-3">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePrayerToday(prayer.key);
                      }}
                      className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                        isChecked
                          ? 'bg-[#00CC8A] text-[#042B1E] border border-[#DFC477]'
                          : 'border border-[#C6A04A]/75 bg-[#042B1E] hover:border-[#00CC8A]'
                      }`}
                    >
                      {isChecked && <CheckCircle className="w-4 h-4 text-[#042B1E]" />}
                    </button>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-[#F8F5EA] block">
                          {prayer.key === 'sunrise' ? 'الشروق' : `صلاة ${prayer.name}`}
                        </span>
                        {isIqamaActive && (
                          <span className="text-[9px] font-black bg-[#DFC477] text-[#042B1E] px-1.5 py-0.5 rounded-md animate-pulse">
                            عد تنازلي للإقامة
                          </span>
                        )}
                        {isUpcoming && !isIqamaActive && (
                          <span className="text-[10px] text-[#00CC8A] font-black">
                            الصلاة القادمة
                          </span>
                        )}
                      </div>
                      {iqamaStr && (
                        <span className="text-[10px] text-[#CBEFE0]/80 block mt-0.5 font-medium">
                          الإقامة: <strong className="text-[#DFC477] font-sans">{iqamaStr}</strong> (بعد {intervalMins} دقيقة)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="relative z-10 flex items-center gap-2.5 text-left">
                    <div>
                      <span className="text-sm font-extrabold font-sans text-[#00CC8A] block tabular-nums">
                        {prayer.time}
                      </span>
                      <span className="text-[9px] text-[#CBEFE0]/70 block font-medium">
                        {prayer.key === 'sunrise' || prayer.key === 'duha' ? 'التوقيت' : 'الأذان'}
                      </span>
                    </div>
                    {onOpenPrayerSettings && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenPrayerSettings(prayer.key);
                        }}
                        className="p-1.5 rounded-lg bg-[#042B1E] hover:bg-[#00CC8A] text-[#00CC8A] hover:text-[#042B1E] border border-[#C6A04A]/55 transition-colors cursor-pointer"
                        title={`إعدادات ${prayer.name}`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Iqama Audio & Files Integration Section */}
          <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/70 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-[#00CC8A]" />
                <h4 className="text-xs font-bold text-[#DFC477]">
                  اختيار ومعاينة صوت الإقامة المفضل:
                </h4>
              </div>
              <span className="text-[10px] bg-[#042B1E] text-[#00CC8A] border border-[#00CC8A]/35 px-2 py-0.5 rounded-full font-bold">
                مفعّل تلقائياً
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {IQAMA_VOICES.map((iq) => {
                const isSelected = (user.iqamaVoice || 'iqama_1') === iq.id;
                const isPlaying = playingIqamaVoice === iq.id;
                return (
                  <div
                    key={iq.id}
                    onClick={() => onUpdateIqamaVoice && onUpdateIqamaVoice(iq.id)}
                    className={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#00CC8A] border-[#DFC477] font-black text-[#042B1E]'
                        : 'bg-[#042B1E] border-[#C6A04A]/45 text-[#F8F5EA] hover:border-[#00CC8A]'
                    }`}
                  >
                    <div>
                      <span className="block font-bold">{iq.name}</span>
                      <span
                        className={`text-[10px] block ${
                          isSelected ? 'text-[#042B1E]/80' : 'text-[#CBEFE0]/75'
                        }`}
                      >
                        {iq.muezzin}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePlayIqamaOption(iq.id);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                        isPlaying
                          ? 'bg-[#DFC477] text-[#042B1E] border border-[#042B1E]'
                          : 'bg-[#064832] border border-[#C6A04A]/65 text-[#DFC477] hover:bg-[#075B40]'
                      }`}
                    >
                      {isPlaying ? (
                        <>
                          <Square className="w-3.5 h-3.5 fill-current" />
                          <span className="text-[10px]">إيقاف</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span className="text-[10px]">معاينة</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Qiyam & Tahajjud Timings */}
          <div className="moazen-widget rounded-2xl p-3 border border-[#C6A04A]/70 flex items-center justify-around text-center text-xs">
            <div>
              <Moon className="w-4 h-4 mx-auto text-[#00CC8A] mb-1" />
              <span className="text-[#CBEFE0]/85 font-medium block">منتصف الليل الشرعي</span>
              <strong className="text-[#DFC477] font-sans text-sm tabular-nums">{midnightTimeStr}</strong>
            </div>
            <div className="h-8 w-px bg-[#C6A04A]/45" />
            <div>
              <Sun className="w-4 h-4 mx-auto text-[#DFC477] mb-1" />
              <span className="text-[#CBEFE0]/85 font-medium block">الثلث الأخير (قيام الليل)</span>
              <strong className="text-[#00CC8A] font-sans text-sm tabular-nums">{lastThirdStr}</strong>
            </div>
          </div>

          {/* Adhan Voices Preview */}
          <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/65 shadow-xs">
            <h4 className="text-xs font-bold text-[#DFC477] mb-2">
              الاستماع إلى الأذان بأصوات مختلفة:
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
              {AZAN_VOICES.map((v) => {
                const isPlaying = playingVoice === v.id;
                return (
                  <button
                    key={v.id}
                    onClick={() => handlePlayVoice(v.id)}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                      isPlaying
                        ? 'bg-[#00CC8A] text-[#042B1E] border-[#DFC477] shadow-sm'
                        : 'bg-[#042B1E] border-[#C6A04A]/45 text-[#F8F5EA] hover:border-[#00CC8A]'
                    }`}
                  >
                    <div className="text-right flex-1 min-w-0 mr-2">
                      <span className="truncate block font-bold">{v.name}</span>
                      <span
                        className={`text-[10px] block truncate ${
                          isPlaying ? 'text-[#042B1E]/80' : 'text-[#CBEFE0]/70'
                        }`}
                      >
                        {v.muezzin}
                      </span>
                    </div>
                    {isPlaying ? (
                      <VolumeX className="w-4 h-4 text-[#042B1E] shrink-0" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-[#00CC8A] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Qada' Tracker */}
          <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/65 shadow-xs">
            <h4 className="text-xs font-bold text-[#DFC477] mb-2">
              سجل قضاء الصلوات الفائتة (محفوظ محليًا):
            </h4>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as PrayerKey[]).map((key) => {
                const name = prayers.find((p) => p.key === key)?.name || key;
                const count = qadaCounts[key] || 0;
                return (
                  <div key={key} className="moazen-widget-sub p-2 rounded-xl border border-[#C6A04A]/50">
                    <span className="font-bold text-[#F8F5EA] block mb-1">{name}</span>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => handleUpdateQada(key, -1)}
                        className="w-6 h-6 rounded-full bg-[#042B1E] hover:bg-[#00CC8A] text-[#DFC477] hover:text-[#042B1E] border border-[#C6A04A]/45 font-bold cursor-pointer transition-colors"
                      >
                        -
                      </button>
                      <span className="font-bold font-sans text-sm text-[#00CC8A] tabular-nums">{count}</span>
                      <button
                        onClick={() => handleUpdateQada(key, 1)}
                        className="w-6 h-6 rounded-full bg-[#042B1E] hover:bg-[#00CC8A] text-[#DFC477] hover:text-[#042B1E] border border-[#C6A04A]/45 font-bold cursor-pointer transition-colors"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
