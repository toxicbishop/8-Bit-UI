import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";
import { type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { extractHeightClasses } from "@/components/ui/8bit/lib/class-utils";
import { progressVariants } from "@/components/ui/8bit/progress-variants";

import "@/components/ui/8bit/styles/retro.css";

export interface BitProgressProps
  extends
    React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>,
    VariantProps<typeof progressVariants> {
  className?: string;
  font?: VariantProps<typeof progressVariants>["font"];
  progressBg?: string;
}

const Progress = React.forwardRef<
  React.ComponentRef<typeof ProgressPrimitive.Root>,
  BitProgressProps
>(
  (
    { className, font, variant, value, max = 100, progressBg, ...props },
    ref,
  ) => {
    const heightClasses = extractHeightClasses(className);
    const safeMax = max > 0 ? max : 100;
    const percent = Math.max(0, Math.min(100, ((value || 0) / safeMax) * 100));
    const filledSquares = Math.round((percent / 100) * 20);

    return (
      <div className={cn("relative w-full", className)}>
        <ProgressPrimitive.Root
          ref={ref}
          data-slot="progress"
          className={cn(
            "bg-primary/20 relative w-full overflow-hidden",
            heightClasses.length > 0 ? heightClasses : "h-2",
            font !== "normal" && "retro",
          )}
          value={value}
          max={safeMax}
          {...props}>
          <ProgressPrimitive.Indicator
            data-slot="progress-indicator"
            className={cn(
              "h-full transition-all",
              variant === "retro" ? "flex w-full" : "w-full flex-1",
              variant !== "retro" && (progressBg || "bg-primary"),
            )}
            style={
              variant === "retro"
                ? undefined
                : { transform: `translateX(-${100 - percent}%)` }
            }>
            {variant === "retro" && (
              <div className="flex h-full w-full">
                {Array.from({ length: 20 }).map((_, i) => (
                  <div
                    key={i}
                    className={cn(
                      "flex-1 h-full mx-[1px]",
                      i < filledSquares
                        ? progressBg || "bg-primary"
                        : "bg-transparent",
                    )}
                  />
                ))}
              </div>
            )}
          </ProgressPrimitive.Indicator>
        </ProgressPrimitive.Root>

        <div
          className="absolute inset-0 border-y-4 -my-1 border-foreground dark:border-ring pointer-events-none"
          aria-hidden="true"
        />

        <div
          className="absolute inset-0 border-x-4 -mx-1 border-foreground dark:border-ring pointer-events-none"
          aria-hidden="true"
        />
      </div>
    );
  },
);
Progress.displayName = "Progress";

export { Progress };
