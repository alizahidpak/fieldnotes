import type { PaidTier, SubscriptionStatus } from "@/lib/domain/access";

export type BillingInterval = "month";

export type NormalizedBillingEventType =
  | "subscription.activated"
  | "subscription.updated"
  | "subscription.past_due"
  | "subscription.canceled"
  | "payment.failed"
  | "payment.succeeded"
  | "ignored";

export interface NormalizedBillingEvent {
  provider: string;
  eventId: string;
  type: NormalizedBillingEventType;
  rawType: string;
  occurredAt: string;
  payloadHash: string;
  userId: string | null;
  customerEmail: string | null;
  providerCustomerId: string | null;
  providerSubscriptionId: string | null;
  tier: PaidTier | null;
  status: SubscriptionStatus | null;
  currentPeriodEnd: string | null;
  endsAt: string | null;
  pastDueSince: string | null;
}

export interface CreateCheckoutInput {
  userId: string;
  userEmail: string | null;
  tier: PaidTier;
  interval: BillingInterval;
  successUrl: string;
  returnUrl: string;
}

export interface GetPortalUrlInput {
  userId: string;
  providerCustomerId?: string | null;
  returnUrl: string;
}

export class WebhookVerificationError extends Error {
  constructor(message = "Invalid webhook signature") {
    super(message);
    this.name = "WebhookVerificationError";
  }
}

export class BillingConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BillingConfigError";
  }
}

export interface BillingProvider {
  readonly name: string;
  createCheckout(
    input: CreateCheckoutInput
  ): Promise<{ checkoutId: string; url: string }>;
  getPortalUrl(input: GetPortalUrlInput): Promise<{ url: string }>;
  cancel(subscriptionId: string, atPeriodEnd: boolean): Promise<void>;
  changePlan(subscriptionId: string, tier: PaidTier): Promise<void>;
  verifyAndParseWebhook(request: Request): Promise<NormalizedBillingEvent>;
}
