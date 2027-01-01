import { gameAudio } from './audio';
import {
  CHECKPOINT_HEAL_AMOUNT,
  GRAVITY,
  JETPACK_BURN_RATE,
  JETPACK_MAX_UP_SPEED,
  JETPACK_RECHARGE_AIR,
  JETPACK_RECHARGE_GROUND,
  JETPACK_THRUST,
  LEVEL_META,
  MAX_FALL_SPEED,
  MAX_GRENADES,
  MEDKIT_HEAL_AMOUNT,
  PLAYER_AIR_ACCEL,
  PLAYER_COYOTE_TIME,
  PLAYER_GROUND_ACCEL,
  PLAYER_HEIGHT,
  PLAYER_ICE_ACCEL,
  PLAYER_JUMP_BUFFER,
  PLAYER_JUMP_VELOCITY,
  PLAYER_MAX_HP,
  PLAYER_MOVE_SPEED,
  PLAYER_WIDTH,
  SPECIAL_ULTIMATE_COOLDOWN,
  STARTING_GRENADES,
  TOTAL_LEVELS,
  WEAPON_ORDER,
  WEAPONS,
  loadSaveData,
  writeSaveData,
} from './constants';
import {
  drawContactShadow,
  drawEmissiveGlow,
  drawPostProcessGrade,
  setGraphicsQuality,
} from './graphicsFX';
import { buildLevel } from './levels';
import {
  drawBonusBlock,
  drawBoss,
  drawCheckpoint,
  drawDecoration,
  drawEnemy,
  drawHazard,
  drawParallaxBackground,
  drawPickup,
  drawPlatform,
  drawPlayer,
  drawPrisoner,
  drawProp,
  drawSpringPad,
  drawWarpPipe,
} from './sprites';
import {
  BlockReward,
  BonusBlock,
  DestructibleProp,
  Enemy,
  FloatingText,
  GameState,
  GraphicsQuality,
  Grenade,
  HudSnapshot,
  InputState,
  LevelData,
  Particle,
  Pickup,
  Platform,
  PlayerState,
  Projectile,
  Rect,
  SaveData,
  WeaponId,
} from './types';

