import { BIOME_PALETTES, WEAPONS } from './constants';
import {
  drawAtmosphericFog,
  drawEmissiveGlow,
  drawGlossyPaintCoat,
  drawInstancedForest,
  drawLightBeamFalloff,
  drawVolumetricCloud,
  drawVolumetricLightShafts,
  getSurfacePattern,
} from './graphicsFX';
import {
  BiomeId,
  BonusBlock,
  BossState,
  Checkpoint,
  Decoration,
  DestructibleProp,
  Enemy,
  HazardZone,
  Pickup,
  Platform,
  PlayerState,
  Prisoner,
  SpringPad,
  WarpPipe,
  WeaponId,
} from './types';

const OUTLINE = '#131926';

export function drawParallaxBackground(
  ctx: CanvasRenderingContext2D,
  biome: BiomeId,
  camX: number,
  viewW: number,
  viewH: number,
  time: number,
  inBonusZone: boolean
): void {
  const pal = BIOME_PALETTES[biome];

  if (inBonusZone) {
    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, pal.bonusBgTop);
    grad.addColorStop(1, pal.bonusBgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Subtle stone brickwork pattern
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 2;
    const brickW = 64;
    const brickH = 32;
    const ox = -((camX * 0.2) % brickW);
    for (let y = 0; y < viewH + brickH; y += brickH) {
      const rowOffset = (Math.floor(y / brickH) % 2) * (brickW / 2);
      for (let x = ox - brickW; x < viewW + brickW; x += brickW) {
        ctx.strokeRect(x + rowOffset, y, brickW, brickH);
      }
    }
    // Glowing ceiling lamps
    const lampSpace = 220;
    const lx0 = -((camX * 0.45) % lampSpace);
    for (let x = lx0; x < viewW + lampSpace; x += lampSpace) {
      const lg = ctx.createRadialGradient(x, 40, 6, x, 90, 140);
      lg.addColorStop(0, 'rgba(254, 240, 138, 0.32)');
      lg.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = lg;
      ctx.fillRect(x - 140, 0, 280, 260);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(x - 16, 12, 32, 8);
    }
    return;
  }

  // Sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, viewH);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.55, pal.skyMid);
  grad.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, viewW, viewH);

  // Celestial body / glowing core
  if (biome === 'spaceship' || biome === 'final_world' || biome === 'dark_base') {
    // Twinkling stars
    for (let i = 0; i < 65; i++) {
      const sx = ((i * 197.3 - camX * 0.04) % (viewW + 40) + viewW + 40) % (viewW + 40) - 20;
      const sy = ((i * 83.7) % (viewH * 0.72));
      const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(time * 2.1 + i));
      ctx.fillStyle =
        biome === 'dark_base'
          ? `rgba(251,113,133,${twinkle})`
          : biome === 'final_world'
          ? `rgba(253,224,71,${twinkle})`
          : i % 5 === 0
          ? `rgba(125,211,252,${twinkle})`
          : `rgba(255,255,255,${twinkle})`;
      const s = i % 7 === 0 ? 3 : 2;
      ctx.fillRect(sx, sy, s, s);
    }
    // Giant alien planet / eclipse through viewport
    const px = viewW * 0.76 - (camX * 0.03) % 400;
    const py = viewH * 0.28;
    const pg = ctx.createRadialGradient(px - 24, py - 24, 18, px, py, 95);
    if (biome === 'final_world') {
      pg.addColorStop(0, '#fde047');
      pg.addColorStop(0.55, '#e11d48');
      pg.addColorStop(1, '#3b0764');
    } else if (biome === 'dark_base') {
      pg.addColorStop(0, '#f43f5e');
      pg.addColorStop(0.65, '#4c0519');
      pg.addColorStop(1, '#09090b');
    } else {
      pg.addColorStop(0, '#a78bfa');
      pg.addColorStop(0.65, '#4c1d95');
      pg.addColorStop(1, '#1e1b4b');
    }
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, py, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = biome === 'final_world' ? 'rgba(253,224,71,0.5)' : 'rgba(56,189,248,0.45)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(px, py, 138, 22, -0.24, 0, Math.PI * 2);
    ctx.stroke();

    // Moonlit drifting raymarched clouds catching silver-blue lunar rim scatter
    const moonSpan = 310;
    const moonStart = -((camX * 0.1 + time * 11) % moonSpan);
    for (let i = -1; i < Math.ceil(viewW / moonSpan) + 2; i++) {
      const cx = moonStart + i * moonSpan;
      const cy = 54 + ((i * 61 + 18) % 96);
      const sc = 0.88 + Math.abs(Math.sin(i * 1.9)) * 0.48;
      drawVolumetricCloud(
        ctx,
        cx,
        cy,
        sc,
        pal.cloudColor,
        '#dbeafe',
        0.52,
        px,
        py,
        true
      );
    }
  } else if (biome === 'cave') {
    // Glowing cavern ceiling crystals
    const cSpace = 180;
    const cx0 = -((camX * 0.1) % cSpace);
    for (let x = cx0 - cSpace; x < viewW + cSpace; x += cSpace) {
      const h = 45 + (Math.abs(Math.sin(x * 0.01)) * 60);
      ctx.fillStyle = '#0d1428';
      ctx.beginPath();
      ctx.moveTo(x - 50, 0);
      ctx.lineTo(x, h);
      ctx.lineTo(x + 55, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(45, 212, 191, 0.35)';
      ctx.beginPath();
      ctx.moveTo(x - 6, h - 18);
      ctx.lineTo(x, h + 14);
      ctx.lineTo(x + 8, h - 18);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const sunX = viewW * 0.78;
    const sunY = viewH * 0.21;
    const halo = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 140);
    halo.addColorStop(0, pal.sunColor);
    halo.addColorStop(0.35, 'rgba(255,248,200,0.45)');
    halo.addColorStop(1, 'rgba(255,248,200,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 140, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.sunColor;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
    ctx.fill();

    // Fluffy multi-layered volumetric clouds with sunlit crowns
    const cloudSpan = 300;
    const startX = -((camX * 0.12 + time * 9) % cloudSpan);
    for (let i = -1; i < Math.ceil(viewW / cloudSpan) + 2; i++) {
      const cx = startX + i * cloudSpan;
      const cy = 62 + ((i * 53 + 20) % 90);
      const sc = 0.85 + (Math.abs(Math.sin(i * 2.3)) * 0.45);
      const isLunarDusk = biome === 'fortress' || biome === 'snow' || biome === 'military';
      drawVolumetricCloud(
        ctx,
        cx,
        cy,
        sc,
        pal.cloudColor,
        isLunarDusk ? '#e0f2fe' : '#ffffff',
        biome === 'military' ? 0.68 : 0.9,
        sunX,
        sunY,
        isLunarDusk
      );
    }

    // Volumetric diagonal sun shafts / light scattering
    drawVolumetricLightShafts(ctx, sunX, sunY, viewW, viewH, pal.sunColor, time, biome === 'lava' ? 0.11 : 0.075);
  }

  // Far mountain / ridge silhouette layer
  drawMountainLayer(ctx, pal.farHill, camX * 0.16, viewW, viewH, viewH * 0.62, 95, 220, biome);
  // Atmospheric valley haze separating far ridge from mid layer
  drawAtmosphericFog(ctx, viewW, viewH, viewH * 0.46, viewH * 0.24, pal.skyBottom, 0.26);
  // Mid silhouette layer (bases/ruins/mesas/pines)
  drawMountainLayer(ctx, pal.midHill, camX * 0.3, viewW, viewH, viewH * 0.72, 68, 165, biome, true);
  // Instanced mid-ground forest canopy (cached offscreen sprite atlas)
  drawInstancedForest(ctx, biome, camX, viewW, viewH * 0.78, time, 'mid');
  // Soft depth mist before near silhouette
  drawAtmosphericFog(ctx, viewW, viewH, viewH * 0.62, viewH * 0.22, pal.skyBottom, 0.2);
  // Near foliage/structural silhouette
  drawMountainLayer(ctx, pal.nearHill, camX * 0.48, viewW, viewH, viewH * 0.82, 42, 125, biome, false);
  // Instanced foreground forest canopy with gentle wind sway
  drawInstancedForest(ctx, biome, camX, viewW, viewH * 0.87, time, 'near');

  // Ambient drifting flecks
  ctx.fillStyle = pal.ambientColor;
  const count = pal.ambientKind === 'snow' || pal.ambientKind === 'embers' ? 34 : 20;
  for (let i = 0; i < count; i++) {
    const speedX =
      pal.ambientKind === 'sand'
        ? 95
        : pal.ambientKind === 'snow'
        ? 28
        : pal.ambientKind === 'embers'
        ? 22
        : 16;
    const speedY =
      pal.ambientKind === 'snow'
        ? 68
        : pal.ambientKind === 'embers'
        ? -62
        : pal.ambientKind === 'spores'
        ? -18
        : pal.ambientKind === 'leaves'
        ? 32
        : 12;
    const px = ((i * 173 + time * speedX - camX * 0.6) % (viewW + 60) + viewW + 60) % (viewW + 60) - 30;
    const py = ((i * 97 + time * speedY) % (viewH + 60) + viewH + 60) % (viewH + 60) - 30;
    ctx.globalAlpha = pal.ambientKind === 'snow' || pal.ambientKind === 'embers' ? 0.78 : 0.48;
    const s = pal.ambientKind === 'snow' ? (i % 3) + 2 : pal.ambientKind === 'embers' ? (i % 3) + 2.5 : 4;
    ctx.fillRect(px, py, s, pal.ambientKind === 'sand' ? 2 : s);
  }
  ctx.globalAlpha = 1;
}

function drawMountainLayer(
  ctx: CanvasRenderingContext2D,
  color: string,
  scroll: number,
  viewW: number,
  viewH: number,
  baseY: number,
  amp: number,
  segW: number,
  biome: BiomeId,
  addDetail = false
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-20, viewH + 10);
  const startIdx = Math.floor(scroll / segW) - 1;
  const count = Math.ceil(viewW / segW) + 3;
  for (let i = 0; i <= count; i++) {
    const idx = startIdx + i;
    const x = idx * segW - scroll;
    const n = Math.abs(Math.sin(idx * 1.7 + amp * 0.1));
    let y = baseY - n * amp;
    if (biome === 'military' || biome === 'spaceship') {
      // Stepped bunker / bulkhead skyline
      y = baseY - Math.round(n * 3) * (amp * 0.34);
      ctx.lineTo(x, y);
      ctx.lineTo(x + segW * 0.78, y);
    } else if (biome === 'desert') {
      // Flat-top mesas
      y = baseY - Math.min(amp, n * amp * 1.25);
      ctx.lineTo(x, y + 18);
      ctx.lineTo(x + segW * 0.25, y);
      ctx.lineTo(x + segW * 0.72, y);
      ctx.lineTo(x + segW * 0.95, y + 26);
    } else if (biome === 'snow') {
      ctx.lineTo(x, y);
      ctx.lineTo(x + segW * 0.5, baseY - amp * 0.25);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.lineTo(viewW + 40, viewH + 10);
  ctx.closePath();
  ctx.fill();

  // Snow caps or distant jungle waterfalls / bunker lights
  if (addDetail && biome === 'snow') {
    ctx.fillStyle = 'rgba(240,248,255,0.65)';
    for (let i = 0; i <= count; i++) {
      const idx = startIdx + i;
      const x = idx * segW - scroll;
      const n = Math.abs(Math.sin(idx * 1.7 + amp * 0.1));
      const y = baseY - n * amp;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 18, y + 26);
      ctx.lineTo(x + 22, y + 22);
      ctx.closePath();
      ctx.fill();
    }
  } else if (addDetail && biome === 'jungle') {
    // Distant waterfalls
    for (let i = 0; i <= count; i++) {
      const idx = startIdx + i;
      if (Math.abs(idx) % 4 === 1) {
        const x = idx * segW - scroll;
        ctx.fillStyle = 'rgba(186, 230, 253, 0.32)';
        ctx.fillRect(x + 12, baseY - 22, 16, viewH - baseY + 30);
      }
    }
  }
}

export function drawPlatform(
  ctx: CanvasRenderingContext2D,
  p: Platform,
  biome: BiomeId,
  time: number
): void {
  if (p.broken) return;
  const pal = BIOME_PALETTES[biome];
  const { x, y, w, h } = p;

  ctx.save();
  if (p.crumble && p.crumbleTimer && p.crumbleTimer > 0) {
    ctx.translate(Math.sin(time * 55) * 2.5, 0);
  }

  if (p.isMoving || p.style === 'moving') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#f59e0b';
    for (let sx = x + 6; sx < x + w - 8; sx += 18) {
      ctx.fillRect(sx, y + 4, 10, 6);
    }
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x + 2, y + h - 7, w - 4, 5);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    // Thruster glow under moving lift
    ctx.fillStyle = 'rgba(56, 189, 248, 0.75)';
    const pulse = 5 + Math.sin(time * 18) * 3;
    ctx.fillRect(x + 14, y + h, 14, pulse);
    ctx.fillRect(x + w - 28, y + h, 14, pulse);
    ctx.restore();
    return;
  }

  if (p.style === 'bridge') {
    ctx.fillStyle = '#92400e';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#d97706';
    for (let bx = x + 2; bx < x + w - 4; bx += 22) {
      ctx.fillRect(bx, y + 2, 18, Math.min(8, h - 4));
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(bx + 18, y, 2, h);
      ctx.fillStyle = '#d97706';
    }
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
    return;
  }

  // Solid ground / block platforms with PBR-inspired layered texture mapping
  const baseGrad = ctx.createLinearGradient(0, y, 0, y + Math.min(h, 160));
  baseGrad.addColorStop(0, p.style === 'brick' ? pal.brickMain : pal.groundBody);
  baseGrad.addColorStop(1, p.style === 'brick' ? pal.brickShade : pal.groundDark);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(x, y, w, h);

  // Subtle recessed texture blocks
  ctx.fillStyle = p.style === 'brick' ? pal.brickShade : pal.groundDark;
  ctx.globalAlpha = 0.52;
  const tile = 32;
  for (let ty = y + 14; ty < y + h - 6; ty += tile) {
    const rowOff = (Math.floor((ty - y) / tile) % 2) * 16;
    for (let tx = x + 4; tx < x + w - 10; tx += tile) {
      const bw = Math.min(tile - 6, x + w - (tx + (rowOff % 10)) - 4);
      if (bw > 6) {
        ctx.fillRect(tx, ty, Math.min(tile - 8, x + w - tx - 4), Math.min(tile - 10, y + h - ty - 4));
      }
    }
  }
  ctx.globalAlpha = 1;

  // Cached procedural asphalt / stone / brushed steel / frost / basalt micro-texture
  const pat = getSurfacePattern(ctx, biome, p.style);
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fillRect(x, y, w, h);
  }

  // Contact AO strip directly beneath the top cap
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(x, y + Math.min(14, h), w, 5);

  // Top cap / Mario grass or steel/ice trim with vertical specular shading
  const topH = Math.min(14, h);
  const isAsphalt =
    biome === 'military' ||
    biome === 'fortress' ||
    biome === 'dark_base' ||
    p.style === 'steel' ||
    p.style === 'dark_steel';
  const topColor =
    p.style === 'ice'
      ? '#f0f9ff'
      : isAsphalt
      ? '#4b4e54'
      : pal.groundTop;
  const topGrad = ctx.createLinearGradient(0, y, 0, y + topH);
  topGrad.addColorStop(0, topColor);
  topGrad.addColorStop(1, isAsphalt ? '#26282c' : pal.groundTrim);
  ctx.fillStyle = topGrad;
  ctx.fillRect(x, y, w, topH);

  // Mapped asphalt wearing-course grain + faded road lane dashes on tarmac surfaces
  if (isAsphalt) {
    if (pat) {
      ctx.save();
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = pat;
      ctx.fillRect(x, y, w, topH);
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(234, 179, 8, 0.52)';
    for (let dx = x + 12; dx < x + w - 26; dx += 52) {
      ctx.fillRect(dx, y + 4, 24, 2.5);
    }
  }

  // Decorative top trim strip — authentic Metal Slug X hazard stripes, moss overhang & rust bolts
  ctx.fillStyle = pal.groundTrim;
  if (biome === 'jungle') {
    for (let gx = x; gx < x + w; gx += 16) {
      ctx.fillStyle = gx % 32 === 0 ? '#4f5d2f' : '#3a4622';
      ctx.beginPath();
      ctx.moveTo(gx, y + 10);
      ctx.lineTo(gx + 14, y + 10);
      ctx.lineTo(gx + 10, y + 18);
      ctx.lineTo(gx + 3, y + 15);
      ctx.closePath();
      ctx.fill();
    }
  } else if (biome === 'military' || biome === 'fortress' || biome === 'dark_base' || p.style === 'steel' || p.style === 'dark_steel') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 2, y + 10, Math.max(0, w - 4), 7);
    ctx.clip();
    ctx.fillStyle = '#1d1b18';
    ctx.fillRect(x, y + 10, w, 7);
    ctx.fillStyle = '#e0a82e';
    for (let hx = x - 12; hx < x + w + 12; hx += 18) {
      ctx.beginPath();
      ctx.moveTo(hx, y + 17);
      ctx.lineTo(hx + 8, y + 17);
      ctx.lineTo(hx + 14, y + 10);
      ctx.lineTo(hx + 6, y + 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Weathered steel rivets along lower girder rim
    if (h >= 28) {
      for (let rx = x + 12; rx < x + w - 10; rx += 26) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(rx, y + 20, 3, 3);
        ctx.fillStyle = 'rgba(220,215,200,0.35)';
        ctx.fillRect(rx - 0.5, y + 19.5, 2, 2);
      }
    }
  } else {
    ctx.fillRect(x, y + 11, w, 4);
    for (let sx = x + 8; sx < x + w - 8; sx += 22) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(sx, y + 14, 10, 3);
    }
  }

  // Crisp cartoon outline preserved
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);

  // Specular rim highlight along top surface
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.fillRect(x + 3, y + 2, w - 6, 3);
  ctx.restore();
}

