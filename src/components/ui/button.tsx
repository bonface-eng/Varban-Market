import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/app/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-lg text-xs font-semibold uppercase tracking-wider ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0055FF] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "border border-[#0A0A0A] bg-[#0A0A0A] text-white hover:border-[#141414] hover:bg-[#141414]",
        destructive: "border border-[#C43D3D] bg-[#C43D3D] text-white hover:border-[#A83232] hover:bg-[#A83232]",
        outline: "border border-[#E4E4E4] bg-white text-[#0A0A0A] hover:bg-[#F7F7F5] hover:border-[#D1D5DB]",
        secondary: "border border-[#E4E4E4] bg-[#F7F7F5] text-[#0A0A0A] hover:bg-[#E4E4E4]",
        ghost: "text-[#0A0A0A] hover:bg-[#F7F7F5] hover:text-[#0055FF]",
        link: "text-[#0055FF] underline-offset-4 hover:underline",
        brand: "border border-[#0055FF] bg-[#0055FF] text-white hover:border-[#0044CC] hover:bg-[#0044CC]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-[10px]",
        lg: "h-12 px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }