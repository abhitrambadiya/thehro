export interface SummaryData {
  generatedAt: string;
  kpis: {
    totalCustomers: number;
    churnedCustomers: number;
    retainedCustomers: number;
    churnRatePct: number;
    churnRateExact: number;
    lostMonthlyCharges: number;
    totalMonthlyCharges: number;
    lostMonthlySharePct: number;
    testRocAuc: number;
    testPrAuc: number;
    testBrier: number;
  };
  findings: {
    contractChurn: Array<{
      contract: string;
      customer_count: number;
      churned_customers: number;
      churn_rate_pct: number;
    }>;
    revenueLostByContract: Array<{
      contract: string;
      customer_count: number;
      churned_customers: number;
      total_monthly_charges: number;
      lost_monthly_charges: number;
      share_of_lost_revenue_pct: number;
    }>;
    tenureBands: Array<{
      tenure_band: string;
      customer_count: number;
      share_of_customers_pct: number;
      churned_customers: number;
      share_of_churners_pct: number;
      churn_rate_pct: number;
    }>;
    internetTechSupport: Array<{
      internet_service: string;
      tech_support: string;
      customer_count: number;
      churned_customers: number;
      churn_rate_pct: number;
      avg_monthly_charges: number;
    }>;
    reasonGroups: Array<{
      reason_group: string;
      churned_customers: number;
      share_of_churners_pct: number;
      lost_monthly_charges: number;
    }>;
    first12ShareCustomersPct: number;
    first12ShareChurnersPct: number;
    byInternet: Record<string, number>;
  };
  dataChecks: {
    totalChargesNullsAfterClean: number;
    rawTotalChargesBlanks: number;
    modelFeatureCount: number;
    modelFeatures: string[];
    excludedFeatures: string[];
  };
}

export interface SqlQueryResult {
  id: string;
  filename: string;
  title: string;
  question: string;
  sql: string;
  columns: string[];
  rows: Array<Record<string, string | number | null>>;
}

export interface ReasonMappingRow {
  churnReason: string;
  reasonGroup: string;
  note: string;
  churnedCustomers: number;
  shareOfChurnersPct: number;
}

export interface SqlPayload {
  queries: SqlQueryResult[];
  reasonMapping: ReasonMappingRow[];
}

export interface CalibrationBin {
  binLabel: string;
  binLow: number;
  binHigh: number;
  count: number;
  meanPredicted: number | null;
  observedRate: number | null;
}

export interface ModelComparisonRow {
  id: string;
  name: string;
  isShipped: boolean;
  cvRocAucMean: number;
  cvRocAucStd: number;
  cvPrAucMean: number;
  cvPrAucStd: number;
  cvBrierMean: number;
  cvBrierStd: number;
  test: {
    threshold: number;
    rocAuc: number;
    prAuc: number;
    precision: number;
    recall: number;
    f1: number;
    accuracy: number;
    brierScore: number;
    confusionMatrix: {
      tn: number;
      fp: number;
      fn: number;
      tp: number;
    };
    calibrationBins: CalibrationBin[];
  };
}

export interface DriverRow {
  feature: string;
  category: string;
  reference: string;
  coef: number;
  oddsRatio: number;
  direction: 'higher_churn' | 'lower_churn';
  unitNote: string;
  altStepLabel: string | null;
  altStepOddsRatio: number | null;
  summary: string;
}

export interface ModelMetricsData {
  splitInfo: {
    seed: number;
    testSize: number;
    cvFolds: number;
    trainRows: number;
    testRows: number;
    trainChurnRate: number;
    testChurnRate: number;
    retainedScoredCount: number;
    retainedOofCvCount: number;
    retainedTestHoldoutCount: number;
  };
  features: string[];
  excludedFeatures: string[];
  comparison: ModelComparisonRow[];
  drivers: DriverRow[];
  encodedFeatureCount: number;
}

export interface ModelParams {
  modelType: string;
  intercept: number;
  numericFeatures: Array<{
    name: string;
    mean: number;
    scale: number;
    coef: number;
  }>;
  categoricalFeatures: Array<{
    name: string;
    referenceCategory: string;
    categories: Array<{
      value: string;
      coef: number;
    }>;
  }>;
  encodedFeatureCount: number;
}

export type CustomerFeatures = Record<string, string | number>;

export interface ScoreContribution {
  feature: string;
  label: string;
  contribution: number;
}

export interface SimulatorCustomer {
  id: string;
  prob: number;
  monthlyCharges: number;
  tenureMonths: number;
  contract: string;
  internetService: string;
  cltv: number;
  scoreSource: 'oof_cv' | 'test_holdout';
}

export interface SimulatorParams {
  offerCost: number;
  successRate: number;
  monthsSaved: number;
}

export interface TargetedCustomer extends SimulatorCustomer {
  expectedRevenueSaved: number;
  expectedNetGain: number;
}
