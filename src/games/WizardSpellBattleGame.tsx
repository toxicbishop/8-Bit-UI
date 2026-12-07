import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Flame,
  Heart,
  Play,
  RotateCcw,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Trophy,
  Wand2,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import { HealthBar } from "@/components/ui/8bit/health-bar";
import { ManaBar } from "@/components/ui/8bit/mana-bar";
import { Progress } from "@/components/ui/8bit/progress";
import type { GameProps } from "@/lib/arcadeTypes";
import { useGameKeys } from "@/lib/useGameKeys";

const CANVAS_W = 360;
const CANVAS_H = 168;
const MAX_MANA = 100;
const MANA_REGEN_PER_SEC = 7.5;

type Phase = "ready" | "playing" | "paused" | "won" | "lost";
type SpellId = "firebolt" | "frost_nova" | "arcane_shield" | "meteor" | "wand";

interface SpellDef {
  id: Exclude<SpellId, "wand">;
  keyLabel: string;
  name: string;
  manaCost: number;
  cooldown: number;
  color: string;
  summary: string;
}

const SPELLS: readonly SpellDef[] = [
  {
    id: "firebolt",
    keyLabel: "1",
    name: "Firebolt",
    manaCost: 12,
    cooldown: 1.2,
    color: "#f97316",
    summary: "18 DMG (24 vs Chilled)",
  },
  {
    id: "frost_nova",
    keyLabel: "2",
    name: "Frost Nova",
    manaCost: 22,
    cooldown: 4.5,
    color: "#38bdf8",
    summary: "14 DMG • Interrupt & Slow",
  },
  {
    id: "arcane_shield",
    keyLabel: "3",
    name: "Arcane Shield",
    manaCost: 16,
    cooldown: 3.2,
    color: "#a78bfa",
    summary: "+22 Block • Reflect 5",
  },
  {
    id: "meteor",
    keyLabel: "4",
    name: "Meteor",
    manaCost: 38,
    cooldown: 6.5,
    color: "#ef4444",
    summary: "42 DMG & +8 HP Heal",
  },
];

interface EnemySpellSpec {
  name: string;
  damage: number;
  castTime: number;
  heavy: boolean;
}

interface WizardFoeDef {
  id: string;
  stage: number;
  name: string;
  title: string;
  maxHp: number;
  color: string;
  accent: string;
  isBoss: boolean;
  quickCast: EnemySpellSpec;
  heavyCast: EnemySpellSpec;
}

const FOES: readonly WizardFoeDef[] = [
  {
    id: "goblin_hexer",
    stage: 1,
    name: "Goblin Hexer",
    title: "Foe 1/4 • Bog Enchanter",
    maxHp: 75,
    color: "#4ade80",
    accent: "#bef264",
    isBoss: false,
    quickCast: { name: "Spark Hex", damage: 8, castTime: 2.2, heavy: false },
    heavyCast: { name: "Cinder Burst", damage: 16, castTime: 3.1, heavy: true },
  },
  {
    id: "bone_pyromancer",
    stage: 2,
    name: "Bone Pyromancer",
    title: "Foe 2/4 • Crypt Flameweaver",
    maxHp: 110,
    color: "#fb923c",
    accent: "#fef08a",
    isBoss: false,
    quickCast: { name: "Flame Lash", damage: 10, castTime: 2.1, heavy: false },
    heavyCast: { name: "Hellfire Nova", damage: 22, castTime: 3.0, heavy: true },
  },
  {
    id: "void_warlock",
    stage: 3,
    name: "Void Warlock",
    title: "Foe 3/4 • Rift Summoner",
    maxHp: 145,
    color: "#a855f7",
    accent: "#e879f9",
    isBoss: false,
    quickCast: { name: "Shadow Bolt", damage: 12, castTime: 2.0, heavy: false },
    heavyCast: { name: "Abyssal Doom", damage: 26, castTime: 2.9, heavy: true },
  },
  {
    id: "dread_lich",
    stage: 4,
    name: "Dread Lich",
    title: "Foe 4/4 • FINAL BOSS",
    maxHp: 195,
    color: "#e2e8f0",
    accent: "#ef4444",
    isBoss: true,
    quickCast: { name: "Soul Lance", damage: 14, castTime: 1.9, heavy: false },
    heavyCast: { name: "Death Ray", damage: 32, castTime: 2.8, heavy: true },
  },
];