export function drawBonusBlock(
  ctx: CanvasRenderingContext2D,
  b: BonusBlock,
  biome: BiomeId,
  time: number
): void {
  if (b.broken) return;
  const pal = BIOME_PALETTES[biome];
  const y = b.y + b.bumpOffset;

  ctx.save();
  if (b.kind === 'question') {
    if (b.used) {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(b.x, y, b.w, b.h);
      ctx.fillStyle = '#475569';
      ctx.fillRect(b.x + 4, y + 4, b.w - 8, b.h - 8);
    } else {
      const pulse = 0.5 + 0.5 * Math.sin(time * 7);
      ctx.fillStyle = pulse > 0.5 ? '#f59e0b' : '#eab308';
      ctx.fillRect(b.x, y, b.w, b.h);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(b.x + 3, y + 3, b.w - 6, 6);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(b.x + 3, y + b.h - 8, b.w - 6, 5);
      // Corner rivets
      ctx.fillStyle = '#92400e';
      ctx.fillRect(b.x + 5, y + 5, 4, 4);
      ctx.fillRect(b.x + b.w - 9, y + 5, 4, 4);
      ctx.fillRect(b.x + 5, y + b.h - 9, 4, 4);
      ctx.fillRect(b.x + b.w - 9, y + b.h - 9, 4, 4);
      // Question mark
      ctx.fillStyle = OUTLINE;
      ctx.font = 'bold 26px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', b.x + b.w / 2 + 1.5, y + b.h / 2 + 2.5);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('?', b.x + b.w / 2, y + b.h / 2 + 1);
    }
  } else {
    ctx.fillStyle = pal.brickMain;
    ctx.fillRect(b.x, y, b.w, b.h);
    ctx.fillStyle = pal.brickShade;
    ctx.fillRect(b.x, y + b.h / 2 - 2, b.w, 4);
    ctx.fillRect(b.x + b.w / 2 - 2, y, 4, b.h / 2);
    ctx.fillRect(b.x + b.w / 4 - 2, y + b.h / 2, 4, b.h / 2);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(b.x + 3, y + 3, b.w - 6, 4);
  }

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.strokeRect(b.x, y, b.w, b.h);
  ctx.restore();
}

