import { useCallback, useEffect, useRef, useState } from "react";
import {
  Anchor,
  CheckCircle2,
  Coins,
  Fish,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import { Progress } from "@/components/ui/8bit/progress";
import type { GameProps } from "@/lib/arcadeTypes";
import { useGameKeys } from "@/lib/useGameKeys";

const CANVAS_W = 480;
const CANVAS_H = 260;
const ROUND_SECONDS = 60;
const CLEAR_SCORE = 300;
const MAX_GEAR_LEVEL = 5;

type RoundPhase = "ready" | "playing" | "ended";
type CastPhase = "idle" | "waiting" | "bite" | "reeling";
type Rarity = "Common" | "Uncommon" | "Rare" | "Epic" | "Legendary";

interface FishSpecies {
  id: string;
  name: string;
  rarity: Rarity;
  tier: number;
  basePoints: number;
  baseWeight: number;
  speed: number;
  widthPenalty: number;
  color: string;
  finColor: string;
}

const SPECIES_LIST: readonly FishSpecies[] = [
  {
    id: "minnow",
    name: "Pixel Minnow",
    rarity: "Common",
    tier: 0,
    basePoints: 25,
    baseWeight: 34,
    speed: 78,
    widthPenalty: 0,
    color: "#94a3b8",
    finColor: "#e2e8f0",
  },
  {
    id: "perch",
    name: "Sunbeam Perch",
    rarity: "Common",
    tier: 0,
    basePoints: 35,
    baseWeight: 26,
    speed: 86,
    widthPenalty: 2,
    color: "#facc15",
    finColor: "#f97316",
  },
  {
    id: "trout",
    name: "Brook Trout",
    rarity: "Uncommon",
    tier: 1,
    basePoints: 55,
    baseWeight: 16,
    speed: 98,
    widthPenalty: 4,
    color: "#4ade80",
    finColor: "#fb7185",
  },
  {
    id: "catfish",
    name: "Whisker Catfish",
    rarity: "Uncommon",
    tier: 1,
    basePoints: 70,
    baseWeight: 12,
    speed: 108,
    widthPenalty: 5,
    color: "#a78bfa",
    finColor: "#c4b5fd",
  },
  {
    id: "bass",
    name: "Emerald Bass",
    rarity: "Rare",
    tier: 2,
    basePoints: 95,
    baseWeight: 6,
    speed: 122,
    widthPenalty: 7,
    color: "#10b981",
    finColor: "#fde047",
  },
  {
    id: "koi",
    name: "Prism Koi",
    rarity: "Rare",
    tier: 2,
    basePoints: 120,
    baseWeight: 3.5,
    speed: 132,
    widthPenalty: 8,
    color: "#f43f5e",
    finColor: "#fef08a",
  },
  {
    id: "pike",
    name: "Abyssal Pike",
    rarity: "Epic",
    tier: 3,
    basePoints: 165,
    baseWeight: 1.8,
    speed: 148,
    widthPenalty: 10,
    color: "#38bdf8",
    finColor: "#818cf8",
  },
  {
    id: "leviathan",
    name: "Golden Leviathan",
    rarity: "Legendary",
    tier: 4,
    basePoints: 260,
    baseWeight: 0.7,
    speed: 166,
    widthPenalty: 12,
    color: "#fbbf24",
    finColor: "#ef4444",
  },
];

const RARITY_BADGE: Record<Rarity, string> = {
  Common: "border-slate-400 bg-slate-500/20 text-slate-200",
  Uncommon: "border-lime-400 bg-lime-500/20 text-lime-300",
  Rare: "border-sky-400 bg-sky-500/20 text-sky-300",
  Epic: "border-purple-400 bg-purple-500/20 text-purple-300",
  Legendary: "border-amber-400 bg-amber-500/25 text-amber-300",
};

interface SplashParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

interface TensionState {
  species: FishSpecies;
  cursor: number;
  dir: 1 | -1;
  speed: number;
  sweetStart: number;
  sweetWidth: number;
}

interface SimState {
  roundPhase: RoundPhase;
  castPhase: CastPhase;
  timeLeft: number;
  roundScore: number;
  catchesThisRound: number;
  waitTimer: number;
  biteTimer: number;
  elapsed: number;
  tension: TensionState | null;
  particles: SplashParticle[];
  caughtPopup: { name: string; color: string; timer: number } | null;
}

interface FishingHud {
  roundPhase: RoundPhase;
  castPhase: CastPhase;
  timeLeft: number;
  roundScore: number;
  catchesThisRound: number;
  cursor: number;
  sweetStart: number;
  sweetWidth: number;
  hookedSpecies: FishSpecies | null;
  lastCatch: { species: FishSpecies; points: number; perfect: boolean } | null;
  statusMessage: string;
}

function rollSpecies(lureLevel: number): FishSpecies {
  const weights = SPECIES_LIST.map(
    (s) => s.baseWeight * (1 + (lureLevel - 1) * s.tier * 0.55),
  );
  const total = weights.reduce((sum, w) => sum + w, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < SPECIES_LIST.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES_LIST[i];
  }
  return SPECIES_LIST[0];
}

function spawnSplash(list: SplashParticle[], x: number, y: number, color: string, count: number) {
  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI * (0.15 + Math.random() * 0.7);
    const speed = 40 + Math.random() * 90;
    list.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.45 + Math.random() * 0.25,
      color,
    });
  }
}

