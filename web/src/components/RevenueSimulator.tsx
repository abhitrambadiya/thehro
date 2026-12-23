import { useMemo, useState, type CSSProperties } from 'react';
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
import { runRetentionSimulator } from '../lib/simulator.ts';
import type { SimulatorCustomer } from '../lib/types.ts';
import { formatCurrency, formatNumber, formatPercent } from '../lib/format.ts';

interface RevenueSimulatorProps {
  customers: SimulatorCustomer[];
}

const DEFAULT_OFFER_COST = 50;
const DEFAULT_SUCCESS_RATE = 30;
const DEFAULT_MONTHS = 12;

export function RevenueSimulator({ customers }: RevenueSimulatorProps) {
  const [offerCost, setOfferCost] = useState(DEFAULT_OFFER_COST);
  const [successRatePct, setSuccessRatePct] = useState(DEFAULT_SUCCESS_RATE);
  const [monthsSaved, setMonthsSaved] = useState(DEFAULT_MONTHS);

  const summary = useMemo(
    () =>
      runRetentionSimulator(customers, {
        offerCost,
        successRate: successRatePct / 100,
        monthsSaved,
      }),
    [customers, offerCost, successRatePct, monthsSaved],
  );

  const oofCount = customers.filter((c) => c.scoreSource === 'oof_cv').length;
  const holdoutCount = customers.length - oofCount;

  function sliderStyle(value: number, min: number, max: number): CSSProperties {
    return {
      '--attr-min': min,
      '--attr-max': max,
      '--control-value': value,
    } as CSSProperties;
  }

  return (
    <section className="page-section" id="simulator" aria-labelledby="simulator-heading">
      <div className="section-heading">
        <p className="section-eyebrow">Decision Simulation</p>
        <h2 id="simulator-heading">Revenue-risk retention simulator</h2>
        <p className="section-subtitle">
          Applied strictly to current subscribers (Churn Value = 0, n ={' '}
          {formatNumber(customers.length)}), scored out-of-sample ({formatNumber(oofCount)} via
          5-fold CV OOF + {formatNumber(holdoutCount)} test holdout) so no customer is scored by a
          model trained on them.
        </p>
      </div>

      <div className="callout callout-warn">
        <strong>Scenario estimates based on stated assumptions — gross revenue, not profit.</strong>{' '}
        Actual datasets have no offer cost, success rate, margin, or post-save retention curve.
        Treat totals as directional sensitivity checks rather than forecasted earnings.
      </div>

      <div className="card mt-md">
        <div className="formula-bar">
          <div>
            <strong>Targeting rule:</strong>{' '}
            <code>
              Net Gain = P(churn) × {successRatePct}% × Monthly Charge × {monthsSaved} mo − $
              {offerCost}
            </code>{' '}
            (target only when &gt; $0)
          </div>
          <button
            type="button"
            className="copy-btn"
            onClick={() => {
              setOfferCost(DEFAULT_OFFER_COST);
              setSuccessRatePct(DEFAULT_SUCCESS_RATE);
              setMonthsSaved(DEFAULT_MONTHS);
            }}
          >
            Reset defaults
          </button>
        </div>

        <div className="slider-grid">
          <div className="slider-control">
            <div className="slider-header">
              <label htmlFor="slider-offer-cost">Offer cost per targeted customer</label>
              <span className="slider-val tabular">${offerCost}</span>
            </div>
            <input
              id="slider-offer-cost"
              type="range"
              className="styled-slider"
              min={10}
              max={200}
              step={5}
              value={offerCost}
              aria-valuetext={`${offerCost} dollars`}
              style={sliderStyle(offerCost, 10, 200)}
              onChange={(e) => setOfferCost(Number(e.target.value))}
            />
            <div className="slider-bounds">
              <span>$10</span>
              <span>$200</span>
            </div>
          </div>

          <div className="slider-control">
            <div className="slider-header">
              <label htmlFor="slider-success-rate">Assumed offer success rate</label>
              <span className="slider-val tabular">{successRatePct}%</span>
            </div>
            <input
              id="slider-success-rate"
              type="range"
              className="styled-slider"
              min={5}
              max={60}
              step={1}
              value={successRatePct}
              aria-valuetext={`${successRatePct} percent`}
              style={sliderStyle(successRatePct, 5, 60)}
              onChange={(e) => setSuccessRatePct(Number(e.target.value))}
            />
            <div className="slider-bounds">
              <span>5%</span>
              <span>60%</span>
            </div>
          </div>

          <div className="slider-control">
            <div className="slider-header">
              <label htmlFor="slider-months">Months of revenue saved</label>
              <span className="slider-val tabular">{monthsSaved} mo</span>
            </div>
            <input
              id="slider-months"
              type="range"
              className="styled-slider"
              min={1}
              max={24}
              step={1}
              value={monthsSaved}
              aria-valuetext={`${monthsSaved} months`}
              style={sliderStyle(monthsSaved, 1, 24)}
              onChange={(e) => setMonthsSaved(Number(e.target.value))}
            />
            <div className="slider-bounds">
              <span>1 mo</span>
              <span>24 mo</span>
            </div>
          </div>
        </div>

        <div className="kpi-grid mt-sm" aria-live="polite" aria-atomic="true">
          <div className="kpi-card">
            <p className="kpi-label">Customers targeted</p>
            <p className="kpi-value tabular">{formatNumber(summary.targetedCount)}</p>
            <p className="kpi-detail">
              {formatPercent(summary.targetedSharePct)} of {formatNumber(summary.totalRetained)} retained
            </p>
          </div>
          <div className="kpi-card">
            <p className="kpi-label">Expected revenue saved</p>
            <p className="kpi-value tabular">{formatCurrency(summary.expectedRevenueSaved, 0)}</p>
            <p className="kpi-detail">Gross revenue over {monthsSaved} mo (not profit)</p>
          </div>
          <div className="kpi-card risk">
            <p className="kpi-label">Total offer cost</p>
            <p className="kpi-value tabular">{formatCurrency(summary.totalOfferCost, 0)}</p>
            <p className="kpi-detail">
              {formatNumber(summary.targetedCount)} × ${offerCost} assumed cost
            </p>
          </div>
          <div className="kpi-card gain">
            <p className="kpi-label">Expected net gain</p>
            <p className={`kpi-value tabular ${summary.netGain > 0 ? 'positive' : ''}`}>
              {formatCurrency(summary.netGain, 0)}
            </p>
            <p className="kpi-detail">Revenue saved minus offer spend</p>
          </div>
        </div>

        <div className="mt-lg">
          <figure className="chart-figure">
            <p className="chart-title">Expected net gain by contract type (scenario estimate)</p>
            <p className="chart-unit">USD total across targeted customers in each contract group</p>
            <div className="chart-box" style={{ height: 200 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.byContract} margin={{ top: 8, right: 20, left: 10, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4dfd4" vertical={false} />
                  <XAxis dataKey="contract" tick={{ fill: '#48525e', fontSize: 12 }} />
                  <YAxis
                    tickFormatter={(v) => `$${Math.round(Number(v) / 1000)}k`}
                    tick={{ fill: '#48525e', fontSize: 12 }}
                  />
                  <Tooltip
                    formatter={(value, _name, item) => {
                      const p = item?.payload as { targeted?: number; totalOfferCost?: number } | undefined;
                      return [
                        `${formatCurrency(Number(value ?? 0), 0)} net (${formatNumber(p?.targeted ?? 0)} targeted · ${formatCurrency(p?.totalOfferCost ?? 0, 0)} cost)`,
                        'Expected net gain',
                      ];
                    }}
                  />
                  <Bar dataKey="expectedNetGain" radius={[4, 4, 0, 0]} maxBarSize={68}>
                    {summary.byContract.map((entry) => (
                      <Cell
                        key={entry.contract}
                        fill={
                          entry.contract === 'Month-to-month'
                            ? '#246a4f'
                            : entry.contract === 'One year'
                            ? '#0f5c6e'
                            : '#6f7984'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </figure>
        </div>

        <div className="mt-lg">
          <h3>Top 100 current customers by expected net gain</h3>
          <p className="small-note mt-sm">
            CLTV is shown strictly as extra context from the IBM file — its unit and derivation are
            not defined, so it is <strong>excluded from all money totals</strong>.
          </p>

          {summary.top100.length === 0 ? (
            <div className="callout callout-neutral mt-md">
              No retained customer exceeds $0 expected net gain under these assumptions. Lower the
              offer cost or raise the assumed success rate / months saved.
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="top100-caption"
              className="table-wrapper mt-md"
            >
              <table className="data-table stacked-table">
                <caption id="top100-caption">
                  Showing {summary.top100.length} highest expected-net-gain retained customers (of{' '}
                  {formatNumber(summary.targetedCount)} targeted)
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Rank &amp; ID</th>
                    <th scope="col">Contract</th>
                    <th scope="col">Internet</th>
                    <th scope="col" className="num">Tenure</th>
                    <th scope="col" className="num">Monthly bill</th>
                    <th scope="col" className="num">Churn prob</th>
                    <th scope="col" className="num">Expected net gain</th>
                    <th scope="col" className="num">CLTV (context)</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.top100.map((customer, index) => (
                    <tr key={customer.id}>
                      <th scope="row">
                        #{index + 1} · <span className="mono">{customer.id}</span>
                      </th>
                      <td data-label="Contract">{customer.contract}</td>
                      <td data-label="Internet">{customer.internetService}</td>
                      <td data-label="Tenure" className="num">
                        {customer.tenureMonths} mo
                      </td>
                      <td data-label="Monthly bill" className="num">
                        {formatCurrency(customer.monthlyCharges, 2)}
                      </td>
                      <td data-label="Churn prob" className="num">
                        {formatPercent(customer.prob * 100)}
                      </td>
                      <td data-label="Expected net gain" className="num contrib-neg">
                        {formatCurrency(customer.expectedNetGain, 2)}
                      </td>
                      <td data-label="CLTV (unit undefined)" className="num">
                        {formatNumber(customer.cltv)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