export function drawWarpPipe(
  ctx: CanvasRenderingContext2D,
  pipe: WarpPipe,
  time: number
): void {
  const { x, y, w, h } = pipe;
  const lipH = 24;
  const lipPad = 6;

  ctx.save();
  // Shaft
  ctx.fillStyle = pipe.color;
  ctx.fillRect(x + 4, y + lipH - 2, w - 8, h - lipH + 2);
  // Highlight stripe
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  ctx.fillRect(x + 12, y + lipH, 10, h - lipH);
  // Shadow side
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(x + w - 18, y + lipH, 12, h - lipH);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 4, y + lipH - 2, w - 8, h - lipH + 2);

  // Pipe lip
  const lx = x - lipPad;
  const ly = pipe.direction === 'down' ? y : y + h - lipH;
  ctx.fillStyle = pipe.color;
  ctx.fillRect(lx, ly, w + lipPad * 2, lipH);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(lx + 10, ly + 3, 12, lipH - 6);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(lx + w + lipPad * 2 - 18, ly + 3, 12, lipH - 6);
  ctx.strokeStyle = OUTLINE;
  ctx.strokeRect(lx, ly, w + lipPad * 2, lipH);

  // Subtle floating arrow hint if secret entrance or exit
  if (pipe.isBonusEntrance || pipe.isBonusExit) {
    const bob = Math.sin(time * 5) * 4;
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    const ax = x + w / 2;
    const ay = y - 16 + bob;
    ctx.beginPath();
    if (pipe.isBonusEntrance) {
      ctx.moveTo(ax - 9, ay - 6);
      ctx.lineTo(ax + 9, ay - 6);
      ctx.lineTo(ax, ay + 6);
    } else {
      ctx.moveTo(ax - 9, ay + 6);
      ctx.lineTo(ax + 9, ay + 6);
      ctx.lineTo(ax, ay - 6);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (pipe.label) {
      ctx.font = 'bold 12px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef08a';
      ctx.strokeText(pipe.label, ax, ay - 12);
      ctx.fillText(pipe.label, ax, ay - 12);
    }
  }
  ctx.restore();
}

export function drawSpringPad(ctx: CanvasRenderingContext2D, s: SpringPad): void {
  const c = s.compress * 10;
  ctx.save();
  // Coils
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(s.x + 8, s.y + s.h);
  ctx.lineTo(s.x + s.w - 8, s.y + s.h * 0.55 + c * 0.5);
  ctx.lineTo(s.x + 8, s.y + 8 + c);
  ctx.stroke();
  // Red bouncy cap
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(s.x, s.y + c, s.w, 12);
  ctx.fillStyle = '#fca5a5';
  ctx.fillRect(s.x + 4, s.y + 2 + c, s.w - 8, 4);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(s.x, s.y + c, s.w, 12);
  ctx.restore();
}