function drawLakeScene(ctx: CanvasRenderingContext2D, sim: SimState) {
  ctx.imageSmoothingEnabled = false;

  // Sunset pixel sky
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, CANVAS_W, 56);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, 56, CANVAS_W, 44);
  ctx.fillStyle = "#334155";
  ctx.fillRect(0, 100, CANVAS_W, 34);

  // Pixel Moon & Stars
  ctx.fillStyle = "#fef08a";
  ctx.fillRect(388, 22, 26, 26);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(402, 24, 10, 10);
  const stars = [
    [42, 24],
    [118, 16],
    [194, 34],
    [282, 18],
    [336, 42],
    [448, 52],
  ];
  ctx.fillStyle = "#e2e8f0";
  for (const [sx, sy] of stars) {
    const twinkle = Math.floor(sim.elapsed * 3 + sx) % 3 === 0 ? 2 : 3;
    ctx.fillRect(sx, sy, twinkle, twinkle);
  }

  // Distant pine ridge
  ctx.fillStyle = "#14532d";
  for (let x = 0; x < CANVAS_W; x += 28) {
    const h = 16 + ((x * 7) % 18);
    ctx.fillRect(x, 134 - h, 24, h);
    ctx.fillRect(x + 6, 134 - h - 10, 12, 10);
  }

  // Deep pixel lake water
  ctx.fillStyle = "#0369a1";
  ctx.fillRect(0, 134, CANVAS_W, 24);
  ctx.fillStyle = "#075985";
  ctx.fillRect(0, 158, CANVAS_W, 44);
  ctx.fillStyle = "#0c4a6e";
  ctx.fillRect(0, 202, CANVAS_W, 58);

  // Shimmering water wave strips
  const waveShift = Math.round(Math.sin(sim.elapsed * 2.5) * 6);
  ctx.fillStyle = "rgba(186, 230, 253, 0.28)";
  for (let wy = 144; wy < 245; wy += 24) {
    for (let wx = 20; wx < CANVAS_W; wx += 74) {
      ctx.fillRect(wx + ((wy % 48 === 0 ? 1 : -1) * waveShift), wy, 26, 3);
    }
  }

  // Wooden pier (left)
  ctx.fillStyle = "#78350f";
  ctx.fillRect(0, 148, 136, 14);
  ctx.fillStyle = "#92400e";
  ctx.fillRect(0, 148, 136, 5);
  ctx.fillStyle = "#451a03";
  ctx.fillRect(28, 162, 10, 46);
  ctx.fillRect(102, 162, 10, 46);

  // Pixel Angler on pier
  const ax = 92;
  const ay = 114;
  // Hat & head
  ctx.fillStyle = "#facc15";
  ctx.fillRect(ax - 8, ay - 6, 18, 5);
  ctx.fillRect(ax - 5, ay - 11, 12, 5);
  ctx.fillStyle = "#fde68a";
  ctx.fillRect(ax - 5, ay - 1, 12, 9);
  // Vest & boots
  ctx.fillStyle = "#ef4444";
  ctx.fillRect(ax - 6, ay + 8, 14, 16);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(ax - 5, ay + 24, 12, 10);

  // Rod tip
  const rodTipX = sim.castPhase === "reeling" || sim.castPhase === "bite" ? 156 : 148;
  const rodTipY = sim.castPhase === "reeling" ? 104 : 96;
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ax + 6, ay + 14);
  ctx.lineTo(rodTipX, rodTipY);
  ctx.stroke();

  // Bobber & fishing line
  const bobX = 292;
  const baseBobY = 186;
  const bobY =
    sim.castPhase === "waiting"
      ? baseBobY + Math.round(Math.sin(sim.elapsed * 4) * 2)
      : sim.castPhase === "bite"
        ? baseBobY + 6 + Math.round(Math.sin(sim.elapsed * 28) * 3)
        : sim.castPhase === "reeling"
          ? baseBobY + Math.round(Math.sin(sim.elapsed * 18) * 4)
          : baseBobY;

  if (sim.castPhase !== "idle") {
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rodTipX, rodTipY);
    ctx.lineTo(bobX, bobY);
    ctx.stroke();

    // Water rings around bobber
    const ripple = (sim.elapsed * 18) % 24;
    ctx.strokeStyle =
      sim.castPhase === "bite" ? "rgba(250, 204, 21, 0.85)" : "rgba(186, 230, 253, 0.5)";
    ctx.lineWidth = 2;
    ctx.strokeRect(
      Math.round(bobX - 8 - ripple * 0.6),
      Math.round(bobY + 2),
      Math.round(16 + ripple * 1.2),
      6,
    );

    // Bobber body
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(bobX - 5, bobY - 6, 10, 6);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(bobX - 5, bobY, 10, 5);
  }

  // Bite alert graphic above bobber
  if (sim.castPhase === "bite") {
    const pulse = Math.floor(sim.elapsed * 14) % 2 === 0;
    ctx.fillStyle = pulse ? "#facc15" : "#ef4444";
    ctx.fillRect(bobX - 18, bobY - 42, 36, 24);
    ctx.fillStyle = "#0f172a";
    ctx.font = '12px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.fillText("!", bobX, bobY - 24);
  }

  // Fish shadow swimming under water during reeling
  if (sim.castPhase === "reeling" && sim.tension) {
    const fx = Math.round(bobX + (sim.tension.cursor - 50) * 1.1);
    const fy = baseBobY + 22;
    ctx.fillStyle = sim.tension.species.color;
    ctx.fillRect(fx - 14, fy - 5, 28, 10);
    ctx.fillStyle = sim.tension.species.finColor;
    ctx.fillRect(fx - 20, fy - 7, 7, 14);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(fx + 6, fy - 2, 3, 3);
  }

  // Splash particles
  for (const p of sim.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), 4, 4);
  }

  // Caught fish popup banner in canvas
  if (sim.caughtPopup && sim.caughtPopup.timer > 0) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.fillRect(110, 24, CANVAS_W - 220, 32);
    ctx.strokeStyle = sim.caughtPopup.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(110, 24, CANVAS_W - 220, 32);
    ctx.fillStyle = sim.caughtPopup.color;
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.fillText(sim.caughtPopup.name.toUpperCase(), CANVAS_W / 2, 45);
  }
}

