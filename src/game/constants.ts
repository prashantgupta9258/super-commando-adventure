import { BiomeId, ControllerInfo, SaveData, WeaponId, WeaponSpec } from './types';

export const SAVE_STORAGE_KEY = 'super_commando_adventure_save_v2';

// Player Health: 10X (1000 HP)
export const PLAYER_BASE_HP = 100;
export const PLAYER_HEALTH_MULTIPLIER = 10;
export const PLAYER_MAX_HP = PLAYER_BASE_HP * PLAYER_HEALTH_MULTIPLIER; // 1000
export const MEDKIT_HEAL_AMOUNT = 200;
export const CHECKPOINT_HEAL_AMOUNT = 150;
export const SPECIAL_ULTIMATE_COOLDOWN = 8.5;
export const STARTING_GRENADES = 20;
export const MAX_GRENADES = 40;

export const TOTAL_LEVELS = 10;

export const GRAVITY = 1580;
export const MAX_FALL_SPEED = 860;
export const PLAYER_MOVE_SPEED = 325;
export const PLAYER_GROUND_ACCEL = 2700;
export const PLAYER_AIR_ACCEL = 2000;
export const PLAYER_ICE_ACCEL = 840;
export const PLAYER_JUMP_VELOCITY = -630;
export const PLAYER_COYOTE_TIME = 0.13;
export const PLAYER_JUMP_BUFFER = 0.14;
export const JETPACK_THRUST = 2380;
export const JETPACK_MAX_UP_SPEED = -405;
export const JETPACK_BURN_RATE = 44;
export const JETPACK_RECHARGE_GROUND = 64;
export const JETPACK_RECHARGE_AIR = 16;
export const PLAYER_WIDTH = 30;
export const PLAYER_HEIGHT = 48;

