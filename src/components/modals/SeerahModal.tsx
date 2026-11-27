import React, { useState, useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  Search,
  X,
  CheckCircle2,
  Sparkles,
  Share2,
  Copy,
  Check,
  Image as ImageIcon,
  ChevronLeft,
  Award,
} from 'lucide-react';
import { SEERAH_EXPANDED_DATA, SeerahSectionItem } from '../../data/seerahExpandedData';
import { shareIslamicText, shareOrDownloadAsImageCard } from '../../utils/shareContent';

interface SeerahModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type CategoryTab =
  | 'all'
  | 'seerah'
  | 'battles'
  | 'wives'
  | 'children'
  | 'relatives'
  | 'sahaba'
  | 'sahabiyat';

export function SeerahModal({ isOpen, onClose }: SeerahModalProps) {
  const [activeCategory, setActiveCategory] = useState<CategoryTab>('all');
  const [selectedItem, setSelectedItem] = useState<SeerahSectionItem | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showFullLineageOnIndex, setShowFullLineageOnIndex] = useState<boolean>(false);

  const filteredItems = useMemo(() => {
    return SEERAH_EXPANDED_DATA.filter((item) => {
      const matchesCategory = activeCategory === 'all' || item.category === activeCategory;
      if (!searchQuery.trim()) return matchesCategory;
      const q = searchQuery.trim();
      return (
        matchesCategory &&
        (item.title.includes(q) ||
          item.subtitle.includes(q) ||
          item.summary.includes(q) ||
          item.details.some((d) => d.includes(q)))
      );
    });
  }, [activeCategory, searchQuery]);

  const lineageItem = useMemo(
    () => SEERAH_EXPANDED_DATA.find((i) => i.id === 'seerah-lineage') || SEERAH_EXPANDED_DATA[0],
    []
  );

  if (!isOpen) return null;

  const categories: { id: CategoryTab; label: string; count: number }[] = [
    { id: 'all', label: 'الكل', count: SEERAH_EXPANDED_DATA.length },
    {
      id: 'seerah',
      label: 'فصول السيرة ﷺ',
      count: SEERAH_EXPANDED_DATA.filter((i) => i.category === 'seerah').length,
    },
    {
      id: 'battles',
      label: 'الغزوات',
      count: SEERAH_EXPANDED_DATA.filter((i) => i.category === 'battles').length,
    },
    {
      id: 'wives',
      label: 'زوجات النبي ﷺ',
      count: SEERAH_EXPANDED_DATA.filter((i) => i.category === 'wives').length,
    },
    {
      id: 'children',
      label: 'الأبناء والبنات',
      count: SEERAH_EXPANDED_DATA.filter((i) => i.category === 'children').length,
    },
    {
      id: 'relatives',
      label: 'الأقارب والعائلة',
      count: SEERAH_EXPANDED_DATA.filter((i) => i.category === 'relatives').length,
    },
    {
      id: 'sahaba',
      label: 'الصحابة',
      count: SEERAH_EXPANDED_DATA.filter((i) => i.category === 'sahaba').length,
    },
    {
      id: 'sahabiyat',
      label: 'الصحابيات',
      count: SEERAH_EXPANDED_DATA.filter((i) => i.category === 'sahabiyat').length,
    },
  ];

  const handleCopy = (item: SeerahSectionItem) => {
    const text = `${item.title}\n${item.subtitle}\n\n${item.summary}\n\n${item.details.join('\n• ')}\n\nمن تطبيق رفيق المسلم`;
    navigator.clipboard?.writeText(text);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleShare = async (item: SeerahSectionItem) => {
    await shareIslamicText({
      title: item.title,
      body: `${item.summary}\n\n${item.details.join('\n• ')}`,
      source: `${item.categoryLabel} • ${item.eraOrTitle}`,
      extraFooter: item.lessons[0] ? `العبرة: ${item.lessons[0]}` : undefined,
    });
  };

  const handleShareImage = async (item: SeerahSectionItem) => {
    await shareOrDownloadAsImageCard({
      categoryBadge: item.categoryLabel,
      title: item.title,
      mainText: item.summary,
      referenceText: item.subtitle,
      accentColor: '#C6A04A',
    });
  };

  // ==================== INDEPENDENT DETAIL PAGE ====================
  if (selectedItem) {
    const currentIndex = SEERAH_EXPANDED_DATA.findIndex((i) => i.id === selectedItem.id);
    const prevItem = currentIndex > 0 ? SEERAH_EXPANDED_DATA[currentIndex - 1] : null;
    const nextItem =
      currentIndex < SEERAH_EXPANDED_DATA.length - 1
        ? SEERAH_EXPANDED_DATA[currentIndex + 1]
        : null;

    return (
      <div
        className="fixed inset-0 z-50 muslim-plus-canvas flex flex-col overflow-x-hidden animate-fadeIn"
        dir="rtl"
      >
        {/* Independent Detail Page Header */}
        <div className="islamic-emerald-header text-white px-4 pt-5 pb-3.5 shadow-xs border-b-2 border-[#C6A04A] shrink-0">
          <div className="flex items-center justify-between gap-2 max-w-2xl mx-auto w-full">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => setSelectedItem(null)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#042B1E]/75 hover:bg-[#042B1E] border border-[#DFC477]/65 text-[#00CC8A] font-bold text-xs transition-colors cursor-pointer shrink-0"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة للفهرس</span>
              </button>
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-[#DFC477] block">
                  {selectedItem.categoryLabel} • {selectedItem.eraOrTitle}
                </span>
                <h2 className="text-sm sm:text-base font-bold font-cairo text-[#F8F5EA] truncate">
                  {selectedItem.title}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => handleShareImage(selectedItem)}
                className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-gradient-to-r from-[#C6A04A] to-[#DFC477] text-[#042B1E] text-xs font-black transition-colors cursor-pointer shadow-xs"
                title="مشاركة بـ 5 خلفيات إسلامية دون إنترنت"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">بطاقة مصورة</span>
              </button>
              <button
                onClick={() => handleShare(selectedItem)}
                className="p-2 rounded-xl bg-[#042B1E]/75 hover:bg-[#042B1E] border border-[#DFC477]/55 text-[#00CC8A] transition-colors cursor-pointer"
                title="مشاركة النص"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Independent Detail Page Content */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-4 pb-20 max-w-2xl mx-auto w-full">
          {/* Title & Summary Card */}
          <div className="islamic-arch-card moazen-widget-featured rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="px-3 py-1 rounded-full bg-[#042B1E] text-[#00CC8A] border border-[#C6A04A]/45 text-xs font-bold">
                {selectedItem.categoryLabel} • {selectedItem.eraOrTitle}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => handleCopy(selectedItem)}
                  className="moazen-widget-sub p-2 rounded-xl text-[#DFC477] border border-[#C6A04A]/45 transition-colors cursor-pointer"
                  title="نسخ"
                >
                  {copiedId === selectedItem.id ? (
                    <Check className="w-4 h-4 text-[#00CC8A]" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={() => handleShareImage(selectedItem)}
                  className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#C6A04A] to-[#DFC477] text-[#042B1E] text-xs font-black flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>مشاركة بـ 5 خلفيات</span>
                </button>
              </div>
            </div>

            <h3 className="text-xl font-bold font-amiri text-[#DFC477] mb-1.5 leading-relaxed">
              {selectedItem.title}
            </h3>
            <p className="text-xs font-bold text-[#00CC8A] mb-3">{selectedItem.subtitle}</p>
            <p className="moazen-widget-sub text-sm text-[#F8F5EA] leading-loose p-3.5 rounded-xl border border-[#C6A04A]/40">
              {selectedItem.summary}
            </p>
          </div>

          {/* Detailed Narrative Card */}
          <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-[#C6A04A]/45">
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-[#C6A04A]/35">
              <BookOpen className="w-4 h-4 text-[#00CC8A]" />
              <h4 className="font-bold text-sm text-[#DFC477]">التفاصيل والأحداث الكاملة</h4>
            </div>
            <div className="space-y-3">
              {selectedItem.details.map((paragraph, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#042B1E] text-[#00CC8A] text-xs font-bold flex items-center justify-center shrink-0 mt-1 border border-[#C6A04A]/45">
                    {i + 1}
                  </span>
                  <p className="text-sm text-[#F8F5EA] leading-loose flex-1">{paragraph}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Key Stances Card */}
          <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-[#C6A04A]/45">
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-[#C6A04A]/35">
              <Sparkles className="w-4 h-4 text-[#DFC477]" />
              <h4 className="font-bold text-sm text-[#DFC477]">مواقف خالدة ومآثر عظيمة</h4>
            </div>
            <div className="space-y-2.5">
              {selectedItem.keyStances.map((stance, i) => (
                <div
                  key={i}
                  className="moazen-widget-sub p-3 rounded-xl border border-[#C6A04A]/35 text-sm text-[#F8F5EA] leading-relaxed"
                >
                  • {stance}
                </div>
              ))}
            </div>
          </div>

          {/* Lessons Learned Card */}
          <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-[#C6A04A]/45">
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-[#C6A04A]/35">
              <CheckCircle2 className="w-4 h-4 text-[#00CC8A]" />
              <h4 className="font-bold text-sm text-[#DFC477]">الدروس والعبر المستفادة</h4>
            </div>
            <div className="space-y-2">
              {selectedItem.lessons.map((lesson, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 text-sm text-[#F8F5EA] leading-relaxed"
                >
                  <span className="text-[#C6A04A] font-bold">✦</span>
                  <span>{lesson}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Next / Previous Navigation Card */}
          <div className="moazen-widget rounded-2xl p-3.5 shadow-xs border border-[#C6A04A]/45 flex items-center justify-between gap-3">
            <button
              onClick={() => prevItem && setSelectedItem(prevItem)}
              disabled={!prevItem}
              className="moazen-widget-sub flex-1 py-2.5 px-3 rounded-xl border border-[#C6A04A]/45 disabled:opacity-40 text-xs font-bold text-[#F8F5EA] transition-colors text-right truncate cursor-pointer"
            >
              السابق: {prevItem ? prevItem.title : 'البداية'}
            </button>
            <button
              onClick={() => nextItem && setSelectedItem(nextItem)}
              disabled={!nextItem}
              className="flex-1 py-2.5 px-3 rounded-xl bg-[#00CC8A] hover:bg-[#3CE6AE] disabled:opacity-40 text-xs font-black text-[#042B1E] transition-colors text-left truncate cursor-pointer"
            >
              التالي: {nextItem ? nextItem.title : 'النهاية'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== MAIN PAGE: VERTICAL INDEX + PROPHET'S FULL LINEAGE CARD ====================
  return (
    <div
      className="fixed inset-0 z-50 muslim-plus-canvas flex flex-col overflow-x-hidden animate-fadeIn"
      dir="rtl"
    >
      {/* Header */}
      <div className="islamic-emerald-header text-white px-4 pt-5 pb-3 shadow-xs border-b-2 border-[#C6A04A] shrink-0">
        <div className="max-w-2xl mx-auto w-full space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <button
                onClick={onClose}
                className="w-10 h-10 rounded-full bg-[#042B1E]/75 hover:bg-[#042B1E] border border-[#DFC477]/65 flex items-center justify-center text-[#00CC8A] transition-colors cursor-pointer"
                aria-label="رجوع"
              >
                <ArrowRight className="w-5 h-5" />
              </button>
              <div>
                <h2 className="text-base sm:text-lg font-bold font-cairo text-[#F8F5EA]">
                  فهرس موسوعة السيرة النبوية الشريفة
                </h2>
                <p className="text-[11px] text-[#CBEFE0]">
                  النسب الشريف لآدم • الغزوات • جميع الزوجات والأبناء والأقارب • اضغط لفتح الصفحة المستقلة
                </p>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#042B1E]/80 text-[#DFC477] border border-[#C6A04A]/50 shrink-0">
              {filteredItems.length} موضوع
            </span>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#00CC8A] absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث في السيرة، الغزوات، الزوجات، الأبناء والبنات، الأقارب..."
              className="w-full bg-[#042B1E] border border-[#C6A04A]/55 rounded-xl py-2 pr-9 pl-8 text-xs text-[#F8F5EA] placeholder-[#CBEFE0]/55 focus:outline-none focus:border-[#00CC8A]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#DFC477] hover:text-[#00CC8A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Category Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border cursor-pointer ${
                  activeCategory === cat.id
                    ? 'bg-[#00CC8A] text-[#042B1E] border-[#DFC477] font-black shadow-xs'
                    : 'bg-[#042B1E]/75 text-[#CBEFE0] border-[#C6A04A]/45 hover:bg-[#042B1E]'
                }`}
              >
                {cat.label} ({cat.count})
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Scrollable Vertical Index */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 pb-20 max-w-2xl mx-auto w-full">
        {/* Prominent Identification Card of the Prophet's Full Name & Lineage up to Adam (AS) */}
        <div className="islamic-arch-card moazen-widget-featured rounded-2xl p-4 shadow-md relative overflow-hidden">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#042B1E] border border-[#C6A04A] flex items-center justify-center text-[#DFC477] shrink-0">
                <Award className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] font-bold text-[#00CC8A] block">
                  بطاقة تعريفية شاملة • سيد ولد آدم ﷺ
                </span>
                <h3 className="text-sm sm:text-base font-bold font-cairo text-[#DFC477]">
                  اسم ونسب النبي محمد ﷺ الكامل إلى آدم عليه السلام
                </h3>
              </div>
            </div>

            <button
              onClick={() => setSelectedItem(lineageItem)}
              className="px-2.5 py-1.5 rounded-xl bg-[#00CC8A] hover:bg-[#3CE6AE] text-[#042B1E] font-black text-[11px] transition-colors shrink-0 cursor-pointer"
            >
              صفحة النسب الكاملة
            </button>
          </div>

          <div className="moazen-widget-sub rounded-xl p-3 text-right space-y-1.5 border border-[#C6A04A]/40">
            <p className="text-xs sm:text-sm font-quran text-[#F8F5EA] leading-relaxed">
              <strong className="text-[#DFC477]">من محمد ﷺ إلى عدنان:</strong> هُوَ أَبُو القَاسِمِ مُحَمَّدٌ ﷺ بنُ عَبْدِ اللهِ بنِ عَبْدِ المُطَّلِبِ بنِ هَاشِمٍ بنِ عَبْدِ مَنَافٍ بنِ قُصَيٍّ بنِ كِلَابِ بنِ مُرَّةَ بنِ كَعْبِ بنِ لُؤَيِّ بنِ غَالِبِ بنِ فِهْرٍ (قُرَيْش) بنِ مَالِكِ بنِ النَّضْرِ بنِ كِنَانَةَ بنِ خُزَيْمَةَ بنِ مُدْرِكَةَ بنِ إِلْيَاسَ بنِ مُضَرَ بنِ نِزَارِ بنِ مَعَدِّ بنِ عَدْنَانَ.
            </p>
            {showFullLineageOnIndex ? (
              <>
                <p className="text-xs sm:text-sm font-quran text-[#F8F5EA] leading-relaxed pt-1 border-t border-[#C6A04A]/25">
                  <strong className="text-[#DFC477]">من عدنان إلى إبراهيم الخليل:</strong> بنِ أُدَدَ بنِ الهَمَيْسَعِ بنِ سَلَامَانَ بنِ عَوْصِ بنِ بُوزِ بنِ قَمْوَالِ بنِ أُبَيِّ بنِ عَوَّامِ بنِ نَاشِدِ بنِ حَزَا بنِ بَلْدَاسِ بنِ يَدْلَافِ بنِ طَابِخِ بنِ جَاحِمِ بنِ نَاحِشِ بنِ مَاخِي بنِ عَيْفِي بنِ عَبْقَرِ بنِ عُبَيْدِ بنِ الدُّعَا بنِ حَمْدَانَ بنِ سَنْبَرِ بنِ يَثْرِبِي بنِ يَحْزُنَ بنِ يَلْحَنَ بنِ أَرْعَوَى بنِ عَيْضِ بنِ دَيْشَانَ بنِ عَيْصَرِ بنِ أَفْنَادِ بنِ أَيْهَامِ بنِ مُقْصِرِ بنِ نَاحِثِ بنِ زَارِحِ بنِ سُمَيِّ بنِ مُزِّي بنِ عَوْصَةَ بنِ عَرَامِ بنِ قَيْدَارَ بنِ إِسْمَاعِيلَ الذَّبِيحِ بنِ إِبْرَاهِيمَ خَلِيلِ الرَّحْمَنِ عليهما السلام.
                </p>
                <p className="text-xs sm:text-sm font-quran text-[#F8F5EA] leading-relaxed pt-1 border-t border-[#C6A04A]/25">
                  <strong className="text-[#DFC477]">من إبراهيم إلى آدم عليه السلام:</strong> بنِ تَارَحَ بنِ نَاحُورَ بنِ سَارُوغَ بنِ رَعُو بنِ فَالِغَ بنِ عَابِرَ بنِ شَالِخَ بنِ أَرْفَخْشَذَ بنِ سَامِ بنِ نُوحٍ بنِ لَامَكَ بنِ مَتُّوشَلَخَ بنِ أَخْنُوخَ (إِدْرِيسَ) بنِ يَرْدَ بنِ مَهْلَائِيلَ بنِ قَيْنَانَ بنِ أَنُوشَ بنِ شِيثَ بنِ آدَمَ أَبِي البَشَرِ عَلَيْهِ السَّلَامُ.
                </p>
              </>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-2 mt-2.5">
            <button
              onClick={() => setShowFullLineageOnIndex(!showFullLineageOnIndex)}
              className="text-[11px] font-bold text-[#00CC8A] hover:underline cursor-pointer"
            >
              {showFullLineageOnIndex
                ? 'طي سلسلة النسب إلى آدم عليه السلام ▲'
                : 'عرض سلسلة النسب الكاملة إلى آدم عليه السلام ▼'}
            </button>
            <button
              onClick={() => handleShareImage(lineageItem)}
              className="flex items-center gap-1 text-[11px] font-bold bg-[#042B1E] hover:bg-[#00CC8A] hover:text-[#042B1E] px-2.5 py-1 rounded-lg text-[#DFC477] border border-[#C6A04A]/45 transition-colors cursor-pointer"
            >
              <ImageIcon className="w-3 h-3" />
              <span>مشاركة بطاقة النسب</span>
            </button>
          </div>
        </div>

        {/* Organized Vertical Index (فهرس رأسي منظم: عنصر تحت الآخر) */}
        <div className="space-y-2">
          {filteredItems.map((item, idx) => (
            <button
              key={item.id}
              onClick={() => setSelectedItem(item)}
              className="moazen-widget w-full text-right rounded-2xl p-3.5 border border-[#C6A04A]/45 hover:border-[#00CC8A] shadow-2xs hover:shadow-md transition-all flex items-center justify-between gap-3 cursor-pointer group"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <span className="w-8 h-8 rounded-xl bg-[#042B1E] text-[#DFC477] group-hover:bg-[#00CC8A] group-hover:text-[#042B1E] text-xs font-black flex items-center justify-center shrink-0 mt-0.5 transition-colors border border-[#C6A04A]/45">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap mb-1">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#042B1E] text-[#00CC8A] border border-[#C6A04A]/40">
                      {item.categoryLabel}
                    </span>
                    <span className="text-[10px] font-medium text-[#CBEFE0]/70">
                      {item.eraOrTitle}
                    </span>
                  </div>
                  <h4 className="font-bold text-xs sm:text-sm font-cairo text-[#F8F5EA] group-hover:text-[#00CC8A] leading-snug">
                    {item.title}
                  </h4>
                  <p className="text-[11px] text-[#CBEFE0]/75 line-clamp-1 mt-0.5">
                    {item.subtitle}
                  </p>
                </div>
              </div>

              <div className="w-8 h-8 rounded-full bg-[#042B1E] group-hover:bg-[#00CC8A] flex items-center justify-center text-[#DFC477] group-hover:text-[#042B1E] shrink-0 transition-colors border border-[#C6A04A]/40">
                <ChevronLeft className="w-4 h-4" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
