import {
  BIRD_RADIUS,
  BIRD_SKINS,
  type BirdSkin,
  type BirdSkinPalette,
  type Cloud,
  type FloatingText,
  GROUND_HEIGHT,
  type Particle,
  type Pipe,
  PIPE_RIM_HEIGHT,
  PIPE_RIM_OVERHANG,
  PIPE_WIDTH,
  PLAYABLE_HEIGHT,
  type SkyTheme,
  type Star,
  WORLD_HEIGHT,
} from './types';

interface ThemeColors {
  skyTop: string;
  skyBottom: string;
  cloudFill: string;
  cloudShadow: string;
  cityFar: string;
  cityWindow: string;
  bushBack: string;
  bushFront: string;
  pipeLight: string;
  pipeBase: string;
  pipeDark: string;
  pipeOutline: string;
  groundTop: string;
  groundStripe: string;
  groundEarth: string;
  groundEarthDark: string;
}

const SKY_PALETTES: Record<SkyTheme, ThemeColors> = {
  DAY: {
    skyTop: '#38BDF8',
    skyBottom: '#BAE6FD',
    cloudFill: '#FFFFFF',
    cloudShadow: '#E0F2FE',
    cityFar: '#7DD3FC',
    cityWindow: '#BAE6FD',
    bushBack: '#4ADE80',
    bushFront: '#22C55E',
    pipeLight: '#86EFAC',
    pipeBase: '#22C55E',
    pipeDark: '#15803D',
    pipeOutline: '#0F172A',
    groundTop: '#65A30D',
    groundStripe: '#84CC16',
    groundEarth: '#EAB308',
    groundEarthDark: '#CA8A04',
  },
  SUNSET: {
    skyTop: '#EA580C',
    skyBottom: '#FDE047',
    cloudFill: '#FEF3C7',
    cloudShadow: '#FDBA74',
    cityFar: '#C2410C',
    cityWindow: '#FDBA74',
    bushBack: '#65A30D',
    bushFront: '#4D7C0F',
    pipeLight: '#A3E635',
    pipeBase: '#65A30D',
    pipeDark: '#3F6212',
    pipeOutline: '#1E1B4B',
    groundTop: '#84CC16',
    groundStripe: '#A3E635',
    groundEarth: '#D97706',
    groundEarthDark: '#B45309',
  },
  NIGHT: {
    skyTop: '#0F172A',
    skyBottom: '#1E3A5F',
    cloudFill: '#334155',
    cloudShadow: '#1E293B',
    cityFar: '#1E293B',
    cityWindow: '#FBBF24',
    bushBack: '#065F46',
    bushFront: '#047857',
    pipeLight: '#34D399',
    pipeBase: '#059669',
    pipeDark: '#065F46',
    pipeOutline: '#020617',
    groundTop: '#10B981',
    groundStripe: '#34D399',
    groundEarth: '#475569',
    groundEarthDark: '#334155',
  },
};

export interface RenderParams {
  ctx: CanvasRenderingContext2D;
  worldWidth: number;
  time: number;
  scrollDistance: number;
  skyTheme: SkyTheme;
  birdSkin: BirdSkin;
  birdX: number;
  birdY: number;
  birdVelocity: number;
  birdRotation: number;
  wingPhase: number;
  pipes: Pipe[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  clouds: Cloud[];
  stars: Star[];
  flashAlpha: number;
  shakeX: number;
  shakeY: number;
}

export function renderGame(params: RenderParams): void {
  const {
    ctx,
    worldWidth,
    time,
    scrollDistance,
    skyTheme,
    birdSkin,
    birdX,
    birdY,
    birdVelocity,
    birdRotation,
    wingPhase,
    pipes,
    particles,
    floatingTexts,
    clouds,
    stars,
    flashAlpha,
    shakeX,
    shakeY,
  } = params;

  const palette = SKY_PALETTES[skyTheme];

  ctx.save();
  ctx.translate(shakeX, shakeY);

  // 1. Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, PLAYABLE_HEIGHT);
  skyGrad.addColorStop(0, palette.skyTop);
  skyGrad.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-20, -20, worldWidth + 40, PLAYABLE_HEIGHT + 30);

