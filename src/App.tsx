import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Megaphone,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { ManhattanBikeGame } from './game/engine';
import {
  BIKE_PAINTS,
  type CameraMode,
  type HudSnapshot,
  type TimeOfDay,
  type TrafficMode,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  score: 0,
  bestScore: 0,
  speedMph: 54,
  gear: 2,
  rpmRatio: 0.45,
  distanceMiles: 0,
  nitro: 65,
  armor: 3,
  maxArmor: 3,
  isBoosting: false,
  isOncoming: false,
  combo: 1,
  nearMisses: 0,
  tokensCollected: 0,
  topSpeedMph: 0,
  streetName: '14th St',
  districtName: 'Midtown',
  crashReason: '',
  callout: null,
  hitFlashId: 0,
  isNewBest: false,
  muted: false,
  cameraMode: 'chase',
  timeOfDay: 'golden',
  trafficMode: 'two-way',
  paintId: BIKE_PAINTS[0].id,
};

const TIME_OPTIONS: { id: TimeOfDay; label: string }[] = [
  { id: 'golden', label: 'Golden Hour' },
  { id: 'day', label: 'Day' },
  { id: 'night', label: 'Night' },
];

const TRAFFIC_OPTIONS: { id: TrafficMode; label: string }[] = [
  { id: 'two-way', label: '2-Way' },
  { id: 'one-way', label: '1-Way' },
];

