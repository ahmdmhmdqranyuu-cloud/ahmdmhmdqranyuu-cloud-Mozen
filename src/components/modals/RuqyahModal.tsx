import React, { useState } from 'react';
import {
  ArrowRight,
  X,
  Volume2,
  VolumeX,
  Share2,
  Copy,
  Check,
  Menu,
  Sparkles,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  CheckCircle2,
  Play,
  Square,
  ShieldCheck,
} from 'lucide-react';
import { RUQYAH_LIST, RuqyahItem } from '../../data/suggestionsData';
import { soundService } from '../../utils/audioPlayer';
import { shareIslamicText, shareOrDownloadAsImageCard } from '../../utils/shareContent';
import { userStatsTracker } from '../../utils/userStatsTracker';
import { diskAudioPlayerService, DiskPlayerState } from '../../utils/diskAudioPlayerService';

interface RuqyahModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RuqyahModal: React.FC<RuqyahModalProps> = ({ isOpen, onClose }) => {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [diskState, setDiskState] = useState<DiskPlayerState>(() =>
    diskAudioPlayerService.getState()
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isIndexOpen, setIsIndexOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedItem, setSelectedItem] = useState<RuqyahItem | null>(null);
  const [repeatCounts, setRepeatCounts] = useState<Record<string, number>>({});

  React.useEffect(() => {
    return diskAudioPlayerService.subscribe(setDiskState);
  }, []);

  const isPlayingFullRuqyah = diskState.isPlaying && diskState.track?.type === 'ruqyah';

  if (!isOpen) return null;

  const categories = [
    { id: 'all', label: 'جميع أبواب الرقية', count: RUQYAH_LIST.length },
    { id: 'الرقية العامة والتحصين', label: 'الرقية العامة والتحصين', count: RUQYAH_LIST.filter((i) => i.category === 'الرقية العامة والتحصين').length },
    { id: 'رقية العين والحسد', label: 'رقية العين والحسد', count: RUQYAH_LIST.filter((i) => i.category === 'رقية العين والحسد').length },
    { id: 'رقية إبطال السحر والمس', label: 'رقية إبطال السحر والمس', count: RUQYAH_LIST.filter((i) => i.category === 'رقية إبطال السحر والمس').length },
    { id: 'رقية الشفاء والأوجاع', label: 'رقية الشفاء والأوجاع', count: RUQYAH_LIST.filter((i) => i.category === 'رقية الشفاء والأوجاع').length },
    { id: 'رقية السكينة والأبناء', label: 'السكينة وتحصين الأبناء', count: RUQYAH_LIST.filter((i) => i.category === 'رقية السكينة والأبناء').length },
  ];

  const displayedList = RUQYAH_LIST.filter((item) => {
    if (selectedCategory !== 'all') return item.category === selectedCategory;
    return true;
  });

  const handlePlayRuqyah = (id: string, text: string) => {
    if (playingId === id) {
      soundService.stopAudio();
      setPlayingId(null);
    } else {
      setPlayingId(id);
      soundService.playAyahAudio(1, text, () => setPlayingId(null));
    }
  };

