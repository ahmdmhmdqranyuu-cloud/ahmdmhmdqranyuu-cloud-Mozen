import React from 'react';
import { Bell, Settings } from 'lucide-react';
import { AppLanguage } from '../utils/i18n';
import { triggerLightHaptic } from '../utils/haptics';

interface RafeeqBannerWidgetProps {
  language?: AppLanguage;
  hasNotificationDot?: boolean;
  onOpenSettings: () => void;
  onOpenNotifications: () => void;
}

export const RafeeqBannerWidget: React.FC<RafeeqBannerWidgetProps> = React.memo(
  ({ language = 'ar', hasNotificationDot = true, onOpenSettings, onOpenNotifications }) => {
    const isRtl = language === 'ar' || language === 'ur';

    return (
      <div className="mx-3 mt-1.5 mb-1.5 select-none shrink-0" dir="ltr">
        {/* Outer 3D Unified Gold Metallic Frame */}
        <div
          className="relative rounded-[22px] p-[3px] overflow-hidden shadow-[0_12px_28px_-6px_rgba(2,24,16,0.55),0_3px_12px_rgba(198,160,74,0.28)]"
          style={{
            background:
              'linear-gradient(145deg, #DFC477 0%, #C6A04A 48%, #DFC477 100%)',
          }}
        >
          <div className="relative w-full aspect-[720/300] rounded-[19px] overflow-hidden bg-[#042B1E] shadow-[inset_0_1px_2px_rgba(223,196,119,0.25),inset_0_-2px_4px_rgba(4,43,30,0.45)]">
            <img
              src="/assets/aistudio/________________5564ace6.jpg?v=2"
              alt={isRtl ? 'رفيق المسلم - مؤذنك الإسلامي' : 'Rafeeq Al-Muslim Banner'}
              decoding="async"
              className="w-full h-full object-cover object-center scale-[1.01] pointer-events-none select-none"
            />

            {/* Two Real Interactive Circular Buttons Top-Right matching Emerald & Gold Visual */}
            <div className="absolute top-[4.5%] right-[1.6%] z-20 flex items-center gap-1.5 sm:gap-2.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerLightHaptic();
                  onOpenSettings();
                }}
                aria-label={isRtl ? 'الإعدادات' : 'Settings'}
                title={isRtl ? 'الإعدادات' : 'Settings'}
                className="relative min-w-[44px] min-h-[44px] w-[11.2%] max-w-[52px] aspect-square rounded-full flex items-center justify-center bg-gradient-to-b from-[#087A50] to-[#042B1E] border-2 border-[#DFC477] shadow-[0_4px_12px_rgba(2,24,16,0.55),inset_0_1.5px_2px_rgba(0,204,138,0.32)] hover:scale-105 active:scale-95 transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00CC8A]"
              >
                <Settings className="w-5 h-5 text-[#DFC477] stroke-[2.2]" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerLightHaptic();
                  onOpenNotifications();
                }}
                aria-label={isRtl ? 'التنبيهات والمواقيت' : 'Notifications & Prayer Times'}
                title={isRtl ? 'التنبيهات والمواقيت' : 'Notifications & Prayer Times'}
                className="relative min-w-[44px] min-h-[44px] w-[11.2%] max-w-[52px] aspect-square rounded-full flex items-center justify-center bg-gradient-to-b from-[#087A50] to-[#042B1E] border-2 border-[#DFC477] shadow-[0_4px_12px_rgba(2,24,16,0.55),inset_0_1.5px_2px_rgba(0,204,138,0.32)] hover:scale-105 active:scale-95 transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00CC8A]"
              >
                <Bell className="w-5 h-5 text-[#DFC477] stroke-[2.2] fill-[#DFC477]/25" />
                {hasNotificationDot && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[#00CC8A] ring-2 ring-[#042B1E]"
                  />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
);
