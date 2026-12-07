import * as React from "react";
import { type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { dialogContentVariants } from "@/components/ui/8bit/dialog-variants";

import {
  Dialog as ShadcnDialog,
  DialogClose as ShadcnDialogClose,
  DialogContent as ShadcnDialogContent,
  DialogDescription as ShadcnDialogDescription,
  DialogFooter as ShadcnDialogFooter,
  DialogHeader as ShadcnDialogHeader,
  DialogTitle as ShadcnDialogTitle,
  DialogTrigger as ShadcnDialogTrigger,
} from "@/components/ui/base/dialog";

import "@/components/ui/8bit/styles/retro.css";

const Dialog = ShadcnDialog;
const DialogTrigger = ShadcnDialogTrigger;
const DialogHeader = ShadcnDialogHeader;
const DialogDescription = ShadcnDialogDescription;
const DialogClose = ShadcnDialogClose;
const DialogFooter = ShadcnDialogFooter;

export interface BitDialogTitleProps
  extends
    React.ComponentPropsWithoutRef<typeof ShadcnDialogTitle>,
    VariantProps<typeof dialogContentVariants> {}

const DialogTitle = React.forwardRef<
  React.ComponentRef<typeof ShadcnDialogTitle>,
  BitDialogTitleProps
>(({ className, font, ...props }, ref) => (
  <ShadcnDialogTitle
    ref={ref}
    className={cn(font !== "normal" && "retro", className)}
    {...props}
  />
));
DialogTitle.displayName = "DialogTitle";

export interface BitDialogProps
  extends
    React.ComponentPropsWithoutRef<typeof ShadcnDialogContent>,
    VariantProps<typeof dialogContentVariants> {}

const DialogContent = React.forwardRef<
  React.ComponentRef<typeof ShadcnDialogContent>,
  BitDialogProps
>(({ className, children, font, ...props }, ref) => (
  <ShadcnDialogContent
    ref={ref}
    className={cn(
      "bg-card rounded-none border-none",
      font !== "normal" && "retro",
      className,
    )}
    {...props}>
    {children}

    <div
      className="absolute inset-0 border-x-6 -mx-1.5 border-foreground dark:border-ring pointer-events-none"
      aria-hidden="true"
    />
    <div
      className="absolute inset-0 border-y-6 -my-1.5 border-foreground dark:border-ring pointer-events-none"
      aria-hidden="true"
    />
  </ShadcnDialogContent>
));
DialogContent.displayName = "DialogContent";

export {
  Dialog,
  DialogTrigger,
  DialogHeader,
  DialogFooter,
  DialogDescription,
  DialogTitle,
  DialogContent,
  DialogClose,
};
