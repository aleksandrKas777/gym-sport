import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-[14px] border border-transparent bg-clip-padding text-[15px] font-semibold whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 active:not-aria-[haspopup]:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_6px_20px_rgba(215,255,62,0.16)] hover:bg-primary/90",
        secondary:
          "border-border bg-secondary text-secondary-foreground hover:border-input hover:bg-accent",
        outline:
          "border-border bg-transparent text-foreground hover:bg-secondary",
        ghost:
          "text-muted-foreground hover:bg-white/5 hover:text-foreground",
        destructive:
          "border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-12 px-5",
        xs: "h-10 gap-1 rounded-[10px] px-2.5 text-[13px] [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-11 gap-2 rounded-[12px] px-3 text-[14px]",
        lg: "h-13 rounded-[18px] px-5 text-[16.5px]",
        icon: "size-11 rounded-[13px]",
        "icon-xs":
          "size-10 rounded-[11px] [&_svg:not([class*='size-'])]:size-4",
        "icon-sm":
          "size-11 rounded-[12px] [&_svg:not([class*='size-'])]:size-4.5",
        "icon-lg": "size-12 rounded-[14px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants>

const Button = ({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonProps) => {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
};

export { Button }
