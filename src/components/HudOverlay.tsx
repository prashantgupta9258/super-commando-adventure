import {
  Coins,
  Flame,
  Heart,
  Maximize2,
  Pause,
  Shield,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { WEAPON_ORDER, WEAPONS } from '../game/constants';
import { HudSnapshot, WeaponId } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onTriggerSpecial: () => void;
}

export function HudOverlay({
  hud,
  onPause,
  onToggleMute,
  onToggleFullscreen,
  onSelectWeapon,
  onTriggerSpecial,
}: HudOverlayProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const trailPct = Math.max(hpPct, Math.min(100, (hud.displayHp / hud.maxHp) * 100));
  const fuelPct = Math.max(0, Math.min(100, (hud.fuel / hud.maxFuel) * 100));
  const damageFlashOpacity = Math.max(0, Math.min(0.6, hud.damageFlash * 1.7));

  return (
    <div className="safe-area-hud pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* Screen-edge damage indicator flash */}
      {damageFlashOpacity > 0.01 && (
        <div
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            boxShadow: `inset 0 0 90px rgba(239, 68, 68, ${damageFlashOpacity.toFixed(2)})`,
          }}
        />
      )}

      {/* Top Perimeter Bar */}
      <div className="relative z-20 flex items-start justify-between gap-1.5 sm:gap-2">
        {/* Top-Left: Compact 10X Health Bar & Jetpack Fuel */}
        <div className="flex shrink-0 flex-col gap-0.5 rounded-lg border-2 border-[#131926] bg-slate-950/82 px-2 py-1 text-white shadow-[0_3px_0_rgba(19,25,38,0.85)] sm:px-2.5 sm:py-1.5">
          {/* 10X Health Bar */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            <Heart className="h-3 w-3 shrink-0 fill-rose-500 text-rose-500 sm:h-3.5 sm:w-3.5" />
            <div className="relative h-2.5 w-16 overflow-hidden rounded-sm border border-slate-700 bg-slate-900 sm:h-3 sm:w-28 md:w-36">
              <div
                className="absolute inset-y-0 left-0 bg-rose-200/85"
                style={{ width: `${trailPct}%` }}
              />
              <div
                className={`relative h-full transition-[width] duration-75 ${
                  hpPct > 55
                    ? 'bg-emerald-500'
                    : hpPct > 28
                    ? 'bg-amber-400'
                    : 'bg-rose-500'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <span className="font-hud-mono text-right text-[9px] font-bold text-slate-100 sm:text-[10px]">
              {hud.hp}
            </span>
          </div>

          {/* Jetpack Fuel Bar */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            <Flame
              className={`h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5 ${
                hud.jetpackOverheat ? 'text-rose-400' : 'fill-amber-400 text-amber-400'
              }`}
            />
            <div className="relative h-2 w-16 overflow-hidden rounded-sm border border-slate-700 bg-slate-900 sm:h-2.5 sm:w-28 md:w-36">
              <div
                className={`h-full transition-[width] duration-75 ${
                  hud.jetpackOverheat ? 'bg-rose-500' : 'bg-amber-400'
                }`}
                style={{ width: `${fuelPct}%` }}
              />
            </div>
            <span className="font-hud-mono text-right text-[9px] font-bold text-amber-200 sm:text-[10px]">
              {hud.fuel}%
            </span>
          </div>

          {/* Lives, 10X HP label & Active Buffs */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0 text-[9px] font-bold sm:text-[10px]">
            <span className="font-hud-mono text-rose-300">LIVES ×{hud.lives}</span>
            <span className="font-hud-mono hidden text-emerald-300 md:inline">10× HP</span>
            {hud.shieldActive && (
              <span className="flex items-center gap-0.5 text-sky-300">
                <Shield className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> SHIELD
              </span>
            )}
            {hud.powerBoostActive && (
              <span className="text-amber-300">OVERDRIVE</span>
            )}
          </div>
        </div>

        {/* Top-Center: Stage Name & Progress / Boss Bar (hidden on narrow mobile so Pause never overflows!) */}
        <div className="hidden min-w-0 flex-1 flex-col items-center px-2 lg:flex">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-white drop-shadow-[0_2px_0_#131926]">
            <span>
              Stage {hud.levelNumber}/{hud.totalLevels}
            </span>
            <span aria-hidden="true">·</span>
            <span>{hud.inBonusZone ? 'Secret Bonus Room' : hud.levelName}</span>
          </div>

          {!hud.boss && !hud.inBonusZone && (
            <div className="mt-1 h-2 w-40 overflow-hidden rounded-sm border border-[#131926] bg-slate-950/75">
              <div
                className="h-full bg-amber-400 transition-[width] duration-150"
                style={{ width: `${Math.round(hud.progress * 100)}%` }}
              />
            </div>
          )}

          {hud.boss && !hud.boss.defeated && (
            <div className="mt-1.5 w-full max-w-md rounded-md border-2 border-[#131926] bg-slate-950/90 px-3 py-1.5 shadow-[0_3px_0_#131926]">
              <div className="mb-1 flex items-baseline justify-between text-xs font-bold">
                <span className="font-display text-base tracking-wide text-amber-300">
                  {hud.boss.name}
                </span>
                <span className="font-hud-mono text-rose-300">
                  {hud.boss.hp}/{hud.boss.maxHp}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-sm border border-slate-700 bg-slate-900">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 via-orange-500 to-amber-400 transition-[width] duration-100"
                  style={{ width: `${(hud.boss.hp / hud.boss.maxHp) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Compact Score, Coins, Fullscreen, Mute & Pause (always inside viewport!) */}
        <div className="flex shrink-0 items-start gap-1 sm:gap-1.5">
          <div className="flex items-center gap-1.5 rounded-lg border-2 border-[#3c382e] bg-[#181713]/88 px-2 py-1 text-white shadow-[0_3px_0_rgba(12,10,8,0.92)] sm:gap-2.5 sm:px-2.5 sm:py-1.5">
            <div className="hidden flex-col items-center leading-none lg:flex">
              <span className="text-[8px] font-extrabold tracking-widest text-amber-200/85">ARMS</span>
              <span className="font-hud-mono text-xs font-extrabold text-amber-300">
                {WEAPONS[hud.weapon].ammoMax === -1 ? '∞' : hud.ammo[hud.weapon]}
              </span>
            </div>
            <div className="hidden flex-col items-center leading-none lg:flex">
              <span className="text-[8px] font-extrabold tracking-widest text-lime-200/85">BOMB</span>
              <span className="font-hud-mono text-xs font-extrabold text-lime-300">
                {hud.grenades}
              </span>
            </div>
            <div className="flex items-center gap-0.5 sm:gap-1">
              <Coins className="h-3 w-3 text-amber-400 sm:h-3.5 sm:w-3.5" />
              <span className="font-hud-mono text-[10px] font-bold text-amber-300 sm:text-xs">
                {hud.coins}
              </span>
            </div>
            <div className="hidden items-center gap-1 xl:flex">
              <Users className="h-3.5 w-3.5 text-emerald-400" />
              <span className="font-hud-mono text-xs font-bold text-emerald-300">
                {hud.rescues}
              </span>
            </div>
            <div className="border-l border-amber-200/20 pl-1.5 text-right sm:pl-2">
              <div className="font-hud-mono text-[10px] font-extrabold leading-none text-amber-100 sm:text-xs">
                {hud.score.toLocaleString()}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label="Toggle fullscreen"
            className="pointer-events-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[#131926] bg-slate-950/82 text-slate-100 shadow-[0_3px_0_rgba(19,25,38,0.85)] transition-colors hover:bg-slate-800 sm:h-9 sm:w-9"
          >
            <Maximize2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Unmute' : 'Mute'}
            className="pointer-events-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[#131926] bg-slate-950/82 text-slate-100 shadow-[0_3px_0_rgba(19,25,38,0.85)] transition-colors hover:bg-slate-800 sm:h-9 sm:w-9"
          >
            {hud.muted ? <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="pointer-events-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[#131926] bg-slate-950/82 text-slate-100 shadow-[0_3px_0_rgba(19,25,38,0.85)] transition-colors hover:bg-slate-800 sm:h-9 sm:w-9"
          >
            <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </div>

      {/* Transient Event Banner (Boss warning / Secret Room / Hyper Nova) */}
      {hud.bannerText && (
        <div className="pointer-events-none relative z-20 flex justify-center">
          <div className="animate-intro-in rounded-md border-2 border-[#131926] bg-amber-400 px-4 py-1 font-display text-xl font-extrabold uppercase tracking-wide text-slate-950 shadow-[0_4px_0_#92400e] sm:px-5 sm:py-1.5 sm:text-2xl">
            {hud.bannerText}
          </div>
        </div>
      )}

      {/* Mobile Boss Bar when viewport is narrow */}
      {hud.boss && !hud.boss.defeated && (
        <div className="relative z-20 mx-auto mb-auto mt-1.5 w-full max-w-xs rounded-md border-2 border-[#131926] bg-slate-950/90 px-2.5 py-1 sm:hidden">
          <div className="mb-0.5 flex justify-between text-[11px] font-bold">
            <span className="font-display text-sm text-amber-300">{hud.boss.name}</span>
            <span className="font-hud-mono text-rose-300">
              {hud.boss.hp}/{hud.boss.maxHp}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-sm bg-slate-900">
            <div
              className="h-full bg-rose-500"
              style={{ width: `${(hud.boss.hp / hud.boss.maxHp) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Desktop Bottom 9-Weapon Bar + Grenade + Special Ultimate */}
      <div className="relative z-20 hidden items-end justify-between xl:flex">
        <div className="pointer-events-auto flex max-w-full flex-wrap items-center gap-1 rounded-lg border-2 border-[#131926] bg-slate-950/84 p-1.5 shadow-[0_3px_0_rgba(19,25,38,0.85)]">
          {WEAPON_ORDER.map((wId, idx) => {
            const spec = WEAPONS[wId];
            const ammo = hud.ammo[wId];
            const isInfinite = spec.ammoMax === -1;
            const cd = hud.cooldowns[wId] || 0;
            const empty = !isInfinite && ammo <= 0;
            const active = hud.weapon === wId;

            return (
              <button
                key={wId}
                type="button"
                disabled={empty}
                onClick={() => (wId === 'ultimate' ? onTriggerSpecial() : onSelectWeapon(wId))}
                title={`${spec.name} (${idx + 1})`}
                className={`relative flex min-w-[58px] flex-col items-center rounded border px-2 py-1 text-center transition-colors ${
                  active
                    ? 'border-amber-300 bg-amber-400/25 text-white'
                    : !empty
                    ? 'border-white/10 bg-slate-900/85 text-slate-200 hover:bg-slate-800'
                    : 'cursor-not-allowed border-transparent bg-slate-900/35 text-slate-600'
                }`}
              >
                <span className="text-[10px] font-bold leading-tight">
                  {idx + 1} · {spec.shortName}
                </span>
                <span
                  className={`font-hud-mono text-[10px] font-bold leading-tight ${
                    cd > 0.05 ? 'text-rose-300' : 'text-amber-300'
                  }`}
                >
                  {cd > 0.05 ? `${cd.toFixed(1)}s` : isInfinite ? 'READY' : ammo}
                </span>
              </button>
            );
          })}

          <div className="ml-1 border-l border-white/15 pl-2 pr-1 text-center">
            <div className="text-[10px] font-bold leading-tight text-lime-300">G · BOMB</div>
            <div className="font-hud-mono text-[11px] font-bold leading-tight text-white">
              ×{hud.grenades}
            </div>
          </div>

          <button
            type="button"
            onClick={onTriggerSpecial}
            className={`ml-1 flex items-center gap-1 rounded border px-2.5 py-1 text-center transition-colors ${
              hud.specialCooldown <= 0
                ? 'border-amber-300 bg-amber-400 text-slate-950 hover:bg-amber-300'
                : 'border-white/15 bg-slate-900 text-slate-300'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <div className="text-left">
              <div className="text-[9px] font-extrabold leading-none">E · ULT</div>
              <div className="font-hud-mono text-[10px] font-bold leading-tight">
                {hud.specialCooldown <= 0 ? 'GO!' : `${hud.specialCooldown.toFixed(1)}s`}
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
