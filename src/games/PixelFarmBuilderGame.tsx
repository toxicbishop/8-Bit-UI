import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Coins,
  Droplets,
  Lock,
  Shovel,
  Sparkles,
  Sprout,
  Tractor,
  Trophy,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import { Progress } from "@/components/ui/8bit/progress";
import type { FarmPlot, FarmUpgrades, GameProps } from "@/lib/arcadeTypes";
import { useGameKeys } from "@/lib/useGameKeys";
import {
  FARM_AREAS,
  FARM_CROPS,
  FARM_UPGRADE_COSTS,
  canPlantCrop,
  getCropById,
  getCropGrowMs,
  getCropGrowthProgress,
  getCropHarvestValue,
} from "./puzzleLogic";

function formatSecondsLeft(remainingMs: number): string {
  const secs = Math.max(1, Math.ceil(remainingMs / 1000));
  return `${secs}s`;
}

function movePlotCursor(
  currentId: number,
  dx: number,
  dy: number,
  unlockedAreas: number,
): number {
  const safeAreas = Math.max(1, unlockedAreas);
  const maxPlotId = safeAreas * 9 - 1;
  const clampedId = Math.max(0, Math.min(maxPlotId, currentId));
  const area = Math.floor(clampedId / 9);
  const local = clampedId % 9;
  let row = Math.floor(local / 3);
  let col = local % 3;
  let nextArea = area;

  if (dy !== 0) {
    row = (row + dy + 3) % 3;
  }
  if (dx !== 0) {
    const rawCol = col + dx;
    if (rawCol < 0) {
      col = 2;
      nextArea = (area - 1 + safeAreas) % safeAreas;
    } else if (rawCol > 2) {
      col = 0;
      nextArea = (area + 1) % safeAreas;
    } else {
      col = rawCol;
    }
  }

  return nextArea * 9 + row * 3 + col;
}

