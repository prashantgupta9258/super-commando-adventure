export type GameState =
  | 'TITLE'
  | 'LEVEL_INTRO'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_CLEAR'
  | 'VICTORY'
  | 'GAME_OVER';

export type GraphicsQuality = 'ultra' | 'balanced' | 'performance';

export type BiomeId =
  | 'jungle'
  | 'desert'
  | 'military'
  | 'snow'
  | 'fortress'
  | 'cave'
  | 'lava'
  | 'spaceship'
  | 'dark_base'
  | 'final_world';

/** All 9 equippable/triggerable gun & energy attacks (+ Grenade throw = 10 distinct attacks total!) */
export type WeaponId =
  | 'pistol'        // 1. Normal Gun Shooting
  | 'machine_gun'   // 2. Rapid Fire Attack
  | 'shotgun'       // 3. Shotgun Blast
  | 'laser'         // 4. Laser Beam Attack
  | 'rocket'        // 5. Rocket Launcher
  | 'plasma_blast'  // 7. Plasma Energy Blast
  | 'fireball'      // 8. Fireball Attack
  | 'missile'       // 9. Explosive Missile Attack (homing salvo)
  | 'ultimate';     // 10. Special Ultimate Power Attack

export type EnemyKind =
  | 'soldier'
  | 'drone'
  | 'robot'
  | 'alien'
  | 'tank'
  | 'heavy_trooper'
  | 'flame_bot';

export type BossKind =
  | 'jungle_mech'
  | 'siege_tank'
  | 'gunship'
  | 'cavern_driller'
  | 'cryo_titan'
  | 'fortress_warden'
  | 'magma_golem'
  | 'alien_saucer'
  | 'dark_commander'
  | 'xeno_core';

export interface WeaponSpec {
  id: WeaponId;
  attackNumber: number;
  name: string;
  shortName: string;
  color: string;
  accent: string;
  damage: number;
  fireRate: number; // shots per second
  speed: number;
  pellets: number;
  spread: number; // radians
  ammoMax: number; // -1 for infinite
  startAmmo: number;
  pickupAmmo: number;
  radius: number;
  piercing?: boolean;
  explosiveRadius?: number;
  homing?: boolean;
  cooldown?: number; // extra per-attack cooldown (seconds)
  lifetime: number;
  recoil: number;
  muzzleColor: string;
}

