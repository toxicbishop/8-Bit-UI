import * as React from "react";
import { type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { tabsVariants } from "@/components/ui/8bit/tabs-variants";

import {
  Tabs as ShadcnTabs,
  TabsContent as ShadcnTabsContent,
  TabsList as ShadcnTabsList,
  TabsTrigger as ShadcnTabsTrigger,
} from "@/components/ui/base/tabs";

import "@/components/ui/8bit/styles/retro.css";

export interface BitTabsProps
  extends
    React.ComponentPropsWithoutRef<typeof ShadcnTabs>,
    VariantProps<typeof tabsVariants> {
  asChild?: boolean;
}

const Tabs = React.forwardRef<
  React.ComponentRef<typeof ShadcnTabs>,
  BitTabsProps
>(({ className, font, variant: _variant, asChild: _asChild, ...props }, ref) => {
  void _variant;
  void _asChild;
  return (
    <ShadcnTabs
      ref={ref}
      {...props}
      className={cn("relative", font !== "normal" && "retro", className)}
    />
  );
});
Tabs.displayName = "Tabs";

const TabsList = React.forwardRef<
  React.ComponentRef<typeof ShadcnTabsList>,
  React.ComponentPropsWithoutRef<typeof ShadcnTabsList>
>(({ className, children, ...props }, ref) => (
  <ShadcnTabsList
    ref={ref}
    {...props}
    className={cn("relative bg-card rounded-none", className)}>
    <div
      className="absolute inset-0 border-y-6 -my-1.5 border-foreground dark:border-ring pointer-events-none"
      aria-hidden="true"
    />

    <div
      className="absolute inset-0 border-x-6 -mx-1.5 border-foreground dark:border-ring pointer-events-none"
      aria-hidden="true"
    />
    {children}
  </ShadcnTabsList>
));
TabsList.displayName = "TabsList";

const TabsTrigger = React.forwardRef<
  React.ComponentRef<typeof ShadcnTabsTrigger>,
  React.ComponentPropsWithoutRef<typeof ShadcnTabsTrigger>
>(({ className, children, ...props }, ref) => (
  <ShadcnTabsTrigger
    ref={ref}
    className={cn(
      "border-none data-[state=active]:bg-accent data-[state=active]:text-foreground text-muted-foreground rounded-none",
      className,
    )}
    {...props}>
    {children}
  </ShadcnTabsTrigger>
));
TabsTrigger.displayName = "TabsTrigger";

const TabsContent = React.forwardRef<
  React.ComponentRef<typeof ShadcnTabsContent>,
  React.ComponentPropsWithoutRef<typeof ShadcnTabsContent>
>(({ className, ...props }, ref) => (
  <ShadcnTabsContent ref={ref} className={cn("", className)} {...props} />
));
TabsContent.displayName = "TabsContent";

export { Tabs, TabsList, TabsContent, TabsTrigger };
