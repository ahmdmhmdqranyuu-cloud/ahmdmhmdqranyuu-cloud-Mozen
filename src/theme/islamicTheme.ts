/**
 * Centralized Islamic Emerald (#00CC8A & #042B1E-#087A50) & Luxury Gold Visual Identity System
 * Strictly unified across every screen, modal, widget, and player.
 */

export const ISLAMIC_PALETTE = {
  // Signature Vibrant Emerald Glow & Primary Greens
  mintGlow: '#00CC8A',        // الزمردي المضيء الأساسي الجديد
  primaryGreen: '#087A50',    // الأخضر الإسلامي الأساسي
  emeraldGreen: '#075B40',    // الأخضر الزمردي
  deepGreen: '#064832',       // الأخضر العميق
  sanctuaryGreen: '#042B1E',  // الأخضر الداكن العميق للخلفيات
  royalGreen: '#126B49',      // الأخضر الملكي
  naturalGreen: '#159568',    // الأخضر الطبيعي
  lightGreen: '#CBEFE0',      // النعناعي الفاتح للنصوص على الزمردي
  bgGreen: '#042B1E',         // الخلفية الزمردية الداكنة

  // Warm Ivory & Cream (Typography & Mushaf Highlights)
  ivory: '#F8F5EA',           // العاجي الإسلامي للنصوص
  cream: '#F2EEDF',           // الكريمي
  white: '#FFFFFF',           // الأبيض

  // Luxury Gold Accents
  goldLuxury: '#C6A04A',      // الذهبي الفاخر
  goldRadiant: '#DFC477',     // الذهبي المضيء

  // Typography
  textPrimary: '#F8F5EA',     // النصوص الأساسية على الزمردي
  textMuted: '#CBEFE0CC',     // النصوص الثانوية المتزنة
  textOnBright: '#042B1E',    // النصوص الداكنة فوق #00CC8A أو الذهبي
} as const;

export const ISLAMIC_GRADIENTS = {
  canvas: 'linear-gradient(180deg, #042B1E 0%, #064832 52%, #042419 100%)',
  emeraldHeader: 'linear-gradient(145deg, #087A50 0%, #075B40 52%, #042B1E 100%)',
  deepSanctuary: 'linear-gradient(155deg, #075B40 0%, #042B1E 100%)',
  royalButton: 'linear-gradient(135deg, #00CC8A 0%, #159568 55%, #087A50 100%)',
  emeraldCard: 'linear-gradient(155deg, #0B6847 0%, #074F37 55%, #053827 100%)',
  subEmeraldCard: 'linear-gradient(155deg, #064832 0%, #042B1E 100%)',
  goldBevel: 'linear-gradient(145deg, #DFC477 0%, #C6A04A 50%, #DFC477 100%)',
} as const;

export const ISLAMIC_SECTION_THEMES = {
  quran: {
    headerBg: 'bg-gradient-to-br from-[#075B40] via-[#064832] to-[#042B1E]',
    surfaceBg: 'bg-[#064832]',
    accentBorder: 'border-[#C6A04A]',
    highlightBg: 'bg-[#00CC8A]',
  },
  azkar: {
    headerBg: 'bg-gradient-to-br from-[#087A50] via-[#075B40] to-[#042B1E]',
    surfaceBg: 'bg-[#064832]',
    accentBorder: 'border-[#C6A04A]',
    highlightBg: 'bg-[#00CC8A]',
  },
  prayer: {
    headerBg: 'bg-gradient-to-br from-[#087A50] via-[#075B40] to-[#042B1E]',
    surfaceBg: 'bg-[#064832]',
    accentBorder: 'border-[#C6A04A]',
    highlightBg: 'bg-[#00CC8A]',
  },
  hajj: {
    headerBg: 'bg-gradient-to-br from-[#064832] via-[#075B40] to-[#126B49]',
    surfaceBg: 'bg-[#064832]',
    accentBorder: 'border-[#C6A04A]',
    highlightBg: 'bg-[#00CC8A]',
  },
  ramadan: {
    headerBg: 'bg-gradient-to-br from-[#075B40] via-[#064832] to-[#042B1E]',
    surfaceBg: 'bg-[#064832]',
    accentBorder: 'border-[#DFC477]',
    highlightBg: 'bg-[#00CC8A]',
  },
  namesOfAllah: {
    headerBg: 'bg-gradient-to-br from-[#075B40] via-[#064832] to-[#042B1E]',
    surfaceBg: 'bg-[#064832]',
    accentBorder: 'border-[#C6A04A]',
    highlightBg: 'bg-[#00CC8A]',
  },
  settings: {
    headerBg: 'bg-gradient-to-br from-[#087A50] via-[#075B40] to-[#042B1E]',
    surfaceBg: 'bg-[#042B1E]',
    accentBorder: 'border-[#C6A04A]',
    highlightBg: 'bg-[#00CC8A]',
  },
} as const;

export const ISLAMIC_UI_CLASSES = {
  headerEmerald:
    'islamic-emerald-header text-[#F8F5EA] border-b-2 border-[#C6A04A] shadow-[0_6px_20px_rgba(2,24,16,0.45)]',
  backBtnOnEmerald:
    'w-10 h-10 rounded-full bg-[#042B1E]/75 hover:bg-[#042B1E] border border-[#DFC477]/65 flex items-center justify-center text-[#DFC477] transition-colors cursor-pointer shrink-0',
  btnPrimary:
    'bg-[#00CC8A] hover:bg-[#00B87B] active:bg-[#087A50] text-[#042B1E] font-black border border-[#DFC477]/70 shadow-sm transition-colors cursor-pointer',
  btnGold:
    'bg-gradient-to-r from-[#C6A04A] to-[#DFC477] hover:brightness-105 text-[#042B1E] font-black border border-[#DFC477] shadow-sm transition-all cursor-pointer',
  btnSecondary:
    'bg-[#064832] hover:bg-[#087A50] text-[#CBEFE0] font-bold border border-[#00CC8A]/45 transition-colors cursor-pointer',
  btnIvory:
    'bg-[#042B1E] hover:bg-[#064832] text-[#F8F5EA] font-bold border border-[#C6A04A]/65 transition-colors cursor-pointer',
  card: 'moazen-widget rounded-2xl border border-[#C6A04A] text-[#F8F5EA]',
  subCard: 'moazen-widget-sub rounded-xl border border-[#C6A04A]/55 text-[#F8F5EA]',
} as const;