export function drawProp(ctx: CanvasRenderingContext2D, prop: DestructibleProp, time: number): void {
  ctx.save();
  const flash = prop.hitFlash > 0;
  if (prop.kind === 'barrel') {
    ctx.fillStyle = flash ? '#ffffff' : '#dc2626';
    ctx.fillRect(prop.x + 2, prop.y, prop.w - 4, prop.h);
    ctx.fillStyle = flash ? '#ffffff' : '#f87171';
    ctx.fillRect(prop.x + 6, prop.y + 3, 7, prop.h - 6);
    ctx.fillStyle = flash ? '#fef08a' : '#facc15';
    ctx.fillRect(prop.x, prop.y + 8, prop.w, 6);
    ctx.fillRect(prop.x, prop.y + prop.h - 14, prop.w, 6);
    // Hazard flame mark
    if (!flash) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(prop.x + prop.w / 2, prop.y + 17);
      ctx.lineTo(prop.x + prop.w / 2 + 6, prop.y + 29);
      ctx.lineTo(prop.x + prop.w / 2 - 6, prop.y + 29);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(prop.x + 2, prop.y, prop.w - 4, prop.h);
  } else if (prop.kind === 'crate') {
    ctx.fillStyle = flash ? '#ffffff' : '#b45309';
    ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
    ctx.fillStyle = flash ? '#ffffff' : '#d97706';
    ctx.fillRect(prop.x + 5, prop.y + 5, prop.w - 10, prop.h - 10);
    ctx.strokeStyle = flash ? '#fde047' : '#78350f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(prop.x + 6, prop.y + 6);
    ctx.lineTo(prop.x + prop.w - 6, prop.y + prop.h - 6);
    ctx.moveTo(prop.x + prop.w - 6, prop.y + 6);
    ctx.lineTo(prop.x + 6, prop.y + prop.h - 6);
    ctx.stroke();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
  } else if (prop.kind === 'chest') {
    const glow = 0.5 + 0.5 * Math.sin(time * 6);
    if (!prop.opened) {
      ctx.fillStyle = `rgba(250, 204, 21, ${0.18 + glow * 0.16})`;
      ctx.beginPath();
      ctx.arc(prop.x + prop.w / 2, prop.y + prop.h / 2, prop.w * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#92400e';
    ctx.fillRect(prop.x, prop.y + 10, prop.w, prop.h - 10);
    ctx.fillStyle = prop.opened ? '#451a03' : '#b45309';
    ctx.fillRect(prop.x, prop.opened ? prop.y - 6 : prop.y, prop.w, prop.opened ? 16 : 14);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(prop.x, prop.y + 10, prop.w, 5);
    ctx.fillRect(prop.x + prop.w / 2 - 6, prop.y + 12, 12, 12);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(prop.x, prop.y + 10, prop.w, prop.h - 10);
  }
  ctx.restore();
}

export function drawHazard(ctx: CanvasRenderingContext2D, h: HazardZone, time: number): void {
  if (h.kind === 'pit') return;
  ctx.save();
  if (h.kind === 'lava' || h.kind === 'acid') {
    const isLava = h.kind === 'lava';
    // Upward emissive reflection bloom above pool
    const glowGrad = ctx.createLinearGradient(0, h.y - 34, 0, h.y + 8);
    glowGrad.addColorStop(0, 'rgba(0,0,0,0)');
    glowGrad.addColorStop(1, isLava ? 'rgba(249,115,22,0.42)' : 'rgba(16,185,129,0.34)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(h.x, h.y - 34, h.w, 42);

    // Deep liquid gradient body
    const bodyGrad = ctx.createLinearGradient(0, h.y + 4, 0, h.y + h.h);
    bodyGrad.addColorStop(0, isLava ? '#f97316' : '#34d399');
    bodyGrad.addColorStop(0.55, isLava ? '#dc2626' : '#059669');
    bodyGrad.addColorStop(1, isLava ? '#450a0a' : '#022c22');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(h.x, h.y + 6, h.w, h.h - 6);

    // Animated glossy surface ripples & reflections
    for (let x = h.x; x < h.x + h.w; x += 22) {
      const wy = h.y + 3 + Math.sin(time * 5 + x * 0.08) * 3;
      ctx.fillStyle = isLava ? '#fef08a' : '#a7f3d0';
      ctx.fillRect(x, wy, 17, 5);
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.fillRect(x + 2, wy + 1, 9, 2);
      // Subsurface ripple shimmer
      const ry = h.y + 18 + Math.sin(time * 3.5 + x * 0.14) * 5;
      if (ry < h.y + h.h - 6) {
        ctx.fillStyle = isLava ? 'rgba(254,240,138,0.28)' : 'rgba(167,243,208,0.28)';
        ctx.fillRect(x + 4, ry, 12, 3);
      }
    }
  } else if (h.kind === 'spikes') {
    const toothW = 16;
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    for (let x = h.x; x < h.x + h.w - 4; x += toothW) {
      ctx.beginPath();
      ctx.moveTo(x, h.y + h.h);
      ctx.lineTo(x + toothW / 2, h.y);
      ctx.lineTo(x + toothW, h.y + h.h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawCheckpoint(ctx: CanvasRenderingContext2D, cp: Checkpoint, time: number): void {
  ctx.save();
  // Pole
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(cp.x - 3, cp.y - 88, 6, 88);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(cp.x - 3, cp.y - 88, 6, 88);
  // Orb
  ctx.fillStyle = cp.activated ? '#22c55e' : '#f59e0b';
  ctx.beginPath();
  ctx.arc(cp.x, cp.y - 90, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Flag
  const fy = cp.y - 26 - cp.flagHeight * 56;
  const wave = Math.sin(time * 7) * 3;
  ctx.fillStyle = cp.activated ? '#22c55e' : '#ef4444';
  ctx.beginPath();
  ctx.moveTo(cp.x + 3, fy);
  ctx.lineTo(cp.x + 40, fy + 8 + wave);
  ctx.lineTo(cp.x + 3, fy + 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawPrisoner(ctx: CanvasRenderingContext2D, p: Prisoner, time: number): void {
  if (p.fadeTimer <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, p.fadeTimer);
  const cx = p.x + p.w / 2;
  const by = p.y + p.h;
  const bob = p.freed ? Math.abs(Math.sin(time * 12)) * -5 : Math.sin(time * 4 + p.bobPhase) * 2;

  ctx.translate(cx, by + bob);
  // Legs
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(-7, -14, 6, 14);
  ctx.fillRect(2, -14, 6, 14);
  // Body (lab coat / scientist ally)
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(-9, -32, 18, 20);
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(-3, -32, 6, 14);
  // Head with smooth warm skin shading gradient & facial features
  if (true) {
    const pSkin = ctx.createRadialGradient(-2, -42, 2, 0, -39, 12);
    pSkin.addColorStop(0, '#ffe4c4');
    pSkin.addColorStop(0.55, '#fdba74');
    pSkin.addColorStop(1, '#c27948');
    ctx.fillStyle = pSkin;
    ctx.fillRect(-8, -46, 16, 14);
  }
  // Hair & beard
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-9, -49, 18, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-7, -48, 12, 2);
  // Detailed eyes with sclera & catchlight
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-5, -41, 4, 4);
  ctx.fillRect(1, -41, 4, 4);
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(-3.5, -40, 2.5, 2.8);
  ctx.fillRect(2.5, -40, 2.5, 2.8);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-3, -40, 1, 1);
  ctx.fillRect(3, -40, 1, 1);

  // Arms waving or saluting
  ctx.fillStyle = '#f1f5f9';
  if (p.freed) {
    ctx.fillRect(8, -38, 6, 12);
    ctx.fillRect(-14, -28, 6, 12);
  } else {
    // Rope tied around torso
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-10, -24, 20, 4);
    ctx.fillRect(-10, -18, 20, 4);
  }

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(-9, -32, 18, 19);
  ctx.strokeRect(-8, -46, 16, 14);

  // Callout label
  ctx.font = 'bold 12px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = p.freed ? '#4ade80' : '#fef08a';
  ctx.strokeText(p.freed ? 'THANK YOU!' : 'HELP!', 0, -56);
  ctx.fillText(p.freed ? 'THANK YOU!' : 'HELP!', 0, -56);
  ctx.restore();
}

export function drawPickup(ctx: CanvasRenderingContext2D, p: Pickup, time: number): void {
  const bob = p.grounded ? Math.sin(time * 5.5 + p.bobPhase) * 4 : 0;
  const cx = p.x;
  const cy = p.y + bob;

  ctx.save();
  ctx.translate(cx, cy);

  if (p.kind === 'coin') {
    const spin = Math.abs(Math.cos(time * 5 + p.bobPhase));
    const rw = Math.max(4, p.radius * spin);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rw, p.radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(-rw * 0.35, -p.radius * 0.55, rw * 0.45, p.radius * 0.9);
  } else if (p.kind === 'gem') {
    ctx.fillStyle = '#22d3ee';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(11, -3);
    ctx.lineTo(0, 13);
    ctx.lineTo(-11, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#cffafe';
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(5, -3);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4, -3);
    ctx.closePath();
    ctx.fill();
  } else if (p.kind === 'medkit') {
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.fillRect(-13, -10, 26, 20);
    ctx.strokeRect(-13, -10, 26, 20);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-3, -7, 6, 14);
    ctx.fillRect(-7, -3, 14, 6);
  } else if (p.kind === 'extra_life') {
    ctx.fillStyle = '#ec4899';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.bezierCurveTo(-15, -2, -14, -14, 0, -6);
    ctx.bezierCurveTo(14, -14, 15, -2, 0, 10);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 10px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText('1UP', 0, -13);
  } else if (p.kind === 'grenade') {
    ctx.fillStyle = '#4d7c0f';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 2, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-4, -11, 8, 5);
    ctx.strokeRect(-4, -11, 8, 5);
  } else if (p.kind === 'shield') {
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(12, -7);
    ctx.lineTo(9, 6);
    ctx.lineTo(0, 13);
    ctx.lineTo(-9, 6);
    ctx.lineTo(-12, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (p.kind === 'fuel') {
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.fillRect(-9, -11, 18, 22);
    ctx.strokeRect(-9, -11, 18, 22);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-4, -5, 8, 10);
  } else if (p.kind === 'weapon' && p.weaponId) {
    const spec = WEAPONS[p.weaponId];
    // Glowing crate behind weapon badge
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = 2.5;
    ctx.fillRect(-16, -12, 32, 24);
    ctx.strokeRect(-16, -12, 32, 24);
    ctx.fillStyle = spec.color;
    ctx.font = 'bold 11px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const glyph =
      p.weaponId === 'machine_gun'
        ? 'HMG'
        : p.weaponId === 'shotgun'
        ? 'SGN'
        : p.weaponId === 'laser'
        ? 'LZR'
        : p.weaponId === 'rocket'
        ? 'RKT'
        : 'GUN';
    ctx.fillText(glyph, 0, 1);
  }

  ctx.restore();
}

export function drawDecoration(ctx: CanvasRenderingContext2D, d: Decoration, time: number): void {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.scale(d.scale, d.scale);

  switch (d.kind) {
    case 'palm': {
      ctx.fillStyle = '#7c4720';
      ctx.fillRect(-7, -96, 14, 96);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      ctx.strokeRect(-7, -96, 14, 96);
      const sway = Math.sin(time * 2 + d.x * 0.01) * 4;
      ctx.fillStyle = '#16a34a';
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.moveTo(0, -94);
        ctx.quadraticCurveTo(dir * 34, -124 + sway, dir * 56, -84 + sway);
        ctx.quadraticCurveTo(dir * 26, -98, 0, -82);
        ctx.fill();
        ctx.stroke();
      });
      ctx.fillStyle = '#22c55e';
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.moveTo(0, -96);
        ctx.quadraticCurveTo(dir * 28, -142 - sway * 0.5, dir * 48, -110 - sway * 0.5);
        ctx.quadraticCurveTo(dir * 18, -112, 0, -88);
        ctx.fill();
      });
      break;
    }
    case 'fern':
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(-10, -22);
      ctx.lineTo(0, -8);
      ctx.lineTo(10, -26);
      ctx.lineTo(20, 0);
      ctx.closePath();
      ctx.fill();
      break;
    case 'ruin_pillar':
      ctx.fillStyle = '#64748b';
      ctx.fillRect(-16, -78, 32, 78);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-20, -86, 40, 12);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-16, -78, 32, 78);
      break;
    case 'radar':
      ctx.fillStyle = '#475569';
      ctx.fillRect(-6, -68, 12, 68);
      ctx.save();
      ctx.translate(0, -70);
      ctx.rotate(Math.sin(time * 1.4) * 0.45);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(0, 0, 22, -Math.PI * 0.85, Math.PI * 0.15);
      ctx.lineTo(0, 0);
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      break;
    case 'sandbag':
      ctx.fillStyle = '#d6c19e';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      ctx.fillRect(-24, -14, 24, 14);
      ctx.strokeRect(-24, -14, 24, 14);
      ctx.fillRect(0, -14, 24, 14);
      ctx.strokeRect(0, -14, 24, 14);
      ctx.fillRect(-12, -26, 24, 13);
      ctx.strokeRect(-12, -26, 24, 13);
      break;
    case 'cactus':
      ctx.fillStyle = '#16a34a';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      ctx.fillRect(-7, -58, 14, 58);
      ctx.strokeRect(-7, -58, 14, 58);
      ctx.fillRect(-22, -40, 15, 10);
      ctx.fillRect(-22, -52, 9, 18);
      ctx.fillRect(7, -34, 15, 10);
      ctx.fillRect(13, -48, 9, 20);
      break;
    case 'crystal':
      ctx.fillStyle = '#2dd4bf';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-4, -48);
      ctx.lineTo(10, -24);
      ctx.lineTo(14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(204,251,241,0.7)';
      ctx.beginPath();
      ctx.moveTo(-5, -8);
      ctx.lineTo(-3, -38);
      ctx.lineTo(2, -16);
      ctx.closePath();
      ctx.fill();
      break;
    case 'pine':
      ctx.fillStyle = '#713f12';
      ctx.fillRect(-5, -24, 10, 24);
      ctx.fillStyle = '#166534';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(0, -96 + i * 22);
        ctx.lineTo(-28 + i * 4, -56 + i * 20);
        ctx.lineTo(28 - i * 4, -56 + i * 20);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#f0f9ff';
      ctx.beginPath();
      ctx.moveTo(0, -96);
      ctx.lineTo(-14, -74);
      ctx.lineTo(14, -74);
      ctx.closePath();
      ctx.fill();
      break;
    case 'ufo_tube':
      ctx.fillStyle = '#334155';
      ctx.fillRect(-16, -80, 32, 80);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.55)';
      ctx.fillRect(-10, -72, 20, 64);
      ctx.fillStyle = '#a78bfa';
      const by = -20 - ((time * 32 + d.x) % 46);
      ctx.beginPath();
      ctx.arc(0, by, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'warning_sign':
      ctx.fillStyle = '#475569';
      ctx.fillRect(-2, -40, 4, 40);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -58);
      ctx.lineTo(14, -36);
      ctx.lineTo(-14, -36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-1.5, -50, 3, 8);
      ctx.fillRect(-1.5, -40, 3, 3);
      break;
    default:
      break;
  }
  ctx.restore();
}

