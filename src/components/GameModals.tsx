import { ArrowRight, Home, Play, RotateCcw, Smartphone, Trophy } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface GameModalsProps {
  hud: HudSnapshot;
  onDismissIntro: () => void;
  onResume: () => void;
  onRestart: (fromCheckpoint: boolean) => void;
  onNextLevel: () => void;
  onMainMenu: () => void;
  onToggleTouchControls: () => void;
  onCycleGraphicsQuality: () => void;
}

export function GameModals({
  hud,
  onDismissIntro,
  onResume,
  onRestart,
  onNextLevel,
  onMainMenu,
  onToggleTouchControls,
}: GameModalsProps) {
  if (hud.gameState === 'LEVEL_INTRO') {
    return (
      <div
        onClick={onDismissIntro}
        className="fixed inset-0 z-30 flex cursor-pointer items-center justify-center bg-slate-950/65 p-5"
      >
        <div className="animate-intro-in max-w-md rounded-xl border-2 border-[#131926] bg-slate-900/95 p-6 text-center shadow-[0_8px_0_#0b101b] sm:p-7">
          <div className="mb-1 text-xs font-bold uppercase tracking-widest text-amber-400">
            Stage {hud.levelNumber} of {hud.totalLevels}
          </div>
          <h2 className="font-display text-4xl font-extrabold uppercase tracking-wide text-white">
            {hud.levelName}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">{hud.storyBeat}</p>
          <p className="mt-3 border-t border-white/10 pt-3 text-xs font-semibold text-amber-200">
            Objective: {hud.objective}
          </p>
        </div>
      </div>
    );
  }

  if (hud.gameState === 'PAUSED') {
    const touchLabel =
      hud.showTouchControlsOverride === true
        ? 'Touch Controls: ON'
        : hud.showTouchControlsOverride === false
        ? 'Touch Controls: OFF'
        : 'Touch Controls: AUTO';

    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/72 p-3 sm:p-5">
        <div className="game-scroll animate-intro-in max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-xl border-2 border-[#131926] bg-slate-900 p-4 text-center shadow-[0_8px_0_#0b101b] sm:p-6">
          <h2 className="font-display text-3xl font-extrabold tracking-wide text-white sm:text-4xl">
            PAUSED
          </h2>
          <div className="mt-1 text-xs font-medium text-slate-400">
            Stage {hud.levelNumber} / {hud.totalLevels} · {hud.levelName}
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:mt-5 sm:gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-[#131926] bg-amber-400 py-2.5 font-display text-xl font-extrabold text-slate-950 shadow-[0_4px_0_#92400e] hover:bg-amber-300"
            >
              <Play className="h-5 w-5 fill-slate-950" /> Resume
            </button>
            <button
              type="button"
              onClick={() => onRestart(false)}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-800 py-2.5 text-sm font-bold text-slate-100 hover:bg-slate-700"
            >
              <RotateCcw className="h-4 w-4" /> Restart Stage
            </button>
            <button
              type="button"
              onClick={onToggleTouchControls}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-800 py-2 text-xs font-bold text-sky-300 hover:bg-slate-700"
            >
              <Smartphone className="h-4 w-4" /> {touchLabel}
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-800/70 py-2.5 text-sm font-bold text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <Home className="h-4 w-4" /> Main Menu
            </button>
          </div>

          <div className="mt-5 border-t border-white/10 pt-3 text-[11px] leading-relaxed text-slate-400">
            A/D Move · Space Jump · Click/F Shoot · Shift Jetpack · G Grenade · E/U Special · Q / 1–9 Attacks · S/↓ Secret Pipe
          </div>
        </div>
      </div>
    );
  }

  if (hud.gameState === 'LEVEL_CLEAR' || hud.gameState === 'VICTORY') {
    const isFinal = hud.gameState === 'VICTORY';
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3 sm:p-5">
        <div className="game-scroll animate-intro-in max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-xl border-2 border-[#131926] bg-slate-900 p-4 text-center shadow-[0_8px_0_#0b101b] sm:p-7">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-400/20 text-amber-300">
            <Trophy className="h-7 w-7" />
          </div>
          <h2 className="font-display text-4xl font-extrabold uppercase tracking-wide text-amber-300">
            {isFinal ? 'Mission Accomplished!' : `Stage ${hud.levelNumber} Cleared!`}
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            {isFinal
              ? 'You defeated the Omega Dreadnought and liberated the entire galaxy!'
              : `${hud.levelName} secured. Ready for Stage ${hud.levelNumber + 1} of ${hud.totalLevels}?`}
          </p>

          <div className="mt-5 grid grid-cols-3 gap-2 rounded-lg border border-white/10 bg-slate-950/60 p-3 text-center">
            <div>
              <div className="text-[11px] text-slate-400">Score</div>
              <div className="font-hud-mono text-base font-bold text-white">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Coins</div>
              <div className="font-hud-mono text-base font-bold text-amber-300">
                {hud.coins}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Rescues</div>
              <div className="font-hud-mono text-base font-bold text-emerald-300">
                {hud.rescues}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2.5">
            {!isFinal ? (
              <button
                type="button"
                onClick={onNextLevel}
                className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-[#131926] bg-emerald-500 py-3 font-display text-2xl font-extrabold text-slate-950 shadow-[0_4px_0_#065f46] hover:bg-emerald-400"
              >
                Next Stage <ArrowRight className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onMainMenu}
                className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-[#131926] bg-amber-400 py-3 font-display text-2xl font-extrabold text-slate-950 shadow-[0_4px_0_#92400e] hover:bg-amber-300"
              >
                Play Again
              </button>
            )}
            <button
              type="button"
              onClick={onMainMenu}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-800 py-2.5 text-sm font-bold text-slate-200 hover:bg-slate-700"
            >
              <Home className="h-4 w-4" /> Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.gameState === 'GAME_OVER') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/78 p-3 sm:p-5">
        <div className="game-scroll animate-intro-in max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-xl border-2 border-[#131926] bg-slate-900 p-4 text-center shadow-[0_8px_0_#0b101b] sm:p-7">
          <h2 className="font-display text-5xl font-extrabold uppercase tracking-wide text-rose-500">
            Game Over
          </h2>
          <div className="mt-1 text-sm text-slate-300">
            Stage {hud.levelNumber} / {hud.totalLevels} · {hud.levelName}
          </div>

          <div className="mt-4 flex justify-center gap-6 border-y border-white/10 py-3">
            <div>
              <div className="text-[11px] text-slate-400">Score</div>
              <div className="font-hud-mono text-lg font-bold text-white">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Best</div>
              <div className="font-hud-mono text-lg font-bold text-amber-300">
                {hud.highScore.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            {hud.hasCheckpoint && (
              <button
                type="button"
                onClick={() => onRestart(true)}
                className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-[#131926] bg-amber-400 py-2.5 font-display text-xl font-extrabold text-slate-950 shadow-[0_4px_0_#92400e] hover:bg-amber-300"
              >
                <RotateCcw className="h-5 w-5" /> Retry Checkpoint
              </button>
            )}
            <button
              type="button"
              onClick={() => onRestart(false)}
              className={`flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-bold ${
                hud.hasCheckpoint
                  ? 'border border-white/15 bg-slate-800 text-slate-100 hover:bg-slate-700'
                  : 'border-2 border-[#131926] bg-amber-400 font-display text-xl font-extrabold text-slate-950 shadow-[0_4px_0_#92400e] hover:bg-amber-300'
              }`}
            >
              <RotateCcw className="h-4 w-4" /> Restart Stage
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-800/70 py-2.5 text-sm font-bold text-slate-300 hover:bg-slate-700"
            >
              <Home className="h-4 w-4" /> Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
