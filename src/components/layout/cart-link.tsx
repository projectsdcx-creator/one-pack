import Link from "next/link";
import { t } from "@/content/strings";
import { cartItemCount } from "@/lib/cart/session";
import { CartBadge } from "./cart-badge";

export function CartLink({ count }: { count: number }) {
  return (
    <Link
      href="/cart"
      aria-label={t.cart.linkLabel(count)}
      className="text-primary hover:bg-primary-soft relative inline-flex size-11 items-center justify-center"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M6 7h12l-1 13H7L6 7z" strokeLinejoin="round" />
        <path d="M9 7a3 3 0 016 0" />
      </svg>
      <CartBadge count={count} />
    </Link>
  );
}

/** Reads the cart cookie at request time; wrapped in Suspense so pages stay prerendered. */
export async function CartCount() {
  return <CartLink count={await cartItemCount()} />;
}
