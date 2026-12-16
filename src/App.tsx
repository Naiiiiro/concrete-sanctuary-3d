import { useEffect, useRef, useState, useCallback } from 'react';
import {
  Sun,
  Sunset,
  Moon,
  Volume2,
  VolumeX,
  Home,
  Sofa,
  Trees,
  PanelTopOpen,
  PanelTopClose,
  Sparkles,
  X,
  HelpCircle,
} from 'lucide-react';
import { SceneManager } from './scene/SceneManager';
import type { CameraPreset, HoverInfo, LightingMood } from './scene/types';

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<SceneManager | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [ready, setReady] = useState(false);
  const [mood, setMood] = useState<LightingMood>('morning');
  const [roofOpen, setRoofOpen] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPreset>('overview');
  const [muted, setMuted] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [discovered, setDiscovered] = useState({ count: 0, total: 0 });
  const [toast, setToast] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(true);
  const [isTouch, setIsTouch] = useState(false);

  const triggerToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(() => {
    setIsTouch(window.matchMedia('(pointer: coarse)').matches);
    const el = mountRef.current;
    if (!el) return;

    const mgr = new SceneManager(el, {
      onHoverChange: (info) => setHoverInfo(info),
      onDiscoveredCount: (count, total, latestLabel) => {
        setDiscovered({ count, total });
        if (latestLabel) {
          triggerToast(
            count === total
              ? `全數探索完成！已收集全部 ${total} 處機關、小動物與植物 ✨`
              : `已探索 · ${latestLabel}（${count}/${total}）`
          );
        }
      },
      onPettedToast: (text) => triggerToast(text),
      onReady: () => setReady(true),
      onRoofChange: (open) => setRoofOpen(open),
    });
    managerRef.current = mgr;

    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      mgr.dispose();
      managerRef.current = null;
    };
  }, [triggerToast]);

  const handleMood = useCallback((next: LightingMood) => {
    setMood(next);
    managerRef.current?.setMood(next);
  }, []);

  const handleRoofToggle = useCallback(() => {
    const mgr = managerRef.current;
    if (!mgr) return;
    mgr.setRoofOpen(!mgr.isRoofOpen());
  }, []);

  const handlePreset = useCallback((preset: CameraPreset) => {
    setActivePreset(preset);
    managerRef.current?.goToPreset(preset);
  }, []);

  const handleMuteToggle = useCallback(() => {
    const mgr = managerRef.current;
    if (!mgr) return;
    setMuted(mgr.audio.toggleMute());
  }, []);

  // Convenient keyboard shortcuts on desktop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === 'r') handleRoofToggle();
      else if (k === '1') handlePreset('overview');
      else if (k === '2') handlePreset('interior');
      else if (k === '3') handlePreset('garden');
      else if (k === 'm') handleMuteToggle();
      else if (k === 't') {
        const order: LightingMood[] = ['morning', 'dusk', 'night'];
        setMood((prev) => {
          const next = order[(order.indexOf(prev) + 1) % order.length];
          managerRef.current?.setMood(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRoofToggle, handlePreset, handleMuteToggle]);

  const isDarkHud = mood === 'night';
  const glass = isDarkHud ? 'hud-glass-dark text-amber-50' : 'hud-glass text-stone-800';
  const subText = isDarkHud ? 'text-amber-100/70' : 'text-stone-600';
  const activeBtn = isDarkHud
    ? 'bg-amber-300/25 text-amber-100 ring-1 ring-amber-200/35'
    : 'bg-stone-800 text-amber-50 shadow-sm';
  const idleBtn = isDarkHud
    ? 'text-amber-100/75 hover:text-amber-50 hover:bg-white/10'
    : 'text-stone-700 hover:text-stone-950 hover:bg-stone-900/5';

  // Clamp tooltip safely inside viewport
  const tipStyle = hoverInfo
    ? {
        left: `${Math.min(window.innerWidth - 190, Math.max(12, hoverInfo.x + 16))}px`,
        top: `${Math.min(window.innerHeight - 74, Math.max(12, hoverInfo.y - 12))}px`,
      }
    : undefined;

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#cfd8cf]">
      {/* 3D WebGL Canvas */}
      <div
        ref={mountRef}
        className={`h-full w-full cursor-grab transition-opacity duration-700 ${
          ready ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Subtle initial fade loader */}
      {!ready && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#e5e2d9]">
          <div className="flex flex-col items-center gap-2 text-stone-600">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-stone-400/40 border-t-stone-700" />
            <span className="text-xs tracking-widest">正在佈置暖嶼小屋…</span>
          </div>
        </div>
      )}

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-2 p-3 sm:p-4">
        {/* Top-Left Title & Exploration Counter */}
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <div className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-2 transition-colors duration-500 ${glass}`}>
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.85)]" />
            <div className="leading-tight">
              <h1 className="text-sm font-semibold tracking-wider sm:text-[15px]">暖嶼小屋</h1>
              <p className={`hidden text-[10px] tracking-[0.14em] uppercase sm:block ${subText}`}>
                Concrete Sanctuary
              </p>
            </div>
            <div
              className={`ml-1 flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                isDarkHud ? 'bg-white/10 text-amber-200' : 'bg-stone-900/6 text-stone-700'
              }`}
              title="點擊屋內機關（門、抽屜、櫥櫃、電器）、小動物與植物來收集探索進度"
            >
              <Sparkles className="h-3 w-3 text-amber-500" />
              <span>
                {discovered.count}/{discovered.total}
              </span>
            </div>
          </div>
        </div>

        {/* Top-Right Compact Controls */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          {/* Camera View Presets */}
          <div className={`flex items-center rounded-full p-1 transition-colors duration-500 ${glass}`}>
            {(
              [
                ['overview', '全景', Home],
                ['interior', '室內', Sofa],
                ['garden', '花園', Trees],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => handlePreset(id)}
                className={`flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition-all ${
                  activePreset === id ? activeBtn : idleBtn
                }`}
                aria-label={label}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{label}</span>
              </button>
            ))}
          </div>

          {/* Roof Open / Close Toggle */}
          <button
            type="button"
            onClick={handleRoofToggle}
            className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium transition-all duration-300 ${
              roofOpen ? `${glass} ring-1 ring-amber-400/70` : glass
            }`}
            title="掀開或蓋上水泥屋頂（快捷鍵 R）"
          >
            {roofOpen ? (
              <PanelTopClose className="h-3.5 w-3.5 text-amber-500" />
            ) : (
              <PanelTopOpen className="h-3.5 w-3.5" />
            )}
            <span>{roofOpen ? '蓋上屋頂' : '掀開屋頂'}</span>
          </button>

          {/* Lighting Mood Switcher */}
          <div className={`flex items-center rounded-full p-1 transition-colors duration-500 ${glass}`}>
            {(
              [
                ['morning', '晨光', Sun],
                ['dusk', '黃昏', Sunset],
                ['night', '暖夜', Moon],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => handleMood(id)}
                className={`flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition-all ${
                  mood === id ? activeBtn : idleBtn
                }`}
                title={`${label}（快捷鍵 T）`}
                aria-label={label}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">{label}</span>
              </button>
            ))}
          </div>

          {/* Sound Toggle */}
          <button
            type="button"
            onClick={handleMuteToggle}
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors duration-300 ${glass}`}
            title={muted ? '開啟柔和音效（M）' : '靜音（M）'}
            aria-label={muted ? '開啟音效' : '靜音'}
          >
            {muted ? <VolumeX className="h-4 w-4 opacity-65" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Desktop Floating Hover Tooltip */}
      {!isTouch && hoverInfo && tipStyle && (
        <div
          style={tipStyle}
          className={`pointer-events-none fixed z-30 flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs transition-opacity duration-150 ${glass}`}
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              hoverInfo.kind === 'animal'
                ? 'bg-rose-400'
                : hoverInfo.kind === 'plant'
                  ? 'bg-emerald-500'
                  : 'bg-amber-500'
            }`}
          />
          <div className="leading-tight">
            <div className="font-medium whitespace-nowrap">{hoverInfo.text}</div>
            {hoverInfo.subtext && (
              <div className={`text-[10px] whitespace-nowrap ${subText}`}>{hoverInfo.subtext}</div>
            )}
          </div>
        </div>
      )}

      {/* Bottom Area: Soft Feedback Toast + Compact Control Hint */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {toast && (
          <div
            key={toast}
            className={`animate-fade-up rounded-full px-3.5 py-1.5 text-xs font-medium tracking-wide ${glass}`}
          >
            {toast}
          </div>
        )}

        {showHint ? (
          <div
            className={`pointer-events-auto flex max-w-[94vw] items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] sm:text-xs transition-colors duration-500 ${glass}`}
          >
            <span className={`truncate ${subText}`}>
              {isTouch
                ? '單指旋轉 · 雙指縮放 · 輕點摸摸動植物或開關門櫃'
                : '拖曳旋轉 · 滾輪縮放 · 滑過摸摸動植物 · 點擊門櫃、電器與動植物收集探索'}
            </span>
            <button
              type="button"
              onClick={() => setShowHint(false)}
              className={`ml-0.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors ${idleBtn}`}
              aria-label="隱藏操作提示"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowHint(true)}
            className={`pointer-events-auto self-end flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors ${glass}`}
            title="顯示操作提示"
            aria-label="顯示操作提示"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

export default App;
