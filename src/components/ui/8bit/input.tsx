import * as React from "react";
import { type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

import { Input as ShadcnInput } from "@/components/ui/base/input";
import { inputVariants } from "@/components/ui/8bit/input-variants";
import { splitPixelWrapperClasses } from "@/components/ui/8bit/lib/class-utils";

import "@/components/ui/8bit/styles/retro.css";

export interface BitInputProps
  extends
    React.InputHTMLAttributes<HTMLInputElement>,
    VariantProps<typeof inputVariants> {
  asChild?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, BitInputProps>(
  ({ className, font, asChild: _asChild, ...props }, ref) => {
    void _asChild;
    const { outerClasses, innerClasses, hasHeightClass } =
      splitPixelWrapperClasses(className);

    return (
      <div
        className={cn(
          "relative bg-background border-y-6 border-foreground dark:border-ring !p-0 flex items-center",
          outerClasses,
        )}>
        <ShadcnInput
          ref={ref}
          {...props}
          className={cn(
            "rounded-none border-0 bg-transparent ring-0 focus-visible:ring-0 focus-visible:ring-offset-0 shadow-none !w-full",
            hasHeightClass && "h-full",
            font !== "normal" && "retro",
            innerClasses,
          )}
        />

        <div
          className="absolute inset-0 border-x-6 -mx-1.5 border-inherit pointer-events-none"
          aria-hidden="true"
        />
      </div>
    );
  },
);
Input.displayName = "Input";

export { Input };
