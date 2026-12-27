/**
 * Proposed plans from the product spec. In this build they are a NO-CHARGE LOCAL SIMULATION:
 * choosing a plan only changes the limits enforced by the server. No payment provider is connected.
 */
export const PLANS = {
  starter: { name: 'Starter', priceUsd: 49, employees: 1, monthlyRequests: 500 },
  professional: { name: 'Professional', priceUsd: 149, employees: 5, monthlyRequests: 3000 },
  business: { name: 'Business', priceUsd: 299, employees: 15, monthlyRequests: 10000 },
  enterprise: { name: 'Enterprise', priceUsd: 999, employees: 100, monthlyRequests: 50000 },
} as const;

export type PlanId = keyof typeof PLANS;
export const PLAN_IDS = Object.keys(PLANS) as PlanId[];

export function planOf(id: string) {
  return PLANS[(id in PLANS ? id : 'starter') as PlanId];
}
