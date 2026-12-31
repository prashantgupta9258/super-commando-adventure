import { BIOME_PALETTES, LEVEL_META, TOTAL_LEVELS } from './constants';
import {
  BiomeId,
  BlockReward,
  BonusBlock,
  BossKind,
  BossState,
  Checkpoint,
  Decoration,
  DestructibleProp,
  Enemy,
  EnemyKind,
  HazardZone,
  LevelData,
  Pickup,
  Platform,
  PlatformStyle,
  Prisoner,
  SpringPad,
  WarpPipe,
  WeaponId,
} from './types';

let nextPickupId = 1;
let nextEnemyId = 1;

function makePickup(
  kind: Pickup['kind'],
  x: number,
  y: number,
  weaponId?: WeaponId,
  value = 1
): Pickup {
  return {
    id: nextPickupId++,
    kind,
    weaponId,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: kind === 'coin' ? 11 : 13,
    value,
    bobPhase: (x * 0.03 + y * 0.02) % (Math.PI * 2),
    life: 9999,
    grounded: true,
  };
}

function makeCoinArc(
  arr: Pickup[],
  startX: number,
  endX: number,
  baseY: number,
  arcHeight: number,
  count: number
): void {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = startX + (endX - startX) * t;
    const y = baseY - Math.sin(t * Math.PI) * arcHeight;
    arr.push(makePickup('coin', x, y));
  }
}

function makeEnemy(
  kind: EnemyKind,
  x: number,
  y: number,
  patrolSpan: number,
  diffMult: number
): Enemy {
  const stats: Record<
    EnemyKind,
    { w: number; h: number; hp: number; score: number; aggro: number; dmg: number }
  > = {
    soldier: { w: 28, h: 48, hp: 64, score: 150, aggro: 540, dmg: 65 },
    drone: { w: 38, h: 36, hp: 56, score: 200, aggro: 580, dmg: 75 },
    robot: { w: 44, h: 54, hp: 135, score: 350, aggro: 600, dmg: 95 },
    alien: { w: 36, h: 36, hp: 72, score: 220, aggro: 520, dmg: 80 },
    tank: { w: 80, h: 52, hp: 260, score: 650, aggro: 670, dmg: 145 },
    heavy_trooper: { w: 36, h: 54, hp: 165, score: 420, aggro: 620, dmg: 115 },
    flame_bot: { w: 42, h: 50, hp: 148, score: 380, aggro: 580, dmg: 108 },
  };
  const s = stats[kind];
  const scaledHp = Math.round(s.hp * diffMult);
  return {
    id: nextEnemyId++,
    kind,
    x,
    y: y - s.h,
    w: s.w,
    h: s.h,
    vx: 0,
    vy: 0,
    hp: scaledHp,
    maxHp: scaledHp,
    facing: -1,
    patrolMinX: x - patrolSpan,
    patrolMaxX: x + patrolSpan,
    originY: y - s.h,
    state: 'patrol',
    stateTimer: 0.6 + (x % 5) * 0.2,
    attackCooldown: 0.9 + (x % 3) * 0.3,
    hitFlash: 0,
    animTime: (x * 0.01) % 10,
    grounded: kind !== 'drone',
    scoreValue: s.score,
    aggroRange: s.aggro,
    aimAngle: Math.PI,
    damageValue: Math.round(s.dmg * (0.9 + diffMult * 0.22)),
  };
}

function makeBlock(
  id: string,
  kind: 'question' | 'brick',
  x: number,
  y: number,
  reward?: BlockReward
): BonusBlock {
  return {
    id,
    kind,
    x,
    y,
    w: 42,
    h: 42,
    reward,
    hitsLeft: reward === 'multi_coin' ? 5 : 1,
    used: false,
    bumpOffset: 0,
    bumpVel: 0,
    broken: false,
  };
}

function makeProp(
  id: string,
  kind: DestructibleProp['kind'],
  x: number,
  floorY: number,
  opts?: { reward?: BlockReward; weaponDrop?: WeaponId }
): DestructibleProp {
  const h = kind === 'barrel' ? 42 : kind === 'chest' ? 36 : 38;
  const w = kind === 'barrel' ? 30 : kind === 'chest' ? 48 : 38;
  return {
    id,
    kind,
    x,
    y: floorY - h,
    w,
    h,
    hp: kind === 'barrel' ? 28 : kind === 'crate' ? 32 : 9999,
    maxHp: kind === 'barrel' ? 28 : 32,
    hitFlash: 0,
    reward: opts?.reward,
    weaponDrop: opts?.weaponDrop,
    explodes: kind === 'barrel',
  };
}

