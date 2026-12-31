import { useState } from 'react';
import {
  ArrowUp,
  Bomb,
  Crosshair,
  Flame,
  Gamepad2,
  Hand,
  Heart,
  Map,
  Maximize2,
  MoveHorizontal,
  Pause,
  Play,
  Repeat,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CustomControlPrefs,
  CustomControlsEditor,
} from './MobileControls';
import {
  ALL_ATTACK_DESCRIPTIONS,
  BIOME_PALETTES,
  CONTROLLERS_INFO,
  LEVEL_META,
  PLAYER_HEALTH_MULTIPLIER,
  PLAYER_MAX_HP,
  TOTAL_LEVELS,
} from '../game/constants';
import { ControllerInfo } from '../game/types';
import titleBackdrop from '../assets/images/commando_title_backdrop_1798478288031.jpg';

interface TitleScreenProps {
  highScore: number;
  muted: boolean;
  customControls: CustomControlPrefs;
  onChangeCustomControls: (next: CustomControlPrefs) => void;
  onStart: (levelIndex: number) => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
}

function ControllerIcon({ icon }: { icon: ControllerInfo['icon'] }) {
  const cls = 'h-4 w-4 shrink-0 text-amber-300';
  switch (icon) {
    case 'move':
      return <MoveHorizontal className={cls} />;
    case 'jump':
      return <ArrowUp className={cls} />;
    case 'shoot':
      return <Crosshair className={cls} />;
    case 'weapon':
      return <Repeat className={cls} />;
    case 'special':
      return <Sparkles className={cls} />;
    case 'grenade':
      return <Bomb className={cls} />;
    case 'jetpack':
      return <Flame className={cls} />;
    case 'health':
      return <Heart className="h-4 w-4 shrink-0 text-rose-400" />;
    case 'pause':
      return <Pause className={cls} />;
    case 'interact':
      return <Hand className={cls} />;
  }
}

