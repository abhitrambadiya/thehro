import type { SummaryData } from '../lib/types.ts';
import { formatCurrency, formatNumber, formatPercent } from '../lib/format.ts';

interface KpiStripProps {
  kpis: SummaryData['kpis'];
}

export function KpiStrip({ kpis }: KpiStripProps) {
  return (
    <section className="page-section" aria-labelledby="kpi-heading">
      <h2 id="kpi-heading" className="visually-hidden">
        Headline figures
      </h2>
      <div className="kpi-grid">
        <div className="kpi-card">
          <p className="kpi-label">Customers</p>
          <p className="kpi-value tabular">{formatNumber(kpis.totalCustomers)}</p>
          <p className="kpi-detail">
            {formatNumber(kpis.retainedCustomers)} retained · {formatNumber(kpis.churnedCustomers)} left
          </p>
        </div>
        <div className="kpi-card risk">
          <p className="kpi-label">Churn rate</p>
          <p className="kpi-value tabular">{formatPercent(kpis.churnRatePct)}</p>
          <p className="kpi-detail">
            {formatNumber(kpis.churnedCustomers)} of {formatNumber(kpis.totalCustomers)} subscribers
          </p>
        </div>
        <div className="kpi-card risk">
          <p className="kpi-label">Lost monthly revenue</p>
          <p className="kpi-value tabular">{formatCurrency(kpis.lostMonthlyCharges, 0)}</p>
          <p className="kpi-detail">
            {formatPercent(kpis.lostMonthlySharePct)} of {formatCurrency(kpis.totalMonthlyCharges, 0)} billed
          </p>
        </div>
        <div className="kpi-card">
          <p className="kpi-label">Test ROC-AUC</p>
          <p className="kpi-value tabular">{kpis.testRocAuc.toFixed(3)}</p>
          <p className="kpi-detail">
            Logistic Regression ({kpis.testRocAuc.toFixed(4)} exact · Brier {kpis.testBrier.toFixed(3)})
          </p>
        </div>
      </div>
    </section>
  );
}