const VIRTUAL_HEIGHT = 720;
const MAX_PARTICLES = 420;

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export class SuperCommandoEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private rafId: number | null = null;
  private lastTs = 0;
  private time = 0;
  private hudEmitTimer = 0;
  private viewW = 1280;
  private viewH = VIRTUAL_HEIGHT;
  private scale = 1;

  private gameState: GameState = 'TITLE';
  private save: SaveData;
  private level: LevelData;
  private player: PlayerState;

  private projectiles: Projectile[] = [];
  private grenades: Grenade[] = [];
  private particles: Particle[] = [];
  private skidMarks: Array<{ x1: number; x2: number; y: number; life: number; maxLife: number; heavy: boolean }> = [];
  private floatingTexts: FloatingText[] = [];
  private nextProjId = 1;
  private nextGrenadeId = 1;
  private nextTextId = 1;
  private nextRuntimePickupId = 10000;
  private nextRuntimeEnemyId = 10000;

  private camX = 0;
  private camY = 0;
  private pipeFadeProgress = 0; // 0 = clear, 1 = closed iris wipe for underground enter/exit
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private hitstopTimer = 0;
  private introTimer = 0;
  private bossArenaLocked = false;
  private bannerText: string | null = null;
  private bannerTimer = 0;

  // Session run stats
  private score = 0;
  private coins = 0;
  private totalCoinsCollected = 0;
  private rescues = 0;
  private totalRescues = 0;
  private enemiesDefeated = 0;
  private levelTime = 0;
  private checkpointX = 90;
  private checkpointY = 556;
  private hasCheckpoint = false;
  private secretFound = false;

  private showTouchControlsOverride: boolean | null = null;
  private graphicsQuality: GraphicsQuality = 'ultra';

  private input: InputState = {
    left: false,
    right: false,
    up: false,
    down: false,
    jumpHeld: false,
    jumpJustPressed: false,
    shootHeld: false,
    jetpackHeld: false,
    grenadeJustPressed: false,
    specialJustPressed: false,
    switchWeaponJustPressed: false,
    selectWeaponIndex: null,
    mouseX: 640,
    mouseY: 360,
    mouseActive: false,
    touchActive: false,
    touchAimDirX: 1,
    touchAimDirY: 0,
    touchAimStickActive: false,
  };

  private keydownHandler: (e: KeyboardEvent) => void;
  private keyupHandler: (e: KeyboardEvent) => void;
  private blurHandler: () => void;
  private focusHandler: () => void;
  private visibilityHandler: () => void;
  private pageHideHandler: () => void;
  private resizeHandler: () => void;
  private mouseMoveHandler: (e: MouseEvent) => void;
  private mouseDownHandler: (e: MouseEvent) => void;
  private mouseUpHandler: (e: MouseEvent) => void;
  private wheelHandler: (e: WheelEvent) => void;
  private contextHandler: (e: MouseEvent) => void;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;
    this.save = loadSaveData();
    gameAudio.setMuted(this.save.muted);
    // Adaptive default graphics quality: Ultra HD on PC, Balanced on mobile
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024;
    this.graphicsQuality = isMobile ? 'balanced' : 'ultra';
    setGraphicsQuality(this.graphicsQuality);

    // Pre-allocate particle pool
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 4,
        endSize: 0,
        life: 0,
        maxLife: 1,
        color: '#fff',
        gravity: 0,
        drag: 1,
        kind: 'circle',
        rotation: 0,
        rotSpeed: 0,
      });
    }

    this.level = buildLevel(0);
    this.player = this.createFreshPlayer(this.level.spawnX, this.level.spawnY, true);

    this.keydownHandler = this.handleKeyDown.bind(this);
    this.keyupHandler = this.handleKeyUp.bind(this);
    this.blurHandler = () => {
      this.clearHeldInputs();
      gameAudio.suspendForBackground();
    };
    this.focusHandler = () => {
      if (typeof document === 'undefined' || !document.hidden) {
        gameAudio.resumeFromBackground(this.gameState === 'PLAYING');
      }
    };
    this.visibilityHandler = () => {
      if (document.hidden) {
        this.clearHeldInputs();
        gameAudio.suspendForBackground();
      } else {
        gameAudio.resumeFromBackground(this.gameState === 'PLAYING');
      }
    };
    this.pageHideHandler = () => {
      this.clearHeldInputs();
      gameAudio.suspendForBackground();
    };
    this.resizeHandler = this.resize.bind(this);
    this.mouseMoveHandler = this.handleMouseMove.bind(this);
    this.mouseDownHandler = this.handleMouseDown.bind(this);
    this.mouseUpHandler = this.handleMouseUp.bind(this);
    this.wheelHandler = this.handleWheel.bind(this);
    this.contextHandler = (e: MouseEvent) => e.preventDefault();

    this.attachEvents();
    this.resize();
    this.emitHud();
    this.startLoop();
  }

  private createFreshPlayer(x: number, y: number, resetArsenal: boolean): PlayerState {
    const prev = this.player;
    // All 9 equippable attacks (+ Grenade Throw = 10 total) are unlocked immediately
    const unlocked: WeaponId[] = [...WEAPON_ORDER];
    const ammo: Record<WeaponId, number> =
      resetArsenal || !prev
        ? {
            pistol: -1,
            machine_gun: WEAPONS.machine_gun.startAmmo,
            shotgun: WEAPONS.shotgun.startAmmo,
            laser: WEAPONS.laser.startAmmo,
            rocket: WEAPONS.rocket.startAmmo,
            plasma_blast: -1,
            fireball: -1,
            missile: -1,
            ultimate: -1,
          }
        : {
            pistol: -1,
            machine_gun: Math.max(prev.ammo.machine_gun, WEAPONS.machine_gun.startAmmo),
            shotgun: Math.max(prev.ammo.shotgun, WEAPONS.shotgun.startAmmo),
            laser: Math.max(prev.ammo.laser, WEAPONS.laser.startAmmo),
            rocket: Math.max(prev.ammo.rocket, WEAPONS.rocket.startAmmo),
            plasma_blast: -1,
            fireball: -1,
            missile: -1,
            ultimate: -1,
          };

    const cooldowns: Record<WeaponId, number> = {
      pistol: 0,
      machine_gun: 0,
      shotgun: 0,
      laser: 0,
      rocket: 0,
      plasma_blast: 0,
      fireball: 0,
      missile: 0,
      ultimate: 0,
    };

    const bandanaPoints: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < 6; i++) {
      bandanaPoints.push({ x: x - i * 6, y: y + 8 });
    }

    return {
      x,
      y,
      w: PLAYER_WIDTH,
      h: PLAYER_HEIGHT,
      vx: 0,
      vy: 0,
      facing: 1,
      aimAngle: 0,
      grounded: false,
      onIce: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      hp: PLAYER_MAX_HP,
      maxHp: PLAYER_MAX_HP,
      displayHp: PLAYER_MAX_HP,
      lives: resetArsenal || !prev ? 10 : Math.max(1, prev.lives),
      fuel: 100,
      maxFuel: 100,
      jetpacking: false,
      jetpackOverheat: false,
      shieldTimer: 0,
      powerBoostTimer: 0,
      invulnTimer: 0.9,
      hurtTimer: 0,
      damageFlashTimer: 0,
      dead: false,
      respawnTimer: 0,
      weapon: resetArsenal || !prev ? 'machine_gun' : prev.weapon,
      unlockedWeapons: unlocked,
      ammo,
      cooldowns,
      grenades: resetArsenal || !prev ? STARTING_GRENADES : Math.max(STARTING_GRENADES, prev.grenades),
      maxGrenades: MAX_GRENADES,
      fireCooldown: 0,
      grenadeCooldown: 0,
      specialCooldown: 0,
      specialMaxCooldown: SPECIAL_ULTIMATE_COOLDOWN,
      throwAnimTimer: 0,
      specialAnimTimer: 0,
      recoilOffset: 0,
      squashX: 1,
      squashY: 1,
      runCycle: 0,
      bandanaPoints,
      activeZone: 'main',
      pipeCooldown: 0,
      pipeWarpTimer: 0,
      pipeWarpTarget: null,
      pipeWarpDir: 'down',
      standPlatformId: null,
      nearPipePrompt: false,
    };
  }

  private attachEvents(): void {
    window.addEventListener('keydown', this.keydownHandler, { passive: false });
    window.addEventListener('keyup', this.keyupHandler);
    window.addEventListener('blur', this.blurHandler);
    window.addEventListener('focus', this.focusHandler);
    window.addEventListener('pagehide', this.pageHideHandler);
    document.addEventListener('visibilitychange', this.visibilityHandler);
    window.addEventListener('resize', this.resizeHandler);
    this.canvas.addEventListener('mousemove', this.mouseMoveHandler);
    this.canvas.addEventListener('mousedown', this.mouseDownHandler);
    window.addEventListener('mouseup', this.mouseUpHandler);
    this.canvas.addEventListener('wheel', this.wheelHandler, { passive: true });
    this.canvas.addEventListener('contextmenu', this.contextHandler);
  }

  destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    gameAudio.stopMusic();
    window.removeEventListener('keydown', this.keydownHandler);
    window.removeEventListener('keyup', this.keyupHandler);
    window.removeEventListener('blur', this.blurHandler);
    window.removeEventListener('focus', this.focusHandler);
    window.removeEventListener('pagehide', this.pageHideHandler);
    document.removeEventListener('visibilitychange', this.visibilityHandler);
    window.removeEventListener('resize', this.resizeHandler);
    this.canvas.removeEventListener('mousemove', this.mouseMoveHandler);
    this.canvas.removeEventListener('mousedown', this.mouseDownHandler);
    window.removeEventListener('mouseup', this.mouseUpHandler);
    this.canvas.removeEventListener('wheel', this.wheelHandler);
    this.canvas.removeEventListener('contextmenu', this.contextHandler);
  }

  private resize(): void {
    const parent = this.canvas.parentElement;
    const cssW = parent ? parent.clientWidth : window.innerWidth;
    const cssH = parent ? parent.clientHeight : window.innerHeight;
    const rawDpr = window.devicePixelRatio || 1;
    // Smart DPR cap keeps graphics crisp while maximizing FPS (150+ FPS on high-refresh monitors)
    const dpr =
      this.graphicsQuality === 'performance'
        ? 1
        : this.graphicsQuality === 'balanced'
        ? Math.min(rawDpr, 1.25)
        : Math.min(rawDpr, cssW < 900 ? 1.35 : 1.75);
    this.canvas.width = Math.max(1, Math.floor(cssW * dpr));
    this.canvas.height = Math.max(1, Math.floor(cssH * dpr));
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;

    // Zoom camera in on short mobile & tablet landscape screens so characters & enemies are large and readable
    const mobileZoom = cssH < 480 ? 1.52 : cssH < 640 ? 1.28 : 1.0;
    this.viewH = VIRTUAL_HEIGHT / mobileZoom;
    this.scale = cssH / this.viewH;
    this.viewW = cssW / this.scale;
    this.ctx.setTransform(dpr * this.scale, 0, 0, dpr * this.scale, 0, 0);
    // High-quality anti-aliasing & texture filtering
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = this.graphicsQuality === 'performance' ? 'low' : 'high';
  }

  private clearHeldInputs(): void {
    this.input.left = false;
    this.input.right = false;
    this.input.up = false;
    this.input.down = false;
    this.input.jumpHeld = false;
    this.input.shootHeld = false;
    this.input.jetpackHeld = false;
    gameAudio.setJetpackActive(false);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    gameAudio.unlock();

    if (this.gameState === 'TITLE') {
      if (code === 'Enter' || code === 'Space') {
        this.startNewGame(0);
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.gameState === 'PLAYING') {
        this.pauseGame();
      } else if (this.gameState === 'PAUSED') {
        this.resumeGame();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.gameState !== 'PLAYING') return;

    if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = true;
    if (code === 'KeyD' || code === 'ArrowRight') this.input.right = true;
    if (code === 'KeyS' || code === 'ArrowDown') this.input.down = true;
    if (code === 'KeyW' || code === 'ArrowUp') {
      this.input.up = true;
      if (!e.repeat) {
        this.input.jumpJustPressed = true;
      }
      this.input.jumpHeld = true;
    }
    if (code === 'Space') {
      if (!e.repeat) {
        this.input.jumpJustPressed = true;
      }
      this.input.jumpHeld = true;
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.input.jetpackHeld = true;
    }
    if (code === 'KeyG' && !e.repeat) {
      this.input.grenadeJustPressed = true;
    }
    if ((code === 'KeyE' || code === 'KeyU') && !e.repeat) {
      this.input.specialJustPressed = true;
    }
    if (code === 'KeyQ' && !e.repeat) {
      this.input.switchWeaponJustPressed = true;
    }
    if (code === 'KeyF' || code === 'KeyJ') {
      this.input.shootHeld = true;
    }
    if (code === 'Digit1') this.input.selectWeaponIndex = 0;
    if (code === 'Digit2') this.input.selectWeaponIndex = 1;
    if (code === 'Digit3') this.input.selectWeaponIndex = 2;
    if (code === 'Digit4') this.input.selectWeaponIndex = 3;
    if (code === 'Digit5') this.input.selectWeaponIndex = 4;
    if (code === 'Digit6') this.input.selectWeaponIndex = 5;
    if (code === 'Digit7') this.input.selectWeaponIndex = 6;
    if (code === 'Digit8') this.input.selectWeaponIndex = 7;
    if (code === 'Digit9') this.input.selectWeaponIndex = 8;
  }

  private handleKeyUp(e: KeyboardEvent): void {
    const code = e.code;
    if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = false;
    if (code === 'KeyD' || code === 'ArrowRight') this.input.right = false;
    if (code === 'KeyS' || code === 'ArrowDown') this.input.down = false;
    if (code === 'KeyW' || code === 'ArrowUp') {
      this.input.up = false;
      this.input.jumpHeld = false;
    }
    if (code === 'Space') this.input.jumpHeld = false;
    if (code === 'ShiftLeft' || code === 'ShiftRight') this.input.jetpackHeld = false;
    if (code === 'KeyF' || code === 'KeyJ') this.input.shootHeld = false;
  }

  private handleMouseMove(e: MouseEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.input.mouseX = (e.clientX - rect.left) / this.scale;
    this.input.mouseY = (e.clientY - rect.top) / this.scale;
    this.input.mouseActive = true;
    this.input.touchActive = false;
  }

  private handleMouseDown(e: MouseEvent): void {
    if (e.button !== 0) return;
    gameAudio.unlock();
    const rect = this.canvas.getBoundingClientRect();
    this.input.mouseX = (e.clientX - rect.left) / this.scale;
    this.input.mouseY = (e.clientY - rect.top) / this.scale;
    this.input.mouseActive = true;
    this.input.touchActive = false;
    if (this.gameState === 'PLAYING') {
      this.input.shootHeld = true;
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    if (e.button === 0) {
      this.input.shootHeld = false;
    }
  }

  private handleWheel(e: WheelEvent): void {
    if (this.gameState !== 'PLAYING') return;
    if (Math.abs(e.deltaY) > 6) {
      this.cycleWeapon(e.deltaY > 0 ? 1 : -1);
    }
  }

  // --- PUBLIC API FOR REACT SHELL & TOUCH CONTROLS ---

  startNewGame(levelIndex = 0): void {
    gameAudio.unlock();
    this.score = 0;
    this.coins = 0;
    this.totalCoinsCollected = 0;
    this.rescues = 0;
    this.totalRescues = 0;
    this.enemiesDefeated = 0;
    this.loadLevel(levelIndex, true);
    gameAudio.startMusic();
  }

  loadLevel(levelIndex: number, resetArsenal: boolean): void {
    this.level = buildLevel(levelIndex);
    this.player = this.createFreshPlayer(this.level.spawnX, this.level.spawnY, resetArsenal);
    this.checkpointX = this.level.spawnX;
    this.checkpointY = this.level.spawnY;
    this.hasCheckpoint = false;
    this.bossArenaLocked = false;
    this.secretFound = false;
    this.projectiles = [];
    this.grenades = [];
    this.floatingTexts = [];
    this.particles.forEach((pt) => (pt.active = false));
    this.levelTime = 0;
    this.coins = 0;
    this.rescues = 0;
    this.camX = 0;
    this.camY = 0;
    this.shakeMag = 0;
    this.hitstopTimer = 0;
    this.bannerText = null;
    this.bannerTimer = 0;
    this.gameState = 'LEVEL_INTRO';
    this.introTimer = 2.0;
    gameAudio.setBiome(this.level.biome, false);
    this.emitHud();
  }

  nextLevel(): void {
    if (this.level.index + 1 < LEVEL_META.length) {
      this.loadLevel(this.level.index + 1, false);
    } else {
      this.returnToTitle();
    }
  }

  restartLevel(fromCheckpoint = false): void {
    if (fromCheckpoint && this.hasCheckpoint) {
      this.player.x = this.checkpointX;
      this.player.y = this.checkpointY;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.hp = this.player.maxHp;
      this.player.displayHp = this.player.maxHp;
      this.player.damageFlashTimer = 0;
      this.player.lives = 10;
      this.player.fuel = this.player.maxFuel;
      this.player.dead = false;
      this.player.invulnTimer = 1.6;
      this.player.activeZone = 'main';
      this.projectiles = [];
      this.grenades = [];
      if (this.level.boss.active && !this.level.boss.defeated) {
        this.level.boss.active = false;
        this.level.boss.hp = this.level.boss.maxHp;
        this.level.boss.phase = 1;
        this.bossArenaLocked = false;
        gameAudio.setBiome(this.level.biome, false);
      }
      this.gameState = 'PLAYING';
      this.emitHud();
    } else {
      this.loadLevel(this.level.index, false);
    }
  }

  pauseGame(): void {
    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.clearHeldInputs();
      gameAudio.pauseMusic();
      this.emitHud();
    }
  }

  resumeGame(): void {
    if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.lastTs = performance.now();
      gameAudio.resumeMusic();
      this.emitHud();
    }
  }

  returnToTitle(): void {
    this.gameState = 'TITLE';
    this.clearHeldInputs();
    gameAudio.stopMusic();
    this.level = buildLevel(0);
    this.camX = 0;
    this.camY = 0;
    this.emitHud();
  }

  toggleMute(): void {
    this.save.muted = !this.save.muted;
    gameAudio.setMuted(this.save.muted);
    writeSaveData(this.save);
    this.emitHud();
  }

  selectWeapon(weaponId: WeaponId): void {
    if (!this.player.unlockedWeapons.includes(weaponId)) return;
    const spec = WEAPONS[weaponId];
    if (spec.ammoMax !== -1 && this.player.ammo[weaponId] <= 0) return;
    if (this.player.weapon !== weaponId) {
      this.player.weapon = weaponId;
      gameAudio.playWeaponSwitch();
      this.emitHud();
    }
  }

  cycleWeapon(dir: 1 | -1 = 1): void {
    const usable = WEAPON_ORDER.filter(
      (id) =>
        this.player.unlockedWeapons.includes(id) &&
        (WEAPONS[id].ammoMax === -1 || this.player.ammo[id] > 0)
    );
    if (usable.length <= 1) return;
    const idx = usable.indexOf(this.player.weapon);
    const next = usable[(idx + dir + usable.length) % usable.length];
    this.player.weapon = next;
    gameAudio.playWeaponSwitch();
    this.emitHud();
  }

  setTouchControlsVisible(val: boolean | null): void {
    this.showTouchControlsOverride = val;
    this.emitHud();
  }

  cycleGraphicsQuality(): void {
    const order: GraphicsQuality[] = ['ultra', 'balanced', 'performance'];
    const idx = order.indexOf(this.graphicsQuality);
    this.graphicsQuality = order[(idx + 1) % order.length];
    setGraphicsQuality(this.graphicsQuality);
    this.save.graphicsQuality = this.graphicsQuality;
    writeSaveData(this.save);
    this.resize();
    this.emitHud();
  }

  // Touch input hooks (push left joystick UP to fly with jetpack!)
  setTouchMove(dx: number, dy: number): void {
    gameAudio.unlock();
    this.input.touchActive = true;
    this.input.mouseActive = false;
    this.input.left = dx < -0.22;
    this.input.right = dx > 0.22;
    this.input.down = dy > 0.55;
    this.input.jetpackHeld = dy < -0.45;
    if (!this.input.touchAimStickActive && (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2)) {
      this.input.touchAimDirX = dx;
      this.input.touchAimDirY = dy;
    }
  }

  /** Right-hand dual-joystick hook: aims in 360° and fires while active */
  setTouchAimShoot(dx: number, dy: number, active: boolean): void {
    gameAudio.unlock();
    this.input.touchActive = true;
    this.input.mouseActive = false;
    this.input.touchAimStickActive = active;
    this.input.shootHeld = active;
    if (active) {
      const mag = Math.hypot(dx, dy);
      if (mag > 0.12) {
        this.input.touchAimDirX = dx / mag;
        this.input.touchAimDirY = dy / mag;
      } else {
        this.input.touchAimDirX = this.player.facing;
        this.input.touchAimDirY = 0;
      }
    }
  }

  setTouchLeft(active: boolean): void {
    gameAudio.unlock();
    this.input.touchActive = true;
    this.input.mouseActive = false;
    this.input.left = active;
    if (active) {
      this.input.touchAimDirX = -1;
      this.input.touchAimDirY = 0;
    }
  }

  setTouchRight(active: boolean): void {
    gameAudio.unlock();
    this.input.touchActive = true;
    this.input.mouseActive = false;
    this.input.right = active;
    if (active) {
      this.input.touchAimDirX = 1;
      this.input.touchAimDirY = 0;
    }
  }

  setTouchDown(active: boolean): void {
    gameAudio.unlock();
    this.input.touchActive = true;
    this.input.down = active;
  }

  setTouchJump(active: boolean): void {
    gameAudio.unlock();
    this.input.touchActive = true;
    if (active && !this.input.jumpHeld) this.input.jumpJustPressed = true;
    this.input.jumpHeld = active;
  }

  setTouchShoot(active: boolean): void {
    gameAudio.unlock();
    this.input.touchActive = true;
    this.input.shootHeld = active;
  }

  setTouchJetpack(active: boolean): void {
    gameAudio.unlock();
    this.input.touchActive = true;
    this.input.jetpackHeld = active;
  }

  triggerTouchGrenade(): void {
    gameAudio.unlock();
    this.input.grenadeJustPressed = true;
  }

  triggerTouchSpecial(): void {
    gameAudio.unlock();
    this.input.specialJustPressed = true;
  }

  triggerTouchSwitchWeapon(): void {
    gameAudio.unlock();
    this.input.switchWeaponJustPressed = true;
  }

  dismissIntro(): void {
    if (this.gameState === 'LEVEL_INTRO') {
      this.gameState = 'PLAYING';
      this.emitHud();
    }
  }

  // --- MAIN LOOP ---

  private startLoop(): void {
    this.lastTs = performance.now();
    const frame = (ts: number) => {
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = clamp(rawDt, 0, 0.05);

      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(frame);
    };
    this.rafId = requestAnimationFrame(frame);
  }

  private update(dt: number): void {
    this.time += dt;

    if (this.gameState === 'TITLE') {
      this.camX = (this.time * 42) % 1800;
      return;
    }

    if (this.gameState === 'LEVEL_INTRO') {
      this.introTimer -= dt;
      if (this.introTimer <= 0) {
        this.gameState = 'PLAYING';
        this.emitHud();
      }
      return;
    }

    if (this.gameState === 'PAUSED' || this.gameState === 'GAME_OVER' || this.gameState === 'LEVEL_CLEAR' || this.gameState === 'VICTORY') {
      this.updateParticles(dt * 0.5);
      return;
    }

    // Brief hitstop freeze for crunchy impact juice
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCameraShake(dt);
      return;
    }

    this.levelTime += dt;
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    this.updatePlatforms(dt);
    this.updateBlocks(dt);
    this.updateSprings(dt);
    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateProjectiles(dt);
    this.updateGrenades(dt);
    this.updatePickups(dt);
    this.updatePrisoners(dt);
    this.updateCheckpoints(dt);
    this.updateParticles(dt);
    // Frame-rate independent skid-mark fade (keeps timing identical on 60/120/144/240 Hz!)
    for (let i = this.skidMarks.length - 1; i >= 0; i--) {
      this.skidMarks[i].life -= dt;
      if (this.skidMarks[i].life <= 0) {
        this.skidMarks.splice(i, 1);
      }
    }
    this.updateFloatingTexts(dt);
    this.updateCamera(dt);
    this.updateCameraShake(dt);

    // Clear edge-triggered inputs
    this.input.jumpJustPressed = false;
    this.input.grenadeJustPressed = false;
    this.input.specialJustPressed = false;
    this.input.switchWeaponJustPressed = false;
    this.input.selectWeaponIndex = null;

    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.065;
      this.emitHud();
    }
  }

  private getActivePlatforms(): Platform[] {
    return this.player.activeZone === 'bonus' ? this.level.bonusPlatforms : this.level.platforms;
  }

  private getActiveBlocks(): BonusBlock[] {
    return this.player.activeZone === 'bonus' ? this.level.bonusBlocks : this.level.blocks;
  }

  private getActiveProps(): DestructibleProp[] {
    return this.player.activeZone === 'bonus' ? this.level.bonusProps : this.level.props;
  }

  private getActivePickups(): Pickup[] {
    return this.player.activeZone === 'bonus' ? this.level.bonusPickups : this.level.pickups;
  }

  private updatePlatforms(dt: number): void {
    for (const p of this.level.platforms) {
      if (p.isMoving && p.originX !== undefined && p.originY !== undefined) {
        const oldX = p.x;
        const oldY = p.y;
        p.phase = (p.phase || 0) + dt * (p.moveSpeed || 1.4);
        p.x = p.originX + Math.sin(p.phase) * (p.moveDx || 0);
        p.y = p.originY + Math.sin(p.phase) * (p.moveDy || 0);
        p.vx = dt > 0 ? (p.x - oldX) / dt : 0;
        p.vy = dt > 0 ? (p.y - oldY) / dt : 0;
      }
      if (p.crumble) {
        if (p.broken) {
          p.respawnTimer = (p.respawnTimer || 0) - dt;
          if (p.respawnTimer <= 0) {
            p.broken = false;
            p.crumbleTimer = 0;
          }
        } else if (p.crumbleTimer && p.crumbleTimer > 0) {
          p.crumbleTimer -= dt;
          if (p.crumbleTimer <= 0) {
            p.broken = true;
            p.respawnTimer = 3.2;
            this.spawnDebris(p.x + p.w / 2, p.y + p.h / 2, '#92400e', 10);
          }
        }
      }
    }
  }

  private updateBlocks(dt: number): void {
    const blocks = [...this.level.blocks, ...this.level.bonusBlocks];
    for (const b of blocks) {
      if (b.bumpOffset !== 0 || b.bumpVel !== 0) {
        b.bumpOffset += b.bumpVel * dt;
        b.bumpVel += 1200 * dt;
        if (b.bumpOffset >= 0) {
          b.bumpOffset = 0;
          b.bumpVel = 0;
        }
      }
    }
  }

  private updateSprings(dt: number): void {
    for (const s of this.level.springs) {
      if (s.compress > 0) s.compress = Math.max(0, s.compress - dt * 4);
    }
    for (const prop of this.level.props) {
      if (prop.hitFlash > 0) prop.hitFlash = Math.max(0, prop.hitFlash - dt);
    }
    for (const prop of this.level.bonusProps) {
      if (prop.hitFlash > 0) prop.hitFlash = Math.max(0, prop.hitFlash - dt);
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;

    if (p.pipeCooldown > 0) p.pipeCooldown -= dt;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.hurtTimer > 0) p.hurtTimer -= dt;
    if (p.damageFlashTimer > 0) p.damageFlashTimer = Math.max(0, p.damageFlashTimer - dt);
    if (p.shieldTimer > 0) p.shieldTimer -= dt;
    if (p.powerBoostTimer > 0) p.powerBoostTimer -= dt;
    if (p.fireCooldown > 0) p.fireCooldown -= dt;
    if (p.grenadeCooldown > 0) p.grenadeCooldown -= dt;
    if (p.specialCooldown > 0) p.specialCooldown = Math.max(0, p.specialCooldown - dt);
    if (p.throwAnimTimer > 0) p.throwAnimTimer -= dt;
    if (p.specialAnimTimer > 0) p.specialAnimTimer = Math.max(0, p.specialAnimTimer - dt);
    if (p.recoilOffset > 0) p.recoilOffset = Math.max(0, p.recoilOffset - dt * 36);
    for (const wId of WEAPON_ORDER) {
      if (p.cooldowns[wId] > 0) {
        p.cooldowns[wId] = Math.max(0, p.cooldowns[wId] - dt);
      }
    }
    // Smooth trailing HP bar drain animation
    if (p.displayHp > p.hp) {
      p.displayHp = Math.max(p.hp, p.displayHp - Math.max(240, (p.displayHp - p.hp) * 4.5) * dt);
    } else {
      p.displayHp = p.hp;
    }

    // Squash & stretch recovery
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

    // Handle active pipe warp transition with smooth slide animation & iris fade wipe
    if (p.pipeWarpTimer > 0 && p.pipeWarpTarget) {
      p.pipeWarpTimer -= dt;
      p.y += (p.pipeWarpDir === 'down' ? 1 : -1) * 125 * dt;
      this.pipeFadeProgress = Math.min(1, this.pipeFadeProgress + dt * 3.1);
      if (Math.random() < 0.5) {
        this.spawnParticle({
          x: p.x + p.w * 0.5 + (Math.random() - 0.5) * 20,
          y: p.y + p.h * 0.5,
          vx: (Math.random() - 0.5) * 70,
          vy: (p.pipeWarpDir === 'down' ? -1 : 1) * (40 + Math.random() * 60),
          size: 4 + Math.random() * 4,
          endSize: 0.5,
          life: 0.28 + Math.random() * 0.16,
          color: Math.random() > 0.4 ? '#4ade80' : '#fef08a',
          gravity: 0,
          drag: 0.94,
          kind: 'circle',
        });
      }
      gameAudio.setJetpackActive(false);
      if (p.pipeWarpTimer <= 0) {
        const target = p.pipeWarpTarget;
        p.x = target.x;
        p.y = target.y;
        p.vx = 0;
        p.vy = -210; // Crisp pop-out jump animation from the destination pipe
        p.squashX = 0.84;
        p.squashY = 1.22;
        p.activeZone = target.zone;
        p.pipeWarpTarget = null;
        p.pipeCooldown = 0.75;
        p.invulnTimer = 0.9;
        this.spawnSparks(p.x + p.w / 2, p.y + p.h / 2, target.zone === 'bonus' ? '#facc15' : '#4ade80', 14);
        if (target.zone === 'bonus') {
          this.secretFound = true;
          this.showBanner('SECRET TREASURE ROOM!');
          this.addFloatingText(p.x + p.w / 2, p.y - 24, 'SECRET!', '#fef08a', 1.35);
          this.score += 500;
        }
        // Snap camera cleanly onto player inside destination room (zero jitter!)
        if (target.zone === 'bonus') {
          this.camX = clamp(p.x + p.w * 0.5 - this.viewW * 0.5, 180, Math.max(180, 1240 - this.viewW));
          this.camY = clamp(
            p.y + p.h * 0.5 - this.viewH * 0.58,
            this.level.bonusOffsetY - 40,
            this.level.bonusOffsetY + Math.max(0, VIRTUAL_HEIGHT - this.viewH)
          );
        } else {
          this.camX = clamp(p.x + p.w * 0.5 - this.viewW * 0.42, 0, Math.max(0, this.level.width - this.viewW));
          this.camY = clamp(p.y + p.h * 0.5 - this.viewH * 0.64, -140, Math.max(0, VIRTUAL_HEIGHT - this.viewH));
        }
        this.emitHud();
      }
      return;
    } else if (this.pipeFadeProgress > 0) {
      // Smooth iris-open reveal after popping out of the underground/surface pipe
      this.pipeFadeProgress = Math.max(0, this.pipeFadeProgress - dt * 2.8);
    }

    // Handle dead / respawn state
    if (p.dead) {
      gameAudio.setJetpackActive(false);
      p.respawnTimer -= dt;
      if (p.respawnTimer <= 0) {
        if (p.lives > 0) {
          // Clean player reset on respawn: full HP, fuel, max 30 bombs, cleared cooldowns & buffs
          p.dead = false;
          p.hp = p.maxHp;
          p.displayHp = p.maxHp;
          p.damageFlashTimer = 0;
          p.fuel = p.maxFuel;
          p.grenades = STARTING_GRENADES;
          p.fireCooldown = 0;
          p.specialCooldown = 0;
          p.cooldowns = {
            pistol: 0,
            machine_gun: 0,
            shotgun: 0,
            laser: 0,
            rocket: 0,
            plasma_blast: 0,
            fireball: 0,
            missile: 0,
            ultimate: 0,
          };
          p.shieldTimer = 0;
          p.powerBoostTimer = 0;
          p.x = this.checkpointX;
          p.y = this.checkpointY;
          p.vx = 0;
          p.vy = 0;
          p.activeZone = 'main';
          p.invulnTimer = 2.2;
          this.camY = 0;
          this.spawnExplosion(p.x + p.w / 2, p.y + p.h / 2, 42, '#38bdf8', false);
          this.emitHud();
        } else {
          this.gameState = 'GAME_OVER';
          this.persistHighScore();
          gameAudio.playGameOver();
          this.emitHud();
        }
      }
      return;
    }

    // Weapon switching
    if (this.input.switchWeaponJustPressed) {
      this.cycleWeapon(1);
    }
    if (this.input.selectWeaponIndex !== null) {
      const targetId = WEAPON_ORDER[this.input.selectWeaponIndex];
      if (targetId) this.selectWeapon(targetId);
    }

    // Horizontal movement
    let moveDir = 0;
    if (this.input.left) moveDir -= 1;
    if (this.input.right) moveDir += 1;

    const accel = p.grounded
      ? p.onIce
        ? PLAYER_ICE_ACCEL
        : PLAYER_GROUND_ACCEL
      : PLAYER_AIR_ACCEL;
    const targetVx = moveDir * PLAYER_MOVE_SPEED;
    if (p.vx < targetVx) {
      p.vx = Math.min(targetVx, p.vx + accel * dt);
    } else if (p.vx > targetVx) {
      p.vx = Math.max(targetVx, p.vx - accel * dt);
    }
    if (moveDir !== 0 && p.grounded) {
      p.runCycle += dt * (Math.abs(p.vx) / PLAYER_MOVE_SPEED);
    }

    // Coyote time & jump buffer
    if (p.grounded) {
      p.coyoteTimer = PLAYER_COYOTE_TIME;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }
    if (this.input.jumpJustPressed) {
      p.jumpBufferTimer = PLAYER_JUMP_BUFFER;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    // Execute Jump
    if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
      p.vy = PLAYER_JUMP_VELOCITY;
      p.grounded = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.squashX = 0.78;
      p.squashY = 1.24;
      gameAudio.playJump();
      this.spawnDust(p.x + p.w / 2, p.y + p.h, 6);
    }

    // Variable jump height cut
    if (!this.input.jumpHeld && p.vy < -240 && !p.jetpacking) {
      p.vy += 1200 * dt;
    }

    // Jetpack flight!
    if (this.input.jetpackHeld && p.fuel > 0 && !p.jetpackOverheat) {
      p.jetpacking = true;
      p.grounded = false;
      p.vy -= JETPACK_THRUST * dt;
      if (p.vy < JETPACK_MAX_UP_SPEED) p.vy = JETPACK_MAX_UP_SPEED;
      p.fuel = Math.max(0, p.fuel - JETPACK_BURN_RATE * dt);
      if (p.fuel <= 0.1) {
        p.jetpackOverheat = true;
      }
      // Exhaust flame/smoke particles
      if (Math.random() < 0.85) {
        this.spawnParticle({
          x: p.x + p.w / 2 - p.facing * 14,
          y: p.y + p.h - 10,
          vx: -p.vx * 0.2 + (Math.random() - 0.5) * 60,
          vy: 140 + Math.random() * 120,
          size: 7 + Math.random() * 4,
          endSize: 1,
          life: 0.22 + Math.random() * 0.12,
          color: Math.random() < 0.45 ? '#fef08a' : '#f97316',
          gravity: -120,
          drag: 0.96,
          kind: 'circle',
        });
      }
      gameAudio.setJetpackActive(true);
    } else {
      p.jetpacking = false;
      gameAudio.setJetpackActive(false);
      const rate = p.grounded ? JETPACK_RECHARGE_GROUND : JETPACK_RECHARGE_AIR;
      p.fuel = Math.min(p.maxFuel, p.fuel + rate * dt);
      if (p.jetpackOverheat && p.fuel >= 28) {
        p.jetpackOverheat = false;
      }
    }

    // Apply gravity
    p.vy = Math.min(MAX_FALL_SPEED, p.vy + GRAVITY * dt);

    // Carry player on moving platform
    if (p.grounded && p.standPlatformId) {
      const mp = this.getActivePlatforms().find((pl) => pl.id === p.standPlatformId);
      if (mp && mp.isMoving) {
        p.x += (mp.vx || 0) * dt;
      }
    }

    // Horizontal move + solid collisions
    p.x += p.vx * dt;
    const minX = p.activeZone === 'bonus' ? 240 : this.bossArenaLocked ? this.level.boss.arenaLeft : 0;
    const maxX =
      p.activeZone === 'bonus'
        ? 1160 - p.w
        : this.bossArenaLocked
        ? this.level.boss.arenaRight - p.w
        : this.level.width - p.w;
    if (p.x < minX) {
      p.x = minX;
      p.vx = 0;
    } else if (p.x > maxX) {
      p.x = maxX;
      p.vx = 0;
    }

    const activePlatforms = this.getActivePlatforms();
    const activeBlocks = this.getActiveBlocks();

    for (const pl of activePlatforms) {
      if (pl.broken || pl.oneWay) continue;
      if (rectsOverlap(p, pl)) {
        if (p.vx > 0) p.x = pl.x - p.w;
        else if (p.vx < 0) p.x = pl.x + pl.w;
        p.vx = 0;
      }
    }
    for (const b of activeBlocks) {
      if (b.broken) continue;
      if (rectsOverlap(p, b)) {
        if (p.vx > 0) p.x = b.x - p.w;
        else if (p.vx < 0) p.x = b.x + b.w;
        p.vx = 0;
      }
    }
    if (p.activeZone === 'main') {
      for (const pipe of this.level.pipes) {
        if (pipe.isBonusExit) continue;
        if (rectsOverlap(p, pipe)) {
          if (p.y + p.h > pipe.y + 8) {
            if (p.vx > 0) p.x = pipe.x - p.w;
            else if (p.vx < 0) p.x = pipe.x + pipe.w;
            p.vx = 0;
          }
        }
      }
    }

    // Vertical move + collisions
    const wasGrounded = p.grounded;
    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.grounded = false;
    p.onIce = false;
    p.standPlatformId = null;

    for (const pl of activePlatforms) {
      if (pl.broken) continue;
      if (!rectsOverlap(p, pl)) continue;

      if (pl.oneWay) {
        if (p.vy >= 0 && prevBottom <= pl.y + 14) {
          p.y = pl.y - p.h;
          p.vy = 0;
          p.grounded = true;
          p.onIce = pl.style === 'ice';
          p.standPlatformId = pl.id;
          if (pl.crumble && (!pl.crumbleTimer || pl.crumbleTimer <= 0)) {
            pl.crumbleTimer = 0.72;
          }
        }
      } else {
        if (p.vy >= 0 && prevBottom <= pl.y + 22) {
          p.y = pl.y - p.h;
          p.vy = 0;
          p.grounded = true;
          p.onIce = pl.style === 'ice';
          p.standPlatformId = pl.id;
        } else if (p.vy < 0 && p.y >= pl.y + pl.h - 24) {
          p.y = pl.y + pl.h;
          p.vy = 0;
        }
      }
    }

    // Bonus / brick blocks vertical collision & Mario head-bump!
    for (const b of activeBlocks) {
      if (b.broken || !rectsOverlap(p, b)) continue;
      if (p.vy >= 0 && prevBottom <= b.y + 18) {
        p.y = b.y - p.h;
        p.vy = 0;
        p.grounded = true;
      } else if (p.vy < 0 && p.y >= b.y + b.h - 22) {
        p.y = b.y + b.h;
        p.vy = 40;
        this.bumpBlock(b);
      }
    }

    // Pipe landing + Warp entry + mobile prompt detection
    p.nearPipePrompt = false;
    for (const pipe of this.level.pipes) {
      const inSameZone =
        (p.activeZone === 'bonus' && pipe.isBonusExit) ||
        (p.activeZone === 'main' && !pipe.isBonusExit);
      if (!inSameZone) continue;

      if (rectsOverlap(p, pipe) && p.vy >= 0 && prevBottom <= pipe.y + 18) {
        p.y = pipe.y - p.h;
        p.vy = 0;
        p.grounded = true;
        if (pipe.isBonusEntrance || pipe.isBonusExit) {
          const cx = pipe.x + pipe.w / 2;
          if (Math.abs(p.x + p.w / 2 - cx) < 38) {
            p.nearPipePrompt = true;
            // Warp if standing on entrance/exit and holding Down!
            if (this.input.down && p.pipeCooldown <= 0) {
              p.pipeWarpTimer = 0.42;
              p.pipeWarpDir = 'down';
              p.pipeWarpTarget = {
                x: pipe.targetX,
                y: pipe.targetY,
                zone: pipe.targetZone || 'main',
              };
              gameAudio.playPipe();
              this.clearHeldInputs();
              return;
            }
          }
        }
      }
    }

    // Landing juice
    if (!wasGrounded && p.grounded) {
      p.squashX = 1.2;
      p.squashY = 0.82;
      gameAudio.playLand();
      this.spawnDust(p.x + p.w / 2, p.y + p.h, 7);
    }

    // Bounce springs
    if (p.activeZone === 'main') {
      for (const s of this.level.springs) {
        if (rectsOverlap(p, s) && p.vy >= -40) {
          p.vy = s.power;
          p.grounded = false;
          s.compress = 1;
          p.squashX = 0.72;
          p.squashY = 1.32;
          gameAudio.playSpring();
          this.spawnDust(s.x + s.w / 2, s.y, 8);
        }
      }

      // Hazards
      for (const hz of this.level.hazards) {
        if (rectsOverlap(p, hz)) {
          if (hz.kind === 'pit') {
            this.killPlayer();
            return;
          } else {
            this.damagePlayer(hz.damage, p.x + p.w / 2 < hz.x + hz.w / 2 ? -1 : 1);
            p.vy = -440;
          }
        }
      }

      // Fall below level
      if (p.y > this.level.floorY + 260) {
        this.killPlayer();
        return;
      }

      // Treasure chests touch-open
      for (const prop of this.level.props) {
        if (prop.kind === 'chest' && !prop.opened && rectsOverlap(p, prop)) {
          this.openChest(prop);
        }
      }
    } else {
      for (const prop of this.level.bonusProps) {
        if (prop.kind === 'chest' && !prop.opened && rectsOverlap(p, prop)) {
          this.openChest(prop);
        }
      }
    }

    // Update dynamic aim angle (mouse 360° or touch/facing)
    const pivotX = p.x + p.w / 2;
    const pivotY = p.y + 22;
    if (this.input.mouseActive && !this.input.touchActive) {
      const worldMx = this.input.mouseX + this.camX;
      const worldMy = this.input.mouseY + this.camY;
      p.aimAngle = Math.atan2(worldMy - pivotY, worldMx - pivotX);
      p.facing = Math.cos(p.aimAngle) >= -0.05 ? 1 : -1;
    } else if (this.input.touchActive) {
      if (this.input.touchAimStickActive) {
        p.aimAngle = Math.atan2(this.input.touchAimDirY, this.input.touchAimDirX);
        p.facing = Math.cos(p.aimAngle) >= -0.05 ? 1 : -1;
      } else {
        const autoTarget = this.findNearestEnemy(pivotX, pivotY, 620);
        if (autoTarget) {
          p.aimAngle = Math.atan2(autoTarget.y - pivotY, autoTarget.x - pivotX);
          p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;
        } else {
          if (moveDir !== 0) p.facing = moveDir > 0 ? 1 : -1;
          p.aimAngle = p.facing === 1 ? 0 : Math.PI;
        }
      }
    } else {
      if (moveDir !== 0) p.facing = moveDir > 0 ? 1 : -1;
      p.aimAngle = p.facing === 1 ? 0 : Math.PI;
    }

    // Special Ultimate Power Attack (dedicated E / U / Mobile button)
    if (this.input.specialJustPressed) {
      if (p.specialCooldown <= 0) {
        this.fireSpecialUltimate();
      } else {
        this.addFloatingText(p.x + p.w / 2, p.y - 16, `${p.specialCooldown.toFixed(1)}s`, '#facc15', 0.9);
      }
    }

    // Shooting
    if (this.input.shootHeld && p.fireCooldown <= 0) {
      this.firePlayerWeapon();
    }

    // Throwing grenade
    if (this.input.grenadeJustPressed && p.grenadeCooldown <= 0 && p.grenades > 0) {
      this.throwGrenade();
    }

    // Trailing bandana physics
    if (p.bandanaPoints.length > 0) {
      p.bandanaPoints[0].x = p.x + p.w / 2 - p.facing * 9;
      p.bandanaPoints[0].y = p.y + 6;
      for (let i = 1; i < p.bandanaPoints.length; i++) {
        const prev = p.bandanaPoints[i - 1];
        const curr = p.bandanaPoints[i];
        curr.x -= p.facing * 85 * dt;
        curr.y += Math.sin(this.time * 16 + i * 1.1) * 42 * dt;
        const dx = curr.x - prev.x;
        const dy = curr.y - prev.y;
        const dist = Math.hypot(dx, dy) || 1;
        const segLen = 6.5;
        if (dist > segLen) {
          curr.x = prev.x + (dx / dist) * segLen;
          curr.y = prev.y + (dy / dist) * segLen;
        }
      }
    }

    // Boss trigger
    if (
      p.activeZone === 'main' &&
      !this.level.boss.active &&
      !this.level.boss.defeated &&
      p.x >= this.level.bossTriggerX
    ) {
      this.level.boss.active = true;
      this.bossArenaLocked = true;
      this.showBanner(`BOSS: ${this.level.boss.name}`);
      gameAudio.setBiome(this.level.biome, true);
      gameAudio.playBossWarning();
      this.addShake(10);
      this.emitHud();
    }
  }

  private findNearestEnemy(x: number, y: number, maxRange: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestD = maxRange;
    if (this.player.activeZone === 'main') {
      for (const e of this.level.enemies) {
        const d = Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y);
        if (d < bestD) {
          bestD = d;
          best = { x: e.x + e.w / 2, y: e.y + e.h / 2 };
        }
      }
      if (this.level.boss.active && !this.level.boss.defeated) {
        const bx = this.level.boss.x + this.level.boss.w / 2;
        const by = this.level.boss.y + this.level.boss.h / 2;
        const d = Math.hypot(bx - x, by - y);
        if (d < bestD + 160) {
          best = { x: bx, y: by };
        }
      }
    }
    return best;
  }

  private firePlayerWeapon(): void {
    const p = this.player;

    // Ultimate weapon triggers the radial Hyper Nova attack
    if (p.weapon === 'ultimate') {
      if (p.specialCooldown <= 0) {
        this.fireSpecialUltimate();
      }
      return;
    }

    let spec = WEAPONS[p.weapon];

    // Respect per-attack cooldown (plasma_blast, fireball, missile)
    if (p.cooldowns[p.weapon] > 0) {
      return;
    }

    // Auto-fallback to pistol if ammo-based weapon runs empty
    if (spec.ammoMax !== -1 && p.ammo[p.weapon] <= 0) {
      p.weapon = 'pistol';
      spec = WEAPONS.pistol;
      gameAudio.playWeaponSwitch();
      this.emitHud();
    }

    if (spec.ammoMax !== -1) {
      p.ammo[p.weapon] = Math.max(0, p.ammo[p.weapon] - 1);
    }

    if (spec.cooldown && spec.cooldown > 0) {
      p.cooldowns[p.weapon] = spec.cooldown;
    }

    const boostMult = p.powerBoostTimer > 0 ? 1.55 : 1;
    p.fireCooldown = 1 / spec.fireRate;
    p.recoilOffset = spec.recoil;

    const pivotX = p.x + p.w / 2 + Math.cos(p.aimAngle) * 28;
    const pivotY = p.y + 22 + Math.sin(p.aimAngle) * 28;

    const projKind: Projectile['kind'] =
      p.weapon === 'laser'
        ? 'laser'
        : p.weapon === 'rocket'
        ? 'rocket'
        : p.weapon === 'shotgun'
        ? 'pellet'
        : p.weapon === 'plasma_blast'
        ? 'plasma_orb'
        : p.weapon === 'fireball'
        ? 'fireball'
        : p.weapon === 'missile'
        ? 'missile'
        : 'bullet';

    for (let i = 0; i < spec.pellets; i++) {
      const spreadAngle =
        p.aimAngle +
        (spec.pellets > 1
          ? (i / (spec.pellets - 1) - 0.5) * spec.spread
          : (Math.random() - 0.5) * spec.spread);
      this.projectiles.push({
        id: this.nextProjId++,
        fromPlayer: true,
        kind: projKind,
        x: pivotX,
        y: pivotY,
        prevX: pivotX,
        prevY: pivotY,
        vx: Math.cos(spreadAngle) * spec.speed,
        vy: Math.sin(spreadAngle) * spec.speed,
        radius: spec.radius,
        damage: Math.round(spec.damage * boostMult),
        color: p.powerBoostTimer > 0 ? '#fde047' : spec.color,
        accent: spec.accent,
        life: spec.lifetime,
        maxLife: spec.lifetime,
        gravity: 0,
        piercing: spec.piercing,
        homing: spec.homing,
        explosiveRadius: spec.explosiveRadius,
        hitIds: spec.piercing ? new Set<string>() : undefined,
      });
    }

    // Muzzle flash burst
    this.spawnParticle({
      x: pivotX,
      y: pivotY,
      vx: Math.cos(p.aimAngle) * 60,
      vy: Math.sin(p.aimAngle) * 60,
      size:
        p.weapon === 'shotgun' ||
        p.weapon === 'rocket' ||
        p.weapon === 'plasma_blast' ||
        p.weapon === 'fireball'
          ? 20
          : 11,
      endSize: 2,
      life: 0.1,
      color: spec.muzzleColor,
      gravity: 0,
      drag: 0.9,
      kind: 'circle',
    });

    // Brass shell casing for ballistic guns
    if (p.weapon === 'pistol' || p.weapon === 'machine_gun' || p.weapon === 'shotgun') {
      this.spawnParticle({
        x: p.x + p.w / 2,
        y: p.y + 18,
        vx: -p.facing * (70 + Math.random() * 60),
        vy: -130 - Math.random() * 60,
        size: 5,
        endSize: 5,
        life: 0.55,
        color: '#facc15',
        gravity: 680,
        drag: 0.99,
        kind: 'casing',
        rotSpeed: 12,
      });
    }

    if (p.weapon === 'shotgun' || p.weapon === 'rocket' || p.weapon === 'plasma_blast' || p.weapon === 'missile') {
      if (p.weapon === 'shotgun' || p.weapon === 'plasma_blast') {
        this.addShake(4);
      }
    }
    gameAudio.playShoot(p.weapon);

    if (spec.ammoMax !== -1 && p.ammo[p.weapon] === 0) {
      p.weapon = 'pistol';
      this.addFloatingText(p.x + p.w / 2, p.y - 16, 'GUN READY', '#cbd5e1', 0.95);
    }
  }

  private fireSpecialUltimate(): void {
    const p = this.player;
    const spec = WEAPONS.ultimate;
    p.specialCooldown = SPECIAL_ULTIMATE_COOLDOWN;
    p.cooldowns.ultimate = SPECIAL_ULTIMATE_COOLDOWN;
    p.specialAnimTimer = 0.55;
    p.fireCooldown = 0.35;
    p.recoilOffset = spec.recoil;

    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const boostMult = p.powerBoostTimer > 0 ? 1.45 : 1;

    // Massive golden shockwave + screen shake + brief heroic hitstop
    this.spawnExplosion(cx, cy, 180, '#facc15', true);
    this.spawnParticle({
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      size: 20,
      endSize: 320,
      life: 0.45,
      color: '#fef08a',
      gravity: 0,
      drag: 1,
      kind: 'ring',
    });
      this.addShake(14);
      // Smooth continuous combat without jarring freeze-frames
    this.showBanner('HYPER NOVA!');
    this.addFloatingText(cx, p.y - 30, 'ULTIMATE!', '#fde047', 1.6);

    // 8 radial piercing hyper-beams
    const rays = spec.pellets;
    for (let i = 0; i < rays; i++) {
      const ang = (i / rays) * Math.PI * 2;
      this.projectiles.push({
        id: this.nextProjId++,
        fromPlayer: true,
        kind: 'ultimate_wave',
        x: cx + Math.cos(ang) * 24,
        y: cy + Math.sin(ang) * 24,
        prevX: cx,
        prevY: cy,
        vx: Math.cos(ang) * spec.speed,
        vy: Math.sin(ang) * spec.speed,
        radius: spec.radius,
        damage: Math.round(spec.damage * boostMult),
        color: '#facc15',
        accent: '#ffffff',
        life: spec.lifetime,
        maxLife: spec.lifetime,
        gravity: 0,
        piercing: true,
        explosiveRadius: spec.explosiveRadius,
        hitIds: new Set<string>(),
      });
    }

    // Immediate radial blast damage to nearby enemies & boss
    if (p.activeZone === 'main') {
      for (let ei = this.level.enemies.length - 1; ei >= 0; ei--) {
        const e = this.level.enemies[ei];
        if (Math.hypot(e.x + e.w / 2 - cx, e.y + e.h / 2 - cy) < 260) {
          this.damageEnemy(e, Math.round(spec.damage * boostMult), ei);
        }
      }
      const b = this.level.boss;
      if (b.active && !b.defeated && Math.hypot(b.x + b.w / 2 - cx, b.y + b.h / 2 - cy) < 300) {
        this.damageBoss(Math.round(spec.damage * 1.1 * boostMult));
      }
    }

    gameAudio.playShoot('ultimate');
    this.emitHud();
  }

  private throwGrenade(): void {
    const p = this.player;
    p.grenades--;
    p.grenadeCooldown = 0.45;
    p.throwAnimTimer = 0.24;
    const speed = 520;
    const cosA = Math.cos(p.aimAngle);
    const sinA = Math.sin(p.aimAngle);
    const dirX = Math.abs(cosA) < 0.15 ? p.facing * 0.55 : cosA;
    const vx = dirX * speed + p.vx * 0.25;
    const vy = Math.min(-280, sinA * speed - 180);
    this.grenades.push({
      id: this.nextGrenadeId++,
      fromPlayer: true,
      x: p.x + p.w / 2 + p.facing * 12,
      y: p.y + 16,
      vx,
      vy,
      radius: 8,
      fuse: 1.55,
      maxFuse: 1.55,
      rotation: 0,
      bounces: 0,
      damage: 210,
      blastRadius: 152,
    });
    gameAudio.playGrenadeThrow();
    this.emitHud();
  }

  private bumpBlock(b: BonusBlock): void {
    b.bumpVel = -220;
    b.bumpOffset = -2;
    gameAudio.playBlockBump();

    if (b.kind === 'brick') {
      b.broken = true;
      this.score += 50;
      this.spawnDebris(b.x + b.w / 2, b.y + b.h / 2, '#d97706', 8);
      return;
    }

    if (b.used) return;
    b.hitsLeft--;
    if (b.hitsLeft <= 0) b.used = true;

    const sx = b.x + b.w / 2;
    const sy = b.y - 16;
    const targetArr = this.getActivePickups();
    const reward: BlockReward = b.reward || 'coin';

    if (reward === 'coin' || reward === 'multi_coin') {
      this.coins++;
      this.totalCoinsCollected++;
      this.score += 100;
      gameAudio.playCoin();
      this.addFloatingText(sx, sy, '+100', '#fef08a', 1);
      this.spawnParticle({
        x: sx,
        y: b.y - 10,
        vx: 0,
        vy: -240,
        size: 10,
        endSize: 6,
        life: 0.42,
        color: '#facc15',
        gravity: 560,
        drag: 1,
        kind: 'circle',
      });
    } else if (reward === 'medkit') {
      targetArr.push(this.createRuntimePickup('medkit', sx, sy, undefined, MEDKIT_HEAL_AMOUNT));
    } else if (reward === 'extra_life') {
      targetArr.push(this.createRuntimePickup('extra_life', sx, sy));
    } else if (reward === 'shield') {
      targetArr.push(this.createRuntimePickup('shield', sx, sy));
    } else if (reward === 'grenade_pack') {
      targetArr.push(this.createRuntimePickup('grenade', sx, sy, undefined, 3));
    } else if (reward === 'power_boost') {
      this.player.powerBoostTimer = 10;
      this.addFloatingText(sx, sy - 8, 'OVERDRIVE!', '#fde047', 1.25);
      gameAudio.playPowerup();
    } else if (reward === 'weapon_random') {
      const pool: WeaponId[] = ['shotgun', 'laser', 'rocket', 'machine_gun'];
      const wId = pool[Math.floor(Math.random() * pool.length)];
      targetArr.push(this.createRuntimePickup('weapon', sx, sy, wId));
    }
  }

  private openChest(prop: DestructibleProp): void {
    prop.opened = true;
    const sx = prop.x + prop.w / 2;
    const sy = prop.y;
    const arr = this.getActivePickups();
    gameAudio.playExtraLife();
    this.score += 600;
    this.addFloatingText(sx, sy - 26, 'TREASURE! +600', '#fef08a', 1.3);
    this.spawnExplosion(sx, sy, 48, '#facc15', false);
    for (let i = 0; i < 6; i++) {
      const pk = this.createRuntimePickup('coin', sx, sy - 10);
      pk.vx = (i - 2.5) * 65;
      pk.vy = -260 - Math.random() * 120;
      pk.grounded = false;
      arr.push(pk);
    }
    if (prop.weaponDrop) {
      const wpk = this.createRuntimePickup('weapon', sx, sy - 16, prop.weaponDrop);
      wpk.vy = -260;
      wpk.grounded = false;
      arr.push(wpk);
    }
  }

  private createRuntimePickup(
    kind: Pickup['kind'],
    x: number,
    y: number,
    weaponId?: WeaponId,
    value = 1
  ): Pickup {
    return {
      id: this.nextRuntimePickupId++,
      kind,
      weaponId,
      x,
      y,
      vx: 0,
      vy: -200,
      radius: kind === 'coin' ? 11 : 13,
      value,
      bobPhase: Math.random() * Math.PI * 2,
      life: 25,
      grounded: false,
    };
  }

  private updateEnemies(dt: number): void {
    if (this.player.activeZone !== 'main') return;
    const p = this.player;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;

    for (let i = this.level.enemies.length - 1; i >= 0; i--) {
      const e = this.level.enemies[i];
      e.animTime += dt;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;

      const ex = e.x + e.w / 2;
      const ey = e.y + e.h / 2;
      const dx = px - ex;
      const dy = py - ey;
      const dist = Math.hypot(dx, dy);

      // Update enemy AI only near viewport for crisp performance
      if (dist > 980) continue;

      if (e.kind === 'drone') {
        // Hover & swoop combat
        const targetX = dist < e.aggroRange ? px + Math.sin(this.time * 1.4 + e.id) * 140 : e.patrolMinX + ((Math.sin(e.animTime) + 1) / 2) * (e.patrolMaxX - e.patrolMinX);
        const targetY = dist < e.aggroRange ? Math.min(py - 90, e.originY + Math.sin(this.time * 2.5 + e.id) * 45) : e.originY + Math.sin(this.time * 2 + e.id) * 28;
        e.vx = clamp((targetX - ex) * 1.8, -145, 145);
        e.vy = clamp((targetY - ey) * 2.0, -110, 110);
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.facing = dx >= 0 ? 1 : -1;

        if (dist < e.aggroRange && e.attackCooldown <= 0 && !p.dead) {
          if (e.state === 'patrol') {
            e.state = 'windup';
            e.stateTimer = 0.45;
          } else if (e.state === 'windup') {
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              const ang = Math.atan2(dy, dx);
              const shotDmg = Math.max(55, Math.round(e.damageValue * 0.78));
              this.spawnEnemyProjectile(ex, ey, ang, 385, shotDmg, 'enemy_bullet', '#f87171');
              e.state = 'patrol';
              e.attackCooldown = 1.8;
            }
          }
        }
      } else {
        // Ground enemies: soldier, heavy_trooper, flame_bot, alien, robot, tank
        if (dist < e.aggroRange && !p.dead) {
          e.facing = dx >= 0 ? 1 : -1;
          if (e.kind === 'alien') {
            // Hopping chasing alien
            e.vx = e.facing * 108;
            if (e.grounded && e.attackCooldown <= 0) {
              e.vy = -440;
              e.grounded = false;
              e.attackCooldown = 1.55;
            }
          } else if (e.state === 'patrol') {
            const patrolSpeed =
              e.kind === 'tank'
                ? 44
                : e.kind === 'robot' || e.kind === 'heavy_trooper'
                ? 58
                : e.kind === 'flame_bot'
                ? 64
                : 76;
            e.vx = Math.abs(dx) > (e.kind === 'tank' ? 280 : 190) ? e.facing * patrolSpeed : 0;
            if (e.attackCooldown <= 0) {
              e.state = 'windup';
              e.stateTimer =
                e.kind === 'tank' ? 0.62 : e.kind === 'heavy_trooper' ? 0.5 : e.kind === 'robot' ? 0.45 : 0.38;
              e.vx = 0;
            }
          } else if (e.state === 'windup') {
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              const ang = Math.atan2(dy, dx);
              const shotDmg = Math.max(55, Math.round(e.damageValue * 0.85));
              if (e.kind === 'soldier') {
                // Enemy soldier actively tracks & shoots directly at player
                this.spawnEnemyProjectile(ex + e.facing * 18, ey - 2, ang, 430, shotDmg, 'enemy_bullet', '#fbbf24');
                e.attackCooldown = 1.75;
              } else if (e.kind === 'heavy_trooper') {
                // 3-round fan burst aimed at player
                for (let k = -1; k <= 1; k++) {
                  this.spawnEnemyProjectile(ex + e.facing * 22, ey - 4, ang + k * 0.14, 440, shotDmg, 'enemy_bullet', '#fb923c');
                }
                e.attackCooldown = 2.05;
              } else if (e.kind === 'flame_bot') {
                // Twin scorching fireballs aimed at player
                this.spawnEnemyProjectile(ex + e.facing * 22, ey - 4, ang - 0.11, 390, shotDmg, 'fireball', '#fb923c');
                this.spawnEnemyProjectile(ex + e.facing * 22, ey - 4, ang + 0.11, 390, shotDmg, 'fireball', '#facc15');
                e.attackCooldown = 1.9;
              } else if (e.kind === 'robot') {
                this.spawnEnemyProjectile(ex + e.facing * 24, ey - 6, ang - 0.08, 440, shotDmg, 'plasma', '#f43f5e');
                this.spawnEnemyProjectile(ex + e.facing * 24, ey - 6, ang + 0.08, 440, shotDmg, 'plasma', '#f43f5e');
                e.attackCooldown = 2.05;
              } else if (e.kind === 'tank') {
                // Tank tracks player with compensated mortar arc
                const tankAng = Math.atan2(dy - Math.min(90, Math.abs(dx) * 0.18), dx);
                this.spawnEnemyProjectile(ex + e.facing * 44, ey - 16, tankAng, 490, e.damageValue, 'mortar', '#fb923c', 480);
                e.attackCooldown = 2.4;
              }
              e.state = 'patrol';
            }
          }
        } else {
          // Simple patrol back and forth
          const speed = e.kind === 'tank' ? 35 : 58;
          if (e.x <= e.patrolMinX) e.facing = 1;
          else if (e.x >= e.patrolMaxX) e.facing = -1;
          e.vx = e.facing * speed;
          e.state = 'patrol';
        }

        // Physics
        e.vy = Math.min(MAX_FALL_SPEED, e.vy + GRAVITY * dt);
        e.x = clamp(e.x + e.vx * dt, e.patrolMinX - 80, e.patrolMaxX + 80);
        const prevBottom = e.y + e.h;
        e.y += e.vy * dt;
        e.grounded = false;
        for (const pl of this.level.platforms) {
          if (pl.broken) continue;
          if (rectsOverlap(e, pl) && e.vy >= 0 && prevBottom <= pl.y + 20) {
            e.y = pl.y - e.h;
            e.vy = 0;
            e.grounded = true;
          }
        }
        // Tire/tread rubber burnout smoke particles & twin skid marks on moving tanks
        if (e.kind === 'tank' && e.grounded && Math.abs(e.vx) > 10) {
          const prevX = e.x + e.w * 0.5 - e.vx * dt;
          const curX = e.x + e.w * 0.5;
          this.skidMarks.push({
            x1: prevX - e.facing * 20,
            x2: curX - e.facing * 20,
            y: e.y + e.h - 2,
            life: 4.5,
            maxLife: 4.5,
            heavy: false,
          });
          if (this.skidMarks.length > 180) this.skidMarks.shift();
          if (Math.random() < 0.42) {
            this.spawnParticle({
              x: e.x + e.w * 0.5 - e.facing * 26 + (Math.random() - 0.5) * 14,
              y: e.y + e.h - 4,
              vx: -e.facing * (35 + Math.random() * 55),
              vy: -(18 + Math.random() * 38),
              size: 6 + Math.random() * 7,
              endSize: 18 + Math.random() * 10,
              life: 0.48 + Math.random() * 0.25,
              color: Math.random() > 0.35 ? '#475569' : '#cbd5e1',
              gravity: -35,
              drag: 0.96,
              kind: 'smoke',
            });
          }
        }
      }

      // Contact damage with player (with Mario stomp bonus on aliens & soldiers!)
      if (!p.dead && rectsOverlap(p, e)) {
        const isStomp = p.vy > 80 && p.y + p.h - e.y < 20 && (e.kind === 'alien' || e.kind === 'soldier');
        if (isStomp) {
          p.vy = -490;
          this.damageEnemy(e, 75, i);
          this.addFloatingText(ex, e.y - 12, 'STOMP!', '#4ade80', 1.1);
        } else {
          this.damagePlayer(e.damageValue || (e.kind === 'tank' ? 140 : 85), px < ex ? -1 : 1);
        }
      }
    }
  }

  private spawnEnemyProjectile(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    kind: Projectile['kind'],
    color: string,
    gravity = 0
  ): void {
    this.projectiles.push({
      id: this.nextProjId++,
      fromPlayer: false,
      kind,
      x,
      y,
      prevX: x,
      prevY: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: kind === 'mortar' ? 10 : kind === 'beam_orb' ? 11 : 6.5,
      damage,
      color,
      accent: '#ffffff',
      life: 3.4,
      maxLife: 3.4,
      gravity,
      explosiveRadius: kind === 'mortar' ? 76 : 0,
    });
    gameAudio.playEnemyShoot();
  }

  private updateBoss(dt: number): void {
    const b = this.level.boss;
    if (!b.active) return;

    b.animTime += dt;
    if (b.hitFlash > 0) b.hitFlash -= dt;

    // Dramatic defeat explosions sequence!
    if (b.defeated) {
      b.deathTimer -= dt;
      b.deathBurstTimer -= dt;
      if (b.deathBurstTimer <= 0) {
        b.deathBurstTimer = 0.16;
        const rx = b.x + Math.random() * b.w;
        const ry = b.y + Math.random() * b.h;
        this.spawnExplosion(rx, ry, 58, '#f97316', true);
        this.addShake(8);
        gameAudio.playExplosion(true);
      }
      if (b.deathTimer <= 0) {
        this.handleBossCleared();
      }
      return;
    }

    // Update phase thresholds
    const hpRatio = b.hp / b.maxHp;
    const newPhase: 1 | 2 | 3 = hpRatio < 0.34 ? 3 : hpRatio < 0.68 ? 2 : 1;
    if (newPhase > b.phase) {
      b.phase = newPhase;
      this.spawnExplosion(b.x + b.w / 2, b.y + b.h / 2, 74, '#facc15', false);
      this.addFloatingText(b.x + b.w / 2, b.y - 24, `PHASE ${newPhase}!`, '#ef4444', 1.45);
      gameAudio.playBossWarning();
      this.addShake(10);
    }

    const p = this.player;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;
    const bx = b.x + b.w / 2;
    const by = b.y + b.h / 2;
    b.facing = px >= bx ? 1 : -1;

    const pace = b.phase === 3 ? 0.68 : b.phase === 2 ? 0.84 : 1.0;

    const isHoverBoss =
      b.kind === 'gunship' ||
      b.kind === 'xeno_core' ||
      b.kind === 'alien_saucer' ||
      b.kind === 'dark_commander';
    const bossShotDmg = Math.max(95, Math.round(b.damageValue * 0.72));

    if (b.state === 'idle') {
      b.stateTimer -= dt;
      if (isHoverBoss) {
        const hoverX = (b.arenaLeft + b.arenaRight) / 2 + Math.sin(b.animTime * 0.95) * 260;
        const hoverY = b.arenaFloor - (b.kind === 'dark_commander' ? 250 : 340) + Math.sin(b.animTime * 2.1) * 45;
        b.vx = (hoverX - bx) * 1.45;
        b.vy = (hoverY - by) * 1.85;
      } else {
        b.vx = b.facing * (b.kind === 'siege_tank' ? 58 : b.kind === 'fortress_warden' ? 68 : 82);
      }

      if (b.stateTimer <= 0) {
        b.state = 'windup';
        b.stateTimer = 0.62 * pace;
        b.attackPattern = (b.attackPattern + 1) % 20;
        b.telegraphX = px;
        b.telegraphY = py;
        b.vx = 0;
      }
    } else if (b.state === 'windup') {
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        this.executeBossAttack(b, px, py);
        b.state = 'recover';
        b.stateTimer = 1.02 * pace;
      }
    } else if (b.state === 'leap') {
      b.vy += GRAVITY * dt;
      b.y += b.vy * dt;
      if (b.y >= b.arenaFloor - b.h) {
        b.y = b.arenaFloor - b.h;
        b.vy = 0;
        b.grounded = true;
        this.addShake(11);
        gameAudio.playExplosion(true);
        // Ground shockwave shots
        this.spawnEnemyProjectile(bx - 30, b.arenaFloor - 18, Math.PI, 370, bossShotDmg, 'plasma', b.kind === 'magma_golem' ? '#fb923c' : '#38bdf8');
        this.spawnEnemyProjectile(bx + 30, b.arenaFloor - 18, 0, 370, bossShotDmg, 'plasma', b.kind === 'magma_golem' ? '#fb923c' : '#38bdf8');
        b.state = 'recover';
        b.stateTimer = 0.88 * pace;
      }
    } else if (b.state === 'charge') {
      b.stateTimer -= dt;
      if (b.stateTimer <= 0 || b.x <= b.arenaLeft + 10 || b.x + b.w >= b.arenaRight - 10) {
        b.vx = 0;
        b.state = 'recover';
        b.stateTimer = 0.92 * pace;
        this.addShake(7);
      }
    } else if (b.state === 'recover') {
      b.stateTimer -= dt;
      b.vx *= 0.9;
      if (b.stateTimer <= 0) {
        b.state = 'idle';
        b.stateTimer = 1.05 * pace;
      }
    }

    // Move boss within arena
    b.x = clamp(b.x + b.vx * dt, b.arenaLeft + 8, b.arenaRight - b.w - 8);
    if (isHoverBoss) {
      b.y = clamp(b.y + b.vy * dt, b.arenaFloor - 470, b.arenaFloor - b.h - 110);
    } else if (b.state !== 'leap') {
      b.y = b.arenaFloor - b.h;
    }

    // Heavy rubber/tread smoke, sparks & twin skid marks churning from Siege Tank wheels
    if (b.kind === 'siege_tank' && Math.abs(b.vx) > 18 && b.state !== 'leap') {
      const prevBx = b.x + b.w * 0.5 - b.vx * dt;
      const curBx = b.x + b.w * 0.5;
      this.skidMarks.push({
        x1: prevBx - b.facing * 48,
        x2: curBx - b.facing * 48,
        y: b.arenaFloor - 2,
        life: 6.5,
        maxLife: 6.5,
        heavy: b.state === 'charge',
      });
      if (this.skidMarks.length > 180) this.skidMarks.shift();
      const puffCount = b.state === 'charge' ? 2 : 1;
      for (let i = 0; i < puffCount; i++) {
        if (Math.random() < (b.state === 'charge' ? 0.92 : 0.55)) {
          const rearX = b.x + b.w * 0.5 - b.facing * (55 + Math.random() * 22);
          this.spawnParticle({
            x: rearX,
            y: b.arenaFloor - 6,
            vx: -b.facing * (55 + Math.random() * 95),
            vy: -(25 + Math.random() * 58),
            size: (b.state === 'charge' ? 11 : 7) + Math.random() * 9,
            endSize: (b.state === 'charge' ? 32 : 22) + Math.random() * 12,
            life: 0.55 + Math.random() * 0.3,
            color: Math.random() > 0.3 ? '#334155' : '#94a3b8',
            gravity: -42,
            drag: 0.95,
            kind: 'smoke',
          });
          if (b.state === 'charge' && Math.random() < 0.45) {
            this.spawnParticle({
              x: rearX + (Math.random() - 0.5) * 18,
              y: b.arenaFloor - 4,
              vx: -b.facing * (120 + Math.random() * 140),
              vy: -(60 + Math.random() * 90),
              size: 3 + Math.random() * 2.5,
              endSize: 0.5,
              life: 0.22 + Math.random() * 0.14,
              color: '#fde047',
              gravity: 340,
              drag: 0.98,
              kind: 'circle',
            });
          }
        }
      }
    }

    // Player contact damage
    if (!p.dead && rectsOverlap(p, b)) {
      this.damagePlayer(b.damageValue || 150, px < bx ? -1 : 1);
    }
  }

  private executeBossAttack(b: LevelData['boss'], px: number, py: number): void {
    const bx = b.x + b.w / 2;
    const by = b.y + b.h / 2;
    const ang = Math.atan2(py - by, px - bx);
    const shotDmg = Math.max(45, Math.round(b.damageValue * 0.48));
    const accent =
      b.kind === 'cryo_titan'
        ? '#38bdf8'
        : b.kind === 'xeno_core' || b.kind === 'alien_saucer'
        ? '#a855f7'
        : b.kind === 'dark_commander'
        ? '#f43f5e'
        : '#f97316';

    const pattern = b.attackPattern % 20;
    switch (pattern) {
      case 0: // Aimed Fan Spread
        for (let i = 0; i < (b.phase === 3 ? 5 : 3); i++) {
          this.spawnEnemyProjectile(bx + b.facing * 42, by, ang + (i - (b.phase === 3 ? 2 : 1)) * 0.18, 430, shotDmg, 'beam_orb', accent);
        }
        break;
      case 1: // High-Velocity Sniper Shot
        this.spawnEnemyProjectile(bx + b.facing * 44, by - 10, ang, 640, Math.round(shotDmg * 1.2), 'beam_orb', '#fde047');
        break;
      case 2: // Radial Spiral Ring
        for (let i = 0; i < 10; i++) {
          this.spawnEnemyProjectile(bx, by, (i / 10) * Math.PI * 2 + this.time, 310, shotDmg, 'beam_orb', accent);
        }
        break;
      case 3: // Heavy Charge Dash
        b.state = 'charge';
        b.vx = b.facing * 450;
        b.stateTimer = 0.78;
        break;
      case 4: // Leaping Shockwave Slam
        b.state = 'leap';
        b.vy = -760;
        b.vx = clamp((px - bx) * 1.35, -360, 360);
        b.grounded = false;
        break;
      case 5: // Mortar Barrage Rain
        for (let i = 0; i < (b.phase >= 2 ? 5 : 3); i++) {
          this.spawnEnemyProjectile(bx, b.y + 18, b.facing === 1 ? -0.92 : -Math.PI + 0.92, 230 + i * 95, shotDmg, 'mortar', '#fb923c', 540);
        }
        break;
      case 6: // Double-Helix Twin Stream
        for (let i = -1; i <= 1; i += 2) {
          this.spawnEnemyProjectile(bx + b.facing * 38, by + i * 18, ang + i * 0.08, 480, shotDmg, 'plasma', '#22d3ee');
          this.spawnEnemyProjectile(bx + b.facing * 38, by + i * 18, ang - i * 0.16, 410, shotDmg, 'plasma', accent);
        }
        break;
      case 7: // Cross-X Four-Way Burst
        for (let i = 0; i < 4; i++) {
          this.spawnEnemyProjectile(bx, by, Math.PI * 0.25 + i * Math.PI * 0.5, 360, shotDmg, 'beam_orb', '#facc15');
        }
        break;
      case 8: // Rapid Shotgun Cone
        for (let i = 0; i < 7; i++) {
          this.spawnEnemyProjectile(bx + b.facing * 40, by, ang + (i - 3) * 0.11, 390 + (i % 2) * 55, Math.round(shotDmg * 0.8), 'beam_orb', '#fb7185');
        }
        break;
      case 9: // Ground Sweeper Twin Wave
        this.spawnEnemyProjectile(bx - 30, b.arenaFloor - 22, Math.PI, 390, shotDmg, 'plasma', accent);
        this.spawnEnemyProjectile(bx + 30, b.arenaFloor - 22, 0, 390, shotDmg, 'plasma', accent);
        this.spawnEnemyProjectile(bx, b.arenaFloor - 48, ang, 370, shotDmg, 'beam_orb', '#fef08a');
        break;
      case 10: // Vertical Sky Airstrike
        for (let i = -2; i <= 2; i++) {
          this.spawnEnemyProjectile(px + i * 95, b.arenaFloor - 460, Math.PI * 0.5, 410, shotDmg, 'mortar', '#ef4444', 180);
        }
        break;
      case 11: // Staggered Speed Tri-Shot
        [300, 430, 560].forEach((spd) => {
          this.spawnEnemyProjectile(bx + b.facing * 42, by, ang, spd, shotDmg, 'beam_orb', '#fde047');
        });
        break;
      case 12: // Wide Nova Pulse
        for (let i = 0; i < 14; i++) {
          this.spawnEnemyProjectile(bx, by, (i / 14) * Math.PI * 2, 270, shotDmg, 'plasma', '#a855f7');
        }
        break;
      case 13: // Diagonal Pincer Volley
        [-0.55, -0.35, 0.35, 0.55].forEach((off) => {
          this.spawnEnemyProjectile(bx, by - 16, ang + off, 420, shotDmg, 'beam_orb', '#38bdf8');
        });
        break;
      case 14: // Low+High Split Barrage
        this.spawnEnemyProjectile(bx + b.facing * 40, b.arenaFloor - 24, b.facing === 1 ? 0 : Math.PI, 440, shotDmg, 'plasma', '#f97316');
        this.spawnEnemyProjectile(bx + b.facing * 40, by - 36, ang - 0.14, 440, shotDmg, 'beam_orb', '#facc15');
        this.spawnEnemyProjectile(bx + b.facing * 40, by - 36, ang + 0.14, 440, shotDmg, 'beam_orb', '#facc15');
        break;
      case 15: // Heavy Mortar Wall
        for (let i = 0; i < 6; i++) {
          this.spawnEnemyProjectile(bx, b.y + 12, b.facing === 1 ? -1.08 : -Math.PI + 1.08, 190 + i * 78, shotDmg, 'mortar', '#f59e0b', 560);
        }
        break;
      case 16: // Converging Arc Trap
        for (let i = -2; i <= 2; i++) {
          this.spawnEnemyProjectile(bx, by - 30, ang + i * 0.24, 340 + Math.abs(i) * 45, shotDmg, 'beam_orb', '#fb923c');
        }
        break;
      case 17: // Triple Fast Laser Fan
        [-0.09, 0, 0.09].forEach((off) => {
          this.spawnEnemyProjectile(bx + b.facing * 46, by, ang + off, 600, shotDmg, 'beam_orb', '#67e8f9');
        });
        break;
      case 18: // Dual Drone Summon + Cover Fire
        if (this.level.enemies.length < 4) {
          this.level.enemies.push({
            id: this.nextRuntimeEnemyId++,
            kind: 'drone',
            x: bx,
            y: b.y - 24,
            w: 38,
            h: 36,
            vx: 0,
            vy: 0,
            hp: 65,
            maxHp: 65,
            facing: b.facing,
            patrolMinX: b.arenaLeft,
            patrolMaxX: b.arenaRight,
            originY: b.arenaFloor - 220,
            state: 'patrol',
            stateTimer: 0.6,
            attackCooldown: 1.4,
            hitFlash: 0,
            animTime: 0,
            grounded: false,
            scoreValue: 220,
            aggroRange: 920,
            aimAngle: Math.PI,
            damageValue: 85,
            isBonus: true,
          });
        }
        for (let i = 0; i < 4; i++) {
          this.spawnEnemyProjectile(bx, by, ang + (i - 1.5) * 0.22, 390, shotDmg, 'beam_orb', accent);
        }
        break;
      default: // Attack 20: Overdrive Full-Arena Storm
        for (let i = 0; i < 12; i++) {
          this.spawnEnemyProjectile(bx, by, (i / 12) * Math.PI * 2 + this.time * 0.8, 355, shotDmg, 'beam_orb', '#fde047');
        }
        this.spawnEnemyProjectile(bx, b.y + 10, b.facing === 1 ? -0.85 : -Math.PI + 0.85, 340, shotDmg, 'mortar', '#ef4444', 520);
        break;
    }
  }

  private handleBossCleared(): void {
    this.score += 2500 + this.level.number * 500;
    this.bossArenaLocked = false;
    gameAudio.playVictory();
    gameAudio.setBiome(this.level.biome, false);

    // Keep all 10 levels unlocked
    this.save.unlockedLevels = TOTAL_LEVELS;
    this.persistHighScore();

    if (this.level.index + 1 >= LEVEL_META.length) {
      this.gameState = 'VICTORY';
    } else {
      this.gameState = 'LEVEL_CLEAR';
    }
    this.emitHud();
  }

  private updateProjectiles(dt: number): void {
    const platforms = this.getActivePlatforms();
    const blocks = this.getActiveBlocks();
    const props = this.getActiveProps();

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.prevX = pr.x;
      pr.prevY = pr.y;
      // Homing steering for missile attack
      if (pr.homing && pr.fromPlayer) {
        const target = this.findNearestEnemy(pr.x, pr.y, 760);
        if (target) {
          const desired = Math.atan2(target.y - pr.y, target.x - pr.x);
          const current = Math.atan2(pr.vy, pr.vx);
          let diff = desired - current;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextAng = current + clamp(diff, -dt * 5.6, dt * 5.6);
          const spd = Math.hypot(pr.vx, pr.vy) || 520;
          pr.vx = Math.cos(nextAng) * spd;
          pr.vy = Math.sin(nextAng) * spd;
        }
      }

      pr.vy += pr.gravity * dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      if (pr.kind === 'rocket' || pr.kind === 'missile') {
        this.spawnParticle({
          x: pr.x,
          y: pr.y,
          vx: (Math.random() - 0.5) * 28,
          vy: (Math.random() - 0.5) * 28,
          size: pr.kind === 'missile' ? 6 : 7,
          endSize: pr.kind === 'missile' ? 12 : 16,
          life: 0.25,
          color: pr.kind === 'missile' ? (Math.random() < 0.5 ? '#4ade80' : '#cbd5e1') : Math.random() < 0.5 ? '#f97316' : '#cbd5e1',
          gravity: -20,
          drag: 0.94,
          kind: 'smoke',
        });
      } else if (pr.kind === 'fireball') {
        this.spawnParticle({
          x: pr.x,
          y: pr.y,
          vx: (Math.random() - 0.5) * 45,
          vy: -30 + (Math.random() - 0.5) * 35,
          size: 8,
          endSize: 1,
          life: 0.2,
          color: Math.random() < 0.5 ? '#fef08a' : '#f97316',
          gravity: -40,
          drag: 0.92,
          kind: 'circle',
        });
      } else if (pr.kind === 'plasma_orb' || pr.kind === 'ultimate_wave') {
        this.spawnParticle({
          x: pr.x,
          y: pr.y,
          vx: (Math.random() - 0.5) * 55,
          vy: (Math.random() - 0.5) * 55,
          size: pr.kind === 'ultimate_wave' ? 9 : 6,
          endSize: 0,
          life: 0.18,
          color: pr.kind === 'ultimate_wave' ? '#fef08a' : '#d8b4fe',
          gravity: 0,
          drag: 0.9,
          kind: 'spark',
        });
      }

      if (pr.life <= 0) {
        if (pr.explosiveRadius) {
          this.triggerExplosion(pr.x, pr.y, pr.explosiveRadius, pr.damage, pr.fromPlayer);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      const prRect: Rect = {
        x: pr.x - pr.radius,
        y: pr.y - pr.radius,
        w: pr.radius * 2,
        h: pr.radius * 2,
      };

      // Check solid platform / one-way deck / block / warp pipe collision so bullets never pass through objects!
      let hitSolid = false;
      for (const pl of platforms) {
        if (pl.broken) continue;
        if (rectsOverlap(prRect, pl)) {
          hitSolid = true;
          break;
        }
      }
      if (!hitSolid) {
        for (const bl of blocks) {
          if (bl.broken) continue;
          if (rectsOverlap(prRect, bl)) {
            hitSolid = true;
            break;
          }
        }
      }
      if (!hitSolid) {
        for (const pi of this.level.pipes) {
          const pipeOnMain = !pi.isBonusExit;
          if ((this.player.activeZone === 'main') !== pipeOnMain) continue;
          if (rectsOverlap(prRect, pi)) {
            hitSolid = true;
            break;
          }
        }
      }
      if (!hitSolid && !pr.fromPlayer) {
        // Enemy bullets are also blocked by cover crates & barrels
        for (const prop of props) {
          if (prop.kind === 'chest') continue;
          if (rectsOverlap(prRect, prop)) {
            hitSolid = true;
            break;
          }
        }
      }
      if (hitSolid) {
        if (pr.explosiveRadius) {
          this.triggerExplosion(pr.x, pr.y, pr.explosiveRadius, pr.damage, pr.fromPlayer);
        } else {
          this.spawnSparks(pr.x, pr.y, pr.color, 5);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.fromPlayer) {
        // Destructible barrels & crates
        let consumed = false;
        for (let k = props.length - 1; k >= 0; k--) {
          const prop = props[k];
          if (prop.kind === 'chest') continue;
          if (rectsOverlap(prRect, prop)) {
            this.damageProp(prop, pr.damage, k, props);
            if (!pr.piercing) {
              if (pr.explosiveRadius) {
                this.triggerExplosion(pr.x, pr.y, pr.explosiveRadius, pr.damage, true);
              } else {
                this.spawnSparks(pr.x, pr.y, pr.color, 5);
              }
              consumed = true;
              break;
            }
          }
        }
        if (consumed) {
          this.projectiles.splice(i, 1);
          continue;
        }

        // Free prisoners by shooting their ropes!
        if (this.player.activeZone === 'main') {
          for (const pow of this.level.prisoners) {
            if (!pow.freed && rectsOverlap(prRect, pow)) {
              this.freePrisoner(pow);
            }
          }

          // Hit enemies
          for (let ei = this.level.enemies.length - 1; ei >= 0; ei--) {
            const e = this.level.enemies[ei];
            const key = `e_${e.id}`;
            if (pr.hitIds?.has(key)) continue;
            if (rectsOverlap(prRect, e)) {
              if (pr.hitIds) pr.hitIds.add(key);
              if (pr.explosiveRadius) {
                this.triggerExplosion(pr.x, pr.y, pr.explosiveRadius, pr.damage, true);
                consumed = true;
                break;
              }
              this.damageEnemy(e, pr.damage, ei);
              this.spawnSparks(pr.x, pr.y, '#fef08a', 6);
              if (!pr.piercing) {
                consumed = true;
                break;
              }
            }
          }
          if (consumed) {
            this.projectiles.splice(i, 1);
            continue;
          }

          // Hit boss
          const b = this.level.boss;
          if (b.active && !b.defeated && rectsOverlap(prRect, b)) {
            const key = 'boss';
            if (!pr.hitIds?.has(key)) {
              if (pr.hitIds) pr.hitIds.add(key);
              if (pr.explosiveRadius) {
                this.triggerExplosion(pr.x, pr.y, pr.explosiveRadius, pr.damage, true);
              } else {
                this.damageBoss(pr.damage);
                this.spawnSparks(pr.x, pr.y, '#fde047', 6);
              }
              if (!pr.piercing) {
                this.projectiles.splice(i, 1);
                continue;
              }
            }
          }
        }
      } else {
        // Enemy projectile hits player
        if (!this.player.dead && rectsOverlap(prRect, this.player)) {
          if (pr.explosiveRadius) {
            this.triggerExplosion(pr.x, pr.y, pr.explosiveRadius, pr.damage, false);
          } else {
            this.damagePlayer(pr.damage, pr.vx >= 0 ? 1 : -1);
          }
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updateGrenades(dt: number): void {
    const platforms = this.getActivePlatforms();
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.vy += GRAVITY * 0.88 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.rotation += g.vx * 0.025 * dt;
      g.fuse -= dt;

      const gRect: Rect = { x: g.x - g.radius, y: g.y - g.radius, w: g.radius * 2, h: g.radius * 2 };
      for (const pl of platforms) {
        if (pl.broken) continue;
        if (rectsOverlap(gRect, pl)) {
          if (g.vy > 0 && g.y < pl.y + 18) {
            g.y = pl.y - g.radius;
            g.vy = -Math.abs(g.vy) * 0.48;
            g.vx *= 0.72;
            g.bounces++;
            if (Math.abs(g.vy) > 80) gameAudio.playBounce();
          } else if (!pl.oneWay) {
            g.vx = -g.vx * 0.55;
            gameAudio.playBounce();
          }
        }
      }

      // Fuse spark
      if (Math.random() < 0.55) {
        this.spawnParticle({
          x: g.x,
          y: g.y - 6,
          vx: (Math.random() - 0.5) * 60,
          vy: -80 - Math.random() * 40,
          size: 4,
          endSize: 0,
          life: 0.16,
          color: '#fef08a',
          gravity: 220,
          drag: 0.96,
          kind: 'spark',
        });
      }

      // Explode immediately on contact with any living enemy or active boss!
      let hitTarget = false;
      if (g.fromPlayer) {
        for (const e of this.level.enemies) {
          if (e.hp > 0 && rectsOverlap(gRect, e)) {
            hitTarget = true;
            break;
          }
        }
        if (
          !hitTarget &&
          this.level.boss.active &&
          !this.level.boss.defeated &&
          rectsOverlap(gRect, this.level.boss)
        ) {
          hitTarget = true;
        }
      }

      if (hitTarget || g.fuse <= 0) {
        this.triggerExplosion(g.x, g.y, g.blastRadius, g.damage, g.fromPlayer);
        this.grenades.splice(i, 1);
      }
    }
  }

  private triggerExplosion(
    x: number,
    y: number,
    radius: number,
    damage: number,
    fromPlayer: boolean
  ): void {
    this.spawnExplosion(x, y, radius, '#f97316', true);
    // Zero hitstop freeze on explosions/shooting for silky-smooth nonstop combat
    gameAudio.playExplosion(radius > 110);

    // Damage props (chain reaction barrels!)
    const props = this.getActiveProps();
    for (let k = props.length - 1; k >= 0; k--) {
      const prop = props[k];
      if (prop.kind === 'chest') continue;
      const d = Math.hypot(prop.x + prop.w / 2 - x, prop.y + prop.h / 2 - y);
      if (d < radius + 16) {
        this.damageProp(prop, damage, k, props);
      }
    }

    if (this.player.activeZone === 'main') {
      // Damage enemies in blast radius
      for (let ei = this.level.enemies.length - 1; ei >= 0; ei--) {
        const e = this.level.enemies[ei];
        const d = Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y);
        if (d < radius + Math.max(e.w, e.h) * 0.4) {
          this.damageEnemy(e, fromPlayer ? damage : Math.round(damage * 0.4), ei);
        }
      }

      // Damage boss
      const b = this.level.boss;
      if (b.active && !b.defeated && fromPlayer) {
        const d = Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y);
        if (d < radius + b.w * 0.55) {
          this.damageBoss(damage);
        }
      }
    }

    // Hurt player if caught in enemy blast
    if (!fromPlayer && !this.player.dead) {
      const dp = Math.hypot(this.player.x + this.player.w / 2 - x, this.player.y + this.player.h / 2 - y);
      if (dp < radius) {
        this.damagePlayer(Math.max(115, damage), this.player.x + this.player.w / 2 < x ? -1 : 1);
      }
    }
  }

  private damageProp(
    prop: DestructibleProp,
    damage: number,
    index: number,
    arr: DestructibleProp[]
  ): void {
    prop.hp -= damage;
    prop.hitFlash = 0.09;
    if (prop.hp > 0) return;

    const cx = prop.x + prop.w / 2;
    const cy = prop.y + prop.h / 2;
    arr.splice(index, 1);

    if (prop.explodes) {
      this.score += 100;
      this.triggerExplosion(cx, cy, 130, 140, true);
    } else {
      this.spawnDebris(cx, cy, '#b45309', 9);
      this.score += 50;
      const pkArr = this.getActivePickups();
      if (prop.weaponDrop) {
        pkArr.push(this.createRuntimePickup('weapon', cx, cy, prop.weaponDrop));
      } else if (prop.reward === 'medkit') {
        pkArr.push(this.createRuntimePickup('medkit', cx, cy, undefined, MEDKIT_HEAL_AMOUNT));
      } else if (prop.reward === 'grenade_pack') {
        pkArr.push(this.createRuntimePickup('grenade', cx, cy, undefined, 2));
      } else {
        pkArr.push(this.createRuntimePickup('coin', cx, cy));
      }
    }
  }

  private damageEnemy(e: Enemy, damage: number, index: number): void {
    e.hp -= damage;
    e.hitFlash = 0.09;
    gameAudio.playHit();
    if (e.hp > 0) return;

    const cx = e.x + e.w / 2;
    const cy = e.y + e.h / 2;
    this.level.enemies.splice(index, 1);
    this.enemiesDefeated++;
    this.score += e.scoreValue;
    this.addFloatingText(cx, e.y - 8, `+${e.scoreValue}`, '#fde047', e.kind === 'tank' ? 1.25 : 1);

    if (e.kind === 'tank' || e.kind === 'robot') {
      this.spawnExplosion(cx, cy, e.kind === 'tank' ? 85 : 62, '#f97316', true);
      gameAudio.playExplosion(e.kind === 'tank');
    } else {
      this.spawnExplosion(cx, cy, 38, '#fb923c', false);
      gameAudio.playExplosion(false);
    }

    // Drop loot!
    if (e.kind === 'tank' || e.kind === 'heavy_trooper') {
      this.level.pickups.push(this.createRuntimePickup('medkit', cx - 14, cy, undefined, MEDKIT_HEAL_AMOUNT));
      this.level.pickups.push(this.createRuntimePickup('grenade', cx + 14, cy, undefined, 2));
    } else if (Math.random() < 0.48) {
      const r = Math.random();
      if (r < 0.55) {
        this.level.pickups.push(this.createRuntimePickup('coin', cx, cy));
      } else if (r < 0.78) {
        this.level.pickups.push(this.createRuntimePickup('fuel', cx, cy));
      } else {
        this.level.pickups.push(this.createRuntimePickup('grenade', cx, cy));
      }
    }
  }

  private damageBoss(damage: number): void {
    const b = this.level.boss;
    if (!b.active || b.defeated) return;
    b.hp = Math.max(0, b.hp - damage);
    b.hitFlash = 0.08;
    gameAudio.playHit();
    if (b.hp <= 0) {
      b.defeated = true;
      b.deathTimer = 2.3;
      b.deathBurstTimer = 0;
      this.hitstopTimer = 0.075;
      this.addFloatingText(b.x + b.w / 2, b.y - 20, 'DESTROYED!', '#fef08a', 1.6);
      this.showBanner(`${b.name} DEFEATED!`);
      this.emitHud();
    }
  }

  private damagePlayer(amount: number, knockDir: number): void {
    const p = this.player;
    if (p.dead || p.invulnTimer > 0) return;

    if (p.shieldTimer > 0) {
      p.shieldTimer = 0;
      p.invulnTimer = 1.0;
      this.addFloatingText(p.x + p.w / 2, p.y - 14, 'SHIELDED!', '#38bdf8', 1.15);
      this.spawnExplosion(p.x + p.w / 2, p.y + p.h / 2, 42, '#38bdf8', false);
      this.emitHud();
      return;
    }

    p.hp -= amount;
    p.hurtTimer = 0.28;
    p.damageFlashTimer = 0.34;
    p.invulnTimer = 0.95;
    p.vx = knockDir * 210;
    p.vy = -240;
    this.addShake(6.5);
    gameAudio.playPlayerHurt();
    this.addFloatingText(p.x + p.w / 2, p.y - 10, `-${amount}`, '#f87171', 1.15);

    if (p.hp <= 0) {
      this.killPlayer();
    } else {
      this.emitHud();
    }
  }

  private killPlayer(): void {
    const p = this.player;
    if (p.dead) return;
    p.dead = true;
    p.hp = 0;
    p.lives = Math.max(0, p.lives - 1);
    p.respawnTimer = 1.25;
    p.jetpacking = false;
    gameAudio.setJetpackActive(false);
    this.spawnExplosion(p.x + p.w / 2, p.y + p.h / 2, 56, '#ef4444', true);
    gameAudio.playExplosion(false);
    this.emitHud();
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    const arr = this.getActivePickups();
    const platforms = this.getActivePlatforms();

    for (let i = arr.length - 1; i >= 0; i--) {
      const pk = arr[i];
      if (pk.life < 900) {
        pk.life -= dt;
        if (pk.life <= 0) {
          arr.splice(i, 1);
          continue;
        }
      }
      if (!pk.grounded) {
        pk.vy += GRAVITY * 0.72 * dt;
        pk.x += pk.vx * dt;
        pk.y += pk.vy * dt;
        const r: Rect = { x: pk.x - pk.radius, y: pk.y - pk.radius, w: pk.radius * 2, h: pk.radius * 2 };
        for (const pl of platforms) {
          if (pl.broken) continue;
          if (rectsOverlap(r, pl) && pk.vy > 0) {
            pk.y = pl.y - pk.radius - 4;
            pk.vy = 0;
            pk.vx = 0;
            pk.grounded = true;
            break;
          }
        }
      }

      if (p.dead) continue;
      const d = Math.hypot(p.x + p.w / 2 - pk.x, p.y + p.h / 2 - pk.y);
      if (d < 34) {
        this.collectPickup(pk);
        arr.splice(i, 1);
      }
    }
  }

  private collectPickup(pk: Pickup): void {
    const p = this.player;
    const sx = pk.x;
    const sy = pk.y - 12;

    if (pk.kind === 'coin') {
      this.coins++;
      this.totalCoinsCollected++;
      this.score += 100;
      gameAudio.playCoin();
      this.spawnSparks(pk.x, pk.y, '#fef08a', 4);
      if (this.coins % 50 === 0) {
        p.lives++;
        this.addFloatingText(sx, sy - 16, '1UP!', '#ec4899', 1.35);
        gameAudio.playExtraLife();
      }
    } else if (pk.kind === 'gem') {
      this.score += 400;
      this.coins += 5;
      this.totalCoinsCollected += 5;
      gameAudio.playPowerup();
      this.addFloatingText(sx, sy, '+400 GEM!', '#22d3ee', 1.2);
    } else if (pk.kind === 'medkit') {
      const heal = pk.value >= 100 ? pk.value : MEDKIT_HEAL_AMOUNT;
      p.hp = Math.min(p.maxHp, p.hp + heal);
      p.displayHp = Math.max(p.displayHp, p.hp);
      this.score += 100;
      gameAudio.playPowerup();
      this.addFloatingText(sx, sy, `+${heal} HP`, '#4ade80', 1.18);
    } else if (pk.kind === 'extra_life') {
      p.lives++;
      this.score += 300;
      gameAudio.playExtraLife();
      this.addFloatingText(sx, sy, '1UP!', '#ec4899', 1.35);
    } else if (pk.kind === 'grenade') {
      p.grenades = Math.min(p.maxGrenades, p.grenades + (pk.value || 2));
      this.score += 100;
      gameAudio.playPowerup();
      this.addFloatingText(sx, sy, `+${pk.value || 2} GRENADE`, '#a3e635', 1.1);
    } else if (pk.kind === 'fuel') {
      p.fuel = p.maxFuel;
      p.jetpackOverheat = false;
      gameAudio.playPowerup();
      this.addFloatingText(sx, sy, 'FUEL MAX', '#fb923c', 1.05);
    } else if (pk.kind === 'shield') {
      p.shieldTimer = 14;
      this.score += 150;
      gameAudio.playPowerup();
      this.addFloatingText(sx, sy, 'SHIELD!', '#38bdf8', 1.2);
    } else if (pk.kind === 'weapon' && pk.weaponId) {
      const spec = WEAPONS[pk.weaponId];
      if (!p.unlockedWeapons.includes(pk.weaponId)) {
        p.unlockedWeapons.push(pk.weaponId);
      }
      if (spec.ammoMax !== -1) {
        p.ammo[pk.weaponId] = Math.min(spec.ammoMax, p.ammo[pk.weaponId] + spec.pickupAmmo);
      }
      p.cooldowns[pk.weaponId] = 0;
      p.weapon = pk.weaponId;
      this.score += 200;
      gameAudio.playPowerup();
      this.addFloatingText(sx, sy, `${spec.shortName}!`, spec.color, 1.3);
    }
    this.emitHud();
  }

  private updatePrisoners(dt: number): void {
    if (this.player.activeZone !== 'main') return;
    for (const pow of this.level.prisoners) {
      if (!pow.freed && !this.player.dead && rectsOverlap(this.player, pow)) {
        this.freePrisoner(pow);
      } else if (pow.freed) {
        pow.saluteTimer += dt;
        if (pow.saluteTimer > 1.8) {
          pow.fadeTimer = Math.max(0, pow.fadeTimer - dt * 1.1);
        }
      }
    }
  }

  private freePrisoner(pow: LevelData['prisoners'][number]): void {
    pow.freed = true;
    this.rescues++;
    this.totalRescues++;
    this.score += 500;
    gameAudio.playRescue();
    this.addFloatingText(pow.x + pow.w / 2, pow.y - 24, 'RESCUED! +500', '#4ade80', 1.28);
    if (pow.dropWeapon) {
      const pk = this.createRuntimePickup('weapon', pow.x + 28, pow.y + 12, pow.dropWeapon);
      pk.vx = 70;
      pk.vy = -240;
      pk.grounded = false;
      this.level.pickups.push(pk);
    }
    const med = this.createRuntimePickup('medkit', pow.x - 16, pow.y + 12, undefined, MEDKIT_HEAL_AMOUNT);
    med.vx = -60;
    med.vy = -210;
    med.grounded = false;
    this.level.pickups.push(med);
    this.emitHud();
  }

  private updateCheckpoints(dt: number): void {
    if (this.player.activeZone !== 'main') return;
    for (const cp of this.level.checkpoints) {
      if (!cp.activated && this.player.x + this.player.w / 2 >= cp.x - 18) {
        cp.activated = true;
        this.hasCheckpoint = true;
        this.checkpointX = cp.x + 24;
        this.checkpointY = cp.y - PLAYER_HEIGHT - 8;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + CHECKPOINT_HEAL_AMOUNT);
        this.player.displayHp = Math.max(this.player.displayHp, this.player.hp);
        gameAudio.playCheckpoint();
        this.addFloatingText(cp.x, cp.y - 102, `CHECKPOINT! +${CHECKPOINT_HEAL_AMOUNT}`, '#4ade80', 1.3);
        this.spawnSparks(cp.x, cp.y - 84, '#4ade80', 14);
        this.emitHud();
      }
      if (cp.activated && cp.flagHeight < 1) {
        cp.flagHeight = Math.min(1, cp.flagHeight + dt * 2.5);
      }
    }
  }

  private updateCamera(dt: number): void {
    const p = this.player;
    // Frame-rate independent exponential damping (rock-solid smooth at 60/120/144/165/240 FPS!)
    const lerpX = 1 - Math.exp(-8.5 * dt);
    const lerpY = 1 - Math.exp(-7.5 * dt);

    if (p.activeZone === 'bonus') {
      const targetX = clamp(p.x + p.w * 0.5 - this.viewW * 0.5, 180, Math.max(180, 1240 - this.viewW));
      const bonusMaxY = this.level.bonusOffsetY + Math.max(0, VIRTUAL_HEIGHT - this.viewH);
      const targetY = clamp(
        p.y + p.h * 0.5 - this.viewH * 0.58,
        this.level.bonusOffsetY - 40,
        bonusMaxY
      );
      this.camX += (targetX - this.camX) * lerpX;
      this.camY += (targetY - this.camY) * lerpY;
      return;
    }

    const lookAhead = p.facing * 90;
    let targetX = p.x + p.w / 2 + lookAhead - this.viewW * 0.42;
    if (this.bossArenaLocked) {
      const arenaCenter = (this.level.boss.arenaLeft + this.level.boss.arenaRight) / 2;
      targetX = arenaCenter - this.viewW * 0.5;
    }
    targetX = clamp(targetX, 0, Math.max(0, this.level.width - this.viewW));
    const maxCamY = Math.max(0, VIRTUAL_HEIGHT - this.viewH);
    const targetY = clamp(p.y + p.h * 0.5 - this.viewH * 0.64, -140, maxCamY);

    this.camX += (targetX - this.camX) * lerpX;
    this.camY += (targetY - this.camY) * lerpY;
  }

  private updateCameraShake(dt: number): void {
    if (this.shakeMag > 0.2) {
      this.shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
      this.shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;
      this.shakeMag *= Math.pow(0.015, dt);
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }

  private addShake(_mag: number): void {
    // Camera vibration completely disabled for smooth gunplay (player & enemies)
    this.shakeMag = 0;
    this.shakeX = 0;
    this.shakeY = 0;
  }

  private showBanner(text: string): void {
    this.bannerText = text;
    this.bannerTimer = 2.4;
  }

  private persistHighScore(): void {
    if (this.score > this.save.highScore) {
      this.save.highScore = this.score;
    }
    this.save.totalCoins += this.coins;
    writeSaveData(this.save);
  }

  // --- POOLED PARTICLES & VFX ---

  private spawnParticle(cfg: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    endSize: number;
    life: number;
    color: string;
    gravity: number;
    drag: number;
    kind: Particle['kind'];
    rotSpeed?: number;
  }): void {
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) {
        pt.active = true;
        pt.x = cfg.x;
        pt.y = cfg.y;
        pt.vx = cfg.vx;
        pt.vy = cfg.vy;
        pt.size = cfg.size;
        pt.endSize = cfg.endSize;
        pt.life = cfg.life;
        pt.maxLife = cfg.life;
        pt.color = cfg.color;
        pt.gravity = cfg.gravity;
        pt.drag = cfg.drag;
        pt.kind = cfg.kind;
        pt.rotation = Math.random() * Math.PI * 2;
        pt.rotSpeed = cfg.rotSpeed || 0;
        return;
      }
    }
  }

  private spawnExplosion(x: number, y: number, radius: number, color: string, big: boolean): void {
    // Shockwave ring
    this.spawnParticle({
      x,
      y,
      vx: 0,
      vy: 0,
      size: radius * 0.25,
      endSize: radius * 1.15,
      life: 0.28,
      color: '#fef08a',
      gravity: 0,
      drag: 1,
      kind: 'ring',
    });
    // Bright core
    this.spawnParticle({
      x,
      y,
      vx: 0,
      vy: 0,
      size: radius * 0.65,
      endSize: 6,
      life: 0.22,
      color: '#ffffff',
      gravity: 0,
      drag: 1,
      kind: 'circle',
    });
    const count = big ? 26 : 14;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * radius * 3.8;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        size: 10 + Math.random() * 14,
        endSize: 1,
        life: 0.3 + Math.random() * 0.32,
        color: i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? color : '#dc2626',
        gravity: 220,
        drag: 0.92,
        kind: i % 4 === 0 ? 'square' : 'circle',
        rotSpeed: (Math.random() - 0.5) * 10,
      });
    }
    // Billowing smoke
    for (let i = 0; i < (big ? 10 : 5); i++) {
      this.spawnParticle({
        x: x + (Math.random() - 0.5) * radius * 0.4,
        y: y + (Math.random() - 0.5) * radius * 0.4,
        vx: (Math.random() - 0.5) * 70,
        vy: -40 - Math.random() * 80,
        size: 14 + Math.random() * 12,
        endSize: 32,
        life: 0.5 + Math.random() * 0.35,
        color: '#334155',
        gravity: -40,
        drag: 0.95,
        kind: 'smoke',
      });
    }
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 180;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        size: 4 + Math.random() * 3,
        endSize: 0,
        life: 0.18 + Math.random() * 0.14,
        color,
        gravity: 420,
        drag: 0.94,
        kind: 'spark',
      });
    }
  }

  private spawnDebris(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      this.spawnParticle({
        x,
        y,
        vx: (Math.random() - 0.5) * 280,
        vy: -140 - Math.random() * 220,
        size: 7 + Math.random() * 6,
        endSize: 2,
        life: 0.48 + Math.random() * 0.3,
        color,
        gravity: 780,
        drag: 0.99,
        kind: 'square',
        rotSpeed: (Math.random() - 0.5) * 14,
      });
    }
  }

  private spawnDust(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.spawnParticle({
        x: x + (Math.random() - 0.5) * 18,
        y,
        vx: (Math.random() - 0.5) * 90,
        vy: -15 - Math.random() * 45,
        size: 6 + Math.random() * 5,
        endSize: 1,
        life: 0.28 + Math.random() * 0.14,
        color: '#e2e8f0',
        gravity: -20,
        drag: 0.9,
        kind: 'smoke',
      });
    }
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.vx *= Math.pow(pt.drag, dt * 60);
      pt.vy *= Math.pow(pt.drag, dt * 60);
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rotation += pt.rotSpeed * dt;
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      id: this.nextTextId++,
      x,
      y,
      vy: -65,
      text,
      color,
      life: 0.9,
      maxLife: 0.9,
      scale,
    });
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.vy *= 0.95;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  // --- RENDERING ---

  private render(): void {
    const ctx = this.ctx;
    const inBonus = this.player.activeZone === 'bonus';

    drawParallaxBackground(
      ctx,
      this.level.biome,
      this.camX,
      this.viewW,
      this.viewH,
      this.time,
      inBonus
    );

    ctx.save();
    ctx.translate(
      Math.round(-this.camX + this.shakeX),
      Math.round(-this.camY + this.shakeY)
    );

    // Decorations (behind gameplay layer)
    if (!inBonus) {
      for (const d of this.level.decorations) {
        if (d.x < this.camX - 160 || d.x > this.camX + this.viewW + 160) continue;
        drawDecoration(ctx, d, this.time);
      }
      for (const hz of this.level.hazards) drawHazard(ctx, hz, this.time);
    }

    // Platforms
    const platforms = this.getActivePlatforms();
    for (const pl of platforms) {
      if (pl.x + pl.w < this.camX - 40 || pl.x > this.camX + this.viewW + 40) continue;
      drawPlatform(ctx, pl, this.level.biome, this.time);
    }

    // Trail Renderer: Twin parallel rubber skid marks laid behind moving tanks & bosses
    if (this.skidMarks.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.skidMarks.length; i++) {
        const s = this.skidMarks[i];
        const alpha = Math.min(1, s.life / s.maxLife) * (s.heavy ? 0.62 : 0.38);
        ctx.strokeStyle = `rgba(10, 12, 16, ${alpha.toFixed(3)})`;
        ctx.lineWidth = s.heavy ? 4.5 : 3;
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y);
        ctx.lineTo(s.x2, s.y);
        ctx.moveTo(s.x1, s.y + (s.heavy ? 6 : 4.5));
        ctx.lineTo(s.x2, s.y + (s.heavy ? 6 : 4.5));
        ctx.stroke();
      }
      ctx.restore();
    }

    // Bonus / brick blocks
    const blocks = this.getActiveBlocks();
    for (const b of blocks) {
      if (b.x + b.w < this.camX - 40 || b.x > this.camX + this.viewW + 40) continue;
      drawBonusBlock(ctx, b, this.level.biome, this.time);
    }

    // Pipes & Springs & Checkpoints
    for (const pipe of this.level.pipes) {
      const show = inBonus ? pipe.isBonusExit : !pipe.isBonusExit;
      if (show) drawWarpPipe(ctx, pipe, this.time);
    }
    if (!inBonus) {
      for (const s of this.level.springs) drawSpringPad(ctx, s);
      for (const cp of this.level.checkpoints) drawCheckpoint(ctx, cp, this.time);
      for (const pow of this.level.prisoners) drawPrisoner(ctx, pow, this.time);
    }

    // Real-time soft ground contact shadows directly on supporting surfaces
    const findGroundY = (cx: number, feetY: number): number | null => {
      let bestY: number | null = null;
      for (const pl of platforms) {
        if (pl.broken) continue;
        if (cx >= pl.x - 4 && cx <= pl.x + pl.w + 4 && pl.y >= feetY - 8) {
          if (bestY === null || pl.y < bestY) bestY = pl.y;
        }
      }
      return bestY;
    };

    // Props
    const props = this.getActiveProps();
    for (const prop of props) {
      drawContactShadow(ctx, prop.x + prop.w / 2, prop.y + prop.h, prop.w * 0.56, 0);
      drawProp(ctx, prop, this.time);
    }

    // Pickups
    const pickups = this.getActivePickups();
    for (const pk of pickups) {
      drawPickup(ctx, pk, this.time);
    }

    // Enemies & Boss with dynamic soft ground shadows
    if (!inBonus) {
      for (const e of this.level.enemies) {
        if (e.x + e.w < this.camX - 60 || e.x > this.camX + this.viewW + 60) continue;
        const gy = findGroundY(e.x + e.w / 2, e.y + e.h);
        if (gy !== null) {
          drawContactShadow(ctx, e.x + e.w / 2, gy, e.w * 0.58, gy - (e.y + e.h));
        }
        drawEnemy(ctx, e, this.time);
      }
      if (this.level.boss.active || this.level.boss.x < this.camX + this.viewW + 120) {
        const b = this.level.boss;
        const gy = findGroundY(b.x + b.w / 2, b.y + b.h);
        if (gy !== null) {
          drawContactShadow(ctx, b.x + b.w / 2, gy, b.w * 0.56, gy - (b.y + b.h));
        }
        drawBoss(ctx, b, this.time);
      }
    }

    // Hero with real-time dynamic contact shadow
    if (this.gameState !== 'TITLE') {
      const pgy = findGroundY(this.player.x + this.player.w / 2, this.player.y + this.player.h);
      if (pgy !== null && !this.player.dead) {
        drawContactShadow(
          ctx,
          this.player.x + this.player.w / 2,
          pgy,
          24,
          pgy - (this.player.y + this.player.h)
        );
      }
      drawPlayer(ctx, this.player, this.time, this.input.down);
    }

    // Projectiles with velocity motion-blur streaks & additive emissive bloom
    for (const pr of this.projectiles) {
      ctx.save();
      if (pr.kind === 'laser') {
        drawEmissiveGlow(ctx, pr.x, pr.y, 24, pr.color, 0.45);
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pr.prevX - pr.vx * 0.032, pr.prevY - pr.vy * 0.032);
        ctx.lineTo(pr.x, pr.y);
        ctx.stroke();
        ctx.strokeStyle = pr.accent;
        ctx.lineWidth = 3.2;
        ctx.stroke();
      } else if (pr.kind === 'rocket' || pr.kind === 'missile') {
        // Motion thrust glow behind warhead
        drawEmissiveGlow(ctx, pr.x - pr.vx * 0.015, pr.y - pr.vy * 0.015, 22, pr.kind === 'missile' ? '#4ade80' : '#f97316', 0.42);
        ctx.translate(pr.x, pr.y);
        ctx.rotate(Math.atan2(pr.vy, pr.vx));
        ctx.fillStyle = pr.kind === 'missile' ? '#14532d' : '#334155';
        ctx.strokeStyle = '#131926';
        ctx.lineWidth = 2;
        ctx.fillRect(-10, -5, 18, 10);
        ctx.strokeRect(-10, -5, 18, 10);
        ctx.fillStyle = pr.kind === 'missile' ? '#4ade80' : '#ef4444';
        ctx.beginPath();
        ctx.moveTo(8, -6);
        ctx.lineTo(16, 0);
        ctx.lineTo(8, 6);
        ctx.closePath();
        ctx.fill();
      } else if (pr.kind === 'plasma_orb') {
        drawEmissiveGlow(ctx, pr.x, pr.y, pr.radius * 2.5, '#a855f7', 0.52);
        ctx.fillStyle = '#c084fc';
        ctx.strokeStyle = '#3b0764';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#faf5ff';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius * 0.48, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'fireball') {
        drawEmissiveGlow(ctx, pr.x, pr.y, pr.radius * 2.4, '#f97316', 0.52);
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius * 1.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius * 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'ultimate_wave') {
        drawEmissiveGlow(ctx, pr.x, pr.y, pr.radius * 2.8, '#facc15', 0.58);
        ctx.translate(pr.x, pr.y);
        ctx.rotate(Math.atan2(pr.vy, pr.vx));
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr.radius * 1.35, pr.radius * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(2, 0, pr.radius * 0.75, pr.radius * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.fromPlayer) {
        // Iconic elongated glowing yellow-orange Metal Slug arcade tracer slug (no heavy radial gradient per bullet!)
        const ang = Math.atan2(pr.vy, pr.vx);
        const slugLen = Math.max(14, pr.radius * 3.1);
        ctx.translate(pr.x, pr.y);
        ctx.rotate(ang);
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.ellipse(0, 0, slugLen * 0.62, pr.radius * 1.12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.ellipse(slugLen * 0.08, 0, slugLen * 0.46, pr.radius * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(slugLen * 0.16, 0, slugLen * 0.24, pr.radius * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Subtle velocity motion-blur tracer for fast enemy shots
        if (Math.hypot(pr.vx, pr.vy) > 450) {
          ctx.strokeStyle = pr.color;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = pr.radius * 1.1;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pr.prevX - pr.vx * 0.015, pr.prevY - pr.vy * 0.015);
          ctx.lineTo(pr.x, pr.y);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = pr.color;
        ctx.strokeStyle = '#131926';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pr.accent;
        ctx.beginPath();
        ctx.arc(pr.x - 1, pr.y - 1, pr.radius * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Grenades
    for (const g of this.grenades) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.rotation);
      const blink = g.fuse < 0.55 && Math.floor(this.time * 22) % 2 === 0;
      if (blink) {
        drawEmissiveGlow(ctx, 0, 0, 22, '#ef4444', 0.55);
      }
      ctx.fillStyle = blink ? '#ef4444' : '#4d7c0f';
      ctx.strokeStyle = '#131926';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, g.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-3, -g.radius - 3, 6, 4);
      ctx.restore();
    }

    // Pooled particles with soft shaded smoke & glowing sparks
    for (const pt of this.particles) {
      if (!pt.active) continue;
      const t = 1 - pt.life / pt.maxLife;
      const sz = pt.size + (pt.endSize - pt.size) * t;
      ctx.save();
      ctx.globalAlpha = pt.kind === 'smoke' ? (1 - t) * 0.48 : Math.max(0, 1 - t);
      if (pt.kind === 'ring') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1, 6 * (1 - t));
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, sz, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === 'square' || pt.kind === 'casing') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rotation);
        ctx.fillStyle = pt.color;
        ctx.fillRect(-sz / 2, -sz / (pt.kind === 'casing' ? 3.5 : 2), sz, pt.kind === 'casing' ? sz * 0.55 : sz);
      } else if (pt.kind === 'smoke') {
        const r = Math.max(2, sz / 2);
        const sg = ctx.createRadialGradient(pt.x, pt.y, r * 0.12, pt.x, pt.y, r);
        sg.addColorStop(0, pt.color);
        sg.addColorStop(1, 'rgba(15,23,42,0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1, sz / 2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating combat / loot popups
    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = clamp(ft.life / (ft.maxLife * 0.5), 0, 1);
      ctx.font = `800 ${Math.round(18 * ft.scale)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#131926';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    // Cinematic filmic color grading, dynamic atmospheric tint & soft vignette
    drawPostProcessGrade(ctx, this.viewW, this.viewH, this.level.biome, this.time, inBonus);

    // Smooth circular iris wipe transition when entering/exiting underground pipe
    if (this.pipeFadeProgress > 0.01) {
      const f = this.pipeFadeProgress;
      const focusX = clamp(this.player.x + this.player.w * 0.5 - this.camX, 0, this.viewW);
      const focusY = clamp(this.player.y + this.player.h * 0.5 - this.camY, 0, this.viewH);
      const maxR = Math.hypot(this.viewW, this.viewH);
      const radius = Math.max(0, maxR * (1 - f * f));
      ctx.save();
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.rect(0, 0, this.viewW, this.viewH);
      if (radius > 1) {
        ctx.arc(focusX, focusY, radius, 0, Math.PI * 2, true);
      }
      ctx.fill();
      ctx.restore();
    }

    // Screen-space tactical aim crosshair when playing on PC
    if (this.gameState === 'PLAYING' && this.input.mouseActive && !this.input.touchActive) {
      const mx = this.input.mouseX;
      const my = this.input.mouseY;
      ctx.save();
      ctx.translate(mx, my);
      ctx.strokeStyle = '#131926';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.moveTo(-18, 0);
      ctx.lineTo(-7, 0);
      ctx.moveTo(7, 0);
      ctx.lineTo(18, 0);
      ctx.moveTo(0, -18);
      ctx.lineTo(0, -7);
      ctx.moveTo(0, 7);
      ctx.lineTo(0, 18);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private emitHud(): void {
    const p = this.player;
    const b = this.level.boss;
    this.onHudUpdate({
      gameState: this.gameState,
      levelIndex: this.level.index,
      levelNumber: this.level.number,
      totalLevels: TOTAL_LEVELS,
      levelName: this.level.name,
      biome: this.level.biome,
      objective: this.level.objective,
      storyBeat: this.level.storyBeat,
      hp: Math.max(0, Math.round(p.hp)),
      maxHp: p.maxHp,
      displayHp: Math.max(0, Math.round(p.displayHp)),
      damageFlash: p.damageFlashTimer,
      lives: p.lives,
      fuel: Math.round(p.fuel),
      maxFuel: p.maxFuel,
      jetpackOverheat: p.jetpackOverheat,
      shieldActive: p.shieldTimer > 0,
      powerBoostActive: p.powerBoostTimer > 0,
      score: this.score,
      highScore: Math.max(this.save.highScore, this.score),
      coins: this.coins,
      totalCoinsCollected: this.totalCoinsCollected,
      rescues: this.rescues,
      totalRescues: this.totalRescues,
      enemiesDefeated: this.enemiesDefeated,
      weapon: p.weapon,
      unlockedWeapons: [...p.unlockedWeapons],
      ammo: { ...p.ammo },
      cooldowns: { ...p.cooldowns },
      grenades: p.grenades,
      maxGrenades: p.maxGrenades,
      specialCooldown: Number(p.specialCooldown.toFixed(1)),
      specialMaxCooldown: p.specialMaxCooldown,
      nearPipePrompt: p.nearPipePrompt,
      muted: this.save.muted,
      inBonusZone: p.activeZone === 'bonus',
      progress: clamp(p.x / Math.max(1, this.level.bossTriggerX), 0, 1),
      boss: b.active
        ? {
            name: b.name,
            subtitle: b.subtitle,
            hp: Math.max(0, Math.round(b.hp)),
            maxHp: b.maxHp,
            phase: b.phase,
            active: b.active,
            defeated: b.defeated,
          }
        : null,
      levelTime: this.levelTime,
      hasCheckpoint: this.hasCheckpoint,
      unlockedLevels: TOTAL_LEVELS,
      secretFound: this.secretFound,
      bannerText: this.bannerText,
      showTouchControlsOverride: this.showTouchControlsOverride,
      graphicsQuality: this.graphicsQuality,
    });
  }
}