export function TitleScreen({
  highScore,
  muted,
  customControls,
  onChangeCustomControls,
  onStart,
  onToggleMute,
  onToggleFullscreen,
}: TitleScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState(0);
  const [openModal, setOpenModal] = useState<'none' | 'levels' | 'controls' | 'custom'>('none');

  const controllerCount = CONTROLLERS_INFO.length;

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between overflow-hidden bg-[#102840]">
      {/* Key Art Backdrop with subtle ambient drift & zero-broken-image fallback */}
      {!imgFailed ? (
        <img
          src={titleBackdrop}
          alt="Super Commando Adventure hero leaping over a jungle cliff with jetpack and blaster"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="animate-bg-drift absolute inset-0 h-full w-full object-cover object-center"
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(160deg, #1b5ea8 0%, #3a92d8 48%, #22543d 78%, #102418 100%)',
          }}
        />
      )}

      {/* Contrast scrims for crisp legibility on all screen sizes */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(10, 18, 32, 0.88) 0%, rgba(10, 18, 32, 0.62) 48%, rgba(10, 18, 32, 0.16) 80%, rgba(10, 18, 32, 0.34) 100%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32"
        style={{
          background:
            'linear-gradient(0deg, rgba(10, 18, 32, 0.92) 0%, rgba(10, 18, 32, 0) 100%)',
        }}
      />

      {/* Top utility strip (compact on mobile landscape so logo never clips) */}
      <div className="safe-area-hud relative z-10 flex items-center justify-between gap-2 px-3 pt-1.5 sm:px-6 sm:pt-3">
        {/* Clean status indicators */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-100 drop-shadow-[0_2px_0_rgba(0,0,0,0.8)] sm:text-xs">
          <span className="flex items-center gap-1 text-emerald-300">
            <Map className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> {TOTAL_LEVELS} Levels
          </span>
          <span aria-hidden="true" className="hidden text-slate-400 md:inline">
            ·
          </span>
          <span className="hidden items-center gap-1 text-rose-300 md:flex">
            <ShieldCheck className="h-3.5 w-3.5" /> {PLAYER_HEALTH_MULTIPLIER}X ({PLAYER_MAX_HP.toLocaleString()} HP)
          </span>
          <span aria-hidden="true" className="hidden text-slate-400 lg:inline">
            ·
          </span>
          <span className="hidden items-center gap-1 text-sky-300 lg:flex">
            <Smartphone className="h-3.5 w-3.5" /> Mobile &amp; PC Ready
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {highScore > 0 && (
            <div className="hidden items-baseline gap-2 text-sm text-amber-200 md:flex">
              <span className="text-xs font-semibold text-slate-200">Best</span>
              <span className="font-hud-mono text-base font-bold text-amber-300">
                {highScore.toLocaleString()}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label="Toggle fullscreen"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/25 bg-slate-950/65 text-slate-100 transition-colors hover:bg-slate-900 sm:h-9 sm:w-9"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/25 bg-slate-950/65 text-slate-100 transition-colors hover:bg-slate-900 sm:h-9 sm:w-9"
          >
            {muted ? <VolumeX className="h-4 w-4 sm:h-5 sm:w-5" /> : <Volume2 className="h-4 w-4 sm:h-5 sm:w-5" />}
          </button>
        </div>
      </div>

      {/* Main Hero Lockup — fits 100% inside short mobile landscape screens with ZERO clipping */}
      <div className="relative z-10 flex flex-1 items-center overflow-hidden px-3 py-1 sm:px-8 sm:py-2 lg:px-16">
        <div className="w-full max-w-3xl animate-intro-in">
          {/* Bespoke inline SVG Title Lockup */}
          <svg
            viewBox="0 0 540 165"
            className="mb-1.5 h-[74px] w-auto max-w-[300px] drop-shadow-[0_5px_0_rgba(12,18,30,0.92)] sm:mb-2.5 sm:h-[108px] sm:max-w-[400px] lg:mb-4 lg:h-auto lg:w-full lg:max-w-[460px]"
            role="img"
            aria-label="Super Commando Adventure"
          >
            <defs>
              <linearGradient id="goldGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="52%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#c2410c" />
              </linearGradient>
              <linearGradient id="steelGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="60%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#64748b" />
              </linearGradient>
            </defs>
            <polygon
              points="26,20 33,34 48,36 37,46 40,61 26,54 12,61 15,46 4,36 19,34"
              fill="#facc15"
              stroke="#131926"
              strokeWidth="4"
            />
            <text
              x="60"
              y="52"
              fill="url(#goldGrad)"
              stroke="#131926"
              strokeWidth="10"
              paintOrder="stroke"
              fontFamily="'Barlow Condensed', Impact, sans-serif"
              fontWeight="800"
              fontSize="48"
              letterSpacing="3"
            >
              SUPER
            </text>
            <text
              x="4"
              y="112"
              fill="url(#steelGrad)"
              stroke="#131926"
              strokeWidth="13"
              paintOrder="stroke"
              fontFamily="'Barlow Condensed', Impact, sans-serif"
              fontWeight="800"
              fontSize="74"
              letterSpacing="2"
            >
              COMMANDO
            </text>
            <rect
              x="4"
              y="124"
              width="318"
              height="32"
              rx="4"
              fill="#dc2626"
              stroke="#131926"
              strokeWidth="4"
            />
            <text
              x="163"
              y="147"
              textAnchor="middle"
              fill="#fef9c3"
              fontFamily="'Barlow Condensed', Impact, sans-serif"
              fontWeight="800"
              fontSize="24"
              letterSpacing="6"
            >
              ADVENTURE
            </text>
          </svg>

          <p className="mb-2.5 max-w-md text-[11px] font-medium leading-snug text-slate-100/95 sm:mb-4 sm:max-w-lg sm:text-sm sm:leading-relaxed">
            Run, jump, fly your jetpack, rescue allies, and battle giant bosses across ten
            action-packed missions.
          </p>

          {/* Primary Menu Buttons — single sleek row that never overflows on mobile landscape */}
          <div className="mb-2 flex flex-wrap items-center gap-1.5 sm:mb-3 sm:gap-2.5">
            <button
              type="button"
              onClick={() => onStart(selectedLevel)}
              className="flex items-center gap-1.5 rounded-lg border-2 border-[#131926] bg-amber-400 px-3.5 py-1.5 font-display text-sm font-extrabold uppercase tracking-wide text-slate-950 shadow-[0_3px_0_#92400e] transition-transform hover:-translate-y-0.5 hover:bg-amber-300 active:translate-y-0.5 sm:gap-2 sm:px-6 sm:py-2.5 sm:text-xl lg:text-2xl"
            >
              <Play className="h-4 w-4 fill-slate-950 sm:h-5 sm:w-5" />
              Play Game
            </button>

            <button
              type="button"
              onClick={() => setOpenModal('levels')}
              className="flex items-center gap-1.5 rounded-lg border-2 border-[#131926] bg-emerald-500 px-3 py-1.5 font-display text-sm font-extrabold uppercase tracking-wide text-slate-950 shadow-[0_3px_0_#065f46] transition-transform hover:-translate-y-0.5 hover:bg-emerald-400 active:translate-y-0.5 sm:gap-2 sm:px-4 sm:py-2.5 sm:text-lg lg:text-xl"
            >
              <Map className="h-4 w-4 sm:h-5 sm:w-5" />
              Levels
            </button>

            <button
              type="button"
              onClick={() => setOpenModal('controls')}
              className="flex items-center gap-1.5 rounded-lg border-2 border-white/25 bg-slate-950/80 px-3 py-1.5 font-display text-sm font-extrabold uppercase tracking-wide text-amber-200 shadow-[0_3px_0_#0b101b] transition-colors hover:bg-slate-800 sm:gap-2 sm:px-4 sm:py-2.5 sm:text-lg lg:text-xl"
            >
              <Gamepad2 className="h-4 w-4 sm:h-5 sm:w-5" />
              Controls
            </button>

            <button
              type="button"
              onClick={() => setOpenModal('custom')}
              className="flex items-center gap-1.5 rounded-lg border-2 border-sky-400/50 bg-slate-950/80 px-3 py-1.5 font-display text-sm font-extrabold uppercase tracking-wide text-sky-300 shadow-[0_3px_0_#0b101b] transition-colors hover:bg-slate-800 sm:gap-2 sm:px-4 sm:py-2.5 sm:text-lg lg:text-xl"
            >
              <SlidersHorizontal className="h-4 w-4 sm:h-5 sm:w-5" />
              Custom
            </button>
          </div>

          {/* Current stage label (single clean indicator; full picker is in SELECT LEVEL modal) */}
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-200/90 sm:text-xs">
            Ready: Stage {LEVEL_META[selectedLevel].number} · {LEVEL_META[selectedLevel].name} · Boss:{' '}
            <span className="text-amber-300">{LEVEL_META[selectedLevel].bossName}</span>
          </div>
        </div>
      </div>

      {/* Bottom keyboard control hint (desktop only so mobile landscape stays clean) */}
      <div className="relative z-10 hidden flex-wrap items-center justify-center gap-x-3 gap-y-0.5 px-4 pb-2.5 text-xs font-medium text-slate-200/90 xl:flex">
        <span>A/D Move</span>
        <span aria-hidden="true">·</span>
        <span>Space Jump</span>
        <span aria-hidden="true">·</span>
        <span>Click/F Shoot</span>
        <span aria-hidden="true">·</span>
        <span>Shift Jetpack</span>
        <span aria-hidden="true">·</span>
        <span>G Grenade</span>
        <span aria-hidden="true">·</span>
        <span>E Special</span>
        <span aria-hidden="true">·</span>
        <span>Q / 1–9 Attacks</span>
      </div>

      {/* FULL-SCREEN DRAG-AND-DROP CUSTOM CONTROLS EDITOR */}
      {openModal === 'custom' && (
        <CustomControlsEditor
          customControls={customControls}
          onChange={onChangeCustomControls}
          onClose={() => setOpenModal('none')}
        />
      )}

      {/* SELECT LEVEL MODAL — ALL 10 UNLOCKED */}
      {openModal === 'levels' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-3 sm:p-6">
          <div className="animate-intro-in flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border-2 border-[#131926] bg-slate-900 shadow-[0_10px_0_#090e17]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div>
                <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-amber-300 sm:text-3xl">
                  Select Level ({TOTAL_LEVELS} Unlocked)
                </h2>
                <p className="text-xs text-slate-300">
                  All 10 worlds are fully playable immediately—pick any mission to launch!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal('none')}
                aria-label="Close level selector"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-slate-800 text-slate-100 hover:bg-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="game-scroll grid flex-1 grid-cols-1 gap-2.5 overflow-y-auto p-4 sm:grid-cols-2 lg:grid-cols-2">
              {LEVEL_META.map((lvl, idx) => {
                const pal = BIOME_PALETTES[lvl.biome];
                return (
                  <button
                    key={lvl.number}
                    type="button"
                    onClick={() => {
                      setSelectedLevel(idx);
                      setOpenModal('none');
                      onStart(idx);
                    }}
                    className="group flex items-stretch overflow-hidden rounded-lg border-2 border-[#131926] bg-slate-950/80 text-left transition-transform hover:-translate-y-0.5 hover:border-amber-300"
                  >
                    <div
                      className="flex w-14 shrink-0 flex-col items-center justify-center font-hud-mono text-xl font-extrabold text-slate-950"
                      style={{ backgroundColor: pal.accentHex }}
                    >
                      {lvl.number}
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-3">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-display text-lg font-extrabold uppercase tracking-wide text-white group-hover:text-amber-300">
                          {lvl.name}
                        </span>
                        <span className="font-hud-mono text-[10px] font-bold uppercase text-emerald-400">
                          Play
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] font-semibold text-amber-200/90">
                        Boss: {lvl.bossName}
                      </div>
                      <div className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">
                        {lvl.objective}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* GAME CONTROLS & CONTROLLER INFORMATION MODAL */}
      {openModal === 'controls' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-3 sm:p-6">
          <div className="animate-intro-in flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border-2 border-[#131926] bg-slate-900 shadow-[0_10px_0_#090e17]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div>
                <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-amber-300 sm:text-3xl">
                  Game Controls &amp; Controller Information
                </h2>
                <p className="text-xs text-slate-300">
                  Total Active Controllers Implemented:{' '}
                  <span className="font-hud-mono font-bold text-emerald-300">
                    {controllerCount}
                  </span>{' '}
                  · Full PC Keyboard &amp; Mobile Multi-Touch Support
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal('none')}
                aria-label="Close controls"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-slate-800 text-slate-100 hover:bg-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="game-scroll flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
              {/* Auto-counted summary row */}
              <div className="grid grid-cols-3 gap-2 rounded-lg border border-white/10 bg-slate-950/70 p-3 text-center">
                <div>
                  <div className="text-[11px] font-semibold uppercase text-slate-400">
                    Total Controllers
                  </div>
                  <div className="font-hud-mono text-2xl font-extrabold text-emerald-300">
                    {controllerCount}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase text-slate-400">
                    Attack Types
                  </div>
                  <div className="font-hud-mono text-2xl font-extrabold text-amber-300">
                    {ALL_ATTACK_DESCRIPTIONS.length}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase text-slate-400">
                    Hero Health
                  </div>
                  <div className="font-hud-mono text-2xl font-extrabold text-rose-400">
                    {PLAYER_HEALTH_MULTIPLIER}X
                  </div>
                </div>
              </div>

              {/* Controller Information Table */}
              <div className="overflow-x-auto rounded-lg border border-white/15 bg-slate-950/70">
                <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-white/15 bg-slate-800/80 text-[11px] uppercase tracking-wider text-amber-300">
                      <th className="px-3 py-2.5 font-extrabold">Controller</th>
                      <th className="px-3 py-2.5 font-extrabold">Function</th>
                      <th className="px-3 py-2.5 font-extrabold">PC Controls</th>
                      <th className="px-3 py-2.5 font-extrabold">Mobile Touch</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {CONTROLLERS_INFO.map((ctrl) => (
                      <tr key={ctrl.id} className="hover:bg-slate-800/40">
                        <td className="px-3 py-2.5 font-bold text-white">
                          <div className="flex items-center gap-2">
                            <ControllerIcon icon={ctrl.icon} />
                            <span>{ctrl.name}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-200">{ctrl.function}</td>
                        <td className="font-hud-mono px-3 py-2.5 text-xs font-semibold text-amber-200">
                          {ctrl.pcKeys}
                        </td>
                        <td className="px-3 py-2.5 text-xs font-semibold text-sky-300">
                          {ctrl.mobileControl}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 10 Attack Types Table */}
              <div>
                <h3 className="mb-2 font-display text-xl font-extrabold uppercase tracking-wide text-amber-300">
                  All {ALL_ATTACK_DESCRIPTIONS.length} Functional Attacks
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {ALL_ATTACK_DESCRIPTIONS.map((atk) => (
                    <div
                      key={atk.num}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-950/75 px-3 py-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-white sm:text-sm">
                          <span className="font-hud-mono mr-1.5 text-amber-300">#{atk.num}</span>
                          {atk.name}
                        </div>
                        <div className="text-[11px] text-slate-400">{atk.note}</div>
                      </div>
                      <span className="font-hud-mono shrink-0 rounded border border-amber-300/40 bg-amber-400/15 px-2 py-0.5 text-[11px] font-bold text-amber-200">
                        {atk.key}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-white/10 bg-slate-950/60 px-5 py-3">
              <button
                type="button"
                onClick={() => setOpenModal('none')}
                className="rounded-lg border-2 border-[#131926] bg-amber-400 px-6 py-2 font-display text-lg font-extrabold uppercase text-slate-950 shadow-[0_3px_0_#92400e] hover:bg-amber-300"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