export function FishingFrenzyGame({
  save,
  perks,
  audio,
  onReward,
  updateSave,
  spendGold,
}: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rewardedRef = useRef(false);
  const saveRef = useRef(save);
  const gearRef = useRef(save.fishingGear);
  const purchasingGearRef = useRef(false);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    gearRef.current = save.fishingGear;
    purchasingGearRef.current = false;
  }, [save.fishingGear]);

  const simRef = useRef<SimState>({
    roundPhase: "ready",
    castPhase: "idle",
    timeLeft: ROUND_SECONDS,
    roundScore: 0,
    catchesThisRound: 0,
    waitTimer: 0,
    biteTimer: 0,
    elapsed: 0,
    tension: null,
    particles: [],
    caughtPopup: null,
  });

  const [hud, setHud] = useState<FishingHud>({
    roundPhase: "ready",
    castPhase: "idle",
    timeLeft: ROUND_SECONDS,
    roundScore: 0,
    catchesThisRound: 0,
    cursor: 50,
    sweetStart: 35,
    sweetWidth: 30,
    hookedSpecies: null,
    lastCatch: null,
    statusMessage: "Upgrade gear with Hero Gold or start a 60s fishing round!",
  });

  const syncHudFromSim = useCallback(
    (s: SimState, statusMessage?: string, lastCatch?: FishingHud["lastCatch"]) => {
      setHud((prev) => ({
        roundPhase: s.roundPhase,
        castPhase: s.castPhase,
        timeLeft: Math.ceil(Math.max(0, s.timeLeft)),
        roundScore: s.roundScore,
        catchesThisRound: s.catchesThisRound,
        cursor: s.tension ? s.tension.cursor : 50,
        sweetStart: s.tension ? s.tension.sweetStart : 35,
        sweetWidth: s.tension ? s.tension.sweetWidth : 30,
        hookedSpecies: s.tension ? s.tension.species : null,
        lastCatch: lastCatch !== undefined ? lastCatch : prev.lastCatch,
        statusMessage: statusMessage ?? prev.statusMessage,
      }));
    },
    [],
  );

  const finishRound = useCallback(
    (s: SimState) => {
      if (rewardedRef.current) return;
      rewardedRef.current = true;
      s.roundPhase = "ended";
      s.castPhase = "idle";
      s.tension = null;
      const cleared = s.roundScore >= CLEAR_SCORE;
      const xp = s.roundScore > 0 ? Math.min(85, 10 + Math.floor(s.roundScore / 12)) : 0;
      const gold =
        s.roundScore > 0
          ? Math.min(50, 4 + Math.floor(s.roundScore / 28) + (cleared ? 14 + perks.bonusHp * 2 : 0))
          : 0;

      if (cleared) {
        audio.play("success");
      } else {
        audio.play("click");
      }

      syncHudFromSim(
        s,
        cleared
          ? `FRENZY CLEARED! ${s.roundScore} pts • +${xp} XP & +${gold} Gold`
          : `TIME UP! Scored ${s.roundScore} pts (Reach ${CLEAR_SCORE} to clear)`,
      );

      onReward({
        gameId: "fishing",
        score: s.roundScore,
        xp,
        gold,
        cleared,
      });
    },
    [audio, onReward, perks.bonusHp, syncHudFromSim],
  );

  const startRound = useCallback(() => {
    rewardedRef.current = false;
    const s = simRef.current;
    s.roundPhase = "playing";
    s.castPhase = "idle";
    s.timeLeft = ROUND_SECONDS;
    s.roundScore = 0;
    s.catchesThisRound = 0;
    s.waitTimer = 0;
    s.biteTimer = 0;
    s.tension = null;
    s.particles = [];
    s.caughtPopup = null;
    audio.play("click");
    syncHudFromSim(s, "Cast your line into the lake! [SPACE / CLICK]", null);
  }, [audio, syncHudFromSim]);

  const castLine = useCallback(() => {
    const s = simRef.current;
    if (s.roundPhase !== "playing" || s.castPhase !== "idle") return;
    const lureLevel = saveRef.current.fishingGear.lureLevel;
    const minWait = Math.max(0.55, 1.55 - (lureLevel - 1) * 0.22);
    s.castPhase = "waiting";
    s.waitTimer = minWait + Math.random() * 1.1;
    audio.play("splash");
    spawnSplash(s.particles, 292, 186, "#bae6fd", 8);
    syncHudFromSim(s, "Line cast! Wait for a bite...");
  }, [audio, syncHudFromSim]);

  const hookBite = useCallback(() => {
    const s = simRef.current;
    if (s.roundPhase !== "playing" || s.castPhase !== "bite") return;
    const { rodLevel, lureLevel } = saveRef.current.fishingGear;
    const species = rollSpecies(lureLevel);
    const sweetWidth = Math.max(
      15,
      Math.min(46, 26 + (rodLevel - 1) * 4 - species.widthPenalty),
    );
    const sweetStart = Math.round(14 + Math.random() * (72 - sweetWidth));
    const speed = Math.max(64, species.speed - (rodLevel - 1) * 6);

    s.castPhase = "reeling";
    s.tension = {
      species,
      cursor: Math.random() > 0.5 ? 10 : 90,
      dir: 1,
      speed,
      sweetStart,
      sweetWidth,
    };
    audio.play("splash");
    spawnSplash(s.particles, 292, 186, species.color, 10);
    syncHudFromSim(
      s,
      `HOOKED ${species.name.toUpperCase()}! Press REEL inside the green zone!`,
    );
  }, [audio, syncHudFromSim]);

  const attemptReel = useCallback(() => {
    const s = simRef.current;
    if (s.roundPhase !== "playing" || s.castPhase !== "reeling" || !s.tension) return;

    const { cursor, sweetStart, sweetWidth, species } = s.tension;
    const sweetEnd = sweetStart + sweetWidth;

    if (cursor >= sweetStart && cursor <= sweetEnd) {
      const center = sweetStart + sweetWidth / 2;
      const isPerfect = Math.abs(cursor - center) <= sweetWidth * 0.22;
      const rodBonus = (saveRef.current.fishingGear.rodLevel - 1) * 8;
      const earned =
        species.basePoints +
        rodBonus +
        (isPerfect ? Math.round(species.basePoints * 0.25) : 0);

      s.roundScore += earned;
      s.catchesThisRound += 1;
      s.castPhase = "idle";
      s.tension = null;
      s.caughtPopup = {
        name: `${species.name} +${earned}`,
        color: species.color,
        timer: 1.4,
      };
      audio.play("catch");
      spawnSplash(s.particles, 292, 182, "#facc15", 14);

      updateSave((prev) => ({
        ...prev,
        fish: {
          ...prev.fish,
          [species.id]: (prev.fish[species.id] ?? 0) + 1,
        },
      }));

      syncHudFromSim(
        s,
        `${isPerfect ? "PERFECT REEL! " : "CAUGHT! "}${species.name} (+${earned} pts)`,
        { species, points: earned, perfect: isPerfect },
      );
    } else {
      s.castPhase = "idle";
      s.tension = null;
      audio.play("error");
      syncHudFromSim(s, `${species.name} snapped the line! Cast again!`);
    }
  }, [audio, syncHudFromSim, updateSave]);

  const handlePrimaryAction = useCallback(() => {
    const s = simRef.current;
    if (s.roundPhase === "ready" || s.roundPhase === "ended") {
      startRound();
      return;
    }
    if (s.castPhase === "idle") castLine();
    else if (s.castPhase === "bite") hookBite();
    else if (s.castPhase === "reeling") attemptReel();
  }, [attemptReel, castLine, hookBite, startRound]);

  useGameKeys(
    (event) => {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        handlePrimaryAction();
      }
    },
    true,
  );

  useEffect(() => {
    let rafId = 0;
    let lastTime = 0;
    let hudTimer = 0;

    const step = (now: number) => {
      if (lastTime === 0) lastTime = now;
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const s = simRef.current;
      s.elapsed += dt;

      if (s.caughtPopup) {
        s.caughtPopup.timer -= dt;
        if (s.caughtPopup.timer <= 0) s.caughtPopup = null;
      }

      for (let i = s.particles.length - 1; i >= 0; i -= 1) {
        const p = s.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 180 * dt;
        p.life -= dt;
        if (p.life <= 0) s.particles.splice(i, 1);
      }

      if (s.roundPhase === "playing") {
        s.timeLeft = Math.max(0, s.timeLeft - dt);
        if (s.timeLeft <= 0) {
          finishRound(s);
        } else {
          if (s.castPhase === "waiting") {
            s.waitTimer -= dt;
            if (s.waitTimer <= 0) {
              s.castPhase = "bite";
              s.biteTimer = 2.4;
              audio.play("beat");
              spawnSplash(s.particles, 292, 186, "#facc15", 8);
              syncHudFromSim(s, "BITE ALERT! Strike NOW with SPACE or HOOK!");
            }
          } else if (s.castPhase === "bite") {
            s.biteTimer -= dt;
            if (s.biteTimer <= 0) {
              s.castPhase = "idle";
              audio.play("error");
              syncHudFromSim(s, "Too slow — the fish swam off! Cast again.");
            }
          } else if (s.castPhase === "reeling" && s.tension) {
            const t = s.tension;
            t.cursor += t.dir * t.speed * dt;
            if (t.cursor >= 100) {
              t.cursor = 100;
              t.dir = -1;
            } else if (t.cursor <= 0) {
              t.cursor = 0;
              t.dir = 1;
            }
            syncHudFromSim(s);
          }

          hudTimer += dt;
          if (hudTimer >= 0.25 && s.castPhase !== "reeling") {
            hudTimer = 0;
            syncHudFromSim(s);
          }
        }
      }

      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) drawLakeScene(ctx, s);

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [audio, finishRound, syncHudFromSim]);

  const rodLevel = save.fishingGear.rodLevel;
  const lureLevel = save.fishingGear.lureLevel;
  const rodUpgradeCost = rodLevel < MAX_GEAR_LEVEL ? rodLevel * 20 : null;
  const lureUpgradeCost = lureLevel < MAX_GEAR_LEVEL ? lureLevel * 25 : null;
  const shopOpen = hud.roundPhase !== "playing";

  const buyGearUpgrade = useCallback(
    (kind: "rod" | "lure") => {
      if (simRef.current.roundPhase === "playing" || purchasingGearRef.current) return;
      const currentLevel =
        kind === "rod" ? gearRef.current.rodLevel : gearRef.current.lureLevel;
      if (currentLevel >= MAX_GEAR_LEVEL) return;

      const cost = currentLevel * (kind === "rod" ? 20 : 25);
      purchasingGearRef.current = true;
      if (!spendGold(cost)) {
        purchasingGearRef.current = false;
        audio.play("error");
        return;
      }

      const nextLevel = Math.min(MAX_GEAR_LEVEL, currentLevel + 1);
      gearRef.current =
        kind === "rod"
          ? { ...gearRef.current, rodLevel: nextLevel }
          : { ...gearRef.current, lureLevel: nextLevel };
      audio.play("coin");
      updateSave((prev) => ({
        ...prev,
        fishingGear: {
          ...prev.fishingGear,
          ...(kind === "rod"
            ? { rodLevel: Math.min(MAX_GEAR_LEVEL, prev.fishingGear.rodLevel + 1) }
            : { lureLevel: Math.min(MAX_GEAR_LEVEL, prev.fishingGear.lureLevel + 1) }),
        },
      }));
    },
    [audio, spendGold, updateSave],
  );

  const buyRodUpgrade = () => buyGearUpgrade("rod");

  const buyLureUpgrade = () => buyGearUpgrade("lure");

  const totalFishCaught = Object.values(save.fish).reduce((sum, count) => sum + count, 0);
  const speciesDiscovered = Object.keys(save.fish).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 border-4 border-foreground/30 bg-background/90 p-3 sm:grid-cols-2 sm:items-center">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-heading text-xs">
            <span className="flex items-center gap-1.5 text-secondary">
              <Timer className="size-3.5" /> TIME: {hud.timeLeft}s
            </span>
            <span className="text-accent">
              ROUND: {hud.roundScore}/{CLEAR_SCORE}
            </span>
          </div>
          <Progress
            value={hud.timeLeft}
            max={ROUND_SECONDS}
            variant="retro"
            className="h-4"
            progressBg="bg-secondary"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <Badge className="gap-1 bg-amber-500/20 border-amber-400 text-amber-300 text-[10px]">
            <Coins className="size-3" /> HERO GOLD: {save.hero.gold}
          </Badge>
          <Badge className="gap-1 bg-primary/20 border-primary text-primary text-[10px]">
            <Fish className="size-3" /> CAUGHT: {hud.catchesThisRound}
          </Badge>
          {hud.roundScore >= CLEAR_SCORE && (
            <Badge className="gap-1 bg-accent text-accent-foreground border-accent text-[10px]">
              <CheckCircle2 className="size-3" /> CLEARED
            </Badge>
          )}
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[600px]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onClick={handlePrimaryAction}
          aria-label="Fishing Frenzy pixel lake canvas"
          className="pixelated block w-full aspect-[24/13] cursor-pointer border-4 border-foreground bg-[#0f172a] select-none"
        />

        {hud.roundPhase === "ready" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/85 p-5 text-center">
            <p className="font-heading text-base text-secondary sm:text-lg">
              FISHING FRENZY
            </p>
            <p className="max-w-md font-body text-lg text-foreground/90">
              Cast, watch for the <span className="text-amber-300">! BITE !</span>, and
              reel inside the green sweet spot! Score {CLEAR_SCORE}+ in 60s to clear.
            </p>
            <Button type="button" onClick={startRound}>
              <Play className="size-4" /> START 60s ROUND
            </Button>
          </div>
        )}

        {hud.roundPhase === "ended" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/88 p-5 text-center">
            {hud.roundScore >= CLEAR_SCORE ? (
              <Trophy className="size-10 text-accent" />
            ) : (
              <Fish className="size-10 text-secondary" />
            )}
            <p
              className={
                hud.roundScore >= CLEAR_SCORE
                  ? "font-heading text-base text-accent sm:text-lg"
                  : "font-heading text-base text-secondary sm:text-lg"
              }
            >
              {hud.roundScore >= CLEAR_SCORE ? "MASTER ANGLER!" : "ROUND COMPLETE"}
            </p>
            <p className="font-body text-xl text-foreground">
              Round Score: {hud.roundScore} • Fish Caught: {hud.catchesThisRound}
            </p>
            <Button type="button" onClick={startRound}>
              <RotateCcw className="size-4" /> FISH AGAIN
            </Button>
          </div>
        )}
      </div>

      {/* Tension Bar Minigame Panel */}
      <div className="space-y-3 border-4 border-foreground/40 bg-card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-body text-lg text-foreground">{hud.statusMessage}</span>
          {hud.hookedSpecies && (
            <Badge className={`text-[10px] ${RARITY_BADGE[hud.hookedSpecies.rarity]}`}>
              {hud.hookedSpecies.rarity.toUpperCase()}: {hud.hookedSpecies.name}
            </Badge>
          )}
        </div>

        {hud.castPhase === "reeling" && (
          <div className="space-y-2">
            <div
              aria-label="Tension timing bar"
              className="relative h-9 w-full overflow-hidden border-4 border-foreground bg-slate-900"
            >
              <div
                className="absolute inset-y-0 border-x-2 border-lime-300 bg-lime-500/45"
                style={{
                  left: `${hud.sweetStart}%`,
                  width: `${hud.sweetWidth}%`,
                }}
              />
              <div
                className="absolute inset-y-0 bg-amber-300/60"
                style={{
                  left: `${hud.sweetStart + hud.sweetWidth * 0.28}%`,
                  width: `${hud.sweetWidth * 0.44}%`,
                }}
              />
              <div
                className="absolute inset-y-0 w-2 -translate-x-1/2 bg-white shadow-[0_0_8px_#fff]"
                style={{ left: `${hud.cursor}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          {hud.roundPhase === "playing" && (
            <Button
              type="button"
              onClick={handlePrimaryAction}
              disabled={hud.castPhase === "waiting"}
              variant={
                hud.castPhase === "bite"
                  ? "default"
                  : hud.castPhase === "reeling"
                    ? "secondary"
                    : "default"
              }
              className="min-h-12 flex-1 sm:flex-none sm:px-8"
            >
              {hud.castPhase === "idle" && (
                <>
                  <Anchor className="size-4" /> CAST LINE (SPACE)
                </>
              )}
              {hud.castPhase === "waiting" && "WAITING FOR BITE..."}
              {hud.castPhase === "bite" && (
                <>
                  <Zap className="size-4" /> HOOK FISH NOW!
                </>
              )}
              {hud.castPhase === "reeling" && (
                <>
                  <Sparkles className="size-4" /> REEL IN! (SPACE)
                </>
              )}
            </Button>
          )}

          {hud.lastCatch && (
            <div className="flex items-center gap-2 font-body text-lg">
              <span className="text-muted-foreground">Last Catch:</span>
              <Badge className={`text-[10px] ${RARITY_BADGE[hud.lastCatch.species.rarity]}`}>
                {hud.lastCatch.species.name} (+{hud.lastCatch.points})
              </Badge>
            </div>
          )}
        </div>
      </div>

      {/* Between-Rounds Tackle Shop & Species Codex */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-3 border-4 border-foreground/30 bg-background/80 p-3">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-xs text-amber-300">TACKLE SHOP (HERO GOLD)</h3>
            <span className="font-body text-base text-muted-foreground">
              {shopOpen ? "Ready to upgrade" : "Finish round to shop"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="flex flex-col justify-between gap-2 border-2 border-foreground/20 bg-card p-2.5">
              <div>
                <p className="font-heading text-[11px] text-secondary">
                  ROD LV.{rodLevel}/{MAX_GEAR_LEVEL}
                </p>
                <p className="font-body text-base text-muted-foreground">
                  Wider sweet spot &amp; +8 pts/lvl
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!shopOpen || rodUpgradeCost === null || save.hero.gold < rodUpgradeCost}
                onClick={buyRodUpgrade}
              >
                {rodUpgradeCost === null ? "MAX LEVEL" : `UPGRADE (${rodUpgradeCost}g)`}
              </Button>
            </div>

            <div className="flex flex-col justify-between gap-2 border-2 border-foreground/20 bg-card p-2.5">
              <div>
                <p className="font-heading text-[11px] text-accent">
                  LURE LV.{lureLevel}/{MAX_GEAR_LEVEL}
                </p>
                <p className="font-body text-base text-muted-foreground">
                  Faster bites &amp; rare odds
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!shopOpen || lureUpgradeCost === null || save.hero.gold < lureUpgradeCost}
                onClick={buyLureUpgrade}
              >
                {lureUpgradeCost === null ? "MAX LEVEL" : `UPGRADE (${lureUpgradeCost}g)`}
              </Button>
            </div>
          </div>
        </div>

        <div className="space-y-2 border-4 border-foreground/30 bg-background/80 p-3">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-xs text-secondary">
              FISH CODEX ({speciesDiscovered}/8)
            </h3>
            <span className="font-body text-base text-muted-foreground">
              Total Caught: {totalFishCaught}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {SPECIES_LIST.map((sp) => {
              const count = save.fish[sp.id] ?? 0;
              return (
                <div
                  key={sp.id}
                  className={`border-2 p-1.5 text-center ${
                    count > 0
                      ? "border-foreground/30 bg-card"
                      : "border-foreground/10 bg-background/40 opacity-50"
                  }`}
                >
                  <p className="truncate font-heading text-[9px]" style={{ color: sp.color }}>
                    {sp.name}
                  </p>
                  <p className="font-body text-sm text-muted-foreground">
                    {sp.rarity} • ×{count}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default FishingFrenzyGame;
