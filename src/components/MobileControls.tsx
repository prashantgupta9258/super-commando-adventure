import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bomb,
  Crosshair,
  Flame,
  Move,
  Repeat,
  RotateCcw,
  Sparkles,
  Check,
} from 'lucide-react';
import { WEAPONS } from '../game/constants';
import { WeaponId } from '../game/types';

export type ControlElementId =
  | 'moveStick'
  | 'shootStick'
  | 'jump'
  | 'fly'
  | 'weapon'
  | 'grenade'
  | 'special';

export interface ControlPos {
  x: number; // viewport width %
  y: number; // viewport height %
}

export interface CustomControlPrefs {
  scale: 'small' | 'medium' | 'large';
  opacity: number; // 0.5 - 1.0
  swapSides: boolean;
  positions: Record<ControlElementId, ControlPos>;
}

export const DEFAULT_POSITIONS: Record<ControlElementId, ControlPos> = {
  moveStick: { x: 10, y: 76 },
  fly: { x: 22, y: 82 },
  shootStick: { x: 90, y: 76 },
  jump: { x: 90, y: 45 },
  weapon: { x: 76, y: 83 },
  grenade: { x: 66, y: 83 },
  special: { x: 56, y: 83 },
};

export const DEFAULT_CUSTOM_CONTROLS: CustomControlPrefs = {
  scale: 'medium',
  opacity: 0.95,
  swapSides: false,
  positions: { ...DEFAULT_POSITIONS },
};

interface MobileControlsProps {
  weapon: WeaponId;
  grenades: number;
  specialCooldown: number;
  nearPipePrompt: boolean;
  forceShow?: boolean;
  forceHide?: boolean;
  customControls?: CustomControlPrefs;
  onMoveVector: (dx: number, dy: number) => void;
  onAimShootVector: (dx: number, dy: number, active: boolean) => void;
  onDown: (active: boolean) => void;
  onJump: (active: boolean) => void;
  onJetpack: (active: boolean) => void;
  onGrenade: () => void;
  onSpecial: () => void;
  onSwitchWeapon: () => void;
}

interface VirtualJoystickProps {
  label: string;
  hint?: string;
  variant: 'move' | 'shoot';
  sizeClass: string;
  knobClass: string;
  onChange: (dx: number, dy: number, active: boolean) => void;
}

function VirtualJoystick({
  label,
  hint,
  variant,
  sizeClass,
  knobClass,
  onChange,
}: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const updateFromEvent = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = rect.width * 0.36;

    let rx = clientX - cx;
    let ry = clientY - cy;
    const dist = Math.hypot(rx, ry);
    if (dist > maxRadius && dist > 0) {
      rx = (rx / dist) * maxRadius;
      ry = (ry / dist) * maxRadius;
    }

    const nx = maxRadius > 0 ? rx / maxRadius : 0;
    const ny = maxRadius > 0 ? ry / maxRadius : 0;
    setKnob({ x: rx, y: ry, active: true });
    onChange(nx, ny, true);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onChange(0, 0, false);
  };

  const isShoot = variant === 'shoot';

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label={label}
      onPointerDown={(e) => {
        if (pointerIdRef.current !== null) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        pointerIdRef.current = e.pointerId;
        updateFromEvent(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        updateFromEvent(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        resetStick();
      }}
      className={`relative flex ${sizeClass} touch-none select-none items-center justify-center rounded-full border-2 shadow-[0_6px_18px_rgba(0,0,0,0.45)] backdrop-blur-sm ${
        isShoot
          ? 'border-rose-400/75 bg-rose-950/45'
          : 'border-sky-300/70 bg-slate-950/55'
      }`}
    >
      <div className="pointer-events-none absolute inset-2.5 rounded-full border border-white/15" />
      <div className="pointer-events-none absolute inset-y-3 left-1/2 w-px -translate-x-1/2 bg-white/15" />
      <div className="pointer-events-none absolute inset-x-3 top-1/2 h-px -translate-y-1/2 bg-white/15" />

      {hint && (
        <span className="pointer-events-none absolute top-1.5 text-[7px] font-bold uppercase tracking-wider text-amber-200/80">
          {hint}
        </span>
      )}

      <span
        className={`pointer-events-none absolute bottom-1.5 text-[8px] font-extrabold uppercase tracking-wider sm:text-[9px] ${
          isShoot ? 'text-rose-200/80' : 'text-sky-200/80'
        }`}
      >
        {label}
      </span>

      <div
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
        }}
        className={`pointer-events-none flex ${knobClass} items-center justify-center rounded-full border-2 border-[#131926] shadow-[0_4px_10px_rgba(0,0,0,0.5)] transition-transform duration-75 ${
          isShoot
            ? knob.active
              ? 'bg-rose-500 text-white'
              : 'bg-rose-600/90 text-white'
            : knob.active
              ? 'bg-sky-400 text-slate-950'
              : 'bg-slate-200/90 text-slate-950'
        }`}
      >
        {isShoot ? (
          <Crosshair className="h-5 w-5 md:h-6 md:w-6" />
        ) : (
          <div className="h-3 w-3 rounded-full bg-slate-950/75" />
        )}
      </div>
    </div>
  );
}

