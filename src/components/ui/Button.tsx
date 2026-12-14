import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "outline";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

// Exported so LinkButton (src/components/ui/LinkButton.tsx) can render the
// exact same visual styles directly on a real `<a>` element, instead of
// nesting a `<button>` inside a `<Link>` — see that file's doc comment for
// why that nesting caused a real double-tap-to-navigate bug on mobile.
export const BUTTON_VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    "bg-cyan-700 text-white shadow-sm hover:bg-cyan-800 active:bg-cyan-900 focus-visible:ring-gold-champagne",
  secondary:
    "border border-navy-soft bg-navy-surface text-neutral-bg hover:bg-navy-soft/50 focus-visible:ring-navy-soft",
  outline:
    "border border-cyan-600 text-cyan-800 hover:bg-gold-champagne/10 focus-visible:ring-gold-champagne",
  ghost:
    "text-neutral-bg hover:bg-navy-soft/60 focus-visible:ring-navy-soft",
};

export const BUTTON_SIZE_STYLES: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3 py-1 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-base",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-bold transition-all duration-150 active:scale-[0.98]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-navy-deep",
        "disabled:pointer-events-none disabled:opacity-50",
        BUTTON_VARIANT_STYLES[variant],
        BUTTON_SIZE_STYLES[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
