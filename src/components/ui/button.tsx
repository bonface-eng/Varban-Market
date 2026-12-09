import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/app/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-xs font-semibold ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "border border-[#35B83A] bg-[#35B83A] text-white hover:border-[#2CA331] hover:bg-[#2CA331]",
        destructive: "border border-[#DC2626] bg-[#DC2626] text-white hover:border-[#B91C1C] hover:bg-[#B91C1C]",
        outline: "border border-[#DDE8DF] bg-white text-[#172B45] hover:bg-[#F0F8F2] hover:border-[#CBE0CE]",
        secondary: "border border-[#DDE8DF] bg-[#F0F8F2] text-[#172B45] hover:bg-[#E4F2E7]",
        ghost: "text-[#263445] hover:bg-[#F0F8F2] hover:text-[#248F29]",
        link: "text-[#248F29] underline-offset-4 hover:underline",
        brand: "border border-[#35B83A] bg-[#35B83A] text-white hover:border-[#2CA331] hover:bg-[#2CA331]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-11 px-6 text-sm",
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
