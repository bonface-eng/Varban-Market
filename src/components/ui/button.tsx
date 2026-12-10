import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/app/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-xs font-semibold ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F36B0B] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "border border-[#F36B0B] bg-[#F36B0B] text-white hover:border-[#D95800] hover:bg-[#D95800]",
        destructive: "border border-[#DC2626] bg-[#DC2626] text-white hover:border-[#B91C1C] hover:bg-[#B91C1C]",
        outline: "border border-[#E7E3E0] bg-white text-[#191719] hover:bg-[#F8F4EF] hover:border-[#CBE0CE]",
        secondary: "border border-[#E7E3E0] bg-[#F8F4EF] text-[#191719] hover:bg-[#E4F2E7]",
        ghost: "text-[#191719] hover:bg-[#F8F4EF] hover:text-[#D95800]",
        link: "text-[#D95800] underline-offset-4 hover:underline",
        brand: "border border-[#F36B0B] bg-[#F36B0B] text-white hover:border-[#D95800] hover:bg-[#D95800]",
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
