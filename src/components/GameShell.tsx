import type { ReactNode } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Gamepad2,
  RotateCcw,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/8bit/card";
import type { ArcadeColor, AudioApi, Difficulty, HeroPerks } from "@/lib/arcadeTypes";
import { cn } from "@/lib/utils";

export interface GameShellProps {
  title: string;
  difficulty: Difficulty;
  color: ArcadeColor;
  icon: LucideIcon;
  controlsHint: string;
  perks: HeroPerks;
  clearTargetLabel?: string;
  bestScore?: number;
  cleared?: boolean;
  audio?: AudioApi;
  onBack: () => void;
  onRestart: () => void;
  children: ReactNode;
}

const CARD_THEME: Record<ArcadeColor, string> = {
  primary: "pixel-shadow-primary border-primary/60",
  secondary: "pixel-shadow-secondary border-secondary/60",
  accent: "pixel-shadow-accent border-accent/60",
};

const ICON_BOX_THEME: Record<ArcadeColor, string> = {
  primary: "border-primary bg-primary/15 text-primary",
  secondary: "border-secondary bg-secondary/15 text-secondary",
  accent: "border-accent bg-accent/15 text-accent",
};

const TITLE_THEME: Record<ArcadeColor, string> = {
  primary: "text-primary",
  secondary: "text-secondary",
  accent: "text-accent",
};

const DIFFICULTY_BADGE: Record<Difficulty, string> = {
  Easy: "bg-accent text-accent-foreground border-accent",
  Medium: "bg-secondary text-secondary-foreground border-secondary",
  Hard: "bg-destructive text-destructive-foreground border-destructive",
};

function formatPerkSummary(perks: HeroPerks): string | null {
  const parts: string[] = [];
  if (perks.bonusHp > 0) parts.push(`+${perks.bonusHp} HP`);
  if (perks.damageReduction > 0) parts.push(`-${perks.damageReduction} DMG`);
  if (perks.startingBlock > 0) parts.push(`+${perks.startingBlock} BLK`);
  return parts.length > 0 ? parts.join(" / ") : null;
}

export function GameShell({
  title,
  difficulty,
  color,
  icon: Icon,
  controlsHint,
  perks,
  clearTargetLabel,
  bestScore,
  cleared,
  audio,
  onBack,
  onRestart,
  children,
}: GameShellProps) {
  const perkSummary = formatPerkSummary(perks);

  return (
    <Card className={cn("min-w-0 bg-card", CARD_THEME[color])}>
      <CardHeader className="space-y-4 border-b-4 border-foreground/20 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={cn(
                "flex size-10 shrink-0 items-center justify-center border-4",
                ICON_BOX_THEME[color],
              )}
            >
              <Icon className="size-5" />
            </div>
            <div className="min-w-0">
              <CardTitle
                className={cn(
                  "truncate font-heading text-base sm:text-lg",
                  TITLE_THEME[color],
                )}
              >
                {title}
              </CardTitle>
              {clearTargetLabel && (
                <p className="mt-1 font-body text-base uppercase tracking-wide text-muted-foreground">
                  GOAL: {clearTargetLabel}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                audio?.play("click");
                onBack();
              }}
            >
              <ArrowLeft className="size-4" />
              ARCADE
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                audio?.play("click");
                onRestart();
              }}
            >
              <RotateCcw className="size-4" />
              RESTART
            </Button>
            {audio && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={audio.enabled ? "Mute sound" : "Unmute sound"}
                onClick={() => audio.toggle()}
              >
                {audio.enabled ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Badge className={cn("text-[10px]", DIFFICULTY_BADGE[difficulty])}>
            {difficulty.toUpperCase()}
          </Badge>

          {perkSummary && (
            <Badge
              variant="secondary"
              className="gap-1 bg-secondary/20 border-secondary text-secondary text-[10px]"
            >
              <Shield className="size-3" />
              PERK: {perkSummary}
            </Badge>
          )}

          {cleared && (
            <Badge className="gap-1 bg-accent text-accent-foreground border-accent text-[10px]">
              <CheckCircle2 className="size-3" />
              CLEARED
            </Badge>
          )}

          {bestScore !== undefined && bestScore > 0 && (
            <Badge
              variant="outline"
              className="gap-1 border-foreground/40 bg-background text-foreground text-[10px]"
            >
              <Trophy className="size-3 text-primary" />
              BEST: {bestScore}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2 border-2 border-foreground/30 bg-background/80 px-3 py-2 font-body text-base text-muted-foreground">
          <Gamepad2 className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 break-words">{controlsHint}</span>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">{children}</CardContent>
    </Card>
  );
}
