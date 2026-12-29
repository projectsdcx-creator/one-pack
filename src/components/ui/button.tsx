import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "light";
export type ButtonSize = "sm" | "md" | "lg";

// Brand buttons: square, small bold uppercase DM Sans, a trailing ↗ (decorative).
const base =
  "inline-flex items-center justify-center gap-2 rounded-control font-sans font-bold uppercase tracking-[0.08em] " +
  // A small lift on hover (not with reduced motion).
  "transition-[color,background-color,transform] duration-200 motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 " +
  "disabled:pointer-events-none disabled:opacity-50 " +
  "aria-disabled:pointer-events-none aria-disabled:opacity-50";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-fg hover:bg-primary-hover",
  // Outlined: the second action beside a primary one, and "see all" links (2026-12-30).
  secondary: "border-2 border-primary bg-transparent text-primary hover:bg-primary hover:text-primary-fg",
  ghost: "bg-transparent text-primary hover:bg-primary-soft",
  danger: "bg-danger text-white hover:opacity-90",
  // For the green and red bands.
  light: "bg-surface text-primary hover:bg-yellow hover:text-fg",
};

// md/lg are at least 44 px tall for touch targets.
const sizes: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3 py-2 text-[11px]",
  md: "min-h-11 px-[19px] py-[15px] text-xs",
  lg: "min-h-12 px-6 py-[17px] text-xs",
};

export function buttonStyles({
  variant = "primary",
  size = "md",
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return cn(base, sizes[size], variants[variant], className);
}

type StyleProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** The trailing ↗. Shown on primary and secondary buttons except the small (admin) size. */
  arrow?: boolean;
};

function withArrow(children: ReactNode, { variant = "primary", size = "md", arrow }: StyleProps) {
  const show =
    arrow ?? ((variant === "primary" || variant === "secondary" || variant === "light") && size !== "sm");
  if (!show) return children;
  return (
    <>
      {children}
      <span aria-hidden="true" className="text-[1.15em] leading-none">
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
  type = "button",
  children,
  ...props
}: ComponentProps<"button"> & StyleProps) {
  return (
    <button type={type} className={buttonStyles({ variant, size, className })} {...props}>
      {withArrow(children, { variant, size, arrow })}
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
      {withArrow(children, { variant, size, arrow })}
    </Link>
  );
}
