import { BiomeId, GraphicsQuality, PlatformStyle } from './types';

/**
 * Ultra-HD procedural PBR-inspired 2D surface texture cache & cinematic lighting engine.
 * Synthesizes 128x128 offscreen multi-layer textures (diffuse, normal-lit bevels,
 * specular highlights, emissive veins) once per biome/style for crisp AAA 2D depth
 * with adaptive PC + mobile GPU performance (ultra / balanced / performance).
 */

let currentQuality: GraphicsQuality = 'ultra';
const patternCache = new Map<string, CanvasPattern | null>();

export function setGraphicsQuality(q: GraphicsQuality): void {
  currentQuality = q;
}

export function getGraphicsQuality(): GraphicsQuality {
  return currentQuality;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Generate & cache a crisp 256x256 (Ultra) procedural diffuse + normal-lit + specular surface pattern. */
export function getSurfacePattern(
  ctx: CanvasRenderingContext2D,
  biome: BiomeId,
  style: PlatformStyle
): CanvasPattern | null {
  if (currentQuality === 'performance') return null;
  const key = `${currentQuality}_${biome}_${style}`;
  if (patternCache.has(key)) return patternCache.get(key) || null;

  if (typeof document === 'undefined') return null;
  const size = currentQuality === 'ultra' ? 256 : 64;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (!octx) return null;

  const scale = size / 64;

  if (
    biome === 'military' ||
    biome === 'fortress' ||
    biome === 'dark_base' ||
    style === 'steel' ||
    style === 'dark_steel'
  ) {
    // Multi-layer realistic asphalt tarmac: bitumen base, coarse mineral aggregate, silica glints & hairline tar cracks
    const tarmacBase = octx.createLinearGradient(0, 0, 0, size);
    tarmacBase.addColorStop(0, 'rgba(34,36,40,0.22)');
    tarmacBase.addColorStop(0.5, 'rgba(20,22,26,0.12)');
    tarmacBase.addColorStop(1, 'rgba(12,13,16,0.28)');
    octx.fillStyle = tarmacBase;
    octx.fillRect(0, 0, size, size);

    // Coarse & fine crushed-stone aggregate noise
    const specks = Math.round(320 * scale * scale);
    for (let i = 0; i < specks; i++) {
      const px = Math.floor(seededRand(i + 1) * size);
      const py = Math.floor(seededRand(i + 17) * size);
      const r = seededRand(i + 33);
      if (r > 0.86) {
        // Silica / limestone glint fleck
        octx.fillStyle = 'rgba(226,232,240,0.18)';
        octx.fillRect(px, py, 1.5, 1.5);
      } else if (r > 0.56) {
        octx.fillStyle = 'rgba(148,163,184,0.11)';
        octx.fillRect(px, py, 2, 1);
      } else {
        // Dark bitumen pore
        octx.fillStyle = 'rgba(0,0,0,0.32)';
        octx.fillRect(px, py, r < 0.16 ? 2 : 1, 1);
      }
    }

    // Subtle weathered horizontal tire-wear sheen bands
    octx.fillStyle = 'rgba(255,255,255,0.04)';
    octx.fillRect(0, size * 0.18, size, size * 0.12);
    octx.fillRect(0, size * 0.64, size, size * 0.1);

    // Hairline sealed tar cracks for authentic road realism
    octx.strokeStyle = 'rgba(5,6,8,0.42)';
    octx.lineWidth = Math.max(1, 0.8 * scale);
    octx.beginPath();
    octx.moveTo(size * 0.08, size * 0.22);
    octx.lineTo(size * 0.24, size * 0.3);
    octx.lineTo(size * 0.36, size * 0.25);
    octx.moveTo(size * 0.62, size * 0.72);
    octx.lineTo(size * 0.78, size * 0.64);
    octx.lineTo(size * 0.92, size * 0.76);
    octx.stroke();

    // Subtle concrete/asphalt expansion seam & armor rivets
    const tile = 32 * scale;
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        octx.strokeStyle = 'rgba(0,0,0,0.22)';
        octx.lineWidth = 1;
        octx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);

        octx.strokeStyle = 'rgba(255,255,255,0.08)';
        octx.beginPath();
        octx.moveTo(x + 1.5, y + tile - 2);
        octx.lineTo(x + 1.5, y + 1.5);
        octx.lineTo(x + tile - 2, y + 1.5);
        octx.stroke();

        const offR = 4 * scale;
        const corners = [
          [x + offR, y + offR],
          [x + tile - offR, y + offR],
          [x + offR, y + tile - offR],
          [x + tile - offR, y + tile - offR],
        ];
        for (const [rx, ry] of corners) {
          octx.fillStyle = 'rgba(0,0,0,0.42)';
          octx.beginPath();
          octx.arc(rx + 0.5, ry + 0.5, 1.3 * scale, 0, Math.PI * 2);
          octx.fill();
          octx.fillStyle = 'rgba(241,245,249,0.24)';
          octx.beginPath();
          octx.arc(rx, ry, 1.1 * scale, 0, Math.PI * 2);
          octx.fill();
        }
      }
    }
  } else if (biome === 'snow' || style === 'ice') {
    // Frosted crystalline specular ice grain, internal refraction facets & cold subsurface glow
    const sheen = octx.createLinearGradient(0, 0, size, size);
    sheen.addColorStop(0, 'rgba(224,242,254,0.16)');
    sheen.addColorStop(0.5, 'rgba(125,211,252,0.04)');
    sheen.addColorStop(1, 'rgba(255,255,255,0.14)');
    octx.fillStyle = sheen;
    octx.fillRect(0, 0, size, size);

    const flakes = Math.round(90 * scale * scale);
    for (let i = 0; i < flakes; i++) {
      const px = seededRand(i + 5) * size;
      const py = seededRand(i + 29) * size;
      const glint = seededRand(i + 47) > 0.72;
      octx.fillStyle = glint ? 'rgba(255,255,255,0.38)' : 'rgba(186,230,253,0.14)';
      octx.fillRect(px, py, glint ? 2 : 3, glint ? 2 : 1.5);
    }

    octx.strokeStyle = 'rgba(255,255,255,0.24)';
    octx.lineWidth = 1.1;
    octx.beginPath();
    octx.moveTo(4 * scale, 14 * scale);
    octx.lineTo(26 * scale, 2 * scale);
    octx.lineTo(44 * scale, 18 * scale);
    octx.moveTo(18 * scale, 58 * scale);
    octx.lineTo(50 * scale, 36 * scale);
    octx.stroke();
  } else if (biome === 'desert' || style === 'sandstone') {
    // Wind-rippled sandstone strata + sunlit mineral quartz sparkles
    for (let y = 0; y < size; y += 6 * scale) {
      octx.fillStyle =
        Math.floor(y / (6 * scale)) % 2 === 0
          ? 'rgba(255,245,205,0.12)'
          : 'rgba(120,53,15,0.15)';
      octx.fillRect(0, y, size, 2.5 * scale);
    }
    const grains = Math.round(160 * scale * scale);
    for (let i = 0; i < grains; i++) {
      const px = Math.floor(seededRand(i + 7) * size);
      const py = Math.floor(seededRand(i + 41) * size);
      octx.fillStyle =
        seededRand(i + 11) > 0.56 ? 'rgba(255,250,230,0.16)' : 'rgba(92,40,12,0.2)';
      octx.fillRect(px, py, 2, 1.5);
    }
  } else if (biome === 'lava' || style === 'lava_rock') {
    // Cracked volcanic basalt with glowing emissive subsurface magma fissures
    const stones = Math.round(170 * scale * scale);
    for (let i = 0; i < stones; i++) {
      const px = Math.floor(seededRand(i + 13) * size);
      const py = Math.floor(seededRand(i + 61) * size);
      octx.fillStyle =
        seededRand(i + 19) > 0.62 ? 'rgba(255,180,100,0.09)' : 'rgba(0,0,0,0.3)';
      octx.fillRect(px, py, 3, 2);
    }
    // Outer magma glow
    octx.strokeStyle = 'rgba(249,115,22,0.36)';
    octx.lineWidth = 2.6 * scale;
    octx.beginPath();
    octx.moveTo(0, 24 * scale);
    octx.lineTo(22 * scale, 30 * scale);
    octx.lineTo(38 * scale, 12 * scale);
    octx.lineTo(size, 24 * scale);
    octx.moveTo(22 * scale, 30 * scale);
    octx.lineTo(30 * scale, size);
    octx.stroke();
    // Hot inner ember core
    octx.strokeStyle = 'rgba(254,240,138,0.34)';
    octx.lineWidth = 1;
    octx.stroke();
  } else if (biome === 'spaceship' || biome === 'final_world' || style === 'alien') {
    // Precision composite hull plating with subtle emissive neon circuit conduits
    octx.strokeStyle = 'rgba(56,189,248,0.16)';
    octx.lineWidth = 1;
    octx.strokeRect(2 * scale, 2 * scale, size - 4 * scale, 28 * scale);
    octx.strokeRect(2 * scale, 34 * scale, size - 4 * scale, 28 * scale);

    octx.fillStyle = 'rgba(167,139,250,0.22)';
    octx.fillRect(8 * scale, 14 * scale, 18 * scale, 2);
    octx.fillRect(38 * scale, 46 * scale, 18 * scale, 2);
    octx.fillStyle = 'rgba(56,189,248,0.3)';
    octx.fillRect(8 * scale, 14 * scale, 4 * scale, 2);
    octx.fillRect(52 * scale, 46 * scale, 4 * scale, 2);

    const micro = Math.round(90 * scale * scale);
    for (let i = 0; i < micro; i++) {
      const px = Math.floor(seededRand(i + 3) * size);
      const py = Math.floor(seededRand(i + 23) * size);
      octx.fillStyle = 'rgba(255,255,255,0.08)';
      octx.fillRect(px, py, 2, 1);
    }
  } else {
    // Rich mossy organic soil / stone pebble normal-lit bump detail (jungle & cave)
    const pebbles = Math.round(180 * scale * scale);
    for (let i = 0; i < pebbles; i++) {
      const px = Math.floor(seededRand(i + 2) * size);
      const py = Math.floor(seededRand(i + 37) * size);
      const r = seededRand(i + 59) > 0.7 ? 2.6 * scale : 1.5 * scale;
      // Shadow side
      octx.fillStyle = 'rgba(0,0,0,0.2)';
      octx.beginPath();
      octx.arc(px + 0.8, py + 0.8, r * 0.65, 0, Math.PI * 2);
      octx.fill();
      // Lit crown
      octx.fillStyle = seededRand(i + 71) > 0.45 ? 'rgba(255,255,255,0.1)' : 'rgba(134,239,172,0.07)';
      octx.beginPath();
      octx.arc(px, py, r * 0.58, 0, Math.PI * 2);
      octx.fill();
    }
  }

  const pattern = ctx.createPattern(off, 'repeat');
  patternCache.set(key, pattern);
  return pattern;
}

