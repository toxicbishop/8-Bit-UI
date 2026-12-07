import * as React from "react";
import { type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { cardVariants } from "@/components/ui/8bit/card-variants";
import { splitPixelWrapperClasses } from "@/components/ui/8bit/lib/class-utils";

import {
  Card as ShadcnCard,
  CardContent as ShadcnCardContent,
  CardDescription as ShadcnCardDescription,
  CardFooter as ShadcnCardFooter,
  CardHeader as ShadcnCardHeader,
  CardTitle as ShadcnCardTitle,
} from "@/components/ui/base/card";

import "@/components/ui/8bit/styles/retro.css";

export interface BitCardProps
  extends React.ComponentProps<"div">, VariantProps<typeof cardVariants> {
  asChild?: boolean;
}

const Card = React.forwardRef<HTMLDivElement, BitCardProps>(
  ({ className, font, asChild: _asChild, ...props }, ref) => {
    void _asChild;
    const { outerClasses, innerClasses } = splitPixelWrapperClasses(className);

    return (
      <div
        className={cn(
          "relative bg-card text-card-foreground border-y-6 border-foreground dark:border-ring !p-0",
          outerClasses,
        )}>
        <ShadcnCard
          ref={ref}
          {...props}
          className={cn(
            "rounded-none border-0 bg-transparent shadow-none !w-full h-full flex flex-col",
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
Card.displayName = "Card";

const CardHeader = React.forwardRef<HTMLDivElement, BitCardProps>(
  ({ className, font, asChild: _asChild, ...props }, ref) => {
    void _asChild;
    return (
      <ShadcnCardHeader
        ref={ref}
        className={cn(font !== "normal" && "retro", className)}
        {...props}
      />
    );
  },
);
CardHeader.displayName = "CardHeader";

const CardTitle = React.forwardRef<HTMLDivElement, BitCardProps>(
  ({ className, font, asChild: _asChild, ...props }, ref) => {
    void _asChild;
    return (
      <ShadcnCardTitle
        ref={ref}
        className={cn(font !== "normal" && "retro", className)}
        {...props}
      />
    );
  },
);
CardTitle.displayName = "CardTitle";

const CardDescription = React.forwardRef<HTMLDivElement, BitCardProps>(
  ({ className, font = "retro", asChild: _asChild, ...props }, ref) => {
    void _asChild;
    return (
      <ShadcnCardDescription
        ref={ref}
        className={cn(font !== "normal" && "retro", className)}
        {...props}
      />
    );
  },
);
CardDescription.displayName = "CardDescription";

const CardContent = React.forwardRef<HTMLDivElement, BitCardProps>(
  ({ className, font, asChild: _asChild, ...props }, ref) => {
    void _asChild;
    return (
      <ShadcnCardContent
        ref={ref}
        className={cn(font !== "normal" && "retro", className)}
        {...props}
      />
    );
  },
);
CardContent.displayName = "CardContent";

const CardFooter = React.forwardRef<HTMLDivElement, BitCardProps>(
  ({ className, font, asChild: _asChild, ...props }, ref) => {
    void _asChild;
    return (
      <ShadcnCardFooter
        ref={ref}
        className={cn(font !== "normal" && "retro", className)}
        {...props}
      />
    );
  },
);
CardFooter.displayName = "CardFooter";

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardDescription,
  CardContent,
};
