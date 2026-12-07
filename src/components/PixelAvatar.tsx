import { useMemo } from "react";
import { cn } from "@/lib/utils";

export interface PixelAvatarProps {
  name: string;
  className?: string;
}

const SKIN_PALETTE = ["#f6d5b0", "#eac096", "#c68b59", "#8d5524", "#fde2c4"] as const;
const ARMOR_PALETTE = ["#e11d48", "#0284c7", "#65a30d", "#d97706", "#7c3aed", "#0d9488"] as const;
const TRIM_PALETTE = ["#facc15", "#38bdf8", "#a3e635", "#f97316", "#e2e8f0"] as const;
const HAIR_PALETTE = ["#1e293b", "#7c2d12", "#facc15", "#dc2626", "#6d28d9", "#0f766e"] as const;
const BG_PALETTE = ["#0f172a", "#172554", "#14532d", "#3b0764", "#450a0a"] as const;

function hashString(input: string): number {
  const normalized = input.trim().toLowerCase() || "hero";
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function PixelAvatar({ name, className }: PixelAvatarProps) {
  const traits = useMemo(() => {
    const h = hashString(name);
    const skin = SKIN_PALETTE[h % SKIN_PALETTE.length];
    const armor = ARMOR_PALETTE[(h >>> 4) % ARMOR_PALETTE.length];
    const trim = TRIM_PALETTE[(h >>> 8) % TRIM_PALETTE.length];
    const hair = HAIR_PALETTE[(h >>> 12) % HAIR_PALETTE.length];
    const bg = BG_PALETTE[(h >>> 16) % BG_PALETTE.length];
    const helmStyle = (h >>> 20) % 3; // 0: horned helm, 1: crown/crest, 2: hood/hair
    const eyeColor = (h >>> 23) % 2 === 0 ? "#0f172a" : "#1e1b4b";
    return { skin, armor, trim, hair, bg, helmStyle, eyeColor };
  }, [name]);

  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      role="img"
      aria-label={`${name || "Hero"} pixel avatar`}
      className={cn("h-full w-full select-none", className)}
    >
      {/* Background */}
      <rect x="0" y="0" width="16" height="16" fill={traits.bg} />
      <rect x="1" y="1" width="14" height="14" fill={traits.bg} stroke={traits.trim} strokeWidth="0.4" opacity="0.35" />

      {/* Cape / Shoulders */}
      <rect x="2" y="12" width="12" height="4" fill={traits.armor} />
      <rect x="4" y="12" width="8" height="4" fill={traits.armor} />
      <rect x="3" y="12" width="2" height="1" fill={traits.trim} />
      <rect x="11" y="12" width="2" height="1" fill={traits.trim} />
      {/* Chest Emblem */}
      <rect x="7" y="13" width="2" height="2" fill={traits.trim} />

      {/* Neck */}
      <rect x="6" y="11" width="4" height="1" fill={traits.skin} />

      {/* Head Base */}
      <rect x="4" y="4" width="8" height="7" fill={traits.skin} />
      <rect x="3" y="6" width="1" height="3" fill={traits.skin} />
      <rect x="12" y="6" width="1" height="3" fill={traits.skin} />

      {/* Eyes */}
      <rect x="5" y="7" width="2" height="2" fill="#f8fafc" />
      <rect x="9" y="7" width="2" height="2" fill="#f8fafc" />
      <rect x="6" y="7" width="1" height="2" fill={traits.eyeColor} />
      <rect x="10" y="7" width="1" height="2" fill={traits.eyeColor} />

      {/* Mouth / Chin */}
      <rect x="7" y="10" width="2" height="1" fill="#b45309" opacity="0.55" />

      {/* Hair / Helmet */}
      {traits.helmStyle === 0 && (
        <>
          <rect x="4" y="3" width="8" height="2" fill={traits.armor} />
          <rect x="3" y="4" width="1" height="3" fill={traits.armor} />
          <rect x="12" y="4" width="1" height="3" fill={traits.armor} />
          <rect x="2" y="2" width="2" height="2" fill={traits.trim} />
          <rect x="12" y="2" width="2" height="2" fill={traits.trim} />
          <rect x="7" y="4" width="2" height="2" fill={traits.trim} />
        </>
      )}

      {traits.helmStyle === 1 && (
        <>
          <rect x="4" y="4" width="8" height="2" fill={traits.hair} />
          <rect x="5" y="2" width="1" height="2" fill={traits.trim} />
          <rect x="7" y="1" width="2" height="3" fill={traits.trim} />
          <rect x="10" y="2" width="1" height="2" fill={traits.trim} />
          <rect x="4" y="3" width="8" height="1" fill={traits.trim} />
        </>
      )}

      {traits.helmStyle === 2 && (
        <>
          <rect x="4" y="2" width="8" height="3" fill={traits.hair} />
          <rect x="3" y="3" width="2" height="3" fill={traits.hair} />
          <rect x="11" y="3" width="2" height="3" fill={traits.hair} />
          <rect x="4" y="5" width="8" height="1" fill={traits.trim} />
        </>
      )}
    </svg>
  );
}
