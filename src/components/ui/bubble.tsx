'use client';

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "@radix-ui/react-slot"
import { cn } from "@/app/lib/utils"

const bubbleVariants = cva(
  "relative flex w-full transition-all duration-200 ease-in-out",
  {
    variants: {
      variant: {
        default: "bg-[#35B83A] text-white border-[#35B83A]",
        secondary: "bg-[#F0F8F2] text-[#172B45] border-[#DDE8DF]",
        muted: "bg-[#F3F7F4] text-[#788596] border-[#E7EFE8]",
        tinted: "bg-[#E7F7E8] text-[#248F29] border-[#CBE8CE]",
        outline: "bg-white text-[#172B45] border-[#DDE8DF]",
        ghost: "bg-transparent text-[#172B45] border-transparent p-0 max-w-none",
        destructive: "bg-[#FDF2F3] text-[#DC2626] border-[#F3D1D4]",
      },
      align: {
        start: "justify-start",
        end: "justify-end",
      },
    },
    defaultVariants: {
      variant: "default",
      align: "start",
    },
  }
)

const Bubble = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof bubbleVariants>
>(({ className, variant, align, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(bubbleVariants({ variant, align }), className)}
    {...props}
  />
))
Bubble.displayName = "Bubble"

const BubbleContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { render?: React.ReactElement }
>(({ className, render, ...props }, ref) => {
  const Comp = render ? Slot : "div"
  return (
    <Comp
      ref={ref}
      className={cn(
        "max-w-[85%] px-4 py-3 text-xs leading-relaxed border rounded-xl",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A]",
        className
      )}
      {...props}
    />
  )
})
BubbleContent.displayName = "BubbleContent"

const BubbleReactions = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & {
    side?: "top" | "bottom"
    align?: "start" | "end"
  }
>(({ className, side = "bottom", align = "end", ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "absolute flex items-center gap-1 bg-white border border-[#DDE8DF] p-1 shadow-md z-10",
      side === "top" ? "-top-3" : "-bottom-3",
      align === "start" ? "left-2" : "right-2",
      className
    )}
    {...props}
  />
))
BubbleReactions.displayName = "BubbleReactions"

const BubbleGroup = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col gap-2 w-full", className)}
    {...props}
  />
))
BubbleGroup.displayName = "BubbleGroup"

export {
  Bubble,
  BubbleContent,
  BubbleReactions,
  BubbleGroup,
}
