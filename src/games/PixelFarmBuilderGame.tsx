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

export function PixelFarmBuilderGame({
  save,
  perks,
  audio,
  onReward,
  updateSave,
}: GameProps) {
  const [selectedCropId, setSelectedCropId] = useState<string>("turnip");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [sessionHarvested, setSessionHarvested] = useState(0);
  const [sessionCoinsEarned, setSessionCoinsEarned] = useState(0);
  const [statusMessage, setStatusMessage] = useState(
    "Select a seed (Turnips are always FREE!) and click Meadow soil to plant.",
  );

  const clearedSubmittedRef = useRef(save.records.farm.cleared);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => window.clearInterval(timer);
  }, []);

  const { farm } = save;
  const selectedCrop = getCropById(selectedCropId) ?? FARM_CROPS[0];

  const handlePlotClick = useCallback(
    (plot: FarmPlot) => {
      if (plot.area >= farm.unlockedAreas) {
        audio.play("error");
        setStatusMessage("Unlock that area with Farm Coins first!");
        return;
      }

      const now = Date.now();

      // Empty plot -> plant selected seed
      if (!plot.cropId) {
        if (!canPlantCrop(farm.coins, selectedCrop.id)) {
          audio.play("error");
          setStatusMessage(
            `Need ${selectedCrop.seedCost} Farm Coins for ${selectedCrop.name}. Turnips are FREE!`,
          );
          return;
        }

        const autoWater = farm.upgrades.sprinkler;
        updateSave((prev) => ({
          ...prev,
          farm: {
            ...prev.farm,
            coins: prev.farm.coins - selectedCrop.seedCost,
            plots: prev.farm.plots.map((p) =>
              p.id === plot.id
                ? {
                    ...p,
                    cropId: selectedCrop.id,
                    plantedAt: autoWater ? now : null,
                    watered: autoWater,
                  }
                : p,
            ),
          },
        }));
        audio.play("plant");
        setStatusMessage(
          autoWater
            ? `Planted ${selectedCrop.name} — Sprinkler watered it automatically!`
            : `Planted ${selectedCrop.name}! Click again to water it.`,
        );
        return;
      }

      // Planted but unwatered -> water it
      if (!plot.watered) {
        updateSave((prev) => ({
          ...prev,
          farm: {
            ...prev.farm,
            plots: prev.farm.plots.map((p) =>
              p.id === plot.id ? { ...p, watered: true, plantedAt: now } : p,
            ),
          },
        }));
        audio.play("splash");
        setStatusMessage("Plot watered! Crop is now growing.");
        return;
      }

      // Check growth progress
      const progress = getCropGrowthProgress(plot, now, farm.upgrades.fertilizer);
      if (progress >= 1) {
        const crop = getCropById(plot.cropId);
        const payout = getCropHarvestValue(plot.cropId, farm.upgrades.goldenHoe);
        updateSave((prev) => ({
          ...prev,
          farm: {
            ...prev.farm,
            coins: prev.farm.coins + payout,
            plots: prev.farm.plots.map((p) =>
              p.id === plot.id
                ? { ...p, cropId: null, plantedAt: null, watered: false }
                : p,
            ),
          },
        }));
        setSessionHarvested((c) => c + 1);
        setSessionCoinsEarned((c) => c + payout);
        audio.play("coin");
        setStatusMessage(
          `Harvested ${crop?.name ?? "crop"} for +${payout} Farm Coins!`,
        );
        return;
      }

      const totalMs = getCropGrowMs(plot.cropId, farm.upgrades.fertilizer);
      const remainingMs = Math.max(0, totalMs - (now - (plot.plantedAt ?? now)));
      setStatusMessage(`Growing... ${formatSecondsLeft(remainingMs)} left.`);
    },
    [
      audio,
      farm.coins,
      farm.unlockedAreas,
      farm.upgrades.fertilizer,
      farm.upgrades.goldenHoe,
      farm.upgrades.sprinkler,
      selectedCrop.id,
      selectedCrop.name,
      selectedCrop.seedCost,
      updateSave,
    ],
  );

  const waterAllUnlocked = useCallback(() => {
    const now = Date.now();
    const unwateredCount = farm.plots.filter(
      (p) => p.area < farm.unlockedAreas && p.cropId !== null && !p.watered,
    ).length;
    if (unwateredCount === 0) {
      setStatusMessage("All planted crops are already watered!");
      return;
    }
    updateSave((prev) => ({
      ...prev,
      farm: {
        ...prev.farm,
        plots: prev.farm.plots.map((p) =>
          p.area < prev.farm.unlockedAreas && p.cropId !== null && !p.watered
            ? { ...p, watered: true, plantedAt: now }
            : p,
        ),
      },
    }));
    audio.play("splash");
    setStatusMessage(`Watered ${unwateredCount} plot${unwateredCount > 1 ? "s" : ""}!`);
  }, [audio, farm.plots, farm.unlockedAreas, updateSave]);

  const harvestAllReady = useCallback(() => {
    const now = Date.now();
    let totalPayout = 0;
    let count = 0;
    const readyIds = new Set<number>();

    for (const p of farm.plots) {
      if (
        p.area < farm.unlockedAreas &&
        p.cropId &&
        getCropGrowthProgress(p, now, farm.upgrades.fertilizer) >= 1
      ) {
        readyIds.add(p.id);
        totalPayout += getCropHarvestValue(p.cropId, farm.upgrades.goldenHoe);
        count += 1;
      }
    }

    if (count === 0) {
      setStatusMessage("No crops are ready to harvest yet.");
      return;
    }

    updateSave((prev) => ({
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
    }));
    setSessionHarvested((c) => c + count);
    setSessionCoinsEarned((c) => c + totalPayout);
    audio.play("coin");
    setStatusMessage(`Harvested ${count} crops for +${totalPayout} Farm Coins!`);
  }, [
    audio,
    farm.plots,
    farm.unlockedAreas,
    farm.upgrades.fertilizer,
    farm.upgrades.goldenHoe,
    updateSave,
  ]);

  const buyUpgrade = useCallback(
    (key: keyof FarmUpgrades, cost: number, label: string) => {
      if (farm.upgrades[key]) return;
      if (farm.coins < cost) {
        audio.play("error");
        setStatusMessage(`Need ${cost} Farm Coins for ${label}.`);
        return;
      }
      const now = Date.now();
      updateSave((prev) => ({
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
      }));
      audio.play("levelup");
      setStatusMessage(`${label} installed on your farm!`);
    },
    [audio, farm.coins, farm.upgrades, updateSave],
  );

  const unlockNextArea = (areaIndex: number, cost: number, areaName: string) => {
    if (areaIndex !== farm.unlockedAreas) return;
    if (farm.coins < cost) {
      audio.play("error");
      setStatusMessage(`Need ${cost} Farm Coins to unlock ${areaName}.`);
      return;
    }

    const nextAreas = areaIndex + 1;
    const coinsAfter = farm.coins - cost;

    updateSave((prev) => ({
      ...prev,
      farm: {
        ...prev.farm,
        coins: prev.farm.coins - cost,
        unlockedAreas: Math.max(prev.farm.unlockedAreas, nextAreas),
      },
    }));

    if (nextAreas >= 3 && !clearedSubmittedRef.current) {
      clearedSubmittedRef.current = true;
      const heroGoldReward = 40 + perks.bonusHp * 3;
      audio.play("success");
      setStatusMessage(
        `ALL 3 FARM AREAS UNLOCKED! +65 Hero XP & +${heroGoldReward} Hero Gold!`,
      );
      onReward({
        gameId: "farm",
        score: Math.max(500, coinsAfter + sessionCoinsEarned + 350),
        xp: 65,
        gold: heroGoldReward,
        cleared: true,
      });
    } else {
      audio.play("levelup");
      setStatusMessage(`${areaName} unlocked! 9 more fertile plots ready.`);
    }
  };

  const bankSessionScore = () => {
    if (sessionHarvested <= 0) return;
    const score = sessionCoinsEarned + farm.unlockedAreas * 120;
    const xp = Math.min(35, 5 + sessionHarvested * 2);
    const bonusGold = Math.min(18, Math.floor(sessionCoinsEarned / 40));
    setSessionHarvested(0);
    setSessionCoinsEarned(0);
    audio.play("success");
    setStatusMessage(`Market delivery logged! +${xp} Hero XP & +${bonusGold} Hero Gold.`);
    onReward({
      gameId: "farm",
      score,
      xp,
      gold: bonusGold,
      cleared: farm.unlockedAreas >= 3,
    });
  };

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
          {FARM_CROPS.map((crop) => {
            const affordable = canPlantCrop(farm.coins, crop.id);
            const active = selectedCropId === crop.id;
            const sellPreview = getCropHarvestValue(crop.id, farm.upgrades.goldenHoe);
            const secs = Math.round(getCropGrowMs(crop.id, farm.upgrades.fertilizer) / 1000);
            return (
              <button
                key={crop.id}
                type="button"
                onClick={() => {
                  setSelectedCropId(crop.id);
                  audio.play("click");
                }}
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
                    {crop.name}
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

                    return (
                      <button
                        key={plot.id}
                        type="button"
                        aria-label={`${area.name} plot ${(plot.id % 9) + 1}`}
                        onClick={() => handlePlotClick(plot)}
                        className={`relative flex aspect-square flex-col items-center justify-between border-2 p-1.5 text-center transition-transform active:scale-95 ${
                          isReady
                            ? "border-amber-300 bg-lime-950/70"
                            : plot.cropId
                              ? plot.watered
                                ? "border-sky-400/70 bg-amber-950/60"
                                : "border-amber-600/70 bg-amber-950/40"
                              : "border-foreground/30 bg-[#2a1d12] hover:border-lime-400/70"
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

        <p className="flex items-center gap-1.5 font-body text-sm text-muted-foreground">
          <Shovel className="size-3.5 text-lime-300" />
          Farm Coins are separate from Hero Gold — Turnip seeds are always free so you can never run dry.
        </p>
      </div>
    </div>
  );
}

export default PixelFarmBuilderGame;
