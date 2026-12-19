import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Flag,
  Flame,
  Lock,
  Megaphone,
  Package,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AhmedabadBikeGame } from './game/engine';
import {
  BIKE_PAINTS,
  BIKE_VARIANTS,
  type CameraMode,
  type GameMode,
  type HudSnapshot,
  type TimeOfDay,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'race',
  speedMph: 0,
  gear: 1,
  rpmRatio: 0.14,
  nitro: 85,
  armor: 3,
  maxArmor: 3,
  isBoosting: false,
  topSpeedMph: 0,
  zoneName: 'Sabarmati Riverfront',
  lap: 1,
  totalLaps: 3,
  position: 4,
  totalRacers: 4,
  raceTimeSec: 0,
  bestLapSec: null,
  bestRaceSec: null,
  isNewBest: false,
  discoveredCount: 0,
  totalLandmarks: 11,
  distanceKm: 0,
  coins: 0,
  deliveriesDone: 0,
  deliveryStreak: 0,
  bestDeliveries: 0,
  activeOrder: null,
  unlockedVariants: ['splendor'],
  variantId: 'splendor',
  crashReason: '',
  callout: null,
  hitFlashId: 0,
  muted: false,
  cameraMode: 'chase',
  timeOfDay: 'golden',
  paintId: BIKE_PAINTS[0].id,
  mapBounds: { minX: -120, maxX: 195, minZ: -195, maxZ: 185 },
  mapPath: [],
  mapMarkers: [],
  riverRects: [],
  exploreRoads: [],
};

const MODE_OPTIONS: { id: GameMode; label: string }[] = [
  { id: 'race', label: 'Race Circuit' },
  { id: 'explore', label: 'Delivery & Explore' },
];

const RACE_PAYOUTS = [180, 120, 80, 50];

const TIME_OPTIONS: { id: TimeOfDay; label: string }[] = [
  { id: 'golden', label: 'Golden Hour' },
  { id: 'day', label: 'Day' },
  { id: 'night', label: 'Night' },
];

const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'Chase',
  low: 'Low',
  cockpit: 'Cockpit',
};

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const d = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
}

