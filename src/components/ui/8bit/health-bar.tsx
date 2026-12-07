import * as React from "react";
import {
  type BitProgressProps,
  Progress,
} from "@/components/ui/8bit/progress";

export interface HealthBarProps extends BitProgressProps {
  variant?: "retro" | "default";
}

const HealthBar = React.forwardRef<
  React.ComponentRef<typeof Progress>,
  HealthBarProps
>(({ className, variant, value, progressBg = "bg-red-500", ...props }, ref) => (
  <Progress
    ref={ref}
    aria-label="Health"
    {...props}
    value={value}
    variant={variant}
    className={className}
    progressBg={progressBg}
  />
));
HealthBar.displayName = "HealthBar";

export { HealthBar };
export default HealthBar;
