import { useCallback, useEffect, useRef, useState } from 'react';
import { BoguraEngine } from './game/BoguraEngine';
import { SAVE_STORAGE_KEY } from './game/economy';
import type { HudSnapshot } from './game/types';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHud } from './components/GameHud';
import { MobileControls } from './components/MobileControls';
import { BusinessPanel } from './components/BusinessPanel';
import { StatusModal } from './components/StatusModal';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BoguraEngine | null>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number; pointerId: number | null }>({
    active: false,
    x: 0,
    y: 0,
    pointerId: null,
  });

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(true);
  const [hasSave] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(SAVE_STORAGE_KEY));
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new BoguraEngine(
      container,
      (snapshot) => {
        setHud(snapshot);
      },
      autostart,
    );
    engineRef.current = engine;

    const onResize = () => {
      if (window.innerWidth < 900) {
        setShowTouchControls(true);
      }
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleMove = useCallback((x: number, y: number) => engineRef.current?.setVirtualMove(x, y), []);
  const handleSprint = useCallback((active: boolean) => engineRef.current?.setVirtualSprint(active), []);
  const handleBrake = useCallback((active: boolean) => engineRef.current?.setVirtualBrake(active), []);
  const handleInteract = useCallback(() => engineRef.current?.triggerInteract(), []);
  const handleToggleVehicle = useCallback(() => engineRef.current?.triggerVehicleToggle(), []);
  const handleJump = useCallback(() => engineRef.current?.triggerJump(), []);
  const handleHorn = useCallback(() => engineRef.current?.triggerHorn(), []);

  const engine = engineRef.current;

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#172219]">
      {/* Isolated WebGL Viewport Container with drag-to-orbit camera */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full touch-none"
        data-testid="bogura-canvas-mount"
        onPointerDown={(e) => {
          if (hud?.mode !== 'playing' || hud.panelOpen) return;
          dragRef.current = { active: true, x: e.clientX, y: e.clientY, pointerId: e.pointerId };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
          const dx = e.clientX - dragRef.current.x;
          const dy = e.clientY - dragRef.current.y;
          dragRef.current.x = e.clientX;
          dragRef.current.y = e.clientY;
          engineRef.current?.orbitCameraBy(dx, dy);
        }}
        onPointerUp={(e) => {
          if (dragRef.current.pointerId === e.pointerId) {
            dragRef.current.active = false;
            dragRef.current.pointerId = null;
          }
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
          dragRef.current.pointerId = null;
        }}
      />

      {/* Title Screen */}
      {hud?.mode === 'title' && (
        <TitleOverlay
          hasSave={hasSave}
          onStart={() => engine?.startGame()}
          onReset={() => engine?.resetProgress()}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud && hud.mode === 'playing' && (
        <GameHud
          hud={hud}
          showTouchControls={showTouchControls}
          onToggleTouchControls={() => setShowTouchControls((prev) => !prev)}
          onTogglePanel={(tab) => engine?.togglePanel(tab)}
          onCycleCamera={() => engine?.cycleCamera()}
          onToggleMute={() => engine?.toggleMute()}
          onPause={() => engine?.togglePause()}
        />
      )}

      {/* Mobile Touch Controls (visible by default for phones & toggleable anytime) */}
      {hud && hud.mode === 'playing' && !hud.panelOpen && showTouchControls && (
        <MobileControls
          inVehicle={Boolean(hud.inVehicle)}
          onMove={handleMove}
          onSprint={handleSprint}
          onBrake={handleBrake}
          onInteract={handleInteract}
          onToggleVehicle={handleToggleVehicle}
          onJump={handleJump}
          onHorn={handleHorn}
        />
      )}

      {/* Tabbed Business / Market / Showroom / Property / Mission Panel */}
      {hud && hud.mode === 'playing' && hud.panelOpen && (
        <BusinessPanel
          hud={hud}
          onClose={() => engine?.setPanelOpen(false)}
          onTabChange={(tab) => engine?.setPanelOpen(true, tab)}
          onStartMission={(kind) => engine?.startMission(kind)}
          onCancelMission={() => engine?.cancelMission()}
          onTeleport={(x, z, label) => engine?.teleportTo(x, z, label)}
          onSellAll={() => engine?.handleSellAll()}
          onSellSingle={(item) => engine?.handleSellSingle(item)}
          onBuyDoi={() => engine?.handleBuyDoi()}
          onSelectCrop={(crop) => engine?.selectCrop(crop)}
          onBuyVehicle={(vt) => engine?.handleBuyVehicle(vt)}
          onSpawnVehicle={(vt) => engine?.spawnOwnedVehicleNearPlayer(vt)}
          onBuyProperty={(id) => engine?.handleBuyProperty(id)}
          onSetTimeOfDay={(tod) => engine?.setTimeOfDay(tod)}
        />
      )}

      {/* Pause & Victory Modal */}
      {hud && (hud.mode === 'paused' || hud.mode === 'gameover') && (
        <StatusModal
          hud={hud}
          onResume={() => engine?.togglePause()}
          onRestart={() => engine?.resetProgress()}
          onTitle={() => engine?.returnToTitle()}
          onContinueVictory={() => engine?.continueAfterVictory()}
        />
      )}
    </main>
  );
}