/**
 * Multi-layered raymarched-style volumetric cumulus cloud with directional rim scattering.
 * When `isMoonlight` is true, clouds catch a luminous silver-blue lunar rim & forward scatter
 * oriented toward `(lightX, lightY)` against a deep cool underbelly.
 */
export function drawVolumetricCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  baseColor: string,
  tintColor: string,
  alpha = 0.88,
  lightX?: number,
  lightY?: number,
  isMoonlight = false
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  const cloudCx = x + 48 * scale;
  const cloudCy = y + 6 * scale;
  const hasLight = lightX !== undefined && lightY !== undefined;
  const lx = hasLight ? Math.max(-1, Math.min(1, (lightX - cloudCx) / 360)) : 0.35;
  const ly = hasLight ? Math.max(-1, Math.min(1, (lightY - cloudCy) / 220)) : -0.7;

  // Wide soft ambient underside shadow
  ctx.fillStyle = isMoonlight ? 'rgba(6, 12, 26, 0.34)' : 'rgba(15, 23, 42, 0.2)';
  ctx.beginPath();
  ctx.ellipse(48 - lx * 6, 22, 56, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main cloud puffs with directional top/side scattering gradient
  const cg = ctx.createLinearGradient(48 + lx * 42, -20 + ly * 18, 48 - lx * 34, 28);
  cg.addColorStop(0, isMoonlight ? '#e0f2fe' : tintColor);
  cg.addColorStop(0.45, baseColor);
  cg.addColorStop(1, isMoonlight ? 'rgba(15, 23, 42, 0.78)' : 'rgba(100, 116, 139, 0.62)');
  ctx.fillStyle = cg;

  ctx.beginPath();
  ctx.arc(18, 12, 18, 0, Math.PI * 2);
  ctx.arc(40, 1, 25, 0, Math.PI * 2);
  ctx.arc(68, 8, 21, 0, Math.PI * 2);
  ctx.arc(85, 14, 14, 0, Math.PI * 2);
  ctx.fill();

  // Crisp directional specular silver/sunlit crest facing the light source
  ctx.fillStyle = isMoonlight ? 'rgba(224, 242, 254, 0.78)' : 'rgba(255,255,255,0.52)';
  ctx.beginPath();
  ctx.arc(38 + lx * 6, -6 + ly * 3, 14, Math.PI * 1.08, Math.PI * 1.88);
  ctx.arc(65 + lx * 5, 2 + ly * 2, 10.5, Math.PI * 1.12, Math.PI * 1.86);
  ctx.fill();

  // Forward-scattering silver lining halo toward the moon/sun
  if (currentQuality === 'ultra') {
    const sss = ctx.createRadialGradient(
      48 + lx * 28,
      2 + ly * 12,
      2,
      48 + lx * 20,
      4 + ly * 8,
      36
    );
    if (isMoonlight) {
      sss.addColorStop(0, 'rgba(224, 242, 254, 0.56)');
      sss.addColorStop(0.45, 'rgba(125, 211, 252, 0.24)');
      sss.addColorStop(1, 'rgba(125, 211, 252, 0)');
    } else {
      sss.addColorStop(0, 'rgba(255,252,235,0.34)');
      sss.addColorStop(1, 'rgba(255,252,235,0)');
    }
    ctx.fillStyle = sss;
    ctx.beginPath();
    ctx.arc(48 + lx * 20, 4 + ly * 8, 36, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/** Volumetric diagonal god-rays with inverse-square light falloff dimming distant beams. */
export function drawVolumetricLightShafts(
  ctx: CanvasRenderingContext2D,
  sunX: number,
  sunY: number,
  viewW: number,
  viewH: number,
  color: string,
  time: number,
  strength = 0.085
): void {
  if (currentQuality === 'performance') return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rayCount = currentQuality === 'ultra' ? 6 : 3;
  for (let i = 0; i < rayCount; i++) {
    const phase = Math.sin(time * 0.38 + i * 1.3);
    const spread = (i - (rayCount - 1) / 2) * 165 + phase * 34;
    const widthTop = 24 + (i % 3) * 12;
    const widthBot = 135 + (i % 3) * 42;
    // Distance attenuation: distant shafts dim smoothly via inverse-square falloff
    const lateralDist = Math.abs(spread) / Math.max(1, viewW * 0.5);
    const distFalloff = 1 / (1 + lateralDist * lateralDist * 1.85);
    const alphaMod = (0.72 + 0.28 * Math.cos(time * 0.52 + i)) * distFalloff;
    const grad = ctx.createLinearGradient(sunX, sunY, sunX - 240 + spread, viewH);
    grad.addColorStop(0, `rgba(255,250,224,${(strength * 1.5 * alphaMod).toFixed(3)})`);
    grad.addColorStop(0.28, `rgba(255,246,210,${(strength * 0.72 * alphaMod).toFixed(3)})`);
    grad.addColorStop(0.62, `rgba(255,244,200,${(strength * 0.22 * alphaMod).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sunX - widthTop * 0.5, sunY);
    ctx.lineTo(sunX + widthTop * 0.5, sunY);
    ctx.lineTo(Math.min(viewW + 220, sunX - 180 + spread + widthBot), viewH);
    ctx.lineTo(sunX - 280 + spread - widthBot * 0.42, viewH);
    ctx.closePath();
    ctx.fill();
  }

  // Soft Mie atmospheric scatter halo with exponential radial falloff
  const scatter = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 310);
  scatter.addColorStop(0, color);
  scatter.addColorStop(0.32, color);
  scatter.addColorStop(0.7, 'rgba(255,255,255,0.06)');
  scatter.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = strength * 1.65;
  ctx.fillStyle = scatter;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 310, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Directional headlight / searchlight cone with smooth inverse-square distance falloff. */
export function drawLightBeamFalloff(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  spreadY: number,
  color = 'rgba(254, 240, 138, 0.36)'
): void {
  if (currentQuality === 'performance') return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beam = ctx.createLinearGradient(x, y, x + length, y);
  beam.addColorStop(0, color);
  beam.addColorStop(0.32, 'rgba(254, 240, 138, 0.16)');
  beam.addColorStop(0.68, 'rgba(254, 240, 138, 0.045)');
  beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x, y - 4);
  ctx.lineTo(x + length, y - spreadY);
  ctx.lineTo(x + length, y + spreadY);
  ctx.lineTo(x, y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Atmospheric valley mist / fog band separating far parallax from foreground action. */
export function drawAtmosphericFog(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  _viewH: number,
  yTop: number,
  height: number,
  fogColor: string,
  alpha = 0.28
): void {
  if (currentQuality === 'performance') return;
  ctx.save();
  const fg = ctx.createLinearGradient(0, yTop, 0, yTop + height);
  fg.addColorStop(0, 'rgba(255,255,255,0)');
  fg.addColorStop(0.45, fogColor);
  fg.addColorStop(0.65, fogColor);
  fg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fg;
  ctx.fillRect(0, yTop, viewW, height);
  ctx.restore();
}

/** Dual-pass soft contact ambient-occlusion & directional penumbra ground shadow. */
export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  halfWidth: number,
  heightAboveGround: number
): void {
  if (heightAboveGround > 220) return;
  const t = Math.max(0, 1 - heightAboveGround / 220);

  ctx.save();
  // Wider directional soft penumbra
  const penumbraRx = halfWidth * (0.8 + 0.45 * t);
  const penumbraRy = Math.max(3.5, 7.5 * t);
  ctx.globalAlpha = 0.28 * t;
  const pg = ctx.createRadialGradient(cx + 3, groundY + 2, 1, cx + 3, groundY + 2, penumbraRx);
  pg.addColorStop(0, 'rgba(5, 9, 18, 0.85)');
  pg.addColorStop(0.65, 'rgba(5, 9, 18, 0.3)');
  pg.addColorStop(1, 'rgba(5, 9, 18, 0)');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.ellipse(cx + 3, groundY + 2, penumbraRx, penumbraRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tight dark ambient-occlusion core directly under contact surface
  const aoRx = halfWidth * (0.48 + 0.3 * t);
  const aoRy = Math.max(2, 4.5 * t);
  ctx.globalAlpha = 0.48 * t;
  const aog = ctx.createRadialGradient(cx, groundY + 1, 0.5, cx, groundY + 1, aoRx);
  aog.addColorStop(0, 'rgba(2, 6, 14, 0.96)');
  aog.addColorStop(0.7, 'rgba(2, 6, 14, 0.42)');
  aog.addColorStop(1, 'rgba(2, 6, 14, 0)');
  ctx.fillStyle = aog;
  ctx.beginPath();
  ctx.ellipse(cx, groundY + 1, aoRx, aoRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Multi-stage HDR bloom & emissive radial light glow around lasers, plasma, fire & neon. */
export function drawEmissiveGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha = 0.48
): void {
  if (currentQuality === 'performance') return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Wide soft atmospheric bloom halo
  const outer = ctx.createRadialGradient(x, y, Math.max(1, radius * 0.08), x, y, radius);
  outer.addColorStop(0, color);
  outer.addColorStop(0.4, color);
  outer.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = currentQuality === 'ultra' ? alpha : alpha * 0.7;
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  // Hot white specular HDR core on Ultra quality
  if (currentQuality === 'ultra' && radius >= 14) {
    const coreR = radius * 0.34;
    const core = ctx.createRadialGradient(x, y, 0.5, x, y, coreR);
    core.addColorStop(0, 'rgba(255,255,255,0.68)');
    core.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = alpha * 0.75;
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, coreR, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Filmic tone-mapping inspired HDR color grade, dynamic day-night atmospheric drift,
 * warm-highlight / cool-shadow split toning, and soft cinematic edge vignette.
 */
export function drawPostProcessGrade(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  biome: BiomeId,
  time: number,
  inBonusZone: boolean
): void {
  if (currentQuality === 'performance') return;

  ctx.save();
  const cycle = 0.5 + 0.5 * Math.sin(time * 0.055);

  if (!inBonusZone && currentQuality === 'ultra') {
    // 1. Dynamic day-night atmospheric tint cycle (subtle to preserve 100% clarity)
    const tint =
      biome === 'lava'
        ? `rgba(249, 115, 22, ${(0.045 + cycle * 0.045).toFixed(3)})`
        : biome === 'snow'
        ? `rgba(186, 230, 253, ${(0.035 + (1 - cycle) * 0.04).toFixed(3)})`
        : biome === 'spaceship' || biome === 'final_world' || biome === 'dark_base'
        ? `rgba(139, 92, 246, ${(0.04 + cycle * 0.035).toFixed(3)})`
        : `rgba(255, 236, 179, ${(0.025 + cycle * 0.035).toFixed(3)})`;
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, viewW, viewH);

    // 2. Subtle filmic upper-sky highlight lift (HDR shoulder feel)
    ctx.globalCompositeOperation = 'screen';
    const lift = ctx.createLinearGradient(0, 0, 0, viewH * 0.45);
    lift.addColorStop(0, biome === 'lava' ? 'rgba(255,190,120,0.065)' : 'rgba(255,250,235,0.06)');
    lift.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lift;
    ctx.fillRect(0, 0, viewW, viewH * 0.45);

    // 3. Subtle cool-shadow / warm-ground atmospheric split-tone & wet-surface specular depth
    ctx.globalCompositeOperation = 'multiply';
    const split = ctx.createLinearGradient(0, 0, 0, viewH);
    split.addColorStop(0, 'rgba(242,246,255,1)');
    split.addColorStop(0.65, 'rgba(255,252,245,1)');
    split.addColorStop(1, biome === 'snow' ? 'rgba(220,232,248,0.92)' : 'rgba(232,222,208,0.92)');
    ctx.fillStyle = split;
    ctx.fillRect(0, 0, viewW, viewH);

    // 4. Subtle animated water/horizon specular shimmer band
    ctx.globalCompositeOperation = 'screen';
    const shimmerY = viewH * 0.78;
    const shimmer = ctx.createLinearGradient(0, shimmerY, 0, shimmerY + 26);
    const shimmerAlpha = (0.03 + 0.02 * Math.sin(time * 2.2)).toFixed(3);
    shimmer.addColorStop(0, 'rgba(255,255,255,0)');
    shimmer.addColorStop(0.5, `rgba(255,244,214,${shimmerAlpha})`);
    shimmer.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shimmer;
    ctx.fillRect(0, shimmerY, viewW, 26);
  }

  // 5. Soft filmic edge vignette for AAA depth focus
  ctx.globalCompositeOperation = 'source-over';
  const maxR = Math.hypot(viewW, viewH) * 0.58;
  const vg = ctx.createRadialGradient(
    viewW * 0.5,
    viewH * 0.48,
    maxR * 0.56,
    viewW * 0.5,
    viewH * 0.5,
    maxR
  );
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, inBonusZone ? 'rgba(4,8,16,0.46)' : 'rgba(6,12,24,0.32)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.restore();
}

// --- Offscreen Sprite-Atlas Instanced Forest Renderer ---
const treeAtlasCache = new Map<string, HTMLCanvasElement>();

function getTreeSprite(kind: 'jungle' | 'pine' | 'palm', variant: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${kind}_${variant}`;
  const cached = treeAtlasCache.get(key);
  if (cached) return cached;

  const off = document.createElement('canvas');
  off.width = 96;
  off.height = 148;
  const c = off.getContext('2d');
  if (!c) return null;

  if (kind === 'pine') {
    // Weathered Metal Slug snowy pine tree instance
    c.fillStyle = variant === 0 ? '#3a2b24' : '#2d211b';
    c.fillRect(43, 98, 10, 48);
    const tiers = [
      { y: 18, w: 22, h: 30 },
      { y: 40, w: 32, h: 34 },
      { y: 66, w: 42, h: 36 },
      { y: 92, w: 46, h: 32 },
    ];
    for (const t of tiers) {
      const lg = c.createLinearGradient(0, t.y, 0, t.y + t.h);
      lg.addColorStop(0, variant === 0 ? '#5c6b63' : '#4a5750');
      lg.addColorStop(1, '#2d3630');
      c.fillStyle = lg;
      c.beginPath();
      c.moveTo(48, t.y);
      c.lineTo(48 - t.w, t.y + t.h);
      c.lineTo(48 + t.w, t.y + t.h);
      c.closePath();
      c.fill();
      // Frosted snow cap highlight
      c.fillStyle = 'rgba(235, 241, 246, 0.72)';
      c.beginPath();
      c.moveTo(48, t.y);
      c.lineTo(48 - t.w * 0.56, t.y + t.h * 0.48);
      c.lineTo(48, t.y + t.h * 0.36);
      c.lineTo(48 + t.w * 0.56, t.y + t.h * 0.48);
      c.closePath();
      c.fill();
    }
  } else if (kind === 'palm') {
    // Desert oasis palm tree instance
    c.strokeStyle = variant === 0 ? '#5c4128' : '#4a331f';
    c.lineWidth = 8;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(46, 144);
    c.quadraticCurveTo(variant === 0 ? 34 : 58, 92, 48, 38);
    c.stroke();
    const fronds = [-2.5, -1.9, -1.2, -0.5, 0.2, 0.9];
    for (let i = 0; i < fronds.length; i++) {
      const a = fronds[i];
      const len = 34 + (i % 2) * 8;
      c.strokeStyle = i % 2 === 0 ? '#556132' : '#3d4723';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(48, 40);
      c.quadraticCurveTo(
        48 + Math.cos(a) * len * 0.6,
        36 + Math.sin(a) * len * 0.5,
        48 + Math.cos(a) * len,
        48 + Math.sin(a) * len * 0.45 + 14
      );
      c.stroke();
    }
  } else {
    // Lush layered tropical jungle tree instance
    c.fillStyle = variant === 0 ? '#4d3622' : '#3b2919';
    c.beginPath();
    c.moveTo(41, 146);
    c.lineTo(44, 68);
    c.lineTo(52, 68);
    c.lineTo(55, 146);
    c.closePath();
    c.fill();

    const puffs = [
      [30, 68, 22],
      [66, 70, 21],
      [48, 48, 26],
      [34, 48, 19],
      [62, 50, 19],
    ];
    for (const [px, py, r] of puffs) {
      const cg = c.createRadialGradient(px - 4, py - 6, 3, px, py, r);
      cg.addColorStop(0, variant === 0 ? '#748242' : '#637039');
      cg.addColorStop(0.65, '#465229');
      cg.addColorStop(1, '#262e16');
      c.fillStyle = cg;
      c.beginPath();
      c.arc(px, py, r, 0, Math.PI * 2);
      c.fill();
    }
  }

  treeAtlasCache.set(key, off);
  return off;
}

/**
 * High-speed instanced forest renderer: stamps many depth-scaled, gently wind-swaying
 * trees from cached offscreen sprite templates in a single parallax sweep.
 */
export function drawInstancedForest(
  ctx: CanvasRenderingContext2D,
  biome: BiomeId,
  camX: number,
  viewW: number,
  baseY: number,
  time: number,
  layer: 'mid' | 'near'
): void {
  if (currentQuality === 'performance') return;
  if (biome !== 'jungle' && biome !== 'snow' && biome !== 'desert') return;

  const kind: 'jungle' | 'pine' | 'palm' =
    biome === 'snow' ? 'pine' : biome === 'desert' ? 'palm' : 'jungle';
  const spriteA = getTreeSprite(kind, 0);
  const spriteB = getTreeSprite(kind, 1);
  if (!spriteA || !spriteB) return;

  const parallax = layer === 'mid' ? 0.34 : 0.52;
  const spacing = layer === 'mid' ? 88 : 112;
  const alpha = layer === 'mid' ? 0.52 : 0.78;
  const scaleBase = layer === 'mid' ? 0.82 : 1.08;
  const count = Math.ceil(viewW / spacing) + 3;
  const scrollOffset = ((camX * parallax) % spacing + spacing) % spacing;
  const firstIdx = Math.floor((camX * parallax) / spacing) - 1;

  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < count; i++) {
    const worldIdx = firstIdx + i;
    const r = seededRand(worldIdx * 19.3 + (layer === 'mid' ? 11 : 73));
    // Natural clearing gaps in desert palms
    if (kind === 'palm' && r < 0.38) continue;

    const screenX = i * spacing - scrollOffset + (r - 0.5) * 38;
    const treeScale = scaleBase * (0.78 + r * 0.44);
    const drawW = 96 * treeScale;
    const drawH = 148 * treeScale;
    const sway = Math.sin(time * 1.15 + worldIdx * 0.9) * (layer === 'near' ? 0.032 : 0.018);

    ctx.save();
    ctx.translate(screenX, baseY + 12);
    ctx.rotate(sway);
    ctx.drawImage(r > 0.5 ? spriteA : spriteB, -drawW * 0.5, -drawH, drawW, drawH);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * PBR-inspired clear-coat glossy paint sheen overlay for armored vehicles & metallic props.
 * Adds a vertical Fresnel highlight gradient, angled glossy reflection ribbon, and crisp rim edge.
 */
export function drawGlossyPaintCoat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  strength = 1
): void {
  if (currentQuality === 'performance') return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 1, y + 1, Math.max(0, w - 2), Math.max(0, h - 2));
  ctx.clip();

  // Clear-coat vertical specular gradient (bright sky bounce on top, deep grounding shade below)
  const coat = ctx.createLinearGradient(0, y, 0, y + h);
  coat.addColorStop(0, `rgba(255,255,255,${(0.36 * strength).toFixed(3)})`);
  coat.addColorStop(0.28, `rgba(255,255,255,${(0.12 * strength).toFixed(3)})`);
  coat.addColorStop(0.55, 'rgba(255,255,255,0)');
  coat.addColorStop(1, `rgba(0,0,0,${(0.26 * strength).toFixed(3)})`);
  ctx.fillStyle = coat;
  ctx.fillRect(x, y, w, h);

  // Diagonal glossy enamel reflection ribbon
  ctx.fillStyle = `rgba(255,255,255,${(0.16 * strength).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.18, y);
  ctx.lineTo(x + w * 0.34, y);
  ctx.lineTo(x + w * 0.18, y + h);
  ctx.lineTo(x + w * 0.04, y + h);
  ctx.closePath();
  ctx.fill();

  // Crisp top Fresnel specular rim line
  ctx.fillStyle = `rgba(255,255,255,${(0.58 * strength).toFixed(3)})`;
  ctx.fillRect(x + 2, y + 1.5, Math.max(0, w - 4), 2);
  ctx.restore();
}
