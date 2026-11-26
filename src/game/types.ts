export type GameState = 'TITLE_MENU' | 'READY' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type Difficulty = 'ZEN' | 'CLASSIC' | 'HERO';

export type SkyTheme = 'DAY' | 'SUNSET' | 'NIGHT';

export type BirdSkin = 'GOLD' | 'CRIMSON' | 'AZURE';

export type MedalTier = 'NONE' | 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';

export interface DifficultyConfig {
  label: string;
  description: string;
  gravity: number;
  flapVelocity: number;
  pipeSpeed: number;
  pipeGap: number;
  pipeSpacing: number;
}

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  ZEN: {
    label: 'Zen',
    description: 'Wider gaps, gentler gravity',
    gravity: 1220,
    flapVelocity: -395,
    pipeSpeed: 165,
    pipeGap: 174,
    pipeSpacing: 270,
  },
  CLASSIC: {
    label: 'Classic',
    description: 'Authentic arcade balance',
    gravity: 1520,
    flapVelocity: -435,
    pipeSpeed: 195,
    pipeGap: 146,
    pipeSpacing: 245,
  },
  HERO: {
    label: 'Hero',
    description: 'Faster pipes, tighter clearance',
    gravity: 1740,
    flapVelocity: -460,
    pipeSpeed: 235,
    pipeGap: 128,
    pipeSpacing: 230,
  },
};

export interface BirdSkinPalette {
  label: string;
  body: string;
  belly: string;
  wing: string;
  cape: string;
  beak: string;
  outline: string;
}

export const BIRD_SKINS: Record<BirdSkin, BirdSkinPalette> = {
  GOLD: {
    label: 'Sunburst',
    body: '#FACC15',
    belly: '#FEF08A',
    wing: '#FEF9C3',
    cape: '#DC2626',
    beak: '#F97316',
    outline: '#1E293B',
  },
  CRIMSON: {
    label: 'Crimson',
    body: '#EF4444',
    belly: '#FECACA',
    wing: '#FEE2E2',
    cape: '#FACC15',
    beak: '#FB923C',
    outline: '#1E293B',
  },
  AZURE: {
    label: 'Azure',
    body: '#38BDF8',
    belly: '#BAE6FD',
    wing: '#E0F2FE',
    cape: '#F59E0B',
    beak: '#F97316',
    outline: '#0F172A',
  },
};

export const WORLD_HEIGHT = 640;
export const GROUND_HEIGHT = 104;
export const PLAYABLE_HEIGHT = WORLD_HEIGHT - GROUND_HEIGHT;
export const PIPE_WIDTH = 66;
export const PIPE_RIM_HEIGHT = 26;
export const PIPE_RIM_OVERHANG = 5;
export const BIRD_RADIUS = 16;
export const BIRD_HITBOX_RADIUS = 12.5;

export interface Pipe {
  id: number;
  x: number;
  gapCenterY: number;
  gapHeight: number;
  passed: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  life: number;
  maxLife: number;
}

export interface Star {
  x: number;
  y: number;
  size: number;
  phase: number;
}

export interface Cloud {
  x: number;
  y: number;
  scale: number;
  speedFactor: number;
}

export function getMedalForScore(score: number): MedalTier {
  if (score >= 50) return 'PLATINUM';
  if (score >= 30) return 'GOLD';
  if (score >= 20) return 'SILVER';
  if (score >= 10) return 'BRONZE';
  return 'NONE';
}