function getSizes(scale: CustomControlPrefs['scale']) {
  const stickSize =
    scale === 'small'
      ? 'h-16 w-16 sm:h-18 sm:w-18 md:h-20 md:w-20'
      : scale === 'large'
      ? 'h-24 w-24 sm:h-28 sm:w-28 md:h-30 md:w-30'
      : 'h-18 w-18 sm:h-22 sm:w-22 md:h-24 md:w-24';

  const knobSize =
    scale === 'small'
      ? 'h-7 w-7 sm:h-8 sm:w-8'
      : scale === 'large'
      ? 'h-10 w-10 sm:h-12 sm:w-12'
      : 'h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10';

  return { stickSize, knobSize };
}

function clampPct(v: number, min = 6, max = 94) {
  return Math.max(min, Math.min(max, v));
}

function posStyle(pos: ControlPos): React.CSSProperties {
  return {
    left: `${clampPct(pos.x)}%`,
    top: `${clampPct(pos.y, 12, 92)}%`,
    transform: 'translate(-50%, -50%)',
  };
}

export function MobileControls({
  weapon,
  grenades,
  specialCooldown,
  nearPipePrompt,
  forceShow = false,
  forceHide = false,
  customControls = DEFAULT_CUSTOM_CONTROLS,
  onMoveVector,
  onAimShootVector,
  onDown,
  onJump,
  onJetpack,
  onGrenade,
  onSpecial,
  onSwitchWeapon,
}: MobileControlsProps) {
  if (forceHide) return null;

  const specialReady = specialCooldown <= 0;
  const { stickSize, knobSize } = getSizes(customControls.scale);
  const pos = { ...DEFAULT_POSITIONS, ...(customControls.positions || {}) };

  return (
    <div
      style={{ opacity: customControls.opacity }}
      className={`pointer-events-none fixed inset-0 z-20 ${
        forceShow ? 'block' : 'xl:hidden'
      }`}
    >
      {/* Contextual Enter Pipe Prompt */}
      {nearPipePrompt && (
        <button
          type="button"
          style={{
            left: `${clampPct(pos.moveStick.x)}%`,
            top: `${clampPct(pos.moveStick.y - 20, 12, 82)}%`,
            transform: 'translate(-50%, -50%)',
          }}
          onPointerDown={(e) => {
            e.preventDefault();
            onDown(true);
          }}
          onPointerUp={() => onDown(false)}
          onPointerCancel={() => onDown(false)}
          onPointerLeave={() => onDown(false)}
          aria-label="Enter secret pipe"
          className="pointer-events-auto fixed flex h-8 items-center gap-1 rounded-lg border-2 border-[#131926] bg-emerald-400 px-2.5 text-[10px] font-extrabold uppercase text-slate-950 shadow-[0_3px_0_#065f46] active:scale-95"
        >
          <ArrowDown className="h-3.5 w-3.5" />
          Pipe
        </button>
      )}

      {/* Move Joystick */}
      <div style={posStyle(pos.moveStick)} className="pointer-events-auto fixed">
        <VirtualJoystick
          label="Move"
          hint="▲ FLY"
          variant="move"
          sizeClass={stickSize}
          knobClass={knobSize}
          onChange={(dx, dy, active) => {
            onMoveVector(active ? dx : 0, active ? dy : 0);
          }}
        />
      </div>

      {/* Fly Button */}
      <button
        type="button"
        style={posStyle(pos.fly)}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          onJetpack(true);
        }}
        onPointerUp={() => onJetpack(false)}
        onPointerCancel={() => onJetpack(false)}
        aria-label="Jetpack fly"
        className="pointer-events-auto fixed flex h-11 w-11 flex-col items-center justify-center rounded-full border-2 border-[#131926] bg-amber-500/92 text-slate-950 shadow-[0_3px_0_rgba(19,25,38,0.9)] active:scale-95"
      >
        <Flame className="h-4 w-4" />
        <span className="text-[7px] font-extrabold">FLY</span>
      </button>

      {/* Shoot Joystick */}
      <div style={posStyle(pos.shootStick)} className="pointer-events-auto fixed">
        <VirtualJoystick
          label="Shoot"
          variant="shoot"
          sizeClass={stickSize}
          knobClass={knobSize}
          onChange={(dx, dy, active) => {
            onAimShootVector(dx, dy, active);
          }}
        />
      </div>

      {/* Jump Button */}
      <button
        type="button"
        style={posStyle(pos.jump)}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          onJump(true);
        }}
        onPointerUp={() => onJump(false)}
        onPointerCancel={() => onJump(false)}
        aria-label="Jump"
        className="pointer-events-auto fixed flex h-11 w-16 flex-col items-center justify-center rounded-full border-2 border-[#131926] bg-sky-500/95 text-slate-950 shadow-[0_3px_0_rgba(19,25,38,0.9)] active:scale-95 sm:h-12 sm:w-20"
      >
        <ArrowUp className="h-5 w-5" />
        <span className="text-[8px] font-extrabold leading-none">JUMP</span>
      </button>

      {/* Weapon Switch Button */}
      <button
        type="button"
        style={posStyle(pos.weapon)}
        onPointerDown={(e) => {
          e.preventDefault();
          onSwitchWeapon();
        }}
        aria-label="Switch weapon"
        className="pointer-events-auto fixed flex h-11 min-w-[52px] flex-col items-center justify-center rounded-xl border-2 border-[#131926] bg-slate-900/90 px-1.5 text-white shadow-[0_3px_0_rgba(19,25,38,0.9)] active:scale-95"
      >
        <Repeat className="h-3.5 w-3.5 text-amber-300" />
        <span className="text-[8px] font-extrabold">{WEAPONS[weapon].shortName}</span>
      </button>

      {/* Bomb / Grenade Button */}
      <button
        type="button"
        style={posStyle(pos.grenade)}
        onPointerDown={(e) => {
          e.preventDefault();
          onGrenade();
        }}
        aria-label="Throw bomb / grenade"
        className="pointer-events-auto fixed flex h-11 w-11 flex-col items-center justify-center rounded-xl border-2 border-[#131926] bg-lime-600/95 text-white shadow-[0_3px_0_rgba(19,25,38,0.9)] active:scale-95"
      >
        <Bomb className="h-3.5 w-3.5" />
        <span className="font-hud-mono text-[8px] font-extrabold">{grenades}</span>
      </button>

      {/* Special Button */}
      <button
        type="button"
        style={posStyle(pos.special)}
        onPointerDown={(e) => {
          e.preventDefault();
          onSpecial();
        }}
        aria-label="Special Ultimate Attack"
        className={`pointer-events-auto fixed flex h-11 min-w-[48px] flex-col items-center justify-center rounded-xl border-2 border-[#131926] px-1.5 shadow-[0_3px_0_rgba(19,25,38,0.9)] active:scale-95 ${
          specialReady ? 'bg-amber-400 text-slate-950' : 'bg-slate-900/85 text-slate-300'
        }`}
      >
        <Sparkles className="h-3.5 w-3.5" />
        <span className="font-hud-mono text-[8px] font-extrabold">
          {specialReady ? 'SPEC' : `${specialCooldown.toFixed(1)}s`}
        </span>
      </button>
    </div>
  );
}

