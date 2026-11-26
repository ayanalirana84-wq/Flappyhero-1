import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { MedalBadge } from './components/MedalBadge';
import { arcadeAudio } from './game/audio';
import { renderGame } from './game/renderer';
import {
  BIRD_HITBOX_RADIUS,
  BIRD_SKINS,
  type BirdSkin,
  type Cloud,
  DIFFICULTY_CONFIGS,
  type Difficulty,
  type FloatingText,
  type GameState,
  getMedalForScore,
  type Particle,
  type Pipe,
  PIPE_WIDTH,
  PLAYABLE_HEIGHT,
  type SkyTheme,
  type Star,
  WORLD_HEIGHT,
} from './game/types';

function loadBestScore(diff: Difficulty): number {
  try {
    const raw = localStorage.getItem(`flappyhero_best_${diff}`);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(diff: Difficulty, score: number): void {
  try {
    localStorage.setItem(`flappyhero_best_${diff}`, String(score));
  } catch {
    // Ignore storage errors
  }
}

function createInitialClouds(): Cloud[] {
  return [
    { x: 90, y: 95, scale: 0.9, speedFactor: 0.16 },
    { x: 310, y: 145, scale: 0.72, speedFactor: 0.12 },
    { x: 540, y: 80, scale: 1.05, speedFactor: 0.2 },
    { x: 780, y: 132, scale: 0.8, speedFactor: 0.14 },
  ];
}

function createStars(): Star[] {
  const stars: Star[] = [];
  for (let i = 0; i < 48; i++) {
    stars.push({
      x: ((i * 197 + 43) % 880) + 10,
      y: ((i * 113 + 29) % 280) + 18,
      size: (i % 3 === 0 ? 2 : 1.2),
      phase: i * 0.7,
    });
  }
  return stars;
}

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<Difficulty>('CLASSIC');
  const [skyTheme, setSkyTheme] = useState<SkyTheme>('DAY');
  const [birdSkin, setBirdSkin] = useState<BirdSkin>('GOLD');
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadBestScore('CLASSIC'));
  const [isNewBest, setIsNewBest] = useState(false);
  const [muted, setMuted] = useState(() => arcadeAudio.isMuted());
  const [runsCount, setRunsCount] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Mutable simulation state inside ref for 60fps zero-re-render loop
  const simRef = useRef({
    state: 'TITLE_MENU' as GameState,
    difficulty: 'CLASSIC' as Difficulty,
    skyTheme: 'DAY' as SkyTheme,
    birdSkin: 'GOLD' as BirdSkin,
    worldWidth: 640,
    time: 0,
    scrollDistance: 0,
    birdX: 160,
    birdY: PLAYABLE_HEIGHT * 0.46,
    birdVelocity: 0,
    birdRotation: 0,
    wingPhase: 0,
    pipes: [] as Pipe[],
    nextPipeId: 1,
    particles: [] as Particle[],
    floatingTexts: [] as FloatingText[],
    clouds: createInitialClouds(),
    stars: createStars(),
    score: 0,
    bestScore: loadBestScore('CLASSIC'),
    flashAlpha: 0,
    shakeTime: 0,
    gameOverTimestamp: 0,
    hitGroundDone: false,
  });

  // Sync React settings to simulation ref
  useEffect(() => {
    simRef.current.difficulty = difficulty;
    const loaded = loadBestScore(difficulty);
    simRef.current.bestScore = loaded;
    setBestScore(loaded);
  }, [difficulty]);

  useEffect(() => {
    simRef.current.skyTheme = skyTheme;
  }, [skyTheme]);

  useEffect(() => {
    simRef.current.birdSkin = birdSkin;
  }, [birdSkin]);

  const resetBirdAndPipes = useCallback((nextState: GameState) => {
    const sim = simRef.current;
    sim.state = nextState;
    sim.birdX = Math.min(180, Math.max(110, sim.worldWidth * 0.24));
    sim.birdY = PLAYABLE_HEIGHT * 0.46;
    sim.birdVelocity = 0;
    sim.birdRotation = 0;
    sim.pipes = [];
    sim.particles = [];
    sim.floatingTexts = [];
    sim.score = 0;
    sim.flashAlpha = 0;
    sim.shakeTime = 0;
    sim.hitGroundDone = false;
    setScore(0);
    setIsNewBest(false);
    setGameState(nextState);
  }, []);

  const spawnFlapParticles = useCallback((x: number, y: number, skin: BirdSkin) => {
    const sim = simRef.current;
    const colors = ['#FFFFFF', BIRD_SKINS[skin].wing, BIRD_SKINS[skin].belly];
    for (let i = 0; i < 6; i++) {
      sim.particles.push({
        x: x - 10 + (Math.random() * 8 - 4),
        y: y + 6 + (Math.random() * 8 - 4),
        vx: -50 - Math.random() * 75,
        vy: 30 + Math.random() * 70,
        radius: 2.5 + Math.random() * 2.5,
        life: 0.35 + Math.random() * 0.15,
        maxLife: 0.5,
        color: colors[i % colors.length],
      });
    }
  }, []);

  const triggerGameOver = useCallback(() => {
    const sim = simRef.current;
    if (sim.state === 'GAME_OVER') return;

    sim.state = 'GAME_OVER';
    sim.flashAlpha = 0.72;
    sim.shakeTime = 0.24;
    sim.gameOverTimestamp = performance.now();
    arcadeAudio.playHit();

    let beatBest = false;
    if (sim.score > sim.bestScore) {
      sim.bestScore = sim.score;
      saveBestScore(sim.difficulty, sim.score);
      setBestScore(sim.score);
      beatBest = true;
    }

    if (beatBest || sim.score >= 10) {
      setTimeout(() => {
        if (simRef.current.state === 'GAME_OVER') {
          arcadeAudio.playMedal();
        }
      }, 280);
    }

    setIsNewBest(beatBest);
    setRunsCount((r) => r + 1);
    setGameState('GAME_OVER');
  }, []);

  const performFlap = useCallback(() => {
    const sim = simRef.current;
    const cfg = DIFFICULTY_CONFIGS[sim.difficulty];

    if (sim.state === 'READY') {
      sim.state = 'PLAYING';
      setGameState('PLAYING');
      // Spawn initial pipe safely ahead on right edge
      const minGapY = 115 + cfg.pipeGap / 2;
      const maxGapY = PLAYABLE_HEIGHT - 115 - cfg.pipeGap / 2;
      const gapCenterY = minGapY + Math.random() * (maxGapY - minGapY);
      sim.pipes.push({
        id: sim.nextPipeId++,
        x: Math.max(sim.worldWidth + 60, sim.birdX + 360),
        gapCenterY,
        gapHeight: cfg.pipeGap,
        passed: false,
      });
    }

    if (sim.state === 'PLAYING') {
      sim.birdVelocity = cfg.flapVelocity;
      sim.birdRotation = -0.44;
      sim.wingPhase = 0.5;
      spawnFlapParticles(sim.birdX, sim.birdY, sim.birdSkin);
      arcadeAudio.playFlap();
    }
  }, [spawnFlapParticles]);

  const handleStartFromMenu = useCallback(() => {
    resetBirdAndPipes('READY');
  }, [resetBirdAndPipes]);

  const handlePlayAgain = useCallback(() => {
    resetBirdAndPipes('READY');
  }, [resetBirdAndPipes]);

  const handleTogglePause = useCallback(() => {
    const sim = simRef.current;
    if (sim.state === 'PLAYING') {
      sim.state = 'PAUSED';
      setGameState('PAUSED');
    } else if (sim.state === 'PAUSED') {
      sim.state = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  const handleBackToMenu = useCallback(() => {
    resetBirdAndPipes('TITLE_MENU');
  }, [resetBirdAndPipes]);

  const handleToggleMute = useCallback(() => {
    const next = !arcadeAudio.isMuted();
    arcadeAudio.setMuted(next);
    setMuted(next);
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        const sim = simRef.current;
        if (sim.state === 'TITLE_MENU') {
          handleStartFromMenu();
        } else if (sim.state === 'READY' || sim.state === 'PLAYING') {
          performFlap();
        } else if (sim.state === 'GAME_OVER') {
          if (performance.now() - sim.gameOverTimestamp > 450) {
            handlePlayAgain();
          }
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (simRef.current.state === 'PLAYING' || simRef.current.state === 'PAUSED') {
          e.preventDefault();
          handleTogglePause();
        }
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        handleToggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePlayAgain, handleStartFromMenu, handleToggleMute, handleTogglePause, performFlap]);

  // Responsive HiDPI canvas sizing
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      simRef.current.worldWidth = (rect.width / rect.height) * WORLD_HEIGHT;
      if (simRef.current.state === 'TITLE_MENU' || simRef.current.state === 'READY') {
        simRef.current.birdX = Math.min(180, Math.max(110, simRef.current.worldWidth * 0.24));
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Main 60fps simulation & render loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05); // clamp dt on tab switch

      const sim = simRef.current;
      const cfg = DIFFICULTY_CONFIGS[sim.difficulty];

      if (sim.state !== 'PAUSED') {
        sim.time += dt;
      }

      // Update clouds gently in all non-paused states except frozen crash
      if (sim.state !== 'PAUSED' && sim.state !== 'GAME_OVER') {
        for (const cloud of sim.clouds) {
          cloud.x -= cfg.pipeSpeed * cloud.speedFactor * dt;
          if (cloud.x < -120) {
            cloud.x = sim.worldWidth + 90;
          }
        }
      }

      if (sim.state === 'TITLE_MENU' || sim.state === 'READY') {
        sim.scrollDistance += cfg.pipeSpeed * 0.65 * dt;
        sim.birdX = Math.min(180, Math.max(110, sim.worldWidth * 0.24));
        sim.birdY = PLAYABLE_HEIGHT * 0.45 + Math.sin(sim.time * 4.2) * 10;
        sim.birdRotation = Math.sin(sim.time * 4.2) * 0.06;
        sim.wingPhase += dt * 13;
      } else if (sim.state === 'PLAYING') {
        sim.scrollDistance += cfg.pipeSpeed * dt;

        // Bird physics
        sim.birdVelocity += cfg.gravity * dt;
        sim.birdVelocity = Math.min(sim.birdVelocity, 660);
        sim.birdY += sim.birdVelocity * dt;

        // Wing speed scales with flap vs glide
        sim.wingPhase += dt * (sim.birdVelocity < 0 ? 20 : 9);

        // Smooth pitch rotation
        if (sim.birdVelocity < 80) {
          sim.birdRotation = Math.max(-0.44, sim.birdRotation - dt * 2.5);
        } else {
          const targetAngle = Math.min(Math.PI / 2, ((sim.birdVelocity - 80) / 500) * (Math.PI / 2));
          sim.birdRotation += (targetAngle - sim.birdRotation) * Math.min(1, dt * 8);
        }

        // Ceiling clamp
        if (sim.birdY < BIRD_HITBOX_RADIUS) {
          sim.birdY = BIRD_HITBOX_RADIUS;
          sim.birdVelocity = 0;
        }

        // Move pipes & spawn new ones
        for (const pipe of sim.pipes) {
          pipe.x -= cfg.pipeSpeed * dt;

          // Score check when bird center passes pipe center
          if (!pipe.passed && pipe.x + PIPE_WIDTH / 2 < sim.birdX) {
            pipe.passed = true;
            sim.score += 1;
            setScore(sim.score);
            arcadeAudio.playScore();
            sim.floatingTexts.push({
              x: sim.birdX,
              y: sim.birdY - 28,
              vy: -48,
              text: '+1',
              life: 0.65,
              maxLife: 0.65,
            });
          }
        }

        // Remove offscreen pipes
        while (sim.pipes.length > 0 && sim.pipes[0].x + PIPE_WIDTH + 20 < 0) {
          sim.pipes.shift();
        }

        // Spawn next pipe when needed
        const lastPipe = sim.pipes[sim.pipes.length - 1];
        if (!lastPipe || lastPipe.x <= sim.worldWidth - cfg.pipeSpacing) {
          const minGapY = 100 + cfg.pipeGap / 2;
          const maxGapY = PLAYABLE_HEIGHT - 100 - cfg.pipeGap / 2;
          // Keep vertical step bounded for fair transitions
          const prevY = lastPipe ? lastPipe.gapCenterY : PLAYABLE_HEIGHT * 0.48;
          const maxDelta = 175;
          const low = Math.max(minGapY, prevY - maxDelta);
          const high = Math.min(maxGapY, prevY + maxDelta);
          const gapCenterY = low + Math.random() * (high - low);

          sim.pipes.push({
            id: sim.nextPipeId++,
            x: lastPipe ? Math.max(sim.worldWidth + 20, lastPipe.x + cfg.pipeSpacing) : sim.worldWidth + 40,
            gapCenterY,
            gapHeight: cfg.pipeGap,
            passed: false,
          });
        }

        // Ground collision
        if (sim.birdY + BIRD_HITBOX_RADIUS >= PLAYABLE_HEIGHT) {
          sim.birdY = PLAYABLE_HEIGHT - BIRD_HITBOX_RADIUS;
          sim.hitGroundDone = true;
          triggerGameOver();
        } else {
          // Pipe collision (circle vs pipe AABBs)
          for (const pipe of sim.pipes) {
            const topPipeBottom = pipe.gapCenterY - pipe.gapHeight / 2;
            const bottomPipeTop = pipe.gapCenterY + pipe.gapHeight / 2;

            // Check horizontal overlap with pipe shaft
            const closestX = Math.max(pipe.x, Math.min(sim.birdX, pipe.x + PIPE_WIDTH));
            const dx = sim.birdX - closestX;

            if (Math.abs(dx) <= BIRD_HITBOX_RADIUS) {
              // Top pipe collision
              const closestTopY = Math.max(0, Math.min(sim.birdY, topPipeBottom));
              const dyTop = sim.birdY - closestTopY;
              if (dx * dx + dyTop * dyTop < BIRD_HITBOX_RADIUS * BIRD_HITBOX_RADIUS) {
                triggerGameOver();
                break;
              }

              // Bottom pipe collision
              const closestBottomY = Math.max(bottomPipeTop, Math.min(sim.birdY, PLAYABLE_HEIGHT));
              const dyBottom = sim.birdY - closestBottomY;
              if (dx * dx + dyBottom * dyBottom < BIRD_HITBOX_RADIUS * BIRD_HITBOX_RADIUS) {
                triggerGameOver();
                break;
              }
            }
          }
        }
      } else if (sim.state === 'GAME_OVER') {
        // Bird falls to the ground after hitting a pipe
        if (!sim.hitGroundDone) {
          sim.birdVelocity += cfg.gravity * 1.1 * dt;
          sim.birdY += sim.birdVelocity * dt;
          sim.birdRotation = Math.min(Math.PI / 2, sim.birdRotation + dt * 5.5);
          if (sim.birdY + BIRD_HITBOX_RADIUS >= PLAYABLE_HEIGHT) {
            sim.birdY = PLAYABLE_HEIGHT - BIRD_HITBOX_RADIUS;
            sim.hitGroundDone = true;
          }
        }
      }

      // Particles & floating texts
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const p = sim.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) {
          sim.particles.splice(i, 1);
        }
      }

      for (let i = sim.floatingTexts.length - 1; i >= 0; i--) {
        const ft = sim.floatingTexts[i];
        ft.y += ft.vy * dt;
        ft.life -= dt;
        if (ft.life <= 0) {
          sim.floatingTexts.splice(i, 1);
        }
      }

      // Flash & shake decay
      if (sim.flashAlpha > 0) {
        sim.flashAlpha = Math.max(0, sim.flashAlpha - dt * 3.2);
      }
      if (sim.shakeTime > 0) {
        sim.shakeTime = Math.max(0, sim.shakeTime - dt);
      }

      // Render frame
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const scale = canvas.height / WORLD_HEIGHT;
          ctx.save();
          ctx.scale(scale, scale);

          const shakeMag = sim.shakeTime > 0 ? (sim.shakeTime / 0.24) * 7 : 0;
          const shakeX = shakeMag > 0 ? (Math.random() * 2 - 1) * shakeMag : 0;
          const shakeY = shakeMag > 0 ? (Math.random() * 2 - 1) * shakeMag : 0;

          renderGame({
            ctx,
            worldWidth: sim.worldWidth,
            time: sim.time,
            scrollDistance: sim.scrollDistance,
            skyTheme: sim.skyTheme,
            birdSkin: sim.birdSkin,
            birdX: sim.birdX,
            birdY: sim.birdY,
            birdVelocity: sim.birdVelocity,
            birdRotation: sim.birdRotation,
            wingPhase: sim.wingPhase,
            pipes: sim.pipes,
            particles: sim.particles,
            floatingTexts: sim.floatingTexts,
            clouds: sim.clouds,
            stars: sim.stars,
            flashAlpha: sim.flashAlpha,
            shakeX,
            shakeY,
          });

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [triggerGameOver]);

  const earnedMedal = getMedalForScore(score);

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-slate-950 text-slate-100 select-none">
      {/* Compact Arcade Header */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-8 border-b border-slate-800/90 bg-slate-900/90 px-4 sm:px-6">
        <button
          type="button"
          onClick={handleBackToMenu}
          className="text-lg font-extrabold tracking-tight text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
        >
          FlappyHero
        </button>

        <div className="hidden sm:flex items-center gap-2.5 text-sm font-medium text-slate-300 whitespace-nowrap">
          <span>
            Best <strong className="font-mono-num text-amber-400">{bestScore}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>{DIFFICULTY_CONFIGS[difficulty].label} Mode</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>Runs <strong className="font-mono-num text-slate-100">{runsCount}</strong></span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
            <button
              type="button"
              onClick={handleTogglePause}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 text-xs font-semibold text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
              aria-label={gameState === 'PAUSED' ? 'Resume game' : 'Pause game'}
            >
              {gameState === 'PAUSED' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span>{gameState === 'PAUSED' ? 'Resume' : 'Pause'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleMute}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 text-xs font-semibold text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
          >
            {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-amber-400" />}
            <span className="hidden sm:inline">{muted ? 'Muted' : 'Sound'}</span>
          </button>
        </div>
      </header>

      {/* Main Viewport Stage */}
      <main className="relative flex flex-1 min-h-0 items-center justify-center p-0 sm:p-4 lg:p-6">
        <div
          ref={containerRef}
          className="relative h-full w-full max-w-5xl overflow-hidden bg-sky-400 sm:rounded-2xl sm:border sm:border-slate-700/80 sm:shadow-2xl"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              if (e.button !== 0 && e.pointerType === 'mouse') return;
              if (gameState === 'READY' || gameState === 'PLAYING') {
                e.preventDefault();
                performFlap();
              }
            }}
            className="block h-full w-full cursor-pointer touch-none"
          />

          {/* Live HUD Score (Active Play & Ready) */}
          {(gameState === 'PLAYING' || gameState === 'READY') && (
            <div className="pointer-events-none absolute inset-x-0 top-6 flex flex-col items-center">
              <div
                className="font-mono-num text-5xl font-extrabold tracking-tight text-white sm:text-6xl"
                style={{
                  textShadow: '0 3px 0 #0F172A, -2px -2px 0 #0F172A, 2px -2px 0 #0F172A, -2px 2px 0 #0F172A, 2px 2px 0 #0F172A',
                }}
                aria-live="polite"
              >
                {score}
              </div>
            </div>
          )}

          {/* Get Ready Prompt */}
          {gameState === 'READY' && (
            <div className="pointer-events-none absolute inset-x-0 bottom-[28%] flex flex-col items-center px-4 text-center">
              <div className="rounded-xl bg-slate-950/80 px-5 py-3 backdrop-blur-xs border border-white/15 shadow-lg">
                <p className="text-base font-bold text-amber-300 sm:text-lg">Get Ready</p>
                <p className="mt-0.5 text-xs font-medium text-slate-200 sm:text-sm">
                  Tap anywhere or press Space to flap
                </p>
              </div>
            </div>
          )}

          {/* Title Menu Overlay */}
          {gameState === 'TITLE_MENU' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]">
              <div className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-slate-900/95 p-6 shadow-2xl">
                <div className="text-center">
                  <h1 className="text-4xl font-extrabold tracking-tight text-amber-400">
                    FlappyHero
                  </h1>
                  <p className="mt-1.5 text-sm text-slate-300">
                    Tap or press Space to weave through pipes and chase your best flight.
                  </p>
                </div>

                <div className="mt-5 space-y-4">
                  {/* Difficulty Selector */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-300">
                      <span>Difficulty</span>
                      <span className="text-slate-400">{DIFFICULTY_CONFIGS[difficulty].description}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-950/70 p-1">
                      {(['ZEN', 'CLASSIC', 'HERO'] as Difficulty[]).map((level) => (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setDifficulty(level)}
                          className={`h-10 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                            difficulty === level
                              ? 'bg-amber-400 text-slate-950 shadow-sm'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          {DIFFICULTY_CONFIGS[level].label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Sky & Hero Bird Selectors */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="mb-1.5 block text-xs font-semibold text-slate-300">Sky</span>
                      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-950/70 p-1">
                        {(['DAY', 'SUNSET', 'NIGHT'] as SkyTheme[]).map((theme) => (
                          <button
                            key={theme}
                            type="button"
                            onClick={() => setSkyTheme(theme)}
                            className={`h-9 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                              skyTheme === theme
                                ? 'bg-slate-700 text-white shadow-sm'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {theme === 'DAY' ? 'Day' : theme === 'SUNSET' ? 'Dusk' : 'Night'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="mb-1.5 block text-xs font-semibold text-slate-300">Hero</span>
                      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-950/70 p-1">
                        {(['GOLD', 'CRIMSON', 'AZURE'] as BirdSkin[]).map((skin) => (
                          <button
                            key={skin}
                            type="button"
                            onClick={() => setBirdSkin(skin)}
                            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                              birdSkin === skin
                                ? 'bg-slate-700 text-white shadow-sm'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                            aria-label={`Select ${BIRD_SKINS[skin].label} bird`}
                          >
                            <span
                              className="h-3 w-3 rounded-full border border-slate-950"
                              style={{ backgroundColor: BIRD_SKINS[skin].body }}
                            />
                            <span className="sr-only sm:not-sr-only">
                              {skin === 'GOLD' ? 'Gold' : skin === 'CRIMSON' ? 'Red' : 'Blue'}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Primary CTA + Best Score Footer */}
                <div className="mt-6 flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={handleStartFromMenu}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 text-base font-extrabold text-slate-950 shadow-lg hover:bg-amber-300 active:translate-y-0.5 transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                  >
                    <Play className="h-5 w-5 fill-current" />
                    <span>Start Game</span>
                  </button>
                  <div className="flex items-center justify-center gap-3 text-xs font-medium text-slate-400">
                    <span>
                      Best ({DIFFICULTY_CONFIGS[difficulty].label}):{' '}
                      <strong className="font-mono-num text-slate-200">{bestScore}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Space / Up / Tap</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Pause Modal */}
          {gameState === 'PAUSED' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
              <div className="w-full max-w-xs rounded-2xl border border-slate-700 bg-slate-900 p-6 text-center shadow-2xl">
                <h2 className="text-2xl font-extrabold text-white">Paused</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Current Score: <span className="font-mono-num font-bold text-amber-400">{score}</span>
                </p>

                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 text-sm font-bold text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Resume</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePlayAgain}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 text-sm font-semibold text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Restart</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToMenu}
                    className="inline-flex h-10 w-full items-center justify-center rounded-xl px-4 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap"
                  >
                    Back to Menu
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Game Over Scorecard Modal */}
          {gameState === 'GAME_OVER' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
              <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900/95 p-6 shadow-2xl">
                <div className="text-center">
                  <h2 className="text-3xl font-extrabold tracking-tight text-white">Game Over</h2>
                  <p className="mt-1 text-xs font-medium text-slate-400">
                    {DIFFICULTY_CONFIGS[difficulty].label} Mode
                  </p>
                </div>

                {/* Scorecard Panel */}
                <div className="mt-5 flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                  <MedalBadge tier={earnedMedal} />

                  <div className="flex flex-col items-end gap-3 text-right">
                    <div>
                      <span className="block text-xs font-semibold text-slate-400">Score</span>
                      <span className="font-mono-num text-3xl font-extrabold leading-none text-white">
                        {score}
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center justify-end gap-1.5">
                        {isNewBest && (
                          <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                            NEW
                          </span>
                        )}
                        <span className="text-xs font-semibold text-slate-400">Best</span>
                      </div>
                      <span className="font-mono-num text-2xl font-bold leading-none text-amber-400">
                        {bestScore}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handlePlayAgain}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 text-base font-extrabold text-slate-950 shadow-lg hover:bg-amber-300 active:translate-y-0.5 transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Play Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToMenu}
                    className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-slate-800 bg-slate-800/70 px-4 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap"
                  >
                    Change Mode &amp; Bird
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