  const handleCopy = (id: string, text: string, title: string) => {
    navigator.clipboard?.writeText(`🛡️ ${title}\n\n${text}\n\n— تطبيق رفيق المسلم`);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleShare = async (item: RuqyahItem) => {
    await shareIslamicText({
      title: item.title,
      body: item.arabic,
      source: item.category || 'الرقية الشرعية من الكتاب والسنة',
      extraFooter: `الفضل والأثر: ${item.fadl}`,
    });
  };

  const handleShareCard = async (item: RuqyahItem) => {
    await shareOrDownloadAsImageCard({
      categoryBadge: item.category || 'الرقية الشرعية',
      title: item.title,
      mainText: item.arabic,
      referenceText: item.fadl,
    });
  };

  const handleIncrementRepeat = (item: RuqyahItem) => {
    soundService.playTasbihClick();
    const max = item.repeatCount || 3;
    const nextVal = Math.min(max, (repeatCounts[item.id] || 0) + 1);
    if (nextVal === max) {
      userStatsTracker.recordSunnahCompleted(item.id);
    }
    setRepeatCounts((prev) => ({
      ...prev,
      [item.id]: nextVal,
    }));
  };

  const currentItemIndex = selectedItem
    ? displayedList.findIndex((i) => i.id === selectedItem.id)
    : -1;

  return (
    <div className="fixed inset-0 z-50 muslim-plus-canvas flex flex-col overflow-x-hidden select-none animate-fadeIn" dir="rtl">
      {/* Emerald Sanctuary Header */}
      <div className="islamic-emerald-header text-white px-4 pt-5 pb-3 shadow-sm border-b-2 border-[#C6A04A] shrink-0">
        <div className="flex items-center justify-between gap-2 max-w-2xl mx-auto w-full mb-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => {
                soundService.stopAudio();
                setPlayingId(null);
                if (selectedItem) {
                  setSelectedItem(null);
                } else {
                  onClose();
                }
              }}
              className="w-10 h-10 rounded-full bg-[#042B1E]/75 hover:bg-[#042B1E] border border-[#DFC477]/65 flex items-center justify-center text-[#00CC8A] transition-colors shrink-0 cursor-pointer"
              aria-label="رجوع"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold font-cairo text-[#F8F5EA] truncate">
                {selectedItem ? selectedItem.title : `فهرس الرقية الشرعية الشاملة (${RUQYAH_LIST.length} ورداً)`}
              </h2>
              <p className="text-[11px] text-[#CBEFE0] truncate">
                {selectedItem
                  ? `${selectedItem.category || 'الرقية الشرعية'} • اضغط للعودة إلى الفهرس الرأسي`
                  : 'فهرس رأسي منظم • اضغط على أي ورد لفتح صفحته المستقلة'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {selectedItem && (
              <button
                onClick={() => {
                  soundService.stopAudio();
                  setPlayingId(null);
                  setSelectedItem(null);
                }}
                className="flex items-center gap-1 px-3 py-2 rounded-xl bg-[#00CC8A] hover:bg-[#3CE6AE] text-[#042B1E] text-xs font-black cursor-pointer shadow-xs"
              >
                <span>الفهرس</span>
              </button>
            )}
            <button
              onClick={() => setIsIndexOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#042B1E]/75 hover:bg-[#042B1E] text-[#DFC477] border border-[#DFC477]/55 transition-colors cursor-pointer"
              aria-label="فهرس الرقية الشرعية"
            >
              <Menu className="w-4 h-4 text-[#00CC8A]" />
              <span className="text-xs font-bold">الأبواب</span>
            </button>
          </div>
        </div>

        {/* Category Filter Pills in Vertical Index View */}
        {!selectedItem && (
          <div className="max-w-2xl mx-auto w-full flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all border cursor-pointer ${
                    isSelected
                      ? 'bg-[#00CC8A] text-[#042B1E] border-[#DFC477] shadow-xs font-black'
                      : 'bg-[#042B1E]/75 text-[#CBEFE0] border-[#C6A04A]/45 hover:bg-[#042B1E]'
                  }`}
                >
                  {cat.label} ({cat.count})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Collapsible ☰ Index Drawer */}
      {isIndexOpen && (
        <div className="fixed inset-0 z-50 bg-[#042B1E]/80 backdrop-blur-xs flex justify-end animate-fadeIn">
          <div className="w-full max-w-sm bg-[#042B1E] border-r-2 border-[#C6A04A] h-full flex flex-col shadow-2xl overflow-hidden">
            <div className="p-4 islamic-emerald-header border-b-2 border-[#C6A04A] flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <Menu className="w-5 h-5 text-[#00CC8A]" />
                <h3 className="font-bold text-base text-[#F8F5EA]">فهرس الرقية الشرعية الكاملة ({RUQYAH_LIST.length})</h3>
              </div>
              <button
                onClick={() => setIsIndexOpen(false)}
                className="w-8 h-8 rounded-full bg-[#042B1E]/80 border border-[#DFC477]/55 flex items-center justify-center text-[#DFC477] hover:bg-[#064832] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {RUQYAH_LIST.map((item, idx) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setSelectedItem(item);
                    setIsIndexOpen(false);
                  }}
                  className={`w-full text-right p-3 rounded-2xl border transition-all flex items-center gap-3 cursor-pointer ${
                    selectedItem?.id === item.id
                      ? 'bg-[#00CC8A]/18 border-[#00CC8A] text-[#F8F5EA]'
                      : 'bg-[#064832] border-[#C6A04A]/45 hover:bg-[#075B40] text-[#F8F5EA]'
                  }`}
                >
                  <span className="w-7 h-7 rounded-lg bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/50 text-xs font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] font-bold text-[#00CC8A] block">{item.category}</span>
                    <span className="text-xs font-bold block truncate text-[#F8F5EA]">{item.title}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 1: ORGANIZED VERTICAL INDEX OF RUQYAH ITEMS */}
      {!selectedItem ? (
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-3 pb-24 max-w-2xl mx-auto w-full">
          {/* Compact Ruqyah Shariah Audio Player Widget */}
          <div className="moazen-widget moazen-widget-featured p-2.5 sm:p-3 rounded-2xl shadow-xs flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#042B1E] text-[#00CC8A] flex items-center justify-center shrink-0 border border-[#C6A04A]/60">
                <ShieldCheck className="w-5 h-5 text-[#00CC8A]" />
              </div>
              <div className="min-w-0 text-right">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs sm:text-sm font-bold font-cairo text-[#DFC477] truncate">
                    تشغيل الرقية الشرعية بدون إنترنت
                  </h3>
                  <span className="text-[9px] font-bold bg-[#042B1E] text-[#00CC8A] px-1.5 py-0.5 rounded-md border border-[#C6A04A]/60">
                    كاملة
                  </span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-[#CBEFE0] font-sans truncate">
                  تسجيل خاشع كامل من الكتاب والسنة لعلاج الحسد والعين والمس
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => diskAudioPlayerService.playRuqyah()}
              className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shrink-0 transition-all active:scale-95 cursor-pointer shadow-xs ${
                isPlayingFullRuqyah
                  ? 'bg-[#042B1E] hover:bg-[#064832] text-[#DFC477] border border-[#C6A04A]'
                  : 'bg-[#00CC8A] hover:bg-[#3CE6AE] text-[#042B1E]'
              }`}
            >
              {isPlayingFullRuqyah ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>إيقاف الرقية</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>تشغيل الرقية</span>
                </>
              )}
            </button>
          </div>

          <div className="moazen-widget p-3.5 rounded-2xl border border-[#C6A04A] shadow-xs text-xs text-[#CBEFE0] leading-relaxed flex items-center justify-between gap-2">
            <div>
              <span className="font-bold text-[#DFC477] block mb-0.5">فهرس آيات وأدعية الرقية الشرعية ({displayedList.length}):</span>
              اضغط على أي آية أو دعاء من الفهرس الرأسي لفتح صفحته المستقلة مع الاستماع والتكرار والمشاركة.
            </div>
            {Object.keys(repeatCounts).length > 0 && (
              <button
                onClick={() => setRepeatCounts({})}
                className="moazen-widget-sub px-2.5 py-1.5 rounded-xl text-[#DFC477] text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#00CC8A]" />
                <span>تصفير</span>
              </button>
            )}
          </div>

          {displayedList.map((item, idx) => {
            const target = item.repeatCount || 3;
            const current = repeatCounts[item.id] || 0;
            const isDone = current >= target;

            return (
              <button
                key={item.id}
                onClick={() => setSelectedItem(item)}
                className={`moazen-widget w-full text-right p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer shadow-xs group ${
                  isDone ? 'border-2 border-[#00CC8A]' : 'border-[#C6A04A]/65 hover:border-[#00CC8A]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl font-bold text-xs flex items-center justify-center shrink-0 border ${
                      isDone ? 'bg-[#00CC8A] text-[#042B1E] border-[#DFC477]' : 'bg-[#042B1E] text-[#DFC477] border-[#C6A04A]/50'
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-xs sm:text-sm font-bold text-[#F8F5EA] group-hover:text-[#00CC8A] transition-colors">
                        {item.title}
                      </h4>
                      {item.category && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/45">
                          {item.category}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#CBEFE0]/80 font-amiri line-clamp-1 mt-0.5">
                      {item.arabic}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isDone ? (
                    <CheckCircle2 className="w-4 h-4 text-[#00CC8A]" />
                  ) : (
                    <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-[#042B1E] text-[#00CC8A] border border-[#C6A04A]/45">
                      {current}/{target}
                    </span>
                  )}
                  <ChevronLeft className="w-4 h-4 text-[#C6A04A] group-hover:text-[#00CC8A] transition-colors" />
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        /* VIEW 2: INDEPENDENT DETAIL PAGE FOR SELECTED RUQYAH ITEM */
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-4 pb-24 max-w-2xl mx-auto w-full animate-fadeIn">
          {/* Top Back Bar */}
          <div className="moazen-widget rounded-2xl p-3 border border-[#C6A04A] shadow-xs flex items-center justify-between">
            <button
              onClick={() => {
                soundService.stopAudio();
                setPlayingId(null);
                setSelectedItem(null);
              }}
              className="moazen-widget-sub flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[#00CC8A] text-xs font-bold cursor-pointer transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
              <span>العودة إلى فهرس الرقية الشرعية ({displayedList.length})</span>
            </button>
            <span className="text-xs font-bold text-[#DFC477] bg-[#042B1E] border border-[#C6A04A]/45 px-3 py-1 rounded-full">
              {selectedItem.category || 'الرقية الشرعية'}
            </span>
          </div>

          {(() => {
            const isPlaying = playingId === selectedItem.id;
            const target = selectedItem.repeatCount || 3;
            const current = repeatCounts[selectedItem.id] || 0;
            const isDone = current >= target;

            return (
              <div
                className={`moazen-widget p-5 sm:p-6 rounded-3xl border shadow-sm transition-all text-right space-y-4 ${
                  isDone ? 'border-2 border-[#00CC8A]' : 'border-[#C6A04A]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#C6A04A]/35 pb-3">
                  <div>
                    <span className="text-[11px] text-[#00CC8A] font-bold block">
                      الورد رقم {currentItemIndex + 1} من {displayedList.length}
                    </span>
                    <h3 className="text-base sm:text-lg font-black text-[#DFC477] font-cairo mt-0.5">
                      {selectedItem.title}
                    </h3>
                  </div>

                  <button
                    onClick={() => handlePlayRuqyah(selectedItem.id, selectedItem.arabic)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black transition-all cursor-pointer shrink-0 border ${
                      isPlaying
                        ? 'bg-[#042B1E] text-[#DFC477] border-[#C6A04A]'
                        : 'bg-[#00CC8A] text-[#042B1E] border-[#DFC477] hover:bg-[#3CE6AE]'
                    }`}
                  >
                    {isPlaying ? (
                      <>
                        <VolumeX className="w-4 h-4" />
                        <span>إيقاف الصوت</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-4 h-4" />
                        <span>استماع صوتي</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="bg-[#042B1E] font-amiri text-xl sm:text-2xl leading-[2.2] text-[#F8F5EA] p-5 rounded-2xl border border-[#DFC477]/65 font-bold select-text break-words whitespace-pre-line">
                  {selectedItem.arabic}
                </p>

                <div className="bg-[#042B1E]/85 text-xs text-[#CBEFE0] p-3.5 rounded-xl border border-[#C6A04A]/45 leading-relaxed">
                  <span className="font-bold text-[#DFC477]">الفضل والأثر: </span>
                  {selectedItem.fadl}
                </div>

                {/* Repeat Counter Button */}
                <button
                  onClick={() => handleIncrementRepeat(selectedItem)}
                  className={`w-full py-3.5 rounded-2xl text-sm font-black transition-all cursor-pointer flex items-center justify-center gap-2 shadow-xs ${
                    isDone
                      ? 'bg-[#042B1E] text-[#00CC8A] border-2 border-[#00CC8A]'
                      : 'bg-gradient-to-r from-[#C6A04A] to-[#DFC477] hover:brightness-105 text-[#042B1E] active:scale-95'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {isDone
                      ? `اكتملت القراءة المباركة (${target}/${target})`
                      : `اضغط عند إتمام القراءة (${current} من ${target} مرات)`}
                  </span>
                </button>

                {/* Share & Copy Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                  <button
                    onClick={() => handleShareCard(selectedItem)}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#C6A04A] to-[#DFC477] hover:brightness-105 text-[#042B1E] text-xs font-black transition-colors cursor-pointer"
                  >
                    <ImageIcon className="w-4 h-4" />
                    <span>بطاقة (5 خلفيات)</span>
                  </button>

                  <button
                    onClick={() => handleShare(selectedItem)}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#00CC8A] hover:bg-[#3CE6AE] text-[#042B1E] text-xs font-black transition-colors cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>مشاركة النص</span>
                  </button>

                  <button
                    onClick={() => handleCopy(selectedItem.id, selectedItem.arabic, selectedItem.title)}
                    className="moazen-widget-sub flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-[#DFC477] border border-[#C6A04A]/60 text-xs font-bold transition-colors cursor-pointer"
                  >
                    {copiedId === selectedItem.id ? (
                      <>
                        <Check className="w-4 h-4 text-[#00CC8A]" />
                        <span className="text-[#00CC8A]">تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>نسخ الورد</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Prev / Next Navigation */}
          <div className="grid grid-cols-2 gap-3">
            <button
              disabled={currentItemIndex <= 0}
              onClick={() => {
                if (currentItemIndex > 0) {
                  soundService.stopAudio();
                  setPlayingId(null);
                  setSelectedItem(displayedList[currentItemIndex - 1]);
                }
              }}
              className="moazen-widget flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border border-[#C6A04A] text-xs font-bold text-[#F8F5EA] disabled:opacity-40 cursor-pointer transition-all"
            >
              <ChevronRight className="w-4 h-4 text-[#00CC8A]" />
              <span>الورد السابق</span>
            </button>

            <button
              disabled={currentItemIndex < 0 || currentItemIndex >= displayedList.length - 1}
              onClick={() => {
                if (currentItemIndex >= 0 && currentItemIndex < displayedList.length - 1) {
                  soundService.stopAudio();
                  setPlayingId(null);
                  setSelectedItem(displayedList[currentItemIndex + 1]);
                }
              }}
              className="moazen-widget flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border border-[#C6A04A] text-xs font-bold text-[#F8F5EA] disabled:opacity-40 cursor-pointer transition-all"
            >
              <span>الورد التالي</span>
              <ChevronLeft className="w-4 h-4 text-[#00CC8A]" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};


