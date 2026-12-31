import { useEffect, useRef, useState } from 'react';
import {
  Axe,
  CarFront,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Footprints,
  Megaphone,
  RotateCw,
  ArrowUp,
  OctagonX,
} from 'lucide-react';

interface MobileControlsProps {
  inVehicle: boolean;
  onMove: (x: number, y: number) => void;
  onSprint: (active: boolean) => void;
  onBrake: (active: boolean) => void;
  onInteract: () => void;
  onToggleVehicle: () => void;
  onJump: () => void;
  onHorn: () => void;
}

const JOY_RADIUS = 56;
const DEADZONE = 0.12;

function applySmoothCurve(raw: number): number {
  const abs = Math.abs(raw);
  if (abs <= DEADZONE) return 0;
  const rescaled = (abs - DEADZONE) / (1 - DEADZONE);
  return Math.sign(raw) * Math.pow(Math.min(1, rescaled), 1.55);
}

export function MobileControls({
  inVehicle,
  onMove,
  onSprint,
  onBrake,
  onInteract,
  onToggleVehicle,
  onJump,
  onHorn,
}: MobileControlsProps) {
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);
  const [rimSprint, setRimSprint] = useState(false);
  const [sprintLocked, setSprintLocked] = useState(false);
  const [gasOn, setGasOn] = useState(false);
  const [revOn, setRevOn] = useState(false);
  const [brakeOn, setBrakeOn] = useState(false);

  const stickPointerId = useRef<number | null>(null);
  const stickOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const pedalRef = useRef<{ gas: boolean; rev: boolean }>({ gas: false, rev: false });
  const onMoveRef = useRef(onMove);
  const onBrakeRef = useRef(onBrake);
  onMoveRef.current = onMove;
  onBrakeRef.current = onBrake;

  const emitCombinedMove = () => {
    const jx = joyRef.current.x;
    const jy = joyRef.current.y;
    const pedalY = (pedalRef.current.gas ? 1 : 0) - (pedalRef.current.rev ? 1 : 0);
    onMoveRef.current(jx, pedalY !== 0 ? pedalY : jy);
  };

  useEffect(() => {
    return () => {
      joyRef.current = { x: 0, y: 0 };
      pedalRef.current = { gas: false, rev: false };
      onMoveRef.current(0, 0);
      onBrakeRef.current(false);
    };
  }, [inVehicle]);

  const updateStick = (clientX: number, clientY: number) => {
    const dx = clientX - stickOrigin.current.x;
    const dy = clientY - stickOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(JOY_RADIUS, dist);
    const nx = dist > 0.001 ? (dx / dist) * clamped : 0;
    const ny = dist > 0.001 ? (dy / dist) * clamped : 0;
    setKnob({ x: nx, y: ny });

    const rawX = nx / JOY_RADIUS;
    const rawY = -ny / JOY_RADIUS;
    const mag = Math.hypot(rawX, rawY);
    if (mag < DEADZONE) {
      joyRef.current = { x: 0, y: 0 };
      setRimSprint(false);
      if (!sprintLocked) onSprint(false);
    } else {
      const curvedMag = Math.pow((mag - DEADZONE) / (1 - DEADZONE), 1.55);
      const scale = curvedMag / mag;
      joyRef.current = {
        x: inVehicle ? applySmoothCurve(rawX) : rawX * scale,
        y: inVehicle ? 0 : rawY * scale,
      };
      const pushRim = !inVehicle && mag > 0.94;
      setRimSprint(pushRim);
      onSprint(sprintLocked || pushRim);
    }
    emitCombinedMove();
  };

  const resetStick = () => {
    stickPointerId.current = null;
    setStickActive(false);
    setKnob({ x: 0, y: 0 });
    setRimSprint(false);
    joyRef.current = { x: 0, y: 0 };
    if (!sprintLocked) onSprint(false);
    emitCombinedMove();
  };

  const baseBtn =
    'flex select-none touch-none items-center justify-center rounded-full border shadow-lg active:scale-95 transition-transform';

  const renderJoystick = (label: string, horizontalOnly = false) => (
    <div
      role="application"
      aria-label={label}
      data-testid="mobile-joystick"
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        const rect = e.currentTarget.getBoundingClientRect();
        // Keep center anchored cleanly within 14px so finger taps feel predictable & stable
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const ox = Math.max(cx - 14, Math.min(cx + 14, e.clientX));
        const oy = horizontalOnly ? cy : Math.max(cy - 14, Math.min(cy + 14, e.clientY));
        stickPointerId.current = e.pointerId;
        stickOrigin.current = { x: ox, y: oy };
        setStickActive(true);
        updateStick(e.clientX, horizontalOnly ? cy : e.clientY);
      }}
      onPointerMove={(e) => {
        if (stickPointerId.current !== e.pointerId) return;
        e.stopPropagation();
        updateStick(e.clientX, horizontalOnly ? stickOrigin.current.y : e.clientY);
      }}
      onPointerUp={(e) => {
        if (stickPointerId.current !== e.pointerId) return;
        e.stopPropagation();
        resetStick();
      }}
      onPointerCancel={() => {
        resetStick();
      }}
      className="pointer-events-auto relative flex h-40 w-40 touch-none select-none items-center justify-center"
    >
      {/* Larger ergonomic outer tactile bezel */}
      <div
        className={`relative flex h-32 w-32 items-center justify-center rounded-full border-2 bg-[#0d1610]/86 shadow-2xl transition-colors ${
          rimSprint
            ? 'border-[#52d183]'
            : stickActive
            ? 'border-[#f4c45c]'
            : 'border-[#e6a93c]/65'
        }`}
      >
        <div className="h-20 w-20 rounded-full border border-[#f2e8cf]/20" />
        <ChevronLeft className="pointer-events-none absolute left-2 h-4 w-4 text-[#f2e8cf]/50" />
        <ChevronRight className="pointer-events-none absolute right-2 h-4 w-4 text-[#f2e8cf]/50" />
        {!horizontalOnly && (
          <>
            <ChevronUp className="pointer-events-none absolute top-2 h-4 w-4 text-[#f2e8cf]/50" />
            <ChevronDown className="pointer-events-none absolute bottom-2 h-4 w-4 text-[#f2e8cf]/50" />
          </>
        )}

        {/* Larger ergonomic thumb knob */}
        <div
          style={{ transform: `translate3d(${knob.x}px, ${horizontalOnly ? 0 : knob.y}px, 0)` }}
          className={`absolute h-14 w-14 rounded-full border-2 shadow-xl transition-colors ${
            rimSprint
              ? 'border-[#d6ffe4] bg-[#2ea860]'
              : 'border-[#ffe59e] bg-[#e09f32]'
          }`}
        />
      </div>
    </div>
  );

  if (inVehicle) {
    return (
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 pb-4 sm:px-5 sm:pb-6"
        data-testid="mobile-controls"
      >
        {/* Left: Analog Steering Joystick */}
        <div className="flex flex-col items-center">
          {renderJoystick('স্টিয়ারিং জয়স্টিক', true)}
          <span className="-mt-2 text-[10px] font-semibold text-[#f2e8cf]/85 hud-text-shadow">
            স্টিয়ারিং
          </span>
        </div>

        {/* Right: Load/Action, Horn, Exit, Reverse, Brake, Gas */}
        <div className="pointer-events-auto flex flex-col items-end gap-2.5 pb-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="মালামাল লোড বা আনলোড করুন"
              onPointerDown={(e) => {
                e.stopPropagation();
                onInteract();
              }}
              className={`${baseBtn} h-11 gap-1 border-[#f4c45c]/75 bg-[#2a2210]/90 px-3 text-xs font-bold text-[#ffe9ad]`}
            >
              <Axe className="h-3.5 w-3.5 text-[#f4c45c]" />
              <span>লোড</span>
            </button>
            <button
              type="button"
              aria-label="হর্ন বাজান"
              onPointerDown={(e) => {
                e.stopPropagation();
                onHorn();
              }}
              className={`${baseBtn} h-11 w-11 border-[#f2e8cf]/40 bg-[#142018]/88 text-[#f4c45c]`}
            >
              <Megaphone className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="গাড়ি থেকে নামুন"
              onPointerDown={(e) => {
                e.stopPropagation();
                resetStick();
                pedalRef.current = { gas: false, rev: false };
                setGasOn(false);
                setRevOn(false);
                setBrakeOn(false);
                onBrake(false);
                onToggleVehicle();
              }}
              className={`${baseBtn} h-11 gap-1 border-[#e6a93c]/70 bg-[#1b291f]/92 px-3 text-xs font-bold text-[#faf4e6]`}
            >
              <CarFront className="h-4 w-4 text-[#f4c45c]" />
              <span>নামুন</span>
            </button>
          </div>

          <div className="flex items-end gap-2.5">
            <button
              type="button"
              aria-label="পেছনে যান"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                pedalRef.current.rev = true;
                setRevOn(true);
                emitCombinedMove();
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                pedalRef.current.rev = false;
                setRevOn(false);
                emitCombinedMove();
              }}
              onPointerCancel={() => {
                pedalRef.current.rev = false;
                setRevOn(false);
                emitCombinedMove();
              }}
              className={`${baseBtn} h-14 w-14 flex-col text-[10px] font-bold ${
                revOn
                  ? 'border-[#e6a93c] bg-[#6e4a22]/90 text-[#fff3d6]'
                  : 'border-[#f2e8cf]/35 bg-[#121b15]/85 text-[#d8d1bd]'
              }`}
            >
              <RotateCw className="h-4 w-4" />
              <span>ব্যাক</span>
            </button>

            <button
              type="button"
              aria-label="ব্রেক"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setBrakeOn(true);
                onBrake(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setBrakeOn(false);
                onBrake(false);
              }}
              onPointerCancel={() => {
                setBrakeOn(false);
                onBrake(false);
              }}
              className={`${baseBtn} h-14 w-14 flex-col text-[10px] font-bold ${
                brakeOn
                  ? 'border-[#ff8a6b] bg-[#b53d24]/95 text-white'
                  : 'border-[#d45d3c]/65 bg-[#2a1712]/88 text-[#f7c0b0]'
              }`}
            >
              <OctagonX className="h-4 w-4" />
              <span>ব্রেক</span>
            </button>

            <button
              type="button"
              aria-label="গ্যাস দিন"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                pedalRef.current.gas = true;
                setGasOn(true);
                emitCombinedMove();
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                pedalRef.current.gas = false;
                setGasOn(false);
                emitCombinedMove();
              }}
              onPointerCancel={() => {
                pedalRef.current.gas = false;
                setGasOn(false);
                emitCombinedMove();
              }}
              className={`${baseBtn} h-20 w-20 flex-col text-xs font-bold ${
                gasOn
                  ? 'border-[#9ef2b8] bg-[#2a8f54]/95 text-white'
                  : 'border-[#48c47a]/75 bg-[#12261a]/90 text-[#b7f2cc]'
              }`}
            >
              <ArrowUp className="h-6 w-6" />
              <span>গ্যাস</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 pb-5 sm:px-5 sm:pb-6"
      data-testid="mobile-controls"
    >
      {/* Left: Dynamic Analog Thumb Joystick */}
      {renderJoystick('চলাচলের জয়স্টিক', false)}

      {/* Right: Action Cluster (Interact, Vehicle, Jump, Sprint) */}
      <div className="pointer-events-auto grid grid-cols-2 items-center gap-2.5 pb-1">
        <button
          type="button"
          aria-label="দৌড় চালু বা বন্ধ করুন"
          onPointerDown={(e) => {
            e.stopPropagation();
            const next = !sprintLocked;
            setSprintLocked(next);
            onSprint(next || rimSprint);
          }}
          className={`${baseBtn} h-12 w-12 flex-col text-[10px] font-bold ${
            sprintLocked
              ? 'border-[#62d68d] bg-[#216e42]/92 text-white'
              : 'border-[#f2e8cf]/35 bg-[#131d16]/85 text-[#d8d1bd]'
          }`}
        >
          <Footprints className="h-4 w-4" />
          <span>দৌড়</span>
        </button>

        <button
          type="button"
          aria-label="লাফ দিন"
          onPointerDown={(e) => {
            e.stopPropagation();
            onJump();
          }}
          className={`${baseBtn} h-12 w-12 flex-col border-[#f2e8cf]/40 bg-[#131d16]/85 text-[10px] font-bold text-[#faf4e6]`}
        >
          <ArrowUp className="h-4 w-4 text-[#f4c45c]" />
          <span>লাফ</span>
        </button>

        <button
          type="button"
          aria-label="গাড়িতে উঠুন বা নামুন"
          onPointerDown={(e) => {
            e.stopPropagation();
            onToggleVehicle();
          }}
          className={`${baseBtn} h-14 w-14 flex-col border-[#e6a93c]/70 bg-[#1a291f]/90 text-[10px] font-bold text-[#faf4e6]`}
        >
          <CarFront className="h-5 w-5 text-[#f4c45c]" />
          <span>গাড়ি</span>
        </button>

        <button
          type="button"
          aria-label="কাজ করুন, গাছ কাটুন বা বাগান করুন"
          onPointerDown={(e) => {
            e.stopPropagation();
            onInteract();
          }}
          className={`${baseBtn} h-16 w-16 flex-col border-[#f4c45c] bg-[#e6a93c]/92 text-[11px] font-bold text-[#121a14]`}
        >
          <Axe className="h-5 w-5" />
          <span>কাজ</span>
        </button>
      </div>
    </div>
  );
}