interface SpellProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  kind: "bolt" | "meteor" | "enemy_bolt";
}

interface SpellParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

interface WizardState {
  phase: Phase;
  foeIndex: number;
  hp: number;
  maxHp: number;
  mana: number;
  block: number;
  blockTimer: number;
  enemyHp: number;
  enemyMaxHp: number;
  enemyCastProgress: number;
  enemyCastSpec: EnemySpellSpec;
  enemyCastCounter: number;
  enemySlowTimer: number;
  enemyStunTimer: number;
  cooldowns: Record<SpellId, number>;
  score: number;
  heroHitFlash: number;
  enemyHitFlash: number;
  projectiles: SpellProjectile[];
  particles: SpellParticle[];
  bannerText: string;
  elapsed: number;
}

interface WizardHud {
  phase: Phase;
  foeIndex: number;
  hp: number;
  maxHp: number;
  mana: number;
  block: number;
  enemyHp: number;
  enemyMaxHp: number;
  enemyCastProgress: number;
  enemyCastSpec: EnemySpellSpec;
  enemySlowed: boolean;
  enemyStunned: boolean;
  cooldowns: Record<SpellId, number>;
  score: number;
  bannerText: string;
}

function spawnParticles(
  list: SpellParticle[],
  x: number,
  y: number,
  color: string,
  count: number,
) {
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const spd = 40 + Math.random() * 90;
    list.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      life: 0.32 + Math.random() * 0.2,
      color,
    });
  }
}

function createWizardState(
  maxHp: number,
  startingBlock: number,
  phase: Phase,
): WizardState {
  const firstFoe = FOES[0];
  return {
    phase,
    foeIndex: 0,
    hp: maxHp,
    maxHp,
    mana: MAX_MANA,
    block: startingBlock,
    blockTimer: startingBlock > 0 ? 8 : 0,
    enemyHp: firstFoe.maxHp,
    enemyMaxHp: firstFoe.maxHp,
    enemyCastProgress: 0,
    enemyCastSpec: firstFoe.quickCast,
    enemyCastCounter: 0,
    enemySlowTimer: 0,
    enemyStunTimer: 0,
    cooldowns: {
      firebolt: 0,
      frost_nova: 0,
      arcane_shield: 0,
      meteor: 0,
      wand: 0,
    },
    score: 0,
    heroHitFlash: 0,
    enemyHitFlash: 0,
    projectiles: [],
    particles: [],
    bannerText: "Read the enemy cast bar — Interrupt or Shield heavy strikes!",
    elapsed: 0,
  };
}

function snapshotHud(s: WizardState): WizardHud {
  return {
    phase: s.phase,
    foeIndex: s.foeIndex,
    hp: Math.ceil(s.hp),
    maxHp: s.maxHp,
    mana: Math.floor(s.mana),
    block: Math.ceil(s.block),
    enemyHp: Math.ceil(s.enemyHp),
    enemyMaxHp: s.enemyMaxHp,
    enemyCastProgress: s.enemyCastProgress,
    enemyCastSpec: s.enemyCastSpec,
    enemySlowed: s.enemySlowTimer > 0,
    enemyStunned: s.enemyStunTimer > 0,
    cooldowns: { ...s.cooldowns },
    score: s.score,
    bannerText: s.bannerText,
  };
}

