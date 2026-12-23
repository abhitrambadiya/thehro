import type {
  CustomerFeatures,
  ModelParams,
  ScoreContribution,
} from './types.ts';

/** Standard logistic sigmoid mapping log-odds to a probability in (0, 1). */
export function sigmoid(z: number): number {
  if (z >= 0) {
    const expNeg = Math.exp(-z);
    return 1 / (1 + expNeg);
  }
  const expPos = Math.exp(z);
  return expPos / (1 + expPos);
}

/**
 * Compute churn probability and per-feature log-odds contributions using the
 * exact intercept, StandardScaler means/scales, and LogisticRegression
 * coefficients exported by scikit-learn.
 */
export function scoreCustomerDetailed(
  features: CustomerFeatures,
  params: ModelParams,
): { logOdds: number; probability: number; contributions: ScoreContribution[] } {
  let logOdds = params.intercept;
  const contributions: ScoreContribution[] = [];

  for (const num of params.numericFeatures) {
    const rawValue = Number(features[num.name]);
    if (!Number.isFinite(rawValue)) {
      throw new Error(`Invalid numeric value for ${num.name}: ${String(features[num.name])}`);
    }
    const zScore = (rawValue - num.mean) / num.scale;
    const contrib = zScore * num.coef;
    logOdds += contrib;
    contributions.push({
      feature: num.name,
      label: `${num.name}: ${rawValue}`,
      contribution: contrib,
    });
  }

  for (const cat of params.categoricalFeatures) {
    const rawValue = String(features[cat.name]);
    if (rawValue === cat.referenceCategory) {
      contributions.push({
        feature: cat.name,
        label: `${cat.name}: ${rawValue} (ref)`,
        contribution: 0,
      });
      continue;
    }
    const match = cat.categories.find((entry) => entry.value === rawValue);
    const contrib = match ? match.coef : 0;
    logOdds += contrib;
    contributions.push({
      feature: cat.name,
      label: `${cat.name}: ${rawValue}`,
      contribution: contrib,
    });
  }

  contributions.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));

  return {
    logOdds,
    probability: sigmoid(logOdds),
    contributions,
  };
}

/** Return just the predicted churn probability for parity testing and scoring. */
export function predictChurnProbability(
  features: CustomerFeatures,
  params: ModelParams,
): number {
  return scoreCustomerDetailed(features, params).probability;
}
