import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  BookOpen,
  CheckCircle2,
  Circle,
  Share2,
  Star,
  ChevronLeft,
  ChevronRight,
  Calculator,
  RotateCcw,
  Coins,
  Gem,
  Building2,
  Info,
} from 'lucide-react';
import { RamadanDayImsakiya, UserProfile, RamadanFastingDayRecord } from '../../types';
import {
  calculateRamadanCalendar,
  calculatePrayerTimes
} from '../../utils/prayerTimes';
import { RAMADAN_FIQH_ENCYCLOPEDIA } from '../../data/islamicEncyclopediaData';
import { shareIslamicText, shareOrDownloadAsImageCard } from '../../utils/shareContent';

interface RamadanModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onUpdateFastingTracker?: (dayNumber: number, record: Partial<RamadanFastingDayRecord>) => void;
  onOpenQuranReader?: (surah: number, ayah: number, page?: number) => void;
}

export const RamadanModal: React.FC<RamadanModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdateFastingTracker,
  onOpenQuranReader,
}) => {
  const [activeTab, setActiveTab] = useState<
    'index' | 'zakat' | 'imsakiya' | 'tracker' | 'duas' | 'khatma' | 'last10' | 'fiqh'
  >('index');
  const [calendarSearchDay, setCalendarSearchDay] = useState<number | 'all'>('all');
  const [selectedDayDetail, setSelectedDayDetail] = useState<RamadanDayImsakiya | null>(null);
  const [copiedMessage, setCopiedMessage] = useState(false);

  // Comprehensive Zakat Calculator State (Requirement 4)
  const [currencySymbol, setCurrencySymbol] = useState<string>('ج.م');
  const [hawlCompleted, setHawlCompleted] = useState<boolean>(true);
  const [nisabStandard, setNisabStandard] = useState<'gold' | 'silver'>('gold');

  // 1. زكاة المال (Cash, Bank Savings, Deposits, Debts owed to you, Immediate debts to deduct)
  const [cashAndBank, setCashAndBank] = useState<string>('');
  const [depositsAndBonds, setDepositsAndBonds] = useState<string>('');
  const [receivableDebts, setReceivableDebts] = useState<string>('');
  const [immediateLiabilities, setImmediateLiabilities] = useState<string>('');

  // 2. زكاة الذهب والفضة (Gold 24k, 21k, 18k & Silver + Gram Prices)
  const [gold24Grams, setGold24Grams] = useState<string>('');
  const [gold21Grams, setGold21Grams] = useState<string>('');
  const [gold18Grams, setGold18Grams] = useState<string>('');
  const [silverGrams, setSilverGrams] = useState<string>('');
  const [gold24PricePerGram, setGold24PricePerGram] = useState<string>('4100');
  const [silverPricePerGram, setSilverPricePerGram] = useState<string>('50');

  // 3. زكاة الأسهم والعقارات والأراضي (Stocks, Commercial Real Estate, Trading Land, Saved Rental Income)
  const [tradingStocksValue, setTradingStocksValue] = useState<string>('');
  const [commercialRealEstateValue, setCommercialRealEstateValue] = useState<string>('');
  const [tradingLandValue, setTradingLandValue] = useState<string>('');
  const [savedRentalIncome, setSavedRentalIncome] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
  }, [isOpen]);

  if (!isOpen) return null;

  const parseNum = (val: string): number => {
    const cleaned = val.replace(/,/g, '').trim();
    const num = parseFloat(cleaned);
    return Number.isFinite(num) && num > 0 ? num : 0;
  };

  // Zakat Calculations (2.5% when Nisab & Hawl are met)
  const goldPrice24 = Math.max(1, parseNum(gold24PricePerGram));
  const silverPrice = Math.max(1, parseNum(silverPricePerGram));

  // Nisab thresholds: 85g of 24k Gold OR 595g of Silver
  const goldNisabValue = 85 * goldPrice24;
  const silverNisabValue = 595 * silverPrice;
  const activeNisabThreshold = nisabStandard === 'gold' ? goldNisabValue : silverNisabValue;

  // 1. Net Cash & Money Wealth
  const totalCashWealth =
    parseNum(cashAndBank) + parseNum(depositsAndBonds) + parseNum(receivableDebts);
  const netCashWealth = Math.max(0, totalCashWealth - parseNum(immediateLiabilities));

  // 2. Gold & Silver Wealth (Convert 21k & 18k to pure 24k equivalent grams)
  const equivalentGold24Grams =
    parseNum(gold24Grams) +
    parseNum(gold21Grams) * (21 / 24) +
    parseNum(gold18Grams) * (18 / 24);
  const totalGoldValue = equivalentGold24Grams * goldPrice24;
  const totalSilverValue = parseNum(silverGrams) * silverPrice;
  const totalMetalsWealth = totalGoldValue + totalSilverValue;

  // 3. Stocks, Real Estate & Land Wealth
  const totalStocksAndRealEstateWealth =
    parseNum(tradingStocksValue) +
    parseNum(commercialRealEstateValue) +
    parseNum(tradingLandValue) +
    parseNum(savedRentalIncome);

  // Combined Zakatable Pool
  const grandTotalZakatableWealth =
    netCashWealth + totalMetalsWealth + totalStocksAndRealEstateWealth;

  const isNisabReached = grandTotalZakatableWealth >= activeNisabThreshold;
  const isZakatDue = isNisabReached && hawlCompleted && grandTotalZakatableWealth > 0;

  // 2.5% (1 / 40) Zakat Breakdown
  const cashZakatDue = isZakatDue ? netCashWealth * 0.025 : 0;
  const metalsZakatDue = isZakatDue ? totalMetalsWealth * 0.025 : 0;
  const stocksRealEstateZakatDue = isZakatDue ? totalStocksAndRealEstateWealth * 0.025 : 0;
  const totalZakatDue = isZakatDue ? grandTotalZakatableWealth * 0.025 : 0;

  const handleResetZakatCalculator = () => {
    setCashAndBank('');
    setDepositsAndBonds('');
    setReceivableDebts('');
    setImmediateLiabilities('');
    setGold24Grams('');
    setGold21Grams('');
    setGold18Grams('');
    setSilverGrams('');
    setTradingStocksValue('');
    setCommercialRealEstateValue('');
    setTradingLandValue('');
    setSavedRentalIncome('');
    setHawlCompleted(true);
  };

  // Generate Imsakiya based on user's exact city, calculation method, Asr juristic method, and manual adjustments
  const imsakiyaList = calculateRamadanCalendar(
    user.city,
    user.calculationMethod,
    user.asrJuristicMethod || 'standard',
    user.manualPrayerAdjustments || {},
    undefined,
    user.dstMode,
    user.highLatitudeRule || 'angle_based'
  );

  // Today's prayer times for sharing
  const todayPrayers = calculatePrayerTimes(
    user.city,
    new Date(),
    user.calculationMethod,
    user.asrJuristicMethod || 'standard',
    user.manualPrayerAdjustments || {},
    user.dstMode,
    user.highLatitudeRule || 'angle_based'
  );
  const todayFajr = todayPrayers.find((p) => p.key === 'fajr');
  const todayMaghrib = todayPrayers.find((p) => p.key === 'maghrib');

  // Fasting tracker state
  const trackerData = user.ramadanFastingTracker || {};
  const totalFastedDays = Object.values(trackerData).filter((d) => d.fasted).length;
  const remainingOrMissedDays = Math.max(0, 30 - totalFastedDays);
  const fastingPercent = Math.round((totalFastedDays / 30) * 100);
  const totalTaraweehDays = Object.values(trackerData).filter((d) => d.taraweeh).length;
  const activeRamadanDay = imsakiyaList.find((d) => d.isToday)?.dayNumber || 1;

  const handleToggleDayDeed = (day: number, field: keyof RamadanFastingDayRecord) => {
    if (!onUpdateFastingTracker) return;
    const currentDayRecord = trackerData[day] || {
      fasted: false,
      prayedCongregation: false,
      taraweeh: false,
      charity: false,
      quranRead: false,
    };
    onUpdateFastingTracker(day, {
      [field]: !currentDayRecord[field],
    });
  };

  const handleShareImsakiya = async () => {
    const imsakStr = todayFajr
      ? new Date(todayFajr.timestamp.getTime() - 10 * 60000).toLocaleTimeString('ar-EG', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
    await shareIslamicText({
      title: `إمساكية شهر رمضان المبارك - ${user.city.name}`,
      body: `مواعيد اليوم في ${user.city.name} (${user.city.country}):\n• موعد الإمساك: ${imsakStr}\n• أذان الفجر: ${todayFajr?.time || ''}\n• أذان المغرب (الإفطار): ${todayMaghrib?.time || ''}`,
      source: 'تطبيق رفيق المسلم',
      extraFooter: 'تقبل الله منا ومنكم الصيام والقيام وصالح الأعمال 🌙',
    });
    setCopiedMessage(true);
    setTimeout(() => setCopiedMessage(false), 2500);
  };

  const ramadanDuas = [
    {
      title: 'دعاء الإفطار المأثور (عند الفطر)',
      arabic: '«ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ، وَثَبَتَ الأَجْرُ إِنْ شَاءَ اللَّهُ»',
      source: 'رواه أبو داود وحسنه الألباني',
      fadl: 'يُسن للصائم أن يقوله عقب الإفطار مباشرة، وفيه إقرار بنعمة الله وتمام الصيام.',
    },
    {
      title: 'دعاء ليلة القدر المأثور',
      arabic: '«اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي»',
      source: 'رواه الترمذي وصححه عن أم المؤمنين عائشة رضي الله عنها',
      fadl: 'أوصى به النبي ﷺ أم المؤمنين عائشة رضي الله عنها إن وافقت ليلة القدر.',
    },
    {
      title: 'دعاء صلاة الوتر والقنوت في التراويح',
      arabic: '«اللَّهُمَّ اهْدِنَا فِيمَنْ هَدَيْتَ، وَعَافِنَا فِيمَنْ عَافَيْتَ، وَتَوَلَّنَا فِيمَنْ تَوَلَّيْتَ، وَبَارِكْ لَنَا فِيمَا أَعْطَيْتَ، وَقِنَا شَرَّ مَا قَضَيْتَ، فَإِنَّكَ تَقْضِي وَلا يُقْضَى عَلَيْكَ، إِنَّهُ لا يَذِلُّ مَنْ وَالَيْتَ، وَلا يَعِزُّ مَنْ عَادَيْتَ، تَبَارَكْتَ رَبَّنَا وَتَعَالَيْتَ»',
      source: 'سنن أبي داود والترمذي',
      fadl: 'دعاء القنوت في صلاة الوتر خلف الإمام أو منفردًا في ليالي رمضان.',
    },
    {
      title: 'دعاء إذا أفطر عند أهل بيت',
      arabic: '«أَفْطَرَ عِنْدَكُمُ الصَّائِمُونَ، وَأَكَلَ طَعَامَكُمُ الأَبْرَارُ، وَصَلَّتْ عَلَيْكُمُ الْمَلائِكَةُ»',
      source: 'رواه أبو داود والنسائي',
      fadl: 'الدعاء لصاحب الطعام بالبركة والرحمة والمغفرة.',
    },
    {
      title: 'دعاء اليوم الأول من رمضان',
      arabic: 'اللَّهُمَّ اجْعَلْ صِيَامِي فِيهِ صِيَامَ الصَّائِمِينَ، وَقِيَامِي فِيهِ قِيَامَ القَائِمِينَ، وَنَبِّهْنِي فِيهِ عَنْ نَوْمَةِ الغَافِلِينَ، وَهَبْ لِي جُرْمِي فِيهِ يَا إِلَهَ العَالَمِينَ، وَاعْفُ عَنِّي يَا عَافِيًا عَنِ المُجْرِمِينَ.',
      source: 'أدعية أيام شهر رمضان المباركة',
      fadl: 'استفتاح الشهر الفضيل بطلب القبول واليقظة من الغفلة.',
    },
    {
      title: 'دعاء اليوم الثاني من رمضان',
      arabic: 'اللَّهُمَّ قَرِّبْنِي فِيهِ إِلَى مَرْضَاتِكَ، وَجَنِّبْنِي فِيهِ مِنْ سَخَطِكَ وَنَقِمَاتِكَ، وَوَفِّقْنِي فِيهِ لِقِرَاءَةِ آيَاتِكَ، بِرَحْمَتِكَ يَا أَرْحَمَ الرَّاحِمِينَ.',
      source: 'أدعية أيام شهر رمضان المباركة',
      fadl: 'سؤال التوفيق لتلاوة القرآن والعمل بما يرضي الله.',
    },
    {
      title: 'دعاء اليوم الثالث من رمضان',
      arabic: 'اللَّهُمَّ ارْزُقْنِي فِيهِ الذِّهْنَ وَالتَّنْبِيهَ، وَبَاعِدْنِي فِيهِ مِنَ السَّفَاهَةِ وَالتَّمْوِيهِ، وَاجْعَلْ لِي نَصِيبًا مِنْ كُلِّ خَيْرٍ تُنْزِلُ فِيهِ بِجُودِكَ يَا أَجْوَدَ الأَجْوَدِينَ.',
      source: 'أدعية أيام شهر رمضان المباركة',
      fadl: 'طلب النصيب الوافر من بركات الشهر ونفحاته.',
    },
    {
      title: 'دعاء اليوم الرابع من رمضان',
      arabic: 'اللَّهُمَّ قَوِّنِي فِيهِ عَلَى إِقَامَةِ أَمْرِكَ، وَأَذِقْنِي فِيهِ حَلَاوَةَ ذِكْرِكَ، وَأَوْزِعْنِي فِيهِ لِأَدَاءِ شُكْرِكَ بِكَرَمِكَ، وَاحْفَظْنِي فِيهِ بِحِفْظِكَ وَسِتْرِكَ يَا أَبْصَرَ النَّاظِرِينَ.',
      source: 'أدعية أيام شهر رمضان المباركة',
      fadl: 'الاستعانة بالله على الطاعة وتذوق حلاوة الذكر والشكر.',
    },
    {
      title: 'دعاء اليوم الخامس من رمضان',
      arabic: 'اللَّهُمَّ اجْعَلْنِي فِيهِ مِنَ المُسْتَغْفِرِينَ، وَاجْعَلْنِي فِيهِ مِنْ عِبَادِكَ الصَّالِحِينَ القَانِتِينَ، وَاجْعَلْنِي فِيهِ مِنْ أَوْلِيَائِكَ المُقَرَّبِينَ بِرَأْفَتِكَ يَا أَرْحَمَ الرَّاحِمِينَ.',
      source: 'أدعية أيام شهر رمضان المباركة',
      fadl: 'الانتظام في سلك المستغفرين بالأسحار والقانتين.',
    },
    {
      title: 'دعاء العشر الأوائل (رحمة الله الواسعة)',
      arabic: 'اللَّهُمَّ يَا وَاسِعَ الرَّحْمَةِ، شَمِلْنَا فِي هَذِهِ الأَيَّامِ المُبَارَكَةِ بِرَحْمَتِكَ الَّتِي وَسِعَتْ كُلَّ شَيْءٍ، وَاشْرَحْ صُدُورَنَا لِلْإِيمَانِ، وَبَلِّغْنَا تَمَامَ الصِّيَامِ وَالقِيَامِ عَلَى الوَجْهِ الَّذِي يُرْضِيكَ عَنَّا.',
      source: 'دعاء جامع لرمضان',
      fadl: 'مناجاة جامعة لطلب الرحمة والقبول في أيام رمضان.',
    },
    {
      title: 'دعاء العشر الأوسط (مغفرة الذنوب)',
      arabic: 'اللَّهُمَّ اغْفِرْ لَنَا فِي شَهْرِ رَمَضَانَ مَا قَدَّمْنَا وَمَا أَخَّرْنَا، وَمَا أَسْرَرْنَا وَمَا أَعْلَنَّا، وَطَهِّرْ قُلُوبَنَا مِنَ النِّفَاقِ، وَأَعْمَالَنَا مِنَ الرِّيَاءِ، وَأَلْسِنَتَنَا مِنَ الكَذِبِ، وَأَعْيُنَنَا مِنَ الخِيَانَةِ.',
      source: 'دعاء جامع لرمضان',
      fadl: 'تزكية النفس وطلب المغفرة الخالصة في شهر الصيام.',
    },
    {
      title: 'دعاء العشر الأواخر والعتق من النيران',
      arabic: 'اللَّهُمَّ إِنَّكَ جَعَلْتَ فِي كُلِّ لَيْلَةٍ مِنْ لَيَالِي رَمَضَانَ عُتَقَاءَ مِنَ النَّارِ، فَاجْعَلْنَا وَوَالِدِينَا وَأَهْلِينَا وَمَنْ نُحِبُّ مِنْ عُتَقَائِكَ مِنَ النَّارِ، وَبَلِّغْنَا لَيْلَةَ القَدْرِ وَاجْعَلْنَا فِيهَا مِنَ المَقْبُولِينَ الفَائِزِينَ.',
      source: 'دعاء جامع للعشر الأواخر',
      fadl: 'أعظم ما يسأله المؤمن في ليالي العشر الأواخر من رمضان.',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 muslim-plus-canvas flex flex-col overflow-hidden select-none animate-fadeIn">
      <div className="w-full h-full max-w-2xl mx-auto flex flex-col overflow-hidden text-[#F8F5EA] relative">
        {/* Emerald Islamic Ramadan Header */}
        <div className="islamic-emerald-header text-white px-4 pt-5 pb-3 flex items-center justify-between shadow-sm border-b-2 border-[#C6A04A] relative shrink-0" dir="rtl">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                if (activeTab !== 'index') {
                  setActiveTab('index');
                } else {
                  onClose();
                }
              }}
              className="w-10 h-10 rounded-full bg-[#042B1E]/75 hover:bg-[#042B1E] border border-[#00CC8A]/55 flex items-center justify-center text-[#00CC8A] transition-colors cursor-pointer"
              aria-label="رجوع"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="text-right">
              <div className="flex items-center gap-1.5">
                <h2 className="text-base sm:text-lg font-bold font-cairo text-[#F8F5EA]">
                  {activeTab === 'index'
                    ? 'قسم شهر رمضان المبارك'
                    : activeTab === 'zakat'
                    ? 'حاسبة الزكاة الشاملة (2.5%)'
                    : activeTab === 'imsakiya'
                    ? 'إمساكية 30 يوماً'
                    : activeTab === 'tracker'
                    ? 'يوميات الصائم ومتابعة العبادات'
                    : activeTab === 'duas'
                    ? 'أدعية رمضان والعتق من النيران'
                    : activeTab === 'khatma'
                    ? 'جدول ختمة القرآن الكريم'
                    : activeTab === 'last10'
                    ? 'العشر الأواخر وليلة القدر'
                    : 'موسوعة فقه الصيام وزكاة الفطر'}
                </h2>
                <span className="text-[10px] bg-[#042B1E]/85 text-[#00CC8A] border border-[#00CC8A]/50 px-2 py-0.5 rounded-full font-bold">
                  1447 هـ
                </span>
              </div>
              <span className="text-[11px] text-[#CBEFE0] block">
                {activeTab === 'index'
                  ? `فهرس رمضان المنظم • مدينة ${user.city.name} (${user.city.country})`
                  : 'صفحة مستقلة للتفاصيل • اضغط للعودة إلى فهرس رمضان'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {activeTab !== 'index' && (
              <button
                onClick={() => setActiveTab('index')}
                className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#00CC8A] hover:bg-[#3CE6AE] text-[#042B1E] text-xs font-black cursor-pointer shadow-xs"
              >
                <span>الفهرس</span>
              </button>
            )}
            <button
              onClick={handleShareImsakiya}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#042B1E]/75 hover:bg-[#042B1E] border border-[#DFC477]/55 transition-colors cursor-pointer text-[#DFC477] text-xs font-bold"
              title="مشاركة الإمساكية"
            >
              <Share2 className="w-4 h-4 text-[#DFC477]" />
              <span>مشاركة</span>
            </button>
          </div>
        </div>

        {/* Real-time Toast if copied */}
        {copiedMessage && (
          <div className="bg-[#00CC8A] text-[#042B1E] border-b border-[#DFC477]/55 text-xs font-black py-1.5 px-4 text-center shrink-0">
            ✓ تم تجهيز ومشاركة مواعيد الإمساكية بنجاح!
          </div>
        )}

        {/* Detail Back Bar when inside an independent section */}
        {activeTab !== 'index' && (
          <div className="bg-[#053D2A] px-4 py-2 border-b border-[#C6A04A]/45 flex items-center justify-between shrink-0" dir="rtl">
            <button
              onClick={() => setActiveTab('index')}
              className="moazen-widget-sub flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#00CC8A]/45 text-[#00CC8A] hover:bg-[#00CC8A] hover:text-[#042B1E] text-xs font-bold cursor-pointer transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
              <span>العودة إلى فهرس رمضان الرئيسي</span>
            </button>
            <span className="text-[11px] font-bold text-[#DFC477]">صفحة مستقلة للتفاصيل</span>
          </div>
        )}

        {/* Content View Area */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {/* VERTICAL INDEX VIEW (Main Page of Ramadan Section) */}
          {activeTab === 'index' && (
            <div className="space-y-2.5" dir="rtl">
              <div className="islamic-arch-card moazen-widget-featured rounded-2xl p-3.5 shadow-xs flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black text-[#DFC477] font-cairo">فهرس أقسام وعناصر شهر رمضان</h3>
                  <p className="text-[11px] text-[#CBEFE0] mt-0.5">
                    اختر أي قسم من الفهرس الرأسي لفتح صفحته المستقلة بكامل التفاصيل
                  </p>
                </div>
                <span className="text-xs font-black text-[#042B1E] bg-[#00CC8A] border border-[#3CE6AE] px-3 py-1 rounded-full shrink-0">
                  7 أقسام
                </span>
              </div>

              {[
                {
                  id: 'zakat' as const,
                  num: 1,
                  title: 'حاسبة الزكاة الشاملة (المال، الذهب والفضة، الأسهم والعقارات)',
                  subtitle: 'حساب دقيق للزكاة المستحقة بنسبة 2.5% عند بلوغ النصاب ومرور الحول',
                  badge: '2.5% زكاة',
                },
                {
                  id: 'imsakiya' as const,
                  num: 2,
                  title: 'إمساكية 30 يوماً ومواقيت الإفطار والسحور',
                  subtitle: `جدول الإمساكية الفلكي الكامل لمدينة ${user.city.name} مع تفاصيل كل يوم`,
                  badge: '30 يوماً',
                },
                {
                  id: 'tracker' as const,
                  num: 3,
                  title: 'يوميات الصائم ومتابعة العبادات اليومية',
                  subtitle: `سجل صيامك وصلواتك والتراويح والصدقة (${totalFastedDays}/30 يوماً مسجلاً)`,
                  badge: `${totalFastedDays}/30 يوم`,
                },
                {
                  id: 'duas' as const,
                  num: 4,
                  title: 'أدعية رمضان والإفطار والسحور والعتق',
                  subtitle: 'أدعية مأثورة لكل أيام الشهر والعشر الأواخر مع المشاركة كبطاقة مصورة',
                  badge: `${ramadanDuas.length} دعاء`,
                },
                {
                  id: 'khatma' as const,
                  num: 5,
                  title: 'جدول ختمة القرآن الكريم في رمضان',
                  subtitle: 'خطط منظمة لختم القرآن مرة أو مرتين أو ثلاث مرات مع متابعة القراءة',
                  badge: '3 خطط',
                },
                {
                  id: 'last10' as const,
                  num: 6,
                  title: 'العشر الأواخر وتحري ليلة القدر المباركة',
                  subtitle: 'الليالي الوترية، دعاء ليلة القدر، وبرنامج إحياء العشر الأواخر',
                  badge: 'ليلة القدر',
                },
                {
                  id: 'fiqh' as const,
                  num: 7,
                  title: 'موسوعة فقه الصيام وزكاة الفطر بالأدلة',
                  subtitle: 'أحكام الصيام، المفطرات، الرخص الشرعية، وأحكام زكاة الفطر بالتفصيل',
                  badge: `${RAMADAN_FIQH_ENCYCLOPEDIA.length} أبواب`,
                },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className="moazen-widget w-full text-right p-4 rounded-2xl border border-[#C6A04A]/45 hover:border-[#00CC8A] shadow-xs transition-all flex items-center justify-between gap-3 cursor-pointer group"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#042B1E] text-[#00CC8A] border border-[#C6A04A]/55 font-black text-sm flex items-center justify-center shrink-0 shadow-xs">
                      {item.num}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-[#DFC477] group-hover:text-[#00CC8A] transition-colors">
                        {item.title}
                      </h4>
                      <p className="text-[11px] text-[#CBEFE0]/85 mt-0.5 line-clamp-1">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#042B1E] text-[#00CC8A] border border-[#00CC8A]/40">
                      {item.badge}
                    </span>
                    <ChevronLeft className="w-4 h-4 text-[#DFC477] group-hover:text-[#00CC8A] transition-colors" />
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* TAB: COMPREHENSIVE ZAKAT CALCULATOR (Requirement 4) */}
          {activeTab === 'zakat' && (
            <div className="space-y-3.5 text-right" dir="rtl">
              {/* Top Result & Summary Banner */}
              <div className="islamic-arch-card moazen-widget-featured p-4 rounded-2xl shadow-md space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-[#042B1E] border border-[#00CC8A]/60 flex items-center justify-center text-[#00CC8A]">
                      <Calculator className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black font-cairo text-[#DFC477]">
                        نتيجة حساب الزكاة الشرعية (2.5%)
                      </h3>
                      <span className="text-[10px] text-[#CBEFE0] block">
                        ربع العشر (2.5%) عند بلوغ النصاب ومرور الحول القمري (الهجري)
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleResetZakatCalculator}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#042B1E] hover:bg-[#00CC8A] hover:text-[#042B1E] text-[#DFC477] border border-[#C6A04A]/50 text-xs font-bold transition-colors cursor-pointer"
                    title="إعادة الحساب وتصفير القيم"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>إعادة الحساب</span>
                  </button>
                </div>

                {/* Main Zakat Result Box */}
                <div className="moazen-widget-sub rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border border-[#00CC8A]/45">
                  <div>
                    <span className="text-[11px] text-[#CBEFE0] block font-bold">
                      إجمالي الزكاة المستحقة الواجب إخراجها:
                    </span>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-2xl sm:text-3xl font-black font-mono text-[#00CC8A]">
                        {totalZakatDue.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                      <span className="text-xs font-bold text-[#DFC477]">{currencySymbol}</span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:items-end gap-1">
                    <span
                      className={`text-[11px] font-bold px-3 py-1 rounded-full inline-flex items-center gap-1.5 w-fit ${
                        isZakatDue
                          ? 'bg-[#00CC8A] text-[#042B1E] font-black border border-[#3CE6AE]'
                          : 'bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/55'
                      }`}
                    >
                      {isZakatDue
                        ? '✓ بلغ النصاب وحال عليه الحول — تجب فيه الزكاة'
                        : !hawlCompleted
                        ? 'لم يمر الحول الكامل بعد'
                        : grandTotalZakatableWealth === 0
                        ? 'أدخل قيم الأموال بالأسفل لبدء الحساب'
                        : 'لم يبلغ النصاب الشرعي بعد'}
                    </span>
                    <span className="text-[10px] text-[#CBEFE0]/90 font-mono">
                      إجمالي الوعاء الزكوي:{' '}
                      {grandTotalZakatableWealth.toLocaleString('en-US', {
                        maximumFractionDigits: 2,
                      })}{' '}
                      {currencySymbol} | النصاب:{' '}
                      {activeNisabThreshold.toLocaleString('en-US', {
                        maximumFractionDigits: 0,
                      })}{' '}
                      {currencySymbol}
                    </span>
                  </div>
                </div>

                {/* Category Breakdown Pills */}
                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="moazen-widget-sub rounded-xl p-2 border border-[#C6A04A]/40">
                    <span className="text-[10px] text-[#CBEFE0] block">زكاة المال والنقود</span>
                    <span className="text-xs font-black font-mono text-[#DFC477] mt-0.5 block">
                      {cashZakatDue.toLocaleString('en-US', { maximumFractionDigits: 2 })}{' '}
                      {currencySymbol}
                    </span>
                  </div>
                  <div className="moazen-widget-sub rounded-xl p-2 border border-[#C6A04A]/40">
                    <span className="text-[10px] text-[#CBEFE0] block">زكاة الذهب والفضة</span>
                    <span className="text-xs font-black font-mono text-[#DFC477] mt-0.5 block">
                      {metalsZakatDue.toLocaleString('en-US', { maximumFractionDigits: 2 })}{' '}
                      {currencySymbol}
                    </span>
                  </div>
                  <div className="moazen-widget-sub rounded-xl p-2 border border-[#C6A04A]/40">
                    <span className="text-[10px] text-[#CBEFE0] block">الأسهم والعقارات</span>
                    <span className="text-xs font-black font-mono text-[#DFC477] mt-0.5 block">
                      {stocksRealEstateZakatDue.toLocaleString('en-US', {
                        maximumFractionDigits: 2,
                      })}{' '}
                      {currencySymbol}
                    </span>
                  </div>
                </div>
              </div>

              {/* Nisab & Hawl Settings Card */}
              <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/45 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b border-[#C6A04A]/35 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Info className="w-4 h-4 text-[#00CC8A]" />
                    <h4 className="text-xs font-black text-[#DFC477]">
                      إعدادات النصاب الشرعي ومرور الحول والعملة
                    </h4>
                  </div>
                  <select
                    value={currencySymbol}
                    onChange={(e) => setCurrencySymbol(e.target.value)}
                    className="bg-[#042B1E] border border-[#C6A04A]/55 rounded-xl px-2.5 py-1 text-xs font-bold text-[#F8F5EA] focus:outline-none focus:border-[#00CC8A]"
                  >
                    <option value="ج.م">جنيه مصري (ج.م)</option>
                    <option value="ر.س">ريال سعودي (ر.س)</option>
                    <option value="د.إ">درهم إماراتي (د.إ)</option>
                    <option value="د.ك">دينار كويتي (د.ك)</option>
                    <option value="$">دولار أمريكي ($)</option>
                    <option value="€">يورو (€)</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-[#F8F5EA] block mb-1">
                      سعر جرام الذهب عيار 24 اليوم ({currencySymbol}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={gold24PricePerGram}
                      onChange={(e) => setGold24PricePerGram(e.target.value)}
                      placeholder="مثال: 4100"
                      className="bg-[#042B1E] w-full border border-[#C6A04A]/50 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#F8F5EA] placeholder-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                    />
                    <span className="text-[10px] text-[#CBEFE0]/85 mt-0.5 block">
                      نصاب الذهب (85 جرام عيار 24) ={' '}
                      {goldNisabValue.toLocaleString('en-US', { maximumFractionDigits: 0 })}{' '}
                      {currencySymbol}
                    </span>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#F8F5EA] block mb-1">
                      سعر جرام الفضة الخام اليوم ({currencySymbol}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={silverPricePerGram}
                      onChange={(e) => setSilverPricePerGram(e.target.value)}
                      placeholder="مثال: 50"
                      className="bg-[#042B1E] w-full border border-[#C6A04A]/50 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#F8F5EA] placeholder-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                    />
                    <span className="text-[10px] text-[#CBEFE0]/85 mt-0.5 block">
                      نصاب الفضة (595 جرام) ={' '}
                      {silverNisabValue.toLocaleString('en-US', { maximumFractionDigits: 0 })}{' '}
                      {currencySymbol}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#C6A04A]/35">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#F8F5EA]">معيار حساب النصاب:</span>
                    <button
                      type="button"
                      onClick={() => setNisabStandard('gold')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors border ${
                        nisabStandard === 'gold'
                          ? 'bg-[#00CC8A] text-[#042B1E] border-[#3CE6AE] font-black'
                          : 'bg-[#042B1E] text-[#CBEFE0] border-[#C6A04A]/45 hover:border-[#00CC8A]'
                      }`}
                    >
                      نصاب الذهب (85 جرام)
                    </button>
                    <button
                      type="button"
                      onClick={() => setNisabStandard('silver')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors border ${
                        nisabStandard === 'silver'
                          ? 'bg-[#00CC8A] text-[#042B1E] border-[#3CE6AE] font-black'
                          : 'bg-[#042B1E] text-[#CBEFE0] border-[#C6A04A]/45 hover:border-[#00CC8A]'
                      }`}
                    >
                      نصاب الفضة (595 جرام)
                    </button>
                  </div>

                  <label className="moazen-widget-sub flex items-center gap-2 cursor-pointer px-3 py-1.5 rounded-xl border border-[#C6A04A]/45">
                    <input
                      type="checkbox"
                      checked={hawlCompleted}
                      onChange={(e) => setHawlCompleted(e.target.checked)}
                      className="w-4 h-4 accent-[#00CC8A] rounded cursor-pointer"
                    />
                    <span className="text-xs font-bold text-[#F8F5EA]">
                      مرور الحول القمري (عام هجري كامل)
                    </span>
                  </label>
                </div>
              </div>

              {/* SECTION 1: زكاة المال (Cash, Bank Savings, Deposits) */}
              <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/45 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b border-[#C6A04A]/35 pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[#042B1E] border border-[#00CC8A]/45 text-[#00CC8A] flex items-center justify-center">
                      <Coins className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-black text-[#DFC477]">
                        1. زكاة المال (النقود والمدخرات البنكية)
                      </h4>
                      <span className="text-[10px] text-[#CBEFE0]/85">
                        النقود السائلة، الحسابات البنكية، الودائع، والديون المرجوة الأداء
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold font-mono text-[#00CC8A] bg-[#042B1E] border border-[#00CC8A]/40 px-2.5 py-1 rounded-lg">
                    صافي المال: {netCashWealth.toLocaleString('en-US')} {currencySymbol}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-[#F8F5EA] block mb-1">
                      النقود السائلة والأرصدة البنكية ({currencySymbol}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={cashAndBank}
                      onChange={(e) => setCashAndBank(e.target.value)}
                      placeholder="0"
                      className="bg-[#042B1E] w-full border border-[#C6A04A]/50 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#F8F5EA] placeholder-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#F8F5EA] block mb-1">
                      الودائع والشهادات والمحافظ المالية ({currencySymbol}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={depositsAndBonds}
                      onChange={(e) => setDepositsAndBonds(e.target.value)}
                      placeholder="0"
                      className="bg-[#042B1E] w-full border border-[#C6A04A]/50 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#F8F5EA] placeholder-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#F8F5EA] block mb-1">
                      أموال وديون لك عند الغير مرجوة السداد ({currencySymbol}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={receivableDebts}
                      onChange={(e) => setReceivableDebts(e.target.value)}
                      placeholder="0"
                      className="bg-[#042B1E] w-full border border-[#C6A04A]/50 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#F8F5EA] placeholder-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#DFC477] block mb-1">
                      يُخصم: الديون والالتزامات الحالةّ الواجبة السداد ({currencySymbol}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={immediateLiabilities}
                      onChange={(e) => setImmediateLiabilities(e.target.value)}
                      placeholder="0"
                      className="w-full bg-[#042B1E] border border-[#DFC477]/65 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#F8F5EA] placeholder-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 2: زكاة الذهب والفضة (Gold 24k, 21k, 18k & Silver) */}
              <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/45 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b border-[#C6A04A]/35 pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/55 flex items-center justify-center">
                      <Gem className="w-4 h-4 text-[#DFC477]" />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-black text-[#DFC477]">
                        2. زكاة الذهب والفضة (بالجرام)
                      </h4>
                      <span className="text-[10px] text-[#CBEFE0]/85">
                        السبائك، الجنيهات الذهبية، والذهب المدخر (يُحسب تلقائياً حسب العيار)
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold font-mono text-[#DFC477] bg-[#042B1E] border border-[#C6A04A]/50 px-2.5 py-1 rounded-lg">
                    القيمة:{' '}
                    {totalMetalsWealth.toLocaleString('en-US', { maximumFractionDigits: 0 })}{' '}
                    {currencySymbol}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-[#F8F5EA] block mb-1">
                      ذهب عيار 24 (جرام):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={gold24Grams}
                      onChange={(e) => setGold24Grams(e.target.value)}
                      placeholder="0 جرام"
                      className="bg-[#042B1E] w-full border border-[#C6A04A]/50 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#F8F5EA] placeholder-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#F8F5EA] block mb-1">
                      ذهب عيار 21 (جرام):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={gold21Grams}
                      onChange={(e) => setGold21Grams(e.target.value)}
                      placeholder="0 جرام"
                      className="bg-[#042B1E] w-full border border-[#C6A04A]/50 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#F8F5EA] placeholder-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#F8F5EA] block mb-1">
                      ذهب عيار 18 (جرام):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={gold18Grams}
                      onChange={(e) => setGold18Grams(e.target.value)}
                      placeholder="0 جرام"
                      className="bg-[#042B1E] w-full border border-[#C6A04A]/50 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#F8F5EA] placeholder-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#F8F5EA] block mb-1">
                      الفضة المدخرة (جرام):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={silverGrams}
                      onChange={(e) => setSilverGrams(e.target.value)}
                      placeholder="0 جرام"
                      className="bg-[#042B1E] w-full border border-[#C6A04A]/50 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#F8F5EA] placeholder-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                    />
                  </div>
                </div>

                {equivalentGold24Grams > 0 && (
                  <div className="bg-[#042B1E] border border-[#C6A04A]/55 rounded-xl px-3 py-2 text-[11px] text-[#F8F5EA] flex items-center justify-between">
                    <span>
                      إجمالي الذهب مكافئاً لعيار 24 الصافي:{' '}
                      <strong className="text-[#DFC477]">{equivalentGold24Grams.toFixed(2)} جرام</strong>
                    </span>
                    <span className="font-bold text-[#00CC8A]">
                      زكاة الذهب والفضة (2.5%):{' '}
                      {(totalMetalsWealth * 0.025).toLocaleString('en-US', {
                        maximumFractionDigits: 2,
                      })}{' '}
                      {currencySymbol}
                    </span>
                  </div>
                )}
              </div>

              {/* SECTION 3: زكاة الأسهم والعقارات والأراضي (Stocks, Commercial Real Estate & Land) */}
              <div className="moazen-widget rounded-2xl p-4 border border-[#C6A04A]/45 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b border-[#C6A04A]/35 pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[#042B1E] border border-[#00CC8A]/45 text-[#00CC8A] flex items-center justify-center">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-black text-[#DFC477]">
                        3. زكاة الأسهم والعقارات والأراضي التجارية
                      </h4>
                      <span className="text-[10px] text-[#CBEFE0]/85">
                        الأسهم الاستثمارية، العقارات والأراضي المعدة للبيع والتجارة، وصافي الإيجارات المدخرة
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold font-mono text-[#00CC8A] bg-[#042B1E] border border-[#00CC8A]/40 px-2.5 py-1 rounded-lg">
                    القيمة:{' '}
                    {totalStocksAndRealEstateWealth.toLocaleString('en-US', {
                      maximumFractionDigits: 0,
                    })}{' '}
                    {currencySymbol}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-[#F8F5EA] block mb-1">
                      القيمة السوقية للأسهم والصناديق الاستثمارية ({currencySymbol}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={tradingStocksValue}
                      onChange={(e) => setTradingStocksValue(e.target.value)}
                      placeholder="0"
                      className="bg-[#042B1E] w-full border border-[#C6A04A]/50 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#F8F5EA] placeholder-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#F8F5EA] block mb-1">
                      قيمة العقارات المعدة للتجارة والبيع ({currencySymbol}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={commercialRealEstateValue}
                      onChange={(e) => setCommercialRealEstateValue(e.target.value)}
                      placeholder="0"
                      className="bg-[#042B1E] w-full border border-[#C6A04A]/50 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#F8F5EA] placeholder-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#F8F5EA] block mb-1">
                      قيمة الأراضي المعروضة أو المملوكة بنية التجارة ({currencySymbol}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={tradingLandValue}
                      onChange={(e) => setTradingLandValue(e.target.value)}
                      placeholder="0"
                      className="bg-[#042B1E] w-full border border-[#C6A04A]/50 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#F8F5EA] placeholder-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#F8F5EA] block mb-1">
                      صافي عوائد وإيجارات العقارات المدخرة ({currencySymbol}):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={savedRentalIncome}
                      onChange={(e) => setSavedRentalIncome(e.target.value)}
                      placeholder="0"
                      className="bg-[#042B1E] w-full border border-[#C6A04A]/50 rounded-xl px-3 py-2 text-xs font-bold font-mono text-[#F8F5EA] placeholder-[#CBEFE0]/45 focus:outline-none focus:border-[#00CC8A]"
                    />
                  </div>
                </div>

                <div className="moazen-widget-sub p-3 rounded-xl border border-[#C6A04A]/45 text-[11px] text-[#CBEFE0] leading-relaxed">
                  <strong className="text-[#DFC477]">تنبيه فقهي مهم:</strong> العقار السكني الشخصي
                  أو السيارة الخاصة لا زكاة في عينها، أما العقارات والأراضي المشتراة بنية التجارة
                  والبيع فتجب الزكاة في قيمتها السوقية الكاملة (2.5%)، والعقارات المؤجرة تجب الزكاة
                  في صافي إيرادها المدخر إذا بلغ النصاب وحال عليه الحول.
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: IMSAKIYA (30 Days Table & Day Filter) */}
          {activeTab === 'imsakiya' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-right">
                <span className="text-[11px] text-[#CBEFE0]">
                  الحساب الفلكي: {user.city.name} • {user.calculationMethod}
                </span>
                <h3 className="text-xs font-black text-[#DFC477]">جدول إمساكية شهر رمضان المبارك</h3>
              </div>

              {/* Days filter pill slider */}
              <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
                <button
                  onClick={() => setCalendarSearchDay('all')}
                  className={`text-[11px] font-bold px-3 py-1 rounded-xl transition-all cursor-pointer shrink-0 border ${
                    calendarSearchDay === 'all'
                      ? 'bg-[#00CC8A] text-[#042B1E] border-[#3CE6AE] font-black'
                      : 'bg-[#042B1E] text-[#CBEFE0] border-[#C6A04A]/45 hover:border-[#00CC8A]'
                  }`}
                >
                  كامل الشهر (30 يوم)
                </button>
                {[1, 5, 10, 15, 20, 25, 27, 30].map((d) => (
                  <button
                    key={d}
                    onClick={() => setCalendarSearchDay(d)}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-xl transition-all cursor-pointer shrink-0 border ${
                      calendarSearchDay === d
                        ? 'bg-[#00CC8A] text-[#042B1E] border-[#3CE6AE] font-black'
                        : 'bg-[#042B1E] text-[#CBEFE0] border-[#C6A04A]/45 hover:border-[#00CC8A]'
                    }`}
                  >
                    يوم {d}
                  </button>
                ))}
              </div>

              {/* Table of Days */}
              <div className="space-y-2">
                {imsakiyaList
                  .filter((item) => calendarSearchDay === 'all' || item.dayNumber === calendarSearchDay)
                  .map((day) => (
                    <div
                      key={day.dayNumber}
                      onClick={() => setSelectedDayDetail(selectedDayDetail?.dayNumber === day.dayNumber ? null : day)}
                      className={`p-3 rounded-2xl border transition-all cursor-pointer text-right ${
                        day.isToday
                          ? 'moazen-widget-featured border-[#00CC8A] shadow-sm'
                          : 'moazen-widget border-[#C6A04A]/45 hover:border-[#00CC8A] shadow-xs'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono text-[#00CC8A] bg-[#042B1E] border border-[#00CC8A]/40 px-2 py-0.5 rounded-md font-bold">
                            صيام {day.fastingDurationStr}
                          </span>
                          {day.isToday && (
                            <span className="text-[10px] bg-[#00CC8A] text-[#042B1E] px-2 py-0.5 rounded-full font-black">
                              اليوم
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div>
                            <span className="text-xs font-black text-[#DFC477] block font-quran">
                              {day.hijriDate}
                            </span>
                            <span className="text-[10px] text-[#CBEFE0]/80 font-sans block">
                              {day.gregorianDateStr}
                            </span>
                          </div>
                          <div className="w-7 h-7 rounded-full bg-[#042B1E] text-[#00CC8A] border border-[#C6A04A]/55 font-bold text-xs flex items-center justify-center">
                            {day.dayNumber}
                          </div>
                        </div>
                      </div>

                      {/* Prayer Grid for the day */}
                      <div className="grid grid-cols-6 gap-1 mt-2.5 pt-2 border-t border-[#C6A04A]/30 text-center font-mono">
                        <div className="bg-[#042B1E] p-1 rounded-lg border border-[#C6A04A]/45">
                          <span className="text-[9px] text-[#DFC477] font-sans block font-bold">الإمساك</span>
                          <span className="text-[11px] font-bold text-[#F8F5EA]">{day.imsak}</span>
                        </div>
                        <div className="bg-[#042B1E]/85 p-1 rounded-lg border border-[#C6A04A]/25">
                          <span className="text-[9px] text-[#CBEFE0]/80 font-sans block">الفجر</span>
                          <span className="text-[11px] font-bold text-[#F8F5EA]">{day.fajr}</span>
                        </div>
                        <div className="bg-[#042B1E]/85 p-1 rounded-lg border border-[#C6A04A]/25">
                          <span className="text-[9px] text-[#CBEFE0]/80 font-sans block">الشروق</span>
                          <span className="text-[11px] font-bold text-[#F8F5EA]">{day.sunrise}</span>
                        </div>
                        <div className="bg-[#042B1E]/85 p-1 rounded-lg border border-[#C6A04A]/25">
                          <span className="text-[9px] text-[#CBEFE0]/80 font-sans block">الظهر</span>
                          <span className="text-[11px] font-bold text-[#F8F5EA]">{day.dhuhr}</span>
                        </div>
                        <div className="bg-[#042B1E]/85 p-1 rounded-lg border border-[#C6A04A]/25">
                          <span className="text-[9px] text-[#CBEFE0]/80 font-sans block">العصر</span>
                          <span className="text-[11px] font-bold text-[#F8F5EA]">{day.asr}</span>
                        </div>
                        <div className="bg-[#00CC8A]/20 p-1 rounded-lg border border-[#00CC8A]/55">
                          <span className="text-[9px] text-[#00CC8A] font-sans block font-black">الإفطار</span>
                          <span className="text-[11px] font-black text-[#F8F5EA]">{day.maghrib}</span>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* TAB 2: FASTING TRACKER (DAY BY DAY 30-DAY TRACKER & CHECKLIST) */}
          {activeTab === 'tracker' && (
            <div className="space-y-3" dir="rtl">
              {/* Summary Stats & 30-Day Progress */}
              <div className="moazen-widget p-4 rounded-2xl border border-[#C6A04A]/50 shadow-sm text-right space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-black text-[#DFC477] font-cairo">
                      متابعة الصيام ويوميات الصائم (30 يوماً)
                    </h4>
                    <p className="text-[11px] text-[#CBEFE0] mt-0.5 leading-relaxed">
                      حدد حالة كل يوم (صائم / مفطر) وتابع صلواتك والقيام مع حفظ تلقائي فوري على جهازك.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleDayDeed(activeRamadanDay, 'fasted')}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 transition-all cursor-pointer border ${
                      trackerData[activeRamadanDay]?.fasted
                        ? 'bg-[#00CC8A] text-[#042B1E] border-[#3CE6AE] shadow-xs'
                        : 'bg-[#042B1E] text-[#DFC477] border-[#C6A04A] hover:border-[#00CC8A]'
                    }`}
                  >
                    {trackerData[activeRamadanDay]?.fasted
                      ? `✓ صمت اليوم (${activeRamadanDay})`
                      : `تسجيل صيام اليوم (${activeRamadanDay})`}
                  </button>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-bold text-[#DFC477]">
                    <span>نسبة إنجاز صيام الشهر الكريم</span>
                    <span className="font-mono text-[#00CC8A]">{fastingPercent}% ({totalFastedDays}/30)</span>
                  </div>
                  <div className="w-full h-2.5 bg-[#042B1E] rounded-full overflow-hidden border border-[#C6A04A]/45">
                    <div
                      className="h-full bg-gradient-to-l from-[#00CC8A] via-[#159568] to-[#DFC477] rounded-full transition-all duration-300"
                      style={{ width: `${fastingPercent}%` }}
                    />
                  </div>
                </div>

                {/* Live Fasted vs Not Fasted / Taraweeh Counters */}
                <div className="grid grid-cols-3 gap-2 pt-0.5 text-center">
                  <div className="moazen-widget-sub p-2.5 rounded-xl border border-[#00CC8A]/40">
                    <span className="text-lg font-black text-[#00CC8A] font-mono block">
                      {totalFastedDays}
                    </span>
                    <span className="text-[10px] font-bold text-[#F8F5EA]">تم صيامه (صائم)</span>
                  </div>
                  <div className="moazen-widget-sub p-2.5 rounded-xl border border-[#C6A04A]/45">
                    <span className="text-lg font-black text-[#DFC477] font-mono block">
                      {remainingOrMissedDays}
                    </span>
                    <span className="text-[10px] font-bold text-[#CBEFE0]">مفطر / متبقي من 30</span>
                  </div>
                  <div className="moazen-widget-sub p-2.5 rounded-xl border border-[#C6A04A]/45">
                    <span className="text-lg font-black text-[#F8F5EA] font-mono block">
                      {totalTaraweehDays}
                    </span>
                    <span className="text-[10px] font-bold text-[#CBEFE0]">ليالي التراويح</span>
                  </div>
                </div>
              </div>

              {/* Quick 30-Day Interactive Grid */}
              <div className="moazen-widget p-3.5 rounded-2xl border border-[#C6A04A]/45 shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#DFC477]">
                    لوحة أيام رمضان السريعة (اضغط على اليوم للتبديل بين صائم / مفطر)
                  </span>
                  <span className="text-[10px] text-[#00CC8A] font-bold">30 يوماً</span>
                </div>
                <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5">
                  {Array.from({ length: 30 }, (_, i) => i + 1).map((dayNum) => {
                    const isFasted = Boolean(trackerData[dayNum]?.fasted);
                    return (
                      <button
                        key={dayNum}
                        type="button"
                        onClick={() => handleToggleDayDeed(dayNum, 'fasted')}
                        className={`py-1.5 px-1 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                          isFasted
                            ? 'bg-[#00CC8A] text-[#042B1E] border-[#3CE6AE] shadow-xs'
                            : 'bg-[#042B1E] text-[#CBEFE0] border-[#C6A04A]/45 hover:border-[#00CC8A]'
                        }`}
                      >
                        <span className="text-[11px] font-black font-mono leading-none">{dayNum}</span>
                        <span className="text-[8px] font-bold mt-0.5 leading-none">
                          {isFasted ? 'صائم ✓' : 'مفطر'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Day by Day Detailed Checklist */}
              <div className="space-y-2">
                {imsakiyaList.map((day) => {
                  const record = trackerData[day.dayNumber] || {
                    fasted: false,
                    prayedCongregation: false,
                    taraweeh: false,
                    charity: false,
                    quranRead: false,
                  };

                  return (
                    <div
                      key={day.dayNumber}
                      className="moazen-widget p-3 rounded-2xl border border-[#C6A04A]/45 shadow-xs text-right space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                              record.fasted
                                ? 'bg-[#00CC8A] text-[#042B1E] border-[#3CE6AE]'
                                : 'bg-[#042B1E] text-[#DFC477] border-[#C6A04A]/45'
                            }`}
                          >
                            {record.fasted ? 'صائم ✓' : 'مفطر / غير مسجل'}
                          </span>
                          <span className="text-[10px] font-sans text-[#CBEFE0]/80">
                            {day.gregorianDateStr}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold font-quran text-[#DFC477]">
                            اليوم {day.dayNumber} من رمضان
                          </span>
                          <div className="w-5 h-5 rounded-full bg-[#042B1E] text-[#00CC8A] border border-[#C6A04A]/50 text-[10px] font-bold flex items-center justify-center">
                            {day.dayNumber}
                          </div>
                        </div>
                      </div>

                      {/* Interactive Action Badges */}
                      <div className="grid grid-cols-5 gap-1 pt-1 border-t border-[#C6A04A]/35 text-[10px] font-bold">
                        {/* 1. الصيام */}
                        <button
                          onClick={() => handleToggleDayDeed(day.dayNumber, 'fasted')}
                          className={`p-1.5 rounded-xl border flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
                            record.fasted
                              ? 'bg-[#00CC8A] text-[#042B1E] border-[#3CE6AE] font-black shadow-xs'
                              : 'bg-[#042B1E] text-[#CBEFE0] border-[#C6A04A]/40 hover:border-[#00CC8A]'
                          }`}
                        >
                          {record.fasted ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                          <span>{record.fasted ? 'صائم' : 'مفطر'}</span>
                        </button>

                        {/* 2. صلاة الجماعة */}
                        <button
                          onClick={() => handleToggleDayDeed(day.dayNumber, 'prayedCongregation')}
                          className={`p-1.5 rounded-xl border flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
                            record.prayedCongregation
                              ? 'bg-[#00CC8A] text-[#042B1E] border-[#3CE6AE] font-black shadow-xs'
                              : 'bg-[#042B1E] text-[#CBEFE0] border-[#C6A04A]/40 hover:border-[#00CC8A]'
                          }`}
                        >
                          {record.prayedCongregation ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                          <span>الصلوات بالمسجد</span>
                        </button>

                        {/* 3. التراويح والقيام */}
                        <button
                          onClick={() => handleToggleDayDeed(day.dayNumber, 'taraweeh')}
                          className={`p-1.5 rounded-xl border flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
                            record.taraweeh
                              ? 'bg-gradient-to-r from-[#C6A04A] to-[#DFC477] text-[#042B1E] border-[#DFC477] font-black shadow-xs'
                              : 'bg-[#042B1E] text-[#CBEFE0] border-[#C6A04A]/40 hover:border-[#00CC8A]'
                          }`}
                        >
                          {record.taraweeh ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                          <span>التراويح والقيام</span>
                        </button>

                        {/* 4. الورد القرآني */}
                        <button
                          onClick={() => handleToggleDayDeed(day.dayNumber, 'quranRead')}
                          className={`p-1.5 rounded-xl border flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
                            record.quranRead
                              ? 'bg-[#00CC8A] text-[#042B1E] border-[#3CE6AE] font-black shadow-xs'
                              : 'bg-[#042B1E] text-[#CBEFE0] border-[#C6A04A]/40 hover:border-[#00CC8A]'
                          }`}
                        >
                          {record.quranRead ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                          <span>ورد القرآن</span>
                        </button>

                        {/* 5. صدقة اليوم */}
                        <button
                          onClick={() => handleToggleDayDeed(day.dayNumber, 'charity')}
                          className={`p-1.5 rounded-xl border flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
                            record.charity
                              ? 'bg-gradient-to-r from-[#C6A04A] to-[#DFC477] text-[#042B1E] border-[#DFC477] font-black shadow-xs'
                              : 'bg-[#042B1E] text-[#CBEFE0] border-[#C6A04A]/40 hover:border-[#00CC8A]'
                          }`}
                        >
                          {record.charity ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                          <span>صدقة اليوم</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: THE LAST 10 NIGHTS & LAYLAT AL-QADR */}
          {activeTab === 'last10' && (
            <div className="space-y-3">
              <div className="islamic-arch-card moazen-widget-featured p-4 rounded-2xl shadow-md text-right space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] bg-gradient-to-r from-[#C6A04A] to-[#DFC477] text-[#042B1E] font-black px-2.5 py-0.5 rounded-full">
                    خيرٌ من ألف شهر
                  </span>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-black font-quran text-[#DFC477]">
                      العشر الأواخر وليلة القدر
                    </h3>
                    <Star className="w-4 h-4 text-[#DFC477] fill-[#DFC477]" />
                  </div>
                </div>
                <p className="text-[11px] text-[#F8F5EA] leading-relaxed font-sans">
                  كان النبي ﷺ إذا دخلت العشر الأواخر شد مئزره، وأحيا ليله، وأيقظ أهله حرصاً على إدراك ليلة القدر التي قال الله تعالى عنها: {`{لَيْلَةُ الْقَدْرِ خَيْرٌ مِّنْ أَلْفِ شَهْرٍ}`}.
                </p>
              </div>

              {/* Supplication of Laylat al-Qadr Card */}
              <div className="bg-[#042B1E] border-2 border-[#00CC8A]/65 p-4 rounded-2xl text-center space-y-2 shadow-sm">
                <span className="text-xs font-bold text-[#DFC477] block">
                  دعاء ليلة القدر الموصى به من النبي ﷺ
                </span>
                <p className="text-lg font-black font-quran text-[#00CC8A] leading-relaxed py-1">
                  «اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي»
                </p>
                <p className="text-[10px] text-[#CBEFE0] font-sans">
                  عن عائشة رضي الله عنها قالت: قلت يا رسول الله، أرأيت إن علمت أي ليلة ليلة القدر ما أقول فيها؟ قال: «قولي: اللهم إنك عفو تحب العفو فاعف عني».
                </p>
              </div>

              {/* Odd Nights of the Last 10 */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[#DFC477] text-right">
                  ليالي الوتر المرجوة (تحري ليلة القدر):
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { night: 'ليلة 21 رمضان', desc: 'أولى الليالي الوترية من العشر الأواخر' },
                    { night: 'ليلة 23 رمضان', desc: 'الليلة الوترية الثانية، فضل عظيم واستغفار' },
                    { night: 'ليلة 25 رمضان', desc: 'انتصاف العشر الأواخر ومضاعفة الاجتهاد' },
                    { night: 'ليلة 27 رمضان', desc: 'أرجى الليالي عند جمهور من الصحابة والعلماء' },
                    { night: 'ليلة 29 رمضان', desc: 'خاتمة الليالي الوترية ووداع الشهر الفضيل' },
                  ].map((item, idx) => (
                    <div
                      key={idx}
                      className="moazen-widget p-3 rounded-xl border border-[#C6A04A]/45 text-right shadow-xs flex items-center justify-between"
                    >
                      <Sparkles className="w-4 h-4 text-[#00CC8A] shrink-0" />
                      <div>
                        <span className="text-xs font-bold font-quran text-[#DFC477] block">
                          {item.night}
                        </span>
                        <span className="text-[10px] text-[#CBEFE0]/85 font-sans block mt-0.5">
                          {item.desc}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Suggested Worship Schedule */}
              <div className="moazen-widget p-3.5 rounded-2xl border border-[#C6A04A]/45 shadow-xs text-right space-y-2">
                <h4 className="text-xs font-black text-[#DFC477]">برنامج إحياء العشر الأواخر:</h4>
                <ul className="text-[11px] text-[#F8F5EA] space-y-1.5 list-disc list-inside">
                  <li>الاعتكاف أو لزوم المسجد ما تيسر بعد صلاة العشاء والتراويح.</li>
                  <li>صلاة التهجد في الثلث الأخير من الليل مع إطالة السجود والركوع.</li>
                  <li>الإكثار من الصدقة اليومية ولو بالقليل لنيل ثواب ألف شهر.</li>
                  <li>المحافظة على أذكار الصباح والمساء والاستغفار بالأسحار.</li>
                  <li>كثرة ترديد: «اللهم إنك عفو تحب العفو فاعف عني».</li>
                </ul>
              </div>
            </div>
          )}

          {/* TAB 4: RAMADAN DUAS & REMEMBRANCES */}
          {activeTab === 'duas' && (
            <div className="space-y-3">
              <div className="text-right">
                <h3 className="text-xs font-black text-[#DFC477]">أدعية رمضان والإفطار والسحور المأثورة</h3>
                <span className="text-[11px] text-[#CBEFE0]">
                  قال النبي ﷺ: «ثلاثة لا ترد دعوتهم: الصائم حتى يفطر...»
                </span>
              </div>

              <div className="space-y-2.5">
                {ramadanDuas.map((d, idx) => (
                  <div
                    key={idx}
                    className="moazen-widget p-3.5 rounded-2xl border border-[#C6A04A]/45 shadow-xs text-right space-y-2"
                  >
                    <div className="flex items-center justify-between flex-wrap gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() =>
                            shareOrDownloadAsImageCard({
                              categoryBadge: 'أدعية شهر رمضان المبارك',
                              title: d.title,
                              mainText: d.arabic,
                              referenceText: `${d.source} — ${d.fadl}`,
                            })
                          }
                          className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/55 hover:border-[#00CC8A] text-[10px] font-bold transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3 text-[#DFC477]" />
                          <span>بطاقة (5 خلفيات)</span>
                        </button>
                        <button
                          onClick={() =>
                            shareIslamicText({
                              title: `رمضان • ${d.title}`,
                              body: d.arabic,
                              source: `${d.source} — ${d.fadl}`,
                            })
                          }
                          className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#00CC8A] text-[#042B1E] hover:bg-[#3CE6AE] text-[10px] font-black transition-colors cursor-pointer"
                        >
                          <Share2 className="w-3 h-3" />
                          <span>نص</span>
                        </button>
                        <span className="text-[10px] bg-[#042B1E] text-[#00CC8A] border border-[#00CC8A]/35 px-2 py-0.5 rounded-md font-bold">
                          {d.source}
                        </span>
                      </div>
                      <h4 className="text-xs font-black text-[#DFC477] font-quran">{d.title}</h4>
                    </div>

                    <p className="text-sm font-bold font-quran text-[#F8F5EA] bg-[#042B1E] p-2.5 rounded-xl border border-[#C6A04A]/45 leading-relaxed">
                      {d.arabic}
                    </p>

                    <p className="text-[10px] text-[#CBEFE0]/85 font-sans leading-relaxed">
                      {d.fadl}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: KHATMA PLANNER IN RAMADAN */}
          {activeTab === 'khatma' && (
            <div className="space-y-3 text-right">
              <div className="islamic-arch-card moazen-widget-featured p-4 rounded-2xl shadow-sm space-y-2">
                <h4 className="text-xs font-bold text-[#DFC477]">جدول ختم القرآن الكريم في رمضان</h4>
                <p className="text-[11px] text-[#F8F5EA] leading-relaxed font-sans">
                  القرآن الكريم 604 صفحات، مقسم إلى 30 جزءاً. يمكنك اختيار وتيرة الختمة التي تناسبك:
                </p>
              </div>

              {/* Options of Khatma */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="moazen-widget p-3 rounded-2xl border border-[#00CC8A]/50 shadow-xs text-center space-y-1">
                  <span className="text-[10px] bg-[#00CC8A] text-[#042B1E] font-black px-2 py-0.5 rounded-full">
                    ختمة واحدة (30 يوماً)
                  </span>
                  <p className="text-base font-black text-[#DFC477] mt-1">جزء واحد يومياً</p>
                  <p className="text-[10px] text-[#CBEFE0]">20 صفحة في اليوم (4 صفحات بعد كل صلاة مكتوبة)</p>
                </div>

                <div className="moazen-widget p-3 rounded-2xl border border-[#C6A04A]/60 shadow-xs text-center space-y-1">
                  <span className="text-[10px] bg-[#042B1E] text-[#DFC477] border border-[#C6A04A]/55 font-bold px-2 py-0.5 rounded-full">
                    ختمتان (15 يوماً لكل ختمة)
                  </span>
                  <p className="text-base font-black text-[#DFC477] mt-1">جزآن يومياً</p>
                  <p className="text-[10px] text-[#CBEFE0]">40 صفحة في اليوم (8 صفحات بعد كل صلاة مكتوبة)</p>
                </div>

                <div className="moazen-widget p-3 rounded-2xl border border-[#C6A04A]/45 shadow-xs text-center space-y-1">
                  <span className="text-[10px] bg-[#042B1E] text-[#00CC8A] border border-[#00CC8A]/45 font-bold px-2 py-0.5 rounded-full">
                    ثلاث ختمات (10 أيام لكل ختمة)
                  </span>
                  <p className="text-base font-black text-[#DFC477] mt-1">3 أجزاء يومياً</p>
                  <p className="text-[10px] text-[#CBEFE0]">60 صفحة في اليوم (12 صفحة بعد كل صلاة مكتوبة)</p>
                </div>
              </div>

              {/* Direct Quran Access Button */}
              {onOpenQuranReader && (
                <button
                  onClick={() => onOpenQuranReader(1, 1, user.lastReadPage || 1)}
                  className="w-full bg-[#00CC8A] hover:bg-[#3CE6AE] text-[#042B1E] border border-[#3CE6AE] py-3 rounded-2xl text-xs font-black transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer mt-2"
                >
                  <BookOpen className="w-4 h-4 text-[#042B1E]" />
                  <span>متابعة القراءة من صفحة {user.lastReadPage || 1} ({user.lastReadSurahName || 'سورة الفاتحة'})</span>
                </button>
              )}
            </div>
          )}

          {/* TAB 6: FIQH OF FASTING, VIRTUES OF RAMADAN & LAYLAT AL-QADR */}
          {activeTab === 'fiqh' && (
            <div className="space-y-3 text-right" dir="rtl">
              <div className="moazen-widget-featured p-4 rounded-2xl shadow-xs">
                <h3 className="text-sm font-black text-[#DFC477] font-cairo">
                  موسوعة فقه الصيام وفضائل رمضان وليلة القدر وزكاة الفطر
                </h3>
                <p className="text-[11px] text-[#CBEFE0] mt-1">
                  أحكام شرعية موثقة بأدلتها من القرآن الكريم والسنة النبوية الصحيحة وأقوال أهل العلم.
                </p>
              </div>

              {RAMADAN_FIQH_ENCYCLOPEDIA.map((sec) => (
                <div
                  key={sec.id}
                  className="moazen-widget p-4 rounded-2xl border border-[#C6A04A]/45 shadow-xs space-y-2.5"
                >
                  <h4 className="text-sm font-black text-[#DFC477] font-cairo border-b border-[#C6A04A]/35 pb-2">
                    {sec.title}
                  </h4>
                  <p className="text-xs text-[#F8F5EA] leading-relaxed">{sec.summary}</p>
                  <ul className="space-y-1.5 text-xs text-[#F8F5EA]">
                    {sec.details.map((r, i) => (
                      <li key={i} className="moazen-widget-sub p-2.5 rounded-xl border border-[#C6A04A]/30 leading-relaxed">
                        <span className="text-[#00CC8A]">✦</span> {r}
                      </li>
                    ))}
                  </ul>
                  <div className="bg-[#042B1E] p-3 rounded-xl border border-[#C6A04A]/50">
                    <span className="text-[10px] font-bold text-[#00CC8A] block mb-0.5">الدليل الشرعي:</span>
                    <p className="text-xs font-bold font-amiri text-[#DFC477] leading-loose">{sec.evidence}</p>
                  </div>
                  <div className="text-[10px] text-[#CBEFE0]/85 pt-1">
                    <strong className="text-[#DFC477]">المصدر الموثق:</strong> {sec.source}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
