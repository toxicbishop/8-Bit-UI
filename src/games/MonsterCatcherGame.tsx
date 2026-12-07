import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Coins,
  Compass,
  Flame,
  Heart,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import { HealthBar } from "@/components/ui/8bit/health-bar";
import type { GameProps } from "@/lib/arcadeTypes";
import { useGameKeys } from "@/lib/useGameKeys";
import {
  BAIT_CATCH_BONUS,
  BAIT_COST,
  ELEMENT_META,
  MAX_BAIT_BONUS,
  MONSTER_CLEAR_COUNT,
  MONSTER_ELEMENTS,
  MONSTER_HABITATS,
  MONSTER_SPECIES,
  ORB_TIERS,
  calculateCatchChance,
  canUseBasicOrb,
  getElementMultiplier,
  mergeCaughtMonster,
  rollEncounterForHabitat,
  type HabitatId,
  type MonsterElement,
  type MonsterSpecies,
} from "./monsterData";

const CANVAS_W = 320;
const CANVAS_H = 168;

type EncounterPhase = "combat" | "caught" | "fainted" | "defeated";

interface WildEncounter {
  species: MonsterSpecies;
  hp: number;
  maxHp: number;
  baitBonus: number;
  staggered: boolean;
}

interface CanvasAnimState {
  species: MonsterSpecies;
  habitatId: HabitatId;
  stance: MonsterElement;
  phase: EncounterPhase;
  wildHitFlash: number;
  heroHitFlash: number;
  orbThrowTimer: number;
  orbColor: string;
  baited: boolean;
  elapsed: number;
}

function drawPixelMonster(
  ctx: CanvasRenderingContext2D,
  species: MonsterSpecies,
  cx: number,
  cy: number,
  bob: number,
  hitFlash: boolean,
) {
  const fill = hitFlash ? "#ffffff" : species.color;
  const accent = hitFlash ? "#fef08a" : species.accentColor;
  const y = Math.round(cy + bob);
  const x = Math.round(cx);

  switch (species.id) {
    case "sprout_slime": {
      ctx.fillStyle = fill;
      ctx.fillRect(x - 18, y - 6, 36, 22);
      ctx.fillRect(x - 14, y - 12, 28, 6);
      ctx.fillStyle = accent;
      ctx.fillRect(x - 3, y - 22, 6, 10);
      ctx.fillRect(x - 10, y - 20, 8, 5);
      ctx.fillRect(x + 2, y - 20, 8, 5);
      break;
    }
    case "ember_fox": {
      ctx.fillStyle = fill;
      ctx.fillRect(x - 16, y - 8, 30, 20);
      ctx.fillRect(x - 14, y - 18, 8, 10);
      ctx.fillRect(x + 4, y - 18, 8, 10);
      ctx.fillStyle = accent;
      ctx.fillRect(x + 12, y - 10, 12, 14);
      ctx.fillRect(x + 16, y - 16, 6, 8);
      break;
    }
    case "spark_mite": {
      ctx.fillStyle = fill;
      ctx.fillRect(x - 16, y - 10, 32, 20);
      ctx.fillStyle = accent;
      ctx.fillRect(x - 20, y - 18, 10, 8);
      ctx.fillRect(x + 10, y - 18, 10, 8);
      ctx.fillRect(x - 6, y - 16, 12, 4);
      break;
    }
    case "bubble_crab": {
      ctx.fillStyle = fill;
      ctx.fillRect(x - 18, y - 6, 36, 18);
      ctx.fillRect(x - 24, y - 14, 10, 10);
      ctx.fillRect(x + 14, y - 14, 10, 10);
      ctx.fillStyle = accent;
      ctx.fillRect(x - 10, y - 14, 6, 6);
      ctx.fillRect(x + 4, y - 14, 6, 6);
      break;
    }
    case "pebble_golem": {
      ctx.fillStyle = fill;
      ctx.fillRect(x - 20, y - 16, 40, 30);
      ctx.fillRect(x - 26, y - 8, 8, 18);
      ctx.fillRect(x + 18, y - 8, 8, 18);
      ctx.fillStyle = accent;
      ctx.fillRect(x - 8, y - 2, 16, 6);
      break;
    }
    case "kelp_drake": {
      ctx.fillStyle = fill;
      ctx.fillRect(x - 18, y - 14, 28, 26);
      ctx.fillRect(x + 8, y - 6, 14, 16);
      ctx.fillStyle = accent;
      ctx.fillRect(x - 14, y - 22, 10, 8);
      ctx.fillRect(x - 22, y - 4, 8, 12);
      break;
    }
    case "volt_wyvern": {
      ctx.fillStyle = fill;
      ctx.fillRect(x - 14, y - 14, 28, 24);
      ctx.fillStyle = accent;
      ctx.fillRect(x - 28, y - 18, 16, 12);
      ctx.fillRect(x + 12, y - 18, 16, 12);
      ctx.fillRect(x - 4, y - 22, 8, 8);
      break;
    }
    default: {
      // magma_titan
      ctx.fillStyle = fill;
      ctx.fillRect(x - 22, y - 20, 44, 34);
      ctx.fillStyle = accent;
      ctx.fillRect(x - 16, y - 24, 10, 6);
      ctx.fillRect(x + 6, y - 24, 10, 6);
      ctx.fillRect(x - 12, y + 4, 24, 6);
      break;
    }
  }

  // Eyes
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(x - 9, y - 4, 5, 5);
  ctx.fillRect(x + 4, y - 4, 5, 5);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x - 8, y - 3, 2, 2);
  ctx.fillRect(x + 5, y - 3, 2, 2);
}

