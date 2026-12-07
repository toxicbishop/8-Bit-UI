import * as React from "react";
import { type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

import { Button as ShadcnButton } from "@/components/ui/base/button";
import { buttonVariants } from "@/components/ui/8bit/button-variants";

import "@/components/ui/8bit/styles/retro.css";

export interface BitButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

function PixelButtonFrame({
  variant,
  size,
}: Pick<BitButtonProps, "variant" | "size">) {
  return (
    <>
      {variant !== "ghost" && variant !== "link" && size !== "icon" && (
        <>
          {/* Pixelated border */}
          <div className="absolute -top-1.5 w-1/2 left-1.5 h-1.5 bg-foreground dark:bg-ring pointer-events-none" />
          <div className="absolute -top-1.5 w-1/2 right-1.5 h-1.5 bg-foreground dark:bg-ring pointer-events-none" />
          <div className="absolute -bottom-1.5 w-1/2 left-1.5 h-1.5 bg-foreground dark:bg-ring pointer-events-none" />
          <div className="absolute -bottom-1.5 w-1/2 right-1.5 h-1.5 bg-foreground dark:bg-ring pointer-events-none" />
          <div className="absolute top-0 left-0 size-1.5 bg-foreground dark:bg-ring pointer-events-none" />
          <div className="absolute top-0 right-0 size-1.5 bg-foreground dark:bg-ring pointer-events-none" />
          <div className="absolute bottom-0 left-0 size-1.5 bg-foreground dark:bg-ring pointer-events-none" />
          <div className="absolute bottom-0 right-0 size-1.5 bg-foreground dark:bg-ring pointer-events-none" />
          <div className="absolute top-1.5 -left-1.5 h-[calc(100%-12px)] w-1.5 bg-foreground dark:bg-ring pointer-events-none" />
          <div className="absolute top-1.5 -right-1.5 h-[calc(100%-12px)] w-1.5 bg-foreground dark:bg-ring pointer-events-none" />
          {variant !== "outline" && (
            <>
              {/* Top shadow */}
              <div className="absolute top-0 left-0 w-full h-1.5 bg-foreground/20 pointer-events-none" />
              <div className="absolute top-1.5 left-0 w-3 h-1.5 bg-foreground/20 pointer-events-none" />

              {/* Bottom shadow */}
              <div className="absolute bottom-0 left-0 w-full h-1.5 bg-foreground/20 pointer-events-none" />
              <div className="absolute bottom-1.5 right-0 w-3 h-1.5 bg-foreground/20 pointer-events-none" />
            </>
          )}
        </>
      )}

      {size === "icon" && (
        <>
          <div className="absolute top-0 left-0 w-full h-[5px] md:h-1.5 bg-foreground dark:bg-ring pointer-events-none" />
          <div className="absolute bottom-0 w-full h-[5px] md:h-1.5 bg-foreground dark:bg-ring pointer-events-none" />
          <div className="absolute top-1 -left-1 w-[5px] md:w-1.5 h-1/2 bg-foreground dark:bg-ring pointer-events-none" />
          <div className="absolute bottom-1 -left-1 w-[5px] md:w-1.5 h-1/2 bg-foreground dark:bg-ring pointer-events-none" />
          <div className="absolute top-1 -right-1 w-[5px] md:w-1.5 h-1/2 bg-foreground dark:bg-ring pointer-events-none" />
          <div className="absolute bottom-1 -right-1 w-[5px] md:w-1.5 h-1/2 bg-foreground dark:bg-ring pointer-events-none" />
        </>
      )}
    </>
  );
}

const Button = React.forwardRef<HTMLButtonElement, BitButtonProps>(
  (
    { children, asChild = false, variant, size, className, font, ...props },
    ref,
  ) => {
    const content = (
      <>
        {children}
        <PixelButtonFrame variant={variant} size={size} />
      </>
    );

    return (
      <ShadcnButton
        ref={ref}
        {...props}
        className={cn(
          buttonVariants({ variant, size, font }),
          "rounded-none active:translate-y-1 transition-transform relative inline-flex items-center justify-center gap-1.5 border-none m-1.5",
          size === "icon" && "mx-1 my-0",
          font !== "normal" && "retro",
          className,
        )}
        size={size}
        variant={variant}
        asChild={asChild}>
        {asChild ? (
          <span className="relative inline-flex items-center justify-center gap-1.5">
            {content}
          </span>
        ) : (
          content
        )}
      </ShadcnButton>
    );
  },
);
Button.displayName = "Button";

export { Button };
