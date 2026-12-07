import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  AchievementStatus,
  HeroPerks,
  RewardPayload,
  SaveData,
  StorageLike,
} from "./arcadeTypes.ts";
import {
  ACHIEVEMENTS,
  applyGameReward,
  createDefaultSave,
  evaluateAchievements,
  getHeroPerks,
  loadSave,
  persistSave,
} from "./arcadeStoreLogic.ts";

export interface ArcadeSaveContextValue {
  save: SaveData;
  perks: HeroPerks;
  achievements: AchievementStatus[];
  addReward: (payload: RewardPayload) => SaveData;
  spendGold: (amount: number) => boolean;
  updateSave: (updater: (prev: SaveData) => SaveData) => void;
  updateHeroName: (name: string) => boolean;
  toggleSound: () => void;
  toggleCrt: () => void;
  resetSave: () => void;
}

const ArcadeSaveContext = createContext<ArcadeSaveContextValue | null>(null);

function getBrowserStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function ArcadeProvider({ children }: { children: ReactNode }) {
  const [save, setSave] = useState<SaveData>(() => loadSave(getBrowserStorage()));
  const saveRef = useRef<SaveData>(save);

  useEffect(() => {
    saveRef.current = save;
    persistSave(getBrowserStorage(), save);
  }, [save]);

  const commitSave = useCallback((next: SaveData) => {
    const withAchievements: SaveData = {
      ...next,
      achievements: evaluateAchievements(next),
    };
    saveRef.current = withAchievements;
    setSave(withAchievements);
    persistSave(getBrowserStorage(), withAchievements);
  }, []);

  const addReward = useCallback(
    (payload: RewardPayload): SaveData => {
      const next = applyGameReward(saveRef.current, payload);
      saveRef.current = next;
      setSave(next);
      persistSave(getBrowserStorage(), next);
      return next;
    },
    [],
  );

  const spendGold = useCallback(
    (amount: number): boolean => {
      if (!Number.isFinite(amount)) return false;
      const cost = Math.floor(amount);
      if (cost <= 0 || saveRef.current.hero.gold < cost) return false;
      commitSave({
        ...saveRef.current,
        hero: {
          ...saveRef.current.hero,
          gold: saveRef.current.hero.gold - cost,
        },
      });
      return true;
    },
    [commitSave],
  );

  const updateSave = useCallback(
    (updater: (prev: SaveData) => SaveData) => {
      commitSave(updater(saveRef.current));
    },
    [commitSave],
  );

  const updateHeroName = useCallback(
    (name: string): boolean => {
      const trimmed = name.trim().slice(0, 24);
      if (!trimmed) return false;
      commitSave({
        ...saveRef.current,
        hero: {
          ...saveRef.current.hero,
          name: trimmed,
        },
      });
      return true;
    },
    [commitSave],
  );

  const toggleSound = useCallback(() => {
    commitSave({
      ...saveRef.current,
      settings: {
        ...saveRef.current.settings,
        soundEnabled: !saveRef.current.settings.soundEnabled,
      },
    });
  }, [commitSave]);

  const toggleCrt = useCallback(() => {
    commitSave({
      ...saveRef.current,
      settings: {
        ...saveRef.current.settings,
        crtEnabled: !saveRef.current.settings.crtEnabled,
      },
    });
  }, [commitSave]);

  const resetSave = useCallback(() => {
    const fresh = createDefaultSave();
    saveRef.current = fresh;
    setSave(fresh);
    persistSave(getBrowserStorage(), fresh);
  }, []);

  const perks = useMemo(() => getHeroPerks(save), [save]);

  const achievements = useMemo<AchievementStatus[]>(() => {
    const unlockedSet = new Set(save.achievements);
    return ACHIEVEMENTS.map((def) => ({
      ...def,
      unlocked: unlockedSet.has(def.id),
    }));
  }, [save.achievements]);

  const value = useMemo<ArcadeSaveContextValue>(
    () => ({
      save,
      perks,
      achievements,
      addReward,
      spendGold,
      updateSave,
      updateHeroName,
      toggleSound,
      toggleCrt,
      resetSave,
    }),
    [
      save,
      perks,
      achievements,
      addReward,
      spendGold,
      updateSave,
      updateHeroName,
      toggleSound,
      toggleCrt,
      resetSave,
    ],
  );

  return <ArcadeSaveContext.Provider value={value}>{children}</ArcadeSaveContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useArcadeSave(): ArcadeSaveContextValue {
  const ctx = useContext(ArcadeSaveContext);
  if (!ctx) {
    throw new Error("useArcadeSave must be used within an ArcadeProvider");
  }
  return ctx;
}