function drawBattleScene(ctx: CanvasRenderingContext2D, anim: CanvasAnimState) {
  ctx.imageSmoothingEnabled = false;
  const habitat =
    MONSTER_HABITATS.find((h) => h.id === anim.habitatId) ?? MONSTER_HABITATS[0];

  // Backdrop sky
  ctx.fillStyle = habitat.bgColor;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Horizon & ground platform
  ctx.fillStyle = habitat.groundColor;
  ctx.fillRect(0, 108, CANVAS_W, 60);
  ctx.fillStyle = habitat.accentColor;
  ctx.fillRect(0, 108, CANVAS_W, 3);

  // Habitat pixel details
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  if (anim.habitatId === "meadow") {
    ctx.fillStyle = "#22c55e";
    for (let i = 16; i < CANVAS_W; i += 48) {
      ctx.fillRect(i, 96, 8, 12);
      ctx.fillRect(i - 4, 92, 16, 6);
    }
  } else if (anim.habitatId === "tide") {
    ctx.fillStyle = "#0284c7";
    for (let i = 0; i < CANVAS_W; i += 24) {
      const waveY = 114 + Math.round(Math.sin(anim.elapsed * 3 + i * 0.2) * 2);
      ctx.fillRect(i, waveY, 16, 3);
    }
  } else {
    ctx.fillStyle = "#f97316";
    for (let i = 20; i < CANVAS_W; i += 52) {
      const sparkY = 92 - ((Math.floor(anim.elapsed * 22 + i) % 36));
      ctx.fillRect(i, sparkY, 3, 3);
    }
  }

  // Hero / Tamer platform
  ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
  ctx.fillRect(34, 134, 68, 14);
  // Enemy platform
  ctx.fillRect(200, 96, 84, 14);

  // Hero pixel sprite (tamer + stance crystal)
  const heroShake = anim.heroHitFlash > 0 ? Math.sin(anim.elapsed * 60) * 4 : 0;
  const hx = Math.round(68 + heroShake);
  const hy = 120;
  const stanceColor = ELEMENT_META[anim.stance].color;

  ctx.fillStyle = anim.heroHitFlash > 0 ? "#ef4444" : "#38bdf8";
  ctx.fillRect(hx - 10, hy - 14, 20, 22);
  ctx.fillStyle = "#fde68a";
  ctx.fillRect(hx - 7, hy - 24, 14, 10);
  ctx.fillStyle = stanceColor;
  ctx.fillRect(hx - 9, hy - 28, 18, 5);
  // Companion orb
  const orbBob = Math.sin(anim.elapsed * 4) * 3;
  ctx.fillStyle = stanceColor;
  ctx.fillRect(hx + 16, Math.round(hy - 12 + orbBob), 8, 8);

  // Wild monster or capture orb
  const monsterBob = Math.sin(anim.elapsed * 3.5) * 3;
  if (anim.phase === "caught") {
    // Captured pixel orb resting on enemy pad
    ctx.fillStyle = anim.orbColor;
    ctx.fillRect(234, 80, 16, 8);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(234, 88, 16, 8);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(234, 87, 16, 2);
    ctx.fillStyle = "#fde047";
    ctx.fillRect(240, 86, 4, 4);
  } else if (anim.phase !== "fainted") {
    drawPixelMonster(
      ctx,
      anim.species,
      242,
      78,
      monsterBob,
      anim.wildHitFlash > 0,
    );
    if (anim.baited) {
      ctx.fillStyle = "#f472b6";
      const heartY = Math.round(44 + Math.sin(anim.elapsed * 5) * 3);
      ctx.fillRect(268, heartY, 5, 5);
      ctx.fillRect(275, heartY, 5, 5);
      ctx.fillRect(270, heartY + 4, 8, 5);
    }
  }

  // Flying Pixel Orb throw animation
  if (anim.orbThrowTimer > 0) {
    const progress = 1 - Math.min(1, anim.orbThrowTimer / 0.45);
    const ox = Math.round(84 + (242 - 84) * progress);
    const arc = Math.sin(progress * Math.PI) * 52;
    const oy = Math.round(112 + (80 - 112) * progress - arc);
    ctx.fillStyle = anim.orbColor;
    ctx.fillRect(ox - 6, oy - 6, 12, 6);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(ox - 6, oy, 12, 6);
  }
}