export function PixelFarmBuilderGame({
  save,
  perks,
  audio,
  onReward,
  updateSave,
}: GameProps) {
  const [selectedCropId, setSelectedCropId] = useState<string>("turnip");
  const [selectedPlotId, setSelectedPlotId] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [sessionHarvested, setSessionHarvested] = useState(0);
  const [sessionCoinsEarned, setSessionCoinsEarned] = useState(0);
  const [statusMessage, setStatusMessage] = useState(
    "Select a seed (Turnips are always FREE!) and click Meadow soil to plant.",
  );

  const saveRef = useRef(save);
  const selectedCropIdRef = useRef<string>("turnip");
  const selectedPlotIdRef = useRef<number>(0);
  const clearedSubmittedRef = useRef(save.records.farm.cleared);
  const sessionHarvestedRef = useRef(0);
  const sessionCoinsEarnedRef = useRef(0);
  const bankingRef = useRef(false);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => window.clearInterval(timer);
  }, []);

  const { farm } = save;

  const updateSelectedPlot = useCallback(
    (nextOrUpdater: number | ((prev: number) => number)) => {
      const next =
        typeof nextOrUpdater === "function"
          ? nextOrUpdater(selectedPlotIdRef.current)
          : nextOrUpdater;
      selectedPlotIdRef.current = next;
      setSelectedPlotId(next);
    },
    [],
  );

  const selectCrop = useCallback(
    (cropId: string, announce = false) => {
      selectedCropIdRef.current = cropId;
      setSelectedCropId(cropId);
      audio.play("click");
      if (announce) {
        const crop = getCropById(cropId);
        if (crop) {
          setStatusMessage(`Selected ${crop.name} seeds (${crop.badgeText}).`);
        }
      }
    },
    [audio],
  );

  const handlePlotClick = useCallback(
    (plot: FarmPlot) => {
      const now = Date.now();
      const activeCrop = getCropById(selectedCropIdRef.current) ?? FARM_CROPS[0];

      type PlotActionOutcome =
        | { kind: "noop" }
        | { kind: "locked" }
        | { kind: "no_coins"; cost: number; cropName: string }
        | { kind: "planted"; cropName: string; autoWater: boolean }
        | { kind: "watered" }
        | { kind: "harvested"; cropName: string; payout: number }
        | { kind: "growing"; remainingMs: number };

      const outcomeBox: { current: PlotActionOutcome } = {
        current: { kind: "noop" },
      };

      updateSave((prev) => {
        const currentPlot = prev.farm.plots.find((p) => p.id === plot.id);
        if (!currentPlot) return prev;

        if (currentPlot.area >= prev.farm.unlockedAreas) {
          outcomeBox.current = { kind: "locked" };
          return prev;
        }

        // Empty plot -> plant selected seed
        if (!currentPlot.cropId) {
          if (!canPlantCrop(prev.farm.coins, activeCrop.id)) {
            outcomeBox.current = {
              kind: "no_coins",
              cost: activeCrop.seedCost,
              cropName: activeCrop.name,
            };
            return prev;
          }

          const autoWater = prev.farm.upgrades.sprinkler;
          outcomeBox.current = {
            kind: "planted",
            cropName: activeCrop.name,
            autoWater,
          };
          return {
            ...prev,
            farm: {
              ...prev.farm,
              coins: prev.farm.coins - activeCrop.seedCost,
              plots: prev.farm.plots.map((p) =>
                p.id === currentPlot.id
                  ? {
                      ...p,
                      cropId: activeCrop.id,
                      plantedAt: autoWater ? now : null,
                      watered: autoWater,
                    }
                  : p,
              ),
            },
          };
        }

        // Planted but unwatered -> water it
        if (!currentPlot.watered) {
          outcomeBox.current = { kind: "watered" };
          return {
            ...prev,
            farm: {
              ...prev.farm,
              plots: prev.farm.plots.map((p) =>
                p.id === currentPlot.id ? { ...p, watered: true, plantedAt: now } : p,
              ),
            },
          };
        }

        // Check growth progress
        const progress = getCropGrowthProgress(
          currentPlot,
          now,
          prev.farm.upgrades.fertilizer,
        );
        if (progress >= 1) {
          const crop = getCropById(currentPlot.cropId);
          const payout = getCropHarvestValue(
            currentPlot.cropId,
            prev.farm.upgrades.goldenHoe,
          );
          outcomeBox.current = {
            kind: "harvested",
            cropName: crop?.name ?? "crop",
            payout,
          };
          return {
            ...prev,
            farm: {
              ...prev.farm,
              coins: prev.farm.coins + payout,
              plots: prev.farm.plots.map((p) =>
                p.id === currentPlot.id
                  ? { ...p, cropId: null, plantedAt: null, watered: false }
                  : p,
              ),
            },
          };
        }

        const totalMs = getCropGrowMs(currentPlot.cropId, prev.farm.upgrades.fertilizer);
        const remainingMs = Math.max(
          0,
          totalMs - (now - (currentPlot.plantedAt ?? now)),
        );
        outcomeBox.current = { kind: "growing", remainingMs };
        return prev;
      });

      const outcome = outcomeBox.current;
      switch (outcome.kind) {
        case "locked":
          audio.play("error");
          setStatusMessage("Unlock that area with Farm Coins first!");
          break;
        case "no_coins":
          audio.play("error");
          setStatusMessage(
            `Need ${outcome.cost} Farm Coins for ${outcome.cropName}. Turnips are FREE!`,
          );
          break;
        case "planted":
          audio.play("plant");
          setStatusMessage(
            outcome.autoWater
              ? `Planted ${outcome.cropName} — Sprinkler watered it automatically!`
              : `Planted ${outcome.cropName}! Click again to water it.`,
          );
          break;
        case "watered":
          audio.play("splash");
          setStatusMessage("Plot watered! Crop is now growing.");
          break;
        case "harvested":
          bankingRef.current = false;
          sessionHarvestedRef.current += 1;
          sessionCoinsEarnedRef.current += outcome.payout;
          setSessionHarvested(sessionHarvestedRef.current);
          setSessionCoinsEarned(sessionCoinsEarnedRef.current);
          audio.play("coin");
          setStatusMessage(
            `Harvested ${outcome.cropName} for +${outcome.payout} Farm Coins!`,
          );
          break;
        case "growing":
          setStatusMessage(`Growing... ${formatSecondsLeft(outcome.remainingMs)} left.`);
          break;
        case "noop":
          break;
      }
    },
    [audio, updateSave],
  );

  const waterAllUnlocked = useCallback(() => {
    const now = Date.now();
    const wateredBox = { current: 0 };
    updateSave((prev) => {
      const count = prev.farm.plots.filter(
        (p) => p.area < prev.farm.unlockedAreas && p.cropId !== null && !p.watered,
      ).length;
      if (count === 0) return prev;
      wateredBox.current = count;
      return {
        ...prev,
        farm: {
          ...prev.farm,
          plots: prev.farm.plots.map((p) =>
            p.area < prev.farm.unlockedAreas && p.cropId !== null && !p.watered
              ? { ...p, watered: true, plantedAt: now }
              : p,
          ),
        },
      };
    });
    if (wateredBox.current === 0) {
      setStatusMessage("All planted crops are already watered!");
      return;
    }
    audio.play("splash");
    setStatusMessage(
      `Watered ${wateredBox.current} plot${wateredBox.current > 1 ? "s" : ""}!`,
    );
  }, [audio, updateSave]);

  const harvestAllReady = useCallback(() => {
    const now = Date.now();
    const harvestBox = { count: 0, payout: 0 };

    updateSave((prev) => {
      let totalPayout = 0;
      let count = 0;
      const readyIds = new Set<number>();

      for (const p of prev.farm.plots) {
        if (
          p.area < prev.farm.unlockedAreas &&
          p.cropId &&
          getCropGrowthProgress(p, now, prev.farm.upgrades.fertilizer) >= 1
        ) {
          readyIds.add(p.id);
          totalPayout += getCropHarvestValue(p.cropId, prev.farm.upgrades.goldenHoe);
          count += 1;
        }
      }

      if (count === 0) return prev;

      harvestBox.count = count;
      harvestBox.payout = totalPayout;

      return {
        ...prev,
        farm: {
          ...prev.farm,
          coins: prev.farm.coins + totalPayout,
          plots: prev.farm.plots.map((p) =>
            readyIds.has(p.id)
              ? { ...p, cropId: null, plantedAt: null, watered: false }
              : p,
          ),
        },
      };
    });

    if (harvestBox.count === 0) {
      setStatusMessage("No crops are ready to harvest yet.");
      return;
    }

    bankingRef.current = false;
    sessionHarvestedRef.current += harvestBox.count;
    sessionCoinsEarnedRef.current += harvestBox.payout;
    setSessionHarvested(sessionHarvestedRef.current);
    setSessionCoinsEarned(sessionCoinsEarnedRef.current);
    audio.play("coin");
    setStatusMessage(
      `Harvested ${harvestBox.count} crops for +${harvestBox.payout} Farm Coins!`,
    );
  }, [audio, updateSave]);

  const buyUpgrade = useCallback(
    (key: keyof FarmUpgrades, cost: number, label: string) => {
      const now = Date.now();
      const resultBox: { current: "already_owned" | "insufficient" | "bought" } = {
        current: "already_owned",
      };

      updateSave((prev) => {
        if (prev.farm.upgrades[key]) {
          resultBox.current = "already_owned";
          return prev;
        }
        if (prev.farm.coins < cost) {
          resultBox.current = "insufficient";
          return prev;
        }
        resultBox.current = "bought";
        return {
          ...prev,
          farm: {
            ...prev.farm,
            coins: prev.farm.coins - cost,
            upgrades: {
              ...prev.farm.upgrades,
              [key]: true,
            },
            plots:
              key === "sprinkler"
                ? prev.farm.plots.map((p) =>
                    p.cropId !== null && !p.watered
                      ? { ...p, watered: true, plantedAt: p.plantedAt ?? now }
                      : p,
                  )
                : prev.farm.plots,
          },
        };
      });

      if (resultBox.current === "already_owned") return;
      if (resultBox.current === "insufficient") {
        audio.play("error");
        setStatusMessage(`Need ${cost} Farm Coins for ${label}.`);
        return;
      }
      audio.play("levelup");
      setStatusMessage(`${label} installed on your farm!`);
    },
    [audio, updateSave],
  );

  const unlockNextArea = useCallback(
    (areaIndex: number, cost: number, areaName: string) => {
      const resultBox: {
        status: "invalid_area" | "insufficient" | "unlocked";
        nextAreas: number;
        coinsAfter: number;
      } = {
        status: "invalid_area",
        nextAreas: areaIndex + 1,
        coinsAfter: 0,
      };

      updateSave((prev) => {
        if (areaIndex !== prev.farm.unlockedAreas) {
          resultBox.status = "invalid_area";
          return prev;
        }
        if (prev.farm.coins < cost) {
          resultBox.status = "insufficient";
          return prev;
        }

        const nextAreas = areaIndex + 1;
        const coinsAfter = prev.farm.coins - cost;
        resultBox.status = "unlocked";
        resultBox.nextAreas = nextAreas;
        resultBox.coinsAfter = coinsAfter;

        return {
          ...prev,
          farm: {
            ...prev.farm,
            coins: coinsAfter,
            unlockedAreas: Math.max(prev.farm.unlockedAreas, nextAreas),
          },
        };
      });

      if (resultBox.status === "invalid_area") return;
      if (resultBox.status === "insufficient") {
        audio.play("error");
        setStatusMessage(`Need ${cost} Farm Coins to unlock ${areaName}.`);
        return;
      }

      if (resultBox.nextAreas >= 3 && !clearedSubmittedRef.current) {
        clearedSubmittedRef.current = true;
        const heroGoldReward = 40 + perks.bonusHp * 3;
        audio.play("success");
        setStatusMessage(
          `ALL 3 FARM AREAS UNLOCKED! +65 Hero XP & +${heroGoldReward} Hero Gold!`,
        );
        onReward({
          gameId: "farm",
          score: Math.max(
            500,
            resultBox.coinsAfter + sessionCoinsEarnedRef.current + 350,
          ),
          xp: 65,
          gold: heroGoldReward,
          cleared: true,
        });
      } else {
        audio.play("levelup");
        setStatusMessage(`${areaName} unlocked! 9 more fertile plots ready.`);
      }
    },
    [audio, onReward, perks.bonusHp, updateSave],
  );

  const bankSessionScore = useCallback(() => {
    if (bankingRef.current || sessionHarvestedRef.current <= 0) return;
    bankingRef.current = true;

    const harvested = sessionHarvestedRef.current;
    const coinsEarned = sessionCoinsEarnedRef.current;
    sessionHarvestedRef.current = 0;
    sessionCoinsEarnedRef.current = 0;
    setSessionHarvested(0);
    setSessionCoinsEarned(0);

    const unlockedAreas = saveRef.current.farm.unlockedAreas;
    const score = coinsEarned + unlockedAreas * 120;
    const xp = Math.min(35, 5 + harvested * 2);
    const bonusGold = Math.min(18, Math.floor(coinsEarned / 40));
    audio.play("success");
    setStatusMessage(`Market delivery logged! +${xp} Hero XP & +${bonusGold} Hero Gold.`);
    onReward({
      gameId: "farm",
      score,
      xp,
      gold: bonusGold,
      cleared: unlockedAreas >= 3,
    });
  }, [audio, onReward]);

  useGameKeys(
    (event) => {
      const key = event.key.toLowerCase();
      const unlockedAreas = saveRef.current.farm.unlockedAreas;

      if (key === "arrowup" || key === "w") {
        event.preventDefault();
        updateSelectedPlot((prev) => movePlotCursor(prev, 0, -1, unlockedAreas));
      } else if (key === "arrowdown" || key === "s") {
        event.preventDefault();
        updateSelectedPlot((prev) => movePlotCursor(prev, 0, 1, unlockedAreas));
      } else if (key === "arrowleft" || key === "a") {
        event.preventDefault();
        updateSelectedPlot((prev) => movePlotCursor(prev, -1, 0, unlockedAreas));
      } else if (key === "arrowright" || key === "d") {
        event.preventDefault();
        updateSelectedPlot((prev) => movePlotCursor(prev, 1, 0, unlockedAreas));
      } else if (key === " " || key === "enter") {
        event.preventDefault();
        const maxPlotId = Math.max(1, unlockedAreas) * 9 - 1;
        const targetId = Math.max(0, Math.min(maxPlotId, selectedPlotIdRef.current));
        const targetPlot = saveRef.current.farm.plots.find((p) => p.id === targetId);
        if (targetPlot) {
          handlePlotClick(targetPlot);
        }
      } else if (key === "r") {
        event.preventDefault();
        waterAllUnlocked();
      } else if (key === "h") {
        event.preventDefault();
        harvestAllReady();
      } else if (key >= "1" && key <= "5") {
        const crop = FARM_CROPS[Number(key) - 1];
        if (crop) {
          event.preventDefault();
          selectCrop(crop.id, true);
        }
      }
    },
    true,
  );

  const readyCount = farm.plots.filter(
    (p) =>
      p.area < farm.unlockedAreas &&
      p.cropId !== null &&
      getCropGrowthProgress(p, nowMs, farm.upgrades.fertilizer) >= 1,
  ).length;
  const unwateredCount = farm.plots.filter(
    (p) => p.area < farm.unlockedAreas && p.cropId !== null && !p.watered,
  ).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-4 border-foreground/30 bg-background/90 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="gap-1 bg-lime-500/20 border-lime-400 text-lime-300 text-[10px]">
            <Coins className="size-3" /> FARM COINS: {farm.coins}
          </Badge>
          <Badge className="gap-1 bg-secondary/20 border-secondary text-secondary text-[10px]">
            <Sprout className="size-3" /> AREAS: {farm.unlockedAreas}/3
          </Badge>
          <Badge className="gap-1 bg-amber-500/20 border-amber-400 text-amber-300 text-[10px]">
            HERO GOLD: {save.hero.gold} (SAFE)
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {save.records.farm.cleared && (
            <Badge className="gap-1 bg-accent text-accent-foreground border-accent text-[10px]">
              <CheckCircle2 className="size-3" /> CLEARED
            </Badge>
          )}
          {sessionHarvested > 0 && (
            <Button type="button" size="sm" variant="outline" onClick={bankSessionScore}>
              <Trophy className="size-3.5" /> BANK MARKET ({sessionCoinsEarned}c)
            </Button>
          )}
        </div>
      </div>

      <div className="border-2 border-accent/40 bg-accent/10 px-3 py-2 font-body text-lg text-foreground">
        {statusMessage}
      </div>

      {/* Seed Pouch */}
      <div className="space-y-2 border-4 border-foreground/30 bg-card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading text-xs text-lime-300">SEED POUCH</h3>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={unwateredCount === 0}
              onClick={waterAllUnlocked}
            >
              <Droplets className="size-3.5" /> WATER ALL ({unwateredCount})
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={readyCount === 0}
              onClick={harvestAllReady}
            >
              <Sparkles className="size-3.5" /> HARVEST READY ({readyCount})
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {FARM_CROPS.map((crop, cropIdx) => {
            const affordable = canPlantCrop(farm.coins, crop.id);
            const active = selectedCropId === crop.id;
            const sellPreview = getCropHarvestValue(crop.id, farm.upgrades.goldenHoe);
            const secs = Math.round(getCropGrowMs(crop.id, farm.upgrades.fertilizer) / 1000);
            return (
              <button
                key={crop.id}
                type="button"
                onClick={() => selectCrop(crop.id)}
                className={`flex flex-col items-start gap-0.5 border-2 p-2 text-left transition-colors ${
                  active
                    ? "border-primary bg-primary/15"
                    : affordable
                      ? "border-foreground/30 bg-background/80 hover:border-foreground/60"
                      : "border-foreground/15 bg-background/40 opacity-60"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span
                    className="font-heading text-[10px]"
                    style={{ color: crop.accentColor }}
                  >
                    [{cropIdx + 1}] {crop.name}
                  </span>
                  <span className="font-heading text-[9px] text-amber-300">
                    {crop.badgeText}
                  </span>
                </div>
                <span className="font-body text-sm text-muted-foreground">
                  Sells {sellPreview}c • {secs}s
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3 Unlockable 3x3 Farm Areas (27 Plots) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {FARM_AREAS.map((area) => {
          const isUnlocked = area.index < farm.unlockedAreas;
          const isNextUnlock = area.index === farm.unlockedAreas;
          const areaPlots = farm.plots.filter((p) => p.area === area.index);

          return (
            <div
              key={area.index}
              className={`space-y-3 border-4 p-3 ${
                isUnlocked
                  ? "border-foreground bg-card pixel-shadow-accent"
                  : "border-foreground/30 bg-background/60"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-heading text-xs text-accent">{area.name}</h3>
                  <p className="font-body text-base text-muted-foreground">{area.subtitle}</p>
                </div>
                {!isUnlocked && (
                  <Badge variant="outline" className="gap-1 text-[9px]">
                    <Lock className="size-3" /> {area.unlockCost}c
                  </Badge>
                )}
              </div>

              {isUnlocked ? (
                <div className="grid grid-cols-3 gap-2">
                  {areaPlots.map((plot) => {
                    const crop = getCropById(plot.cropId);
                    const progress = getCropGrowthProgress(
                      plot,
                      nowMs,
                      farm.upgrades.fertilizer,
                    );
                    const isReady = Boolean(crop && plot.watered && progress >= 1);
                    const totalMs = crop
                      ? getCropGrowMs(crop.id, farm.upgrades.fertilizer)
                      : 0;
                    const remainingMs = crop && plot.watered && plot.plantedAt
                      ? Math.max(0, totalMs - (nowMs - plot.plantedAt))
                      : 0;

                    const isSelectedPlot = plot.id === selectedPlotId;

                    return (
                      <button
                        key={plot.id}
                        type="button"
                        aria-label={`${area.name} plot ${(plot.id % 9) + 1}`}
                        onClick={() => {
                          updateSelectedPlot(plot.id);
                          handlePlotClick(plot);
                        }}
                        className={`relative flex aspect-square flex-col items-center justify-between border-2 p-1.5 text-center transition-transform active:scale-95 ${
                          isReady
                            ? "border-amber-300 bg-lime-950/70"
                            : plot.cropId
                              ? plot.watered
                                ? "border-sky-400/70 bg-amber-950/60"
                                : "border-amber-600/70 bg-amber-950/40"
                              : "border-foreground/30 bg-[#2a1d12] hover:border-lime-400/70"
                        } ${
                          isSelectedPlot
                            ? "ring-2 ring-primary ring-offset-2 ring-offset-card"
                            : ""
                        }`}
                      >
                        {!crop ? (
                          <div className="flex h-full flex-col items-center justify-center gap-1 text-amber-200/50">
                            <Sprout className="size-4" />
                            <span className="font-body text-xs">PLANT</span>
                          </div>
                        ) : (
                          <>
                            <span
                              className="font-heading text-[8px] leading-tight"
                              style={{ color: crop.accentColor }}
                            >
                              {crop.name.split(" ").pop()}
                            </span>
                            <div className="flex items-center justify-center">
                              {isReady ? (
                                <Sparkles className="size-5 animate-pulse text-amber-300" />
                              ) : !plot.watered ? (
                                <Droplets className="size-4 text-sky-300" />
                              ) : (
                                <Sprout
                                  className="size-4"
                                  style={{ color: crop.accentColor }}
                                />
                              )}
                            </div>
                            <div className="w-full space-y-0.5">
                              {!plot.watered ? (
                                <span className="block font-heading text-[8px] text-sky-300">
                                  WATER
                                </span>
                              ) : isReady ? (
                                <span className="block font-heading text-[8px] text-amber-300">
                                  READY!
                                </span>
                              ) : (
                                <>
                                  <Progress
                                    value={Math.round(progress * 100)}
                                    max={100}
                                    className="h-1.5"
                                    progressBg="bg-lime-400"
                                  />
                                  <span className="block font-body text-[11px] leading-none text-slate-300">
                                    {formatSecondsLeft(remainingMs)}
                                  </span>
                                </>
                              )}
                            </div>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex min-h-44 flex-col items-center justify-center gap-3 border-2 border-dashed border-foreground/25 p-4 text-center">
                  <Lock className="size-7 text-muted-foreground" />
                  <p className="font-body text-lg text-muted-foreground">
                    {isNextUnlock
                      ? `Expand your homestead with 9 more plots!`
                      : `Unlock ${FARM_AREAS[area.index - 1].name} first`}
                  </p>
                  {isNextUnlock && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={farm.coins < area.unlockCost}
                      onClick={() => unlockNextArea(area.index, area.unlockCost, area.name)}
                    >
                      UNLOCK ({area.unlockCost}c)
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Farm Upgrades (Isolated Farm Coins) */}
      <div className="space-y-3 border-4 border-foreground/30 bg-background/80 p-3">
        <div className="flex items-center justify-between">
          <h3 className="font-heading text-xs text-secondary">
            HOMESTEAD UPGRADES (FARM COINS ONLY)
          </h3>
          <span className="font-body text-base text-muted-foreground">
            Unlock all 3 areas to clear!
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex flex-col justify-between gap-2 border-2 border-foreground/25 bg-card p-3">
            <div>
              <p className="flex items-center gap-1.5 font-heading text-[11px] text-sky-300">
                <Droplets className="size-3.5" /> SPRINKLER
              </p>
              <p className="mt-1 font-body text-base text-muted-foreground">
                Auto-waters every planted plot immediately.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={farm.upgrades.sprinkler ? "secondary" : "outline"}
              disabled={farm.upgrades.sprinkler || farm.coins < FARM_UPGRADE_COSTS.sprinkler}
              onClick={() =>
                buyUpgrade("sprinkler", FARM_UPGRADE_COSTS.sprinkler, "Auto Sprinkler")
              }
            >
              {farm.upgrades.sprinkler
                ? "INSTALLED"
                : `BUY (${FARM_UPGRADE_COSTS.sprinkler}c)`}
            </Button>
          </div>

          <div className="flex flex-col justify-between gap-2 border-2 border-foreground/25 bg-card p-3">
            <div>
              <p className="flex items-center gap-1.5 font-heading text-[11px] text-lime-300">
                <Zap className="size-3.5" /> FERTILIZER
              </p>
              <p className="mt-1 font-body text-base text-muted-foreground">
                Doubles crop growth speed (2× faster).
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={farm.upgrades.fertilizer ? "secondary" : "outline"}
              disabled={farm.upgrades.fertilizer || farm.coins < FARM_UPGRADE_COSTS.fertilizer}
              onClick={() =>
                buyUpgrade("fertilizer", FARM_UPGRADE_COSTS.fertilizer, "Rich Fertilizer")
              }
            >
              {farm.upgrades.fertilizer
                ? "INSTALLED"
                : `BUY (${FARM_UPGRADE_COSTS.fertilizer}c)`}
            </Button>
          </div>

          <div className="flex flex-col justify-between gap-2 border-2 border-foreground/25 bg-card p-3">
            <div>
              <p className="flex items-center gap-1.5 font-heading text-[11px] text-amber-300">
                <Tractor className="size-3.5" /> GOLDEN HOE
              </p>
              <p className="mt-1 font-body text-base text-muted-foreground">
                Boosts all crop harvest sell value by +50%.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={farm.upgrades.goldenHoe ? "secondary" : "outline"}
              disabled={farm.upgrades.goldenHoe || farm.coins < FARM_UPGRADE_COSTS.goldenHoe}
              onClick={() =>
                buyUpgrade("goldenHoe", FARM_UPGRADE_COSTS.goldenHoe, "Golden Hoe")
              }
            >
              {farm.upgrades.goldenHoe
                ? "INSTALLED"
                : `BUY (${FARM_UPGRADE_COSTS.goldenHoe}c)`}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-foreground/15 pt-2 font-body text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Shovel className="size-3.5 text-lime-300" />
            Farm Coins are separate from Hero Gold — Turnip seeds are always free so you can never run dry.
          </span>
          <span>
            Keys: Arrows/WASD Move • Space/Enter Act • 1–5 Seed • R Water All • H Harvest
          </span>
        </div>
      </div>
    </div>
  );
}

export default PixelFarmBuilderGame;
