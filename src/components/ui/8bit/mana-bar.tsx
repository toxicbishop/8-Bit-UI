import * as React from "react";
import {
  type BitProgressProps,
  Progress,
} from "@/components/ui/8bit/progress";

export interface ManaBarProps extends BitProgressProps {
  variant?: "retro" | "default";
}

const ManaBar = React.forwardRef<
  React.ComponentRef<typeof Progress>,
  ManaBarProps
>(
  (
    { className, variant, value, progressBg = "bg-blue-500", ...props },
    ref,
  ) => (
    <Progress
      ref={ref}
      aria-label="Mana"
      {...props}
      value={value}
      variant={variant}
      className={className}
      progressBg={progressBg}
    />
  ),
);
ManaBar.displayName = "ManaBar";

export { ManaBar };
export default ManaBar;