export function MonsterCatcherGame({
  save,
  perks,
  audio,
  onReward,
  updateSave,
  spendGold,
}: GameProps) {
  const maxPlayerHp = 45 + perks.bonusHp * 5;
  const [habitatId, setHabitatId] = useState<HabitatId>("meadow");
  const [stance, setStance] = useState<MonsterElement>("Fire");
  const [playerHp, setPlayerHp] = useState<number>(maxPlayerHp);
  const [encounter, setEncounter] = useState<WildEncounter>(() => {
    const first = rollEncounterForHabitat("meadow");
    return {
      species: first,
      hp: first.baseHp,
      maxHp: first.baseHp,
      baitBonus: 0,
      staggered: false,
    };
  });
  const [phase, setPhase] = useState<EncounterPhase>("combat");
  const [turnBusy, setTurnBusy] = useState(false);
  const [rewardSubmitted, setRewardSubmitted] = useState(false);
  const [sessionScore, setSessionScore] = useState(0);
  const [catchesThisRun, setCatchesThisRun] = useState(0);
  const [defeatedCount, setDefeatedCount] = useState(0);
  const [battleLog, setBattleLog] = useState(
    "Wild Sprout Slime appeared! Weaken it & throw a Pixel Orb.",
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const saveRef = useRef(save);
  const rewardedRef = useRef(false);
  const turnLockRef = useRef(false);
  const purchasingRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const phaseRef = useRef<EncounterPhase>("combat");
  const encounterRef = useRef<WildEncounter>(encounter);
  const playerHpRef = useRef<number>(maxPlayerHp);
  const habitatRef = useRef<HabitatId>("meadow");
  const stanceRef = useRef<MonsterElement>("Fire");
  const sessionScoreRef = useRef(0);
  const catchesRef = useRef(0);
  const defeatedRef = useRef(0);

  const animRef = useRef<CanvasAnimState>({
    species: encounter.species,
    habitatId: "meadow",
    stance: "Fire",
    phase: "combat",
    wildHitFlash: 0,
    heroHitFlash: 0,
    orbThrowTimer: 0,
    orbColor: ORB_TIERS.pixel.color,
    baited: false,
    elapsed: 0,
  });

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    purchasingRef.current = false;
  }, [save.hero.gold]);

  useEffect(() => {
    phaseRef.current = phase;
    animRef.current.phase = phase;
  }, [phase]);

  useEffect(() => {
    encounterRef.current = encounter;
    animRef.current.species = encounter.species;
    animRef.current.baited = encounter.baitBonus > 0;
  }, [encounter]);

  useEffect(() => {
    playerHpRef.current = playerHp;
  }, [playerHp]);

  useEffect(() => {
    habitatRef.current = habitatId;
    animRef.current.habitatId = habitatId;
  }, [habitatId]);

  useEffect(() => {
    stanceRef.current = stance;
    animRef.current.stance = stance;
  }, [stance]);

  const clearPendingTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearPendingTimer();
    };
  }, [clearPendingTimer]);

  // Canvas idle/FX animation loop with visibility pause & unmount cleanup
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const onVisibility = () => {
      lastTime = performance.now();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      if (!document.hidden) {
        const a = animRef.current;
        a.elapsed += dt;
        if (a.wildHitFlash > 0) a.wildHitFlash = Math.max(0, a.wildHitFlash - dt);
        if (a.heroHitFlash > 0) a.heroHitFlash = Math.max(0, a.heroHitFlash - dt);
        if (a.orbThrowTimer > 0) a.orbThrowTimer = Math.max(0, a.orbThrowTimer - dt);
      }

      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) {
        drawBattleScene(ctx, animRef.current);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const submitFinalReward = useCallback(
    (clearedOverride?: boolean, scoreOverride?: number) => {
      if (rewardedRef.current) return;
      rewardedRef.current = true;
      setRewardSubmitted(true);
      const finalScore = scoreOverride ?? sessionScoreRef.current;
      const catches = catchesRef.current;
      const kills = defeatedRef.current;
      const uniqueCount = saveRef.current.monsters.length;
      const isCleared =
        clearedOverride ?? (catches > 0 && uniqueCount >= MONSTER_CLEAR_COUNT);

      const xp = isCleared
        ? 45 + catches * 5 + kills * 3
        : Math.min(35, 6 + catches * 6 + kills * 4);
      const gold = isCleared
        ? 22 + catches * 3
        : Math.min(18, catches * 3 + kills * 2);

      onReward({
        gameId: "monster",
        score: finalScore,
        xp,
        gold,
        cleared: isCleared,
      });
    },
    [onReward],
  );

  const spawnEncounter = useCallback(
    (nextHabitatId: HabitatId, healSlightly = false) => {
      clearPendingTimer();
      turnLockRef.current = false;
      purchasingRef.current = false;
      setTurnBusy(false);

      const species = rollEncounterForHabitat(nextHabitatId);
      const fresh: WildEncounter = {
        species,
        hp: species.baseHp,
        maxHp: species.baseHp,
        baitBonus: 0,
        staggered: false,
      };
      encounterRef.current = fresh;
      setEncounter(fresh);
      phaseRef.current = "combat";
      setPhase("combat");

      if (healSlightly) {
        setPlayerHp((prev) => {
          const next = Math.min(maxPlayerHp, prev + 6);
          playerHpRef.current = next;
          return next;
        });
      }

      setBattleLog(`A wild ${species.name} (${species.element}) appeared!`);
      audio.play("click");
    },
    [audio, clearPendingTimer, maxPlayerHp],
  );

  const resetExpedition = useCallback(() => {
    clearPendingTimer();
    rewardedRef.current = false;
    setRewardSubmitted(false);
    turnLockRef.current = false;
    purchasingRef.current = false;
    setTurnBusy(false);
    sessionScoreRef.current = 0;
    catchesRef.current = 0;
    defeatedRef.current = 0;
    setSessionScore(0);
    setCatchesThisRun(0);
    setDefeatedCount(0);
    playerHpRef.current = maxPlayerHp;
    setPlayerHp(maxPlayerHp);
    spawnEncounter(habitatRef.current, false);
  }, [clearPendingTimer, maxPlayerHp, spawnEncounter]);

  const scheduleEnemyTurn = useCallback(
    (prefixMessage: string) => {
      clearPendingTimer();
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (phaseRef.current !== "combat") {
          turnLockRef.current = false;
          purchasingRef.current = false;
          setTurnBusy(false);
          return;
        }

        const current = encounterRef.current;
        if (current.staggered) {
          const unstaggered = { ...current, staggered: false };
          encounterRef.current = unstaggered;
          setEncounter(unstaggered);
          setBattleLog(`${prefixMessage} ${current.species.name} was calmed & skipped its attack!`);
          turnLockRef.current = false;
          purchasingRef.current = false;
          setTurnBusy(false);
          return;
        }

        const rawDmg = current.species.atk + Math.floor(Math.random() * 3);
        const dmg = Math.max(1, rawDmg - perks.damageReduction);
        const nextHp = Math.max(0, playerHpRef.current - dmg);
        playerHpRef.current = nextHp;
        setPlayerHp(nextHp);
        animRef.current.heroHitFlash = 0.25;
        audio.play("hit");

        turnLockRef.current = false;
        purchasingRef.current = false;
        setTurnBusy(false);

        if (nextHp <= 0) {
          phaseRef.current = "defeated";
          setPhase("defeated");
          setBattleLog(
            `${current.species.name}'s ${current.species.moveName} hit for ${dmg}! Your team fainted.`,
          );
          if (sessionScoreRef.current > 0) {
            submitFinalReward(false);
          }
        } else {
          setBattleLog(
            `${prefixMessage} ${current.species.name} used ${current.species.moveName} (-${dmg} HP)!`,
          );
        }
      }, 360);
    },
    [audio, clearPendingTimer, perks.damageReduction, submitFinalReward],
  );

  const handleStrike = useCallback(() => {
    if (turnLockRef.current || phaseRef.current !== "combat") return;
    turnLockRef.current = true;
    setTurnBusy(true);

    const current = encounterRef.current;
    const heroAtk = 9 + Math.min(6, saveRef.current.hero.level);
    const dmg = Math.max(3, heroAtk - Math.floor(current.species.def / 2) + Math.floor(Math.random() * 3));
    const nextWildHp = Math.max(0, current.hp - dmg);
    const updated: WildEncounter = { ...current, hp: nextWildHp };
    encounterRef.current = updated;
    setEncounter(updated);
    animRef.current.wildHitFlash = 0.22;
    audio.play("sword");

    if (nextWildHp <= 0) {
      defeatedRef.current += 1;
      setDefeatedCount(defeatedRef.current);
      const gain = current.species.rewardXp * 4;
      sessionScoreRef.current += gain;
      setSessionScore(sessionScoreRef.current);
      phaseRef.current = "fainted";
      setPhase("fainted");
      turnLockRef.current = false;
      setTurnBusy(false);
      audio.play("explosion");
      setBattleLog(
        `Strike dealt ${dmg} DMG! Wild ${current.species.name} fainted (+${gain} Score).`,
      );
      return;
    }

    scheduleEnemyTurn(`Strike dealt ${dmg} DMG!`);
  }, [audio, scheduleEnemyTurn]);

  const handleElementMove = useCallback(() => {
    if (turnLockRef.current || phaseRef.current !== "combat") return;
    turnLockRef.current = true;
    setTurnBusy(true);

    const current = encounterRef.current;
    const activeEl = stanceRef.current;
    const mult = getElementMultiplier(activeEl, current.species.element);
    const base = 10 + Math.min(6, saveRef.current.hero.level);
    const dmg = Math.max(3, Math.round(base * mult) - Math.floor(current.species.def / 3));
    const nextWildHp = Math.max(0, current.hp - dmg);

    const updated: WildEncounter = { ...current, hp: nextWildHp };
    encounterRef.current = updated;
    setEncounter(updated);
    animRef.current.wildHitFlash = 0.28;
    audio.play("spell");

    const effTag =
      mult > 1 ? "SUPER EFFECTIVE!" : mult < 1 ? "Resisted..." : "Solid hit!";

    if (nextWildHp <= 0) {
      defeatedRef.current += 1;
      setDefeatedCount(defeatedRef.current);
      const gain = current.species.rewardXp * 4;
      sessionScoreRef.current += gain;
      setSessionScore(sessionScoreRef.current);
      phaseRef.current = "fainted";
      setPhase("fainted");
      turnLockRef.current = false;
      setTurnBusy(false);
      audio.play("explosion");
      setBattleLog(
        `${ELEMENT_META[activeEl].moveName} dealt ${dmg} DMG (${effTag})! ${current.species.name} fainted.`,
      );
      return;
    }

    scheduleEnemyTurn(`${ELEMENT_META[activeEl].moveName} dealt ${dmg} (${effTag})`);
  }, [audio, scheduleEnemyTurn]);

  const handleBait = useCallback(() => {
    if (turnLockRef.current || purchasingRef.current || phaseRef.current !== "combat") {
      return;
    }
    if (saveRef.current.hero.gold < BAIT_COST) {
      audio.play("error");
      setBattleLog(`Need ${BAIT_COST} Hero Gold for Bait! Basic Pixel Orbs are always FREE.`);
      return;
    }

    turnLockRef.current = true;
    purchasingRef.current = true;
    setTurnBusy(true);

    if (!spendGold(BAIT_COST)) {
      turnLockRef.current = false;
      purchasingRef.current = false;
      setTurnBusy(false);
      audio.play("error");
      setBattleLog("Not enough Hero Gold for Bait.");
      return;
    }

    const current = encounterRef.current;
    const nextBait = Math.min(MAX_BAIT_BONUS, current.baitBonus + BAIT_CATCH_BONUS);
    const updated: WildEncounter = {
      ...current,
      baitBonus: nextBait,
      staggered: true,
    };
    encounterRef.current = updated;
    setEncounter(updated);
    audio.play("collect");
    scheduleEnemyTurn(`Tossed Bait (-${BAIT_COST}g)! Catch odds boosted!`);
  }, [audio, scheduleEnemyTurn, spendGold]);

  const handleThrowOrb = useCallback(
    (tierId: "pixel" | "great" | "ultra") => {
      if (turnLockRef.current || purchasingRef.current || phaseRef.current !== "combat") {
        return;
      }

      const tier = ORB_TIERS[tierId];
      if (tier.id === "pixel") {
        if (!canUseBasicOrb(saveRef.current.hero.gold)) return;
        turnLockRef.current = true;
        setTurnBusy(true);
      } else {
        if (saveRef.current.hero.gold < tier.cost) {
          audio.play("error");
          setBattleLog(`Need ${tier.cost}g for ${tier.name}. Pixel Orb is always FREE!`);
          return;
        }
        turnLockRef.current = true;
        purchasingRef.current = true;
        setTurnBusy(true);
        if (!spendGold(tier.cost)) {
          turnLockRef.current = false;
          purchasingRef.current = false;
          setTurnBusy(false);
          audio.play("error");
          setBattleLog(`Not enough Hero Gold for ${tier.name}.`);
          return;
        }
      }

      const current = encounterRef.current;
      animRef.current.orbThrowTimer = 0.45;
      animRef.current.orbColor = tier.color;
      audio.play("shoot");

      const hpRatio = current.hp / Math.max(1, current.maxHp);
      const chance = calculateCatchChance(hpRatio, tier.bonus, current.baitBonus);
      const caught = Math.random() < chance;

      clearPendingTimer();
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (phaseRef.current !== "combat") {
          turnLockRef.current = false;
          purchasingRef.current = false;
          setTurnBusy(false);
          return;
        }

        if (caught) {
          catchesRef.current += 1;
          setCatchesThisRun(catchesRef.current);
          const catchScore = current.species.rewardXp * 8 + 40;
          sessionScoreRef.current += catchScore;
          setSessionScore(sessionScoreRef.current);

          const countBox = {
            uniqueCount: saveRef.current.monsters.length,
            isNew: !saveRef.current.monsters.includes(current.species.id),
          };
          updateSave((prev) => {
            const nextMonsters = mergeCaughtMonster(prev.monsters, current.species.id);
            countBox.uniqueCount = nextMonsters.length;
            return {
              ...prev,
              monsters: nextMonsters,
            };
          });

          const totalUnique = Math.max(
            countBox.uniqueCount,
            mergeCaughtMonster(saveRef.current.monsters, current.species.id).length,
          );

          phaseRef.current = "caught";
          setPhase("caught");
          turnLockRef.current = false;
          purchasingRef.current = false;
          setTurnBusy(false);
          audio.play("catch");

          if (totalUnique >= MONSTER_CLEAR_COUNT && !rewardedRef.current) {
            audio.play("success");
            setBattleLog(
              `CAUGHT ${current.species.name}! (${totalUnique}/8 Bestiary) — 4+ SPECIES CLEARED!`,
            );
            submitFinalReward(true, sessionScoreRef.current);
          } else {
            setBattleLog(
              `GOTCHA! ${current.species.name} joined your Bestiary (${totalUnique}/8)!`,
            );
          }
          return;
        }

        // Escape -> enemy retaliates
        scheduleEnemyTurn(
          `${current.species.name} broke free from ${tier.name} (${Math.round(chance * 100)}% odds)!`,
        );
      }, 420);
    },
    [audio, clearPendingTimer, scheduleEnemyTurn, spendGold, submitFinalReward, updateSave],
  );

  const cycleStance = useCallback(() => {
    const idx = MONSTER_ELEMENTS.indexOf(stanceRef.current);
    const next = MONSTER_ELEMENTS[(idx + 1) % MONSTER_ELEMENTS.length];
    stanceRef.current = next;
    setStance(next);
    audio.play("click");
  }, [audio]);

  const changeHabitat = useCallback(
    (nextId: HabitatId) => {
      if (turnLockRef.current) return;
      habitatRef.current = nextId;
      setHabitatId(nextId);
      spawnEncounter(nextId, false);
    },
    [spawnEncounter],
  );

  useGameKeys(
    (event) => {
      const key = event.key.toLowerCase();
      if (key === "1") {
        event.preventDefault();
        handleStrike();
      } else if (key === "2") {
        event.preventDefault();
        handleElementMove();
      } else if (key === "3") {
        event.preventDefault();
        handleBait();
      } else if (key === "4") {
        event.preventDefault();
        handleThrowOrb("pixel");
      } else if (key === "5") {
        event.preventDefault();
        handleThrowOrb("great");
      } else if (key === "6") {
        event.preventDefault();
        handleThrowOrb("ultra");
      } else if (key === "q") {
        event.preventDefault();
        cycleStance();
      } else if (key === "r") {
        event.preventDefault();
        if (phaseRef.current !== "defeated" && !turnLockRef.current) {
          spawnEncounter(habitatRef.current, false);
        }
      } else if (key === " " || key === "enter") {
        if (phaseRef.current === "caught" || phaseRef.current === "fainted") {
          event.preventDefault();
          spawnEncounter(habitatRef.current, true);
        } else if (phaseRef.current === "defeated") {
          event.preventDefault();
          resetExpedition();
        }
      }
    },
    true,
  );

  const uniqueCaught = save.monsters.length;
  const hpRatio = encounter.hp / Math.max(1, encounter.maxHp);
  const pixelOdds = Math.round(calculateCatchChance(hpRatio, ORB_TIERS.pixel.bonus, encounter.baitBonus) * 100);
  const greatOdds = Math.round(calculateCatchChance(hpRatio, ORB_TIERS.great.bonus, encounter.baitBonus) * 100);
  const ultraOdds = Math.round(calculateCatchChance(hpRatio, ORB_TIERS.ultra.bonus, encounter.baitBonus) * 100);
  const elMult = getElementMultiplier(stance, encounter.species.element);
  const alreadyCaught = save.monsters.includes(encounter.species.id);

  return (
    <div className="space-y-4">
      {/* Top Status HUD */}
      <div className="grid grid-cols-1 gap-3 border-4 border-foreground/30 bg-background/90 p-3 sm:grid-cols-2 sm:items-center">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-heading text-xs">
            <span className="flex items-center gap-1.5 text-red-400">
              <Heart className="size-3.5" /> TEAM HP {playerHp}/{maxPlayerHp}
            </span>
            <span className="text-accent">
              BESTIARY {uniqueCaught}/8
            </span>
          </div>
          <HealthBar
            value={playerHp}
            max={maxPlayerHp}
            variant="retro"
            className="h-4"
            progressBg="bg-red-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <Badge className="gap-1 border-amber-400 bg-amber-500/20 text-[10px] text-amber-300">
            <Coins className="size-3" /> GOLD: {save.hero.gold}
          </Badge>
          <Badge className="border-primary bg-primary/20 text-[10px] text-primary">
            SCORE {sessionScore}
          </Badge>
          {uniqueCaught >= MONSTER_CLEAR_COUNT && (
            <Badge className="gap-1 border-accent bg-accent text-[10px] text-accent-foreground">
              <CheckCircle2 className="size-3" /> 4+ CLEARED
            </Badge>
          )}
        </div>
      </div>

      {/* Habitat Selector */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {MONSTER_HABITATS.map((hab) => {
          const active = habitatId === hab.id;
          return (
            <button
              key={hab.id}
              type="button"
              disabled={turnBusy}
              onClick={() => changeHabitat(hab.id)}
              className={`flex flex-col items-start gap-0.5 border-2 p-2 text-left transition-colors ${
                active
                  ? "border-primary bg-primary/15"
                  : "border-foreground/30 bg-card hover:border-foreground/60"
              }`}
            >
              <span
                className="flex items-center gap-1.5 font-heading text-[10px]"
                style={{ color: hab.accentColor }}
              >
                <Compass className="size-3.5" /> {hab.name}
              </span>
              <span className="font-body text-sm text-muted-foreground">
                {hab.subtitle}
              </span>
            </button>
          );
        })}
      </div>

      {/* Battle Canvas + Wild Monster Info */}
      <div className="space-y-3 border-4 border-foreground/40 bg-card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="font-heading text-xs sm:text-sm"
              style={{ color: encounter.species.color }}
            >
              {encounter.species.name}
            </span>
            <Badge
              variant="outline"
              className="text-[9px]"
              style={{
                borderColor: ELEMENT_META[encounter.species.element].color,
                color: ELEMENT_META[encounter.species.element].color,
              }}
            >
              {encounter.species.element.toUpperCase()}
            </Badge>
            <Badge variant="secondary" className="text-[9px]">
              {encounter.species.rarity.toUpperCase()}
            </Badge>
            {alreadyCaught && (
              <Badge className="border-accent bg-accent/20 text-[9px] text-accent">
                OWNED
              </Badge>
            )}
          </div>
          <span className="font-heading text-[10px] text-red-400">
            WILD HP {encounter.hp}/{encounter.maxHp}
          </span>
        </div>

        <HealthBar
          value={encounter.hp}
          max={encounter.maxHp}
          variant="retro"
          className="h-3.5"
          progressBg="bg-lime-500"
        />

        <div className="relative mx-auto w-full max-w-[540px]">
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            aria-label="Monster Catcher battle arena"
            className="pixelated block w-full aspect-[40/21] border-4 border-foreground bg-slate-950"
          />

          {phase === "defeated" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/88 p-4 text-center">
              <Shield className="size-8 text-destructive" />
              <p className="font-heading text-base text-destructive">TEAM FAINTED</p>
              <p className="font-body text-lg text-foreground">
                Caught this run: {catchesThisRun} • Total Bestiary: {uniqueCaught}/8
              </p>
              <Button type="button" onClick={resetExpedition}>
                <RefreshCw className="size-4" /> NEW EXPEDITION
              </Button>
            </div>
          )}
        </div>

        <div className="border-2 border-foreground/25 bg-background/80 px-3 py-2 font-body text-lg text-foreground">
          {battleLog}
        </div>

        {/* Element Stance Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-foreground/20 bg-background/60 p-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-heading text-[9px] text-muted-foreground">
              [Q] STANCE:
            </span>
            {MONSTER_ELEMENTS.map((el) => {
              const active = stance === el;
              return (
                <button
                  key={el}
                  type="button"
                  onClick={() => {
                    stanceRef.current = el;
                    setStance(el);
                    audio.play("click");
                  }}
                  className={`border-2 px-2 py-0.5 font-heading text-[9px] ${
                    active ? "bg-foreground/15" : "opacity-60 hover:opacity-100"
                  }`}
                  style={{
                    borderColor: ELEMENT_META[el].color,
                    color: ELEMENT_META[el].color,
                  }}
                >
                  {el.toUpperCase()}
                </button>
              );
            })}
          </div>
          <span className="font-body text-sm text-muted-foreground">
            vs {encounter.species.element}:{" "}
            <strong
              className={
                elMult > 1
                  ? "text-lime-400"
                  : elMult < 1
                    ? "text-red-400"
                    : "text-foreground"
              }
            >
              {elMult > 1 ? "1.6× SUPER" : elMult < 1 ? "0.75× RESIST" : "1.0× NORMAL"}
            </strong>
          </span>
        </div>

        {/* Combat & Capture Buttons */}
        {phase === "combat" ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Button
              type="button"
              disabled={turnBusy}
              onClick={handleStrike}
              className="min-h-11 justify-start text-xs"
            >
              <Swords className="size-4 shrink-0" /> [1] STRIKE
            </Button>

            <Button
              type="button"
              variant="secondary"
              disabled={turnBusy}
              onClick={handleElementMove}
              className="min-h-11 justify-start text-xs"
            >
              <Flame className="size-4 shrink-0" /> [2] {stance.toUpperCase()}
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={turnBusy || save.hero.gold < BAIT_COST}
              onClick={handleBait}
              className="min-h-11 justify-start text-xs"
            >
              <Sparkles className="size-4 shrink-0 text-pink-400" /> [3] BAIT ({BAIT_COST}g)
            </Button>

            <Button
              type="button"
              variant="default"
              disabled={turnBusy || !canUseBasicOrb(save.hero.gold)}
              onClick={() => handleThrowOrb("pixel")}
              className="min-h-11 justify-start border-red-400 bg-red-600/80 text-xs text-white hover:bg-red-600"
            >
              [4] PIXEL ORB ({pixelOdds}%)
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={turnBusy || save.hero.gold < ORB_TIERS.great.cost}
              onClick={() => handleThrowOrb("great")}
              className="min-h-11 justify-start border-sky-400 text-xs text-sky-300"
            >
              [5] GREAT {ORB_TIERS.great.cost}g ({greatOdds}%)
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={turnBusy || save.hero.gold < ORB_TIERS.ultra.cost}
              onClick={() => handleThrowOrb("ultra")}
              className="min-h-11 justify-start border-amber-400 text-xs text-amber-300"
            >
              [6] ULTRA {ORB_TIERS.ultra.cost}g ({ultraOdds}%)
            </Button>
          </div>
        ) : phase !== "defeated" ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={() => spawnEncounter(habitatId, true)}
              className="min-h-11 flex-1"
            >
              <Compass className="size-4" /> NEXT ENCOUNTER (+6 HP)
            </Button>
            {sessionScore > 0 && !rewardSubmitted && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  audio.play("success");
                  submitFinalReward();
                  setBattleLog("Expedition banked! Hero XP & Gold awarded.");
                }}
                className="min-h-11"
              >
                <Trophy className="size-4" /> BANK EXPEDITION
              </Button>
            )}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={turnBusy || phase === "defeated"}
            onClick={() => spawnEncounter(habitatId, false)}
          >
            <RefreshCw className="size-3.5" /> [R] SEEK ANOTHER
          </Button>
          <span className="font-body text-sm text-muted-foreground">
            Keys: 1–6 Actions • Q Stance • R Seek • Pixel Orbs are always FREE!
          </span>
        </div>
      </div>

      {/* Bestiary Tracker */}
      <div className="space-y-2 border-4 border-foreground/30 bg-background/80 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading text-xs text-accent">
            PIXEL BESTIARY ({uniqueCaught}/8 CAUGHT • GOAL: 4+)
          </h3>
          <span className="font-body text-sm text-muted-foreground">
            Defeated: {defeatedCount} • Caught this run: {catchesThisRun}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MONSTER_SPECIES.map((sp) => {
            const owned = save.monsters.includes(sp.id);
            return (
              <div
                key={sp.id}
                className={`border-2 p-2 ${
                  owned
                    ? "border-accent/60 bg-card"
                    : "border-foreground/15 bg-background/40 opacity-55"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="truncate font-heading text-[9px]"
                    style={{ color: sp.color }}
                  >
                    {sp.name}
                  </span>
                  {owned && <CheckCircle2 className="size-3 shrink-0 text-accent" />}
                </div>
                <p className="mt-0.5 font-body text-sm text-muted-foreground">
                  {sp.element} • {sp.habitat.toUpperCase()}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default MonsterCatcherGame;
