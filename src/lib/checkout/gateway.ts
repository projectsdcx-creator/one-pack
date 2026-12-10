import "server-only";
import { randomBytes } from "node:crypto";
import Stripe from "stripe";
import type { SessionParams } from "./stripe-params";

/** Creates hosted payment pages. Stripe in staging/production; a fake in development and tests. */
export interface PaymentGateway {
  readonly driver: "stripe" | "fake";
  createSession(params: SessionParams, idempotencyKey: string): Promise<{ id: string; url: string }>;
  /** Refund what is left of a payment. Safe to repeat: an already refunded payment is not an error. */
  refund(paymentIntentId: string, idempotencyKey: string): Promise<{ id: string }>;
}

class StripeGateway implements PaymentGateway {
  readonly driver = "stripe" as const;
  private readonly stripe: Stripe;
  constructor(secretKey: string) {
    // fetch-based client: works behind HTTPS proxies and in every Node runtime.
    this.stripe = new Stripe(secretKey, { httpClient: Stripe.createFetchHttpClient() });
  }
  async createSession(params: SessionParams, idempotencyKey: string) {
    const session = await this.stripe.checkout.sessions.create(
      params as Parameters<Stripe["checkout"]["sessions"]["create"]>[0],
      { idempotencyKey },
    );
    if (!session.url) throw new Error("Stripe returned no checkout URL");
    return { id: session.id, url: session.url };
  }
  async refund(paymentIntentId: string, idempotencyKey: string) {
    try {
      const refund = await this.stripe.refunds.create(
        { payment_intent: paymentIntentId, reason: "requested_by_customer" },
        { idempotencyKey },
      );
      return { id: refund.id };
    } catch (err) {
      // Refunded in the Stripe Dashboard already: use that refund.
      if (err instanceof Stripe.errors.StripeError && err.code === "charge_already_refunded") {
        const list = await this.stripe.refunds.list({ payment_intent: paymentIntentId, limit: 1 });
        return { id: list.data[0]?.id ?? "already_refunded" };
      }
      throw err;
    }
  }
}

/**
 * Development/test stand-in: sends the browser straight to the confirmation page.
 * It cannot create orders: only a webhook signed with STRIPE_WEBHOOK_SECRET can.
 */
class FakeGateway implements PaymentGateway {
  readonly driver = "fake" as const;
  async createSession() {
    const id = `cs_fake_${randomBytes(12).toString("hex")}`;
    return { id, url: `/order/confirm?session_id=${id}` };
  }
  async refund() {
    return { id: `re_fake_${randomBytes(12).toString("hex")}` };
  }
}

export function getGateway(): PaymentGateway | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (key) return new StripeGateway(key);
  if (process.env.NODE_ENV !== "production" || process.env.PAYMENTS_DRIVER === "fake")
    return new FakeGateway();
  return null;
}

export function getStripeForWebhooks(): Stripe {
  // Signature checks need no network; the key only has to be non-empty.
  return new Stripe(process.env.STRIPE_SECRET_KEY || "sk_test_webhook_only", {
    httpClient: Stripe.createFetchHttpClient(),
  });
}