/** All 9 equippable attacks (+ Grenade Throw via G / Touch Button = 10 distinct functional attacks!) */
export const WEAPON_ORDER: WeaponId[] = [
  'pistol',
  'machine_gun',
  'shotgun',
  'laser',
  'rocket',
  'plasma_blast',
  'fireball',
  'missile',
  'ultimate',
];

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  pistol: {
    id: 'pistol',
    attackNumber: 1,
    name: 'Normal Gun Shooting',
    shortName: 'GUN',
    color: '#cbd5e1',
    accent: '#fbbf24',
    damage: 28,
    fireRate: 5.8,
    speed: 820,
    pellets: 1,
    spread: 0.02,
    ammoMax: -1,
    startAmmo: -1,
    pickupAmmo: 0,
    radius: 5.5,
    lifetime: 1.25,
    recoil: 3,
    muzzleColor: '#fde047',
  },
  machine_gun: {
    id: 'machine_gun',
    attackNumber: 2,
    name: 'Rapid Fire Attack',
    shortName: 'RAPID',
    color: '#f59e0b',
    accent: '#fef08a',
    damage: 22,
    fireRate: 14.5,
    speed: 920,
    pellets: 1,
    spread: 0.06,
    ammoMax: 450,
    startAmmo: 320,
    pickupAmmo: 140,
    radius: 5,
    lifetime: 1.15,
    recoil: 3.5,
    muzzleColor: '#fb923c',
  },
  shotgun: {
    id: 'shotgun',
    attackNumber: 3,
    name: 'Shotgun Blast',
    shortName: 'SHOTGUN',
    color: '#ef4444',
    accent: '#fed7aa',
    damage: 24,
    fireRate: 2.3,
    speed: 790,
    pellets: 6,
    spread: 0.36,
    ammoMax: 120,
    startAmmo: 60,
    pickupAmmo: 30,
    radius: 5.5,
    lifetime: 0.58,
    recoil: 8,
    muzzleColor: '#ffedd5',
  },
  laser: {
    id: 'laser',
    attackNumber: 4,
    name: 'Laser Beam Attack',
    shortName: 'LASER',
    color: '#06b6d4',
    accent: '#cffafe',
    damage: 44,
    fireRate: 7.4,
    speed: 1180,
    pellets: 1,
    spread: 0.01,
    ammoMax: 180,
    startAmmo: 90,
    pickupAmmo: 45,
    radius: 7.5,
    piercing: true,
    lifetime: 1.1,
    recoil: 4,
    muzzleColor: '#67e8f9',
  },
  rocket: {
    id: 'rocket',
    attackNumber: 5,
    name: 'Rocket Launcher',
    shortName: 'ROCKET',
    color: '#f97316',
    accent: '#fef08a',
    damage: 116,
    fireRate: 1.5,
    speed: 620,
    pellets: 1,
    spread: 0.02,
    ammoMax: 60,
    startAmmo: 28,
    pickupAmmo: 14,
    radius: 9.5,
    explosiveRadius: 122,
    lifetime: 2.2,
    recoil: 10,
    muzzleColor: '#fb923c',
  },
  // Attack #6 is Grenade Throw (G key / Touch Bomb button)
  plasma_blast: {
    id: 'plasma_blast',
    attackNumber: 7,
    name: 'Plasma Energy Blast',
    shortName: 'PLASMA',
    color: '#a855f7',
    accent: '#e9d5ff',
    damage: 98,
    fireRate: 1.6,
    speed: 660,
    pellets: 1,
    spread: 0.015,
    ammoMax: -1,
    startAmmo: -1,
    pickupAmmo: 0,
    radius: 14,
    piercing: true,
    explosiveRadius: 96,
    cooldown: 1.4,
    lifetime: 1.45,
    recoil: 7,
    muzzleColor: '#d8b4fe',
  },
  fireball: {
    id: 'fireball',
    attackNumber: 8,
    name: 'Fireball Attack',
    shortName: 'FIRE',
    color: '#fb923c',
    accent: '#fef08a',
    damage: 62,
    fireRate: 1.8,
    speed: 610,
    pellets: 2,
    spread: 0.14,
    ammoMax: -1,
    startAmmo: -1,
    pickupAmmo: 0,
    radius: 11,
    explosiveRadius: 68,
    cooldown: 1.25,
    lifetime: 1.25,
    recoil: 6,
    muzzleColor: '#fdba74',
  },
  missile: {
    id: 'missile',
    attackNumber: 9,
    name: 'Explosive Missile Attack',
    shortName: 'MISSILE',
    color: '#22c55e',
    accent: '#bbf7d0',
    damage: 78,
    fireRate: 1.0,
    speed: 520,
    pellets: 3,
    spread: 0.55,
    ammoMax: -1,
    startAmmo: -1,
    pickupAmmo: 0,
    radius: 8,
    homing: true,
    explosiveRadius: 92,
    cooldown: 2.8,
    lifetime: 2.4,
    recoil: 8,
    muzzleColor: '#86efac',
  },
  ultimate: {
    id: 'ultimate',
    attackNumber: 10,
    name: 'Special Ultimate Power',
    shortName: 'ULTIMATE',
    color: '#facc15',
    accent: '#ffffff',
    damage: 240,
    fireRate: 1.0,
    speed: 920,
    pellets: 8,
    spread: Math.PI * 2,
    ammoMax: -1,
    startAmmo: -1,
    pickupAmmo: 0,
    radius: 16,
    piercing: true,
    explosiveRadius: 145,
    cooldown: SPECIAL_ULTIMATE_COOLDOWN,
    lifetime: 1.05,
    recoil: 12,
    muzzleColor: '#fef9c3',
  },
};

export const ALL_ATTACK_DESCRIPTIONS = [
  { num: 1, name: 'Normal Gun Shooting', key: '1', note: 'Infinite ammo · Fast single shots' },
  { num: 2, name: 'Rapid Fire Attack', key: '2', note: 'High-RPM heavy machine gun' },
  { num: 3, name: 'Shotgun Blast', key: '3', note: '6-pellet close-range spread' },
  { num: 4, name: 'Laser Beam Attack', key: '4', note: 'Piercing high-speed plasma beam' },
  { num: 5, name: 'Rocket Launcher', key: '5', note: 'Explosive warhead with big blast' },
  { num: 6, name: 'Grenade Throw', key: 'G', note: 'Bouncing arc bomb · Massive blast' },
  { num: 7, name: 'Plasma Energy Blast', key: '6', note: 'Piercing energy orb · 1.4s CD' },
  { num: 8, name: 'Fireball Attack', key: '7', note: 'Twin scorching fire wave · 1.25s CD' },
  { num: 9, name: 'Explosive Missile Attack', key: '8', note: '3 homing micro-missiles · 2.8s CD' },
  { num: 10, name: 'Special Ultimate Power', key: 'E / 9', note: 'Radial shockwave + 8 hyper beams · 8.5s CD' },
];