interface CustomControlsEditorProps {
  customControls: CustomControlPrefs;
  onChange: (next: CustomControlPrefs) => void;
  onClose: () => void;
}

/** Full-screen interactive drag-and-drop position editor for all joysticks & buttons. */
export function CustomControlsEditor({
  customControls,
  onChange,
  onClose,
}: CustomControlsEditorProps) {
  const draggingRef = useRef<ControlElementId | null>(null);
  const pos = { ...DEFAULT_POSITIONS, ...(customControls.positions || {}) };
  const { stickSize } = getSizes(customControls.scale);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const id = draggingRef.current;
    if (!id) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = clampPct(((e.clientX - rect.left) / rect.width) * 100, 6, 94);
    const yPct = clampPct(((e.clientY - rect.top) / rect.height) * 100, 14, 92);
    onChange({
      ...customControls,
      positions: {
        ...pos,
        [id]: { x: Math.round(xPct * 10) / 10, y: Math.round(yPct * 10) / 10 },
      },
    });
  };

  const startDrag = (id: ControlElementId) => (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    draggingRef.current = id;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const endDrag = () => {
    draggingRef.current = null;
  };

  const draggableItems: Array<{
    id: ControlElementId;
    label: string;
    className: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'moveStick',
      label: 'MOVE',
      className: `${stickSize} rounded-full border-2 border-dashed border-sky-300 bg-slate-950/75 text-sky-200`,
      icon: <Move className="h-6 w-6" />,
    },
    {
      id: 'shootStick',
      label: 'SHOOT',
      className: `${stickSize} rounded-full border-2 border-dashed border-rose-400 bg-rose-950/65 text-rose-200`,
      icon: <Crosshair className="h-6 w-6" />,
    },
    {
      id: 'jump',
      label: 'JUMP',
      className: 'h-12 w-20 rounded-full border-2 border-dashed border-sky-300 bg-sky-500/85 text-slate-950',
      icon: <ArrowUp className="h-4 w-4" />,
    },
    {
      id: 'fly',
      label: 'FLY',
      className: 'h-11 w-11 rounded-full border-2 border-dashed border-amber-200 bg-amber-500/85 text-slate-950',
      icon: <Flame className="h-4 w-4" />,
    },
    {
      id: 'weapon',
      label: 'GUN',
      className: 'h-11 w-14 rounded-xl border-2 border-dashed border-amber-300 bg-slate-900/90 text-amber-200',
      icon: <Repeat className="h-4 w-4" />,
    },
    {
      id: 'grenade',
      label: 'BOMB',
      className: 'h-11 w-11 rounded-xl border-2 border-dashed border-lime-300 bg-lime-600/90 text-white',
      icon: <Bomb className="h-4 w-4" />,
    },
    {
      id: 'special',
      label: 'SPEC',
      className: 'h-11 w-12 rounded-xl border-2 border-dashed border-yellow-200 bg-amber-400/90 text-slate-950',
      icon: <Sparkles className="h-4 w-4" />,
    },
  ];

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className="fixed inset-0 z-50 touch-none select-none overflow-hidden bg-slate-950/90"
    >
      {/* Subtle layout grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.18) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Top compact toolbar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-slate-900/95 px-3 py-2 sm:px-5">
        <div className="flex items-center gap-2">
          <Move className="h-4 w-4 text-sky-300" />
          <span className="font-display text-lg font-extrabold uppercase tracking-wide text-white sm:text-xl">
            Drag Controls To Set Position
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-950 p-1">
            {(['small', 'medium', 'large'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onChange({ ...customControls, scale: sz })}
                className={`rounded px-2 py-1 text-[10px] font-bold uppercase ${
                  customControls.scale === sz
                    ? 'bg-sky-400 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 px-1 text-[10px] font-bold text-slate-200">
            <span>{Math.round(customControls.opacity * 100)}%</span>
            <input
              type="range"
              min={0.5}
              max={1}
              step={0.05}
              value={customControls.opacity}
              onChange={(e) =>
                onChange({ ...customControls, opacity: parseFloat(e.target.value) })
              }
              className="w-16 accent-amber-400"
            />
          </div>

          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_CUSTOM_CONTROLS, positions: { ...DEFAULT_POSITIONS } })}
            className="flex items-center gap-1 rounded-lg border border-white/15 bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-slate-100 hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>

          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 rounded-lg border-2 border-[#131926] bg-emerald-400 px-3 py-1.5 font-display text-sm font-extrabold uppercase text-slate-950 hover:bg-emerald-300"
          >
            <Check className="h-4 w-4" /> Save
          </button>
        </div>
      </div>

      {/* Draggable preview controls */}
      {draggableItems.map((item) => (
        <div
          key={item.id}
          onPointerDown={startDrag(item.id)}
          style={{
            ...posStyle(pos[item.id]),
            opacity: customControls.opacity,
          }}
          className={`fixed flex cursor-grab flex-col items-center justify-center shadow-lg active:cursor-grabbing ${item.className}`}
        >
          {item.icon}
          <span className="mt-0.5 text-[8px] font-extrabold tracking-wider">{item.label}</span>
        </div>
      ))}
    </div>
  );
}
