import * as React from "react";
import { cn } from "@/lib/utils";
import { extractHeightClasses } from "@/components/ui/8bit/lib/class-utils";
import {
  type BitProgressProps,
  Progress,
} from "@/components/ui/8bit/progress";

export interface XpBarProps extends BitProgressProps {
  variant?: "retro" | "default";
  levelUpMessage?: string;
}

const XpBar = React.forwardRef<React.ComponentRef<typeof Progress>, XpBarProps>(
  (
    {
      className,
      variant,
      value,
      max = 100,
      levelUpMessage = "LEVEL UP!",
      progressBg = "bg-yellow-500",
      ...props
    },
    ref,
  ) => {
    const isLevelUp = (value ?? 0) >= max;
    const heightClasses = extractHeightClasses(className);

    return (
      <div className={cn("relative", className)}>
        <Progress
          ref={ref}
          aria-label="Experience"
          {...props}
          value={value}
          max={max}
          variant={variant}
          className={cn(heightClasses, isLevelUp && "animate-pulse")}
          progressBg={progressBg}
        />
        {isLevelUp && (
          <div
            className={cn(
              "retro",
              "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2",
              "text-[0.625rem] text-black",
              "pointer-events-none whitespace-nowrap z-10",
              "drop-shadow-[1px_1px_0_#fff] [text-shadow:1px_1px_0_#fff,-1px_-1px_0_#fff,1px_-1px_0_#fff,-1px_1px_0_#fff]",
              "animate-[blink_0.5s_step-end_infinite]",
            )}>
            {levelUpMessage}
          </div>
        )}
      </div>
    );
  },
);
XpBar.displayName = "XpBar";

export { XpBar };
export default XpBar;