/** Exact registry of real implemented controllers in the game (auto-counted in UI!) */
export const CONTROLLERS_INFO: ControllerInfo[] = [
  {
    id: 'movement',
    name: 'Movement Controller',
    function: 'Move left and right',
    pcKeys: 'A / D or ← / →',
    mobileControl: 'Left / Right buttons',
    icon: 'move',
  },
  {
    id: 'jump',
    name: 'Jump Controller',
    function: 'Jump over obstacles',
    pcKeys: 'Space or W / ↑',
    mobileControl: 'Jump button',
    icon: 'jump',
  },
  {
    id: 'shooting',
    name: 'Shooting Controller',
    function: 'Shoot enemies & destructibles',
    pcKeys: 'Left Click / F / J',
    mobileControl: 'Fire button (auto-aim)',
    icon: 'shoot',
  },
  {
    id: 'weapon',
    name: 'Weapon Controller',
    function: 'Switch between 9 guns & powers',
    pcKeys: 'Q / 1–9 / Scroll Wheel',
    mobileControl: 'Weapon Switch button',
    icon: 'weapon',
  },
  {
    id: 'special',
    name: 'Special Attack Controller',
    function: 'Trigger Ultimate Power Attack',
    pcKeys: 'E or U',
    mobileControl: 'Special button',
    icon: 'special',
  },
  {
    id: 'grenade',
    name: 'Grenade Controller',
    function: 'Throw bouncing explosive grenades',
    pcKeys: 'G',
    mobileControl: 'Grenade button',
    icon: 'grenade',
  },
  {
    id: 'jetpack',
    name: 'Jetpack Controller',
    function: 'Fly and fight in mid-air',
    pcKeys: 'Shift',
    mobileControl: 'Jetpack (Fly) button',
    icon: 'jetpack',
  },
  {
    id: 'health',
    name: 'Health System',
    function: 'Manage 20× HP (2,000), shield & lives',
    pcKeys: 'Automatic HUD + Medkits',
    mobileControl: 'Top-left Health Bar',
    icon: 'health',
  },
  {
    id: 'pause',
    name: 'Pause Controller',
    function: 'Pause, restart, or change settings',
    pcKeys: 'Esc or P',
    mobileControl: 'Top-right Pause button',
    icon: 'pause',
  },
  {
    id: 'interaction',
    name: 'Interaction Controller',
    function: 'Enter secret pipes, chests & rescue POWs',
    pcKeys: 'S / ↓ on Pipe · Touch Props',
    mobileControl: 'Enter Pipe button on pipe',
    icon: 'interact',
  },
];

export interface BiomePalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sunColor: string;
  cloudColor: string;
  farHill: string;
  midHill: string;
  nearHill: string;
  groundTop: string;
  groundBody: string;
  groundDark: string;
  groundTrim: string;
  brickMain: string;
  brickShade: string;
  pipeColor: string;
  pipeHighlight: string;
  ambientKind: 'leaves' | 'sparks' | 'sand' | 'spores' | 'snow' | 'stars' | 'embers';
  ambientColor: string;
  accentHex: string;
  bonusBgTop: string;
  bonusBgBottom: string;
}

