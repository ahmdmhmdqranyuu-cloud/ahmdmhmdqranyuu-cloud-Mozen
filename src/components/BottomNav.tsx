import React, { useMemo } from 'react';
import { AppLanguage, getTranslation } from '../utils/i18n';

export type TabKey = 'home' | 'quran' | 'prayer' | 'qibla' | 'ramadan' | 'settings' | 'profile' | 'more';

interface BottomNavProps {
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
  language?: AppLanguage;
  hidden?: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = React.memo(({
  activeTab,
  onTabChange,
  language,
  hidden = false,
}) => {
  const t = useMemo(() => getTranslation(language), [language]);
  const tabs: { id: TabKey; label: string; iconSrc: string }[] = useMemo(
    () => [
      {
        id: 'home',
        label: t.navHome,
        iconSrc: '/assets/icons/nav_home.png?v=4',
      },
      {
        id: 'prayer',
        label: t.navPrayer,
        iconSrc: '/assets/icons/nav_prayer.png?v=4',
      },
      {
        id: 'quran',
        label: t.navQuran,
        iconSrc: '/assets/icons/nav_quran.png?v=4',
      },
      {
        id: 'qibla',
        label: t.navQibla,
        iconSrc: '/assets/icons/nav_qibla.png?v=4',
      },
      {
        id: 'settings',
        label: t.navSettings,
        iconSrc: '/assets/icons/nav_settings.png?v=4',
      },
    ],
    [t]
  );

  // Completely hide inside Settings page and all of its sub-pages
  if (hidden || activeTab === 'settings') {
    return null;
  }

  return (
    <nav
      aria-label="الشريط السفلي"
      className="fixed bottom-0 inset-x-0 w-full z-[60] moazen-bottom-nav rounded-t-[24px] rounded-b-none border-t-[1.5px] border-x border-b-0 border-[#C6A04A] shadow-[0_-6px_22px_rgba(6,72,50,0.28)] select-none transition-all duration-200 pb-[env(safe-area-inset-bottom,0px)]"
    >
      <div className="w-full max-w-2xl mx-auto px-2 py-0.5">
        <div className="flex items-center justify-between">
          {tabs.map((tab) => {
            const isActive =
              activeTab === tab.id ||
              (tab.id === 'home' &&
                activeTab !== 'prayer' &&
                activeTab !== 'quran' &&
                activeTab !== 'qibla');

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className="flex-1 flex flex-col items-center justify-center transition-all cursor-pointer relative py-0.5"
                title={tab.label}
              >
                <div
                  className={`w-6.5 h-6.5 sm:w-7 sm:h-7 rounded-full overflow-hidden flex items-center justify-center transition-all duration-150 p-0.5 ${
                    isActive
                      ? 'scale-105 ring-2 ring-[#00CC8A] bg-[#064832] shadow-[0_0_10px_rgba(0,204,138,0.45)]'
                      : 'bg-[#064832]/90 border border-[#C6A04A]/70 opacity-90 hover:opacity-100'
                  }`}
                >
                  <img
                    src={tab.iconSrc}
                    alt={tab.label}
                    decoding="async"
                    className="w-full h-full object-contain"
                  />
                </div>
                <span
                  className={`text-[8.5px] sm:text-[9px] leading-tight mt-0.5 tracking-tight transition-colors ${
                    isActive ? 'text-[#00CC8A] font-black' : 'text-[#DFC477]/90 font-bold'
                  }`}
                >
                  {tab.label}
                </span>

                {isActive && (
                  <span className="w-4 h-0.5 bg-[#00CC8A] rounded-full mt-0.5 transition-all duration-200" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
});