function drawWizardDuel(ctx: CanvasRenderingContext2D, s: WizardState) {
  ctx.imageSmoothingEnabled = false;
  const foe = FOES[s.foeIndex] ?? FOES[0];

  // Arcane tower chamber backdrop
  ctx.fillStyle = foe.isBoss ? "#160a1e" : "#0b1120";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Stone runes & floor
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, 126, CANVAS_W, 42);
  ctx.fillStyle = foe.isBoss ? "#991b1b" : "#334155";
  ctx.fillRect(0, 126, CANVAS_W, 3);

  // Wizard sprite (left)
  const wx = 66;
  const wy = 104 + Math.round(Math.sin(s.elapsed * 3) * 2);
  ctx.fillStyle = s.heroHitFlash > 0 ? "#ef4444" : "#3b82f6";
  ctx.fillRect(wx - 12, wy - 12, 24, 34);
  ctx.fillStyle = "#fde68a";
  ctx.fillRect(wx - 8, wy - 22, 16, 12);
  // Wizard hat
  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(wx - 14, wy - 26, 28, 6);
  ctx.fillRect(wx - 8, wy - 36, 16, 10);
  ctx.fillStyle = "#facc15";
  ctx.fillRect(wx - 12, wy - 24, 24, 2);
  // Staff
  ctx.fillStyle = "#92400e";
  ctx.fillRect(wx + 16, wy - 20, 4, 42);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(wx + 14, wy - 28, 8, 8);

  // Arcane Shield aura
  if (s.block > 0) {
    ctx.strokeStyle = "rgba(167, 139, 250, 0.85)";
    ctx.lineWidth = 3;
    ctx.strokeRect(wx - 22, wy - 40, 48, 66);
  }

  // Foe sprite (right)
  const fx = 286;
  const fy = 100 + Math.round(Math.sin(s.elapsed * 3.6 + 1) * (foe.isBoss ? 4 : 2));
  const fColor =
    s.enemyHitFlash > 0
      ? "#ffffff"
      : s.enemySlowTimer > 0
        ? "#67e8f9"
        : foe.color;
  const fSize = foe.isBoss ? 28 : 22;
  ctx.fillStyle = fColor;
  ctx.fillRect(fx - fSize / 2, fy - 14, fSize, 38);
  ctx.fillStyle = foe.accent;
  if (foe.isBoss) {
    // Lich crown & skull aura
    ctx.fillRect(fx - 16, fy - 24, 32, 8);
    ctx.fillRect(fx - 18, fy - 32, 6, 8);
    ctx.fillRect(fx - 3, fy - 34, 6, 10);
    ctx.fillRect(fx + 12, fy - 32, 6, 8);
  } else {
    ctx.fillRect(fx - 10, fy - 22, 20, 8);
  }
  // Glowing eyes
  ctx.fillStyle = foe.isBoss ? "#ef4444" : "#fde047";
  ctx.fillRect(fx - 7, fy - 6, 5, 5);
  ctx.fillRect(fx + 2, fy - 6, 5, 5);

  // Heavy cast telegraph halo
  if (s.enemyCastSpec.heavy && s.enemyCastProgress > 0.35 && s.enemyStunTimer <= 0) {
    ctx.strokeStyle =
      Math.floor(s.elapsed * 12) % 2 === 0 ? "#ef4444" : "#facc15";
    ctx.lineWidth = 3;
    ctx.strokeRect(fx - 26, fy - 36, 52, 64);
  }

  // Projectiles
  for (const p of s.projectiles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(
      Math.round(p.x - p.size / 2),
      Math.round(p.y - p.size / 2),
      p.size,
      p.size,
    );
  }

  // Particles
  for (const pt of s.particles) {
    ctx.fillStyle = pt.color;
    ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 4, 4);
  }
}

