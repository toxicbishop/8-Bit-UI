import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Coins,
  Flame,
  Heart,
  Layers,
  PackageOpen,
  Play,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import { HealthBar } from "@/components/ui/8bit/health-bar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/8bit/tabs";
import type { GameProps } from "@/lib/arcadeTypes";
import { useGameKeys } from "@/lib/useGameKeys";
import {
  BOOSTER_PACK_COST,
  BOOSTER_PACK_SIZE,
  CARD_OPPONENTS,
  CARD_POOL,
  DECK_SIZE,
  DEFAULT_DECK,
  drawFromPiles,
  getCardById,
  isValidDeck,
  pickBoosterUnlockIds,
  resolveCardPlay,
  shuffleCards,
  type CardCombatState,
  type EnemyIntentDef,
} from "./cardQuestData";

type QuestPhase = "ready" | "player_turn" | "enemy_turn" | "won" | "lost";
type ActiveTab = "battle" | "deck";

interface CombatSession {
  phase: QuestPhase;
  opponentIndex: number;
  intentIndex: number;
  score: number;
  turn: number;
  combat: CardCombatState;
}

function createCombatForOpponent(
  deck: readonly string[],
  opponentIndex: number,
  playerHp: number,
  playerMaxHp: number,
  startingBlock: number,
): CardCombatState {
  const opponent = CARD_OPPONENTS[opponentIndex] ?? CARD_OPPONENTS[0];
  const shuffled = shuffleCards(deck);
  const drawRes = drawFromPiles(shuffled, [], 5);

  return {
    playerHp,
    playerMaxHp,
    playerBlock: startingBlock,
    energy: 3,
    maxEnergy: 3,
    weaponAtk: 0,
    enemyHp: opponent.maxHp,
    enemyMaxHp: opponent.maxHp,
    enemyBlock: 0,
    enemyWeaken: 0,
    hand: drawRes.drawn,
    drawPile: drawRes.drawPile,
    discardPile: drawRes.discardPile,
    cardsPlayed: 0,
  };
}

function currentEnemyIntent(opponentIndex: number, intentIndex: number): EnemyIntentDef {
  const opp = CARD_OPPONENTS[opponentIndex] ?? CARD_OPPONENTS[0];
  return opp.intents[intentIndex % opp.intents.length];
}

