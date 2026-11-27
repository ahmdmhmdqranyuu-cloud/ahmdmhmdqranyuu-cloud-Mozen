import React, { useState, useMemo } from 'react';
import {
  ArrowRight,
  X,
  CheckCircle2,
  XCircle,
  Award,
  RotateCcw,
  BookOpen,
  Search,
  Trophy,
  Menu,
  Share2,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { ISLAMIC_QUIZ, QuizQuestion } from '../../data/suggestionsData';
import { soundService } from '../../utils/audioPlayer';
import { shareIslamicText, shareOrDownloadAsImageCard } from '../../utils/shareContent';
import { userStatsTracker } from '../../utils/userStatsTracker';

interface QuizModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const QUIZ_STORAGE_KEY = 'moazen_quiz_stats_v2';

export const QuizModal: React.FC<QuizModalProps> = ({ isOpen, onClose }) => {
  const [screenMode, setScreenMode] = useState<'index' | 'quiz' | 'question-detail'>('index');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedQuestion, setSelectedQuestion] = useState<QuizQuestion | null>(null);
  const [isIndexOpen, setIsIndexOpen] = useState(false);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [isQuizComplete, setIsQuizComplete] = useState(false);
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(QUIZ_STORAGE_KEY);
      return saved ? JSON.parse(saved).bestScore || 0 : 0;
    } catch {
      return 0;
    }
  });

  const handleShareQuestion = async (q: QuizQuestion) => {
    await shareIslamicText({
      title: `سؤال وجواب في ${q.categoryLabel}`,
      body: `❓ السؤال: ${q.question}\n\n✅ الإجابة الصحيحة: ${q.options[q.correctIndex]}\n\n💡 الفائدة العلمية: ${q.explanation}`,
      source: 'موسوعة المسابقات الإسلامية - تطبيق رفيق المسلم',
    });
  };

  const handleShareQuestionCard = async (q: QuizQuestion) => {
    await shareOrDownloadAsImageCard({
      categoryBadge: `مسابقة وموسوعة • ${q.categoryLabel}`,
      title: q.question,
      mainText: `الإجابة الصحيحة: ${q.options[q.correctIndex]}\n\n${q.explanation}`,
      referenceText: 'موسوعة المسابقات الإسلامية - تطبيق رفيق المسلم',
    });
  };

  const categories = [
    { id: 'all', label: 'جميع الأقسام', desc: 'اختبر معلوماتك في كافة علوم القرآن والسنة والسيرة والفقه', count: ISLAMIC_QUIZ.length },
    { id: 'quran', label: 'القرآن الكريم وعلومه', desc: 'أسئلة حول سور القرآن وآياته وأسباب النزول والفضائل', count: ISLAMIC_QUIZ.filter((q) => q.category === 'quran').length },
    { id: 'hadith', label: 'الحديث النبوي الشريف', desc: 'أسئلة في جوامع الكلم وكتب السنة والرواة', count: ISLAMIC_QUIZ.filter((q) => q.category === 'hadith').length },
    { id: 'sunnah', label: 'السيرة النبوية والسنن', desc: 'محطات حياة النبي ﷺ وغزواته وسننه اليومية', count: ISLAMIC_QUIZ.filter((q) => q.category === 'sunnah').length },
    { id: 'prophets', label: 'الأنبياء والمرسلون', desc: 'قصص ومعجزات أنبياء الله ورسله عليهم السلام', count: ISLAMIC_QUIZ.filter((q) => q.category === 'prophets').length },
    { id: 'fiqh', label: 'الفقه والعبادات', desc: 'أحكام الطهارة والصلاة والصيام والزكاة والحج', count: ISLAMIC_QUIZ.filter((q) => q.category === 'fiqh').length },
    { id: 'companions', label: 'الصحابة والتاريخ الإسلامي', desc: 'مناقب الصحابة الكرام والفتوحات الإسلامية', count: ISLAMIC_QUIZ.filter((q) => q.category === 'companions').length },
  ];

  const filteredQuestions = useMemo(() => {
    return ISLAMIC_QUIZ.filter((q) => {
      const matchesCat = selectedCategory === 'all' || q.category === selectedCategory;
      const matchesSearch =
        !searchQuery.trim() ||
        q.question.includes(searchQuery.trim()) ||
        q.explanation.includes(searchQuery.trim()) ||
        q.options.some((o) => o.includes(searchQuery.trim()));
      return matchesCat && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  if (!isOpen) return null;

  const currentQ = filteredQuestions[currentQIndex] || filteredQuestions[0];

  const handleSelectOption = (index: number) => {
    if (isAnswered || !currentQ) return;
    setSelectedOption(index);
    setIsAnswered(true);

    if (index === currentQ.correctIndex) {
      userStatsTracker.recordQuizAnswer(currentQ.id, true);
      soundService.playSuccessCelebration();
      const nextScore = score + 1;
      setScore(nextScore);
      if (nextScore > bestScore) {
        setBestScore(nextScore);
        try {
          localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify({ bestScore: nextScore }));
        } catch {}
      }
    } else {
      soundService.playTasbihClick();
    }
  };

  const handleNext = () => {
    if (currentQIndex < filteredQuestions.length - 1) {
      setCurrentQIndex((idx) => idx + 1);
      setSelectedOption(null);
      setIsAnswered(false);
    } else {
      setIsQuizComplete(true);
      soundService.playSuccessCelebration();
      confetti({
        particleCount: 100,
        spread: 80,
        origin: { y: 0.6 },
      });
    }
  };

  const handleRestart = () => {
    userStatsTracker.recordQuizSessionStarted();
    setCurrentQIndex(0);
    setSelectedOption(null);
    setIsAnswered(false);
    setScore(0);
    setIsQuizComplete(false);
  };

  const startCategoryQuiz = (catId: string) => {
    userStatsTracker.recordQuizSessionStarted();
    setSelectedCategory(catId);
    setCurrentQIndex(0);
    setSelectedOption(null);
    setIsAnswered(false);
    setScore(0);
    setIsQuizComplete(false);
    setScreenMode('quiz');
  };

  const currentDetailIdx = selectedQuestion
    ? filteredQuestions.findIndex((q) => q.id === selectedQuestion.id)
    : -1;

  return (
    <div className="fixed inset-0 z-50 muslim-plus-canvas flex flex-col overflow-x-hidden select-none animate-fadeIn" dir="rtl">
      {/* Islamic Emerald Header */}
      <div className="islamic-emerald-header text-white px-4 pt-5 pb-3.5 shadow-sm border-b-2 border-[#C6A04A] shrink-0">
        <div className="flex items-center justify-between gap-2 max-w-2xl mx-auto w-full">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => {
                if (screenMode !== 'index') {
                  setScreenMode('index');
                  setSelectedQuestion(null);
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
                {screenMode === 'index'
                  ? `فهرس المسابقات والموسوعة (${ISLAMIC_QUIZ.length} سؤال)`
                  : screenMode === 'quiz'
                  ? `مسابقة: ${categories.find((c) => c.id === selectedCategory)?.label}`
                  : `تفاصيل السؤال • ${selectedQuestion?.categoryLabel}`}
              </h2>
              <p className="text-[11px] text-[#CBEFE0] truncate">
                {screenMode === 'index'
                  ? 'فهرس رأسي منظم للأقسام والأسئلة • اضغط لفتح صفحة مستقلة'
                  : 'صفحة مستقلة • اضغط للعودة إلى فهرس المسابقات'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {screenMode !== 'index' && (
              <button
                onClick={() => {
                  setScreenMode('index');
                  setSelectedQuestion(null);
                }}
                className="flex items-center gap-1 px-3 py-2 rounded-xl bg-[#00CC8A] hover:bg-[#3CE6AE] text-[#042B1E] border border-[#DFC477] text-xs font-black cursor-pointer shadow-xs"
              >
                <span>الفهرس</span>
              </button>
            )}
            <button
              onClick={() => setIsIndexOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#042B1E]/75 hover:bg-[#042B1E] text-[#DFC477] border border-[#DFC477]/60 transition-colors cursor-pointer"
              aria-label="فهرس المسابقات"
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
          <div className="w-full max-w-sm bg-[#042B1E] border-r-2 border-[#C6A04A] h-full flex flex-col shadow-2xl overflow-hidden">
            <div className="islamic-emerald-header p-4 border-b border-[#C6A04A] flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <Menu className="w-5 h-5 text-[#00CC8A]" />
                <h3 className="font-bold text-base text-[#F8F5EA]">فهرس أقسام المسابقة</h3>
              </div>
              <button
                onClick={() => setIsIndexOpen(false)}
                className="w-8 h-8 rounded-full bg-[#042B1E]/75 hover:bg-[#064832] border border-[#DFC477]/60 flex items-center justify-center text-[#DFC477] cursor-pointer"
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
                      startCategoryQuiz(cat.id);
                      setIsIndexOpen(false);
                    }}
                    className={`w-full text-right p-3.5 rounded-2xl border transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-[#00CC8A]/18 border-[#00CC8A] text-[#F8F5EA] shadow-sm'
                        : 'bg-[#064832] border-[#C6A04A]/40 hover:bg-[#075B40] text-[#F8F5EA]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${
                          isSelected
                            ? 'bg-[#00CC8A] text-[#042B1E]'
                            : 'bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/40'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="font-bold text-xs">{cat.label}</span>
                    </div>
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                        isSelected
                          ? 'bg-[#042B1E] text-[#00CC8A] border border-[#00CC8A]/50'
                          : 'bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/40'
                      }`}
                    >
                      {cat.count} سؤال
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Body */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-4 pb-24 max-w-2xl mx-auto w-full">
        {/* VIEW 1: ORGANIZED VERTICAL INDEX */}
        {screenMode === 'index' && (
          <div className="space-y-3">
            {/* Section 1: Vertical Index of Interactive Quiz Categories */}
            <div className="islamic-arch-card moazen-widget-featured rounded-2xl p-4 border border-[#C6A04A]/65 shadow-sm flex items-center justify-between text-white">
              <div>
                <h3 className="text-sm font-black text-[#DFC477] font-cairo">
                  1. فهرس اختبارات المسابقة التفاعلية
                </h3>
                <p className="text-[11px] text-[#CBEFE0] mt-0.5">
                  اضغط على أي قسم لبدء الاختبار التفاعلي في صفحة مستقلة (أعلى نتيجة: <span className="text-[#00CC8A] font-bold">{bestScore}</span>)
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#042B1E] border border-[#C6A04A]/60 flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5 text-[#DFC477]" />
              </div>
            </div>

            {categories.map((cat, idx) => (
              <button
                key={cat.id}
                onClick={() => startCategoryQuiz(cat.id)}
                className="moazen-widget w-full text-right p-3.5 rounded-2xl border border-[#C6A04A]/45 hover:border-[#00CC8A] shadow-xs transition-all flex items-center justify-between gap-3 cursor-pointer group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/50 font-bold text-xs flex items-center justify-center shrink-0">
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold text-[#F8F5EA] group-hover:text-[#00CC8A] transition-colors">
                      اختبار: {cat.label}
                    </h4>
                    <p className="text-[11px] text-[#CBEFE0] line-clamp-1 mt-0.5">{cat.desc}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/45">
                    {cat.count} سؤال
                  </span>
                  <ChevronLeft className="w-4 h-4 text-[#C6A04A] group-hover:text-[#00CC8A] transition-colors" />
                </div>
              </button>
            ))}

            {/* Section 2: Vertical Index of All Encyclopedia Questions */}
            <div className="moazen-widget rounded-2xl p-3.5 border border-[#C6A04A]/50 shadow-xs space-y-2.5 mt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#00CC8A]" />
                  <h3 className="text-sm font-black text-[#DFC477] font-cairo">
                    2. الفهرس الرأسي لموسوعة الأسئلة والإجابات ({filteredQuestions.length})
                  </h3>
                </div>
              </div>

              <div className="relative">
                <input
                  type="text"
                  placeholder="ابحث في فهرس الأسئلة والإجابات..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-[#042B1E] w-full pl-8 pr-9 py-2 border border-[#C6A04A]/50 rounded-xl text-xs text-[#F8F5EA] placeholder:text-[#CBEFE0]/55 focus:outline-none focus:border-[#00CC8A] text-right"
                />
                <Search className="w-4 h-4 text-[#00CC8A] absolute right-3 top-1/2 -translate-y-1/2" />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-xl text-[10px] font-bold whitespace-nowrap border cursor-pointer transition-colors ${
                      selectedCategory === cat.id
                        ? 'bg-[#00CC8A] text-[#042B1E] border-[#DFC477] shadow-xs font-black'
                        : 'bg-[#042B1E] text-[#CBEFE0] border-[#C6A04A]/45 hover:bg-[#064832]'
                    }`}
                  >
                    {cat.label} ({cat.count})
                  </button>
                ))}
              </div>
            </div>

            {filteredQuestions.map((q, index) => (
              <button
                key={q.id}
                onClick={() => {
                  setSelectedQuestion(q);
                  setScreenMode('question-detail');
                }}
                className="moazen-widget w-full text-right p-3.5 rounded-2xl border border-[#C6A04A]/45 hover:border-[#00CC8A] shadow-xs transition-all flex items-center justify-between gap-3 cursor-pointer group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#042B1E] text-[#00CC8A] border border-[#C6A04A]/45 font-bold text-xs flex items-center justify-center shrink-0">
                    {index + 1}
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold text-[#DFC477] bg-[#042B1E] border border-[#C6A04A]/40 px-2 py-0.5 rounded-full inline-block mb-0.5">
                      {q.categoryLabel}
                    </span>
                    <h4 className="text-xs sm:text-sm font-bold text-[#F8F5EA] group-hover:text-[#00CC8A] transition-colors line-clamp-1">
                      {q.question}
                    </h4>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-[#C6A04A] group-hover:text-[#00CC8A] shrink-0" />
              </button>
            ))}
          </div>
        )}

        {/* VIEW 2: INDEPENDENT INTERACTIVE QUIZ PAGE */}
        {screenMode === 'quiz' && (
          <div className="space-y-4 animate-fadeIn">
            <div className="moazen-widget rounded-2xl p-3 border border-[#C6A04A]/45 shadow-xs flex items-center justify-between">
              <button
                onClick={() => setScreenMode('index')}
                className="moazen-widget-sub flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[#00CC8A] border border-[#C6A04A]/45 text-xs font-bold cursor-pointer hover:bg-[#042B1E]"
              >
                <ChevronRight className="w-4 h-4" />
                <span>العودة إلى فهرس المسابقات</span>
              </button>
              <span className="text-xs font-bold text-[#DFC477]">
                {categories.find((c) => c.id === selectedCategory)?.label}
              </span>
            </div>

            {!isQuizComplete && currentQ ? (
              <div className="space-y-4">
                <div className="moazen-widget rounded-2xl p-4 shadow-xs border border-[#C6A04A]/45 flex items-center justify-between text-xs font-bold flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/45 px-3 py-1 rounded-full">
                      السؤال {currentQIndex + 1} من {filteredQuestions.length}
                    </span>
                    <span className="bg-[#042B1E] text-[#00CC8A] border border-[#00CC8A]/40 px-2.5 py-1 rounded-full">
                      {currentQ.categoryLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[#00CC8A] font-black">النقاط: {score}</span>
                    <span className="text-[#C6A04A]">|</span>
                    <span className="text-[#DFC477]">أعلى نتيجة: {bestScore}</span>
                  </div>
                </div>

                <div className="moazen-widget rounded-2xl p-5 shadow-xs border border-[#C6A04A]/45 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base sm:text-lg font-bold font-cairo text-[#F8F5EA] leading-relaxed flex-1">
                      {currentQ.question}
                    </h3>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleShareQuestionCard(currentQ)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-[#C6A04A] to-[#DFC477] text-[#042B1E] text-[10px] font-black transition-colors cursor-pointer"
                        title="مشاركة كبطاقة مصورة"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>بطاقة</span>
                      </button>
                      <button
                        onClick={() => handleShareQuestion(currentQ)}
                        className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#042B1E] hover:bg-[#064832] border border-[#C6A04A]/45 text-[#00CC8A] text-[10px] font-bold transition-colors cursor-pointer"
                        title="مشاركة السؤال"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {currentQ.options.map((opt, idx) => {
                      let btnStyle = 'bg-[#042B1E] border-[#C6A04A]/45 text-[#F8F5EA] hover:border-[#00CC8A] hover:bg-[#064832]';
                      if (isAnswered) {
                        if (idx === currentQ.correctIndex) {
                          btnStyle = 'bg-[#00CC8A]/20 border-[#00CC8A] text-[#00CC8A] ring-1 ring-[#00CC8A]';
                        } else if (idx === selectedOption) {
                          btnStyle = 'bg-[#DFC477]/15 border-[#DFC477] text-[#DFC477] ring-1 ring-[#DFC477]';
                        } else {
                          btnStyle = 'bg-[#042B1E]/65 border-[#C6A04A]/25 text-[#CBEFE0]/50 opacity-70';
                        }
                      }

                      return (
                        <button
                          key={idx}
                          onClick={() => handleSelectOption(idx)}
                          disabled={isAnswered}
                          className={`w-full p-3.5 rounded-xl border text-right font-bold text-xs sm:text-sm transition-all flex items-center justify-between cursor-pointer ${btnStyle}`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="w-6 h-6 rounded-full bg-[#064832] border border-[#C6A04A]/50 flex items-center justify-center text-[11px] font-bold text-[#DFC477] shrink-0">
                              {idx + 1}
                            </span>
                            <span>{opt}</span>
                          </div>

                          {isAnswered && idx === currentQ.correctIndex && (
                            <CheckCircle2 className="w-5 h-5 text-[#00CC8A] shrink-0" />
                          )}
                          {isAnswered && idx === selectedOption && idx !== currentQ.correctIndex && (
                            <XCircle className="w-5 h-5 text-[#DFC477] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {isAnswered && (
                    <div className="moazen-widget-sub border border-[#C6A04A]/50 rounded-xl p-3.5 space-y-3 animate-fadeIn">
                      <p className="text-xs text-[#F8F5EA] leading-relaxed font-medium">
                        <strong className="font-bold text-[#DFC477] block mb-1">الفائدة العلمية:</strong>
                        {currentQ.explanation}
                      </p>
                      <button
                        onClick={handleNext}
                        className="w-full py-2.5 bg-[#00CC8A] hover:bg-[#3CE6AE] text-[#042B1E] rounded-xl font-black text-xs transition-colors shadow-xs cursor-pointer"
                      >
                        {currentQIndex < filteredQuestions.length - 1 ? 'السؤال التالي' : 'عرض النتيجة النهائية'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="islamic-arch-card moazen-widget-featured rounded-2xl p-6 shadow-md border border-[#C6A04A] text-center space-y-4 text-white">
                <div className="w-16 h-16 bg-[#042B1E] border-2 border-[#C6A04A] text-[#DFC477] rounded-full flex items-center justify-center mx-auto">
                  <Award className="w-9 h-9" />
                </div>
                <h3 className="text-xl font-bold text-[#DFC477]">أتممت المسابقة بنجاح!</h3>
                <p className="text-sm text-[#CBEFE0]">
                  حصلت على{' '}
                  <span className="font-bold text-[#00CC8A] text-lg">{score}</span> من أصل{' '}
                  <span className="font-bold text-[#F8F5EA]">{filteredQuestions.length}</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    onClick={handleRestart}
                    className="py-3 bg-[#00CC8A] hover:bg-[#3CE6AE] text-[#042B1E] rounded-xl font-black text-xs flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>إعادة المسابقة</span>
                  </button>
                  <button
                    onClick={() => setScreenMode('index')}
                    className="py-3 bg-[#042B1E] hover:bg-[#064832] text-[#DFC477] border border-[#C6A04A]/65 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer"
                  >
                    <span>العودة للفهرس</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* VIEW 3: INDEPENDENT QUESTION DETAIL PAGE */}
        {screenMode === 'question-detail' && selectedQuestion && (
          <div className="space-y-4 animate-fadeIn">
            <div className="moazen-widget rounded-2xl p-3 border border-[#C6A04A]/45 shadow-xs flex items-center justify-between">
              <button
                onClick={() => {
                  setSelectedQuestion(null);
                  setScreenMode('index');
                }}
                className="moazen-widget-sub flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[#00CC8A] border border-[#C6A04A]/45 text-xs font-bold cursor-pointer hover:bg-[#042B1E]"
              >
                <ChevronRight className="w-4 h-4" />
                <span>العودة إلى فهرس الأسئلة ({filteredQuestions.length})</span>
              </button>
              <span className="text-xs font-bold text-[#DFC477] bg-[#042B1E] border border-[#C6A04A]/45 px-3 py-1 rounded-full">
                {selectedQuestion.categoryLabel}
              </span>
            </div>

            <div className="moazen-widget p-6 rounded-3xl border border-[#C6A04A]/50 shadow-sm space-y-4 text-right">
              <span className="text-[11px] text-[#00CC8A] font-bold block">
                السؤال رقم {currentDetailIdx + 1} من {filteredQuestions.length}
              </span>

              <h3 className="text-base sm:text-lg font-black text-[#F8F5EA] font-cairo leading-relaxed">
                {selectedQuestion.question}
              </h3>

              <div className="space-y-2">
                {selectedQuestion.options.map((opt, i) => {
                  const isCorrect = i === selectedQuestion.correctIndex;
                  return (
                    <div
                      key={i}
                      className={`p-3.5 rounded-2xl border flex items-center justify-between ${
                        isCorrect
                          ? 'bg-[#00CC8A]/20 border-[#00CC8A] text-[#00CC8A] font-bold'
                          : 'bg-[#042B1E] border-[#C6A04A]/35 text-[#CBEFE0]/80'
                      }`}
                    >
                      <span className="text-xs sm:text-sm">{opt}</span>
                      {isCorrect && <CheckCircle2 className="w-5 h-5 text-[#00CC8A] shrink-0" />}
                    </div>
                  );
                })}
              </div>

              <div className="moazen-widget-sub p-4 rounded-2xl border border-[#C6A04A]/45 space-y-1.5">
                <span className="text-xs font-bold text-[#DFC477] block">الشرح والفائدة العلمية:</span>
                <p className="text-xs sm:text-sm text-[#F8F5EA] leading-relaxed">
                  {selectedQuestion.explanation}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  onClick={() => handleShareQuestionCard(selectedQuestion)}
                  className="flex items-center justify-center gap-1.5 py-3 px-4 rounded-2xl bg-gradient-to-r from-[#C6A04A] to-[#DFC477] text-[#042B1E] text-xs font-black transition-colors cursor-pointer shadow-xs"
                >
                  <ImageIcon className="w-4 h-4" />
                  <span>بطاقة (5 خلفيات)</span>
                </button>
                <button
                  onClick={() => handleShareQuestion(selectedQuestion)}
                  className="flex items-center justify-center gap-1.5 py-3 px-4 rounded-2xl bg-[#00CC8A] hover:bg-[#3CE6AE] text-[#042B1E] text-xs font-black transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>مشاركة النص</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                disabled={currentDetailIdx <= 0}
                onClick={() => {
                  if (currentDetailIdx > 0) {
                    setSelectedQuestion(filteredQuestions[currentDetailIdx - 1]);
                  }
                }}
                className="moazen-widget flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border border-[#C6A04A]/45 text-xs font-bold text-[#F8F5EA] disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4 text-[#00CC8A]" />
                <span>السؤال السابق</span>
              </button>
              <button
                disabled={currentDetailIdx < 0 || currentDetailIdx >= filteredQuestions.length - 1}
                onClick={() => {
                  if (currentDetailIdx >= 0 && currentDetailIdx < filteredQuestions.length - 1) {
                    setSelectedQuestion(filteredQuestions[currentDetailIdx + 1]);
                  }
                }}
                className="moazen-widget flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border border-[#C6A04A]/45 text-xs font-bold text-[#F8F5EA] disabled:opacity-40 cursor-pointer"
              >
                <span>السؤال التالي</span>
                <ChevronLeft className="w-4 h-4 text-[#00CC8A]" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