export interface ControllerInfo {
  id: string;
  name: string;
  function: string;
  pcKeys: string;
  mobileControl: string;
  icon:
    | 'move'
    | 'jump'
    | 'shoot'
    | 'weapon'
    | 'special'
    | 'grenade'
    | 'jetpack'
    | 'health'
    | 'pause'
    | 'interact';
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type PlatformStyle =
  | 'ground'
  | 'brick'
  | 'steel'
  | 'sandstone'
  | 'crystal'
  | 'ice'
  | 'alien'
  | 'lava_rock'
  | 'fortress'
  | 'dark_steel'
  | 'bridge'
  | 'moving';

export interface Platform extends Rect {
  id: string;
  style: PlatformStyle;
  oneWay?: boolean;
  isMoving?: boolean;
  originX?: number;
  originY?: number;
  moveDx?: number;
  moveDy?: number;
  moveSpeed?: number;
  phase?: number;
  vx?: number;
  vy?: number;
  crumble?: boolean;
  crumbleTimer?: number;
  respawnTimer?: number;
  broken?: boolean;
}

export type BlockReward =
  | 'coin'
  | 'multi_coin'
  | 'medkit'
  | 'extra_life'
  | 'weapon_random'
  | 'grenade_pack'
  | 'shield'
  | 'power_boost';

export interface BonusBlock extends Rect {
  id: string;
  kind: 'question' | 'brick';
  reward?: BlockReward;
  hitsLeft: number;
  used: boolean;
  bumpOffset: number;
  bumpVel: number;
  broken?: boolean;
}

export interface WarpPipe extends Rect {
  id: string;
  targetX: number;
  targetY: number;
  direction: 'down' | 'up';
  color: string;
  label?: string;
  isBonusEntrance?: boolean;
  isBonusExit?: boolean;
  targetZone?: 'main' | 'bonus';
}

export interface SpringPad extends Rect {
  id: string;
  power: number;
  compress: number;
}

export interface DestructibleProp extends Rect {
  id: string;
  kind: 'barrel' | 'crate' | 'chest';
  hp: number;
  maxHp: number;
  opened?: boolean;
  hitFlash: number;
  reward?: BlockReward;
  weaponDrop?: WeaponId;
  explodes?: boolean;
}

export interface HazardZone extends Rect {
  id: string;
  kind: 'lava' | 'acid' | 'spikes' | 'pit';
  damage: number;
}

export interface Checkpoint {
  id: string;
  x: number;
  y: number;
  activated: boolean;
  flagHeight: number;
}

export interface Prisoner {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  freed: boolean;
  saluteTimer: number;
  dropWeapon?: WeaponId;
  bobPhase: number;
  fadeTimer: number;
}

export interface Pickup {
  id: number;
  kind:
    | 'coin'
    | 'gem'
    | 'medkit'
    | 'extra_life'
    | 'grenade'
    | 'fuel'
    | 'weapon'
    | 'shield';
  weaponId?: WeaponId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  value: number;
  bobPhase: number;
  life: number;
  grounded: boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  aimAngle: number;
  grounded: boolean;
  onIce: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  hp: number;
  maxHp: number;
  displayHp: number; // Smoothly animated trailing HP indicator
  lives: number;
  fuel: number;
  maxFuel: number;
  jetpacking: boolean;
  jetpackOverheat: boolean;
  shieldTimer: number;
  powerBoostTimer: number;
  invulnTimer: number;
  hurtTimer: number;
  damageFlashTimer: number;
  dead: boolean;
  respawnTimer: number;
  weapon: WeaponId;
  unlockedWeapons: WeaponId[];
  ammo: Record<WeaponId, number>;
  cooldowns: Record<WeaponId, number>;
  grenades: number;
  maxGrenades: number;
  fireCooldown: number;
  grenadeCooldown: number;
  specialCooldown: number;
  specialMaxCooldown: number;
  throwAnimTimer: number;
  specialAnimTimer: number;
  recoilOffset: number;
  squashX: number;
  squashY: number;
  runCycle: number;
  bandanaPoints: Array<{ x: number; y: number }>;
  activeZone: 'main' | 'bonus';
  pipeCooldown: number;
  pipeWarpTimer: number;
  pipeWarpTarget: { x: number; y: number; zone: 'main' | 'bonus' } | null;
  pipeWarpDir: 'down' | 'up';
  standPlatformId: string | null;
  nearPipePrompt: boolean;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  facing: 1 | -1;
  patrolMinX: number;
  patrolMaxX: number;
  originY: number;
  state: 'patrol' | 'windup' | 'attack' | 'recover';
  stateTimer: number;
  attackCooldown: number;
  hitFlash: number;
  animTime: number;
  grounded: boolean;
  scoreValue: number;
  aggroRange: number;
  aimAngle: number;
  damageValue: number;
  isBonus?: boolean;
}

export interface BossState {
  kind: BossKind;
  name: string;
  subtitle: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  facing: 1 | -1;
  arenaLeft: number;
  arenaRight: number;
  arenaFloor: number;
  active: boolean;
  defeated: boolean;
  deathTimer: number;
  deathBurstTimer: number;
  hitFlash: number;
  animTime: number;
  attackPattern: number;
  state: 'intro' | 'idle' | 'windup' | 'attack' | 'leap' | 'charge' | 'recover';
  stateTimer: number;
  telegraphAngle: number;
  telegraphX: number;
  telegraphY: number;
  grounded: boolean;
  shieldActive?: boolean;
  damageValue: number;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  kind:
    | 'bullet'
    | 'pellet'
    | 'laser'
    | 'rocket'
    | 'plasma_orb'
    | 'fireball'
    | 'missile'
    | 'ultimate_wave'
    | 'enemy_bullet'
    | 'plasma'
    | 'mortar'
    | 'ice'
    | 'beam_orb';
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  accent: string;
  life: number;
  maxLife: number;
  gravity: number;
  piercing?: boolean;
  homing?: boolean;
  explosiveRadius?: number;
  hitIds?: Set<string>;
}

export interface Grenade {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  fuse: number;
  maxFuse: number;
  rotation: number;
  bounces: number;
  damage: number;
  blastRadius: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  endSize: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
  drag: number;
  kind: 'circle' | 'square' | 'ring' | 'spark' | 'smoke' | 'casing' | 'text_star';
  rotation: number;
  rotSpeed: number;
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface Decoration {
  x: number;
  y: number;
  kind:
    | 'palm'
    | 'fern'
    | 'ruin_pillar'
    | 'radar'
    | 'sandbag'
    | 'cactus'
    | 'oil_rig'
    | 'crystal'
    | 'stalagmite'
    | 'pine'
    | 'snow_rock'
    | 'ufo_tube'
    | 'warning_sign'
    | 'torch'
    | 'fort_banner'
    | 'lava_geyser'
    | 'dark_obelisk'
    | 'exit_portal';
  scale: number;
  zone?: 'main' | 'bonus';
}

export interface LevelData {
  index: number; // 0..9
  number: number; // 1..10
  biome: BiomeId;
  name: string;
  objective: string;
  storyBeat: string;
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  floorY: number;
  bossTriggerX: number;
  bonusOffsetY: number;
  bonusPlatforms: Platform[];
  bonusBlocks: BonusBlock[];
  bonusProps: DestructibleProp[];
  bonusPickups: Pickup[];
  platforms: Platform[];
  blocks: BonusBlock[];
  pipes: WarpPipe[];
  springs: SpringPad[];
  props: DestructibleProp[];
  hazards: HazardZone[];
  checkpoints: Checkpoint[];
  prisoners: Prisoner[];
  pickups: Pickup[];
  enemies: Enemy[];
  boss: BossState;
  decorations: Decoration[];
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  shootHeld: boolean;
  jetpackHeld: boolean;
  grenadeJustPressed: boolean;
  specialJustPressed: boolean;
  switchWeaponJustPressed: boolean;
  selectWeaponIndex: number | null;
  mouseX: number;
  mouseY: number;
  mouseActive: boolean;
  touchActive: boolean;
  touchAimDirX: number;
  touchAimDirY: number;
  touchAimStickActive: boolean;
}

export interface HudSnapshot {
  gameState: GameState;
  levelIndex: number;
  levelNumber: number;
  totalLevels: number;
  levelName: string;
  biome: BiomeId;
  objective: string;
  storyBeat: string;
  hp: number;
  maxHp: number;
  displayHp: number;
  damageFlash: number;
  lives: number;
  fuel: number;
  maxFuel: number;
  jetpackOverheat: boolean;
  shieldActive: boolean;
  powerBoostActive: boolean;
  score: number;
  highScore: number;
  coins: number;
  totalCoinsCollected: number;
  rescues: number;
  totalRescues: number;
  enemiesDefeated: number;
  weapon: WeaponId;
  unlockedWeapons: WeaponId[];
  ammo: Record<WeaponId, number>;
  cooldowns: Record<WeaponId, number>;
  grenades: number;
  maxGrenades: number;
  specialCooldown: number;
  specialMaxCooldown: number;
  nearPipePrompt: boolean;
  muted: boolean;
  inBonusZone: boolean;
  progress: number;
  boss: {
    name: string;
    subtitle: string;
    hp: number;
    maxHp: number;
    phase: number;
    active: boolean;
    defeated: boolean;
  } | null;
  levelTime: number;
  hasCheckpoint: boolean;
  unlockedLevels: number;
  secretFound: boolean;
  bannerText: string | null;
  showTouchControlsOverride: boolean | null;
  graphicsQuality: GraphicsQuality;
}

export interface SaveData {
  highScore: number;
  unlockedLevels: number; // Always 10 (all unlocked from start)
  totalCoins: number;
  muted: boolean;
  graphicsQuality?: GraphicsQuality;
}