export function CardQuestGame({
  save,
  perks,
  audio,
  onReward,
  updateSave,
  spendGold,
}: GameProps) {
  const playerMaxHp = 38 + perks.bonusHp * 4;
  const validSavedDeck = isValidDeck(save.deck, save.unlockedCards)
    ? save.deck
    : [...DEFAULT_DECK];

  const [activeTab, setActiveTab] = useState<ActiveTab>("battle");
  const [draftDeck, setDraftDeck] = useState<string[]>(validSavedDeck);
  const [packReveal, setPackReveal] = useState<string[]>([]);
  const [combatLog, setCombatLog] = useState(
    "Press [1–5] or tap cards to play! Defeat all 3 duelists to clear Card Quest.",
  );

  const [session, setSession] = useState<CombatSession>(() => ({
    phase: "ready",
    opponentIndex: 0,
    intentIndex: 0,
    score: 0,
    turn: 1,
    combat: createCombatForOpponent(
      validSavedDeck,
      0,
      playerMaxHp,
      playerMaxHp,
      perks.startingBlock,
    ),
  }));

  const sessionRef = useRef<CombatSession>(session);
  const saveRef = useRef(save);
  const draftDeckRef = useRef<string[]>(validSavedDeck);
  const rewardedRef = useRef(false);
  const purchasingPackRef = useRef(false);
  const actionLockRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const activeTabRef = useRef<ActiveTab>("battle");

  useEffect(() => {
    saveRef.current = save;
    purchasingPackRef.current = false;
  }, [save]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    draftDeckRef.current = draftDeck;
  }, [draftDeck]);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, [clearTimer]);

  const commitSession = useCallback((next: CombatSession) => {
    sessionRef.current = next;
    setSession(next);
  }, []);

  const finishQuest = useCallback(
    (won: boolean, finalSession: CombatSession) => {
      if (rewardedRef.current) return;
      rewardedRef.current = true;

      const defeatedCount = won ? CARD_OPPONENTS.length : finalSession.opponentIndex;
      const finalScore =
        finalSession.score + (won ? finalSession.combat.playerHp * 8 : 0);

      let unlockedRewardNames: string[] = [];
      if (won) {
        const rewardIdsBox: { ids: string[] } = { ids: [] };
        updateSave((prev) => {
          const picked = pickBoosterUnlockIds(prev.unlockedCards, 2);
          rewardIdsBox.ids = picked;
          if (picked.length === 0) return prev;
          return {
            ...prev,
            unlockedCards: Array.from(new Set([...prev.unlockedCards, ...picked])),
          };
        });
        unlockedRewardNames = rewardIdsBox.ids
          .map((id) => getCardById(id)?.name)
          .filter((name): name is string => Boolean(name));
      }

      const xp = won
        ? 70 + Math.floor(finalSession.combat.playerHp / 2)
        : Math.min(35, 6 + defeatedCount * 10);
      const gold = won
        ? 38 + perks.bonusHp * 2
        : Math.min(18, defeatedCount * 5);

      audio.play(won ? "success" : "error");
      if (won) {
        setCombatLog(
          unlockedRewardNames.length > 0
            ? `CHAMPION VICTORY! Unlocked reward cards: ${unlockedRewardNames.join(", ")}!`
            : "CHAMPION VICTORY! Grand Archmage defeated!",
        );
      }

      onReward({
        gameId: "card",
        score: finalScore,
        xp,
        gold,
        cleared: won,
      });
    },
    [audio, onReward, perks.bonusHp, updateSave],
  );

  const startBattle = useCallback(() => {
    clearTimer();
    const deckToUse = isValidDeck(draftDeckRef.current, saveRef.current.unlockedCards)
      ? draftDeckRef.current
      : isValidDeck(saveRef.current.deck, saveRef.current.unlockedCards)
        ? saveRef.current.deck
        : [...DEFAULT_DECK];

    if (!isValidDeck(deckToUse, saveRef.current.unlockedCards)) {
      audio.play("error");
      setCombatLog("Deck must contain exactly 12 unlocked cards!");
      return;
    }

    rewardedRef.current = false;
    actionLockRef.current = false;
    const freshMaxHp = 38 + perks.bonusHp * 4;
    const next: CombatSession = {
      phase: "player_turn",
      opponentIndex: 0,
      intentIndex: 0,
      score: 0,
      turn: 1,
      combat: createCombatForOpponent(
        deckToUse,
        0,
        freshMaxHp,
        freshMaxHp,
        perks.startingBlock,
      ),
    };
    commitSession(next);
    setActiveTab("battle");
    audio.play("card");
    setCombatLog(
      `${CARD_OPPONENTS[0].name} challenges you! Spend 3 Energy to attack & block.`,
    );
  }, [audio, clearTimer, commitSession, perks.bonusHp, perks.startingBlock]);

  const handlePlayCard = useCallback(
    (handIndex: number) => {
      const s = sessionRef.current;
      if (actionLockRef.current || s.phase !== "player_turn") return;

      const result = resolveCardPlay(s.combat, handIndex);
      if (!result.played || !result.card) {
        audio.play("error");
        if (result.reason === "insufficient_energy") {
          setCombatLog(
            `Not enough Energy for ${result.card?.name ?? "card"} (Need ${result.card?.cost ?? 0}, have ${s.combat.energy}). Press [E] to End Turn.`,
          );
        }
        return;
      }

      audio.play("card");
      const opp = CARD_OPPONENTS[s.opponentIndex];

      // Check opponent defeated
      if (result.nextState.enemyHp <= 0) {
        const nextScore = s.score + opp.rewardScore;
        if (s.opponentIndex + 1 >= CARD_OPPONENTS.length) {
          const wonSession: CombatSession = {
            ...s,
            phase: "won",
            score: nextScore,
            combat: result.nextState,
          };
          commitSession(wonSession);
          finishQuest(true, wonSession);
          return;
        }

        // Advance to next opponent with +10 HP recovery
        const nextIdx = s.opponentIndex + 1;
        const nextOpp = CARD_OPPONENTS[nextIdx];
        const healedHp = Math.min(
          result.nextState.playerMaxHp,
          result.nextState.playerHp + 10,
        );
        const deckToUse = isValidDeck(
          draftDeckRef.current,
          saveRef.current.unlockedCards,
        )
          ? draftDeckRef.current
          : [...DEFAULT_DECK];

        const advanced: CombatSession = {
          phase: "player_turn",
          opponentIndex: nextIdx,
          intentIndex: 0,
          score: nextScore,
          turn: 1,
          combat: createCombatForOpponent(
            deckToUse,
            nextIdx,
            healedHp,
            result.nextState.playerMaxHp,
            perks.startingBlock,
          ),
        };
        commitSession(advanced);
        audio.play("levelup");
        setCombatLog(
          `Defeated ${opp.name} (+10 HP)! ${nextOpp.name} steps up!`,
        );
        return;
      }

      commitSession({
        ...s,
        score: s.score + result.damageDealt * 4 + result.blockGained * 2,
        combat: result.nextState,
      });

      const notes: string[] = [];
      if (result.damageDealt > 0) notes.push(`${result.damageDealt} DMG`);
      if (result.blockGained > 0) notes.push(`+${result.blockGained} BLK`);
      if (result.healed > 0) notes.push(`+${result.healed} HP`);
      if (result.card.atkBuff) notes.push(`+${result.card.atkBuff} ATK`);
      if (result.card.draw) notes.push(`Draw ${result.card.draw}`);
      setCombatLog(`Played ${result.card.name}: ${notes.join(" • ") || "Cast!"}`);
    },
    [audio, commitSession, finishQuest, perks.startingBlock],
  );

  const handleEndTurn = useCallback(() => {
    const s = sessionRef.current;
    if (actionLockRef.current || s.phase !== "player_turn") return;
    actionLockRef.current = true;

    const discardedState: CardCombatState = {
      ...s.combat,
      hand: [],
      discardPile: [...s.combat.discardPile, ...s.combat.hand],
    };

    const enemyPhaseSession: CombatSession = {
      ...s,
      phase: "enemy_turn",
      combat: discardedState,
    };
    commitSession(enemyPhaseSession);

    clearTimer();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const latest = sessionRef.current;
      if (latest.phase !== "enemy_turn") {
        actionLockRef.current = false;
        return;
      }

      const opp = CARD_OPPONENTS[latest.opponentIndex];
      const intent = currentEnemyIntent(latest.opponentIndex, latest.intentIndex);

      const rawAttack =
        intent.dmg > 0 ? Math.max(1, intent.dmg - latest.combat.enemyWeaken) : 0;
      const blocked = Math.min(latest.combat.playerBlock, rawAttack);
      const unblocked = rawAttack - blocked;
      const finalDamage =
        unblocked > 0 ? Math.max(1, unblocked - perks.damageReduction) : 0;
      const nextPlayerHp = Math.max(0, latest.combat.playerHp - finalDamage);
      const nextEnemyBlock = latest.combat.enemyBlock + intent.block;

      if (finalDamage > 0) {
        audio.play("hit");
      } else if (blocked > 0 || intent.block > 0) {
        audio.play("boost");
      }

      if (nextPlayerHp <= 0) {
        actionLockRef.current = false;
        const lostSession: CombatSession = {
          ...latest,
          phase: "lost",
          combat: {
            ...latest.combat,
            playerHp: 0,
            playerBlock: 0,
            enemyBlock: nextEnemyBlock,
            enemyWeaken: 0,
          },
        };
        commitSession(lostSession);
        setCombatLog(`${opp.name}'s ${intent.label} dealt ${finalDamage} DMG! Defeat.`);
        finishQuest(false, lostSession);
        return;
      }

      const drawRes = drawFromPiles(
        latest.combat.drawPile,
        latest.combat.discardPile,
        5,
      );

      actionLockRef.current = false;
      commitSession({
        ...latest,
        phase: "player_turn",
        intentIndex: latest.intentIndex + 1,
        turn: latest.turn + 1,
        combat: {
          ...latest.combat,
          playerHp: nextPlayerHp,
          playerBlock: 0,
          energy: latest.combat.maxEnergy,
          enemyBlock: nextEnemyBlock,
          enemyWeaken: 0,
          hand: drawRes.drawn,
          drawPile: drawRes.drawPile,
          discardPile: drawRes.discardPile,
        },
      });
      setCombatLog(
        `${opp.name} used ${intent.label}${
          rawAttack > 0
            ? ` (${blocked} blocked, ${finalDamage} HP taken)`
            : ` (+${intent.block} Block)`
        }. Your turn!`,
      );
    }, 340);
  }, [audio, clearTimer, commitSession, finishQuest, perks.damageReduction]);

  const toggleCardInDeck = useCallback(
    (cardId: string) => {
      if (!saveRef.current.unlockedCards.includes(cardId)) return;

      const current = draftDeckRef.current;
      let next: string[];
      if (current.includes(cardId)) {
        next = current.filter((id) => id !== cardId);
      } else {
        if (current.length >= DECK_SIZE) {
          audio.play("error");
          setCombatLog(`Deck already has ${DECK_SIZE} cards! Click a deck card to swap.`);
          return;
        }
        next = [...current, cardId];
      }

      draftDeckRef.current = next;
      setDraftDeck(next);
      audio.play("click");

      if (isValidDeck(next, saveRef.current.unlockedCards)) {
        updateSave((prev) => ({
          ...prev,
          deck: next,
        }));
      }
    },
    [audio, updateSave],
  );

  const resetStarterDeck = useCallback(() => {
    const starter = [...DEFAULT_DECK];
    draftDeckRef.current = starter;
    setDraftDeck(starter);
    audio.play("card");
    if (isValidDeck(starter, saveRef.current.unlockedCards)) {
      updateSave((prev) => ({
        ...prev,
        deck: starter,
      }));
    }
  }, [audio, updateSave]);

  const buyBoosterPack = useCallback(() => {
    if (purchasingPackRef.current) return;
    const remaining = CARD_POOL.filter(
      (c) => !saveRef.current.unlockedCards.includes(c.id),
    ).length;

    if (remaining === 0) {
      setCombatLog("All 24 Card Quest cards are already unlocked!");
      return;
    }

    if (saveRef.current.hero.gold < BOOSTER_PACK_COST) {
      audio.play("error");
      setCombatLog(`Need ${BOOSTER_PACK_COST} Hero Gold for a Booster Pack!`);
      return;
    }

    purchasingPackRef.current = true;
    if (!spendGold(BOOSTER_PACK_COST)) {
      purchasingPackRef.current = false;
      audio.play("error");
      setCombatLog("Not enough Hero Gold for a Booster Pack.");
      return;
    }

    const unlockedBox: { ids: string[] } = { ids: [] };
    updateSave((prev) => {
      const picked = pickBoosterUnlockIds(prev.unlockedCards, BOOSTER_PACK_SIZE);
      unlockedBox.ids = picked;
      if (picked.length === 0) return prev;
      return {
        ...prev,
        unlockedCards: Array.from(new Set([...prev.unlockedCards, ...picked])),
      };
    });

    const names = unlockedBox.ids
      .map((id) => getCardById(id)?.name)
      .filter((name): name is string => Boolean(name));

    setPackReveal(names);
    audio.play("collect");
    setCombatLog(
      names.length > 0
        ? `Booster Pack opened! Unlocked: ${names.join(" & ")}!`
        : "Booster Pack opened!",
    );
  }, [audio, spendGold, updateSave]);

  useGameKeys(
    (event) => {
      if (activeTabRef.current !== "battle") return;
      const key = event.key.toLowerCase();
      const s = sessionRef.current;

      if (key >= "1" && key <= "5") {
        const idx = Number(key) - 1;
        if (s.phase === "player_turn" && idx < s.combat.hand.length) {
          event.preventDefault();
          handlePlayCard(idx);
        }
      } else if (key === "e") {
        if (s.phase === "player_turn") {
          event.preventDefault();
          handleEndTurn();
        }
      } else if (key === " " || key === "enter") {
        if (s.phase === "ready" || s.phase === "won" || s.phase === "lost") {
          event.preventDefault();
          startBattle();
        }
      }
    },
    true,
  );

  const opponent = CARD_OPPONENTS[session.opponentIndex] ?? CARD_OPPONENTS[0];
  const intent = currentEnemyIntent(session.opponentIndex, session.intentIndex);
  const effectiveIntentDmg =
    intent.dmg > 0 ? Math.max(1, intent.dmg - session.combat.enemyWeaken) : 0;
  const deckIsValid = isValidDeck(draftDeck, save.unlockedCards);
  const lockedCount = CARD_POOL.filter(
    (c) => !save.unlockedCards.includes(c.id),
  ).length;

  return (
    <div className="space-y-4">
      {/* Top Status Bar */}
      <div className="grid grid-cols-1 gap-3 border-4 border-foreground/30 bg-background/90 p-3 sm:grid-cols-2 sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="gap-1 border-amber-400 bg-amber-500/20 text-[10px] text-amber-300">
            <Coins className="size-3" /> GOLD: {save.hero.gold}
          </Badge>
          <Badge className="gap-1 border-secondary bg-secondary/20 text-[10px] text-secondary">
            <Layers className="size-3" /> CARDS {save.unlockedCards.length}/{CARD_POOL.length}
          </Badge>
          {(session.phase === "won" || save.records.card.cleared) && (
            <Badge className="gap-1 border-accent bg-accent text-[10px] text-accent-foreground">
              <CheckCircle2 className="size-3" /> CLEARED
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <Badge className="border-primary bg-primary/20 text-[10px] text-primary">
            SCORE {session.score}
          </Badge>
          <Badge variant="outline" className="text-[10px]">
            FOE {session.opponentIndex + 1}/{CARD_OPPONENTS.length}
          </Badge>
        </div>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          setActiveTab(v as ActiveTab);
          audio.play("click");
        }}
        className="w-full"
      >
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="battle" className="font-heading text-xs">
            <Swords className="mr-1.5 size-3.5" /> DUEL ARENA
          </TabsTrigger>
          <TabsTrigger value="deck" className="font-heading text-xs">
            <Layers className="mr-1.5 size-3.5" /> DECK ({draftDeck.length}/12) &amp; SHOP
          </TabsTrigger>
        </TabsList>

        <TabsContent value="battle" className="mt-4 space-y-4">
          {/* Combat Arena */}
          <div className="grid grid-cols-1 gap-3 border-4 border-foreground/40 bg-card p-3 sm:grid-cols-2">
            {/* Hero Panel */}
            <div className="space-y-2 border-2 border-foreground/25 bg-background/80 p-3">
              <div className="flex items-center justify-between font-heading text-xs">
                <span className="flex items-center gap-1.5 text-red-400">
                  <Heart className="size-3.5" /> HERO {session.combat.playerHp}/
                  {session.combat.playerMaxHp}
                </span>
                <div className="flex items-center gap-1.5">
                  {session.combat.playerBlock > 0 && (
                    <Badge className="gap-1 border-sky-400 bg-sky-500/20 text-[9px] text-sky-300">
                      <Shield className="size-3" /> {session.combat.playerBlock}
                    </Badge>
                  )}
                  {session.combat.weaponAtk > 0 && (
                    <Badge className="gap-1 border-orange-400 bg-orange-500/20 text-[9px] text-orange-300">
                      <Flame className="size-3" /> +{session.combat.weaponAtk} ATK
                    </Badge>
                  )}
                </div>
              </div>
              <HealthBar
                value={session.combat.playerHp}
                max={session.combat.playerMaxHp}
                variant="retro"
                className="h-3.5"
                progressBg="bg-red-500"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-heading text-[10px]">
                <span className="flex items-center gap-1 text-amber-300">
                  <Zap className="size-3.5" /> ENERGY {session.combat.energy}/
                  {session.combat.maxEnergy}
                </span>
                <span className="text-muted-foreground">
                  DRAW {session.combat.drawPile.length} • DISC{" "}
                  {session.combat.discardPile.length}
                </span>
              </div>
            </div>

            {/* Opponent Panel */}
            <div className="space-y-2 border-2 border-foreground/25 bg-background/80 p-3">
              <div className="flex items-center justify-between font-heading text-xs">
                <span style={{ color: opponent.color }}>
                  {opponent.name.toUpperCase()}
                </span>
                <div className="flex items-center gap-1.5">
                  {session.combat.enemyBlock > 0 && (
                    <Badge className="gap-1 border-slate-400 bg-slate-500/20 text-[9px] text-slate-200">
                      <Shield className="size-3" /> {session.combat.enemyBlock}
                    </Badge>
                  )}
                  <span className="text-red-400">
                    {session.combat.enemyHp}/{session.combat.enemyMaxHp}
                  </span>
                </div>
              </div>
              <HealthBar
                value={session.combat.enemyHp}
                max={session.combat.enemyMaxHp}
                variant="retro"
                className="h-3.5"
                progressBg="bg-purple-500"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="font-body text-sm text-muted-foreground">
                  {opponent.title}
                </span>
                <Badge
                  className={
                    intent.dmg > 0
                      ? "border-red-400 bg-red-500/20 text-[9px] text-red-300"
                      : "border-sky-400 bg-sky-500/20 text-[9px] text-sky-300"
                  }
                >
                  INTENT: {intent.label}
                  {effectiveIntentDmg > 0 ? ` (${effectiveIntentDmg} DMG)` : ""}
                  {intent.block > 0 ? ` (+${intent.block} BLK)` : ""}
                </Badge>
              </div>
            </div>
          </div>

          {/* Ready / Won / Lost Overlay Banner or Active Hand */}
          {session.phase === "ready" ? (
            <div className="flex flex-col items-center gap-3 border-4 border-primary/50 bg-background/90 p-5 text-center">
              <p className="font-heading text-base text-primary">CARD QUEST ARENA</p>
              <p className="max-w-lg font-body text-lg text-foreground/90">
                Play Heroes, Weapons &amp; Spells with 3 Energy per turn. Build your
                12-card deck or open Hero Gold Booster Packs in the Deck tab!
              </p>
              <Button type="button" disabled={!deckIsValid} onClick={startBattle}>
                <Play className="size-4" />{" "}
                {deckIsValid ? "DEAL HAND & DUEL" : "FINISH 12-CARD DECK FIRST"}
              </Button>
            </div>
          ) : session.phase === "won" || session.phase === "lost" ? (
            <div className="flex flex-col items-center gap-3 border-4 border-foreground/40 bg-background/90 p-5 text-center">
              {session.phase === "won" ? (
                <Trophy className="size-10 text-accent" />
              ) : (
                <Skull className="size-10 text-destructive" />
              )}
              <p
                className={
                  session.phase === "won"
                    ? "font-heading text-base text-accent sm:text-lg"
                    : "font-heading text-base text-destructive sm:text-lg"
                }
              >
                {session.phase === "won" ? "GRAND DUELIST VICTORY!" : "DEFEATED IN DUEL"}
              </p>
              <p className="font-body text-xl text-foreground">
                Score: {session.score} • Opponent {session.opponentIndex + 1}/
                {CARD_OPPONENTS.length}
              </p>
              <p className="font-body text-base text-muted-foreground">{combatLog}</p>
              <Button type="button" disabled={!deckIsValid} onClick={startBattle}>
                <RotateCcw className="size-4" /> PLAY NEW QUEST
              </Button>
            </div>
          ) : (
            <div className="space-y-3 border-4 border-foreground/40 bg-background/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-body text-lg text-foreground">{combatLog}</span>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={session.phase !== "player_turn"}
                  onClick={handleEndTurn}
                >
                  [E] END TURN
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                {session.combat.hand.map((cardId, idx) => {
                  const card = getCardById(cardId);
                  if (!card) return null;
                  const canAfford =
                    session.phase === "player_turn" &&
                    session.combat.energy >= card.cost;
                  return (
                    <button
                      key={`${cardId}-${idx}`}
                      type="button"
                      disabled={!canAfford}
                      onClick={() => handlePlayCard(idx)}
                      className={`flex min-h-32 flex-col justify-between gap-2 border-2 p-2.5 text-left transition-transform ${
                        canAfford
                          ? "border-foreground/60 bg-card hover:-translate-y-1 hover:border-primary"
                          : "border-foreground/20 bg-card/40 opacity-55"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <Badge
                            className="border-amber-400 bg-amber-500/20 px-1.5 py-0 text-[9px] text-amber-300"
                          >
                            {card.cost}E
                          </Badge>
                          <span className="font-heading text-[9px] text-muted-foreground">
                            [{idx + 1}]
                          </span>
                        </div>
                        <p
                          className="font-heading text-[10px] leading-snug"
                          style={{ color: card.color }}
                        >
                          {card.name}
                        </p>
                      </div>
                      <p className="font-body text-sm leading-tight text-foreground/90">
                        {card.description}
                      </p>
                      <span className="font-heading text-[8px] uppercase text-muted-foreground">
                        {card.category}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="font-body text-sm text-muted-foreground">
                Keys: 1–5 Play Hand Card • E End Turn • Switch to Deck &amp; Shop tab to customize!
              </p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="deck" className="mt-4 space-y-4">
          {/* Booster Pack Shop */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-4 border-amber-400/50 bg-card p-3">
            <div className="space-y-1">
              <p className="flex items-center gap-1.5 font-heading text-xs text-amber-300">
                <PackageOpen className="size-4" /> HERO GOLD BOOSTER PACK
              </p>
              <p className="font-body text-base text-muted-foreground">
                Spend {BOOSTER_PACK_COST} Hero Gold to unlock {BOOSTER_PACK_SIZE} new
                cards ({lockedCount} remaining in pool).
              </p>
              {packReveal.length > 0 && (
                <p className="flex items-center gap-1 font-body text-base text-accent">
                  <Sparkles className="size-4" /> Latest Pack: {packReveal.join(", ")}
                </p>
              )}
            </div>
            <Button
              type="button"
              disabled={lockedCount === 0 || save.hero.gold < BOOSTER_PACK_COST}
              onClick={buyBoosterPack}
            >
              <Coins className="size-4" />
              {lockedCount === 0
                ? "ALL UNLOCKED"
                : `BUY PACK (${BOOSTER_PACK_COST}g)`}
            </Button>
          </div>

          {/* Deck Builder */}
          <div className="space-y-3 border-4 border-foreground/40 bg-background/80 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-xs text-secondary">
                  ACTIVE DECK BUILDER ({draftDeck.length}/{DECK_SIZE})
                </h3>
                <p className="font-body text-sm text-muted-foreground">
                  {deckIsValid
                    ? "Valid 12-card deck saved! Click cards below to swap."
                    : `Select ${DECK_SIZE - draftDeck.length} more unlocked card(s) to save deck.`}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={resetStarterDeck}
              >
                RESET STARTER 12
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {CARD_POOL.map((card) => {
                const unlocked = save.unlockedCards.includes(card.id);
                const inDeck = draftDeck.includes(card.id);
                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => toggleCardInDeck(card.id)}
                    className={`flex flex-col justify-between gap-1.5 border-2 p-2 text-left transition-colors ${
                      !unlocked
                        ? "border-foreground/15 bg-background/30 opacity-45"
                        : inDeck
                          ? "border-accent bg-accent/15"
                          : "border-foreground/30 bg-card hover:border-primary"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="truncate font-heading text-[9px]"
                        style={{ color: card.color }}
                      >
                        {card.name}
                      </span>
                      <Badge variant="outline" className="px-1 py-0 text-[8px]">
                        {card.cost}E
                      </Badge>
                    </div>
                    <p className="font-body text-sm leading-tight text-muted-foreground">
                      {card.description}
                    </p>
                    <div className="flex items-center justify-between font-heading text-[8px]">
                      <span className="uppercase text-muted-foreground">
                        {card.rarity}
                      </span>
                      <span
                        className={
                          !unlocked
                            ? "text-muted-foreground"
                            : inDeck
                              ? "text-accent"
                              : "text-primary"
                        }
                      >
                        {!unlocked ? "LOCKED" : inDeck ? "IN DECK ✓" : "+ ADD"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default CardQuestGame;
