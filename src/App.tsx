import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  MapPin,
  MessageCircle,
  Pause,
  Play,
  Sun,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Minimap } from './components/Minimap';
import { TitleLockup } from './components/TitleLockup';
import { LANDMARKS, MOOD_CONFIGS } from './game/constants';
import { VillageEngine } from './game/VillageEngine';
import type { HudSnapshot, LandmarkId, TimeOfDayMood } from './game/types';

type GamePhase = 'title' | 'playing' | 'paused';

const INITIAL_HUD: HudSnapshot = {
  playerX: 1.5,
  playerZ: 41.2,
  playerYaw: -Math.PI * 0.65,
  cameraYaw: -Math.PI * 0.65,
  stamina: 100,
  isSprinting: false,
  currentZone: LANDMARKS[5],
  nearbyNpc: null,
  activeDialogue: null,
  npcs: [],
  activeMood: 'morning',
  cameraMode: 'follow',
  activeLandmark: 'player',
  fps: 60,
};

const MOOD_LIST: TimeOfDayMood[] = ['morning', 'noon', 'dusk', 'festival'];

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<VillageEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [dockOpen, setDockOpen] = useState(true);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new VillageEngine(
      el,
      (snap) => setHud(snap),
      () => {
        setPhase((prev) => {
          const next = prev === 'paused' ? 'playing' : 'paused';
          engine.setPaused(next === 'paused');
          return next;
        });
      },
    );
    engineRef.current = engine;

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH' && !e.repeat) {
        setDockOpen((prev) => !prev);
      }
      if (e.code === 'Enter' || e.code === 'Space') {
        setPhase((prev) => (prev === 'title' ? 'playing' : prev));
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = () => {
    engineRef.current?.startGame();
    setPhase('playing');
  };

  const handleResume = () => {
    engineRef.current?.setPaused(false);
    setPhase('playing');
  };

  const handleTogglePause = () => {
    const next = phase === 'paused' ? 'playing' : 'paused';
    engineRef.current?.setPaused(next === 'paused');
    setPhase(next);
  };

  const handleMute = () => {
    const next = engineRef.current?.toggleMute() ?? false;
    setMuted(next);
  };

  const handleVisit = (id: LandmarkId | 'player') => {
    engineRef.current?.visitLandmark(id);
  };

  const handleMood = (m: TimeOfDayMood) => {
    engineRef.current?.setMood(m);
  };

  const handleCameraToggle = () => {
    const next = hud.cameraMode === 'follow' ? 'orbit' : 'follow';
    engineRef.current?.setCameraMode(next);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#1a1612] select-none">
      {/* Isolated Full-Viewport WebGL Canvas Mount */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {/* TITLE SCREEN OVERLAY */}
      {phase === 'title' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between px-6 py-10">
          <div className="mt-4">
            <TitleLockup />
          </div>

          <div className="pointer-events-auto mb-4 flex flex-col items-center gap-4">
            <button
              type="button"
              onClick={handleStart}
              className="group flex cursor-pointer items-center gap-3 rounded-lg border-2 border-[#f4c95d] bg-[#9d3122] px-9 py-3.5 text-lg font-semibold tracking-wider text-[#fff6df] shadow-[0_8px_28px_rgba(16,8,4,0.72)] transition-transform duration-150 hover:scale-105 hover:bg-[#b83a28] active:scale-95"
            >
              <Play className="h-5 w-5 fill-[#ffd985] text-[#ffd985]" />
              <span>Enter Village</span>
            </button>
            <div className="rounded bg-[#1a140e]/80 px-4 py-1.5 text-xs tracking-wide text-[#f2e2c0]">
              WASD Move · Shift Run · Space Jump · Drag Look · E Talk · H Dock
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE HUD (Zero backdrop-filter, >=85% unobstructed center playfield) */}
      {phase !== 'title' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4">
          {/* Top Row: Zone Badge (Left) + Village Minimap (Right) */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-2">
              <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-[#c99e52]/55 bg-[#1e1711]/90 px-3.5 py-2 shadow-[0_6px_18px_rgba(8,6,4,0.6)]">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded font-display text-sm font-bold text-[#1a120c]"
                  style={{ backgroundColor: hud.currentZone.accent }}
                >
                  {hud.currentZone.id}
                </div>
                <div className="leading-tight">
                  <div className="text-[10px] font-medium tracking-wider text-[#d9b878]">
                    {hud.currentZone.tamilName}
                  </div>
                  <div className="font-display text-sm font-semibold text-[#fbf2dc]">
                    {hud.currentZone.name}
                  </div>
                </div>
                <div className="ml-2 flex items-center gap-1 border-l border-[#c99e52]/30 pl-2">
                  <button
                    type="button"
                    onClick={handleMute}
                    aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                    className="cursor-pointer rounded p-1.5 text-[#ebd5a7] hover:bg-[#3a2d20]"
                  >
                    {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    aria-label="Pause"
                    className="cursor-pointer rounded p-1.5 text-[#ebd5a7] hover:bg-[#3a2d20]"
                  >
                    <Pause className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Compact stamina bar appears only while sprinting or recovering */}
              {hud.stamina < 99 && (
                <div className="w-44 overflow-hidden rounded border border-[#c99e52]/40 bg-[#1e1711]/85 p-1">
                  <div
                    className="h-1.5 rounded-sm bg-[#e8b443] transition-all duration-100"
                    style={{ width: `${Math.max(2, hud.stamina)}%` }}
                  />
                </div>
              )}
            </div>

            <div className="hidden sm:block">
              <Minimap
                playerX={hud.playerX}
                playerZ={hud.playerZ}
                playerYaw={hud.playerYaw}
                npcs={hud.npcs}
                activeLandmark={hud.activeLandmark}
                onSelectLandmark={handleVisit}
              />
            </div>
          </div>

          {/* Bottom Cluster: NPC Prompt / Dialogue + Collapsible Unified Bottom Control Dock */}
          <div className="flex flex-col items-center gap-2.5">
            {/* NPC Cultural Dialogue Card */}
            {hud.activeDialogue && (
              <div className="pointer-events-auto w-full max-w-lg rounded-lg border border-[#d6a954] bg-[#211811]/95 p-4 shadow-[0_12px_32px_rgba(8,5,3,0.78)]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold tracking-wider text-[#f0b94a] uppercase">
                      {hud.activeDialogue.role}
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#fff4d8]">
                      {hud.activeDialogue.name}
                    </h3>
                    <div className="text-xs text-[#e5cb94]">
                      {hud.activeDialogue.tamilGreeting}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.closeDialogue()}
                    className="cursor-pointer rounded p-1 text-[#d7be8f] hover:bg-[#3b2c1f]"
                    aria-label="Close conversation"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-[#f7ebd0]">
                  {hud.activeDialogue.line}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#d4bc8c]">
                  {hud.activeDialogue.detailLine}
                </p>
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.closeDialogue()}
                    className="cursor-pointer rounded border border-[#d6a954]/60 bg-[#9b3424] px-3 py-1 text-xs font-semibold text-[#fff5dc] hover:bg-[#b53e2b]"
                  >
                    Close [E / Esc]
                  </button>
                </div>
              </div>
            )}

            {/* Minimal Interact Prompt */}
            {!hud.activeDialogue && hud.nearbyNpc && (
              <button
                type="button"
                onClick={() => engineRef.current?.interactNearby()}
                className="pointer-events-auto flex cursor-pointer items-center gap-2 rounded-lg border border-[#e3b353] bg-[#211811]/92 px-3.5 py-1.5 text-xs font-semibold text-[#fff3d4] shadow-[0_6px_18px_rgba(0,0,0,0.65)] hover:bg-[#342519]"
              >
                <MessageCircle className="h-3.5 w-3.5 text-[#f2bf4e]" />
                <span>
                  [E] Greet {hud.nearbyNpc.name}
                </span>
              </button>
            )}

            {/* Collapsible Bottom Control Dock */}
            <div className="pointer-events-auto flex flex-col items-center">
              <button
                type="button"
                onClick={() => setDockOpen((prev) => !prev)}
                className="flex cursor-pointer items-center gap-1.5 rounded-t-md border border-b-0 border-[#c99e52]/55 bg-[#1e1711]/92 px-3 py-1 text-[11px] font-medium tracking-wide text-[#ead3a2] hover:bg-[#2d2219]"
              >
                {dockOpen ? (
                  <>
                    <ChevronDown className="h-3.5 w-3.5 text-[#e8b443]" />
                    <span>Hide Dock</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="h-3.5 w-3.5 text-[#e8b443]" />
                    <span>Village Controls</span>
                  </>
                )}
              </button>

              {dockOpen && (
                <div className="flex max-w-[94vw] flex-wrap items-center justify-center gap-2 rounded-lg border border-[#c99e52]/55 bg-[#1e1711]/92 px-3 py-2 shadow-[0_10px_28px_rgba(8,6,4,0.72)]">
                  {/* Camera mode */}
                  <button
                    type="button"
                    onClick={handleCameraToggle}
                    className="flex cursor-pointer items-center gap-1.5 rounded border border-[#c99e52]/40 bg-[#2e2319] px-2.5 py-1 text-xs font-medium text-[#f5e4be] hover:bg-[#3d2e21]"
                    title="Switch Follow / Scenic Orbit camera [C]"
                  >
                    {hud.cameraMode === 'follow' ? (
                      <>
                        <User className="h-3.5 w-3.5 text-[#f0b429]" />
                        <span>Follow</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5 text-[#f0b429]" />
                        <span>Orbit</span>
                      </>
                    )}
                  </button>

                  <div className="h-5 w-px bg-[#c99e52]/30" />

                  {/* Fast-travel landmark buttons A-H */}
                  <div className="flex flex-wrap items-center gap-1">
                    <MapPin className="mr-0.5 h-3.5 w-3.5 text-[#c99e52]" />
                    {LANDMARKS.map((lm) => {
                      const active = hud.activeLandmark === lm.id;
                      return (
                        <button
                          key={lm.id}
                          type="button"
                          onClick={() => handleVisit(lm.id)}
                          title={`${lm.id} · ${lm.name}`}
                          className={`cursor-pointer rounded px-2 py-1 text-[11px] font-semibold transition-colors ${
                            active
                              ? 'bg-[#e8b443] text-[#1c130b]'
                              : 'bg-[#2c2118] text-[#ebd8ae] hover:bg-[#3e2f22]'
                          }`}
                        >
                          {lm.id} · {lm.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  <div className="h-5 w-px bg-[#c99e52]/30" />

                  {/* Time-of-day mood swatches */}
                  <div className="flex items-center gap-1">
                    <Sun className="mr-0.5 h-3.5 w-3.5 text-[#c99e52]" />
                    {MOOD_LIST.map((m) => {
                      const cfg = MOOD_CONFIGS[m];
                      const active = hud.activeMood === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => handleMood(m)}
                          title={`${cfg.label} lighting`}
                          className={`flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[11px] font-medium ${
                            active
                              ? 'border border-[#f0b429] bg-[#3b2c1e] text-[#fff3d2]'
                              : 'border border-transparent bg-[#281e16] text-[#d9c394] hover:bg-[#35281e]'
                          }`}
                        >
                          <span
                            className="inline-block h-2.5 w-2.5 rounded-sm"
                            style={{ backgroundColor: cfg.swatch }}
                          />
                          <span>{cfg.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#120d08]/72 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#d6a954]/70 bg-[#201710] p-6 text-center shadow-[0_20px_50px_rgba(0,0,0,0.85)]">
            <div className="text-xs font-semibold tracking-[0.22em] text-[#e8b443] uppercase">
              பொங்கல் திருவிழா
            </div>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#fff4d8]">
              Village Paused
            </h2>
            <p className="mt-2 text-sm text-[#d9c292]">
              Explore all 8 traditional areas at your own pace — traditional festival games and quests come next.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2 text-left text-xs text-[#e8d5ad]">
              <div className="rounded bg-[#2d2117] px-3 py-2">
                <strong className="text-[#f2c14e]">WASD</strong> Move
              </div>
              <div className="rounded bg-[#2d2117] px-3 py-2">
                <strong className="text-[#f2c14e]">Shift</strong> Sprint
              </div>
              <div className="rounded bg-[#2d2117] px-3 py-2">
                <strong className="text-[#f2c14e]">Space</strong> Jump
              </div>
              <div className="rounded bg-[#2d2117] px-3 py-2">
                <strong className="text-[#f2c14e]">Drag / Wheel</strong> Look & Zoom
              </div>
              <div className="rounded bg-[#2d2117] px-3 py-2">
                <strong className="text-[#f2c14e]">E</strong> Greet Villager
              </div>
              <div className="rounded bg-[#2d2117] px-3 py-2">
                <strong className="text-[#f2c14e]">C / H</strong> Camera / Dock
              </div>
            </div>

            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleResume}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#f4c95d] bg-[#9d3122] px-6 py-2.5 text-sm font-semibold text-[#fff5da] hover:bg-[#b53a28]"
              >
                <Compass className="h-4 w-4" />
                <span>Resume Roaming</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
