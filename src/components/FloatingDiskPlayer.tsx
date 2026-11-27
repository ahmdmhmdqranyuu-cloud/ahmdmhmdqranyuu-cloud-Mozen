import React, { useEffect, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  X,
  ChevronDown,
  ShieldCheck,
  Sparkles,
  Volume2,
  Loader2,
  Disc3,
} from 'lucide-react';
import {
  diskAudioPlayerService,
  DiskPlayerState,
} from '../utils/diskAudioPlayerService';

export const FloatingDiskPlayer: React.FC = () => {
  const [playerState, setPlayerState] = useState<DiskPlayerState>(() =>
    diskAudioPlayerService.getState()
  );

  useEffect(() => {
    const unsub = diskAudioPlayerService.subscribe((s) => setPlayerState(s));
    return unsub;
  }, []);

  const { track, isPlaying, isLoading, currentTime, duration, isExpanded, playbackRate } =
    playerState;

  if (!track) return null;

  const formatTime = (secs: number) => {
    if (!isFinite(secs) || secs < 0) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const isRuqyah = track.type === 'ruqyah';

  return (
    <div
      className="fixed bottom-20 left-3 right-3 sm:left-6 sm:right-auto z-[85] max-w-sm pointer-events-none select-none font-cairo"
      dir="rtl"
    >
      {/* ==================== 1. COLLAPSED STATE: COMPACT ROTATING DISK / CYLINDER ==================== */}
      {!isExpanded ? (
        <div className="flex items-center gap-2 pointer-events-auto animate-fadeIn">
          {/* Circular Vinyl Disk Button */}
          <button
            type="button"
            onClick={() => diskAudioPlayerService.setExpanded(true)}
            aria-label="توسيع مشغل الصوت"
            title="اضغط للتوسيع والتحكم في الصوت"
            className="relative w-16 h-16 rounded-full shadow-2xl flex items-center justify-center cursor-pointer transition-transform active:scale-95 hover:scale-105 focus:outline-none"
          >
            {/* Outer Circular Progress Ring */}
            <svg
              className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
              viewBox="0 0 64 64"
            >
              <circle
                cx="32"
                cy="32"
                r="30"
                fill="none"
                stroke="rgba(198, 160, 74, 0.3)"
                strokeWidth="2.5"
              />
              <circle
                cx="32"
                cy="32"
                r="30"
                fill="none"
                stroke="#00CC8A"
                strokeWidth="3"
                strokeDasharray={2 * Math.PI * 30}
                strokeDashoffset={2 * Math.PI * 30 * (1 - progressPercent / 100)}
                strokeLinecap="round"
              />
            </svg>

            {/* Rotating Vinyl Record Texture */}
            <div
              className={`w-14 h-14 rounded-full bg-[radial-gradient(circle,#087A50_0%,#064832_48%,#075B40_62%,#042B1E_100%)] border-2 border-[#C6A04A] shadow-inner flex items-center justify-center relative overflow-hidden ${
                isPlaying ? 'animate-[spin_5s_linear_infinite]' : ''
              }`}
            >
              {/* Vinyl Grooves Sheen */}
              <div className="absolute inset-1 rounded-full border border-[#00CC8A]/25 pointer-events-none" />
              <div className="absolute inset-2.5 rounded-full border border-[#DFC477]/30 pointer-events-none" />

              {/* Center Disk Icon Label */}
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#DFC477] to-[#C6A04A] p-1 flex items-center justify-center shadow-md relative">
                {isRuqyah ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-[#042B1E]" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#042B1E]" />
                )}
                {/* Center Spindle Hole */}
                <div className="w-1.5 h-1.5 rounded-full bg-[#042B1E] border border-[#DFC477] absolute" />
              </div>
            </div>

            {/* Floating Mini Status / Loading Badge */}
            <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#00CC8A] border border-[#DFC477] shadow-md flex items-center justify-center text-[#042B1E]">
              {isLoading ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : isPlaying ? (
                <Disc3 className="w-3 h-3 animate-pulse" />
              ) : (
                <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
              )}
            </div>
          </button>

          {/* Floating Label beside Disk */}
          <button
            type="button"
            onClick={() => diskAudioPlayerService.setExpanded(true)}
            className="moazen-widget hover:border-[#00CC8A] px-3 py-1.5 rounded-2xl border border-[#C6A04A] shadow-xl flex items-center gap-2 transition-all cursor-pointer text-right group"
            title="اضغط لفتح شريط التحكم في الصوت"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isPlaying ? 'bg-[#00CC8A] animate-ping' : 'bg-[#C6A04A]'
              }`}
            />
            <div className="min-w-0">
              <span className="text-xs font-black text-[#DFC477] block truncate max-w-[130px]">
                {track.title}
              </span>
              <span className="text-[10px] text-[#CBEFE0]/85 block font-sans tabular-nums">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>
          </button>
        </div>
      ) : (
        /* ==================== 2. EXPANDED STATE: FULL SCRUBBER & CONTROLS ==================== */
        <div className="moazen-widget pointer-events-auto p-3.5 sm:p-4 rounded-3xl shadow-2xl border-2 border-[#C6A04A] animate-fadeIn">
          {/* Top Bar: Title, Minimize, and Close */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#C6A04A]/35">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-8 h-8 rounded-full bg-[#042B1E] text-[#00CC8A] flex items-center justify-center shrink-0 border border-[#C6A04A] ${
                  isPlaying ? 'animate-[spin_5s_linear_infinite]' : ''
                }`}
              >
                {isRuqyah ? (
                  <ShieldCheck className="w-4 h-4 text-[#00CC8A]" />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#DFC477]" />
                )}
              </div>
              <div className="min-w-0 text-right">
                <h4 className="text-xs sm:text-sm font-black text-[#DFC477] truncate">
                  {track.title}
                </h4>
                <p className="text-[10px] text-[#CBEFE0]/80 truncate font-sans">
                  {track.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {/* Minimize to Circular Disk */}
              <button
                type="button"
                onClick={() => diskAudioPlayerService.setExpanded(false)}
                className="w-8 h-8 rounded-full bg-[#042B1E] hover:bg-[#064832] text-[#00CC8A] border border-[#C6A04A]/60 flex items-center justify-center cursor-pointer transition-colors"
                title="تصغير إلى أسطوانة دائرية"
              >
                <ChevronDown className="w-4 h-4" />
              </button>

              {/* Stop & Close Player */}
              <button
                type="button"
                onClick={() => diskAudioPlayerService.stop()}
                className="w-8 h-8 rounded-full bg-[#042B1E] hover:bg-[#064832] text-[#DFC477] border border-[#C6A04A]/60 flex items-center justify-center cursor-pointer transition-colors"
                title="إيقاف وإغلاق المشغل"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Progress Slider (Scrubber) */}
          <div className="pt-3 pb-1">
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={1}
              value={currentTime}
              onChange={(e) => diskAudioPlayerService.seekTo(Number(e.target.value))}
              className="w-full h-1.5 bg-[#042B1E] rounded-lg appearance-none cursor-pointer accent-[#00CC8A]"
            />
            <div className="flex justify-between items-center text-[11px] font-sans font-bold text-[#CBEFE0]/85 pt-1 tabular-nums">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Controls Bar: Rewind 15s, Play/Pause, Forward 15s, Speed */}
          <div className="flex items-center justify-between pt-2">
            {/* Speed Toggle */}
            <button
              type="button"
              onClick={() => {
                const rates = [1.0, 1.25, 1.5];
                const next = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
                diskAudioPlayerService.setPlaybackRate(next);
              }}
              className="px-2 py-1 rounded-lg bg-[#042B1E] hover:bg-[#064832] border border-[#C6A04A]/50 text-[10px] font-bold text-[#DFC477] font-sans cursor-pointer transition-colors"
              title="تغيير سرعة الصوت"
            >
              {playbackRate}x
            </button>

            {/* Playback Controls Center */}
            <div className="flex items-center gap-3">
              {/* Rewind 15s */}
              <button
                type="button"
                onClick={() => diskAudioPlayerService.seekBy(-15)}
                className="w-9 h-9 rounded-full bg-[#042B1E] hover:bg-[#064832] border border-[#C6A04A]/50 text-[#00CC8A] flex items-center justify-center cursor-pointer transition-all active:scale-90"
                title="تأخير 15 ثانية"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              {/* Main Play / Pause Button */}
              <button
                type="button"
                onClick={() => diskAudioPlayerService.togglePlayPause()}
                className="w-12 h-12 rounded-full bg-[#00CC8A] hover:bg-[#00B87B] text-[#042B1E] border border-[#DFC477] flex items-center justify-center shadow-lg cursor-pointer transition-transform active:scale-90"
                title={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
              >
                {isLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>

              {/* Forward 15s */}
              <button
                type="button"
                onClick={() => diskAudioPlayerService.seekBy(15)}
                className="w-9 h-9 rounded-full bg-[#042B1E] hover:bg-[#064832] border border-[#C6A04A]/50 text-[#00CC8A] flex items-center justify-center cursor-pointer transition-all active:scale-90"
                title="تقديم 15 ثانية"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            </div>

            {/* Collapse Button */}
            <button
              type="button"
              onClick={() => diskAudioPlayerService.setExpanded(false)}
              className="px-2.5 py-1 rounded-lg bg-[#042B1E] hover:bg-[#064832] border border-[#C6A04A]/50 text-[11px] font-bold text-[#F8F5EA] cursor-pointer transition-colors"
              title="تصغير إلى أسطوانة دائرية"
            >
              تصغير
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