  // 2. Night stars
  if (skyTheme === 'NIGHT') {
    for (const star of stars) {
      const twinkle = 0.45 + 0.55 * Math.sin(time * 2.4 + star.phase);
      ctx.fillStyle = `rgba(248, 250, 252, ${twinkle.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc((star.x / 900) * worldWidth, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crescent moon
    const moonX = worldWidth * 0.82;
    const moonY = 82;
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.skyTop;
    ctx.beginPath();
    ctx.arc(moonX + 10, moonY - 6, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Clouds
  for (const cloud of clouds) {
    drawCloud(ctx, cloud.x, cloud.y, cloud.scale, palette.cloudFill, palette.cloudShadow);
  }

  // 4. Parallax City Skyline
  drawCitySkyline(ctx, worldWidth, scrollDistance * 0.18, palette.cityFar, palette.cityWindow, skyTheme === 'NIGHT');

  // 5. Parallax Foliage Hills
  drawBushes(ctx, worldWidth, scrollDistance * 0.35, palette.bushBack, 42, 34);
  drawBushes(ctx, worldWidth, scrollDistance * 0.55, palette.bushFront, 28, 24);

  // 6. Pipes
  for (const pipe of pipes) {
    drawPipePair(ctx, pipe, palette);
  }

  // 7. Ground
  drawGround(ctx, worldWidth, scrollDistance, palette);

  // 8. Flap Particles
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 9. Hero Bird
  drawHeroBird(ctx, birdX, birdY, birdRotation, wingPhase, birdVelocity, time, BIRD_SKINS[birdSkin]);

  // 10. Floating Score Popups
  for (const ft of floatingTexts) {
    const alpha = Math.max(0, ft.life / ft.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0F172A';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = '#FACC15';
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  ctx.restore();

  // 11. Impact flash overlay
  if (flashAlpha > 0.01) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, worldWidth, WORLD_HEIGHT);
  }
}

function drawCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  fill: string,
  shadow: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.arc(0, 6, 22, 0, Math.PI * 2);
  ctx.arc(22, 4, 26, 0, Math.PI * 2);
  ctx.arc(46, 8, 20, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(0, 2, 22, 0, Math.PI * 2);
  ctx.arc(22, -2, 26, 0, Math.PI * 2);
  ctx.arc(46, 4, 20, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawCitySkyline(
  ctx: CanvasRenderingContext2D,
  worldWidth: number,
  offset: number,
  color: string,
  windowColor: string,
  showWindows: boolean,
): void {
  const buildings = [
    { w: 46, h: 95 },
    { w: 34, h: 68 },
    { w: 54, h: 120 },
    { w: 40, h: 82 },
    { w: 48, h: 105 },
    { w: 36, h: 64 },
  ];
  const patternWidth = buildings.reduce((acc, b) => acc + b.w + 6, 0);
  const startX = -((offset % patternWidth + patternWidth) % patternWidth);

  ctx.fillStyle = color;
  let x = startX;
  while (x < worldWidth + patternWidth) {
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      const bx = x;
      const by = PLAYABLE_HEIGHT - b.h - 24;
      ctx.fillStyle = color;
      ctx.fillRect(bx, by, b.w, b.h + 24);

      if (showWindows) {
        ctx.fillStyle = windowColor;
        for (let wy = by + 10; wy < PLAYABLE_HEIGHT - 36; wy += 14) {
          for (let wx = bx + 7; wx < bx + b.w - 10; wx += 11) {
            if (((wx + wy + i) % 3) !== 0) {
              ctx.globalAlpha = 0.65;
              ctx.fillRect(wx, wy, 5, 7);
            }
          }
        }
        ctx.globalAlpha = 1;
      }
      x += b.w + 6;
    }
  }
}

function drawBushes(
  ctx: CanvasRenderingContext2D,
  worldWidth: number,
  offset: number,
  color: string,
  baseRadius: number,
  lift: number,
): void {
  const step = baseRadius * 1.45;
  const startX = -((offset % step + step) % step) - step;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(startX, PLAYABLE_HEIGHT);
  for (let x = startX; x <= worldWidth + step * 2; x += step) {
    ctx.arc(x, PLAYABLE_HEIGHT - lift * 0.4, baseRadius, Math.PI, 0, false);
  }
  ctx.lineTo(worldWidth + step * 2, PLAYABLE_HEIGHT);
  ctx.closePath();
  ctx.fill();
}

function drawPipePair(ctx: CanvasRenderingContext2D, pipe: Pipe, palette: ThemeColors): void {
  const topHeight = Math.max(0, pipe.gapCenterY - pipe.gapHeight / 2);
  const bottomY = pipe.gapCenterY + pipe.gapHeight / 2;
  const bottomHeight = Math.max(0, PLAYABLE_HEIGHT - bottomY);

  // Top pipe (extends upward)
  if (topHeight > 0) {
    drawSinglePipe(ctx, pipe.x, 0, topHeight, 'TOP', palette);
  }
  // Bottom pipe (extends downward to ground)
  if (bottomHeight > 0) {
    drawSinglePipe(ctx, pipe.x, bottomY, bottomHeight, 'BOTTOM', palette);
  }
}

function drawSinglePipe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  height: number,
  orientation: 'TOP' | 'BOTTOM',
  palette: ThemeColors,
): void {
  const w = PIPE_WIDTH;
  const rimW = w + PIPE_RIM_OVERHANG * 2;
  const rimX = x - PIPE_RIM_OVERHANG;
  const rimH = Math.min(PIPE_RIM_HEIGHT, height);

  // Pipe shaft
  drawBeveledColumn(ctx, x, y, w, height, palette);

  // Pipe rim
  const rimY = orientation === 'TOP' ? y + height - rimH : y;
  drawBeveledColumn(ctx, rimX, rimY, rimW, rimH, palette);
}

function drawBeveledColumn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  palette: ThemeColors,
): void {
  ctx.fillStyle = palette.pipeBase;
  ctx.fillRect(x, y, w, h);

  // Left highlight bands
  ctx.fillStyle = palette.pipeLight;
  ctx.fillRect(x + 6, y, 8, h);
  ctx.fillRect(x + 18, y, 3, h);

  // Right shadow band
  ctx.fillStyle = palette.pipeDark;
  ctx.fillRect(x + w - 14, y, 14, h);

  // Crisp arcade outline
  ctx.strokeStyle = palette.pipeOutline;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
}

function drawGround(
  ctx: CanvasRenderingContext2D,
  worldWidth: number,
  scrollDistance: number,
  palette: ThemeColors,
): void {
  const y = PLAYABLE_HEIGHT;

  // Earth base
  ctx.fillStyle = palette.groundEarth;
  ctx.fillRect(-10, y, worldWidth + 20, GROUND_HEIGHT + 10);

  // Subtle lower earth stripe
  ctx.fillStyle = palette.groundEarthDark;
  ctx.fillRect(-10, y + 36, worldWidth + 20, GROUND_HEIGHT - 26);

  // Grass top strip
  const grassH = 22;
  ctx.fillStyle = palette.groundTop;
  ctx.fillRect(-10, y, worldWidth + 20, grassH);

  // Diagonal chevron grass stripes
  const stripeSpacing = 28;
  const shift = ((scrollDistance % stripeSpacing) + stripeSpacing) % stripeSpacing;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, y, worldWidth, grassH);
  ctx.clip();

  ctx.fillStyle = palette.groundStripe;
  for (let sx = -stripeSpacing * 2 - shift; sx < worldWidth + stripeSpacing * 2; sx += stripeSpacing) {
    ctx.beginPath();
    ctx.moveTo(sx, y + grassH);
    ctx.lineTo(sx + 12, y);
    ctx.lineTo(sx + 24, y);
    ctx.lineTo(sx + 12, y + grassH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Crisp top border & grass divider
  ctx.strokeStyle = palette.pipeOutline;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-10, y);
  ctx.lineTo(worldWidth + 10, y);
  ctx.moveTo(-10, y + grassH);
  ctx.lineTo(worldWidth + 10, y + grassH);
  ctx.stroke();
}

function drawHeroBird(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rotation: number,
  wingPhase: number,
  velocity: number,
  time: number,
  skin: BirdSkinPalette,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);

  // Hero fluttering cape / scarf ribbon trailing behind
  const flutter = Math.sin(time * 18) * 3.5 + Math.min(8, Math.max(-5, velocity * 0.015));
  ctx.fillStyle = skin.cape;
  ctx.strokeStyle = skin.outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-6, -3);
  ctx.quadraticCurveTo(-20, -7 + flutter * 0.6, -31, -2 + flutter);
  ctx.lineTo(-27, 5 + flutter * 0.8);
  ctx.quadraticCurveTo(-18, 2 + flutter * 0.4, -7, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Main rounded body
  ctx.fillStyle = skin.body;
  ctx.strokeStyle = skin.outline;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, BIRD_RADIUS + 3, BIRD_RADIUS - 1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Soft belly highlight
  ctx.fillStyle = skin.belly;
  ctx.beginPath();
  ctx.ellipse(2, 5, BIRD_RADIUS - 4, BIRD_RADIUS - 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hero headband / visor crest
  ctx.fillStyle = skin.cape;
  ctx.fillRect(-10, -11, 18, 4.5);
  ctx.strokeStyle = skin.outline;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-10, -11, 18, 4.5);

  // Expressive eye
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = skin.outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(8, -4, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pupil
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(10.2, -4, 2.4, 0, Math.PI * 2);
  ctx.fill();

  // Eye glint
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(11, -5.2, 0.9, 0, Math.PI * 2);
  ctx.fill();

  // Beak (upper + lower lip)
  ctx.fillStyle = skin.beak;
  ctx.strokeStyle = skin.outline;
  ctx.lineWidth = 2;
  // Upper beak
  ctx.beginPath();
  ctx.moveTo(13, -1);
  ctx.lineTo(25, 2);
  ctx.lineTo(13, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Lower beak
  ctx.beginPath();
  ctx.moveTo(13, 5);
  ctx.lineTo(23, 6.5);
  ctx.lineTo(13, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Animated flapping wing
  const wingOffsetY = Math.sin(wingPhase) * 4.5;
  ctx.save();
  ctx.translate(-5, 1 + wingOffsetY * 0.5);
  ctx.rotate(Math.sin(wingPhase) * 0.35);
  ctx.fillStyle = skin.wing;
  ctx.strokeStyle = skin.outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9.5, 6.5, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}
