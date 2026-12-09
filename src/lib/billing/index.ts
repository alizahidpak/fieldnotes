import "server-only";

import { PolarBillingProvider } from "@/lib/billing/polar";
import type { BillingProvider } from "@/lib/billing/provider";

const polarProvider = new PolarBillingProvider();

export function getBillingProvider(): BillingProvider {
  return polarProvider;
}
