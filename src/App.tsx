import { useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { GameModals } from './components/GameModals';
import { HudOverlay } from './components/HudOverlay';
import {
  CustomControlPrefs,
  DEFAULT_CUSTOM_CONTROLS,
  DEFAULT_POSITIONS,
  MobileControls,
} from './components/MobileControls';
import { TitleScreen } from './components/TitleScreen';
import { SuperCommandoEngine } from './game/engine';
import { HudSnapshot } from './game/types';

const CUSTOM_CONTROLS_KEY = 'super_commando_custom_controls_v2';

function loadCustomControls(): CustomControlPrefs {
  try {
    const raw = window.localStorage.getItem(CUSTOM_CONTROLS_KEY);
    if (!raw) return DEFAULT_CUSTOM_CONTROLS;
    const parsed = JSON.parse(raw) as Partial<CustomControlPrefs>;
    return {
      scale:
        parsed.scale === 'small' || parsed.scale === 'large' || parsed.scale === 'medium'
          ? parsed.scale
          : 'medium',
      opacity:
        typeof parsed.opacity === 'number'
          ? Math.max(0.5, Math.min(1, parsed.opacity))
          : 0.95,
      swapSides: Boolean(parsed.swapSides),
      positions: {
        ...DEFAULT_POSITIONS,
        ...(parsed.positions || {}),
      },
    };
  } catch {
    return DEFAULT_CUSTOM_CONTROLS;
  }
}

function tryLockLandscape() {
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      orientation.lock('landscape').catch(() => {});
    }
  } catch {
    // Ignore unsupported environments
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SuperCommandoEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [dismissRotatePrompt, setDismissRotatePrompt] = useState(false);
  const [customControls, setCustomControls] = useState<CustomControlPrefs>(loadCustomControls);

  const updateCustomControls = (next: CustomControlPrefs) => {
    setCustomControls(next);
    try {
      window.localStorage.setItem(CUSTOM_CONTROLS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new SuperCommandoEngine(canvas, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;
    tryLockLandscape();
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const isPlaying = hud?.gameState === 'PLAYING';

  const cycleTouchControls = () => {
    const current = hud?.showTouchControlsOverride;
    const next = current === null || current === undefined ? true : current ? false : null;
    engineRef.current?.setTouchControlsVisible(next);
  };

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#101824] select-none touch-none">
      {/* Isolated Canvas Container so React HUD updates never restart the game loop */}
      <canvas
        ref={canvasRef}
        className={`block h-full w-full ${isPlaying ? 'cursor-crosshair' : 'cursor-default'}`}
      />

      {hud && hud.gameState === 'TITLE' && (
        <TitleScreen
          highScore={hud.highScore}
          muted={hud.muted}
          customControls={customControls}
          onChangeCustomControls={updateCustomControls}
          onStart={(levelIndex) => {
            tryLockLandscape();
            engineRef.current?.startNewGame(levelIndex);
          }}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {hud && hud.gameState !== 'TITLE' && (
        <HudOverlay
          hud={hud}
          onPause={() => engineRef.current?.pauseGame()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onSelectWeapon={(wId) => engineRef.current?.selectWeapon(wId)}
          onTriggerSpecial={() => engineRef.current?.triggerTouchSpecial()}
        />
      )}

      {hud && isPlaying && (
        <MobileControls
          weapon={hud.weapon}
          grenades={hud.grenades}
          specialCooldown={hud.specialCooldown}
          nearPipePrompt={hud.nearPipePrompt}
          forceShow={hud.showTouchControlsOverride === true}
          forceHide={hud.showTouchControlsOverride === false}
          customControls={customControls}
          onMoveVector={(dx, dy) => engineRef.current?.setTouchMove(dx, dy)}
          onAimShootVector={(dx, dy, active) => engineRef.current?.setTouchAimShoot(dx, dy, active)}
          onDown={(active) => engineRef.current?.setTouchDown(active)}
          onJump={(active) => engineRef.current?.setTouchJump(active)}
          onJetpack={(active) => engineRef.current?.setTouchJetpack(active)}
          onGrenade={() => engineRef.current?.triggerTouchGrenade()}
          onSpecial={() => engineRef.current?.triggerTouchSpecial()}
          onSwitchWeapon={() => engineRef.current?.triggerTouchSwitchWeapon()}
        />
      )}

      {hud && hud.gameState !== 'TITLE' && hud.gameState !== 'PLAYING' && (
        <GameModals
          hud={hud}
          onDismissIntro={() => engineRef.current?.dismissIntro()}
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={(fromCheckpoint) => engineRef.current?.restartLevel(fromCheckpoint)}
          onNextLevel={() => engineRef.current?.nextLevel()}
          onMainMenu={() => engineRef.current?.returnToTitle()}
          onToggleTouchControls={cycleTouchControls}
          onCycleGraphicsQuality={() => engineRef.current?.cycleGraphicsQuality()}
        />
      )}

      {/* Default Landscape Prompt for Mobile & Tablet in Portrait Mode */}
      {!dismissRotatePrompt && (
        <div className="fixed inset-0 z-50 hidden flex-col items-center justify-center bg-slate-950/95 p-6 text-center portrait:flex xl:hidden">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-amber-300/60 bg-amber-400/15 text-amber-300">
            <RotateCw className="h-9 w-9 animate-spin" style={{ animationDuration: '4s' }} />
          </div>
          <h2 className="font-display text-3xl font-extrabold uppercase tracking-wide text-white">
            Rotate to Landscape
          </h2>
          <p className="mt-2 max-w-xs text-sm text-slate-300">
            For the best view and dual-joystick controls, rotate your phone or tablet sideways.
          </p>
          <button
            type="button"
            onClick={() => {
              tryLockLandscape();
              setDismissRotatePrompt(true);
            }}
            className="mt-5 rounded-lg border-2 border-[#131926] bg-amber-400 px-5 py-2.5 font-display text-lg font-extrabold uppercase text-slate-950 shadow-[0_4px_0_#92400e] active:translate-y-0.5"
          >
            Continue Anyway
          </button>
        </div>
      )}
    </div>
  );
}
