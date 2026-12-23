import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { SummaryData } from '../lib/types.ts';
import { formatCurrency, formatNumber, formatPercent } from '../lib/format.ts';

interface KeyFindingsProps {
  findings: SummaryData['findings'];
}

const GROUP_COLORS: Record<string, string> = {
  'Service or Support': '#0f5c6e',
  Competitor: '#b43e2b',
  Price: '#9b6012',
  Other: '#6f7984',
};

export function KeyFindings({ findings }: KeyFindingsProps) {
  const contractData = findings.revenueLostByContract.map((row) => {
    const rateRow = findings.contractChurn.find((c) => c.contract === row.contract);
    return {
      contract: row.contract,
      churnRatePct: rateRow?.churn_rate_pct ?? 0,
      lostMonthlyCharges: row.lost_monthly_charges,
      shareOfLostPct: row.share_of_lost_revenue_pct,
      churnedCustomers: row.churned_customers,
      customerCount: row.customer_count,
    };
  });

  const m2m = contractData.find((c) => c.contract === 'Month-to-month');
  const twoYr = contractData.find((c) => c.contract === 'Two year');

  const fiberNoSupport = findings.internetTechSupport.find(
    (r) => r.internet_service === 'Fiber optic' && r.tech_support === 'No',
  );
  const fiberYesSupport = findings.internetTechSupport.find(
    (r) => r.internet_service === 'Fiber optic' && r.tech_support === 'Yes',
  );

  const supportGroup = findings.reasonGroups.find((g) => g.reason_group === 'Service or Support');
  const competitorGroup = findings.reasonGroups.find((g) => g.reason_group === 'Competitor');

  return (
    <section className="page-section" id="findings" aria-labelledby="findings-heading">
      <div className="section-heading">
        <p className="section-eyebrow">Key Findings</p>
        <h2 id="findings-heading">Three patterns behind lost monthly revenue</h2>
        <p className="section-subtitle">
          All comparisons describe observed associations in this fictional sample — not proof of cause.
        </p>
      </div>

      <div className="findings-stack">
        {/* Finding 1 */}
        <article className="card finding-card">
          <div className="finding-copy">
            <div>
              <p className="finding-number">Finding 01 · Contract</p>
              <h3>Month-to-month contracts hold {formatPercent(m2m?.shareOfLostPct ?? 0)} of lost revenue</h3>
            </div>
            <p className="finding-body">
              Month-to-month subscribers churn at{' '}
              <strong>{formatPercent(m2m?.churnRatePct ?? 0)}</strong> ({formatNumber(m2m?.churnedCustomers ?? 0)}{' '}
              of {formatNumber(m2m?.customerCount ?? 0)}), losing{' '}
              <strong>{formatCurrency(m2m?.lostMonthlyCharges ?? 0)}/mo</strong>. By contrast, two-year
              contracts sit at <strong>{formatPercent(twoYr?.churnRatePct ?? 0)}</strong> churn and account
              for just {formatPercent(twoYr?.shareOfLostPct ?? 0)} of lost monthly charges.
            </p>
            <div className="callout callout-action">
              <strong>So what:</strong> Prioritize retention offers and annual-plan migration incentives
              on high-bill month-to-month subscribers rather than spreading spend across long-term
              contracts that rarely churn.
            </div>
          </div>

          <figure className="chart-figure">
            <p className="chart-title">Lost monthly revenue by contract type</p>
            <p className="chart-unit">USD per month from churned subscribers (share of total lost revenue shown on hover)</p>
            <div className="chart-box" style={{ height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={contractData} margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4dfd4" vertical={false} />
                  <XAxis dataKey="contract" tick={{ fill: '#48525e', fontSize: 12 }} />
                  <YAxis
                    tickFormatter={(v) => `$${Math.round(Number(v) / 1000)}k`}
                    tick={{ fill: '#48525e', fontSize: 12 }}
                  />
                  <Tooltip
                    formatter={(value, _name, item) => {
                      const payload = item?.payload as { churnRatePct?: number; shareOfLostPct?: number } | undefined;
                      return [
                        `${formatCurrency(Number(value ?? 0), 2)}/mo (${formatPercent(payload?.shareOfLostPct ?? 0)} of loss · ${formatPercent(payload?.churnRatePct ?? 0)} churn)`,
                        'Lost revenue',
                      ];
                    }}
                  />
                  <Bar dataKey="lostMonthlyCharges" radius={[4, 4, 0, 0]} maxBarSize={72}>
                    {contractData.map((entry) => (
                      <Cell
                        key={entry.contract}
                        fill={entry.contract === 'Month-to-month' ? '#b43e2b' : entry.contract === 'One year' ? '#9b6012' : '#246a4f'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <figcaption className="chart-caption">
              Month-to-month: {formatCurrency(m2m?.lostMonthlyCharges ?? 0)}/mo (42.7% churn). One year: $14,118/mo (11.3%). Two year: $4,165/mo (2.8%).
            </figcaption>
          </figure>
        </article>

        {/* Finding 2 */}
        <article className="card finding-card">
          <div className="finding-copy">
            <div>
              <p className="finding-number">Finding 02 · Tenure &amp; Service</p>
              <h3>First-year customers are {formatPercent(findings.first12ShareCustomersPct)} of the base but {formatPercent(findings.first12ShareChurnersPct)} of churners</h3>
            </div>
            <p className="finding-body">
              Churn drops steeply with tenure: from <strong>47.4%</strong> in months 0–12 down to{' '}
              <strong>9.5%</strong> in months 49–72. Service mix compounds this pattern — fiber optic
              subscribers without tech support churn at{' '}
              <strong>{formatPercent(fiberNoSupport?.churn_rate_pct ?? 0)}</strong> ({formatNumber(fiberNoSupport?.churned_customers ?? 0)}{' '}
              left), compared with <strong>{formatPercent(fiberYesSupport?.churn_rate_pct ?? 0)}</strong>{' '}
              among fiber subscribers with tech support (note: bundled plans often skew toward longer tenure).
            </p>
            <div className="callout callout-action">
              <strong>So what:</strong> Front-load onboarding check-ins and proactive technical support
              within the first 12 months, especially for newly activated fiber optic accounts lacking
              tech support add-ons.
            </div>
          </div>

          <figure className="chart-figure">
            <p className="chart-title">Churn rate by tenure band</p>
            <p className="chart-unit">Percent of customers in each tenure band who left (share of all churners shown in caption)</p>
            <div className="chart-box" style={{ height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={findings.tenureBands} margin={{ top: 8, right: 16, left: 4, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4dfd4" vertical={false} />
                  <XAxis dataKey="tenure_band" tick={{ fill: '#48525e', fontSize: 12 }} />
                  <YAxis
                    domain={[0, 60]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#48525e', fontSize: 12 }}
                  />
                  <Tooltip
                    formatter={(value, _name, item) => {
                      const payload = item?.payload as { churned_customers?: number; customer_count?: number; share_of_churners_pct?: number } | undefined;
                      return [
                        `${formatPercent(Number(value ?? 0))} (${formatNumber(payload?.churned_customers ?? 0)}/${formatNumber(payload?.customer_count ?? 0)} · ${formatPercent(payload?.share_of_churners_pct ?? 0)} of all churn)`,
                        'Churn rate',
                      ];
                    }}
                  />
                  <Bar dataKey="churn_rate_pct" radius={[4, 4, 0, 0]} maxBarSize={64}>
                    {findings.tenureBands.map((entry, idx) => (
                      <Cell key={entry.tenure_band} fill={idx === 0 ? '#b43e2b' : idx === 1 ? '#c86a4a' : idx === 2 ? '#0f5c6e' : '#246a4f'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <figcaption className="chart-caption">
              Share of all 1,869 churners: 0–12 mo (55.5%), 13–24 mo (15.7%), 25–48 mo (17.4%), 49–72 mo (11.4%).
              Fiber w/o tech support: 49.4% churn vs. 22.6% with support.
            </figcaption>
          </figure>
        </article>

        {/* Finding 3 */}
        <article className="card finding-card">
          <div className="finding-copy">
            <div>
              <p className="finding-number">Finding 03 · Stated Reasons</p>
              <h3>Service or support reasons exceed competitor offers</h3>
            </div>
            <p className="finding-body">
              Grouping the 20 raw exit reasons explicitly (shown in full under SQL Explorer),{' '}
              <strong>Service or Support</strong> accounts for{' '}
              <strong>{formatNumber(supportGroup?.churned_customers ?? 0)}</strong> departures (
              {formatPercent(supportGroup?.share_of_churners_pct ?? 0)},{' '}
              {formatCurrency(supportGroup?.lost_monthly_charges ?? 0)}/mo), ahead of{' '}
              <strong>Competitor</strong> offers at{' '}
              <strong>{formatNumber(competitorGroup?.churned_customers ?? 0)}</strong> (
              {formatPercent(competitorGroup?.share_of_churners_pct ?? 0)}). Meanwhile, 59 exits
              (“Moved” or “Deceased”) are largely non-addressable.
            </p>
            <div className="callout callout-action">
              <strong>So what:</strong> Price discounts alone cannot fix support experience or
              network reliability. Pair targeted retention offers with support-quality fixes and
              clearer speed/data tiers to defend against competitor poaching.
            </div>
          </div>

          <figure className="chart-figure">
            <p className="chart-title">Recorded churn reasons by group</p>
            <p className="chart-unit">Number of churned customers (n = 1,869 total; explicit 20-to-4 mapping)</p>
            <div className="chart-box" style={{ height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={findings.reasonGroups}
                  layout="vertical"
                  margin={{ top: 8, right: 24, left: 16, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4dfd4" horizontal={false} />
                  <XAxis type="number" tick={{ fill: '#48525e', fontSize: 12 }} />
                  <YAxis
                    type="category"
                    dataKey="reason_group"
                    width={126}
                    tick={{ fill: '#171c22', fontSize: 12 }}
                  />
                  <Tooltip
                    formatter={(value, _name, item) => {
                      const payload = item?.payload as { share_of_churners_pct?: number; lost_monthly_charges?: number } | undefined;
                      return [
                        `${formatNumber(Number(value ?? 0))} (${formatPercent(payload?.share_of_churners_pct ?? 0)} · ${formatCurrency(payload?.lost_monthly_charges ?? 0)}/mo)`,
                        'Churned customers',
                      ];
                    }}
                  />
                  <Bar dataKey="churned_customers" radius={[0, 4, 4, 0]} maxBarSize={36}>
                    {findings.reasonGroups.map((entry) => (
                      <Cell key={entry.reason_group} fill={GROUP_COLORS[entry.reason_group] ?? '#6f7984'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <figcaption className="chart-caption">
              Note: “Lack of affordable download/upload speed” (44) is borderline between Price and Service and is mapped to Price.
            </figcaption>
          </figure>
        </article>
      </div>
    </section>
  );
}
