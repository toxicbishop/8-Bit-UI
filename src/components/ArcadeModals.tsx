import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  Fish,
  Monitor,
  Package,
  RotateCcw,
  Settings,
  Spade,
  Sparkles,
  Sprout,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/8bit/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/8bit/tabs";
import { CARD_POOL } from "@/games/cardQuestData";
import { GAME_METADATA } from "@/games/metadata";
import { MONSTER_SPECIES } from "@/games/monsterData";
import { FARM_AREAS, getCropById } from "@/games/puzzleLogic";
import type { AudioApi, SaveData } from "@/lib/arcadeTypes";
import { cn } from "@/lib/utils";

interface FishCatalogEntry {
  id: string;
  name: string;
  rarity: string;
  color: string;
}

const FISH_CATALOG: readonly FishCatalogEntry[] = [
  { id: "minnow", name: "Pixel Minnow", rarity: "Common", color: "#94a3b8" },
  { id: "perch", name: "Sunbeam Perch", rarity: "Common", color: "#facc15" },
  { id: "trout", name: "Brook Trout", rarity: "Uncommon", color: "#4ade80" },
  { id: "catfish", name: "Whisker Catfish", rarity: "Uncommon", color: "#a78bfa" },
  { id: "bass", name: "Emerald Bass", rarity: "Rare", color: "#10b981" },
  { id: "koi", name: "Prism Koi", rarity: "Rare", color: "#f43f5e" },
  { id: "pike", name: "Abyssal Pike", rarity: "Epic", color: "#38bdf8" },
  { id: "leviathan", name: "Golden Leviathan", rarity: "Legendary", color: "#fbbf24" },
];

export interface InventoryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  save: SaveData;
  audio?: AudioApi;
}

