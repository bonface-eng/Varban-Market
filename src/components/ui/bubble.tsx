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
        default: "bg-[#F36B0B] text-white border-[#F36B0B]",
        secondary: "bg-[#F8F4EF] text-[#191719] border-[#E7E3E0]",
        muted: "bg-[#F3F7F4] text-[#777477] border-[#E7EFE8]",
        tinted: "bg-[#F8F4EF] text-[#D95800] border-[#CBE8CE]",
        outline: "bg-white text-[#191719] border-[#E7E3E0]",
        ghost: "bg-transparent text-[#191719] border-transparent p-0 max-w-none",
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
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F36B0B]",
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
      "absolute flex items-center gap-1 bg-white border border-[#E7E3E0] p-1 shadow-md z-10",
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
