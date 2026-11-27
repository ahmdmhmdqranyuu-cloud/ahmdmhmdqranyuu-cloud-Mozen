import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  X,
  Search,
  Heart,
  Share2,
  Copy,
  Check,
  Sparkles,
  Menu,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { DUAS_LIST } from '../../data/duasData';
import { DuaItem } from '../../types';
import { shareIslamicText, shareOrDownloadAsImageCard } from '../../utils/shareContent';

interface DuaModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const FAV_DUAS_STORAGE_KEY = 'moazen_fav_duas_v1';

export const DuaModal: React.FC<DuaModalProps> = ({ isOpen, onClose }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDua, setSelectedDua] = useState<DuaItem | null>(null);
  const [isIndexOpen, setIsIndexOpen] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FAV_DUAS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sharingCardId, setSharingCardId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(FAV_DUAS_STORAGE_KEY, JSON.stringify(favorites));
    } catch {}
  }, [favorites]);

  if (!isOpen) return null;

  const modernComprehensiveCategories = [
    'أدعية مبتكرة وجامعة',
    'أدعية تفريج الكرب',
    'أدعية الرزق والبركة',
    'أدعية الشفاء والعافية',
    'أدعية للأهل والذرية',
  ];

  const categories = [
    { id: 'all', label: 'جميع الأدعية', count: DUAS_LIST.length },
    { id: 'favorites', label: 'المفضلة ❤️', count: favorites.length },
    { id: 'أدعية قرآنية', label: 'أدعية قرآنية', count: DUAS_LIST.filter((d) => d.category === 'أدعية قرآنية').length },
    { id: 'أدعية نبوية', label: 'أدعية نبوية', count: DUAS_LIST.filter((d) => d.category === 'أدعية نبوية').length },
    {
      id: 'modern_all',
      label: 'أدعية حديثة وشاملة',
      count: DUAS_LIST.filter((d) => modernComprehensiveCategories.includes(d.category)).length,
    },
    { id: 'أدعية مبتكرة وجامعة', label: 'مناجاة وأدعية جامعة', count: DUAS_LIST.filter((d) => d.category === 'أدعية مبتكرة وجامعة').length },
    { id: 'أدعية تفريج الكرب', label: 'تفريج الكرب والهم', count: DUAS_LIST.filter((d) => d.category === 'أدعية تفريج الكرب').length },
    { id: 'أدعية الرزق والبركة', label: 'الرزق والبركة', count: DUAS_LIST.filter((d) => d.category === 'أدعية الرزق والبركة').length },
    { id: 'أدعية الشفاء والعافية', label: 'الشفاء والعافية', count: DUAS_LIST.filter((d) => d.category === 'أدعية الشفاء والعافية').length },
    { id: 'أدعية للأهل والذرية', label: 'الوالدين والأهل والذرية', count: DUAS_LIST.filter((d) => d.category === 'أدعية للأهل والذرية').length },
  ];

  const filteredDuas = DUAS_LIST.filter((d) => {
    const matchesCategory =
      selectedCategory === 'all'
        ? true
        : selectedCategory === 'favorites'
        ? favorites.includes(d.id)
        : selectedCategory === 'modern_all'
        ? modernComprehensiveCategories.includes(d.category)
        : d.category === selectedCategory;
    const matchesSearch =
      !searchQuery.trim() ||
      d.title.includes(searchQuery.trim()) ||
      d.arabic.includes(searchQuery.trim()) ||
      d.category.includes(searchQuery.trim());
    return matchesCategory && matchesSearch;
  });

  const toggleFavorite = (id: string) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopyDua = (dua: DuaItem) => {
    const text = `🤲 ${dua.title}\n\n${dua.arabic}\n\n📚 [${dua.source}]\n— تطبيق رفيق المسلم`;
    navigator.clipboard?.writeText(text);
    setCopiedId(dua.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleShareDua = async (dua: DuaItem) => {
    await shareIslamicText({
      title: dua.title,
      body: dua.arabic,
      source: dua.source,
      extraFooter: `القسم: ${dua.category} — اللهم تقبل منا ومنكم صالح الدعاء`,
    });
  };

  const handleShareDuaImage = async (dua: DuaItem) => {
    setSharingCardId(dua.id);
    try {
      await shareOrDownloadAsImageCard({
        categoryBadge: dua.category,
        title: dua.title,
        mainText: dua.arabic,
        referenceText: dua.source,
        accentColor: '#C6A04A',
      });
    } finally {
      setSharingCardId(null);
    }
  };

  const currentDuaIndex = selectedDua
    ? filteredDuas.findIndex((d) => d.id === selectedDua.id)
    : -1;

  return (
    <div className="fixed inset-0 z-50 muslim-plus-canvas flex flex-col overflow-x-hidden select-none animate-fadeIn text-[#F8F5EA]" dir="rtl">
      {/* Emerald Sanctuary Header + ☰ Index Button */}
      <div className="islamic-emerald-header text-white px-4 pt-5 pb-3 shadow-sm border-b-2 border-[#C6A04A] shrink-0">
        <div className="flex items-center justify-between gap-2 max-w-2xl mx-auto w-full mb-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => {
                if (selectedDua) {
                  setSelectedDua(null);
                } else {
                  onClose();
                }
              }}
              className="w-10 h-10 rounded-full bg-[#042B1E]/80 hover:bg-[#042B1E] border border-[#DFC477]/65 flex items-center justify-center text-[#00CC8A] transition-colors shrink-0 cursor-pointer"
              aria-label="رجوع"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold font-cairo text-[#F8F5EA] truncate">
                {selectedDua ? selectedDua.title : `فهرس الأدعية الشاملة (${DUAS_LIST.length} دعاء)`}
              </h2>
              <p className="text-[11px] text-[#CBEFE0] truncate">
                {selectedDua
                  ? `${selectedDua.category} • اضغط للعودة إلى فهرس الأدعية`
                  : 'فهرس رأسي منظم • اضغط على أي دعاء لفتح صفحته المستقلة'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {selectedDua && (
              <button
                onClick={() => setSelectedDua(null)}
                className="flex items-center gap-1 px-3 py-2 rounded-xl bg-[#00CC8A] hover:bg-[#3CE6AE] text-[#042B1E] text-xs font-black cursor-pointer"
              >
                <span>الفهرس</span>
              </button>
            )}
            <button
              onClick={() => setIsIndexOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#042B1E]/80 hover:bg-[#042B1E] text-[#DFC477] border border-[#DFC477]/55 transition-colors cursor-pointer"
              aria-label="أبواب الأدعية"
            >
              <Menu className="w-4 h-4 text-[#00CC8A]" />
              <span className="text-xs font-bold">الأبواب</span>
            </button>
          </div>
        </div>

        {/* Search & Category Pills only in Vertical Index View */}
        {!selectedDua && (
          <>
            <div className="max-w-2xl mx-auto w-full relative mb-2">
              <Search className="w-4 h-4 text-[#00CC8A] absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="ابحث في فهرس الأدعية (160+ دعاء قرآني ونبوي وشامل)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pr-10 pl-8 py-2 text-xs bg-[#042B1E] border border-[#C6A04A]/60 rounded-xl focus:outline-none focus:border-[#00CC8A] text-[#F8F5EA] placeholder-[#CBEFE0]/55"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#DFC477] hover:text-[#00CC8A]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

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
                        : 'bg-[#042B1E]/75 text-[#CBEFE0] border-[#C6A04A]/45 hover:border-[#00CC8A]'
                    }`}
                  >
                    {cat.label} ({cat.count})
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Collapsible ☰ Index Drawer */}
      {isIndexOpen && (
        <div className="fixed inset-0 z-50 bg-[#042B1E]/80 backdrop-blur-xs flex justify-end animate-fadeIn">
          <div className="w-full max-w-sm bg-[#042B1E] border-r-2 border-[#DFC477] h-full flex flex-col shadow-2xl overflow-hidden text-[#F8F5EA]">
            <div className="p-4 islamic-emerald-header border-b-2 border-[#C6A04A] flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <Menu className="w-5 h-5 text-[#00CC8A]" />
                <h3 className="font-bold text-base text-[#DFC477]">فهرس أبواب الأدعية ({DUAS_LIST.length})</h3>
              </div>
              <button
                onClick={() => setIsIndexOpen(false)}
                className="w-8 h-8 rounded-full bg-[#042B1E]/85 border border-[#DFC477]/55 flex items-center justify-center text-[#DFC477] hover:bg-[#042B1E] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {categories.map((cat, idx) => {
                const isSelected = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => {
                      setSelectedCategory(cat.id);
                      setSelectedDua(null);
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
                      {cat.count} دعاء
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 1: ORGANIZED VERTICAL INDEX OF DUAS */}
      {!selectedDua ? (
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-2.5 pb-24 max-w-2xl mx-auto w-full">
          <div className="moazen-widget rounded-2xl p-3 shadow-xs border border-[#C6A04A] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#00CC8A]" />
              <span className="text-xs font-bold text-[#DFC477]">
                الفهرس الرأسي: {categories.find((c) => c.id === selectedCategory)?.label || 'جميع الأدعية'} ({filteredDuas.length})
              </span>
            </div>
            <span className="text-[11px] text-[#CBEFE0]/80">اضغط على أي دعاء لفتحه</span>
          </div>

          {filteredDuas.length === 0 ? (
            <div className="moazen-widget rounded-2xl p-10 text-center text-[#CBEFE0]/80 text-xs border border-[#C6A04A]/60">
              لا توجد أدعية مطابقة للبحث في هذا القسم
            </div>
          ) : (
            filteredDuas.map((dua, idx) => {
              const isFav = favorites.includes(dua.id);
              return (
                <div
                  key={dua.id}
                  onClick={() => setSelectedDua(dua)}
                  className="moazen-widget w-full text-right p-3.5 rounded-2xl border border-[#C6A04A]/65 hover:border-[#00CC8A] shadow-xs transition-all flex items-center justify-between gap-3 cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/50 font-bold text-xs flex items-center justify-center shrink-0">
                      {idx + 1}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-xs sm:text-sm font-bold text-[#F8F5EA] group-hover:text-[#00CC8A] transition-colors">
                          {dua.title}
                        </h3>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#042B1E] text-[#00CC8A] border border-[#C6A04A]/45">
                          {dua.category}
                        </span>
                      </div>
                      <p className="text-xs text-[#CBEFE0]/85 font-amiri line-clamp-1 mt-0.5">
                        {dua.arabic}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(dua.id);
                      }}
                      className={`p-2 rounded-xl transition-colors cursor-pointer border ${
                        isFav
                          ? 'bg-[#042B1E] text-[#DFC477] border-[#DFC477]'
                          : 'bg-[#042B1E]/75 text-[#CBEFE0]/65 border-[#C6A04A]/40 hover:text-[#DFC477]'
                      }`}
                      title="المفضلة"
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-[#DFC477]' : ''}`} />
                    </button>
                    <ChevronLeft className="w-4 h-4 text-[#DFC477] group-hover:text-[#00CC8A] transition-colors" />
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* VIEW 2: INDEPENDENT DEDICATED DETAIL PAGE FOR SELECTED DUA */
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-4 pb-24 max-w-2xl mx-auto w-full animate-fadeIn">
          {/* Top Back Bar */}
          <div className="moazen-widget rounded-2xl p-3 border border-[#C6A04A] shadow-xs flex items-center justify-between">
            <button
              onClick={() => setSelectedDua(null)}
              className="moazen-widget-sub flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[#DFC477] text-xs font-bold cursor-pointer transition-colors"
            >
              <ChevronRight className="w-4 h-4 text-[#00CC8A]" />
              <span>العودة إلى فهرس الأدعية ({filteredDuas.length})</span>
            </button>
            <span className="text-xs font-bold text-[#00CC8A] bg-[#042B1E] border border-[#C6A04A]/45 px-3 py-1 rounded-full">
              {selectedDua.category}
            </span>
          </div>

          {/* Main Dua Card */}
          <div className="moazen-widget moazen-widget-featured p-6 rounded-3xl shadow-sm space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-[#C6A04A]/35 pb-3">
              <div>
                <span className="text-[11px] text-[#00CC8A] font-bold block">
                  الدعاء رقم {currentDuaIndex + 1} من {filteredDuas.length}
                </span>
                <h3 className="text-base sm:text-lg font-black text-[#DFC477] font-cairo mt-0.5">
                  {selectedDua.title}
                </h3>
              </div>

              <button
                onClick={() => toggleFavorite(selectedDua.id)}
                className={`p-2.5 rounded-xl transition-colors cursor-pointer border ${
                  favorites.includes(selectedDua.id)
                    ? 'bg-[#042B1E] text-[#DFC477] border-[#DFC477]'
                    : 'bg-[#042B1E]/75 text-[#CBEFE0]/65 border-[#C6A04A]/40 hover:text-[#DFC477]'
                }`}
                title="إضافة للمفضلة"
              >
                <Heart className={`w-5 h-5 ${favorites.includes(selectedDua.id) ? 'fill-[#DFC477]' : ''}`} />
              </button>
            </div>

            <div className="bg-[#042B1E] p-5 sm:p-6 rounded-2xl border border-[#DFC477]/65 shadow-inner">
              <p className="text-xl sm:text-2xl font-bold font-amiri text-[#F8F5EA] leading-[2.2] text-center break-words">
                « {selectedDua.arabic} »
              </p>
            </div>

            <div className="bg-[#042B1E]/85 flex items-center justify-between text-xs text-[#CBEFE0] px-4 py-2.5 rounded-xl border border-[#C6A04A]/45">
              <span>
                <strong className="text-[#DFC477]">المصدر:</strong> {selectedDua.source}
              </span>
              <span className="text-[#00CC8A] font-bold">اللهم آمين</span>
            </div>

            {/* Action Buttons: 5-Offline-Background Image Share, Text Share, Copy */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
              <button
                onClick={() => handleShareDuaImage(selectedDua)}
                disabled={sharingCardId === selectedDua.id}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-gradient-to-r from-[#C6A04A] to-[#DFC477] hover:brightness-105 text-[#042B1E] text-xs font-black transition-all cursor-pointer shadow-xs"
              >
                <ImageIcon className="w-4 h-4" />
                <span>مشاركة كبطاقة (5 خلفيات)</span>
              </button>

              <button
                onClick={() => handleShareDua(selectedDua)}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#00CC8A] hover:bg-[#3CE6AE] text-[#042B1E] text-xs font-black transition-all cursor-pointer shadow-xs"
              >
                <Share2 className="w-4 h-4" />
                <span>مشاركة النص</span>
              </button>

              <button
                onClick={() => handleCopyDua(selectedDua)}
                className="moazen-widget-sub flex items-center justify-center gap-2 py-3 px-4 rounded-2xl text-[#DFC477] border border-[#C6A04A]/60 text-xs font-bold transition-all cursor-pointer"
              >
                {copiedId === selectedDua.id ? (
                  <>
                    <Check className="w-4 h-4 text-[#00CC8A]" />
                    <span className="text-[#00CC8A]">تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>نسخ الدعاء</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Previous / Next Navigation between Duas */}
          <div className="grid grid-cols-2 gap-3">
            <button
              disabled={currentDuaIndex <= 0}
              onClick={() => {
                if (currentDuaIndex > 0) {
                  setSelectedDua(filteredDuas[currentDuaIndex - 1]);
                }
              }}
              className="moazen-widget flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border border-[#C6A04A] text-xs font-bold text-[#F8F5EA] disabled:opacity-40 cursor-pointer transition-all"
            >
              <ChevronRight className="w-4 h-4 text-[#DFC477]" />
              <span>الدعاء السابق</span>
            </button>

            <button
              disabled={currentDuaIndex < 0 || currentDuaIndex >= filteredDuas.length - 1}
              onClick={() => {
                if (currentDuaIndex >= 0 && currentDuaIndex < filteredDuas.length - 1) {
                  setSelectedDua(filteredDuas[currentDuaIndex + 1]);
                }
              }}
              className="moazen-widget flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border border-[#C6A04A] text-xs font-bold text-[#F8F5EA] disabled:opacity-40 cursor-pointer transition-all"
            >
              <span>الدعاء التالي</span>
              <ChevronLeft className="w-4 h-4 text-[#DFC477]" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};