function makeBoss(
  kind: BossKind,
  name: string,
  subtitle: string,
  arenaLeft: number,
  arenaRight: number,
  floorY: number,
  maxHp: number,
  damageValue: number
): BossState {
  const dims: Record<BossKind, { w: number; h: number }> = {
    jungle_mech: { w: 108, h: 140 },
    siege_tank: { w: 172, h: 124 },
    gunship: { w: 168, h: 118 },
    cavern_driller: { w: 136, h: 112 },
    cryo_titan: { w: 124, h: 164 },
    fortress_warden: { w: 126, h: 144 },
    magma_golem: { w: 130, h: 148 },
    alien_saucer: { w: 184, h: 98 },
    dark_commander: { w: 118, h: 146 },
    xeno_core: { w: 160, h: 152 },
  };
  const d = dims[kind];
  const isAir =
    kind === 'gunship' ||
    kind === 'xeno_core' ||
    kind === 'alien_saucer' ||
    kind === 'dark_commander';
  return {
    kind,
    name,
    subtitle,
    x: arenaRight - d.w - 90,
    y: isAir ? floorY - 310 : floorY - d.h,
    w: d.w,
    h: d.h,
    vx: 0,
    vy: 0,
    hp: Math.max(100, Math.round((maxHp * 25) / 3)),
    maxHp: Math.max(100, Math.round((maxHp * 25) / 3)),
    phase: 1,
    facing: -1,
    arenaLeft,
    arenaRight,
    arenaFloor: floorY,
    active: false,
    defeated: false,
    deathTimer: 2.3,
    deathBurstTimer: 0,
    hitFlash: 0,
    animTime: 0,
    attackPattern: 0,
    state: 'idle',
    stateTimer: 1.0,
    telegraphAngle: Math.PI,
    telegraphX: arenaLeft + 180,
    telegraphY: floorY - 80,
    grounded: !isAir,
    damageValue,
  };
}

