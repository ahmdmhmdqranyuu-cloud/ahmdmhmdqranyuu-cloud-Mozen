import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  X,
  RotateCcw,
  Volume2,
  VolumeX,
  Sparkles,
  CheckCircle2,
  Menu,
  Share2,
  Copy,
  Check,
  ChevronLeft,
  Image as ImageIcon
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { AZKAR_LIST, TASBIH_PHRASES } from '../../data/azkarData';
import { AzkarItem, AzkarCategoryKey } from '../../types';
import { soundService } from '../../utils/audioPlayer';
import { shareIslamicText, shareOrDownloadAsImageCard } from '../../utils/shareContent';
import { userStatsTracker } from '../../utils/userStatsTracker';

interface AzkarModalProps {
  isOpen: boolean;
  onClose: () => void;
  onIncrementTotalTasbih: (amount: number) => void;
  azkarSoundConfig?: { enabled: boolean; volumePercent: number };
}

const AZKAR_PROGRESS_KEY = 'moazen_azkar_progress_v3';

export const AzkarModal: React.FC<AzkarModalProps> = ({
  isOpen,
  onClose,
  onIncrementTotalTasbih,
  azkarSoundConfig,
}) => {
  const [viewMode, setViewMode] = useState<'index' | 'detail'>('index');
  const [activeTab, setActiveTab] = useState<'azkar' | 'tasbih'>('azkar');
  const [azkarCategory, setAzkarCategory] = useState<AzkarCategoryKey>('sabah');
  const [isIndexOpen, setIsIndexOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [azkarItems, setAzkarItems] = useState<AzkarItem[]>(() => {
    try {
      const saved = localStorage.getItem(AZKAR_PROGRESS_KEY);
      if (saved) {
        const countsMap: Record<string, number> = JSON.parse(saved);
        return AZKAR_LIST.map((item) => ({
          ...item,
          currentCount: countsMap[item.id] ?? 0,
        }));
      }
    } catch {}
    return AZKAR_LIST;
  });

  const [playingAudioTrack, setPlayingAudioTrack] = useState<string | null>(null);

  // Digital Tasbih state
  const [selectedPhraseIndex, setSelectedPhraseIndex] = useState(0);
  const [tasbihCount, setTasbihCount] = useState(0);
  const [targetCount, setTargetCount] = useState<number>(33);
  const [beadRotation, setBeadRotation] = useState(0);

  useEffect(() => {
    try {
      const countsMap: Record<string, number> = {};
      azkarItems.forEach((i) => {
        if (i.currentCount > 0) countsMap[i.id] = i.currentCount;
      });
      localStorage.setItem(AZKAR_PROGRESS_KEY, JSON.stringify(countsMap));
    } catch {}
  }, [azkarItems]);

  useEffect(() => {
    if (!isOpen) return;
    const handleBack = (e: Event) => {
      e.preventDefault();
      soundService.stopAudio();
      setPlayingAudioTrack(null);
      if (isIndexOpen) {
        setIsIndexOpen(false);
      } else if (viewMode === 'detail') {
        setViewMode('index');
      } else {
        onClose();
      }
    };
    window.addEventListener('moazenBackRequested', handleBack);
    return () => window.removeEventListener('moazenBackRequested', handleBack);
  }, [isOpen, isIndexOpen, viewMode, onClose]);

  if (!isOpen) return null;

  const currentPhrase = TASBIH_PHRASES[selectedPhraseIndex];

  const handlePlayPreviewTrack = (file: string) => {
    if (playingAudioTrack === file) {
      soundService.stopAudio();
      setPlayingAudioTrack(null);
    } else {
      if (azkarSoundConfig && azkarSoundConfig.enabled === false) {
        return;
      }
      const vol = azkarSoundConfig?.volumePercent ?? 100;
      setPlayingAudioTrack(file);
      soundService.playTrack(file, file, 'azkar', () => setPlayingAudioTrack(null), undefined, vol);
    }
  };

  const handleToggleAzkarAudio = () => {
    const file =
      azkarCategory === 'masaa' ? '/audio/azkar_massa.mp3' : '/audio/azkar_sabah.mp3';
    handlePlayPreviewTrack(file);
  };

  const handleIncrementAzkar = (id: string, maxCount: number) => {
    soundService.playTasbihClick();
    onIncrementTotalTasbih(1);
    setAzkarItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const nextCount = item.currentCount + 1;
          if (nextCount === maxCount) {
            userStatsTracker.recordAzkarCompleted(id);
            soundService.playSuccessCelebration();
            confetti({
              particleCount: 50,
              spread: 60,
              origin: { y: 0.7 },
            });
          }
          return {
            ...item,
            currentCount: Math.min(maxCount, nextCount),
          };
        }
        return item;
      })
    );
  };

  const handleResetCategory = () => {
    setAzkarItems((prev) =>
      prev.map((item) =>
        item.category === azkarCategory ? { ...item, currentCount: 0 } : item
      )
    );
  };

  const handleTapTasbih = () => {
    soundService.playTasbihClick();
    const next = tasbihCount + 1;
    setTasbihCount(next);
    setBeadRotation((r) => r + 15);
    onIncrementTotalTasbih(1);

    if (targetCount > 0 && next % targetCount === 0) {
      soundService.playSuccessCelebration();
      confetti({
        particleCount: 80,
        spread: 80,
        origin: { y: 0.6 },
      });
    }
  };

  const handleResetTasbih = () => {
    setTasbihCount(0);
  };

  const filteredAzkar = azkarItems.filter((i) => i.category === azkarCategory);

  const categoryTabs: { id: AzkarCategoryKey; label: string; desc: string }[] = [
    { id: 'sabah', label: 'أذكار الصباح', desc: 'تقال من بعد صلاة الفجر حتى شروق الشمس وارتفاعها' },
    { id: 'masaa', label: 'أذكار المساء', desc: 'تقال من بعد صلاة العصر حتى غروب الشمس' },
    { id: 'salah', label: 'أذكار بعد الصلاة', desc: 'الأذكار والتسابيح المأثورة عقب الصلوات المفروضة' },
    { id: 'sleep', label: 'أذكار النوم', desc: 'أذكار التحصين والسكينة عنداوي إلى الفراش' },
    { id: 'wake', label: 'أذكار الاستيقاظ', desc: 'أذكار الحمد والتوحيد عند الاستيقاظ من النوم' },
    { id: 'mosque', label: 'الوضوء والأذان والمسجد', desc: 'أذكار الطهارة، ترديد الأذان، ودخول المسجد والخروج منه' },
    { id: 'home', label: 'المنزل والخلاء واللباس', desc: 'أذكار دخول المنزل والخروج منه ولبس الثياب' },
    { id: 'food', label: 'الطعام والشراب والضيافة', desc: 'أذكار التسمية والحمد عند الطعام والدعاء للمضيف' },
    { id: 'travel', label: 'السفر والركوب والسوق', desc: 'دعاء السفر وركوب الدابة ودخول السوق' },
    { id: 'distress', label: 'الكرب والهم والمرض', desc: 'أدعية وأذكار تفريج الكرب والهم وزيارة المريض' },
    { id: 'nature', label: 'المطر والريح والهلال', desc: 'ما يقال عند نزول المطر وهبوب الريح ورؤية الهلال' },
    { id: 'general', label: 'المجالس والتسابيح الجامعة', desc: 'كفارة المجلس والأذكار المضاعفة الأجر والثواب' },
  ];

  const handleCopyDhikr = (item: AzkarItem) => {
    const catLabel = categoryTabs.find((c) => c.id === item.category)?.label || 'الأذكار';
    const text = `📿 ${catLabel}\n\n${item.text}\n\n${item.fadl ? `✨ الفضل: ${item.fadl}\n` : ''}📚 المصدر: ${item.source || 'حصن المسلم'}\n— تطبيق رفيق المسلم`;
    navigator.clipboard?.writeText(text);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleShareDhikr = async (item: AzkarItem) => {
    const catLabel = categoryTabs.find((c) => c.id === item.category)?.label || 'الأذكار';
    await shareIslamicText({
      title: catLabel,
      body: item.text,
      source: item.source || 'حصن المسلم',
      extraFooter: item.fadl ? `الفضل: ${item.fadl} (التكرار: ${item.count})` : undefined,
    });
  };

  const handleShareDhikrImage = async (item: AzkarItem) => {
    const catLabel = categoryTabs.find((c) => c.id === item.category)?.label || 'الأذكار';
    await shareOrDownloadAsImageCard({
      categoryBadge: catLabel,
      title: `${catLabel} • التكرار: ${item.count} مرة`,
      mainText: item.text,
      referenceText: `${item.source || 'حصن المسلم'}${item.fadl ? ` — ${item.fadl}` : ''}`,
    });
  };

  return (
    <div className="fixed inset-0 z-50 muslim-plus-canvas flex flex-col overflow-x-hidden select-none animate-fadeIn text-[#F8F5EA]" dir="rtl">
      {/* Emerald Mosque Sanctuary Header */}
      <div className="islamic-emerald-header text-white px-4 pt-5 pb-3.5 shadow-sm border-b-2 border-[#C6A04A] shrink-0">
        <div className="flex items-center justify-between gap-2 max-w-2xl mx-auto w-full">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => {
                soundService.stopAudio();
                setPlayingAudioTrack(null);
                if (viewMode === 'detail') {
                  setViewMode('index');
                } else {
                  onClose();
                }
              }}
              className="w-10 h-10 rounded-full bg-[#042B1E]/80 hover:bg-[#042B1E] flex items-center justify-center text-[#00CC8A] transition-colors shrink-0 cursor-pointer border border-[#DFC477]/65"
              aria-label="رجوع"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold font-cairo text-[#F8F5EA] truncate">
                {viewMode === 'index'
                  ? `فهرس الأذكار الكاملة والسبحة (${AZKAR_LIST.length} ذكر)`
                  : activeTab === 'tasbih'
                  ? 'السبحة الإلكترونية التفاعلية'
                  : categoryTabs.find((c) => c.id === azkarCategory)?.label || 'الأذكار'}
              </h2>
              <p className="text-[11px] text-[#CBEFE0] truncate">
                {viewMode === 'index'
                  ? 'فهرس رأسي منظم لجميع أبواب حصن المسلم والسبحة الإلكترونية'
                  : 'صفحة مستقلة للتفاصيل • اضغط للعودة إلى فهرس الأذكار'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {viewMode === 'detail' && (
              <button
                onClick={() => {
                  soundService.stopAudio();
                  setPlayingAudioTrack(null);
                  setViewMode('index');
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#00CC8A] hover:bg-[#3CE6AE] text-[#042B1E] text-xs font-black cursor-pointer"
              >
                <span>عودة للفهرس</span>
              </button>
            )}
            <button
              onClick={() => setIsIndexOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#042B1E]/80 hover:bg-[#042B1E] text-[#DFC477] border border-[#DFC477]/55 transition-colors cursor-pointer"
              aria-label="فهرس الأذكار"
            >
              <Menu className="w-4 h-4 text-[#00CC8A]" />
              <span className="text-xs font-bold">الأقسام</span>
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible ☰ Index Drawer */}
      {isIndexOpen && (
        <div className="fixed inset-0 z-50 bg-[#042B1E]/80 backdrop-blur-xs flex justify-end animate-fadeIn">
          <div className="w-full max-w-sm bg-[#042B1E] border-r-2 border-[#DFC477] h-full flex flex-col shadow-2xl overflow-hidden text-[#F8F5EA]">
            <div className="p-4 islamic-emerald-header border-b-2 border-[#C6A04A] flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <Menu className="w-5 h-5 text-[#00CC8A]" />
                <h3 className="font-bold text-base text-[#DFC477]">فهرس أقسام الأذكار (حصن المسلم)</h3>
              </div>
              <button
                onClick={() => setIsIndexOpen(false)}
                className="w-8 h-8 rounded-full bg-[#042B1E]/85 border border-[#DFC477]/55 flex items-center justify-center text-[#DFC477] hover:bg-[#042B1E] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {categoryTabs.map((cat, idx) => {
                const count = azkarItems.filter((i) => i.category === cat.id).length;
                const isSelected = azkarCategory === cat.id && activeTab === 'azkar' && viewMode === 'detail';
                return (
                  <button
                    key={cat.id}
                    onClick={() => {
                      setActiveTab('azkar');
                      setAzkarCategory(cat.id);
                      setViewMode('detail');
                      setIsIndexOpen(false);
                    }}
                    className={`w-full text-right p-3.5 rounded-2xl border transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-[#00CC8A]/20 border-[#00CC8A] text-[#F8F5EA]'
                        : 'bg-[#064832] border-[#C6A04A]/45 hover:border-[#00CC8A] text-[#F8F5EA]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${
                          isSelected ? 'bg-[#00CC8A] text-[#042B1E]' : 'bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/40'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="font-bold text-xs">{cat.label}</span>
                    </div>
                    <span className="text-xs font-bold text-[#00CC8A] bg-[#042B1E] border border-[#C6A04A]/40 px-2.5 py-1 rounded-full">
                      {count} ذكر
                    </span>
                  </button>
                );
              })}

              <button
                onClick={() => {
                  setActiveTab('tasbih');
                  setViewMode('detail');
                  setIsIndexOpen(false);
                }}
                className="w-full text-right p-3.5 rounded-2xl border-2 border-[#DFC477] bg-[#064832] hover:bg-[#075B40] text-[#F8F5EA] transition-all flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-lg bg-[#00CC8A] text-[#042B1E] flex items-center justify-center text-xs font-black">
                    13
                  </span>
                  <span className="font-bold text-xs text-[#DFC477]">السبحة الإلكترونية التفاعلية</span>
                </div>
                <span className="text-xs font-bold text-[#042B1E] bg-[#DFC477] px-2.5 py-1 rounded-full">
                  تسبيح
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MAIN VIEW: ORGANIZED VERTICAL INDEX */}
      {viewMode === 'index' ? (
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-2.5 pb-24 max-w-2xl mx-auto w-full">
          {/* Quick Top Card */}
          <div className="moazen-widget rounded-2xl p-3.5 border border-[#C6A04A] shadow-xs flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-[#DFC477] font-cairo">فهرس أبواب الأذكار والسبحة</h3>
              <p className="text-[11px] text-[#CBEFE0]/85 mt-0.5">
                اختر أي باب من الفهرس الرأسي أو استمع لمعاينة أذكار الصباح والمساء مباشرة
              </p>
            </div>
            <button
              onClick={() => {
                setActiveTab('tasbih');
                setViewMode('detail');
              }}
              className="px-3 py-2 rounded-xl bg-[#00CC8A] hover:bg-[#3CE6AE] text-[#042B1E] text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>السبحة</span>
            </button>
          </div>

          {/* Audio Preview Box: Morning & Evening Azkar */}
          <div className="moazen-widget rounded-2xl p-3 border border-[#C6A04A] shadow-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#DFC477] flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 text-[#00CC8A]" />
                <span>معاينة التلاوة الصوتية لأذكار الصباح والمساء</span>
              </span>
              {playingAudioTrack && (
                <span className="text-[10px] font-bold text-[#042B1E] bg-[#00CC8A] px-2 py-0.5 rounded-full animate-pulse">
                  يعمل الآن
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handlePlayPreviewTrack('/audio/azkar_sabah.mp3')}
                className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  playingAudioTrack === '/audio/azkar_sabah.mp3'
                    ? 'bg-[#00CC8A] text-[#042B1E] border-[#DFC477] shadow-xs font-black'
                    : 'moazen-widget-sub text-[#F8F5EA] border-[#C6A04A]/60 hover:border-[#00CC8A]'
                }`}
              >
                {playingAudioTrack === '/audio/azkar_sabah.mp3' ? (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>إيقاف الصباح</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 text-[#00CC8A]" />
                    <span>سماع أذكار الصباح</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handlePlayPreviewTrack('/audio/azkar_massa.mp3')}
                className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  playingAudioTrack === '/audio/azkar_massa.mp3'
                    ? 'bg-[#00CC8A] text-[#042B1E] border-[#DFC477] shadow-xs font-black'
                    : 'moazen-widget-sub text-[#F8F5EA] border-[#C6A04A]/60 hover:border-[#00CC8A]'
                }`}
              >
                {playingAudioTrack === '/audio/azkar_massa.mp3' ? (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>إيقاف المساء</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 text-[#00CC8A]" />
                    <span>سماع أذكار المساء</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {categoryTabs.map((cat, idx) => {
            const catItems = azkarItems.filter((i) => i.category === cat.id);
            const completedCount = catItems.filter((i) => i.currentCount >= i.count).length;
            const isAllDone = catItems.length > 0 && completedCount === catItems.length;
            return (
              <button
                key={cat.id}
                onClick={() => {
                  setActiveTab('azkar');
                  setAzkarCategory(cat.id);
                  setViewMode('detail');
                }}
                className={`moazen-widget w-full text-right p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer shadow-xs group ${
                  isAllDone ? 'border-[#00CC8A] ring-1 ring-[#00CC8A]/40' : 'border-[#C6A04A]/65 hover:border-[#00CC8A]'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl font-bold text-sm flex items-center justify-center shrink-0 shadow-xs ${
                      isAllDone
                        ? 'bg-[#00CC8A] text-[#042B1E]'
                        : 'bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/50'
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-[#F8F5EA] group-hover:text-[#00CC8A] transition-colors">
                        {cat.label}
                      </h4>
                      {completedCount > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#042B1E] border border-[#00CC8A]/45 text-[#00CC8A]">
                          أنجزت {completedCount}/{catItems.length}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#CBEFE0]/80 mt-0.5 line-clamp-1">{cat.desc}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/45">
                    {catItems.length} ذكر
                  </span>
                  <ChevronLeft className="w-4 h-4 text-[#DFC477] group-hover:text-[#00CC8A] transition-colors" />
                </div>
              </button>
            );
          })}

          {/* Item 13: Digital Tasbih in Vertical Index */}
          <button
            onClick={() => {
              setActiveTab('tasbih');
              setViewMode('detail');
            }}
            className="moazen-widget w-full text-right p-4 rounded-2xl border-2 border-[#DFC477] shadow-xs transition-all flex items-center justify-between gap-3 cursor-pointer group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#C6A04A] to-[#DFC477] text-[#042B1E] font-black text-sm flex items-center justify-center shrink-0 shadow-xs">
                13
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-[#DFC477] group-hover:text-[#00CC8A] transition-colors">
                  السبحة الإلكترونية التفاعلية
                </h4>
                <p className="text-[11px] text-[#CBEFE0]/80 mt-0.5 line-clamp-1">
                  عداد تسبيح ذكي مع اختيار صيغة الذكر والهدف اليومي والاحتفال عند الإنجاز
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-[#00CC8A] text-[#042B1E]">
                تسبيح حر
              </span>
              <ChevronLeft className="w-4 h-4 text-[#DFC477] group-hover:text-[#00CC8A] transition-colors" />
            </div>
          </button>
        </div>
      ) : activeTab === 'azkar' ? (
        /* INDEPENDENT DETAIL PAGE FOR SELECTED AZKAR CATEGORY */
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-3 pb-24 max-w-2xl mx-auto w-full">
          {/* Top Status & Back to Vertical Index Card */}
          <div className="moazen-widget rounded-2xl p-3.5 shadow-xs border border-[#C6A04A]/70 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  soundService.stopAudio();
                  setPlayingAudioTrack(null);
                  setViewMode('index');
                }}
                className="moazen-widget-sub flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[#DFC477] font-bold cursor-pointer border border-[#C6A04A]/50"
              >
                <ArrowRight className="w-3.5 h-3.5 text-[#00CC8A]" />
                <span>فهرس الأذكار</span>
              </button>
              <span className="font-bold text-[#F8F5EA]">
                {categoryTabs.find((c) => c.id === azkarCategory)?.label}:
              </span>
              <span className="text-[#CBEFE0]">
                أتممت{' '}
                <strong className="text-[#00CC8A]">
                  {filteredAzkar.filter((i) => i.currentCount >= i.count).length}
                </strong>{' '}
                من {filteredAzkar.length}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {(azkarCategory === 'sabah' || azkarCategory === 'masaa') && (
                <button
                  onClick={handleToggleAzkarAudio}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-black cursor-pointer transition-all ${
                    playingAudioTrack
                      ? 'bg-[#00CC8A] text-[#042B1E] border border-[#DFC477]'
                      : 'bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/55 hover:border-[#00CC8A]'
                  }`}
                >
                  {playingAudioTrack ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5" />
                      <span>إيقاف الصوت</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-[#00CC8A]" />
                      <span>استماع صوتي</span>
                    </>
                  )}
                </button>
              )}

              <button
                onClick={handleResetCategory}
                className="moazen-widget-sub flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[#DFC477] hover:border-[#00CC8A] cursor-pointer font-bold border border-[#C6A04A]/50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>تصفير</span>
              </button>
            </div>
          </div>

          {filteredAzkar.map((item) => {
            const isComplete = item.currentCount >= item.count;
            const progressPct = Math.round((item.currentCount / item.count) * 100);

            return (
              <div
                key={item.id}
                className={`moazen-widget p-5 rounded-2xl border transition-all shadow-xs ${
                  isComplete ? 'border-2 border-[#00CC8A]' : 'border-[#C6A04A]/70'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#042B1E] text-[#00CC8A] border border-[#C6A04A]/45">
                    {categoryTabs.find((c) => c.id === item.category)?.label}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleShareDhikrImage(item)}
                      className="flex items-center gap-1 px-2 py-1 rounded-xl bg-[#042B1E] hover:border-[#DFC477] text-[#DFC477] border border-[#C6A04A]/55 text-[10px] font-bold transition-colors cursor-pointer"
                      title="مشاركة كبطاقة مصورة (5 خلفيات بدون إنترنت)"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-[#DFC477]" />
                      <span>بطاقة</span>
                    </button>
                    <button
                      onClick={() => handleCopyDhikr(item)}
                      className="moazen-widget-sub p-1.5 rounded-xl text-[#DFC477] transition-colors cursor-pointer"
                      title="نسخ الذكر"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-[#00CC8A]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      onClick={() => handleShareDhikr(item)}
                      className="moazen-widget-sub p-1.5 rounded-xl text-[#DFC477] transition-colors cursor-pointer"
                      title="مشاركة الذكر"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-lg font-amiri leading-loose text-[#F8F5EA] text-right font-bold break-words">
                  {item.text}
                </p>

                {item.fadl && (
                  <div className="bg-[#042B1E]/90 mt-3 text-xs text-[#CBEFE0] p-3 rounded-xl leading-relaxed text-right border border-[#C6A04A]/45">
                    <span className="font-bold text-[#DFC477]">الفضل والثواب:</span> {item.fadl}
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between pt-3 border-t border-[#C6A04A]/30">
                  <span className="text-[11px] text-[#CBEFE0]/80 font-bold">{item.source}</span>

                  <button
                    onClick={() => handleIncrementAzkar(item.id, item.count)}
                    disabled={isComplete}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl font-black text-xs transition-all cursor-pointer shadow-xs ${
                      isComplete
                        ? 'bg-[#042B1E] text-[#00CC8A] cursor-default border border-[#00CC8A]'
                        : 'bg-[#00CC8A] hover:bg-[#3CE6AE] text-[#042B1E] active:scale-95'
                    }`}
                  >
                    {isComplete ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-[#00CC8A]" />
                        <span>اكتمل الذكر</span>
                      </>
                    ) : (
                      <>
                        <span>كرر {item.count - item.currentCount} مرة</span>
                        <span className="w-6 h-6 rounded-full bg-[#042B1E] text-[#00CC8A] flex items-center justify-center font-sans text-xs">
                          {item.currentCount}/{item.count}
                        </span>
                      </>
                    )}
                  </button>
                </div>

                <div className="w-full bg-[#042B1E] h-1.5 rounded-full overflow-hidden mt-3 border border-[#C6A04A]/25">
                  <div
                    className="bg-gradient-to-r from-[#00CC8A] to-[#DFC477] h-full transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* INDEPENDENT DETAIL PAGE: السبحة الإلكترونية التفاعلية */
        <div className="flex-1 flex flex-col justify-between p-4 overflow-y-auto max-w-2xl mx-auto w-full space-y-4">
          <div className="moazen-widget rounded-2xl p-4 shadow-xs border border-[#C6A04A] space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#DFC477] block text-right">
                اختر الذكر والتسبيح:
              </label>
              <button
                onClick={() => setViewMode('index')}
                className="moazen-widget-sub flex items-center gap-1 px-2.5 py-1 rounded-xl text-[#DFC477] text-xs font-bold cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5 text-[#00CC8A]" />
                <span>العودة إلى فهرس الأذكار</span>
              </button>
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {TASBIH_PHRASES.map((phrase, idx) => (
                <button
                  key={phrase.phrase}
                  onClick={() => {
                    setSelectedPhraseIndex(idx);
                    setTasbihCount(0);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${
                    selectedPhraseIndex === idx
                      ? 'bg-[#00CC8A] text-[#042B1E] border-[#DFC477] font-black'
                      : 'bg-[#042B1E] border-[#C6A04A]/45 text-[#F8F5EA] hover:border-[#00CC8A]'
                  }`}
                >
                  {phrase.phrase}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-center gap-2 pt-1 text-xs">
              <span className="text-[#CBEFE0]/85 font-medium">الهدف:</span>
              {[33, 100, 0].map((t) => (
                <button
                  key={t}
                  onClick={() => setTargetCount(t)}
                  className={`px-3 py-1 rounded-full font-bold cursor-pointer transition-all ${
                    targetCount === t
                      ? 'bg-[#00CC8A] text-[#042B1E] border border-[#DFC477] font-black'
                      : 'bg-[#042B1E] text-[#F8F5EA] border border-[#C6A04A]/45 hover:border-[#00CC8A]'
                  }`}
                >
                  {t === 0 ? 'مفتوح' : `${t} مرة`}
                </button>
              ))}
            </div>
          </div>

          <div className="moazen-widget rounded-2xl p-6 shadow-xs border border-[#C6A04A] flex flex-col items-center justify-center my-auto">
            <div className="relative w-64 h-64 flex items-center justify-center">
              <div
                className="absolute inset-0 transition-transform duration-300 ease-out"
                style={{ transform: `rotate(${beadRotation}deg)` }}
              >
                <svg viewBox="0 0 200 200" className="w-full h-full">
                  {Array.from({ length: 24 }).map((_, i) => {
                    const angle = (i * 360) / 24;
                    const rad = (angle * Math.PI) / 180;
                    const cx = 100 + 82 * Math.cos(rad);
                    const cy = 100 + 82 * Math.sin(rad);
                    return (
                      <circle
                        key={i}
                        cx={cx}
                        cy={cy}
                        r={i === 0 ? '7.5' : '6'}
                        fill={i === 0 ? '#DFC477' : '#00CC8A'}
                      />
                    );
                  })}
                </svg>
              </div>

              <button
                onClick={handleTapTasbih}
                className="relative z-10 w-44 h-44 rounded-full bg-gradient-to-b from-[#064832] to-[#042B1E] text-[#F8F5EA] shadow-xl flex flex-col items-center justify-center p-3 active:scale-95 transition-transform border-4 border-[#DFC477] cursor-pointer select-none"
              >
                <span className="text-xs text-[#DFC477] font-bold mb-1 font-amiri">
                  {currentPhrase.phrase}
                </span>
                <span className="text-4xl font-black font-sans tracking-tight text-[#00CC8A]">
                  {tasbihCount}
                </span>
                {targetCount > 0 && (
                  <span className="text-[10px] text-[#CBEFE0]/80 mt-1 font-sans">
                    الهدف: {targetCount}
                  </span>
                )}
                <span className="text-[10px] text-[#DFC477] mt-2 font-bold flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#00CC8A]" />
                  اضغط للتسبيح
                </span>
              </button>
            </div>

            <p className="text-xs text-[#CBEFE0]/85 font-medium text-center mt-3 max-w-xs leading-relaxed">
              {currentPhrase.meaning}
            </p>
          </div>

          <div className="moazen-widget rounded-2xl p-3.5 shadow-xs border border-[#C6A04A] flex items-center justify-between">
            <button
              onClick={handleResetTasbih}
              className="flex items-center gap-1 text-xs text-[#DFC477] hover:text-[#00CC8A] transition-colors cursor-pointer font-bold"
            >
              <RotateCcw className="w-4 h-4" />
              <span>تصفير العداد</span>
            </button>

            <span className="text-xs font-bold text-[#00CC8A]">
              تسبيحات الجلسة: {tasbihCount}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

