import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Coins,
  Gamepad2,
  Package,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  User,
} from "lucide-react";
import { InventoryModal, SettingsModal } from "@/components/ArcadeModals";
import { GameHub } from "@/components/GameHub";
import { PixelAvatar } from "@/components/PixelAvatar";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/8bit/card";
import { HealthBar } from "@/components/ui/8bit/health-bar";
import { Input } from "@/components/ui/8bit/input";
import { XpBar } from "@/components/ui/8bit/xp-bar";
import { GAMES } from "@/games/registry";
import { ArcadeProvider, useArcadeSave } from "@/lib/arcadeStore";
import type { AudioApi, GameId } from "@/lib/arcadeTypes";
import { useRetroAudio } from "@/lib/retroAudio";
import { cn } from "@/lib/utils";

type ToastType = "info" | "success" | "warning" | "error";

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

function ArcadeShell() {
  const {
    save,
    perks,
    achievements,
    updateHeroName,
    toggleSound,
    toggleCrt,
    resetSave,
  } = useArcadeSave();

  const rawAudio = useRetroAudio(save.settings.soundEnabled);

  const [selectedGameId, setSelectedGameId] = useState<GameId | null>(null);
  const [nameInput, setNameInput] = useState(save.hero.name);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toastTimersRef = useRef<number[]>([]);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((message: string, type: ToastType = "info") => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current.slice(-4), { id, message, type }]);
    const timerId = window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
      toastTimersRef.current = toastTimersRef.current.filter((t) => t !== timerId);
    }, 3200);
    toastTimersRef.current.push(timerId);
  }, []);

  useEffect(() => {
    return () => {
      for (const timerId of toastTimersRef.current) {
        window.clearTimeout(timerId);
      }
      toastTimersRef.current = [];
    };
  }, []);

  const { toggle: toggleRawAudio } = rawAudio;

  const handleToggleSound = useCallback(() => {
    toggleRawAudio();
    toggleSound();
  }, [toggleRawAudio, toggleSound]);

  const audio: AudioApi = useMemo(
    () => ({
      enabled: rawAudio.enabled,
      play: rawAudio.play,
      music: rawAudio.music,
      stopMusic: rawAudio.stopMusic,
      toggle: handleToggleSound,
      getAudioClock: rawAudio.getAudioClock,
    }),
    [handleToggleSound, rawAudio],
  );

  const clearedCount = useMemo(
    () => GAMES.filter((game) => save.records[game.id]?.cleared).length,
    [save.records],
  );

  const totalPlays = useMemo(
    () => GAMES.reduce((sum, game) => sum + (save.records[game.id]?.plays ?? 0), 0),
    [save.records],
  );

  const unlockedAchievementCount = useMemo(
    () => achievements.filter((a) => a.unlocked).length,
    [achievements],
  );

  const nextQuest = useMemo(
    () => GAMES.find((game) => !save.records[game.id]?.cleared) ?? GAMES[0],
    [save.records],
  );

  const handleUpdateProfile = () => {
    if (!nameInput.trim()) {
      audio.play("error");
      showToast("Name cannot be empty!", "error");
      return;
    }
    const ok = updateHeroName(nameInput);
    if (ok) {
      audio.play("success");
      showToast(`Profile name updated to ${nameInput.trim().slice(0, 24)}`, "success");
    }
  };

  const handleGoArcade = () => {
    audio.play("click");
    setSelectedGameId(null);
  };

  const handleOpenProfile = () => {
    audio.play("click");
    setSelectedGameId(null);
    window.requestAnimationFrame(() => {
      nameInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      nameInputRef.current?.focus();
    });
  };

  const handleResetSave = () => {
    if (!rawAudio.enabled) {
      rawAudio.toggle();
    }
    resetSave();
    setNameInput("Hero");
    setSelectedGameId(null);
    showToast("Save data reset to fresh adventure.", "warning");
  };

  return (
    <div
      className={cn(
        save.settings.crtEnabled && "crt",
        "min-h-screen overflow-x-hidden bg-background p-3 font-body text-foreground selection:bg-primary selection:text-white sm:p-4 md:p-6",
      )}
    >
      <div
        className="fixed right-3 top-3 z-50 w-[min(24rem,calc(100vw-1.5rem))] space-y-2"
        aria-live="polite"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              "break-words border-4 bg-background p-3 font-heading text-xs sm:p-4 sm:text-sm",
              toast.type === "error"
                ? "border-destructive text-destructive"
                : toast.type === "success"
                  ? "border-accent text-accent"
                  : toast.type === "warning"
                    ? "border-yellow-500 text-yellow-500"
                    : "border-primary text-primary",
            )}
          >
            {toast.message}
          </div>
        ))}
      </div>

      <header className="mx-auto mb-8 flex max-w-6xl flex-wrap items-center justify-between gap-3 border-b-4 border-foreground/20 pb-4 sm:mb-10">
        <button
          type="button"
          onClick={handleGoArcade}
          className="flex min-w-0 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Gamepad2 className="size-7 shrink-0 text-primary sm:size-8" />
          <h1 className="truncate font-heading text-lg tracking-tighter text-primary sm:text-xl md:text-3xl">
            8-BIT ADVENTURE
          </h1>
        </button>

        <nav
          aria-label="Primary navigation"
          className="flex flex-wrap items-center gap-3 font-body text-lg uppercase tracking-wider sm:gap-5 sm:text-xl"
        >
          <button
            type="button"
            onClick={handleGoArcade}
            className="hover:text-primary focus-visible:outline-none focus-visible:underline"
          >
            Arcade
          </button>
          <button
            type="button"
            onClick={() => {
              audio.play("click");
              setInventoryOpen(true);
            }}
            className="flex items-center gap-1.5 hover:text-secondary focus-visible:outline-none focus-visible:underline"
          >
            <Package className="size-4" />
            Inventory
          </button>
          <Badge className="border-2 border-primary-foreground bg-primary text-xs text-primary-foreground sm:text-sm">
            {clearedCount} / 15 CLEARED
          </Badge>
        </nav>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Open profile"
            onClick={handleOpenProfile}
          >
            <User className="size-6" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Open settings"
            onClick={() => {
              audio.play("click");
              setSettingsOpen(true);
            }}
          >
            <Settings className="size-6" />
          </Button>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-6 xl:grid-cols-12 xl:gap-8">
        <aside className="space-y-6 xl:col-span-4">
          <Card className="min-w-0 border-4 border-foreground pixel-shadow-secondary">
            <CardHeader className="min-w-0 text-center">
              <div className="relative mx-auto mb-4 h-32 w-32 border-4 border-secondary bg-secondary/20 p-1.5">
                <PixelAvatar name={save.hero.name} />
                <div className="absolute -bottom-4 -right-4 border-2 border-foreground bg-secondary px-3 py-1 font-heading text-sm text-secondary-foreground sm:text-base">
                  LVL {save.hero.level}
                </div>
              </div>
              <CardTitle className="mt-4 break-words font-heading text-xl text-secondary">
                {save.hero.name}
              </CardTitle>
              <CardDescription className="mt-2 break-words text-lg">
                Paladin of the Digital Realm
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              <div>
                <div className="mb-2 flex justify-between text-xl uppercase">
                  <span className="text-primary">Health</span>
                  <span>
                    {save.hero.hp}/{save.hero.maxHp}
                  </span>
                </div>
                <HealthBar
                  value={save.hero.hp}
                  max={save.hero.maxHp}
                  variant="retro"
                  className="h-5"
                  progressBg="bg-primary"
                />
              </div>

              <div>
                <div className="mb-2 flex justify-between text-xl uppercase">
                  <span className="text-accent">Experience</span>
                  <span>{save.hero.xp}/100 XP</span>
                </div>
                <XpBar
                  value={save.hero.xp}
                  max={100}
                  variant="retro"
                  className="h-5"
                  progressBg="bg-accent"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 border-t-2 border-foreground/20 pt-3">
                <div className="border-2 border-foreground/25 bg-background/70 p-2.5">
                  <span className="flex items-center gap-1.5 font-heading text-[10px] text-secondary">
                    <Shield className="size-3.5" />
                    DEFENSE
                  </span>
                  <p className="mt-1 font-heading text-sm text-foreground">
                    {save.hero.defense}
                  </p>
                </div>

                <div className="border-2 border-foreground/25 bg-background/70 p-2.5">
                  <span className="flex items-center gap-1.5 font-heading text-[10px] text-yellow-400">
                    <Coins className="size-3.5" />
                    GOLD
                  </span>
                  <p className="mt-1 font-heading text-sm text-yellow-300">
                    {save.hero.gold}G
                  </p>
                </div>
              </div>

              <div className="border-2 border-secondary/40 bg-secondary/10 p-3">
                <p className="font-heading text-[10px] text-secondary">ACTIVE HERO PERKS</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge variant="outline" className="border-primary/60 text-[10px] text-primary">
                    +{perks.bonusHp} HP
                  </Badge>
                  <Badge variant="outline" className="border-accent/60 text-[10px] text-accent">
                    -{perks.damageReduction} DMG
                  </Badge>
                  <Badge variant="outline" className="border-secondary/60 text-[10px] text-secondary">
                    +{perks.startingBlock} BLK
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="min-w-0 border-4 border-foreground pixel-shadow-accent">
            <CardHeader className="min-w-0">
              <CardTitle className="flex min-w-0 flex-wrap items-center justify-between gap-2 break-words font-heading text-base text-accent sm:text-lg">
                <span className="flex items-center gap-2">
                  <Trophy className="size-5 shrink-0" />
                  ACHIEVEMENTS
                </span>
                <span className="font-heading text-xs">
                  {unlockedAchievementCount}/{achievements.length}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-2.5">
              {achievements.map((achievement) => (
                <button
                  type="button"
                  key={achievement.id}
                  onClick={() => {
                    audio.play("click");
                    showToast(
                      `${achievement.title}: ${achievement.description} (${
                        achievement.unlocked ? "Unlocked" : "Locked"
                      })`,
                      achievement.unlocked ? "success" : "warning",
                    );
                  }}
                  aria-label={`${achievement.title} (${achievement.unlocked ? "Unlocked" : "Locked"})`}
                  className={cn(
                    "aspect-square min-w-0 overflow-hidden border-4 bg-background p-1.5 text-center transition-colors",
                    achievement.unlocked
                      ? "border-accent text-accent hover:bg-accent/10"
                      : "border-foreground/25 text-muted-foreground opacity-45 hover:opacity-75",
                  )}
                >
                  <div className="text-lg leading-none" aria-hidden="true">
                    {achievement.unlocked ? achievement.icon : "?"}
                  </div>
                  <span className="mt-1 hidden truncate font-heading text-[8px] sm:block">
                    {achievement.title}
                  </span>
                </button>
              ))}
            </CardContent>
          </Card>
        </aside>

        <section className="min-w-0 space-y-8 xl:col-span-8">
          <div className="flex flex-col items-end gap-4 border-4 border-foreground bg-card p-6 pixel-shadow-primary md:flex-row">
            <div className="w-full flex-1 space-y-3">
              <label
                htmlFor="character-name"
                className="font-body text-xl uppercase tracking-wider text-primary"
              >
                Change Character Name
              </label>
              <Input
                ref={nameInputRef}
                id="character-name"
                value={nameInput}
                onChange={(event) => setNameInput(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && handleUpdateProfile()}
                placeholder="Enter new name..."
                className="h-14 border-4 border-foreground bg-background text-2xl"
              />
            </div>
            <Button
              type="button"
              onClick={handleUpdateProfile}
              className="h-14 w-full bg-primary px-8 text-primary-foreground md:w-auto"
            >
              UPDATE
            </Button>
          </div>

          <GameHub
            selectedGameId={selectedGameId}
            onSelectGame={setSelectedGameId}
            audio={audio}
            onToast={showToast}
          />

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Card className="min-w-0 border-4 border-foreground pixel-shadow-accent">
              <CardHeader className="min-w-0">
                <CardTitle className="flex items-center gap-2 break-words font-heading text-base text-accent sm:text-lg">
                  <Sparkles className="size-5 shrink-0" />
                  NEXT QUEST
                </CardTitle>
                <CardDescription className="mt-2 break-words text-xl">
                  {clearedCount >= 15
                    ? `All 15 games cleared! Replay ${nextQuest.title} for a new high score.`
                    : `Next up: #${nextQuest.number} ${nextQuest.title} — ${nextQuest.clearTargetLabel}.`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  type="button"
                  className="w-full bg-accent text-accent-foreground"
                  onClick={() => {
                    audio.play("click");
                    setSelectedGameId(nextQuest.id);
                  }}
                >
                  PLAY {nextQuest.title}
                </Button>
              </CardContent>
            </Card>

            <Card className="min-w-0 border-4 border-primary">
              <CardHeader className="min-w-0">
                <CardTitle className="break-words font-heading text-base text-primary sm:text-lg">
                  ARCADE STATUS
                </CardTitle>
                <CardDescription className="mt-2 break-words text-xl">
                  {totalPlays} runs completed • {save.monsters.length}/8 monsters •{" "}
                  {Object.keys(save.fish).length}/8 fish species • {save.unlockedCards.length} cards
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="break-words font-heading text-sm text-primary">
                  15 GAME MODES // {clearedCount} CLEARED
                </p>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>

      <footer className="mx-auto mt-16 max-w-6xl border-t-4 border-foreground/20 pb-8 pt-6 text-center font-body text-sm uppercase tracking-[0.08em] text-muted-foreground sm:text-xl sm:tracking-[0.2em]">
        © 2026 8-BIT ADVENTURE // 15-GAME RETRO ARCADE
      </footer>

      <InventoryModal
        open={inventoryOpen}
        onOpenChange={setInventoryOpen}
        save={save}
        audio={audio}
      />

      <SettingsModal
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        crtEnabled={save.settings.crtEnabled}
        soundEnabled={save.settings.soundEnabled}
        onToggleCrt={toggleCrt}
        onToggleSound={handleToggleSound}
        onResetSave={handleResetSave}
        audio={audio}
      />
    </div>
  );
}

export default function App() {
  return (
    <ArcadeProvider>
      <ArcadeShell />
    </ArcadeProvider>
  );
}
