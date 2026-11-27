import React, { useState, useEffect } from 'react';
import {
  User,
  Edit3,
  Award,
  Sparkles,
  BookOpen,
  ChevronRight,
  BarChart3,
  Trophy,
  Headphones,
  Moon,
  ScrollText,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { UserProfile } from '../../types';
import {
  userStatsTracker,
  PersistedUserStats,
  formatListeningDuration,
} from '../../utils/userStatsTracker';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onUpdateUserName: (name: string) => void;
  onOpenQuranReader: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdateUserName,
  onOpenQuranReader,
}) => {
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(user.name);
  const [statsPeriod, setStatsPeriod] = useState<'daily' | 'monthly' | 'total'>('daily');
  const [realStats, setRealStats] = useState<PersistedUserStats>(() =>
    userStatsTracker.getStats()
  );

  useEffect(() => {
    if (!isOpen) return;
    setNameInput(user.name);
    const unsub = userStatsTracker.subscribe((updated) => {
      setRealStats(updated);
    });
    return unsub;
  }, [isOpen, user.name]);

  if (!isOpen) return null;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (nameInput.trim()) {
      onUpdateUserName(nameInput.trim());
      setIsEditingName(false);
    }
  };

  // Period metrics (Daily, Monthly, Total) - 100% genuine tracked actions
  const dailyMetrics = userStatsTracker.getMetricsForPeriod('daily');
  const monthlyMetrics = userStatsTracker.getMetricsForPeriod('monthly');
  const totalMetrics = userStatsTracker.getMetricsForPeriod('total');
  const activeMetrics =
    statsPeriod === 'daily'
      ? dailyMetrics
      : statsPeriod === 'monthly'
      ? monthlyMetrics
      : totalMetrics;

  // Khatma completion percentage based on unique Mushaf pages read out of 604
  const uniquePagesReadCount = activeMetrics.quranPagesIds.length;
  const totalUniquePagesAllTime = totalMetrics.quranPagesIds.length;
  const khatmaPercent = Math.min(
    100,
    Number(((totalUniquePagesAllTime / 604) * 100).toFixed(1))
  );

  // Last Quran Read Position (from real tracker or user profile)
  const lastQuranPosition = realStats.lastReadQuran;
  const displayLastSurahName =
    lastQuranPosition?.surahName || user.lastReadSurahName || 'سورة الفاتحة';
  const displayLastAyah = lastQuranPosition?.ayahNumber || user.lastReadAyah || 1;
  const displayLastPage = lastQuranPosition?.pageNumber || user.lastReadPage || 1;

  // Ramadan actual recorded achievements
  const ramadanStats = userStatsTracker.computeRamadanStats(
    user.ramadanFastingTracker || {}
  );

  const completedPrayersCount = Object.values(user.prayersToday || {}).filter(Boolean).length;

  const periodLabel =
    statsPeriod === 'daily'
      ? 'إحصائيات اليوم'
      : statsPeriod === 'monthly'
      ? 'إحصائيات هذا الشهر'
      : 'الإحصائيات الإجمالية';

  return (
    <div
      className="fixed inset-0 z-50 muslim-plus-canvas flex flex-col overflow-hidden select-none animate-fadeIn"
      dir="rtl"
    >
      <div className="w-full h-full max-w-2xl mx-auto flex flex-col overflow-hidden muslim-plus-canvas relative">
        {/* Islamic Emerald Header */}
        <div className="islamic-emerald-header text-white px-4 pt-5 pb-3.5 flex items-center justify-between shadow-sm border-b-2 border-[#C6A04A] shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-[#042B1E]/75 hover:bg-[#042B1E] border border-[#00CC8A]/60 flex items-center justify-center text-[#00CC8A] transition-colors cursor-pointer"
              aria-label="رجوع"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-black font-cairo text-white">
                الملف الشخصي وقسم «إحصائياتي»
              </h2>
              <p className="text-[11px] text-[#CBEFE0]">
                سجل إنجازاتك الفعلية اليومية والشهرية والإجمالية
              </p>
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#042B1E]/75 border border-[#00CC8A]/55 flex items-center justify-center text-[#00CC8A]">
            <BarChart3 className="w-5 h-5" />
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4">
          {/* User Identity Card */}
          <div className="islamic-arch-card moazen-widget-featured rounded-2xl p-4 text-white shadow-sm border border-[#C6A04A]/75 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-[#042B1E] border-2 border-[#00CC8A] flex items-center justify-center text-[#00CC8A] shrink-0">
                <User className="w-7 h-7" />
              </div>

              <div>
                {isEditingName ? (
                  <form onSubmit={handleSaveName} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="bg-[#042B1E] border border-[#00CC8A] rounded-xl px-3 py-1.5 text-xs font-bold text-[#F8F5EA] focus:outline-none focus:border-[#DFC477]"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="bg-[#00CC8A] hover:brightness-110 text-[#042B1E] px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer"
                    >
                      حفظ
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-white">{user.name}</h3>
                    <button
                      onClick={() => setIsEditingName(true)}
                      className="p-1.5 rounded-lg bg-[#042B1E]/85 hover:bg-[#042B1E] border border-[#DFC477]/50 text-[#DFC477] cursor-pointer"
                      title="تعديل الاسم"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <p className="text-xs text-[#DFC477] mt-0.5 font-amiri font-bold">
                  {`﴿وَمَا تَوْفِيقِي إِلَّا بِاللَّهِ﴾`} • مدينة {user.city.name}
                </p>
              </div>
            </div>

            <div className="bg-[#042B1E]/90 border border-[#00CC8A]/60 px-3 py-2 rounded-xl text-center shrink-0">
              <span className="text-[10px] font-bold text-[#CBEFE0] block">صلوات اليوم</span>
              <strong className="text-sm font-black font-mono text-[#00CC8A] tabular-nums">
                {completedPrayersCount} / 5
              </strong>
            </div>
          </div>

          {/* =========================================================
              MY STATISTICS SECTION («إحصائياتي»)
          ========================================================= */}
          <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/65 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-[#C6A04A]/35">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#042B1E] text-[#00CC8A] border border-[#00CC8A]/50 flex items-center justify-center">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#DFC477] font-cairo">
                    قسم «إحصائياتي» — الإنجازات الفعلية
                  </h3>
                  <span className="text-[10px] text-[#CBEFE0]/80 block">
                    تُحتسب الإنجازات الفعلية فقط تلقائياً دون تكرار وتُحفظ دائماً على جهازك
                  </span>
                </div>
              </div>

              {/* Period Switcher: Daily | Monthly | Total */}
              <div className="bg-[#042B1E] grid grid-cols-3 gap-1 p-1 rounded-xl border border-[#C6A04A]/50">
                {[
                  { id: 'daily' as const, label: 'اليومية' },
                  { id: 'monthly' as const, label: 'الشهرية' },
                  { id: 'total' as const, label: 'الإجمالية' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatsPeriod(tab.id)}
                    className={`py-1.5 px-3 rounded-lg text-xs font-black transition-all cursor-pointer ${
                      statsPeriod === tab.id
                        ? 'bg-[#00CC8A] text-[#042B1E] shadow-2xs'
                        : 'text-[#CBEFE0] hover:text-[#00CC8A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 1. التسبيح (Tasbih: Daily, Monthly & Total) */}
            <div className="moazen-widget-sub rounded-2xl p-3.5 border border-[#C6A04A]/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#DFC477]" />
                  <h4 className="text-xs sm:text-sm font-black text-[#F8F5EA]">
                    1. التسبيح والذكر
                  </h4>
                </div>
                <span className="text-[10px] font-bold text-[#00CC8A] bg-[#042B1E] px-2.5 py-0.5 rounded-full border border-[#00CC8A]/40">
                  {periodLabel}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[10px] text-[#CBEFE0]/80 block">تسبيحات اليوم</span>
                  <strong className="text-base font-black font-mono text-[#00CC8A] tabular-nums">
                    {dailyMetrics.tasbihCount.toLocaleString('en-US')}
                  </strong>
                </div>
                <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[10px] text-[#CBEFE0]/80 block">تسبيحات الشهر</span>
                  <strong className="text-base font-black font-mono text-[#DFC477] tabular-nums">
                    {monthlyMetrics.tasbihCount.toLocaleString('en-US')}
                  </strong>
                </div>
                <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[10px] text-[#CBEFE0]/80 block">الإجمالي الكلي</span>
                  <strong className="text-base font-black font-mono text-[#F8F5EA] tabular-nums">
                    {totalMetrics.tasbihCount.toLocaleString('en-US')}
                  </strong>
                </div>
              </div>
            </div>

            {/* 2. القرآن الكريم (Surahs, Ayahs, Khatma %, Last Read Position) */}
            <div className="moazen-widget-sub rounded-2xl p-3.5 border border-[#C6A04A]/50 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#00CC8A]" />
                  <h4 className="text-xs sm:text-sm font-black text-[#F8F5EA]">
                    2. القرآن الكريم والختمة
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={onOpenQuranReader}
                  className="text-[11px] bg-[#00CC8A] hover:brightness-110 text-[#042B1E] px-3 py-1 rounded-xl font-black cursor-pointer transition-all"
                >
                  متابعة القراءة
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[10px] text-[#CBEFE0]/80 block">السور المقروءة</span>
                  <strong className="text-base font-black font-mono text-[#00CC8A] tabular-nums">
                    {activeMetrics.quranSurahsIds.length}
                  </strong>
                  <span className="text-[9px] text-[#CBEFE0]/70 block">من 114 سورة</span>
                </div>

                <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[10px] text-[#CBEFE0]/80 block">الآيات المقروءة</span>
                  <strong className="text-base font-black font-mono text-[#DFC477] tabular-nums">
                    {activeMetrics.quranAyahsCount.toLocaleString('en-US')}
                  </strong>
                  <span className="text-[9px] text-[#CBEFE0]/70 block">
                    {uniquePagesReadCount} صفحة
                  </span>
                </div>

                <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[10px] text-[#CBEFE0]/80 block">نسبة إتمام الختمة</span>
                  <strong className="text-base font-black font-mono text-[#00CC8A] tabular-nums">
                    {khatmaPercent}%
                  </strong>
                  <span className="text-[9px] text-[#CBEFE0]/70 block">
                    {totalUniquePagesAllTime} / 604 ص
                  </span>
                </div>
              </div>

              {/* Khatma Progress Bar */}
              <div className="space-y-1">
                <div className="w-full h-2 bg-[#042B1E] border border-[#C6A04A]/35 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#00CC8A] to-[#DFC477] transition-all duration-300"
                    style={{ width: `${Math.max(0, Math.min(100, khatmaPercent))}%` }}
                  />
                </div>
                <div className="bg-[#042B1E] flex items-center justify-between text-[11px] px-3 py-2 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[#CBEFE0] font-bold">آخر موضع وصلت إليه:</span>
                  <span className="font-black text-[#00CC8A]">
                    {displayLastSurahName} • صفحة {displayLastPage} (الآية {displayLastAyah})
                  </span>
                </div>
              </div>
            </div>

            {/* 3. الأحاديث النبوية & 4. السنن والأذكار */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* 3. الأحاديث */}
              <div className="moazen-widget-sub rounded-2xl p-3.5 border border-[#C6A04A]/50 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ScrollText className="w-4 h-4 text-[#DFC477]" />
                    <h4 className="text-xs sm:text-sm font-black text-[#F8F5EA]">
                      3. الأحاديث النبوية
                    </h4>
                  </div>
                  <span className="text-[10px] text-[#CBEFE0]/75">{periodLabel}</span>
                </div>

                <div className="bg-[#042B1E] p-3 rounded-xl border border-[#C6A04A]/45 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-[#F8F5EA] block">
                      عدد الأحاديث المقروءة
                    </span>
                    <span className="text-[10px] text-[#CBEFE0]/75">
                      أحاديث نبوية أتممت قراءتها وتدبرها
                    </span>
                  </div>
                  <strong className="text-xl font-black font-mono text-[#00CC8A] tabular-nums">
                    {activeMetrics.hadithReadIds.length}
                  </strong>
                </div>
              </div>

              {/* 4. السنن والأذكار */}
              <div className="moazen-widget-sub rounded-2xl p-3.5 border border-[#C6A04A]/50 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#00CC8A]" />
                    <h4 className="text-xs sm:text-sm font-black text-[#F8F5EA]">
                      4. السنن والأذكار
                    </h4>
                  </div>
                  <span className="text-[10px] text-[#CBEFE0]/75">{periodLabel}</span>
                </div>

                <div className="bg-[#042B1E] p-3 rounded-xl border border-[#C6A04A]/45 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-[#F8F5EA] block">
                      الأذكار والسنن المنجزة
                    </span>
                    <span className="text-[10px] text-[#CBEFE0]/75">
                      أذكار: {activeMetrics.azkarCompletedIds.length} • سنن ورقية:{' '}
                      {activeMetrics.sunanCompletedIds.length}
                    </span>
                  </div>
                  <strong className="text-xl font-black font-mono text-[#00CC8A] tabular-nums">
                    {activeMetrics.azkarCompletedIds.length +
                      activeMetrics.sunanCompletedIds.length}
                  </strong>
                </div>
              </div>
            </div>

            {/* 5. المسابقات (Participations, Correct Answers, Points) */}
            <div className="moazen-widget-sub rounded-2xl p-3.5 border border-[#C6A04A]/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#DFC477]" />
                  <h4 className="text-xs sm:text-sm font-black text-[#F8F5EA]">
                    5. المسابقات الإسلامية
                  </h4>
                </div>
                <span className="text-[10px] text-[#CBEFE0]/75">{periodLabel}</span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[10px] text-[#CBEFE0]/80 block">عدد المشاركات</span>
                  <strong className="text-base font-black font-mono text-[#F8F5EA] tabular-nums">
                    {activeMetrics.quizParticipations}
                  </strong>
                </div>
                <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[10px] text-[#CBEFE0]/80 block">الإجابات الصحيحة</span>
                  <strong className="text-base font-black font-mono text-[#00CC8A] tabular-nums">
                    {activeMetrics.quizCorrectQuestionIds.length}
                  </strong>
                </div>
                <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[10px] text-[#CBEFE0]/80 block">النقاط المكتسبة</span>
                  <strong className="text-base font-black font-mono text-[#DFC477] tabular-nums">
                    {activeMetrics.quizPoints}
                  </strong>
                </div>
              </div>
            </div>

            {/* 6. رمضان (Worship & Achievements recorded during the month) */}
            <div className="moazen-widget-sub rounded-2xl p-3.5 border border-[#C6A04A]/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Moon className="w-4 h-4 text-[#DFC477]" />
                  <h4 className="text-xs sm:text-sm font-black text-[#F8F5EA]">
                    6. رمضان — إحصائيات العبادات والإنجازات
                  </h4>
                </div>
                <span className="text-[10px] font-bold text-[#DFC477] bg-[#042B1E] px-2.5 py-0.5 rounded-full border border-[#C6A04A]/55">
                  إجمالي العبادات المسجلة: {ramadanStats.totalDeedsCompleted}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5 text-center">
                <div className="bg-[#042B1E] p-2 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[9px] text-[#CBEFE0]/80 block">الصيام</span>
                  <strong className="text-xs font-black font-mono text-[#00CC8A] tabular-nums">
                    {ramadanStats.fastedDays}/30
                  </strong>
                </div>
                <div className="bg-[#042B1E] p-2 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[9px] text-[#CBEFE0]/80 block">الجماعة</span>
                  <strong className="text-xs font-black font-mono text-[#DFC477] tabular-nums">
                    {ramadanStats.congregationDays}/30
                  </strong>
                </div>
                <div className="bg-[#042B1E] p-2 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[9px] text-[#CBEFE0]/80 block">التراويح</span>
                  <strong className="text-xs font-black font-mono text-[#F8F5EA] tabular-nums">
                    {ramadanStats.taraweehDays}/30
                  </strong>
                </div>
                <div className="bg-[#042B1E] p-2 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[9px] text-[#CBEFE0]/80 block">الورد القرآني</span>
                  <strong className="text-xs font-black font-mono text-[#00CC8A] tabular-nums">
                    {ramadanStats.quranDays}/30
                  </strong>
                </div>
                <div className="bg-[#042B1E] p-2 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[9px] text-[#CBEFE0]/80 block">الصدقة</span>
                  <strong className="text-xs font-black font-mono text-[#DFC477] tabular-nums">
                    {ramadanStats.charityDays}/30
                  </strong>
                </div>
              </div>
            </div>

            {/* 7. الاستماع للتلاوات (Listening time, Surahs count, Recitations count) */}
            <div className="moazen-widget-sub rounded-2xl p-3.5 border border-[#C6A04A]/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Headphones className="w-4 h-4 text-[#00CC8A]" />
                  <h4 className="text-xs sm:text-sm font-black text-[#F8F5EA]">
                    7. الاستماع للتلاوات القرآنية
                  </h4>
                </div>
                <span className="text-[10px] text-[#CBEFE0]/75">{periodLabel}</span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[10px] text-[#CBEFE0]/80 block">وقت الاستماع</span>
                  <strong className="text-xs sm:text-sm font-black text-[#00CC8A] block mt-0.5 tabular-nums">
                    {formatListeningDuration(activeMetrics.recitationListeningSeconds)}
                  </strong>
                </div>
                <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[10px] text-[#CBEFE0]/80 block">عدد السور المستمع إليها</span>
                  <strong className="text-base font-black font-mono text-[#DFC477] tabular-nums">
                    {activeMetrics.recitationSurahsIds.length}
                  </strong>
                </div>
                <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[10px] text-[#CBEFE0]/80 block">عدد التلاوات المشغلة</span>
                  <strong className="text-base font-black font-mono text-[#F8F5EA] tabular-nums">
                    {activeMetrics.recitationTracksKeys.length}
                  </strong>
                </div>
              </div>
            </div>

            {/* 8. معلم القرآن الذكي «شيخي» */}
            <div className="moazen-widget-sub rounded-2xl p-3.5 border border-[#C6A04A]/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#DFC477]" />
                  <h4 className="text-xs sm:text-sm font-black text-[#F8F5EA]">
                    8. الحفظ والتسميع مع «شيخي»
                  </h4>
                </div>
                <span className="text-[10px] text-[#CBEFE0]/75">{periodLabel}</span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[10px] text-[#CBEFE0]/80 block">آيات متقنة</span>
                  <strong className="text-base font-black font-mono text-[#00CC8A] tabular-nums">
                    {(activeMetrics.sheikhMemorizedKeys || []).length}
                  </strong>
                </div>
                <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[10px] text-[#CBEFE0]/80 block">جلسات التسميع</span>
                  <strong className="text-base font-black font-mono text-[#DFC477] tabular-nums">
                    {activeMetrics.sheikhSessionsCount || 0}
                  </strong>
                </div>
                <div className="bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45">
                  <span className="text-[10px] text-[#CBEFE0]/80 block">كلمات مضبوطة</span>
                  <strong className="text-base font-black font-mono text-[#F8F5EA] tabular-nums">
                    {activeMetrics.sheikhCorrectWordsCount || 0}
                  </strong>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] text-[#CBEFE0]/80 pt-1">
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#00CC8A]" />
                <span>محفوظة تلقائياً على الهاتف</span>
              </span>
              <span>تُحدّث الأرقام تلقائياً فور استخدام أقسام التطبيق</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
