import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "light" | "link";
export type ButtonSize = "sm" | "md" | "lg";

// Brand buttons: square, bold, often with a trailing arrow (client demo).
const base =
  "inline-flex items-center justify-center gap-3 rounded-none font-bold transition-colors " +
  "disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-fg hover:bg-primary-hover",
  secondary: "border-2 border-primary bg-transparent text-primary hover:bg-primary hover:text-primary-fg",
  ghost: "bg-transparent text-primary hover:bg-primary-soft",
  danger: "bg-danger text-white hover:opacity-90",
  // For dark or coloured bands.
  light: "bg-bg text-primary hover:bg-accent-yellow hover:text-fg",
  // A text link with an underline, for the second action next to a button.
  link: "h-auto px-0 bg-transparent text-fg underline decoration-accent-orange decoration-2 underline-offset-8 hover:decoration-primary",
};

// Minimum 44 px tall for md/lg touch targets.
const sizes: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-xs",
  md: "h-11 px-5 text-sm",
  lg: "h-13 px-6 text-sm",
};

export function buttonStyles({
  variant = "primary",
  size = "md",
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return cn(base, sizes[size], variants[variant], className);
}

type StyleProps = { variant?: ButtonVariant; size?: ButtonSize; /** Trailing arrow, decorative. */ arrow?: boolean };

function withArrow(children: ReactNode, arrow?: boolean) {
  if (!arrow) return children;
  return (
    <>
      {children}
      <span aria-hidden="true" className="text-[1.1em] leading-none">
        ↗
      </span>
    </>
  );
}

export function Button({
  variant,
  size,
  arrow,
  className,
  children,
  type = "button",
  ...props
}: ComponentProps<"button"> & StyleProps) {
  return (
    <button type={type} className={buttonStyles({ variant, size, className })} {...props}>
      {withArrow(children, arrow)}
    </button>
  );
}

/** A link that looks like a button. Use for navigation; use <Button> for actions. */
export function ButtonLink({
  variant,
  size,
  arrow,
  className,
  children,
  ...props
}: ComponentProps<typeof Link> & StyleProps) {
  return (
    <Link className={buttonStyles({ variant, size, className })} {...props}>
      {withArrow(children, arrow)}
    </Link>
  );
}