export function buildLevel(levelIndex: number): LevelData {
  nextPickupId = 1;
  nextEnemyId = 1;

  const clamped = Math.max(0, Math.min(TOTAL_LEVELS - 1, levelIndex));
  const meta = LEVEL_META[clamped];
  const biome: BiomeId = meta.biome;
  const pal = BIOME_PALETTES[biome];
  const floorY = 620;
  const bonusOffsetY = 1400;
  const width = 4600 + clamped * 190;
  const diffMult = 1 + clamped * 0.13;

  const styleMap: Record<BiomeId, PlatformStyle> = {
    jungle: 'ground',
    desert: 'sandstone',
    military: 'steel',
    snow: 'ice',
    fortress: 'fortress',
    cave: 'crystal',
    lava: 'lava_rock',
    spaceship: 'alien',
    dark_base: 'dark_steel',
    final_world: 'alien',
  };
  const gStyle = styleMap[biome];

  const platforms: Platform[] = [];
  const blocks: BonusBlock[] = [];
  const pipes: WarpPipe[] = [];
  const springs: SpringPad[] = [];
  const props: DestructibleProp[] = [];
  const hazards: HazardZone[] = [];
  const checkpoints: Checkpoint[] = [];
  const prisoners: Prisoner[] = [];
  const pickups: Pickup[] = [];
  const enemies: Enemy[] = [];
  const decorations: Decoration[] = [];

  const bonusPlatforms: Platform[] = [];
  const bonusBlocks: BonusBlock[] = [];
  const bonusProps: DestructibleProp[] = [];
  const bonusPickups: Pickup[] = [];

  const arenaLeft = width - 1020;
  const arenaRight = width - 80;

  // --- 10 UNIQUE HAND-CRAFTED MAP LAYOUTS (Distinct ground, gaps, platforms & boss arenas) ---
  interface MapLayout {
    segs: Array<[number, number]>;
    gaps: Array<[number, number]>;
    elevated: Array<{
      x: number;
      y: number;
      w: number;
      h?: number;
      style?: Platform['style'];
      crumble?: boolean;
      moving?: { dx: number; dy: number; speed: number; phase: number };
    }>;
    arenaLedges: Array<[number, number, number]>; // [offsetFromArenaLeft, y, width]
  }

  const mapLayouts: MapLayout[] = [
    // Stage 1: Jungle Adventure — lush canopy bridges & balanced ruins
    {
      segs: [[0, 1080], [1220, 920], [2290, 980], [3400, 180]],
      gaps: [[1080, 140], [2140, 150], [3270, 130]],
      elevated: [
        { x: 320, y: 475, w: 210, style: 'brick' },
        { x: 640, y: 390, w: 190, style: 'bridge' },
        { x: 910, y: 450, w: 150, style: 'moving', moving: { dx: 0, dy: -115, speed: 1.5, phase: 0 } },
        { x: 1095, y: 500, w: 110, style: 'bridge', crumble: true },
        { x: 1370, y: 440, w: 240 },
        { x: 1710, y: 340, w: 210, style: 'bridge' },
        { x: 2040, y: 465, w: 140, style: 'moving', moving: { dx: 170, dy: -45, speed: 1.35, phase: 1.2 } },
        { x: 2410, y: 455, w: 250 },
        { x: 2770, y: 335, w: 210, style: 'bridge' },
        { x: 3090, y: 430, w: 170, style: 'moving', moving: { dx: 110, dy: 0, speed: 1.65, phase: 0.4 } },
        { x: 1850, y: 205, w: 240, style: 'brick' },
      ],
      arenaLedges: [[80, 460, 180], [410, 385, 190], [700, 460, 180]],
    },
    // Stage 2: Desert Storm — stepped sandstone dune islands & wide aerial gaps
    {
      segs: [[0, 820], [990, 620], [1780, 740], [2690, 640], [3440, 140]],
      gaps: [[820, 170], [1610, 170], [2520, 170], [3330, 110]],
      elevated: [
        { x: 240, y: 490, w: 180, style: 'brick' },
        { x: 470, y: 410, w: 180, style: 'brick' },
        { x: 830, y: 465, w: 130, style: 'bridge', crumble: true },
        { x: 1120, y: 350, w: 260, style: 'bridge' },
        { x: 1460, y: 440, w: 140, style: 'moving', moving: { dx: 140, dy: -90, speed: 1.45, phase: 0.3 } },
        { x: 1880, y: 470, w: 220, style: 'brick' },
        { x: 2140, y: 380, w: 220, style: 'brick' },
        { x: 2390, y: 290, w: 200, style: 'bridge' },
        { x: 2800, y: 425, w: 260 },
        { x: 3130, y: 335, w: 160, style: 'moving', moving: { dx: 120, dy: 0, speed: 1.8, phase: 0.9 } },
      ],
      arenaLedges: [[120, 420, 220], [600, 420, 220]],
    },
    // Stage 3: Military Base — fortified steel bunker decks & long highway run
    {
      segs: [[0, 1420], [1560, 1180], [2880, 700]],
      gaps: [[1420, 140], [2740, 140]],
      elevated: [
        { x: 280, y: 455, w: 320, style: 'steel' },
        { x: 690, y: 385, w: 320, style: 'steel' },
        { x: 1100, y: 315, w: 260, style: 'steel' },
        { x: 1410, y: 430, w: 150, style: 'moving', moving: { dx: 0, dy: -130, speed: 1.7, phase: 0.2 } },
        { x: 1680, y: 465, w: 360, style: 'steel' },
        { x: 2120, y: 360, w: 280, style: 'steel' },
        { x: 2480, y: 465, w: 200, style: 'bridge', crumble: true },
        { x: 2960, y: 410, w: 240, style: 'steel' },
        { x: 3260, y: 320, w: 200, style: 'steel' },
      ],
      arenaLedges: [[40, 470, 260], [340, 345, 260], [640, 470, 260]],
    },
    // Stage 4: Snow Peaks — alpine leap islands & high gliding lifts
    {
      segs: [[0, 720], [870, 520], [1540, 560], [2260, 520], [2940, 640]],
      gaps: [[720, 150], [1390, 150], [2100, 160], [2780, 160]],
      elevated: [
        { x: 260, y: 450, w: 190, style: 'ice' },
        { x: 520, y: 345, w: 170, style: 'ice' },
        { x: 750, y: 430, w: 110, style: 'bridge', crumble: true },
        { x: 980, y: 380, w: 240, style: 'ice' },
        { x: 1320, y: 440, w: 160, style: 'moving', moving: { dx: 120, dy: -110, speed: 1.55, phase: 0.5 } },
        { x: 1660, y: 320, w: 260, style: 'ice' },
        { x: 1980, y: 470, w: 130, style: 'bridge', crumble: true },
        { x: 2360, y: 390, w: 240, style: 'ice' },
        { x: 2660, y: 295, w: 180, style: 'moving', moving: { dx: 160, dy: 0, speed: 1.6, phase: 1.1 } },
        { x: 3040, y: 420, w: 240, style: 'ice' },
      ],
      arenaLedges: [[160, 360, 160], [390, 465, 160], [620, 360, 160]],
    },
    // Stage 5: Iron Fortress — vertical ramparts & twin skywalk corridors
    {
      segs: [[0, 960], [1120, 820], [2100, 820], [3080, 500]],
      gaps: [[960, 160], [1940, 160], [2920, 160]],
      elevated: [
        { x: 220, y: 470, w: 220, style: 'dark_steel' },
        { x: 500, y: 365, w: 220, style: 'dark_steel' },
        { x: 760, y: 260, w: 220, style: 'dark_steel' },
        { x: 1180, y: 470, w: 260, style: 'dark_steel' },
        { x: 1520, y: 345, w: 260, style: 'dark_steel' },
        { x: 1910, y: 420, w: 160, style: 'moving', moving: { dx: 0, dy: -155, speed: 1.75, phase: 0 } },
        { x: 2180, y: 290, w: 300, style: 'bridge' },
        { x: 2560, y: 410, w: 260, style: 'dark_steel' },
        { x: 2930, y: 480, w: 140, style: 'bridge', crumble: true },
        { x: 3180, y: 375, w: 260, style: 'dark_steel' },
      ],
      arenaLedges: [[60, 430, 170], [290, 330, 170], [520, 330, 170], [740, 430, 170]],
    },
    // Stage 6: Crystal Cave — staggered underground shelves & narrow gaps
    {
      segs: [[0, 1180], [1310, 680], [2120, 680], [2930, 650]],
      gaps: [[1180, 130], [1990, 130], [2800, 130]],
      elevated: [
        { x: 260, y: 440, w: 200, style: 'brick' },
        { x: 540, y: 320, w: 280, style: 'bridge' },
        { x: 900, y: 415, w: 190, style: 'brick' },
        { x: 1180, y: 495, w: 120, style: 'bridge', crumble: true },
        { x: 1420, y: 375, w: 240, style: 'moving', moving: { dx: 130, dy: -55, speed: 1.5, phase: 0.7 } },
        { x: 1760, y: 265, w: 260, style: 'brick' },
        { x: 2220, y: 465, w: 260 },
        { x: 2540, y: 350, w: 220, style: 'bridge' },
        { x: 3020, y: 455, w: 280 },
      ],
      arenaLedges: [[100, 480, 200], [360, 360, 220], [660, 480, 200]],
    },
    // Stage 7: Lava Volcano — rapid magma-crossing stepping stones & crumble bridges
    {
      segs: [[0, 680], [830, 460], [1440, 460], [2060, 460], [2680, 460], [3290, 290]],
      gaps: [[680, 150], [1290, 150], [1900, 160], [2520, 160], [3140, 150]],
      elevated: [
        { x: 240, y: 455, w: 200, style: 'lava_rock' },
        { x: 690, y: 485, w: 120, style: 'bridge', crumble: true },
        { x: 920, y: 365, w: 220, style: 'lava_rock' },
        { x: 1270, y: 440, w: 150, style: 'moving', moving: { dx: 0, dy: -135, speed: 1.9, phase: 0.1 } },
        { x: 1540, y: 390, w: 220, style: 'lava_rock' },
        { x: 1890, y: 480, w: 140, style: 'bridge', crumble: true },
        { x: 2150, y: 330, w: 240, style: 'lava_rock' },
        { x: 2510, y: 430, w: 150, style: 'moving', moving: { dx: 120, dy: -65, speed: 1.85, phase: 0.8 } },
        { x: 2770, y: 395, w: 220, style: 'lava_rock' },
        { x: 3140, y: 470, w: 130, style: 'bridge', crumble: true },
      ],
      arenaLedges: [[130, 420, 150], [380, 310, 180], [660, 420, 150]],
    },
    // Stage 8: Alien Spaceship — multi-tier floating energy decks & horizontal shuttles
    {
      segs: [[0, 900], [1080, 520], [1780, 520], [2480, 520], [3180, 400]],
      gaps: [[900, 180], [1600, 180], [2300, 180], [3000, 180]],
      elevated: [
        { x: 220, y: 465, w: 280, style: 'alien' },
        { x: 560, y: 330, w: 280, style: 'alien' },
        { x: 920, y: 410, w: 160, style: 'moving', moving: { dx: 150, dy: 0, speed: 1.9, phase: 0 } },
        { x: 1180, y: 295, w: 260, style: 'alien' },
        { x: 1620, y: 445, w: 150, style: 'moving', moving: { dx: 0, dy: -155, speed: 1.85, phase: 0.6 } },
        { x: 1880, y: 360, w: 280, style: 'alien' },
        { x: 2320, y: 465, w: 140, style: 'bridge', crumble: true },
        { x: 2560, y: 320, w: 260, style: 'alien' },
        { x: 3000, y: 420, w: 160, style: 'moving', moving: { dx: 140, dy: -45, speed: 2.0, phase: 1.3 } },
      ],
      arenaLedges: [[80, 355, 220], [380, 465, 220], [660, 355, 220]],
    },
    // Stage 9: Dark Base — stealth corridors with long sniper walkways
    {
      segs: [[0, 1280], [1440, 1020], [2620, 960]],
      gaps: [[1280, 160], [2460, 160]],
      elevated: [
        { x: 280, y: 475, w: 240, style: 'dark_steel' },
        { x: 600, y: 390, w: 340, style: 'dark_steel' },
        { x: 1000, y: 285, w: 240, style: 'dark_steel' },
        { x: 1290, y: 440, w: 130, style: 'bridge', crumble: true },
        { x: 1540, y: 440, w: 320, style: 'dark_steel' },
        { x: 1940, y: 330, w: 280, style: 'moving', moving: { dx: 120, dy: 0, speed: 1.9, phase: 0.4 } },
        { x: 2320, y: 465, w: 120, style: 'bridge', crumble: true },
        { x: 2740, y: 410, w: 300, style: 'dark_steel' },
        { x: 3120, y: 305, w: 280, style: 'dark_steel' },
      ],
      arenaLedges: [[60, 455, 200], [370, 300, 200], [680, 455, 200]],
    },
    // Stage 10: Final World — grand citadel gauntlet with triple-tier decks
    {
      segs: [[0, 760], [920, 620], [1700, 620], [2480, 620], [3260, 320]],
      gaps: [[760, 160], [1540, 160], [2320, 160], [3100, 160]],
      elevated: [
        { x: 200, y: 475, w: 200, style: 'alien' },
        { x: 450, y: 360, w: 200, style: 'alien' },
        { x: 750, y: 430, w: 150, style: 'moving', moving: { dx: 120, dy: -110, speed: 2.0, phase: 0 } },
        { x: 1020, y: 290, w: 260, style: 'dark_steel' },
        { x: 1360, y: 410, w: 200, style: 'bridge', crumble: true },
        { x: 1780, y: 465, w: 240, style: 'alien' },
        { x: 2080, y: 335, w: 240, style: 'dark_steel' },
        { x: 2460, y: 440, w: 150, style: 'moving', moving: { dx: 0, dy: -150, speed: 2.1, phase: 0.9 } },
        { x: 2680, y: 280, w: 280, style: 'alien' },
        { x: 3060, y: 430, w: 180, style: 'bridge', crumble: true },
      ],
      arenaLedges: [[40, 470, 170], [240, 345, 170], [440, 240, 170], [640, 345, 170], [790, 470, 150]],
    },
  ];

  const layout = mapLayouts[clamped] || mapLayouts[0];

  // --- UNIQUE GROUND SEGMENTS ---
  layout.segs.forEach(([sx, sw], idx) => {
    platforms.push({
      id: `g_${idx}`,
      x: sx,
      y: floorY,
      w: sw,
      h: 220,
      style: gStyle,
    });
  });

  platforms.push({
    id: 'g_boss',
    x: 3580,
    y: floorY,
    w: width - 3500,
    h: 220,
    style: gStyle,
  });

  // Biome-specific hazards aligned cleanly to each level's unique gaps
  const gapKind: HazardZone['kind'] =
    biome === 'lava' || biome === 'cave'
      ? 'lava'
      : biome === 'spaceship' || biome === 'dark_base' || biome === 'final_world'
      ? 'acid'
      : biome === 'military' || biome === 'fortress'
      ? 'spikes'
      : 'pit';

  layout.gaps.forEach(([gx, gw], idx) => {
    hazards.push({
      id: `hz_${idx + 1}`,
      x: gx,
      y: floorY + 72,
      w: gw,
      h: 48,
      kind: gapKind,
      damage: gapKind === 'pit' ? 9999 : 140,
    });
  });

  if (
    biome === 'military' ||
    biome === 'fortress' ||
    biome === 'cave' ||
    biome === 'lava' ||
    biome === 'dark_base' ||
    biome === 'final_world'
  ) {
    const spikeSeg = layout.segs[1] || layout.segs[0];
    hazards.push({
      id: 'hz_s1',
      x: spikeSeg[0] + Math.round(spikeSeg[1] * 0.42),
      y: floorY - 18,
      w: 68,
      h: 18,
      kind: biome === 'lava' ? 'lava' : 'spikes',
      damage: 110,
    });
    const spikeSeg2 = layout.segs[Math.min(2, layout.segs.length - 1)];
    hazards.push({
      id: 'hz_s2',
      x: spikeSeg2[0] + Math.round(spikeSeg2[1] * 0.55),
      y: floorY - 18,
      w: 72,
      h: 18,
      kind: biome === 'lava' ? 'lava' : 'spikes',
      damage: 120,
    });
  }

  // --- UNIQUE ELEVATED PLATFORMS, MOVING LIFTS & BOSS ARENA LEDGES ---
  layout.elevated.forEach((ep, idx) => {
    platforms.push({
      id: `p_${idx + 1}`,
      x: ep.x,
      y: ep.y,
      w: ep.w,
      h: ep.h ?? 26,
      style: ep.style ?? gStyle,
      oneWay: true,
      ...(ep.crumble ? { crumble: true, crumbleTimer: 0, respawnTimer: 0 } : {}),
      ...(ep.moving
        ? {
            isMoving: true,
            originX: ep.x,
            originY: ep.y,
            moveDx: ep.moving.dx,
            moveDy: ep.moving.dy,
            moveSpeed: ep.moving.speed,
            phase: ep.moving.phase,
          }
        : {}),
    });
  });

  layout.arenaLedges.forEach(([ox, ly, lw], idx) => {
    platforms.push({
      id: `p_ba${idx + 1}`,
      x: arenaLeft + ox,
      y: ly,
      w: lw,
      h: 24,
      style: gStyle,
      oneWay: true,
    });
  });

  // --- BONUS ? BLOCKS ---
  blocks.push(
    makeBlock('b_1', 'brick', 460, 405),
    makeBlock('b_2', 'question', 502, 405, 'coin'),
    makeBlock('b_3', 'question', 544, 405, 'weapon_random'),
    makeBlock('b_4', 'brick', 586, 405),
    makeBlock('b_5', 'question', 1430, 320, 'multi_coin'),
    makeBlock('b_6', 'question', 1472, 320, 'medkit'),
    makeBlock('b_7', 'question', 1940, 120, 'extra_life'),
    makeBlock('b_8', 'brick', 2480, 335),
    makeBlock('b_9', 'question', 2522, 335, 'shield'),
    makeBlock('b_10', 'question', 2564, 335, 'grenade_pack'),
    makeBlock('b_11', 'question', 3430, 470, 'power_boost')
  );

  // --- BOUNCE SPRINGS ---
  springs.push(
    { id: 'sp_1', x: 600, y: floorY - 24, w: 46, h: 24, power: -900, compress: 0 },
    { id: 'sp_2', x: 1645, y: floorY - 24, w: 46, h: 24, power: -920, compress: 0 },
    { id: 'sp_3', x: 2700, y: floorY - 24, w: 46, h: 24, power: -940, compress: 0 }
  );

  // --- SECRET WARP PIPE & BONUS TREASURE ROOM ---
  const pipeEntranceX = 815;
  const bonusFloorY = bonusOffsetY + 520;
  const bonusRoomStartX = 240;
  const bonusRoomW = 920;

  pipes.push(
    {
      id: 'pipe_secret_in',
      x: pipeEntranceX,
      y: floorY - 76,
      w: 76,
      h: 76,
      targetX: bonusRoomStartX + 100,
      targetY: bonusFloorY - 60,
      direction: 'down',
      color: pal.pipeColor,
      label: 'SECRET (↓)',
      isBonusEntrance: true,
      targetZone: 'bonus',
    },
    {
      id: 'pipe_deco',
      x: 2340,
      y: floorY - 64,
      w: 68,
      h: 64,
      targetX: 2340,
      targetY: floorY - 120,
      direction: 'down',
      color: pal.pipeColor,
    },
    {
      id: 'pipe_secret_out',
      x: bonusRoomStartX + bonusRoomW - 140,
      y: bonusFloorY - 76,
      w: 76,
      h: 76,
      targetX: pipeEntranceX + 115,
      targetY: floorY - 70,
      direction: 'up',
      color: pal.pipeColor,
      label: 'EXIT (↓)',
      isBonusExit: true,
      targetZone: 'main',
    }
  );

  bonusPlatforms.push(
    { id: 'bp_floor', x: bonusRoomStartX - 60, y: bonusFloorY, w: bonusRoomW + 120, h: 160, style: 'brick' },
    { id: 'bp_wall_l', x: bonusRoomStartX - 60, y: bonusOffsetY, w: 60, h: 680, style: 'brick' },
    { id: 'bp_wall_r', x: bonusRoomStartX + bonusRoomW, y: bonusOffsetY, w: 60, h: 680, style: 'brick' },
    { id: 'bp_ceil', x: bonusRoomStartX - 60, y: bonusOffsetY, w: bonusRoomW + 120, h: 48, style: 'brick' },
    { id: 'bp_mid', x: bonusRoomStartX + 260, y: bonusFloorY - 135, w: 300, h: 26, style: 'bridge', oneWay: true }
  );
  bonusBlocks.push(
    makeBlock('bb_1', 'question', bonusRoomStartX + 320, bonusFloorY - 260, 'extra_life'),
    makeBlock('bb_2', 'question', bonusRoomStartX + 380, bonusFloorY - 260, 'multi_coin'),
    makeBlock('bb_3', 'question', bonusRoomStartX + 440, bonusFloorY - 260, 'shield')
  );
  bonusProps.push(
    makeProp('b_chest', 'chest', bonusRoomStartX + 385, bonusFloorY - 135, {
      reward: 'power_boost',
      weaponDrop: clamped % 2 === 0 ? 'rocket' : 'laser',
    }),
    makeProp('b_crate1', 'crate', bonusRoomStartX + 210, bonusFloorY, { reward: 'grenade_pack' })
  );
  makeCoinArc(bonusPickups, bonusRoomStartX + 180, bonusRoomStartX + 660, bonusFloorY - 40, 40, 11);
  makeCoinArc(bonusPickups, bonusRoomStartX + 290, bonusRoomStartX + 530, bonusFloorY - 180, 35, 7);
  bonusPickups.push(
    makePickup('gem', bonusRoomStartX + 310, bonusFloorY - 210),
    makePickup('gem', bonusRoomStartX + 505, bonusFloorY - 210),
    makePickup('medkit', bonusRoomStartX + 610, bonusFloorY - 32),
    makePickup('weapon', bonusRoomStartX + 490, bonusFloorY - 32, 'rocket')
  );

  // --- CHECKPOINTS ---
  checkpoints.push(
    { id: 'cp_mid', x: 2295, y: floorY, activated: false, flagHeight: 0 },
    { id: 'cp_boss', x: arenaLeft - 140, y: floorY, activated: false, flagHeight: 0 }
  );

  // --- RESCUED PRISONERS ---
  prisoners.push(
    {
      id: 'pow_1',
      x: 1390,
      y: 440 - 48,
      w: 28,
      h: 48,
      freed: false,
      saluteTimer: 0,
      dropWeapon: 'laser',
      bobPhase: 0.4,
      fadeTimer: 1,
    },
    {
      id: 'pow_2',
      x: 2810,
      y: 335 - 48,
      w: 28,
      h: 48,
      freed: false,
      saluteTimer: 0,
      dropWeapon: 'rocket',
      bobPhase: 1.9,
      fadeTimer: 1,
    }
  );

  // --- DESTRUCTIBLE BARRELS & CRATES ---
  props.push(
    makeProp('pr_1', 'crate', 410, floorY, { weaponDrop: 'shotgun' }),
    makeProp('pr_2', 'barrel', 710, floorY),
    makeProp('pr_3', 'barrel', 1005, floorY),
    makeProp('pr_4', 'crate', 1290, floorY, { reward: 'grenade_pack' }),
    makeProp('pr_5', 'barrel', 1780, floorY),
    makeProp('pr_6', 'crate', 1880, 205, { weaponDrop: 'laser' }),
    makeProp('pr_7', 'barrel', 2520, floorY),
    makeProp('pr_8', 'crate', 2600, floorY, { reward: 'medkit' }),
    makeProp('pr_9', 'barrel', 3010, floorY),
    makeProp('pr_10', 'crate', arenaLeft - 60, floorY, { weaponDrop: 'rocket' }),
    makeProp('pr_11', 'barrel', arenaLeft + 260, floorY),
    makeProp('pr_12', 'barrel', arenaLeft + 620, floorY)
  );

  // --- COLLECTIBLES & AMMO ---
  makeCoinArc(pickups, 190, 310, floorY - 40, 28, 5);
  makeCoinArc(pickups, 345, 515, 440, 20, 5);
  makeCoinArc(pickups, 615, 795, 345, 75, 6);
  makeCoinArc(pickups, 1060, 1240, 420, 85, 6);
  makeCoinArc(pickups, 1410, 1590, 405, 18, 5);
  makeCoinArc(pickups, 1730, 1900, 300, 25, 5);
  makeCoinArc(pickups, 2110, 2320, 390, 90, 6);
  makeCoinArc(pickups, 2450, 2650, 415, 22, 5);
  makeCoinArc(pickups, 2790, 2970, 295, 25, 5);
  makeCoinArc(pickups, 3240, 3410, 420, 80, 5);

  pickups.push(
    makePickup('weapon', 540, 330, 'shotgun'),
    makePickup('grenade', 980, 320, undefined, 3),
    makePickup('weapon', 1520, floorY - 32, 'laser'),
    makePickup('gem', 1990, 170),
    makePickup('fuel', 2130, 340),
    makePickup('weapon', 2620, 410, 'rocket'),
    makePickup('medkit', 3470, floorY - 32),
    makePickup('grenade', arenaLeft - 95, floorY - 32, undefined, 3),
    makePickup('medkit', arenaLeft + 495, 345)
  );

  // --- ENEMY WAVES FOR ALL 10 LEVELS ---
  const rosters: EnemyKind[][] = [
    // 1. Jungle Adventure
    ['soldier', 'alien', 'drone', 'soldier', 'alien', 'robot', 'drone', 'tank', 'soldier', 'drone', 'heavy_trooper'],
    // 2. Desert War
    ['alien', 'soldier', 'drone', 'tank', 'alien', 'drone', 'robot', 'heavy_trooper', 'tank', 'drone', 'soldier'],
    // 3. Military Base
    ['soldier', 'robot', 'drone', 'tank', 'heavy_trooper', 'drone', 'robot', 'soldier', 'tank', 'drone', 'heavy_trooper'],
    // 4. Snow Mountain
    ['soldier', 'robot', 'drone', 'tank', 'soldier', 'alien', 'drone', 'heavy_trooper', 'tank', 'drone', 'robot'],
    // 5. Enemy Fortress
    ['heavy_trooper', 'robot', 'drone', 'tank', 'flame_bot', 'drone', 'heavy_trooper', 'tank', 'robot', 'drone', 'flame_bot'],
    // 6. Underground Battle
    ['alien', 'alien', 'drone', 'robot', 'alien', 'drone', 'flame_bot', 'tank', 'alien', 'drone', 'heavy_trooper'],
    // 7. Lava World
    ['flame_bot', 'alien', 'drone', 'flame_bot', 'heavy_trooper', 'drone', 'tank', 'flame_bot', 'robot', 'drone', 'tank'],
    // 8. Alien Invasion
    ['alien', 'robot', 'drone', 'drone', 'alien', 'tank', 'heavy_trooper', 'drone', 'alien', 'flame_bot', 'tank'],
    // 9. Dark Commander Base
    ['heavy_trooper', 'flame_bot', 'drone', 'tank', 'heavy_trooper', 'robot', 'drone', 'tank', 'heavy_trooper', 'flame_bot', 'tank'],
    // 10. Final Boss World
    ['heavy_trooper', 'alien', 'flame_bot', 'drone', 'tank', 'heavy_trooper', 'robot', 'drone', 'flame_bot', 'tank', 'heavy_trooper', 'drone'],
  ];

  const roster = rosters[clamped];
  const slots: Array<[number, number, number]> = [
    [490, floorY, 85],
    [740, floorY, 95],
    [1010, 340, 115],
    [1420, 440, 75],
    [1620, floorY, 95],
    [1840, 290, 120],
    [2000, floorY, 90],
    [2560, floorY, 110],
    [2860, 335, 80],
    [3100, 285, 125],
    [3320, floorY, 70],
    [3490, floorY, 85],
  ];

  roster.forEach((kind, i) => {
    const slot = slots[i % slots.length];
    enemies.push(makeEnemy(kind, slot[0], slot[1], slot[2], diffMult));
  });

  // --- DECORATIONS ---
  for (let x = 140; x < width - 160; x += 260) {
    if (x > 1060 && x < 1230) continue;
    if (x > 2120 && x < 2300) continue;
    if (x > 3250 && x < 3420) continue;
    const kind: Decoration['kind'] =
      biome === 'jungle'
        ? x % 520 === 140
          ? 'palm'
          : 'ruin_pillar'
        : biome === 'military' || biome === 'fortress' || biome === 'dark_base'
        ? x % 520 === 140
          ? 'radar'
          : 'sandbag'
        : biome === 'desert'
        ? x % 520 === 140
          ? 'cactus'
          : 'ruin_pillar'
        : biome === 'cave' || biome === 'lava'
        ? 'crystal'
        : biome === 'snow'
        ? 'pine'
        : 'ufo_tube';
    decorations.push({
      x,
      y: floorY,
      kind,
      scale: 0.9 + ((x * 7) % 3) * 0.14,
    });
  }
  decorations.push({ x: arenaLeft - 190, y: floorY, kind: 'warning_sign', scale: 1 });

  // --- 100% GROUND-LOCK SANITIZER: Snap every floor-level object onto solid ground so NOTHING floats over gaps ---
  const solidSegs: Array<[number, number]> = [...layout.segs, [3580, width - 3500]];
  const snapXToGround = (x: number, w: number, margin = 16): number => {
    for (const [sx, sw] of solidSegs) {
      if (x >= sx + margin && x + w <= sx + sw - margin) return x;
    }
    let bestX = x;
    let bestDist = Infinity;
    for (const [sx, sw] of solidSegs) {
      const clampedX = Math.max(sx + margin, Math.min(sx + sw - w - margin, x));
      const d = Math.abs(clampedX - x);
      if (d < bestDist) {
        bestDist = d;
        bestX = clampedX;
      }
    }
    return bestX;
  };
  const findSegForX = (cx: number): [number, number] => {
    for (const seg of solidSegs) {
      if (cx >= seg[0] && cx <= seg[0] + seg[1]) return seg;
    }
    let best = solidSegs[0];
    let bestDist = Infinity;
    for (const seg of solidSegs) {
      const d = Math.abs(seg[0] + seg[1] * 0.5 - cx);
      if (d < bestDist) {
        bestDist = d;
        best = seg;
      }
    }
    return best;
  };

  for (const sp of springs) {
    sp.x = snapXToGround(sp.x, sp.w, 18);
  }
  let snappedSecretInX = pipeEntranceX;
  for (const pi of pipes) {
    if (pi.isBonusExit) continue;
    pi.x = snapXToGround(pi.x, pi.w, 24);
    if (pi.isBonusEntrance) snappedSecretInX = pi.x;
    else pi.targetX = pi.x;
  }
  for (const pi of pipes) {
    if (pi.isBonusExit) {
      const outSeg = findSegForX(snappedSecretInX + 95);
      pi.targetX = Math.max(outSeg[0] + 24, Math.min(outSeg[0] + outSeg[1] - 54, snappedSecretInX + 95));
      pi.targetY = floorY - 70;
    }
  }
  for (const cp of checkpoints) {
    cp.x = snapXToGround(cp.x - 16, 32, 24) + 16;
  }
  for (const prop of props) {
    if (Math.abs(prop.y + prop.h - floorY) < 8) {
      prop.x = snapXToGround(prop.x, prop.w, 16);
    }
  }
  for (const pr of prisoners) {
    if (Math.abs(pr.y + pr.h - floorY) < 8) {
      pr.x = snapXToGround(pr.x, pr.w, 16);
    }
  }
  for (const e of enemies) {
    if (e.kind !== 'drone' && Math.abs(e.y + e.h - floorY) < 10) {
      e.x = snapXToGround(e.x, e.w, 20);
      const seg = findSegForX(e.x + e.w * 0.5);
      e.patrolMinX = Math.max(seg[0] + 18, e.patrolMinX);
      e.patrolMaxX = Math.min(seg[0] + seg[1] - e.w - 18, e.patrolMaxX);
    }
  }
  for (const d of decorations) {
    if (Math.abs(d.y - floorY) < 6) {
      d.x = snapXToGround(d.x - 20, 40, 22) + 20;
    }
  }
  for (const hz of hazards) {
    if (hz.kind !== 'pit' && Math.abs(hz.y + hz.h - floorY) < 8) {
      hz.x = snapXToGround(hz.x, hz.w, 14);
    }
  }

  // --- 10 UNIQUE BOSSES ---
  const bossDefs: Array<{ kind: BossKind; name: string; sub: string; hp: number; dmg: number }> = [
    { kind: 'jungle_mech', name: 'IRON VIPER', sub: 'Jungle Mech-Walker', hp: 1150, dmg: 130 },
    { kind: 'gunship', name: 'DUNE RAIDER', sub: 'Sandstorm Attack Gunship', hp: 1380, dmg: 145 },
    { kind: 'siege_tank', name: 'IRONCLAD MK-IV', sub: 'Heavy Siege Tank', hp: 1580, dmg: 165 },
    { kind: 'cryo_titan', name: 'CRYO TITAN', sub: 'Glacier Assault Mech', hp: 1820, dmg: 175 },
    { kind: 'fortress_warden', name: 'FORTRESS WARDEN', sub: 'Citadel War Walker', hp: 2050, dmg: 185 },
    { kind: 'cavern_driller', name: 'CORE CRUSHER', sub: 'Subterranean Drill Rig', hp: 2250, dmg: 195 },
    { kind: 'magma_golem', name: 'MAGMA COLOSSUS', sub: 'Volcanic Titan', hp: 2480, dmg: 210 },
    { kind: 'alien_saucer', name: 'XENO HARVESTER', sub: 'Orbital Attack Saucer', hp: 2680, dmg: 220 },
    { kind: 'dark_commander', name: 'DARK COMMANDER', sub: 'Shadow HQ Overlord', hp: 2950, dmg: 235 },
    { kind: 'xeno_core', name: 'OMEGA DREADNOUGHT', sub: 'Final Galaxy War Core', hp: 3450, dmg: 260 },
  ];
  const bd = bossDefs[clamped];
  const boss = makeBoss(bd.kind, bd.name, bd.sub, arenaLeft, arenaRight, floorY, bd.hp, bd.dmg);

  return {
    index: clamped,
    number: meta.number,
    biome,
    name: meta.name,
    objective: meta.objective,
    storyBeat: meta.storyBeat,
    width,
    height: floorY + 260,
    spawnX: 90,
    spawnY: floorY - 64,
    floorY,
    bossTriggerX: arenaLeft - 40,
    bonusOffsetY,
    bonusPlatforms,
    bonusBlocks,
    bonusProps,
    bonusPickups,
    platforms,
    blocks,
    pipes,
    springs,
    props,
    hazards,
    checkpoints,
    prisoners,
    pickups,
    enemies,
    boss,
    decorations,
  };
}