const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'Chase',
  low: 'Low',
  cockpit: 'Cockpit',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<ManhattanBikeGame | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [setupOpen, setSetupOpen] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    try {
      const game = new ManhattanBikeGame(
        container,
        {
          timeOfDay: 'golden',
          trafficMode: 'two-way',
          paintId: BIKE_PAINTS[0].id,
          cameraMode: 'chase',
          muted: false,
        },
        (snapshot) => {
          setHud(snapshot);
        },
      );
      gameRef.current = game;
      return () => {
        game.dispose();
        gameRef.current = null;
      };
    } catch {
      setWebglError('WebGL is unavailable in this browser.');
    }
  }, []);

  const handleStart = () => {
    gameRef.current?.startNewRun();
  };

  const handleResume = () => {
    gameRef.current?.setPhase('playing');
  };

  const handlePause = () => {
    if (hud.phase === 'playing') gameRef.current?.setPhase('paused');
    else if (hud.phase === 'paused') gameRef.current?.setPhase('playing');
  };

  const handleReturnTitle = () => {
    gameRef.current?.returnToTitle();
  };

  const calloutColorClass =
    hud.callout?.tone === 'red'
      ? 'text-red-400'
      : hud.callout?.tone === 'cyan'
        ? 'text-sky-300'
        : hud.callout?.tone === 'amber'
          ? 'text-amber-300'
          : 'text-white';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b0f19] text-white">
      {/* Isolated WebGL canvas host */}
      <div ref={mountRef} className="absolute inset-0 z-0" />

      {/* Graceful WebGL fallback */}
      {webglError && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0b0f19] p-6 text-center">
          <div className="max-w-sm space-y-3 border border-white/15 bg-[#111827] p-6">
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight">
              Manhattan Run
            </h1>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {/* Subtle red vignette flash on side graze */}
      {hud.hitFlashId > 0 && hud.phase === 'playing' && (
        <div
          key={hud.hitFlashId}
          className="pointer-events-none absolute inset-0 z-10 border-[14px] border-red-500/70 animate-hit-flash"
        />
      )}

      {/* Subtle dark top/bottom scrims for legibility over bright sky or headlights */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-28 bg-gradient-to-b from-black/55 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-32 bg-gradient-to-t from-black/60 to-transparent" />

      {/* TITLE OVERLAY — Center viewport stays clear to showcase the live 3D avenue */}
      {hud.phase === 'title' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-5 sm:p-8">
          {/* Top brand header */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1
                className="font-[family-name:var(--font-display)] text-4xl sm:text-5xl font-bold tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]"
                style={{ textWrap: 'balance' }}
              >
                Manhattan Run
              </h1>
              <p className="mt-1 text-sm text-white/85 drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)]">
                New York City · Avenue Motorcycle Run
                {hud.bestScore > 0 ? ` · Best ${hud.bestScore.toLocaleString()}` : ''}
              </p>
            </div>

            <button
              type="button"
              onClick={() => gameRef.current?.toggleMute()}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0b0f19]/80 text-white transition-colors hover:bg-[#172033] focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>

          {/* Bottom compact dock with setup & Start Ride CTA */}
          <div className="pointer-events-auto mx-auto w-full max-w-4xl">
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setSetupOpen((v) => !v)}
                className="mb-1.5 flex items-center gap-1.5 rounded-t-md border border-b-0 border-white/15 bg-[#0b0f19]/85 px-3 py-1 text-xs font-medium text-white/80 transition-colors hover:text-white"
              >
                {setupOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
                <span>{setupOpen ? 'Hide Options' : 'Ride Options'}</span>
              </button>
            </div>

            <div className="rounded-xl border border-white/15 bg-[#0b0f19]/88 p-4 shadow-2xl">
              {setupOpen && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                  {/* Time of day */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-white/65">Lighting</span>
                    <div className="flex items-center gap-1 rounded-lg bg-white/6 p-1">
                      {TIME_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => gameRef.current?.setTimeOfDay(opt.id)}
                          className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                            hud.timeOfDay === opt.id
                              ? 'bg-amber-500 text-slate-950'
                              : 'text-white/75 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Traffic mode */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-white/65">Traffic</span>
                    <div className="flex items-center gap-1 rounded-lg bg-white/6 p-1">
                      {TRAFFIC_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => gameRef.current?.setTrafficMode(opt.id)}
                          className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                            hud.trafficMode === opt.id
                              ? 'bg-white text-slate-950'
                              : 'text-white/75 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Bike paint */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-white/65">Bike Paint</span>
                    <div className="flex items-center gap-2">
                      {BIKE_PAINTS.map((p) => {
                        const active = hud.paintId === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => gameRef.current?.setBikePaint(p.id)}
                            title={p.label}
                            aria-label={`Select ${p.label} paint`}
                            className={`h-8 w-8 rounded-full border-2 transition-transform ${
                              active ? 'scale-110 border-white' : 'border-white/25 hover:scale-105'
                            }`}
                            style={{ backgroundColor: p.css }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* Camera mode */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-white/65">Camera</span>
                    <div className="flex items-center gap-1 rounded-lg bg-white/6 p-1">
                      {(['chase', 'low', 'cockpit'] as CameraMode[]).map((cm) => (
                        <button
                          key={cm}
                          type="button"
                          onClick={() => gameRef.current?.setCameraMode(cm)}
                          className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            hud.cameraMode === cm
                              ? 'bg-white text-slate-950'
                              : 'text-white/75 hover:text-white'
                          }`}
                        >
                          {CAMERA_LABELS[cm]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="text-xs text-white/70">
                  <span className="hidden sm:inline">
                    A / D or Arrows to steer · W / S speed · Space for boost · C camera · H horn
                  </span>
                  <span className="sm:hidden">Use on-screen buttons to steer and boost</span>
                </div>

                <button
                  type="button"
                  onClick={handleStart}
                  className="flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-amber-500 px-7 py-3 font-[family-name:var(--font-display)] text-base font-bold tracking-wide text-slate-950 transition-colors hover:bg-amber-400 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Start Ride</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE PLAYING HUD */}
      {hud.phase === 'playing' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
          {/* Top Bar */}
          <div className="flex items-start justify-between gap-4">
            {/* Score cluster */}
            <div className="flex flex-col">
              <span className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-bold tabular-nums leading-none text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)]">
                {hud.score.toLocaleString()}
              </span>
              <div className="mt-1.5 flex items-center gap-2 text-xs font-medium text-white/80 tabular-nums drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]">
                <span>Best {hud.bestScore.toLocaleString()}</span>
                {hud.combo > 1 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300 font-semibold">Combo ×{hud.combo}</span>
                  </>
                )}
                {hud.isOncoming && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-red-400 font-semibold">Wrong Way 2.4×</span>
                  </>
                )}
              </div>
            </div>

            {/* Right location + quick controls */}
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex flex-col items-end text-right tabular-nums drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]">
                <span className="text-sm font-semibold text-white">
                  {hud.streetName} · {hud.districtName}
                </span>
                <span className="text-xs text-white/75">
                  {hud.distanceMiles.toFixed(2)} mi · {hud.nearMisses} near misses
                </span>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => gameRef.current?.cycleCamera()}
                  title={`Camera: ${CAMERA_LABELS[hud.cameraMode]} (C)`}
                  aria-label="Switch camera view"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0b0f19]/75 text-white transition-colors hover:bg-[#172033]"
                >
                  <Camera className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => gameRef.current?.honk()}
                  title="Horn (H)"
                  aria-label="Sound horn"
                  className="hidden sm:flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0b0f19]/75 text-white transition-colors hover:bg-[#172033]"
                >
                  <Megaphone className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => gameRef.current?.toggleMute()}
                  title="Mute (M)"
                  aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0b0f19]/75 text-white transition-colors hover:bg-[#172033]"
                >
                  {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={handlePause}
                  title="Pause (P)"
                  aria-label="Pause game"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0b0f19]/75 text-white transition-colors hover:bg-[#172033]"
                >
                  <Pause className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Center-top transient arcade callout */}
          {hud.callout && (
            <div
              key={hud.callout.id}
              className="pointer-events-none absolute left-1/2 top-20 z-30 text-center animate-callout"
            >
              <div
                className={`font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold tracking-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] ${calloutColorClass}`}
              >
                {hud.callout.text}
              </div>
              {hud.callout.sub && (
                <div className="mt-0.5 text-sm font-semibold text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
                  {hud.callout.sub}
                </div>
              )}
            </div>
          )}

          {/* Bottom Bar: Hints (left) & Speedometer / Nitro (right) */}
          <div className="flex items-end justify-between gap-4">
            {/* Desktop compact key legend */}
            <div className="hidden md:flex items-center gap-2 text-xs text-white/75 drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
              <span>A/D Steer</span>
              <span aria-hidden="true">·</span>
              <span>W/S Speed</span>
              <span aria-hidden="true">·</span>
              <span>Space Boost</span>
              <span aria-hidden="true">·</span>
              <span>C {CAMERA_LABELS[hud.cameraMode]}</span>
              <span aria-hidden="true">·</span>
              <span>H Horn</span>
            </div>

            {/* Mobile touch steer buttons */}
            <div className="pointer-events-auto flex md:hidden items-center gap-2.5">
              <button
                type="button"
                aria-label="Steer left"
                onPointerDown={() => gameRef.current?.setTouchInput('left', true)}
                onPointerUp={() => gameRef.current?.setTouchInput('left', false)}
                onPointerLeave={() => gameRef.current?.setTouchInput('left', false)}
                onPointerCancel={() => gameRef.current?.setTouchInput('left', false)}
                className="flex h-14 w-14 items-center justify-center rounded-xl border border-white/20 bg-[#0b0f19]/75 text-white active:bg-amber-500 active:text-slate-950"
              >
                <ChevronLeft className="h-7 w-7" />
              </button>
              <button
                type="button"
                aria-label="Steer right"
                onPointerDown={() => gameRef.current?.setTouchInput('right', true)}
                onPointerUp={() => gameRef.current?.setTouchInput('right', false)}
                onPointerLeave={() => gameRef.current?.setTouchInput('right', false)}
                onPointerCancel={() => gameRef.current?.setTouchInput('right', false)}
                className="flex h-14 w-14 items-center justify-center rounded-xl border border-white/20 bg-[#0b0f19]/75 text-white active:bg-amber-500 active:text-slate-950"
              >
                <ChevronRight className="h-7 w-7" />
              </button>
            </div>

            {/* Speedometer & Nitro readout */}
            <div className="flex items-end gap-3">
              {/* Mobile Boost trigger */}
              <button
                type="button"
                aria-label="Nitro boost"
                onPointerDown={() => gameRef.current?.setTouchInput('boost', true)}
                onPointerUp={() => gameRef.current?.setTouchInput('boost', false)}
                onPointerLeave={() => gameRef.current?.setTouchInput('boost', false)}
                onPointerCancel={() => gameRef.current?.setTouchInput('boost', false)}
                className={`pointer-events-auto flex md:hidden h-14 w-14 items-center justify-center rounded-xl border transition-colors ${
                  hud.isBoosting
                    ? 'border-sky-300 bg-sky-500 text-slate-950'
                    : 'border-amber-400/50 bg-[#0b0f19]/75 text-amber-300'
                }`}
              >
                <Flame className="h-6 w-6" />
              </button>

              <div className="min-w-[164px] rounded-xl border border-white/15 bg-[#0b0f19]/80 px-4 py-3 text-right">
                <div className="flex items-baseline justify-end gap-2 tabular-nums">
                  <span
                    className={`font-[family-name:var(--font-display)] text-4xl sm:text-5xl font-bold leading-none ${
                      hud.isBoosting ? 'text-sky-300' : 'text-white'
                    }`}
                  >
                    {hud.speedMph}
                  </span>
                  <div className="flex flex-col items-start text-left">
                    <span className="text-xs font-semibold text-white/65">MPH</span>
                    <span className="font-[family-name:var(--font-display)] text-xs font-bold text-amber-400">
                      G{hud.gear}
                    </span>
                  </div>
                </div>

                {/* RPM strip */}
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                  <div
                    className="h-full transition-[width] duration-75"
                    style={{
                      width: `${Math.round(hud.rpmRatio * 100)}%`,
                      backgroundColor: hud.rpmRatio > 0.85 ? '#ef4444' : '#f59e0b',
                    }}
                  />
                </div>

                {/* Armor Integrity */}
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-white/70">Armor</span>
                  <div className="flex flex-1 items-center gap-1">
                    {Array.from({ length: hud.maxArmor }).map((_, idx) => {
                      const active = idx < hud.armor;
                      const barColor =
                        hud.armor === 1 ? '#ef4444' : hud.armor === 2 ? '#f59e0b' : '#22c55e';
                      return (
                        <div
                          key={idx}
                          className="h-1.5 flex-1 rounded-full transition-colors duration-150"
                          style={{
                            backgroundColor: active ? barColor : 'rgba(255,255,255,0.14)',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Nitro Boost gauge */}
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="text-[11px] font-medium text-white/70">Nitro</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/12">
                    <div
                      className="h-full transition-[width] duration-75"
                      style={{
                        width: `${hud.nitro}%`,
                        backgroundColor: hud.isBoosting ? '#38bdf8' : '#06b6d4',
                      }}
                    />
                  </div>
                  <span className="w-8 text-right text-[11px] font-semibold tabular-nums text-sky-300">
                    {hud.nitro}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAUSED OVERLAY */}
      {hud.phase === 'paused' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#0b0f19]/95 p-6 shadow-2xl">
            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-white">
              Paused
            </h2>
            <p className="mt-1 text-sm text-white/70 tabular-nums">
              {hud.streetName} · {hud.districtName} · {hud.distanceMiles.toFixed(2)} mi
            </p>

            {/* Quick Lighting & Camera switches inside pause menu */}
            <div className="mt-5 space-y-3 border-y border-white/10 py-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-white/70">Lighting</span>
                <div className="flex gap-1 rounded-lg bg-white/6 p-1">
                  {TIME_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => gameRef.current?.setTimeOfDay(opt.id)}
                      className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        hud.timeOfDay === opt.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-white/75 hover:text-white'
                      }`}
                    >
                      {opt.label === 'Golden Hour' ? 'Golden' : opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-white/70">Camera</span>
                <div className="flex gap-1 rounded-lg bg-white/6 p-1">
                  {(['chase', 'low', 'cockpit'] as CameraMode[]).map((cm) => (
                    <button
                      key={cm}
                      type="button"
                      onClick={() => gameRef.current?.setCameraMode(cm)}
                      className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        hud.cameraMode === cm
                          ? 'bg-white text-slate-950'
                          : 'text-white/75 hover:text-white'
                      }`}
                    >
                      {CAMERA_LABELS[cm]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleResume}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 font-[family-name:var(--font-display)] text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Resume Ride</span>
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleStart}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/6 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-white/12"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restart</span>
                </button>
                <button
                  type="button"
                  onClick={handleReturnTitle}
                  className="flex-1 rounded-lg border border-white/15 bg-white/6 px-3 py-2 text-xs font-medium text-white/85 transition-colors hover:bg-white/12 hover:text-white"
                >
                  Main Menu
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CRASH / GAME OVER OVERLAY */}
      {hud.phase === 'crashed' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#0b0f19]/95 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight text-white">
                  Wiped Out
                </h2>
                <p className="mt-1 text-sm text-red-400">{hud.crashReason}</p>
              </div>
              {hud.isNewBest && (
                <span className="whitespace-nowrap text-xs font-semibold text-amber-400">
                  New Best
                </span>
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-white/10 py-4 tabular-nums">
              <div>
                <div className="text-xs text-white/60">Score</div>
                <div className="font-[family-name:var(--font-display)] text-2xl font-bold text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-white/60">Best Score</div>
                <div className="font-[family-name:var(--font-display)] text-2xl font-bold text-amber-400">
                  {hud.bestScore.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-white/60">Distance</div>
                <div className="text-lg font-semibold text-white">
                  {hud.distanceMiles.toFixed(2)} mi
                </div>
              </div>
              <div>
                <div className="text-xs text-white/60">Top Speed</div>
                <div className="text-lg font-semibold text-white">{hud.topSpeedMph} MPH</div>
              </div>
              <div>
                <div className="text-xs text-white/60">Near Misses</div>
                <div className="text-lg font-semibold text-white">{hud.nearMisses}</div>
              </div>
              <div>
                <div className="text-xs text-white/60">Boost Tokens</div>
                <div className="text-lg font-semibold text-white">{hud.tokensCollected}</div>
              </div>
            </div>

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={handleStart}
                className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-amber-500 px-5 py-3 font-[family-name:var(--font-display)] text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Ride Again</span>
              </button>
              <button
                type="button"
                onClick={handleReturnTitle}
                className="whitespace-nowrap rounded-lg border border-white/15 bg-white/6 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-white/12"
              >
                Setup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
