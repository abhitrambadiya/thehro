import type {
  SimulatorCustomer,
  SimulatorParams,
  TargetedCustomer,
} from './types.ts';

/**
 * Expected net gain = P(churn) * successRate * monthlyCharges * monthsSaved - offerCost.
 * Note: Gross incremental revenue estimate, not profit or margin-adjusted value.
 */
export function computeExpectedNetGain(
  churnProb: number,
  monthlyCharges: number,
  params: SimulatorParams,
): { expectedRevenueSaved: number; expectedNetGain: number } {
  const expectedRevenueSaved =
    churnProb * params.successRate * monthlyCharges * params.monthsSaved;
  const expectedNetGain = expectedRevenueSaved - params.offerCost;
  return { expectedRevenueSaved, expectedNetGain };
}

export interface SimulatorSummary {
  totalRetained: number;
  targetedCount: number;
  targetedSharePct: number;
  expectedRevenueSaved: number;
  totalOfferCost: number;
  netGain: number;
  byContract: Array<{
    contract: string;
    targeted: number;
    expectedNetGain: number;
    totalOfferCost: number;
  }>;
  top100: TargetedCustomer[];
}

export function runRetentionSimulator(
  customers: SimulatorCustomer[],
  params: SimulatorParams,
): SimulatorSummary {
  const targeted: TargetedCustomer[] = [];
  let expectedRevenueSaved = 0;

  const contractMap = new Map<
    string,
    { contract: string; targeted: number; expectedNetGain: number; totalOfferCost: number }
  >([
    ['Month-to-month', { contract: 'Month-to-month', targeted: 0, expectedNetGain: 0, totalOfferCost: 0 }],
    ['One year', { contract: 'One year', targeted: 0, expectedNetGain: 0, totalOfferCost: 0 }],
    ['Two year', { contract: 'Two year', targeted: 0, expectedNetGain: 0, totalOfferCost: 0 }],
  ]);

  for (const customer of customers) {
    const result = computeExpectedNetGain(
      customer.prob,
      customer.monthlyCharges,
      params,
    );
    if (result.expectedNetGain > 0) {
      expectedRevenueSaved += result.expectedRevenueSaved;
      targeted.push({
        ...customer,
        expectedRevenueSaved: result.expectedRevenueSaved,
        expectedNetGain: result.expectedNetGain,
      });

      const bucket = contractMap.get(customer.contract);
      if (bucket) {
        bucket.targeted += 1;
        bucket.expectedNetGain += result.expectedNetGain;
        bucket.totalOfferCost += params.offerCost;
      }
    }
  }

  targeted.sort((a, b) => b.expectedNetGain - a.expectedNetGain);

  const totalOfferCost = targeted.length * params.offerCost;
  const netGain = expectedRevenueSaved - totalOfferCost;

  return {
    totalRetained: customers.length,
    targetedCount: targeted.length,
    targetedSharePct:
      customers.length > 0 ? (targeted.length / customers.length) * 100 : 0,
    expectedRevenueSaved,
    totalOfferCost,
    netGain,
    byContract: Array.from(contractMap.values()),
    top100: targeted.slice(0, 100),
  };
}