export function InventoryModal({
  open,
  onOpenChange,
  save,
  audio,
}: InventoryModalProps) {
  const clearedCount = GAME_METADATA.filter((g) => save.records[g.id]?.cleared).length;
  const totalFishCaught = Object.values(save.fish).reduce((sum, count) => sum + count, 0);
  const caughtFishSpeciesCount = Object.keys(save.fish).filter((id) => save.fish[id] > 0).length;
  const plantedPlots = save.farm.plots.filter((p) => p.cropId !== null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] w-[min(46rem,calc(100vw-2rem))] max-w-none overflow-y-auto bg-card p-4 sm:p-6">
        <DialogHeader className="space-y-2 border-b-2 border-foreground/20 pb-3">
          <DialogTitle className="flex items-center gap-2 font-heading text-base text-secondary sm:text-lg">
            <Package className="size-5 shrink-0" />
            HERO INVENTORY & LOGS
          </DialogTitle>
          <DialogDescription className="font-body text-lg text-muted-foreground">
            Persistent arcade trophies, caught creatures, deck collection, and greenhouse status.
          </DialogDescription>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Badge className="gap-1.5 border-yellow-500 bg-yellow-500/20 text-[10px] text-yellow-300">
              <Coins className="size-3" />
              HERO GOLD: {save.hero.gold}G
            </Badge>
            <Badge className="gap-1.5 border-accent bg-accent/20 text-[10px] text-accent">
              <Trophy className="size-3" />
              CLEARED: {clearedCount} / 15
            </Badge>
          </div>
        </DialogHeader>

        <Tabs
          defaultValue="trophies"
          className="mt-4"
          onValueChange={() => audio?.play("click")}
        >
          <TabsList className="grid h-auto w-full grid-cols-3 gap-1 p-1 sm:grid-cols-5">
            <TabsTrigger value="trophies" className="py-2 font-heading text-[10px]">
              TROPHIES
            </TabsTrigger>
            <TabsTrigger value="monsters" className="py-2 font-heading text-[10px]">
              MONSTERS
            </TabsTrigger>
            <TabsTrigger value="fish" className="py-2 font-heading text-[10px]">
              FISH LOG
            </TabsTrigger>
            <TabsTrigger value="cards" className="py-2 font-heading text-[10px]">
              CARDS
            </TabsTrigger>
            <TabsTrigger value="farm" className="py-2 font-heading text-[10px]">
              FARM
            </TabsTrigger>
          </TabsList>

          <TabsContent value="trophies" className="mt-4 space-y-2">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {GAME_METADATA.map((game) => {
                const record = save.records[game.id];
                return (
                  <div
                    key={game.id}
                    className={cn(
                      "flex items-center justify-between gap-2 border-2 p-2.5",
                      record?.cleared
                        ? "border-accent bg-accent/10"
                        : "border-foreground/25 bg-background/70",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-heading text-[10px] text-foreground">
                        #{game.number} {game.title}
                      </p>
                      <p className="font-body text-base text-muted-foreground">
                        BEST: {record?.highScore ?? 0} • PLAYS: {record?.plays ?? 0}
                      </p>
                    </div>
                    {record?.cleared ? (
                      <Badge className="shrink-0 gap-1 border-accent bg-accent text-[9px] text-accent-foreground">
                        <CheckCircle2 className="size-3" />
                        CLEAR
                      </Badge>
                    ) : (
                      <span className="shrink-0 font-heading text-[9px] text-muted-foreground">
                        OPEN
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="monsters" className="mt-4 space-y-3">
            <div className="flex items-center justify-between border-2 border-foreground/20 bg-background/70 px-3 py-2 font-body text-lg">
              <span className="flex items-center gap-2 text-accent">
                <Sparkles className="size-4" />
                Bestiary Progress
              </span>
              <span className="font-heading text-xs">
                {save.monsters.length} / {MONSTER_SPECIES.length} CAUGHT
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {MONSTER_SPECIES.map((species) => {
                const caught = save.monsters.includes(species.id);
                return (
                  <div
                    key={species.id}
                    className={cn(
                      "border-2 p-3",
                      caught
                        ? "border-accent/60 bg-accent/10"
                        : "border-foreground/20 bg-background/50 opacity-60",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block size-3 shrink-0 border border-foreground"
                          style={{ backgroundColor: caught ? species.color : "#334155" }}
                        />
                        <span className="font-heading text-[10px]">
                          {caught ? species.name : "???"}
                        </span>
                      </div>
                      <Badge variant="outline" className="text-[9px]">
                        {species.element}
                      </Badge>
                    </div>
                    <p className="mt-1.5 font-body text-base text-muted-foreground">
                      {caught ? `${species.rarity} • ${species.lore}` : "Encounter in Monster Catcher"}
                    </p>
                  </div>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="fish" className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-foreground/20 bg-background/70 px-3 py-2 font-body text-lg">
              <span className="flex items-center gap-2 text-secondary">
                <Fish className="size-4" />
                Species: {caughtFishSpeciesCount} / {FISH_CATALOG.length} ({totalFishCaught} caught)
              </span>
              <span className="font-heading text-[10px] text-primary">
                ROD LV.{save.fishingGear.rodLevel} • LURE LV.{save.fishingGear.lureLevel}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {FISH_CATALOG.map((fish) => {
                const count = save.fish[fish.id] ?? 0;
                return (
                  <div
                    key={fish.id}
                    className={cn(
                      "flex items-center justify-between gap-2 border-2 p-2.5",
                      count > 0
                        ? "border-secondary/60 bg-secondary/10"
                        : "border-foreground/20 bg-background/50 opacity-60",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block size-3 shrink-0 border border-foreground"
                        style={{ backgroundColor: count > 0 ? fish.color : "#334155" }}
                      />
                      <div>
                        <p className="font-heading text-[10px]">
                          {count > 0 ? fish.name : "???"}
                        </p>
                        <p className="font-body text-base text-muted-foreground">{fish.rarity}</p>
                      </div>
                    </div>
                    <span className="font-heading text-xs text-secondary">×{count}</span>
                  </div>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="cards" className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-foreground/20 bg-background/70 px-3 py-2 font-body text-lg">
              <span className="flex items-center gap-2 text-primary">
                <Spade className="size-4" />
                Unlocked Cards: {save.unlockedCards.length} / {CARD_POOL.length}
              </span>
              <span className="font-heading text-[10px] text-accent">
                ACTIVE DECK: {save.deck.length} CARDS
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {CARD_POOL.map((card) => {
                const unlocked = save.unlockedCards.includes(card.id);
                const inDeck = save.deck.includes(card.id);
                return (
                  <div
                    key={card.id}
                    className={cn(
                      "border-2 p-2.5",
                      unlocked
                        ? "border-primary/50 bg-background/80"
                        : "border-foreground/20 bg-background/40 opacity-55",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-heading text-[10px]" style={{ color: unlocked ? card.color : undefined }}>
                        {unlocked ? card.name : "LOCKED CARD"}
                      </span>
                      <div className="flex items-center gap-1">
                        {inDeck && (
                          <Badge className="border-accent bg-accent/20 text-[9px] text-accent">
                            DECK
                          </Badge>
                        )}
                        <Badge variant="outline" className="text-[9px]">
                          {card.cost}E
                        </Badge>
                      </div>
                    </div>
                    <p className="mt-1 font-body text-base text-muted-foreground">
                      {unlocked ? `${card.rarity} ${card.category} • ${card.description}` : "Unlock via Card Quest wins or boosters"}
                    </p>
                  </div>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="farm" className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-foreground/20 bg-background/70 px-3 py-2 font-body text-lg">
              <span className="flex items-center gap-2 text-accent">
                <Sprout className="size-4" />
                Farm Coins: {save.farm.coins}c
              </span>
              <span className="font-heading text-[10px]">
                AREAS: {save.farm.unlockedAreas} / {FARM_AREAS.length}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {FARM_AREAS.map((area) => {
                const unlocked = area.index < save.farm.unlockedAreas;
                return (
                  <div
                    key={area.index}
                    className={cn(
                      "border-2 p-2.5",
                      unlocked
                        ? "border-accent bg-accent/10"
                        : "border-foreground/20 bg-background/50 opacity-60",
                    )}
                  >
                    <p className="font-heading text-[10px]">{area.name}</p>
                    <p className="mt-1 font-body text-base text-muted-foreground">{area.subtitle}</p>
                    <p className="mt-1 font-heading text-[9px] text-accent">
                      {unlocked ? "UNLOCKED" : `LOCKED (${area.unlockCost}c)`}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="border-2 border-foreground/20 bg-background/70 p-3">
              <p className="font-heading text-[10px] text-secondary">GREENHOUSE UPGRADES</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge
                  variant={save.farm.upgrades.sprinkler ? "default" : "outline"}
                  className="text-[10px]"
                >
                  SPRINKLER: {save.farm.upgrades.sprinkler ? "OWNED" : "LOCKED"}
                </Badge>
                <Badge
                  variant={save.farm.upgrades.fertilizer ? "default" : "outline"}
                  className="text-[10px]"
                >
                  FERTILIZER: {save.farm.upgrades.fertilizer ? "OWNED" : "LOCKED"}
                </Badge>
                <Badge
                  variant={save.farm.upgrades.goldenHoe ? "default" : "outline"}
                  className="text-[10px]"
                >
                  GOLDEN HOE: {save.farm.upgrades.goldenHoe ? "OWNED" : "LOCKED"}
                </Badge>
              </div>
              <p className="mt-3 font-body text-lg text-muted-foreground">
                Active Crops Planted: {plantedPlots.length} plot(s)
                {plantedPlots.length > 0 &&
                  ` (${plantedPlots
                    .slice(0, 4)
                    .map((p) => getCropById(p.cropId)?.name ?? p.cropId)
                    .join(", ")}${plantedPlots.length > 4 ? "…" : ""})`}
              </p>
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter className="mt-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            CLOSE
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface SettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  crtEnabled: boolean;
  soundEnabled: boolean;
  onToggleCrt: () => void;
  onToggleSound: () => void;
  onResetSave: () => void;
  audio?: AudioApi;
}

export function SettingsModal({
  open,
  onOpenChange,
  crtEnabled,
  soundEnabled,
  onToggleCrt,
  onToggleSound,
  onResetSave,
  audio,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setConfirmReset(false);
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-[min(32rem,calc(100vw-2rem))] max-w-none bg-card p-5 sm:p-6">
        <DialogHeader className="space-y-2 border-b-2 border-foreground/20 pb-3">
          <DialogTitle className="flex items-center gap-2 font-heading text-base text-primary sm:text-lg">
            <Settings className="size-5 shrink-0" />
            ARCADE SETTINGS
          </DialogTitle>
          <DialogDescription className="font-body text-lg text-muted-foreground">
            Customize CRT display, chiptune audio, or manage your local save data.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4">
          <div className="flex items-center justify-between gap-4 border-2 border-foreground/25 bg-background/70 p-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 font-heading text-xs text-foreground">
                <Monitor className="size-4 text-secondary" />
                CRT SCANLINES
              </p>
              <p className="mt-1 font-body text-base text-muted-foreground">
                Toggle retro scanline overlay across the arcade.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={crtEnabled ? "default" : "outline"}
              onClick={() => {
                audio?.play("click");
                onToggleCrt();
              }}
            >
              {crtEnabled ? "ON" : "OFF"}
            </Button>
          </div>

          <div className="flex items-center justify-between gap-4 border-2 border-foreground/25 bg-background/70 p-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 font-heading text-xs text-foreground">
                {soundEnabled ? (
                  <Volume2 className="size-4 text-accent" />
                ) : (
                  <VolumeX className="size-4 text-muted-foreground" />
                )}
                CHIPTUNE AUDIO
              </p>
              <p className="mt-1 font-body text-base text-muted-foreground">
                Enable or mute Web Audio music and retro SFX.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={soundEnabled ? "secondary" : "outline"}
              onClick={onToggleSound}
            >
              {soundEnabled ? "ON" : "OFF"}
            </Button>
          </div>

          <div className="border-2 border-destructive/60 bg-destructive/10 p-3">
            <p className="flex items-center gap-2 font-heading text-xs text-destructive">
              <AlertTriangle className="size-4 shrink-0" />
              SAVE DATA MANAGEMENT
            </p>
            <p className="mt-1 font-body text-base text-muted-foreground">
              Resetting clears hero XP, gold, high scores, monsters, fish, cards, farm, and achievements.
            </p>

            {!confirmReset ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="mt-3 w-full"
                onClick={() => {
                  audio?.play("click");
                  setConfirmReset(true);
                }}
              >
                <RotateCcw className="size-4" />
                RESET SAVE DATA
              </Button>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    onResetSave();
                    setConfirmReset(false);
                    onOpenChange(false);
                  }}
                >
                  CONFIRM RESET
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    audio?.play("click");
                    setConfirmReset(false);
                  }}
                >
                  CANCEL
                </Button>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="mt-4">
          <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
            DONE
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