function ordinal(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

function Minimap({ hud }: { hud: HudSnapshot }) {
  const size = 128;
  const pad = 10;
  const b = hud.mapBounds;
  const spanX = Math.max(1, b.maxX - b.minX);
  const spanZ = Math.max(1, b.maxZ - b.minZ);
  const scale = Math.min((size - pad * 2) / spanX, (size - pad * 2) / spanZ);
  const ox = (size - spanX * scale) / 2;
  const oz = (size - spanZ * scale) / 2;

  const toX = (x: number) => ox + (x - b.minX) * scale;
  const toY = (z: number) => oz + (z - b.minZ) * scale;

  const pathD =
    hud.mapPath.length > 0
      ? hud.mapPath
          .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.x).toFixed(1)},${toY(p.z).toFixed(1)}`)
          .join(' ') + ' Z'
      : '';

  return (
    <div className="overflow-hidden rounded-xl border border-white/15 bg-[#0b0f19]/82 p-1.5">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block">
        {/* Sabarmati River */}
        {hud.riverRects.map((r, i) => (
          <rect
            key={i}
            x={toX(r.x)}
            y={toY(r.z)}
            width={Math.max(4, r.w * scale)}
            height={Math.max(10, r.l * scale)}
            fill="#0284c7"
            fillOpacity={0.55}
            rx={2}
          />
        ))}

        {/* Explore Road Grid */}
        {hud.exploreRoads.map((rd, i) => (
          <line
            key={i}
            x1={toX(rd.x1)}
            y1={toY(rd.z1)}
            x2={toX(rd.x2)}
            y2={toY(rd.z2)}
            stroke="#cbd5e1"
            strokeWidth={3.5}
            strokeOpacity={0.75}
            strokeLinecap="round"
          />
        ))}

        {/* Race Circuit Path */}
        {pathD && (
          <path
            d={pathD}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={4}
            strokeOpacity={0.85}
            strokeLinejoin="round"
          />
        )}

        {/* Markers */}
        {hud.mapMarkers.map((m) => {
          const cx = toX(m.x);
          const cy = toY(m.z);
          if (m.kind === 'player') {
            const deg = (-(m.heading ?? 0) * 180) / Math.PI;
            return (
              <g key={m.id} transform={`translate(${cx},${cy}) rotate(${deg})`}>
                <polygon points="0,-6 4.5,5 0,2.5 -4.5,5" fill="#f97316" stroke="#ffffff" strokeWidth={1.1} />
              </g>
            );
          }
          if (m.kind === 'rival') {
            return <circle key={m.id} cx={cx} cy={cy} r={3} fill="#ef4444" stroke="#ffffff" strokeWidth={0.7} />;
          }
          if (m.kind === 'target-pickup' || m.kind === 'target-drop') {
            const col = m.kind === 'target-pickup' ? '#f97316' : '#10b981';
            return (
              <g key={m.id}>
                <circle cx={cx} cy={cy} r={6} fill="none" stroke={col} strokeWidth={1.6} opacity={0.9}>
                  <animate attributeName="r" values="4.5;9;4.5" dur="1.15s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.95;0.15;0.95" dur="1.15s" repeatCount="indefinite" />
                </circle>
                <circle cx={cx} cy={cy} r={4.2} fill={col} stroke="#ffffff" strokeWidth={1.2} />
              </g>
            );
          }
          if (m.kind === 'shop') {
            return <circle key={m.id} cx={cx} cy={cy} r={3.6} fill="#f97316" stroke="#fef08a" strokeWidth={1} />;
          }
          if (m.kind === 'landmark') {
            return <circle key={m.id} cx={cx} cy={cy} r={3.6} fill="#38bdf8" stroke="#ffffff" strokeWidth={0.9} />;
          }
          return <circle key={m.id} cx={cx} cy={cy} r={2.4} fill="#22c55e" />;
        })}
      </svg>
    </div>
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<AhmedabadBikeGame | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [setupOpen, setSetupOpen] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    try {
      const game = new AhmedabadBikeGame(
        container,
        {
          mode: 'race',
          timeOfDay: 'golden',
          paintId: BIKE_PAINTS[0].id,
          variantId: 'splendor',
          cameraMode: 'chase',
          muted: false,
        },
        (snapshot) => setHud(snapshot),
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

  const calloutColorClass =
    hud.callout?.tone === 'red'
      ? 'text-red-400'
      : hud.callout?.tone === 'cyan'
        ? 'text-sky-300'
        : hud.callout?.tone === 'green'
          ? 'text-emerald-300'
          : hud.callout?.tone === 'amber'
            ? 'text-amber-300'
            : 'text-white';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0b0f19] text-white">
      {/* Isolated WebGL canvas */}
      <div ref={mountRef} className="absolute inset-0 z-0" />

      {webglError && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0b0f19] p-6 text-center">
          <div className="max-w-sm space-y-3 rounded-xl border border-white/15 bg-[#111827] p-6">
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold">Amdavad Ride</h1>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {/* Subtle impact flash on armor hit */}
      {hud.hitFlashId > 0 && hud.phase === 'playing' && (
        <div
          key={hud.hitFlashId}
          className="pointer-events-none absolute inset-0 z-10 border-[14px] border-red-500/70 animate-hit-flash"
        />
      )}

      {/* Scrims for crisp contrast */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-28 bg-gradient-to-b from-black/55 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-32 bg-gradient-to-t from-black/60 to-transparent" />

      {/* TITLE OVERLAY */}
      {hud.phase === 'title' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-5 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1
                className="font-[family-name:var(--font-display)] text-4xl sm:text-5xl font-bold tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]"
                style={{ textWrap: 'balance' }}
              >
                Amdavad Ride
              </h1>
              <p className="mt-1 text-sm text-white/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.65)]">
                Ahmedabad · Sabarmati Riverfront · Jalebi &amp; Fafda Old City
                {hud.bestRaceSec !== null ? ` · Best GP ${formatTime(hud.bestRaceSec)}` : ''}
              </p>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <div className="flex h-10 items-center rounded-lg border border-amber-400/35 bg-[#0b0f19]/85 px-3 text-sm font-bold tabular-nums text-amber-300">
                ₹{hud.coins}
              </div>
              <button
                type="button"
                onClick={() => gameRef.current?.toggleMute()}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0b0f19]/80 text-white transition-colors hover:bg-[#172033]"
              >
                {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="pointer-events-auto mx-auto w-full max-w-4xl">
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setSetupOpen((v) => !v)}
                className="mb-1.5 flex items-center gap-1.5 rounded-t-md border border-b-0 border-white/15 bg-[#0b0f19]/85 px-3 py-1 text-xs font-medium text-white/80 hover:text-white"
              >
                {setupOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
                <span>{setupOpen ? 'Hide Options' : 'Ride Options'}</span>
              </button>
            </div>

            <div className="rounded-xl border border-white/15 bg-[#0b0f19]/88 p-4 shadow-2xl">
              {setupOpen && (
                <div className="mb-4 space-y-4 border-b border-white/10 pb-4">
                  {/* Classic Hero Honda Variant Selector / Unlock Row */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-white/65">Classic Hero Honda Model</span>
                      <span className="text-[11px] text-amber-300/90">
                        Earn ₹ in Delivery &amp; Race to unlock classics
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {BIKE_VARIANTS.map((v) => {
                        const unlocked = hud.unlockedVariants.includes(v.id);
                        const active = hud.variantId === v.id;
                        const canAfford = hud.coins >= v.price;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => gameRef.current?.selectOrUnlockVariant(v.id)}
                            className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                              active
                                ? 'border-orange-400 bg-orange-500/20 text-white'
                                : unlocked
                                  ? 'border-white/15 bg-white/5 text-white/90 hover:bg-white/10'
                                  : canAfford
                                    ? 'border-amber-400/50 bg-amber-500/10 text-amber-100 hover:bg-amber-500/20'
                                    : 'border-white/10 bg-white/[0.03] text-white/55 hover:bg-white/[0.06]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="truncate font-[family-name:var(--font-display)] text-sm font-bold">
                                {v.name}
                              </div>
                              <div className="truncate text-[11px] text-white/65">{v.tagline}</div>
                            </div>
                            <span
                              className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                                active
                                  ? 'bg-orange-500 text-slate-950'
                                  : unlocked
                                    ? 'bg-white/12 text-white/85'
                                    : canAfford
                                      ? 'bg-amber-400 text-slate-950'
                                      : 'flex items-center gap-1 bg-white/10 text-white/65'
                              }`}
                            >
                              {active ? (
                                'Riding'
                              ) : unlocked ? (
                                'Select'
                              ) : (
                                <>
                                  {!canAfford && <Lock className="h-3 w-3" />}
                                  <span>₹{v.price}</span>
                                </>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4">
                    {/* Mode Switcher */}
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-medium text-white/65">Mode</span>
                      <div className="flex items-center gap-1 rounded-lg bg-white/6 p-1">
                        {MODE_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => gameRef.current?.setMode(opt.id)}
                            className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                              hud.mode === opt.id
                                ? 'bg-orange-500 text-slate-950'
                                : 'text-white/75 hover:text-white'
                            }`}
                          >
                            {opt.id === 'race' ? <Flag className="h-3.5 w-3.5" /> : <Package className="h-3.5 w-3.5" />}
                            <span>{opt.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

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
                      <span className="text-xs font-medium text-white/65">Paint</span>
                      <div className="flex items-center gap-2">
                        {BIKE_PAINTS.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            title={p.label}
                            aria-label={`Select ${p.label}`}
                            onClick={() => gameRef.current?.setBikePaint(p.id)}
                            className={`h-8 w-8 rounded-full border-2 transition-transform ${
                              hud.paintId === p.id ? 'scale-110 border-white' : 'border-white/25 hover:scale-105'
                            }`}
                            style={{ backgroundColor: p.css }}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Camera */}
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
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="text-xs text-white/75">
                  <span className="hidden sm:inline">
                    W Gas · S Brake · A / D Turn Left &amp; Right · Space Nitro · C Camera · H Horn
                  </span>
                  <span className="sm:hidden">Use on-screen controls to ride and turn</span>
                </div>

                <button
                  type="button"
                  onClick={() => gameRef.current?.startNewRun()}
                  className="flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-orange-500 px-7 py-3 font-[family-name:var(--font-display)] text-base font-bold tracking-wide text-slate-950 transition-colors hover:bg-orange-400 active:scale-[0.98]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>{hud.mode === 'race' ? 'Start Race' : 'Start Delivery'}</span>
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
            {/* Left Mode Status */}
            <div className="flex flex-col tabular-nums drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
              {hud.mode === 'race' ? (
                <>
                  <div className="flex items-baseline gap-3">
                    <span className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-bold leading-none text-orange-400">
                      {ordinal(hud.position)}
                    </span>
                    <span className="text-sm font-semibold text-white/80">/ {hud.totalRacers}</span>
                    <span className="font-[family-name:var(--font-display)] text-xl font-semibold text-white">
                      Lap {hud.lap}/{hud.totalLaps}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs font-medium text-white/85">
                    <span>{formatTime(hud.raceTimeSec)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{hud.zoneName}</span>
                    {hud.bestLapSec !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Best Lap {formatTime(hud.bestLapSec)}</span>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex flex-col gap-2">
                  <div>
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold leading-none text-white">
                        {hud.zoneName}
                      </span>
                      <span className="text-sm font-bold text-amber-300">₹{hud.coins}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-medium text-white/85">
                      <span className="font-semibold text-emerald-300">
                        Delivered {hud.deliveriesDone}
                      </span>
                      {hud.deliveryStreak > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-amber-300">{hud.deliveryStreak}x Streak</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="text-sky-300">
                        Landmarks {hud.discoveredCount}/{hud.totalLandmarks}
                      </span>
                    </div>
                  </div>

                  {/* Active Chai & Nashta Delivery Mission Card */}
                  {hud.activeOrder && (
                    <div
                      className={`w-64 sm:w-72 rounded-xl border bg-[#0b0f19]/88 px-3 py-2.5 shadow-lg ${
                        hud.activeOrder.stage === 'pickup' ? 'border-orange-400/50' : 'border-emerald-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                        <span
                          className={
                            hud.activeOrder.stage === 'pickup' ? 'text-orange-400' : 'text-emerald-400'
                          }
                        >
                          {hud.activeOrder.stage === 'pickup' ? 'Pick Up At' : 'Deliver Hot To'}
                        </span>
                        <span className="text-amber-300">₹{hud.activeOrder.rewardCoins}</span>
                      </div>
                      <div className="mt-0.5 truncate font-[family-name:var(--font-display)] text-sm font-bold text-white">
                        {hud.activeOrder.stage === 'pickup'
                          ? hud.activeOrder.pickupName
                          : hud.activeOrder.dropName}
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-white/75">
                        <span className="truncate">{hud.activeOrder.item}</span>
                        <span className="shrink-0 font-semibold text-white">
                          {hud.activeOrder.distanceMeters}m
                        </span>
                      </div>
                      {hud.activeOrder.stage === 'dropoff' && (
                        <div className="mt-2 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                            <div
                              className="h-full transition-[width] duration-100"
                              style={{
                                width: `${Math.round(
                                  (hud.activeOrder.timeLeftSec / hud.activeOrder.timeLimitSec) * 100,
                                )}%`,
                                backgroundColor:
                                  hud.activeOrder.timeLeftSec < 8 ? '#ef4444' : '#10b981',
                              }}
                            />
                          </div>
                          <span
                            className={`w-9 text-right text-[11px] font-bold tabular-nums ${
                              hud.activeOrder.timeLeftSec < 8 ? 'text-red-400' : 'text-emerald-300'
                            }`}
                          >
                            {Math.ceil(hud.activeOrder.timeLeftSec)}s
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Controls + Minimap */}
            <div className="flex flex-col items-end gap-2">
              <div className="pointer-events-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => gameRef.current?.cycleCamera()}
                  title="Camera (C)"
                  aria-label="Switch camera view"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#0b0f19]/75 text-white hover:bg-[#172033]"
                >
                  <Camera className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => gameRef.current?.honk()}
                  title="Horn (H)"
                  aria-label="Sound horn"
                  className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#0b0f19]/75 text-white hover:bg-[#172033]"
                >
                  <Megaphone className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => gameRef.current?.toggleMute()}
                  title="Mute (M)"
                  aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#0b0f19]/75 text-white hover:bg-[#172033]"
                >
                  {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => gameRef.current?.setPhase('paused')}
                  title="Pause (P)"
                  aria-label="Pause game"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#0b0f19]/75 text-white hover:bg-[#172033]"
                >
                  <Pause className="h-4 w-4" />
                </button>
              </div>

              <div className="hidden sm:block">
                <Minimap hud={hud} />
              </div>
            </div>
          </div>

          {/* Center-top transient callout */}
          {hud.callout && (
            <div
              key={hud.callout.id}
              className="pointer-events-none absolute left-1/2 top-20 z-30 max-w-md px-4 text-center animate-callout"
            >
              <div
                className={`font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold tracking-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] ${calloutColorClass}`}
              >
                {hud.callout.text}
              </div>
              {hud.callout.sub && (
                <div className="mt-0.5 text-sm font-medium text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
                  {hud.callout.sub}
                </div>
              )}
            </div>
          )}

          {/* Bottom Bar */}
          <div className="flex items-end justify-between gap-4">
            <div className="hidden md:flex items-center gap-2 text-xs text-white/80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
              <span>W Gas</span>
              <span aria-hidden="true">·</span>
              <span>S Brake</span>
              <span aria-hidden="true">·</span>
              <span>A/D Turn</span>
              <span aria-hidden="true">·</span>
              <span>Space Nitro</span>
              <span aria-hidden="true">·</span>
              <span>C {CAMERA_LABELS[hud.cameraMode]}</span>
            </div>

            {/* Mobile Steer buttons */}
            <div className="pointer-events-auto flex md:hidden items-center gap-2">
              <button
                type="button"
                aria-label="Turn left"
                onPointerDown={() => gameRef.current?.setTouchInput('left', true)}
                onPointerUp={() => gameRef.current?.setTouchInput('left', false)}
                onPointerLeave={() => gameRef.current?.setTouchInput('left', false)}
                onPointerCancel={() => gameRef.current?.setTouchInput('left', false)}
                className="flex h-14 w-14 items-center justify-center rounded-xl border border-white/20 bg-[#0b0f19]/75 text-white active:bg-orange-500 active:text-slate-950"
              >
                <ChevronLeft className="h-7 w-7" />
              </button>
              <button
                type="button"
                aria-label="Turn right"
                onPointerDown={() => gameRef.current?.setTouchInput('right', true)}
                onPointerUp={() => gameRef.current?.setTouchInput('right', false)}
                onPointerLeave={() => gameRef.current?.setTouchInput('right', false)}
                onPointerCancel={() => gameRef.current?.setTouchInput('right', false)}
                className="flex h-14 w-14 items-center justify-center rounded-xl border border-white/20 bg-[#0b0f19]/75 text-white active:bg-orange-500 active:text-slate-950"
              >
                <ChevronRight className="h-7 w-7" />
              </button>
            </div>

            {/* Right Speedometer + Mobile Gas/Boost */}
            <div className="flex items-end gap-2">
              <div className="pointer-events-auto flex md:hidden flex-col gap-2">
                <button
                  type="button"
                  aria-label="Nitro boost"
                  onPointerDown={() => gameRef.current?.setTouchInput('boost', true)}
                  onPointerUp={() => gameRef.current?.setTouchInput('boost', false)}
                  onPointerLeave={() => gameRef.current?.setTouchInput('boost', false)}
                  onPointerCancel={() => gameRef.current?.setTouchInput('boost', false)}
                  className="flex h-11 w-14 items-center justify-center rounded-lg border border-sky-400/50 bg-[#0b0f19]/75 text-sky-300"
                >
                  <Flame className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Accelerate"
                  onPointerDown={() => gameRef.current?.setTouchInput('up', true)}
                  onPointerUp={() => gameRef.current?.setTouchInput('up', false)}
                  onPointerLeave={() => gameRef.current?.setTouchInput('up', false)}
                  onPointerCancel={() => gameRef.current?.setTouchInput('up', false)}
                  className="flex h-12 w-14 items-center justify-center rounded-lg border border-orange-400/60 bg-orange-500/85 text-xs font-bold text-slate-950"
                >
                  GAS
                </button>
              </div>

              <div className="min-w-[168px] rounded-xl border border-white/15 bg-[#0b0f19]/82 px-4 py-3 text-right">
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
                    <span className="font-[family-name:var(--font-display)] text-xs font-bold text-orange-400">
                      G{hud.gear}
                    </span>
                  </div>
                </div>

                {/* RPM */}
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                  <div
                    className="h-full transition-[width] duration-75"
                    style={{
                      width: `${Math.round(hud.rpmRatio * 100)}%`,
                      backgroundColor: hud.rpmRatio > 0.85 ? '#ef4444' : '#f97316',
                    }}
                  />
                </div>

                {/* 3-Bar Toughness Armor */}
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
                          className="h-1.5 flex-1 rounded-full"
                          style={{ backgroundColor: active ? barColor : 'rgba(255,255,255,0.14)' }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Nitro */}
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
            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-white">Paused</h2>
            <p className="mt-1 text-sm text-white/70">
              {hud.mode === 'race'
                ? `Race Circuit · Lap ${hud.lap}/${hud.totalLaps} · ₹${hud.coins}`
                : `Delivery & Explore · ${hud.deliveriesDone} delivered · ₹${hud.coins}`}
            </p>

            <div className="mt-5 space-y-3 border-y border-white/10 py-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-white/70">Mode</span>
                <div className="flex gap-1 rounded-lg bg-white/6 p-1">
                  {MODE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        gameRef.current?.setMode(opt.id);
                        gameRef.current?.startNewRun();
                      }}
                      className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium ${
                        hud.mode === opt.id ? 'bg-orange-500 text-slate-950' : 'text-white/75 hover:text-white'
                      }`}
                    >
                      {opt.id === 'race' ? 'Race' : 'Delivery'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-white/70">Lighting</span>
                <div className="flex gap-1 rounded-lg bg-white/6 p-1">
                  {TIME_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => gameRef.current?.setTimeOfDay(opt.id)}
                      className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium ${
                        hud.timeOfDay === opt.id ? 'bg-white text-slate-950' : 'text-white/75 hover:text-white'
                      }`}
                    >
                      {opt.label === 'Golden Hour' ? 'Golden' : opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => gameRef.current?.setPhase('playing')}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 py-2.5 font-[family-name:var(--font-display)] text-sm font-bold text-slate-950 hover:bg-orange-400"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Resume</span>
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => gameRef.current?.startNewRun()}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/6 px-3 py-2 text-xs font-medium text-white hover:bg-white/12"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restart</span>
                </button>
                <button
                  type="button"
                  onClick={() => gameRef.current?.returnToTitle()}
                  className="flex-1 rounded-lg border border-white/15 bg-white/6 px-3 py-2 text-xs font-medium text-white/85 hover:bg-white/12"
                >
                  Main Menu
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RACE FINISHED OVERLAY */}
      {hud.phase === 'finished' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#0b0f19]/95 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-[family-name:var(--font-display)] text-3xl font-bold text-white">
                  Finished {ordinal(hud.position)}
                </h2>
                <p className="mt-1 text-sm text-orange-300">
                  Sabarmati GP · +₹{RACE_PAYOUTS[Math.min(3, Math.max(0, hud.position - 1))]} earned
                </p>
              </div>
              {hud.isNewBest && (
                <span className="text-xs font-semibold text-amber-400">New Best</span>
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 border-y border-white/10 py-4 tabular-nums">
              <div>
                <div className="text-xs text-white/60">Total Time</div>
                <div className="font-[family-name:var(--font-display)] text-2xl font-bold text-white">
                  {formatTime(hud.raceTimeSec)}
                </div>
              </div>
              <div>
                <div className="text-xs text-white/60">Best Lap</div>
                <div className="font-[family-name:var(--font-display)] text-2xl font-bold text-orange-400">
                  {hud.bestLapSec !== null ? formatTime(hud.bestLapSec) : '--'}
                </div>
              </div>
              <div>
                <div className="text-xs text-white/60">Top Speed</div>
                <div className="text-lg font-semibold text-white">{hud.topSpeedMph} MPH</div>
              </div>
              <div>
                <div className="text-xs text-white/60">Balance</div>
                <div className="text-lg font-semibold text-amber-300">₹{hud.coins}</div>
              </div>
            </div>

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => gameRef.current?.startNewRun()}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-orange-500 px-5 py-3 font-[family-name:var(--font-display)] text-sm font-bold text-slate-950 hover:bg-orange-400"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Race Again</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  gameRef.current?.setMode('explore');
                  gameRef.current?.startNewRun();
                }}
                className="whitespace-nowrap rounded-lg border border-white/15 bg-white/6 px-5 py-3 text-sm font-medium text-white hover:bg-white/12"
              >
                Delivery Mode
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CRASHED OVERLAY */}
      {hud.phase === 'crashed' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#0b0f19]/95 p-6 shadow-2xl">
            <h2 className="font-[family-name:var(--font-display)] text-3xl font-bold text-white">
              Wiped Out
            </h2>
            <p className="mt-1 text-sm text-red-400">{hud.crashReason}</p>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => gameRef.current?.startNewRun()}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-orange-500 px-5 py-3 font-[family-name:var(--font-display)] text-sm font-bold text-slate-950 hover:bg-orange-400"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Ride Again</span>
              </button>
              <button
                type="button"
                onClick={() => gameRef.current?.returnToTitle()}
                className="rounded-lg border border-white/15 bg-white/6 px-5 py-3 text-sm font-medium text-white hover:bg-white/12"
              >
                Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