export const BIOME_PALETTES: Record<BiomeId, BiomePalette> = {
  // Gritty hand-painted Metal Slug X arcade palette across all 10 missions
  jungle: {
    skyTop: '#566452',
    skyMid: '#8a9170',
    skyBottom: '#cfc49e',
    sunColor: '#ffe7a8',
    cloudColor: '#d9d3bc',
    farHill: '#4d543c',
    midHill: '#3c452d',
    nearHill: '#2d3620',
    groundTop: '#6c7344',
    groundBody: '#6e5236',
    groundDark: '#412e1d',
    groundTrim: '#48542a',
    brickMain: '#9c7146',
    brickShade: '#5d4024',
    pipeColor: '#5c6943',
    pipeHighlight: '#9ea87a',
    ambientKind: 'leaves',
    ambientColor: '#b5b867',
    accentHex: '#d9a441',
    bonusBgTop: '#24291d',
    bonusBgBottom: '#3e422b',
  },
  desert: {
    skyTop: '#5e6270',
    skyMid: '#a38971',
    skyBottom: '#d9b584',
    sunColor: '#ffe2ad',
    cloudColor: '#e2d0b6',
    farHill: '#8d6c4d',
    midHill: '#755336',
    nearHill: '#573c25',
    groundTop: '#b88c5a',
    groundBody: '#8a5d36',
    groundDark: '#4d3119',
    groundTrim: '#d9b075',
    brickMain: '#ad7749',
    brickShade: '#694426',
    pipeColor: '#a67b44',
    pipeHighlight: '#e0bc7e',
    ambientKind: 'sand',
    ambientColor: '#d9b884',
    accentHex: '#e09b3d',
    bonusBgTop: '#2b2016',
    bonusBgBottom: '#4d3724',
  },
  military: {
    skyTop: '#4e5248',
    skyMid: '#787764',
    skyBottom: '#b0a587',
    sunColor: '#f5dba0',
    cloudColor: '#b8b3a2',
    farHill: '#4c4e43',
    midHill: '#3b3d33',
    nearHill: '#2b2d25',
    groundTop: '#6e6a5c',
    groundBody: '#48453c',
    groundDark: '#292722',
    groundTrim: '#e0a82e',
    brickMain: '#706859',
    brickShade: '#413c32',
    pipeColor: '#5c5b50',
    pipeHighlight: '#9c9888',
    ambientKind: 'sparks',
    ambientColor: '#f0b843',
    accentHex: '#e0a82e',
    bonusBgTop: '#1f221b',
    bonusBgBottom: '#35382c',
  },
  snow: {
    skyTop: '#6b5e63',
    skyMid: '#94837f',
    skyBottom: '#c9c1ba',
    sunColor: '#f5ece4',
    cloudColor: '#dfd8d2',
    farHill: '#6c5c5d',
    midHill: '#524445',
    nearHill: '#3e3333',
    groundTop: '#d4d8dc',
    groundBody: '#6e584a',
    groundDark: '#3f3128',
    groundTrim: '#b0a49b',
    brickMain: '#806452',
    brickShade: '#4b382d',
    pipeColor: '#6d6b66',
    pipeHighlight: '#c4c2bd',
    ambientKind: 'snow',
    ambientColor: '#eceae6',
    accentHex: '#c9a66b',
    bonusBgTop: '#292324',
    bonusBgBottom: '#423938',
  },
  fortress: {
    skyTop: '#332433',
    skyMid: '#5c3c4c',
    skyBottom: '#8f5a4d',
    sunColor: '#f2b88f',
    cloudColor: '#6e5059',
    farHill: '#402c3d',
    midHill: '#2f202d',
    nearHill: '#211620',
    groundTop: '#6d5e69',
    groundBody: '#4a3c45',
    groundDark: '#2a2026',
    groundTrim: '#b83c32',
    brickMain: '#704f47',
    brickShade: '#422c27',
    pipeColor: '#7a4942',
    pipeHighlight: '#ba8379',
    ambientKind: 'sparks',
    ambientColor: '#f08a4b',
    accentHex: '#d4523b',
    bonusBgTop: '#241821',
    bonusBgBottom: '#3d2836',
  },
  cave: {
    skyTop: '#2c301c',
    skyMid: '#4f5430',
    skyBottom: '#7c8044',
    sunColor: '#d9d48c',
    cloudColor: '#5c6138',
    farHill: '#383d23',
    midHill: '#2b2f1a',
    nearHill: '#1d2011',
    groundTop: '#808245',
    groundBody: '#4e4f2d',
    groundDark: '#2b2c17',
    groundTrim: '#b5ad5c',
    brickMain: '#69683d',
    brickShade: '#3d3c22',
    pipeColor: '#52573e',
    pipeHighlight: '#949974',
    ambientKind: 'spores',
    ambientColor: '#cfd17d',
    accentHex: '#c7b84e',
    bonusBgTop: '#1c1f12',
    bonusBgBottom: '#33381f',
  },
  lava: {
    skyTop: '#2e1510',
    skyMid: '#632918',
    skyBottom: '#bf5620',
    sunColor: '#ffd478',
    cloudColor: '#4f2218',
    farHill: '#421912',
    midHill: '#2e110c',
    nearHill: '#1c0a07',
    groundTop: '#cc6828',
    groundBody: '#4a2b20',
    groundDark: '#26140f',
    groundTrim: '#f0b843',
    brickMain: '#733c23',
    brickShade: '#3d1e11',
    pipeColor: '#8c4420',
    pipeHighlight: '#d98c54',
    ambientKind: 'embers',
    ambientColor: '#f5b851',
    accentHex: '#e06c24',
    bonusBgTop: '#21100b',
    bonusBgBottom: '#3d1c12',
  },
  spaceship: {
    skyTop: '#1a1f29',
    skyMid: '#31394a',
    skyBottom: '#575866',
    sunColor: '#e8c47e',
    cloudColor: '#464d5e',
    farHill: '#2a3140',
    midHill: '#1f2530',
    nearHill: '#151921',
    groundTop: '#646c7a',
    groundBody: '#3d434f',
    groundDark: '#22262e',
    groundTrim: '#d9a441',
    brickMain: '#525866',
    brickShade: '#30343d',
    pipeColor: '#5c6473',
    pipeHighlight: '#9aa4b5',
    ambientKind: 'sparks',
    ambientColor: '#f0c46c',
    accentHex: '#e0a82e',
    bonusBgTop: '#181c24',
    bonusBgBottom: '#2d323e',
  },
  dark_base: {
    skyTop: '#1f212b',
    skyMid: '#34364a',
    skyBottom: '#544a5e',
    sunColor: '#e6b88a',
    cloudColor: '#3f3d4d',
    farHill: '#262736',
    midHill: '#1c1d29',
    nearHill: '#12131c',
    groundTop: '#69666e',
    groundBody: '#3b3940',
    groundDark: '#201f24',
    groundTrim: '#d4523b',
    brickMain: '#4f4a52',
    brickShade: '#2c292e',
    pipeColor: '#66504e',
    pipeHighlight: '#a68783',
    ambientKind: 'sparks',
    ambientColor: '#f09456',
    accentHex: '#d4523b',
    bonusBgTop: '#15161c',
    bonusBgBottom: '#2a262e',
  },
  final_world: {
    skyTop: '#261822',
    skyMid: '#4f2930',
    skyBottom: '#9e532b',
    sunColor: '#ffe08a',
    cloudColor: '#593332',
    farHill: '#381e24',
    midHill: '#29151a',
    nearHill: '#1a0c10',
    groundTop: '#b08646',
    groundBody: '#4a3538',
    groundDark: '#261a1c',
    groundTrim: '#e0a82e',
    brickMain: '#6e4c3d',
    brickShade: '#3d281f',
    pipeColor: '#8c6b3f',
    pipeHighlight: '#d9b575',
    ambientKind: 'embers',
    ambientColor: '#ffd478',
    accentHex: '#e0a82e',
    bonusBgTop: '#1f1218',
    bonusBgBottom: '#3b2126',
  },
};

