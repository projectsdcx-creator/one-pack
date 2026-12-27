"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { startCheckout, type CheckoutState } from "@/lib/cart/checkout-action";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/field";
import { t } from "@/content/strings";

/** Terms checkbox (UWG) + the button that starts payment. */
export function CheckoutForm() {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(startCheckout, {});
  // After an error (e.g. payment briefly unavailable) the customer shouldn't have to tick the
  // terms again. A form `action` makes React reset the form afterwards, which unticks the box on
  // screen while the state still says ticked; submitting through onSubmit avoids that reset.
  // The browser's required check still runs first (onSubmit only fires once it passes).
  const [accepted, setAccepted] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="mt-4 flex flex-col gap-3"
    >
      <Checkbox
        name="terms"
        required
        checked={accepted}
        onChange={(e) => setAccepted(e.target.checked)}
        label={
          <>
            {t.cart.terms}{" "}
            <Link href="/terms" className="text-primary font-semibold underline underline-offset-4">
              {t.cart.termsLink}
            </Link>
            .
          </>
        }
      />
      <Button type="submit" size="lg" disabled={pending} aria-describedby="checkout-note">
        {pending ? t.checkout.redirecting : t.checkout.pay}
      </Button>
      <p
        id="checkout-note"
        role="status"
        className={state.message ? "text-danger text-sm font-semibold" : "text-fg-muted text-sm"}
      >
        {state.message ?? t.checkout.secure}
      </p>
    </form>
  );
}
