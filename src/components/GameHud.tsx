import { Camera, Pause, ShoppingBag, Smartphone, Volume2, VolumeX } from 'lucide-react';
import { CROPS } from '../game/config';
import type { HudSnapshot, PanelTab } from '../game/types';
import { formatTaka } from '../game/worldMath';
import { Minimap } from './Minimap';

interface GameHudProps {
  hud: HudSnapshot;
  showTouchControls: boolean;
  onToggleTouchControls: () => void;
  onTogglePanel: (tab?: PanelTab) => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

export function GameHud({
  hud,
  showTouchControls,
  onToggleTouchControls,
  onTogglePanel,
  onCycleCamera,
  onToggleMute,
  onPause,
}: GameHudProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4 md:p-5">
      {/* Top Row: Left Wealth Cluster & Compact Radar (on Touch), Right Utility Square Icons */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
          {/* Primary Taka & Area Readout (solid semi-opaque scrim, zero backdrop-blur) */}
          <div className="max-w-full rounded-md border border-[#e6a93c]/45 bg-[#121a14]/88 px-3 py-1.5 shadow-lg sm:px-4 sm:py-2">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-3">
              <span
                className="font-num whitespace-nowrap text-2xl font-bold leading-none text-[#f4c45c] hud-text-shadow sm:text-3xl"
                data-testid="hud-money"
              >
                {formatTaka(hud.money)}
              </span>
              <span className="mt-0.5 whitespace-nowrap text-[11px] font-medium text-[#d8d1bd] sm:mt-0 sm:text-xs">
                {hud.rankBn}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#c7d1c3] sm:mt-1 sm:gap-2 sm:text-xs">
              <span className="truncate font-semibold text-[#faf4e6]">{hud.areaNameBn}</span>
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span className="font-num whitespace-nowrap">সম্পদ {formatTaka(hud.netWorth)}</span>
              {hud.passiveIncomePerMin > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-num whitespace-nowrap text-[#62d68d]">+{formatTaka(hud.passiveIncomePerMin)}/মি.</span>
                </>
              )}
            </div>
          </div>

          {/* In Touch Mode: Compact Radar & stacked Mission card stay cleanly inside left margin */}
          {showTouchControls && (
            <div className="flex flex-col items-start gap-1.5 sm:flex-row sm:gap-2.5">
              <Minimap
                playerX={hud.playerX}
                playerZ={hud.playerZ}
                playerYaw={hud.playerYaw}
                mission={hud.activeMission}
                compact
              />
              {hud.activeMission && (
                <div className="max-w-[164px] rounded-md border border-[#e6a93c]/60 bg-[#17231a]/92 px-2.5 py-1.5 shadow-md sm:max-w-xs sm:px-3.5 sm:py-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#f4c45c] sm:text-xs">
                    <span className="truncate">{hud.activeMission.titleBn}</span>
                    <span className="font-num hidden sm:inline">{formatTaka(hud.activeMission.reward)}</span>
                  </div>
                  <div className="mt-0.5 text-[10px] leading-snug text-[#f2e8cf] sm:text-xs">
                    {hud.activeMission.objectiveBn}
                  </div>
                  <div className="font-num mt-0.5 hidden text-[11px] text-[#b4c4b0] sm:block">
                    বাকি ধাপ: {hud.activeMission.stopsRemaining} / {hud.activeMission.totalStops}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Active Mission Compact Tracker (when touch controls are hidden) */}
          {!showTouchControls && hud.activeMission && (
            <div className="max-w-xs rounded-md border border-[#e6a93c]/60 bg-[#17231a]/92 px-3.5 py-2 shadow-md">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#f4c45c]">
                <span>{hud.activeMission.titleBn}</span>
                <span className="font-num">{formatTaka(hud.activeMission.reward)}</span>
              </div>
              <div className="mt-0.5 text-xs text-[#f2e8cf]">
                {hud.activeMission.objectiveBn}
              </div>
              <div className="font-num mt-0.5 text-[11px] text-[#b4c4b0]">
                বাকি ধাপ: {hud.activeMission.stopsRemaining} / {hud.activeMission.totalStops}
              </div>
            </div>
          )}
        </div>

        {/* Top-Right Compact Utility Controls + Mobile Speedometer */}
        <div className="flex shrink-0 flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePanel('missions');
              }}
              aria-label="বাজার ও মিশন প্যানেল খুলুন"
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-[#e6a93c]/60 bg-[#142018]/90 px-2.5 text-xs font-semibold text-[#faf4e6] shadow-md transition-colors hover:bg-[#1e3124] sm:h-10 sm:px-3"
            >
              <ShoppingBag className="h-4 w-4 text-[#f4c45c]" />
              <span className="hidden sm:inline">বাজার ও মিশন [Tab]</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleTouchControls();
              }}
              aria-label={showTouchControls ? 'টাচ কন্ট্রোল লুকান' : 'টাচ কন্ট্রোল দেখান'}
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border shadow-md transition-colors sm:h-10 sm:w-10 ${
                showTouchControls
                  ? 'border-[#f4c45c] bg-[#2a3b22]/92 text-[#f4c45c]'
                  : 'border-[#f2e8cf]/25 bg-[#142018]/90 text-[#f2e8cf] hover:bg-[#1e3124]'
              }`}
            >
              <Smartphone className="h-4 w-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              aria-label="ক্যামেরা পরিবর্তন করুন"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[#f2e8cf]/25 bg-[#142018]/90 text-[#f2e8cf] shadow-md transition-colors hover:bg-[#1e3124] sm:h-10 sm:w-10"
            >
              <Camera className="h-4 w-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={hud.muted ? 'শব্দ চালু করুন' : 'শব্দ বন্ধ করুন'}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[#f2e8cf]/25 bg-[#142018]/90 text-[#f2e8cf] shadow-md transition-colors hover:bg-[#1e3124] sm:h-10 sm:w-10"
            >
              {hud.muted ? <VolumeX className="h-4 w-4 text-[#e07058]" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="বিরতি দিন"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[#f2e8cf]/25 bg-[#142018]/90 text-[#f2e8cf] shadow-md transition-colors hover:bg-[#1e3124] sm:h-10 sm:w-10"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {/* Touch Mode compact status / speedometer badge below top-right controls across all screen widths */}
          {showTouchControls && (
            <div className="rounded-md border border-[#f2e8cf]/25 bg-[#121a14]/88 px-2.5 py-1.5 text-right shadow-lg sm:px-3 sm:py-2">
              {hud.inVehicle ? (
                <div className="flex items-baseline gap-1.5">
                  <span className="hidden text-xs font-medium text-[#d8d1bd] sm:inline">{hud.inVehicleNameBn}</span>
                  <span className="font-num text-2xl font-bold leading-none text-[#f4c45c]" data-testid="hud-speed">
                    {hud.speedKmh}
                  </span>
                  <span className="font-num text-[10px] font-semibold text-[#c7d1c3]">KM/H</span>
                </div>
              ) : (
                <div className="text-[11px] leading-tight text-[#d8d1bd] sm:text-xs">
                  <span className="font-bold text-[#62d68d]">{CROPS[hud.selectedCrop].nameBn}</span>
                  <span className="font-num ml-1.5 text-[#f4c45c]">কাঠ {hud.inventory.wood || 0}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Desktop Minimap, Center Contextual Prompt/Toast, Right Speed/Crop Readout */}
      <div className={`flex items-end justify-between gap-4 ${showTouchControls ? 'pb-44 sm:pb-8' : ''}`}>
        {!showTouchControls && (
          <div>
            <Minimap
              playerX={hud.playerX}
              playerZ={hud.playerZ}
              playerYaw={hud.playerYaw}
              mission={hud.activeMission}
            />
          </div>
        )}

        <div className="mx-auto flex flex-col items-center gap-2 pb-1">
          {hud.toast && (
            <div
              className={`max-w-[320px] rounded-md border px-3.5 py-1.5 text-center text-xs font-medium shadow-lg sm:max-w-md sm:px-4 sm:py-2 sm:text-sm ${
                hud.toast.tone === 'gold'
                  ? 'border-[#f4c45c] bg-[#1a2216]/95 text-[#f7e2a0]'
                  : hud.toast.tone === 'green'
                  ? 'border-[#48c47a] bg-[#142419]/95 text-[#b6f0cb]'
                  : hud.toast.tone === 'warn'
                  ? 'border-[#d45d3c] bg-[#2a1914]/95 text-[#f8c4b4]'
                  : 'border-[#f2e8cf]/30 bg-[#141f18]/92 text-[#f2e8cf]'
              }`}
            >
              {hud.toast.text}
            </div>
          )}

          {hud.prompt && (
            <div className="flex items-center gap-2 rounded-md border border-[#f4c45c]/75 bg-[#111913]/92 px-3.5 py-1.5 text-xs font-semibold text-[#faf4e6] shadow-lg sm:px-4 sm:py-2 sm:text-sm">
              <span className="font-num rounded bg-[#e6a93c] px-2 py-0.5 text-xs font-bold text-[#141d16] sm:text-sm">
                {hud.prompt.key}
              </span>
              <span>{hud.prompt.labelBn}</span>
            </div>
          )}
        </div>

        {/* Bottom-Right Vehicle Speedometer or Active Seed Info (only when touch controls are hidden) */}
        {!showTouchControls && (
          <div className="min-w-[136px] rounded-md border border-[#f2e8cf]/25 bg-[#121a14]/88 px-3.5 py-2.5 text-right shadow-lg">
          {hud.inVehicle ? (
            <>
              <div className="text-xs font-medium text-[#d8d1bd]">{hud.inVehicleNameBn}</div>
              <div className="flex items-baseline justify-end gap-1">
                <span className="font-num text-4xl font-bold leading-none text-[#f4c45c]" data-testid="hud-speed">
                  {hud.speedKmh}
                </span>
                <span className="font-num text-xs font-semibold text-[#c7d1c3]">KM/H</span>
              </div>
              <div className="mt-0.5 text-[11px] text-[#aeb9a9]">
                Q হর্ন · Space ব্রেক · F নামুন
              </div>
            </>
          ) : (
            <>
              <div className="text-xs text-[#c7d1c3]">হাতের চারা</div>
              <div className="text-sm font-bold text-[#62d68d]">
                {CROPS[hud.selectedCrop].nameBn}
              </div>
              <div className="font-num mt-0.5 text-[11px] text-[#d8d1bd]">
                কাঠ: {hud.inventory.wood || 0} · পাকা ফসল: {hud.plotsRipe}
              </div>
            </>
          )}
        </div>
        )}
      </div>
    </div>
  );
}