export const LEVEL_META: Array<{
  number: number;
  biome: BiomeId;
  name: string;
  bossName: string;
  objective: string;
  storyBeat: string;
}> = [
  {
    number: 1,
    biome: 'jungle',
    name: 'Jungle Adventure',
    bossName: 'IRON VIPER',
    objective: 'Breach the emerald outpost and destroy the Iron Viper mech.',
    storyBeat: 'Hostile dropships seized the jungle valley. All 10 weapons are ready—lead the assault!',
  },
  {
    number: 2,
    biome: 'desert',
    name: 'Desert War',
    bossName: 'DUNE RAIDER',
    objective: 'Cross the golden dunes and shoot down the Dune Raider gunship.',
    storyBeat: 'Enemy armor convoys are advancing across the sandstone ridges. Watch the skies!',
  },
  {
    number: 3,
    biome: 'military',
    name: 'Military Base',
    bossName: 'IRONCLAD MK-IV',
    objective: 'Sabotage the compound and defeat the Ironclad MK-IV tank.',
    storyBeat: 'The enemy heavy tank division is mobilizing in Sector 3. Rescue captured allies along the way.',
  },
  {
    number: 4,
    biome: 'snow',
    name: 'Snow Mountain',
    bossName: 'CRYO TITAN',
    objective: 'Scale the frozen peaks and topple the Cryo Titan.',
    storyBeat: 'Blizzard winds guard the ridge fortress. Use your jetpack to conquer the icy chasms.',
  },
  {
    number: 5,
    biome: 'fortress',
    name: 'Enemy Fortress',
    bossName: 'FORTRESS WARDEN',
    objective: 'Storm the armored citadel and destroy the Fortress Warden.',
    storyBeat: 'Heavy turrets and steel gates protect the war factory. Unleash rockets and grenades!',
  },
  {
    number: 6,
    biome: 'cave',
    name: 'Underground Battle',
    bossName: 'CORE CRUSHER',
    objective: 'Survive the crystal cavern and shatter the Core Crusher.',
    storyBeat: 'Glowing subterranean tunnels hide the enemy drill network. Watch for acid pools!',
  },
  {
    number: 7,
    biome: 'lava',
    name: 'Lava World',
    bossName: 'MAGMA COLOSSUS',
    objective: 'Leap above the molten core and extinguish the Magma Colossus.',
    storyBeat: 'Volcanic magma fuels their super-weapons. Stay airborne with your jetpack and strike hard!',
  },
  {
    number: 8,
    biome: 'spaceship',
    name: 'Alien Invasion',
    bossName: 'XENO HARVESTER',
    objective: 'Board the invading fleet ship and wreck the Xeno Harvester.',
    storyBeat: 'The sky has split open with alien warships. Fight across anti-gravity energy bridges!',
  },
  {
    number: 9,
    biome: 'dark_base',
    name: 'Dark Commander Base',
    bossName: 'DARK COMMANDER',
    objective: 'Infiltrate the shadow HQ and defeat the Dark Commander.',
    storyBeat: 'The mastermind behind the invasion awaits inside the obsidian bunker. Hold nothing back!',
  },
  {
    number: 10,
    biome: 'final_world',
    name: 'Final Boss World',
    bossName: 'OMEGA DREADNOUGHT',
    objective: 'Destroy the Omega Dreadnought and liberate the entire galaxy!',
    storyBeat: 'Final showdown, Super Commando! Use all 10 attacks to shatter the ultimate war core!',
  },
];

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) {
      return { highScore: 0, unlockedLevels: TOTAL_LEVELS, totalCoins: 0, muted: false };
    }
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const validQuality =
      parsed.graphicsQuality === 'ultra' ||
      parsed.graphicsQuality === 'balanced' ||
      parsed.graphicsQuality === 'performance'
        ? parsed.graphicsQuality
        : undefined;
    return {
      highScore: typeof parsed.highScore === 'number' ? Math.max(0, parsed.highScore) : 0,
      unlockedLevels: TOTAL_LEVELS, // ALL 10 levels always unlocked!
      totalCoins: typeof parsed.totalCoins === 'number' ? Math.max(0, parsed.totalCoins) : 0,
      muted: Boolean(parsed.muted),
      graphicsQuality: validQuality,
    };
  } catch {
    return { highScore: 0, unlockedLevels: TOTAL_LEVELS, totalCoins: 0, muted: false };
  }
}

export function writeSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(
      SAVE_STORAGE_KEY,
      JSON.stringify({ ...data, unlockedLevels: TOTAL_LEVELS })
    );
  } catch {
    // ignore storage quota errors
  }
}