export function WizardSpellBattleGame({
  save,
  perks,
  audio,
  onReward,
}: GameProps) {
  const maxHp = 80 + perks.bonusHp * 10;
  const startingBlock = perks.startingBlock * 4;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rewardedRef = useRef(false);
  const stateRef = useRef<WizardState>(
    createWizardState(maxHp, startingBlock, "ready"),
  );
  const [hud, setHud] = useState<WizardHud>(() =>
    snapshotHud(createWizardState(maxHp, startingBlock, "ready")),
  );

  const syncHud = useCallback((s: WizardState) => {
    setHud(snapshotHud(s));
  }, []);

  const finishRun = useCallback(
    (won: boolean, s: WizardState) => {
      s.phase = won ? "won" : "lost";
      syncHud(s);

      if (rewardedRef.current) return;
      rewardedRef.current = true;

      const foesCleared = won ? FOES.length : s.foeIndex;
      const finalScore = s.score + (won ? Math.ceil(s.hp) * 4 : 0);
      s.score = finalScore;
      syncHud(s);

      const xp = won ? 65 + Math.floor(s.hp / 4) : Math.min(35, 5 + foesCleared * 8);
      const gold = won ? 36 + perks.bonusHp * 2 : Math.min(18, foesCleared * 4);

      audio.play(won ? "success" : "error");
      onReward({
        gameId: "wizard",
        score: finalScore,
        xp,
        gold,
        cleared: won,
      });
    },
    [audio, onReward, perks.bonusHp, syncHud],
  );

  const restartGame = useCallback(
    (autoPlay = true) => {
      rewardedRef.current = false;
      const freshMaxHp = 80 + perks.bonusHp * 10;
      const freshBlock = perks.startingBlock * 4;
      const fresh = createWizardState(
        freshMaxHp,
        freshBlock,
        autoPlay ? "playing" : "ready",
      );
      stateRef.current = fresh;
      syncHud(fresh);
      audio.play("click");
    },
    [audio, perks.bonusHp, perks.startingBlock, syncHud],
  );

  const damageEnemy = useCallback(
    (s: WizardState, amount: number, color: string) => {
      s.enemyHp = Math.max(0, s.enemyHp - amount);
      s.enemyHitFlash = 0.22;
      s.score += amount * 3;
      spawnParticles(s.particles, 286, 98, color, 8);

      if (s.enemyHp <= 0) {
        const defeated = FOES[s.foeIndex];
        s.score += defeated.isBoss ? 350 : 120;
        audio.play("explosion");

        if (s.foeIndex + 1 >= FOES.length) {
          s.bannerText = "DREAD LICH VANQUISHED! VICTORY!";
          finishRun(true, s);
          return;
        }

        // Advance to next foe with partial sustain
        s.foeIndex += 1;
        const nextFoe = FOES[s.foeIndex];
        s.enemyHp = nextFoe.maxHp;
        s.enemyMaxHp = nextFoe.maxHp;
        s.enemyCastProgress = 0;
        s.enemyCastCounter = 0;
        s.enemyCastSpec = nextFoe.quickCast;
        s.enemySlowTimer = 0;
        s.enemyStunTimer = 0;
        s.hp = Math.min(s.maxHp, s.hp + 20);
        s.mana = Math.min(MAX_MANA, s.mana + 35);
        s.block = Math.max(s.block, perks.startingBlock * 4);
        s.blockTimer = s.block > 0 ? 6 : 0;
        s.bannerText = `${defeated.name} defeated (+20 HP)! ${nextFoe.name} enters!`;
        audio.play("levelup");
      }
    },
    [audio, finishRun, perks.startingBlock],
  );

  const castSpell = useCallback(
    (spellId: SpellId) => {
      const s = stateRef.current;
      if (s.phase === "ready") {
        s.phase = "playing";
      }
      if (s.phase !== "playing") return;

      if (s.cooldowns[spellId] > 0) {
        audio.play("error");
        return;
      }

      if (spellId === "wand") {
        s.cooldowns.wand = 0.65;
        s.mana = Math.min(MAX_MANA, s.mana + 10);
        s.projectiles.push({
          x: 86,
          y: 96,
          vx: 420,
          vy: 0,
          color: "#93c5fd",
          size: 7,
          kind: "bolt",
        });
        audio.play("shoot");
        s.bannerText = "Wand Spark (+6 DMG, +10 Mana)!";
        damageEnemy(s, 6, "#93c5fd");
        syncHud(s);
        return;
      }

      const def = SPELLS.find((sp) => sp.id === spellId);
      if (!def) return;
      if (s.mana < def.manaCost) {
        audio.play("error");
        s.bannerText = `Need ${def.manaCost} Mana for ${def.name} (Press Space for Wand +10 Mana)!`;
        syncHud(s);
        return;
      }

      s.mana -= def.manaCost;
      s.cooldowns[spellId] = def.cooldown;

      if (spellId === "firebolt") {
        const chilled = s.enemySlowTimer > 0;
        const dmg = chilled ? 24 : 18;
        s.projectiles.push({
          x: 88,
          y: 96,
          vx: 460,
          vy: 0,
          color: "#f97316",
          size: 10,
          kind: "bolt",
        });
        audio.play("spell");
        s.bannerText = chilled
          ? "Thermal Shatter Firebolt! (-24 HP)"
          : "Firebolt blasted foe for 18 DMG!";
        damageEnemy(s, dmg, "#f97316");
      } else if (spellId === "frost_nova") {
        const wasHeavy = s.enemyCastSpec.heavy && s.enemyCastProgress > 0.1;
        s.enemySlowTimer = 4.5;
        if (wasHeavy) {
          s.enemyCastProgress = 0;
          s.enemyStunTimer = 1.4;
          s.bannerText = `INTERRUPTED ${s.enemyCastSpec.name}! Foe stunned & slowed!`;
        } else {
          s.enemyCastProgress = Math.max(0, s.enemyCastProgress - 0.5);
          s.bannerText = "Frost Nova chilled foe (-45% cast speed)!";
        }
        audio.play("splash");
        damageEnemy(s, 14, "#38bdf8");
      } else if (spellId === "arcane_shield") {
        s.block = Math.min(45, s.block + 22);
        s.blockTimer = 5.5;
        spawnParticles(s.particles, 66, 98, "#a78bfa", 10);
        audio.play("boost");
        s.bannerText = `Arcane Shield raised! (${Math.ceil(s.block)} Block active)`;
      } else if (spellId === "meteor") {
        s.hp = Math.min(s.maxHp, s.hp + 8);
        s.projectiles.push({
          x: 180,
          y: 12,
          vx: 260,
          vy: 230,
          color: "#ef4444",
          size: 16,
          kind: "meteor",
        });
        audio.play("explosion");
        s.bannerText = "METEOR IMPACT! 42 DMG & +8 Phoenix HP!";
        damageEnemy(s, 42, "#ef4444");
      }

      syncHud(s);
    },
    [audio, damageEnemy, syncHud],
  );

  useGameKeys(
    (event) => {
      const key = event.key.toLowerCase();
      if (key === "1") {
        event.preventDefault();
        castSpell("firebolt");
      } else if (key === "2") {
        event.preventDefault();
        castSpell("frost_nova");
      } else if (key === "3") {
        event.preventDefault();
        castSpell("arcane_shield");
      } else if (key === "4") {
        event.preventDefault();
        castSpell("meteor");
      } else if (key === " " || key === "enter") {
        event.preventDefault();
        const phase = stateRef.current.phase;
        if (phase === "ready" || phase === "won" || phase === "lost") {
          restartGame(true);
        } else if (phase === "paused") {
          stateRef.current.phase = "playing";
          syncHud(stateRef.current);
        } else {
          castSpell("wand");
        }
      } else if (key === "p") {
        event.preventDefault();
        const s = stateRef.current;
        if (s.phase === "playing") s.phase = "paused";
        else if (s.phase === "paused") s.phase = "playing";
        syncHud(s);
      }
    },
    true,
  );

  // RAF Loop with clamped dt, document.hidden pause, and unmount cleanup
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;

    const onVisibility = () => {
      lastTime = performance.now();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const s = stateRef.current;
      if (!document.hidden && s.phase === "playing") {
        s.elapsed += dt;

        // Mana & cooldowns
        s.mana = Math.min(MAX_MANA, s.mana + MANA_REGEN_PER_SEC * dt);
        for (const key of Object.keys(s.cooldowns) as SpellId[]) {
          if (s.cooldowns[key] > 0) {
            s.cooldowns[key] = Math.max(0, s.cooldowns[key] - dt);
          }
        }

        if (s.blockTimer > 0) {
          s.blockTimer = Math.max(0, s.blockTimer - dt);
          if (s.blockTimer <= 0) s.block = 0;
        }
        if (s.heroHitFlash > 0) s.heroHitFlash = Math.max(0, s.heroHitFlash - dt);
        if (s.enemyHitFlash > 0) s.enemyHitFlash = Math.max(0, s.enemyHitFlash - dt);
        if (s.enemySlowTimer > 0) s.enemySlowTimer = Math.max(0, s.enemySlowTimer - dt);

        // Enemy cast progression
        if (s.enemyStunTimer > 0) {
          s.enemyStunTimer = Math.max(0, s.enemyStunTimer - dt);
        } else {
          const speedMult = s.enemySlowTimer > 0 ? 0.55 : 1;
          s.enemyCastProgress += (dt * speedMult) / s.enemyCastSpec.castTime;

          if (s.enemyCastProgress >= 1) {
            const cast = s.enemyCastSpec;
            s.enemyCastProgress = 0;
            s.enemyCastCounter += 1;

            const foe = FOES[s.foeIndex];
            s.enemyCastSpec =
              s.enemyCastCounter % 2 === 1 ? foe.heavyCast : foe.quickCast;

            s.projectiles.push({
              x: 264,
              y: 96,
              vx: -430,
              vy: 0,
              color: cast.heavy ? "#ef4444" : "#c084fc",
              size: cast.heavy ? 12 : 8,
              kind: "enemy_bolt",
            });

            // Resolve Block & Damage Reduction perks first, then reflect if Wizard survives
            let incoming = cast.damage;
            const absorbed = Math.min(s.block, incoming);
            if (absorbed > 0) {
              s.block -= absorbed;
              incoming -= absorbed;
              audio.play("boost");
            }

            if (incoming > 0) {
              const mitigated = Math.max(1, incoming - perks.damageReduction);
              s.hp = Math.max(0, s.hp - mitigated);
              s.heroHitFlash = 0.25;
              audio.play("hit");
              s.bannerText = `${cast.name} hit for ${mitigated} DMG${
                absorbed > 0 ? ` (${Math.ceil(absorbed)} blocked)` : ""
              }!`;
              if (s.hp <= 0) {
                finishRun(false, s);
              } else if (absorbed > 0) {
                damageEnemy(s, 5, "#a78bfa");
              }
            } else {
              s.bannerText = `BLOCKED ${cast.name} (${Math.ceil(absorbed)} DMG) & reflected 5!`;
              if (absorbed > 0) {
                damageEnemy(s, 5, "#a78bfa");
              }
            }
          }
        }

        // Visual projectiles & particles
        for (let i = s.projectiles.length - 1; i >= 0; i -= 1) {
          const p = s.projectiles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.x < 40 || p.x > 320 || p.y > 140) {
            s.projectiles.splice(i, 1);
          }
        }
        for (let i = s.particles.length - 1; i >= 0; i -= 1) {
          const pt = s.particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt;
          if (pt.life <= 0) s.particles.splice(i, 1);
        }

        hudTimer += dt;
        if (hudTimer >= 0.08) {
          hudTimer = 0;
          syncHud(s);
        }
      }

      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) {
        drawWizardDuel(ctx, stateRef.current);
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [audio, damageEnemy, finishRun, perks.damageReduction, syncHud]);

  const foe = FOES[hud.foeIndex] ?? FOES[0];
  const castPercent = Math.min(100, Math.round(hud.enemyCastProgress * 100));

  return (
    <div className="space-y-4">
      {/* Top Hero & Foe Vitals */}
      <div className="grid grid-cols-1 gap-3 border-4 border-foreground/30 bg-background/90 p-3 sm:grid-cols-2">
        <div className="space-y-2">
          <div className="flex items-center justify-between font-heading text-xs">
            <span className="flex items-center gap-1.5 text-red-400">
              <Heart className="size-3.5" /> WIZARD {hud.hp}/{hud.maxHp}
            </span>
            {hud.block > 0 && (
              <Badge className="gap-1 border-violet-400 bg-violet-500/20 text-[9px] text-violet-300">
                <Shield className="size-3" /> BLK {hud.block}
              </Badge>
            )}
          </div>
          <HealthBar
            value={hud.hp}
            max={hud.maxHp}
            variant="retro"
            className="h-3.5"
            progressBg="bg-red-500"
          />
          <div className="flex items-center justify-between font-heading text-[10px] text-sky-400">
            <span>MANA {hud.mana}/{MAX_MANA}</span>
            <span className="text-primary">SCORE {hud.score}</span>
          </div>
          <ManaBar
            value={hud.mana}
            max={MAX_MANA}
            variant="retro"
            className="h-3.5"
            progressBg="bg-sky-500"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between font-heading text-xs">
            <span style={{ color: foe.color }}>
              {foe.name.toUpperCase()} ({hud.foeIndex + 1}/4)
            </span>
            <span className="text-red-400">
              {hud.enemyHp}/{hud.enemyMaxHp}
            </span>
          </div>
          <HealthBar
            value={hud.enemyHp}
            max={hud.enemyMaxHp}
            variant="retro"
            className="h-3.5"
            progressBg={foe.isBoss ? "bg-purple-500" : "bg-amber-500"}
          />

          <div className="flex flex-wrap items-center justify-between gap-1 font-heading text-[10px]">
            <span
              className={
                hud.enemyStunned
                  ? "text-sky-300"
                  : hud.enemyCastSpec.heavy
                    ? "text-red-400 animate-pulse"
                    : "text-amber-300"
              }
            >
              {hud.enemyStunned
                ? "STUNNED!"
                : `${hud.enemyCastSpec.heavy ? "⚠ HEAVY: " : "CAST: "}${hud.enemyCastSpec.name} (${hud.enemyCastSpec.damage})`}
            </span>
            <div className="flex items-center gap-1">
              {hud.enemySlowed && (
                <Badge className="border-sky-400 bg-sky-500/20 text-[9px] text-sky-300">
                  CHILLED
                </Badge>
              )}
              {(hud.phase === "won" || save.records.wizard.cleared) && (
                <Badge className="gap-1 border-accent bg-accent text-[9px] text-accent-foreground">
                  <CheckCircle2 className="size-3" /> CLEARED
                </Badge>
              )}
            </div>
          </div>
          <Progress
            value={castPercent}
            max={100}
            variant="retro"
            className="h-3.5"
            progressBg={hud.enemyCastSpec.heavy ? "bg-red-500" : "bg-amber-400"}
          />
        </div>
      </div>

      {/* Duel Canvas */}
      <div className="relative mx-auto w-full max-w-[600px]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          aria-label="Wizard Spell Battle duel stage"
          className="pixelated block w-full aspect-[15/7] border-4 border-foreground bg-slate-950"
        />

        {hud.phase === "ready" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/85 p-4 text-center">
            <p className="font-heading text-base text-primary sm:text-lg">
              WIZARD SPELL BATTLE
            </p>
            <p className="max-w-md font-body text-lg text-foreground/90">
              Watch the enemy cast bar! Interrupt heavy spells with Frost Nova [2], block
              with Arcane Shield [3], and defeat the Dread Lich Boss!
            </p>
            <Button type="button" onClick={() => restartGame(true)}>
              <Play className="size-4" /> BEGIN DUEL
            </Button>
          </div>
        )}

        {hud.phase === "paused" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/80">
            <p className="font-heading text-lg text-accent">PAUSED</p>
            <Button
              type="button"
              onClick={() => {
                stateRef.current.phase = "playing";
                syncHud(stateRef.current);
              }}
            >
              <Play className="size-4" /> RESUME
            </Button>
          </div>
        )}

        {(hud.phase === "won" || hud.phase === "lost") && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/88 p-4 text-center">
            {hud.phase === "won" ? (
              <Trophy className="size-10 text-accent" />
            ) : (
              <Skull className="size-10 text-destructive" />
            )}
            <p
              className={
                hud.phase === "won"
                  ? "font-heading text-base text-accent sm:text-lg"
                  : "font-heading text-base text-destructive sm:text-lg"
              }
            >
              {hud.phase === "won" ? "ARCHMAGE VICTORY!" : "WIZARD DEFEATED"}
            </p>
            <p className="font-body text-xl text-foreground">
              Score: {hud.score} • Reached: {foe.name}
            </p>
            <Button type="button" onClick={() => restartGame(true)}>
              <RotateCcw className="size-4" /> DUEL AGAIN
            </Button>
          </div>
        )}
      </div>

      {/* Spell Action Bar */}
      <div className="space-y-3 border-4 border-foreground/40 bg-card p-3">
        <div className="border-2 border-foreground/25 bg-background/80 px-3 py-2 font-body text-lg text-foreground">
          {hud.bannerText}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SPELLS.map((sp) => {
            const cd = hud.cooldowns[sp.id];
            const ready = cd <= 0 && hud.mana >= sp.manaCost && hud.phase === "playing";
            const Icon =
              sp.id === "firebolt"
                ? Flame
                : sp.id === "frost_nova"
                  ? Snowflake
                  : sp.id === "arcane_shield"
                    ? Shield
                    : Sparkles;
            return (
              <button
                key={sp.id}
                type="button"
                disabled={hud.phase !== "playing" || cd > 0 || hud.mana < sp.manaCost}
                onClick={() => castSpell(sp.id)}
                className={`relative flex flex-col items-start gap-1 border-2 p-2.5 text-left transition-colors ${
                  ready
                    ? "border-foreground/50 bg-background hover:border-primary"
                    : "border-foreground/20 bg-background/40 opacity-60"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span
                    className="flex items-center gap-1 font-heading text-[10px]"
                    style={{ color: sp.color }}
                  >
                    <Icon className="size-3.5 shrink-0" /> [{sp.keyLabel}] {sp.name}
                  </span>
                </div>
                <div className="flex w-full items-center justify-between text-xs">
                  <span className="font-body text-sm text-sky-300">{sp.manaCost} MP</span>
                  <span className="font-heading text-[9px] text-amber-300">
                    {cd > 0 ? `${cd.toFixed(1)}s` : `${sp.cooldown}s CD`}
                  </span>
                </div>
                <span className="font-body text-sm leading-tight text-muted-foreground">
                  {sp.summary}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={hud.phase !== "playing" || hud.cooldowns.wand > 0}
            onClick={() => castSpell("wand")}
            className="min-h-11 flex-1 sm:flex-none"
          >
            <Wand2 className="size-4" /> [SPACE] WAND SPARK (+6 DMG / +10 MP)
          </Button>
          <span className="flex items-center gap-1 font-body text-sm text-muted-foreground">
            <Zap className="size-3.5 text-primary" /> Keys: 1–4 Spells • Space/Enter Wand • P Pause
          </span>
        </div>
      </div>
    </div>
  );
}

export default WizardSpellBattleGame;