export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  p: PlayerState,
  time: number,
  crouching = false
): void {
  if (p.dead && p.respawnTimer <= 0.1) return;
  if (p.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0 && !p.dead) {
    ctx.save();
    ctx.globalAlpha = 0.5;
  } else {
    ctx.save();
  }

  // Flowing red bandana tail in world coords
  if (p.bandanaPoints.length > 1) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(p.bandanaPoints[0].x, p.bandanaPoints[0].y);
    for (let i = 1; i < p.bandanaPoints.length; i++) {
      ctx.lineTo(p.bandanaPoints[i].x, p.bandanaPoints[i].y);
    }
    ctx.stroke();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  const cx = p.x + p.w / 2;
  const by = p.y + p.h;
  ctx.translate(cx, by);

  if (p.dead) {
    ctx.rotate(p.facing * Math.min(1.5, (1.4 - p.respawnTimer) * 2.5));
  }
  ctx.scale(p.squashX, p.squashY);

  // Shield bubble
  if (p.shieldTimer > 0) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -24, 34 + Math.sin(time * 12) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Power boost aura
  if (p.powerBoostTimer > 0) {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -24, 30 + Math.sin(time * 16) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  const flash = p.hurtTimer > 0.08;
  const moving = Math.abs(p.vx) > 25 && p.grounded && !crouching;
  const isCrouch = crouching && p.grounded && !p.jetpacking && !p.dead;
  const isAscending = !p.grounded && !p.jetpacking && p.vy < -60;
  const isFalling = !p.grounded && !p.jetpacking && p.vy > 60;

  // Dynamic leg pose across Run, Jump (tuck vs landing brace), Fly (trailing sweep), and Crouch
  const legSwing = isCrouch
    ? 4
    : p.jetpacking
    ? -7 + Math.sin(time * 18) * 2
    : isAscending
    ? 8
    : isFalling
    ? -5
    : moving
    ? Math.sin(p.runCycle * 14) * 10
    : 0;

  // Dynamic body pitch tilt: forward flight lean, jump tuck, shooting recoil kickback, run lean
  const flightTilt = p.jetpacking
    ? Math.max(-0.24, Math.min(0.32, (p.vx * p.facing) / 620))
    : 0;
  const runLean = moving ? 0.065 : 0;
  const jumpPitch = isAscending ? -0.08 : isFalling ? 0.07 : 0;
  const recoilLean = p.recoilOffset > 0.2 ? -Math.min(0.14, p.recoilOffset * 0.022) : 0;
  const bodyTilt = flightTilt + runLean + jumpPitch + recoilLean;
  const bodyDropY = isCrouch ? 9 : p.jetpacking ? Math.sin(time * 14) * 1.8 : 0;

  ctx.save();
  ctx.scale(p.facing, 1);
  ctx.translate(0, bodyDropY);
  if (isCrouch) {
    ctx.scale(1.06, 0.8);
  }
  ctx.rotate(bodyTilt);

  // Twin cylindrical titanium Jetpack with brushed specular shading
  if (flash) {
    ctx.fillStyle = '#ffffff';
  } else {
    const jpGrad = ctx.createLinearGradient(-20, -37, -8, -14);
    jpGrad.addColorStop(0, '#cbd5e1');
    jpGrad.addColorStop(0.42, '#64748b');
    jpGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = jpGrad;
  }
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-20, -37, 12, 23, 5);
  ctx.fill();
  ctx.stroke();
  // Thruster nozzle bell
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.roundRect(-18.5, -15, 9, 4.5, 1.5);
  ctx.fill();
  ctx.stroke();
  // Brushed metal specular highlight & orange core gauge
  if (!flash) {
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.beginPath();
    ctx.roundRect(-17.5, -35, 3, 18, 1.5);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.roundRect(-16.5, -30, 6, 5.5, 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.roundRect(-15.5, -29, 4, 2.2, 1);
    ctx.fill();
  }
  // Active jetpack flame cone + additive glow bloom
  if (p.jetpacking) {
    const fl = 14 + Math.random() * 14;
    drawEmissiveGlow(ctx, -14, -8 + fl * 0.35, 24, '#f97316', 0.48);
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-18, -12);
    ctx.quadraticCurveTo(-14, -12 + fl * 0.55, -14, -12 + fl);
    ctx.quadraticCurveTo(-14, -12 + fl * 0.55, -10, -12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(-16, -12);
    ctx.quadraticCurveTo(-14, -12 + fl * 0.35, -14, -12 + fl * 0.62);
    ctx.quadraticCurveTo(-14, -12 + fl * 0.35, -12, -12);
    ctx.closePath();
    ctx.fill();
  }

  // Contoured anatomical Legs & tactical combat boots (smooth rounded curves, no pixel blocks)
  const bootY = p.grounded ? -6 : p.jetpacking ? -3.5 : -8.5;
  ctx.lineWidth = 1.6;
  // Back leg (weathered Metal Slug khaki-olive cargo pants)
  ctx.fillStyle = flash ? '#fff' : '#7a6948';
  ctx.beginPath();
  ctx.roundRect(-6.5 - legSwing * 0.8, -17, 9, 14, 4);
  ctx.fill();
  ctx.stroke();
  // Back boot
  ctx.fillStyle = flash ? '#fff' : '#4a2b18';
  ctx.beginPath();
  ctx.roundRect(-6.5 - legSwing * 0.8, bootY, 12, 6.5, [2, 4, 2, 2]);
  ctx.fill();
  ctx.stroke();

  // Front leg with thigh highlight & dark knee pad
  if (flash) {
    ctx.fillStyle = '#fff';
  } else {
    const lgGrad = ctx.createLinearGradient(-2 + legSwing, -17, 8 + legSwing, -3);
    lgGrad.addColorStop(0, '#c2ad7c');
    lgGrad.addColorStop(0.55, '#9e885a');
    lgGrad.addColorStop(1, '#5e4f33');
    ctx.fillStyle = lgGrad;
  }
  ctx.beginPath();
  ctx.roundRect(-1.5 + legSwing, -17, 9.5, 14, 4.2);
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    // Tactical knee pad
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(0.8 + legSwing, -11.5, 5.5, 4.2, 1.8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(1.8 + legSwing, -10.8, 3.5, 1.3);
  }
  // Front combat boot with leather sheen
  if (flash) {
    ctx.fillStyle = '#fff';
  } else {
    const bGrad = ctx.createLinearGradient(0 + legSwing, bootY, 0 + legSwing, bootY + 6.5);
    bGrad.addColorStop(0, '#9a3412');
    bGrad.addColorStop(1, '#431407');
    ctx.fillStyle = bGrad;
  }
  ctx.beginPath();
  ctx.roundRect(-1.5 + legSwing, bootY, 12.5, 6.5, [2, 4.5, 2, 2]);
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    ctx.fillStyle = 'rgba(255,237,213,0.45)';
    ctx.beginPath();
    ctx.roundRect(0 + legSwing, bootY + 1, 7.5, 1.8, 1);
    ctx.fill();
  }

  // Sculpted Torso (gritty Metal Slug X olive-drab tactical vest over khaki shirt)
  if (flash) {
    ctx.fillStyle = '#ffffff';
  } else {
    const vestGrad = ctx.createLinearGradient(-11, -35, 11, -14);
    vestGrad.addColorStop(0, '#7d8551');
    vestGrad.addColorStop(0.5, '#545c34');
    vestGrad.addColorStop(1, '#2c301b');
    ctx.fillStyle = vestGrad;
  }
  ctx.beginPath();
  ctx.roundRect(-10.5, -35, 21, 21, [6, 6, 4, 4]);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Soft torso rim light
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.roundRect(5.5, -33, 3.2, 13, 1.6);
    ctx.fill();
    // Molded chest tactical pouches with flaps
    ctx.fillStyle = '#365314';
    ctx.beginPath();
    ctx.roundRect(-8, -30.5, 6.5, 8.5, 2);
    ctx.roundRect(1.5, -30.5, 6.5, 8.5, 2);
    ctx.fill();
    ctx.fillStyle = '#4d7c0f';
    ctx.fillRect(-7.5, -30, 5.5, 2.2);
    ctx.fillRect(2, -30, 5.5, 2.2);
  }

  // Tactical belt + brass buckle
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(-10.5, -18.5, 21, 4.8, 2);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.roundRect(-2.5, -18.5, 5.5, 4.8, 1.2);
  ctx.fill();
  if (!flash) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1.2, -17.6, 2, 1.6);
  }

  // Draped crimson tactical scarf
  ctx.fillStyle = flash ? '#fff' : '#b91c1c';
  ctx.beginPath();
  ctx.roundRect(-10, -37.2, 20, 5.2, 2.6);
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    ctx.fillStyle = '#f87171';
    ctx.beginPath();
    ctx.roundRect(-8, -36.2, 16, 1.8, 1);
    ctx.fill();
  }

  // Head — Smooth sculpted human profile with realistic radial skin shading
  if (flash) {
    ctx.fillStyle = '#fff';
  } else {
    const skinGrad = ctx.createRadialGradient(3, -44, 1.5, 0, -41.5, 13.5);
    skinGrad.addColorStop(0, '#ffecd7'); // Warm sunlit forehead/cheek highlight
    skinGrad.addColorStop(0.5, '#f6b882'); // Natural mid-tone skin
    skinGrad.addColorStop(0.84, '#d98855'); // Soft jaw warmth
    skinGrad.addColorStop(1, '#9c5630'); // Neck/under-jaw shadow
    ctx.fillStyle = skinGrad;
  }
  ctx.beginPath();
  ctx.moveTo(-8.5, -48);
  ctx.quadraticCurveTo(-9.5, -40, -6.5, -36.5);
  ctx.quadraticCurveTo(0, -34, 7.2, -36.2); // Sculpted chin/jaw
  ctx.quadraticCurveTo(9.8, -38.5, 9.6, -42.5); // Nose/cheek contour
  ctx.lineTo(8.8, -48.5);
  ctx.quadraticCurveTo(0, -52.5, -8.5, -48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Subtle cheek warmth, nose bridge highlight & jaw stubble
    ctx.fillStyle = 'rgba(220, 88, 72, 0.2)';
    ctx.beginPath();
    ctx.ellipse(3.2, -39.8, 2.6, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 240, 0.58)';
    ctx.beginPath();
    ctx.ellipse(6.5, -42.8, 1.4, 2.1, -0.2, 0, Math.PI * 2);
    ctx.fill();
    // Ear contour
    ctx.fillStyle = '#cf7f4c';
    ctx.beginPath();
    ctx.ellipse(-6.8, -42.8, 1.8, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Determined mouth + jaw shadow
    ctx.fillStyle = 'rgba(72, 38, 22, 0.28)';
    ctx.beginPath();
    ctx.roundRect(0.2, -37.8, 7.8, 2.2, 1);
    ctx.fill();
    ctx.fillStyle = '#5f2518';
    ctx.beginPath();
    ctx.roundRect(3.2, -37.6, 4.2, 1.1, 0.6);
    ctx.fill();
  }

  // Swept layered realistic hair (curved locks instead of block)
  if (flash) {
    ctx.fillStyle = '#fff';
  } else {
    const hairGrad = ctx.createLinearGradient(-4, -55, 6, -45);
    hairGrad.addColorStop(0, '#b45309');
    hairGrad.addColorStop(0.5, '#78350f');
    hairGrad.addColorStop(1, '#3b1503');
    ctx.fillStyle = hairGrad;
  }
  ctx.beginPath();
  ctx.moveTo(-10.2, -45);
  ctx.quadraticCurveTo(-11.5, -52.5, -3.5, -54.5);
  ctx.quadraticCurveTo(3.5, -56, 8.8, -51.2);
  ctx.quadraticCurveTo(10.8, -49.5, 9.5, -46.8);
  ctx.lineTo(-9, -46.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    // Soft hair crown highlight sheen
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-5.5, -52.4);
    ctx.quadraticCurveTo(1, -54.2, 6, -51);
    ctx.stroke();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.6;
  }

  // Curved Red Cloth Headband
  ctx.fillStyle = flash ? '#fff' : '#dc2626';
  ctx.beginPath();
  ctx.roundRect(-9.8, -47.6, 19.6, 3.8, 1.9);
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    ctx.fillStyle = '#fca5a5';
    ctx.beginPath();
    ctx.roundRect(-7.5, -47, 15, 1.2, 0.6);
    ctx.fill();
  }

  // Detailed expressive eye: sculpted brow, sclera, blue-hazel iris & crisp catchlight
  if (!flash) {
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.roundRect(1.5, -44.2, 6.2, 1.5, 0.7);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(4.4, -41.4, 2.7, 1.9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath();
    ctx.arc(5.1, -41.3, 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#090e17';
    ctx.beginPath();
    ctx.arc(5.2, -41.3, 0.85, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(4.7, -41.9, 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Dynamic aiming arm & weapon (rotates cleanly toward aimAngle & lowers smoothly while crouching)
  const localAim = p.facing === 1 ? p.aimAngle : Math.PI - p.aimAngle;
  ctx.save();
  ctx.translate(p.facing * 2, isCrouch ? -18 : -26 + bodyDropY * 0.6);
  ctx.scale(p.facing, 1);
  ctx.rotate(localAim);
  ctx.translate(-p.recoilOffset * 1.25, 0);

  if (p.throwAnimTimer > 0) {
    ctx.fillStyle = '#fdba74';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.fillRect(0, -10, 14, 7);
    ctx.strokeRect(0, -10, 14, 7);
  } else {
    drawHeldWeapon(ctx, p.weapon);
  }
  ctx.restore();

  ctx.restore();
}

function drawHeldWeapon(ctx: CanvasRenderingContext2D, weapon: WeaponId): void {
  const spec = WEAPONS[weapon];
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  // Arm sleeve
  ctx.fillStyle = '#65a30d';
  ctx.fillRect(-4, -3, 10, 7);
  ctx.strokeRect(-4, -3, 10, 7);

  if (weapon === 'pistol') {
    ctx.fillStyle = spec.color;
    ctx.fillRect(6, -5, 15, 7);
    ctx.strokeRect(6, -5, 15, 7);
    ctx.fillStyle = '#334155';
    ctx.fillRect(6, 1, 5, 5);
  } else if (weapon === 'machine_gun') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(4, -6, 26, 9);
    ctx.strokeRect(4, -6, 26, 9);
    ctx.fillStyle = spec.color;
    ctx.fillRect(10, -4, 14, 5);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(15, 3, 5, 6);
  } else if (weapon === 'shotgun') {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(2, -4, 12, 7);
    ctx.fillStyle = '#334155';
    ctx.fillRect(12, -6, 20, 8);
    ctx.strokeRect(12, -6, 20, 8);
    ctx.fillStyle = spec.color;
    ctx.fillRect(14, 1, 10, 3);
  } else if (weapon === 'laser') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(4, -6, 24, 10);
    ctx.strokeRect(4, -6, 24, 10);
    ctx.fillStyle = spec.color;
    ctx.fillRect(10, -3, 18, 4);
    ctx.fillStyle = spec.accent;
    ctx.fillRect(26, -4, 5, 6);
  } else if (weapon === 'rocket') {
    ctx.fillStyle = '#3f6212';
    ctx.fillRect(-4, -9, 36, 13);
    ctx.strokeRect(-4, -9, 36, 13);
    ctx.fillStyle = spec.color;
    ctx.fillRect(26, -10, 7, 15);
    ctx.strokeRect(26, -10, 7, 15);
  } else if (weapon === 'plasma_blast') {
    ctx.fillStyle = '#3b0764';
    ctx.fillRect(4, -7, 24, 12);
    ctx.strokeRect(4, -7, 24, 12);
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.arc(28, -1, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (weapon === 'fireball') {
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(4, -6, 22, 11);
    ctx.strokeRect(4, -6, 22, 11);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(24, -7, 8, 13);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(26, -4, 4, 7);
  } else if (weapon === 'missile') {
    ctx.fillStyle = '#14532d';
    ctx.fillRect(0, -10, 30, 16);
    ctx.strokeRect(0, -10, 30, 16);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(26, -9, 6, 4);
    ctx.fillRect(26, -2, 6, 4);
    ctx.fillRect(26, 3, 6, 3);
  } else if (weapon === 'ultimate') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(2, -9, 28, 15);
    ctx.strokeRect(2, -9, 28, 15);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(8, -6, 18, 9);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(32, -1, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
  const cx = e.x + e.w / 2;
  const by = e.y + e.h;
  const flash = e.hitFlash > 0;

  ctx.save();
  ctx.translate(cx, by);

  // Windup telegraph alert ring/exclamation
  if (e.state === 'windup') {
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.font = 'bold 16px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('!', 0, -e.h - 16);
    ctx.fillText('!', 0, -e.h - 16);
  }

  ctx.scale(e.facing, 1);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;

  if (e.kind === 'soldier') {
    const leg = Math.abs(e.vx) > 10 ? Math.sin(e.animTime * 11) * 7 : 0;
    ctx.fillStyle = flash ? '#fff' : '#334155';
    ctx.fillRect(-7 - leg, -14, 7, 14);
    ctx.fillRect(1 + leg, -14, 7, 14);
    // Armor torso
    ctx.fillStyle = flash ? '#fff' : '#475569';
    ctx.fillRect(-10, -34, 20, 22);
    ctx.strokeRect(-10, -34, 20, 22);
    ctx.fillStyle = flash ? '#fff' : '#dc2626';
    ctx.fillRect(-10, -24, 20, 5);
    // Helmet
    ctx.fillStyle = flash ? '#fff' : '#1e293b';
    ctx.fillRect(-10, -47, 20, 14);
    ctx.strokeRect(-10, -47, 20, 14);
    ctx.fillStyle = '#f87171';
    ctx.fillRect(1, -41, 7, 4);
    // Rifle
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(2, -26, 22, 6);
    ctx.strokeRect(2, -26, 22, 6);
  } else if (e.kind === 'drone') {
    const hover = Math.sin(time * 8 + e.id) * 4;
    ctx.translate(0, hover - e.h / 2);
    // Rotor blades
    const rw = 22 + Math.sin(time * 40) * 6;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-rw, -18, rw * 2, 4);
    ctx.fillRect(-2, -16, 4, 8);
    // Drone body
    ctx.fillStyle = flash ? '#fff' : '#475569';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Glowing sensor eye
    ctx.fillStyle = e.state === 'windup' ? '#fef08a' : '#ef4444';
    ctx.beginPath();
    ctx.arc(6, 1, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-6, 10, 16, 6);
  } else if (e.kind === 'robot') {
    const stomp = Math.abs(e.vx) > 8 ? Math.sin(e.animTime * 8) * 6 : 0;
    // Heavy legs
    ctx.fillStyle = flash ? '#fff' : '#334155';
    ctx.fillRect(-14 - stomp, -18, 11, 18);
    ctx.strokeRect(-14 - stomp, -18, 11, 18);
    ctx.fillRect(4 + stomp, -18, 11, 18);
    ctx.strokeRect(4 + stomp, -18, 11, 18);
    // Bulky chassis
    ctx.fillStyle = flash ? '#fff' : '#64748b';
    ctx.fillRect(-19, -52, 38, 36);
    ctx.strokeRect(-19, -52, 38, 36);
    // Hazard stripe
    ctx.fillStyle = flash ? '#fff' : '#f59e0b';
    ctx.fillRect(-17, -26, 34, 6);
    // Visor head
    ctx.fillStyle = flash ? '#fff' : '#1e293b';
    ctx.fillRect(-12, -46, 28, 12);
    ctx.fillStyle = e.state === 'windup' ? '#fef08a' : '#ef4444';
    ctx.fillRect(-2, -43, 14, 6);
    // Twin cannon
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(10, -34, 22, 9);
    ctx.strokeRect(10, -34, 22, 9);
  } else if (e.kind === 'alien') {
    const bounce = e.grounded ? Math.abs(Math.sin(e.animTime * 9)) * 4 : 0;
    ctx.translate(0, -bounce);
    // Alien legs/tentacles
    ctx.fillStyle = flash ? '#fff' : '#7e22ce';
    ctx.fillRect(-12, -12, 6, 12);
    ctx.fillRect(-2, -12, 6, 12);
    ctx.fillRect(7, -12, 6, 12);
    // Slime/carapace body
    ctx.fillStyle = flash ? '#fff' : '#a855f7';
    ctx.beginPath();
    ctx.ellipse(0, -22, 18, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Spots
    ctx.fillStyle = flash ? '#fff' : '#4ade80';
    ctx.beginPath();
    ctx.arc(-6, -28, 4, 0, Math.PI * 2);
    ctx.arc(4, -30, 3, 0, Math.PI * 2);
    ctx.fill();
    // Glowing eyes
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(2, -24, 6, 6);
    ctx.fillRect(10, -22, 5, 5);
  } else if (e.kind === 'tank') {
    // Rounded armored treads housing with beveled wheel-arch fender
    ctx.fillStyle = flash ? '#fff' : '#18181b';
    ctx.beginPath();
    ctx.roundRect(-41, -18, 82, 18, 9);
    ctx.fill();
    ctx.stroke();

    // Inner track recess & tread cleats
    if (!flash) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-38, -15, 76, 12, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 1.2;
      for (let tx = -34; tx <= 34; tx += 7) {
        ctx.beginPath();
        ctx.moveTo(tx, -18);
        ctx.lineTo(tx, -15);
        ctx.moveTo(tx, -3);
        ctx.lineTo(tx, 0);
        ctx.stroke();
      }
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.5;
    }

    // Rounded wheel arches with recessed dark steel mesh grille backing
    for (let wx = -30; wx <= 30; wx += 15) {
      if (!flash) {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(wx, -9, 7.6, Math.PI, 0);
        ctx.fill();
        // Fine cross-hatch mesh inside each wheel arch
        ctx.strokeStyle = 'rgba(203,213,225,0.22)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(wx - 6, -11);
        ctx.lineTo(wx + 6, -11);
        ctx.moveTo(wx - 4, -14);
        ctx.lineTo(wx + 4, -14);
        ctx.stroke();
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 2.2;
      }
      // Road wheel rim + bolted hub
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(wx, -9, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(wx, -9, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.32)';
        ctx.beginPath();
        ctx.arc(wx - 1.5, -10.5, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Rounded armored fender skirt arching over wheels
    if (!flash) {
      ctx.fillStyle = '#3f5222';
      ctx.beginPath();
      ctx.roundRect(-41, -21, 82, 5.5, [4, 4, 1, 1]);
      ctx.fill();
      ctx.stroke();
      // Fender rivets
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      for (let rx = -34; rx <= 34; rx += 17) {
        ctx.fillRect(rx, -19.2, 2, 2);
      }
    }
    // Hull with glossy PBR clear-coat enamel paint
    ctx.fillStyle = flash ? '#fff' : '#4d7c0f';
    ctx.fillRect(-36, -34, 72, 18);
    if (!flash) drawGlossyPaintCoat(ctx, -36, -34, 72, 18, 0.9);
    ctx.strokeRect(-36, -34, 72, 18);
    // Star insignia
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-18, -28, 8, 8);
    // Emissive rear taillight + additive red bloom glow
    if (!flash) {
      drawEmissiveGlow(ctx, -37, -26, 15, '#ef4444', 0.62);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.roundRect(-38.5, -29, 3.8, 6, 1.5);
      ctx.fill();
      ctx.fillStyle = '#fecaca';
      ctx.fillRect(-37.6, -27.6, 1.6, 3.2);
      // Forward headlight beam with inverse-square distance falloff
      drawLightBeamFalloff(ctx, 36, -26, 125, 22, 'rgba(254, 243, 199, 0.34)');
    }
    // Turret with clear-coat specular sheen
    ctx.fillStyle = flash ? '#fff' : '#3f6212';
    ctx.fillRect(-18, -50, 38, 18);
    if (!flash) drawGlossyPaintCoat(ctx, -18, -50, 38, 18, 0.95);
    ctx.strokeRect(-18, -50, 38, 18);
    // Barrel with metallic gloss
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(14, -45, 34, 9);
    if (!flash) drawGlossyPaintCoat(ctx, 14, -45, 34, 9, 0.8);
    ctx.strokeRect(14, -45, 34, 9);
    if (e.state === 'windup') {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(48, -40, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (e.kind === 'heavy_trooper') {
    const leg = Math.abs(e.vx) > 8 ? Math.sin(e.animTime * 9) * 7 : 0;
    ctx.fillStyle = flash ? '#fff' : '#1e293b';
    ctx.fillRect(-10 - leg, -16, 9, 16);
    ctx.fillRect(2 + leg, -16, 9, 16);
    ctx.fillStyle = flash ? '#fff' : '#7f1d1d';
    ctx.fillRect(-14, -40, 28, 26);
    ctx.strokeRect(-14, -40, 28, 26);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-12, -26, 24, 5);
    ctx.fillStyle = flash ? '#fff' : '#0f172a';
    ctx.fillRect(-12, -54, 24, 15);
    ctx.strokeRect(-12, -54, 24, 15);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(2, -48, 8, 5);
    ctx.fillStyle = '#334155';
    ctx.fillRect(6, -32, 26, 10);
    ctx.strokeRect(6, -32, 26, 10);
  } else if (e.kind === 'flame_bot') {
    const stomp = Math.abs(e.vx) > 8 ? Math.sin(e.animTime * 8) * 6 : 0;
    ctx.fillStyle = flash ? '#fff' : '#431407';
    ctx.fillRect(-13 - stomp, -16, 10, 16);
    ctx.fillRect(4 + stomp, -16, 10, 16);
    ctx.fillStyle = flash ? '#fff' : '#ea580c';
    ctx.fillRect(-17, -46, 34, 32);
    ctx.strokeRect(-17, -46, 34, 32);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-8, -38, 18, 10);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(10, -32, 22, 8);
    ctx.strokeRect(10, -32, 22, 8);
  }

  ctx.restore();

  // Enemy health bar (shown when damaged or heavy units)
  if (
    e.hp < e.maxHp ||
    e.kind === 'tank' ||
    e.kind === 'robot' ||
    e.kind === 'heavy_trooper' ||
    e.kind === 'flame_bot'
  ) {
    const bw = e.kind === 'tank' ? 68 : 34;
    const bh = 5;
    const bx = cx - bw / 2;
    const barY = e.y - 12;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(bx - 1, barY - 1, bw + 2, bh + 2);
    const ratio = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(bx, barY, bw * ratio, bh);
  }
}

export function drawBoss(ctx: CanvasRenderingContext2D, b: BossState, time: number): void {
  if (b.defeated && b.deathTimer <= 0) return;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const flash = b.hitFlash > 0;
  const enraged = b.phase >= 2;

  ctx.save();
  ctx.translate(cx, b.y + b.h);
  if (b.defeated) {
    ctx.globalAlpha = Math.max(0, b.deathTimer / 2.2);
    ctx.translate(Math.sin(time * 50) * 6, 0);
  }
  ctx.scale(b.facing, 1);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;

  const hover = Math.sin(time * 5) * 6;
  const pulse = 0.5 + 0.5 * Math.sin(time * 12);

  if (b.kind === 'jungle_mech') {
    // Iron Viper Mech-Walker
    const stride = b.state === 'leap' ? 18 : Math.sin(b.animTime * 6) * 12;
    ctx.fillStyle = flash ? '#fff' : '#334155';
    ctx.fillRect(-38 - stride, -46, 24, 46);
    ctx.strokeRect(-38 - stride, -46, 24, 46);
    ctx.fillRect(14 + stride, -46, 24, 46);
    ctx.strokeRect(14 + stride, -46, 24, 46);
    // Main armored torso with glossy painted steel clear-coat
    ctx.fillStyle = flash ? '#fff' : '#15803d';
    ctx.fillRect(-52, -118, 104, 78);
    if (!flash) drawGlossyPaintCoat(ctx, -52, -118, 104, 78, 0.95);
    ctx.strokeRect(-52, -118, 104, 78);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-50, -56, 100, 12);
    // Glowing cockpit core
    ctx.fillStyle = b.state === 'windup' ? '#fef08a' : enraged ? '#ef4444' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(8, -84, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Shoulder mortar pod
    ctx.fillStyle = '#475569';
    ctx.fillRect(-36, -142, 42, 26);
    ctx.strokeRect(-36, -142, 42, 26);
    // Front Gatling arm
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(28, -86, 48, 22);
    ctx.strokeRect(28, -86, 48, 22);
  } else if (b.kind === 'siege_tank') {
    // Ironclad MK-IV with rounded armored wheel arches & perforated steel mesh detail
    ctx.fillStyle = flash ? '#fff' : '#14171f';
    ctx.beginPath();
    ctx.roundRect(-88, -34, 176, 34, 16);
    ctx.fill();
    ctx.stroke();

    // Inner track recess + heavy tread cleats
    if (!flash) {
      ctx.fillStyle = '#0c0f16';
      ctx.beginPath();
      ctx.roundRect(-82, -29, 164, 24, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148,163,184,0.3)';
      ctx.lineWidth = 2;
      for (let tx = -72; tx <= 72; tx += 12) {
        ctx.beginPath();
        ctx.moveTo(tx, -34);
        ctx.lineTo(tx, -29);
        ctx.moveTo(tx, -5);
        ctx.lineTo(tx, 0);
        ctx.stroke();
      }
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.8;
    }

    // Rounded wheel arches with protective mesh grilles, bolted hubs & rivets
    for (let wx = -68; wx <= 68; wx += 27) {
      if (!flash) {
        // Curved wheel-arch shadow well
        ctx.fillStyle = '#1f2937';
        ctx.beginPath();
        ctx.arc(wx, -17, 15.5, Math.PI, 0);
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Cross-hatch steel mesh grille detail inside the arch
        ctx.save();
        ctx.beginPath();
        ctx.arc(wx, -17, 14.5, Math.PI, 0);
        ctx.closePath();
        ctx.clip();
        ctx.strokeStyle = 'rgba(203,213,225,0.22)';
        ctx.lineWidth = 1;
        for (let mx = wx - 16; mx <= wx + 16; mx += 4) {
          ctx.beginPath();
          ctx.moveTo(mx, -32);
          ctx.lineTo(mx + 6, -17);
          ctx.moveTo(mx, -17);
          ctx.lineTo(mx + 6, -32);
          ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 2.6;
      }

      // Armored road wheel
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(wx, -17, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner recessed wheel rim + specular bolts
      if (!flash) {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(wx, -17, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        for (let bi = 0; bi < 6; bi++) {
          const ba = (bi / 6) * Math.PI * 2 + b.animTime * 1.4;
          ctx.beginPath();
          ctx.arc(wx + Math.cos(ba) * 5, -17 + Math.sin(ba) * 5, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(wx, -17, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Continuous curved heavy fender apron rounding off the wheel arches
    if (!flash) {
      const fGrad = ctx.createLinearGradient(0, -40, 0, -28);
      fGrad.addColorStop(0, '#64748b');
      fGrad.addColorStop(1, '#334155');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.roundRect(-88, -39, 176, 9, [8, 8, 2, 2]);
      ctx.fill();
      ctx.stroke();
      // Fender rivets
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      for (let rx = -78; rx <= 78; rx += 19.5) {
        ctx.beginPath();
        ctx.arc(rx, -34.5, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = flash ? '#fff' : '#475569';
    ctx.fillRect(-78, -84, 156, 54);
    if (!flash) drawGlossyPaintCoat(ctx, -78, -84, 156, 54, 1.0);
    ctx.strokeRect(-78, -84, 156, 54);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-76, -46, 152, 10);
    // Emissive dual rear taillights with pulsing HDR red bloom
    if (!flash) {
      const tailGlow = 0.56 + 0.24 * pulse;
      drawEmissiveGlow(ctx, -80, -68, 24, '#ef4444', tailGlow);
      drawEmissiveGlow(ctx, -80, -52, 20, '#ef4444', tailGlow * 0.85);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.roundRect(-81.5, -73, 5, 10, 2);
      ctx.roundRect(-81.5, -56, 5, 8, 2);
      ctx.fill();
      ctx.fillStyle = '#fee2e2';
      ctx.fillRect(-80.2, -71, 2.2, 6);
      ctx.fillRect(-80.2, -54.5, 2.2, 5);
      // Twin armored searchlight beams with smooth distance falloff
      drawLightBeamFalloff(ctx, 78, -62, 190, 34, 'rgba(254, 240, 138, 0.38)');
    }
    // Dual turrets with glossy steel clear-coat
    ctx.fillStyle = flash ? '#fff' : '#334155';
    ctx.fillRect(-44, -124, 90, 44);
    if (!flash) drawGlossyPaintCoat(ctx, -44, -124, 90, 44, 1.05);
    ctx.strokeRect(-44, -124, 90, 44);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(36, -112, 68, 18);
    if (!flash) drawGlossyPaintCoat(ctx, 36, -112, 68, 18, 0.85);
    ctx.strokeRect(36, -112, 68, 18);
    ctx.fillStyle = enraged ? '#ef4444' : '#facc15';
    ctx.fillRect(-10, -108, 22, 12);
  } else if (b.kind === 'gunship') {
    ctx.translate(0, hover - 20);
    // Helicopter rotors
    const rw = 88 + Math.sin(time * 45) * 14;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-rw, -118, rw * 2, 7);
    ctx.fillRect(-8, -114, 16, 22);
    // Hull
    ctx.fillStyle = flash ? '#fff' : '#b45309';
    ctx.beginPath();
    ctx.moveTo(-88, -68);
    ctx.lineTo(54, -92);
    ctx.lineTo(84, -52);
    ctx.lineTo(52, -24);
    ctx.lineTo(-76, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cockpit glass
    ctx.fillStyle = b.state === 'windup' ? '#fef08a' : '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(22, -78);
    ctx.lineTo(58, -74);
    ctx.lineTo(74, -50);
    ctx.lineTo(22, -46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Missile rack
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-28, -28, 56, 18);
    ctx.strokeRect(-28, -28, 56, 18);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(24, -24, 12, 10);
  } else if (b.kind === 'cavern_driller') {
    // Core Crusher
    ctx.fillStyle = flash ? '#fff' : '#334155';
    ctx.fillRect(-60, -108, 120, 88);
    ctx.strokeRect(-60, -108, 120, 88);
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(-52, -96, 104, 16);
    // Spinning drill cone
    ctx.fillStyle = flash ? '#fff' : '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(58, -98);
    ctx.lineTo(116 + pulse * 6, -62);
    ctx.lineTo(58, -26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Treads
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-64, -24, 128, 24);
    ctx.strokeRect(-64, -24, 128, 24);
    // Core crystal eye
    ctx.fillStyle = enraged ? '#f43f5e' : '#2dd4bf';
    ctx.beginPath();
    ctx.arc(0, -56, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (b.kind === 'cryo_titan') {
    const stride = b.state === 'leap' ? 20 : Math.sin(b.animTime * 5) * 14;
    ctx.fillStyle = flash ? '#fff' : '#0284c7';
    ctx.fillRect(-44 - stride, -52, 26, 52);
    ctx.strokeRect(-44 - stride, -52, 26, 52);
    ctx.fillRect(18 + stride, -52, 26, 52);
    ctx.strokeRect(18 + stride, -52, 26, 52);
    // Massive icy mech body
    ctx.fillStyle = flash ? '#fff' : '#bae6fd';
    ctx.fillRect(-60, -138, 120, 92);
    ctx.strokeRect(-60, -138, 120, 92);
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(-48, -124, 96, 26);
    ctx.fillStyle = b.state === 'windup' ? '#fef08a' : '#38bdf8';
    ctx.fillRect(-16, -118, 40, 14);
    // Shoulder ice spires
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(-54, -138);
    ctx.lineTo(-42, -172);
    ctx.lineTo(-22, -138);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(36, -96, 48, 24);
    ctx.strokeRect(36, -96, 48, 24);
  } else if (b.kind === 'fortress_warden') {
    // Heavily armored crimson citadel walker
    const stride = Math.sin(b.animTime * 5) * 10;
    ctx.fillStyle = flash ? '#fff' : '#27272a';
    ctx.fillRect(-46 - stride, -46, 28, 46);
    ctx.strokeRect(-46 - stride, -46, 28, 46);
    ctx.fillRect(18 + stride, -46, 28, 46);
    ctx.strokeRect(18 + stride, -46, 28, 46);
    ctx.fillStyle = flash ? '#fff' : '#991b1b';
    ctx.fillRect(-62, -134, 124, 92);
    ctx.strokeRect(-62, -134, 124, 92);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-58, -124, 116, 12);
    ctx.fillRect(-58, -56, 116, 10);
    ctx.fillStyle = b.state === 'windup' ? '#fef08a' : '#f43f5e';
    ctx.fillRect(8, -104, 34, 22);
    ctx.strokeRect(8, -104, 34, 22);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(34, -84, 54, 18);
    ctx.strokeRect(34, -84, 54, 18);
  } else if (b.kind === 'magma_golem') {
    // Molten volcanic colossus
    const stomp = Math.sin(b.animTime * 4.5) * 10;
    ctx.fillStyle = flash ? '#fff' : '#431407';
    ctx.fillRect(-48 - stomp, -48, 30, 48);
    ctx.strokeRect(-48 - stomp, -48, 30, 48);
    ctx.fillRect(18 + stomp, -48, 30, 48);
    ctx.strokeRect(18 + stomp, -48, 30, 48);
    ctx.fillStyle = flash ? '#fff' : '#7c2d12';
    ctx.fillRect(-64, -142, 128, 98);
    ctx.strokeRect(-64, -142, 128, 98);
    // Glowing lava veins
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-48, -120, 96, 14);
    ctx.fillRect(-14, -140, 28, 94);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, -98, 22 + pulse * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(42, -104, 42, 34);
    ctx.strokeRect(42, -104, 42, 34);
  } else if (b.kind === 'alien_saucer') {
    ctx.translate(0, hover - 22);
    ctx.fillStyle = flash ? '#fff' : '#312e81';
    ctx.beginPath();
    ctx.ellipse(0, -48, 92, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = b.state === 'windup' ? '#fef08a' : '#22d3ee';
    ctx.beginPath();
    ctx.arc(0, -68, 42, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#a855f7';
    for (let lx = -58; lx <= 58; lx += 29) {
      ctx.beginPath();
      ctx.arc(lx, -34, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (b.kind === 'dark_commander') {
    // Dark armored floating commander exosuit
    ctx.translate(0, hover - 4);
    ctx.fillStyle = flash ? '#fff' : '#18181b';
    ctx.fillRect(-50, -138, 100, 118);
    ctx.strokeRect(-50, -138, 100, 118);
    // Crimson shoulder cape
    ctx.fillStyle = '#be123c';
    ctx.fillRect(-68, -132, 22, 92);
    ctx.strokeRect(-68, -132, 22, 92);
    ctx.fillRect(46, -132, 22, 92);
    ctx.strokeRect(46, -132, 22, 92);
    // Visor
    ctx.fillStyle = b.state === 'windup' ? '#fef08a' : '#f43f5e';
    ctx.fillRect(-16, -120, 46, 16);
    // Energy core
    ctx.fillStyle = enraged ? '#facc15' : '#e11d48';
    ctx.beginPath();
    ctx.arc(0, -76, 18 + pulse * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Heavy plasma cannon
    ctx.fillStyle = '#334155';
    ctx.fillRect(28, -92, 54, 24);
    ctx.strokeRect(28, -92, 54, 24);
  } else {
    // Omega Dreadnought / Xeno Core Final Boss
    ctx.translate(0, hover - 12);
    ctx.fillStyle = flash ? '#fff' : '#4c1d95';
    ctx.beginPath();
    ctx.arc(0, -80, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#312e81';
    ctx.fillRect(-94, -104, 34, 46);
    ctx.strokeRect(-94, -104, 34, 46);
    ctx.fillRect(60, -104, 34, 46);
    ctx.strokeRect(60, -104, 34, 46);
    const coreGrad = ctx.createRadialGradient(0, -80, 8, 0, -80, 40);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.4, b.state === 'windup' ? '#fef08a' : '#22d3ee');
    coreGrad.addColorStop(1, '#7e22ce');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, -80, 38 + pulse * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Emissive boss energy core bloom aura
  if (!b.defeated) {
    const coreColor =
      b.state === 'windup'
        ? '#fef08a'
        : b.kind === 'magma_golem'
        ? '#f97316'
        : b.kind === 'cryo_titan'
        ? '#38bdf8'
        : b.kind === 'alien_saucer' || b.kind === 'xeno_core'
        ? '#a855f7'
        : b.kind === 'dark_commander' || b.kind === 'fortress_warden'
        ? '#f43f5e'
        : '#facc15';
    drawEmissiveGlow(ctx, cx, cy, b.w * 0.62, coreColor, b.state === 'windup' ? 0.36 : 0.18);
  }

  // Boss windup telegraph laser line on attack
  if (
    b.state === 'windup' &&
    !b.defeated &&
    (b.kind === 'gunship' || b.kind === 'alien_saucer' || b.kind === 'dark_commander')
  ) {
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(b.telegraphX, b.telegraphY);
    ctx.stroke();
    ctx.restore();
  }
}
