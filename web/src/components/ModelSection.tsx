import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ModelMetricsData } from '../lib/types.ts';
import { formatNumber, formatPercent } from '../lib/format.ts';

interface ModelSectionProps {
  data: ModelMetricsData;
}

export function ModelSection({ data }: ModelSectionProps) {
  const [calModelId, setCalModelId] = useState('logistic_regression');
  const [showAllDrivers, setShowAllDrivers] = useState(false);

  const shipped =
    data.comparison.find((m) => m.isShipped) ?? data.comparison[0];
  const calModel =
    data.comparison.find((m) => m.id === calModelId) ?? shipped;

  const cm = shipped.test.confusionMatrix;
  const calibrationPoints = calModel.test.calibrationBins
    .filter((b) => b.count > 0 && b.meanPredicted !== null && b.observedRate !== null)
    .map((b) => ({
      binLabel: b.binLabel,
      count: b.count,
      predictedPct: Number(((b.meanPredicted ?? 0) * 100).toFixed(1)),
      observedPct: Number(((b.observedRate ?? 0) * 100).toFixed(1)),
    }));

  const topDriversChart = data.drivers.slice(0, 12).map((d) => ({
    label:
      d.category === 'Numeric (+1 SD)'
        ? `${d.feature} (+1 SD)`
        : `${d.feature}: ${d.category}`,
    coef: d.coef,
    oddsRatio: d.oddsRatio,
    reference: d.reference,
    summary: d.summary,
  }));

  const visibleDrivers = showAllDrivers ? data.drivers : data.drivers.slice(0, 12);

  return (
    <section className="page-section" id="model" aria-labelledby="model-heading">
      <div className="section-heading">
        <p className="section-eyebrow">Explainable Churn Model</p>
        <h2 id="model-heading">Model comparison, calibration &amp; drivers</h2>
        <p className="section-subtitle">
          Stratified 80/20 split ({formatNumber(data.splitInfo.trainRows)} train /{' '}
          {formatNumber(data.splitInfo.testRows)} test, seed {data.splitInfo.seed}), 5-fold stratified
          CV on training data, {data.features.length} features ({data.encodedFeatureCount} encoded
          columns). No oversampling or class weights, so predicted probabilities stay calibrated for
          dollar calculations.
        </p>
      </div>

      {/* Comparison Table */}
      <div className="card">
        <h3>Model comparison</h3>
        <p className="small-note mt-sm">
          Held-out test ROC-AUC differs by only 0.0031 between Logistic Regression (0.8465) and
          Histogram Gradient Boosting (0.8496). Shipping Logistic Regression trades negligible ranking
          difference for transparent odds ratios and exact in-browser scoring.
        </p>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="model-comp-caption"
          className="table-wrapper mt-md"
        >
          <table className="data-table stacked-table">
            <caption id="model-comp-caption">
              5-fold CV on train set vs. held-out test metrics (classification threshold = 0.50)
            </caption>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col" className="num">CV ROC-AUC</th>
                <th scope="col" className="num">Test ROC-AUC</th>
                <th scope="col" className="num">Test PR-AUC</th>
                <th scope="col" className="num">Precision</th>
                <th scope="col" className="num">Recall</th>
                <th scope="col" className="num">Brier</th>
              </tr>
            </thead>
            <tbody>
              {data.comparison.map((row) => (
                <tr key={row.id} className={row.isShipped ? 'shipped-row' : ''}>
                  <th scope="row">
                    {row.name}
                    {row.isShipped && (
                      <>
                        {' '}
                        <span className="badge badge-teal">Shipped</span>
                      </>
                    )}
                  </th>
                  <td data-label="CV ROC-AUC" className="num">
                    {row.cvRocAucMean.toFixed(4)} ± {row.cvRocAucStd.toFixed(4)}
                  </td>
                  <td data-label="Test ROC-AUC" className="num">
                    {row.test.rocAuc.toFixed(4)}
                  </td>
                  <td data-label="Test PR-AUC" className="num">
                    {row.test.prAuc.toFixed(4)}
                  </td>
                  <td data-label="Precision (@0.50)" className="num">
                    {formatPercent(row.test.precision * 100)}
                  </td>
                  <td data-label="Recall (@0.50)" className="num">
                    {formatPercent(row.test.recall * 100)}
                  </td>
                  <td data-label="Brier score" className="num">
                    {row.test.brierScore.toFixed(4)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confusion Matrix + Calibration */}
      <div className="two-col mt-md">
        <div className="card">
          <h3>Confusion matrix (Logistic Regression)</h3>
          <p className="small-note mt-sm">
            Held-out test set (n = {formatNumber(data.splitInfo.testRows)}) at threshold 0.50 ·
            Accuracy {formatPercent(shipped.test.accuracy * 100)} · F1{' '}
            {shipped.test.f1.toFixed(3)}
          </p>

          <div className="cm-grid" role="table" aria-label="Test set confusion matrix at threshold 0.50">
            <div className="cm-corner" role="columnheader">
              Actual \ Pred
            </div>
            <div className="cm-col-head" role="columnheader">
              Pred: Stay (0)
            </div>
            <div className="cm-col-head" role="columnheader">
              Pred: Leave (1)
            </div>

            <div className="cm-row-head" role="rowheader">
              Actual: Stay
            </div>
            <div className="cm-cell good" role="cell">
              <div className="cm-value">{formatNumber(cm.tn)}</div>
              <div className="cm-label">True negative</div>
            </div>
            <div className="cm-cell warn" role="cell">
              <div className="cm-value">{formatNumber(cm.fp)}</div>
              <div className="cm-label">False positive</div>
            </div>

            <div className="cm-row-head" role="rowheader">
              Actual: Leave
            </div>
            <div className="cm-cell miss" role="cell">
              <div className="cm-value">{formatNumber(cm.fn)}</div>
              <div className="cm-label">False negative</div>
            </div>
            <div className="cm-cell good" role="cell">
              <div className="cm-value">{formatNumber(cm.tp)}</div>
              <div className="cm-label">True positive</div>
            </div>
          </div>

          <div className="callout callout-neutral mt-md">
            <strong>Why 0.50 is not the offer cutoff:</strong> Threshold 0.50 is only for summarizing
            classification errors. In the simulator, a lower-probability customer with a high monthly
            bill can still have positive expected net gain, while a low-bill churner might not cover
            the offer cost.
          </div>
        </div>

        <div className="card">
          <div className="sql-panel-head">
            <div>
              <h3>Probability calibration</h3>
              <p className="small-note">Test set Brier score: {calModel.test.brierScore.toFixed(4)} (lower is better)</p>
            </div>
            <div>
              <label htmlFor="cal-model-select" className="visually-hidden">
                Choose model for calibration chart
              </label>
              <select
                id="cal-model-select"
                value={calModelId}
                onChange={(e) => setCalModelId(e.target.value)}
                className="copy-btn"
              >
                {data.comparison.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <figure className="chart-figure">
            <p className="chart-title">Mean predicted vs. observed churn rate</p>
            <p className="chart-unit">10 uniform probability bins (%) · dashed diagonal = perfect calibration</p>
            <div className="chart-box" style={{ height: 245 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={calibrationPoints} margin={{ top: 8, right: 16, left: 0, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4dfd4" />
                  <XAxis
                    type="number"
                    dataKey="predictedPct"
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#48525e', fontSize: 12 }}
                    label={{ value: 'Mean predicted (%)', position: 'insideBottom', offset: -8, fill: '#48525e', fontSize: 12 }}
                  />
                  <YAxis
                    type="number"
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#48525e', fontSize: 12 }}
                    label={{ value: 'Observed (%)', angle: -90, position: 'insideLeft', offset: 14, fill: '#48525e', fontSize: 12 }}
                  />
                  <ReferenceLine
                    segment={[
                      { x: 0, y: 0 },
                      { x: 100, y: 100 },
                    ]}
                    stroke="#7b848e"
                    strokeDasharray="5 5"
                  />
                  <Tooltip
                    formatter={(value, name) => [`${Number(value ?? 0).toFixed(1)}%`, name === 'observedPct' ? 'Observed rate' : String(name)]}
                    labelFormatter={(_label, payload) => {
                      const pt = payload?.[0]?.payload as { binLabel?: string; count?: number; predictedPct?: number } | undefined;
                      return pt ? `Bin ${pt.binLabel} (n=${pt.count}) · Predicted ${pt.predictedPct}%` : '';
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="observedPct"
                    stroke="#0f5c6e"
                    strokeWidth={2.5}
                    dot={{ r: 4.5, fill: '#0f5c6e', stroke: '#ffffff', strokeWidth: 1.5 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <figcaption className="chart-caption">
              Empty bins (e.g., 90–100% with 0 test customers) are omitted. Small dip near 40–50% reflects finite test-bin counts (n = 103).
            </figcaption>
          </figure>
        </div>
      </div>

      {/* Drivers */}
      <div className="card mt-md">
        <h3>Key churn associations (Logistic Regression coefficients)</h3>
        <p className="small-note mt-sm">
          Log-odds coefficients holding other listed features constant. Positive (red) = higher churn
          odds; negative (green) = lower churn odds. These are <strong>associations, never causes</strong>.
        </p>

        <figure className="chart-figure mt-md">
          <p className="chart-title">Top 12 features by coefficient magnitude</p>
          <p className="chart-unit">Standardized log-odds for numeric features (+1 SD); vs. reference category for categorical features</p>
          <div className="chart-box" style={{ height: 360 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topDriversChart}
                layout="vertical"
                margin={{ top: 6, right: 24, left: 16, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e4dfd4" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[-1.9, 1.4]}
                  tick={{ fill: '#48525e', fontSize: 12 }}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={190}
                  tick={{ fill: '#171c22', fontSize: 11.5 }}
                />
                <ReferenceLine x={0} stroke="#171c22" strokeWidth={1.2} />
                <Tooltip
                  formatter={(value, _name, item) => {
                    const p = item?.payload as { oddsRatio?: number; reference?: string } | undefined;
                    return [
                      `${Number(value ?? 0) >= 0 ? '+' : ''}${Number(value ?? 0).toFixed(4)} (OR ${p?.oddsRatio?.toFixed(3)}x vs ${p?.reference})`,
                      'Log-odds coef',
                    ];
                  }}
                />
                <Bar dataKey="coef" radius={[3, 3, 3, 3]} maxBarSize={20}>
                  {topDriversChart.map((entry) => (
                    <Cell
                      key={entry.label}
                      fill={entry.coef >= 0 ? '#b43e2b' : '#246a4f'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <figcaption className="chart-caption">
            Reading tip: “Dependents: Yes” has the largest negative coefficient (−1.63) — a known quirk
            of IBM’s extended dataset (6.5% vs. 32.6% churn). Service add-ons overlap with Monthly Charges
            and “No internet service”, so adjusted coefficients reflect joint effects.
          </figcaption>
        </figure>

        <div className="sql-panel-head mt-md">
          <p className="small-note">
            Showing {visibleDrivers.length} of {data.drivers.length} encoded parameters in plain English.
          </p>
          <button
            type="button"
            className="disclosure-btn"
            aria-expanded={showAllDrivers}
            onClick={() => setShowAllDrivers((prev) => !prev)}
          >
            {showAllDrivers ? 'Show top 12 only' : `Show all ${data.drivers.length} coefficients`}
          </button>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="drivers-table-caption"
          className="table-wrapper mt-sm"
        >
          <table className="data-table stacked-table">
            <caption id="drivers-table-caption">
              Logistic Regression coefficients, odds ratios, and plain-English association notes
            </caption>
            <thead>
              <tr>
                <th scope="col">Feature &amp; value</th>
                <th scope="col">Reference</th>
                <th scope="col" className="num">Coef</th>
                <th scope="col" className="num">Odds ratio</th>
                <th scope="col">Plain-English association</th>
              </tr>
            </thead>
            <tbody>
              {visibleDrivers.map((d) => (
                <tr key={`${d.feature}-${d.category}`}>
                  <th scope="row">
                    {d.feature}: {d.category}
                  </th>
                  <td data-label="Reference">{d.reference}</td>
                  <td data-label="Coef" className={`num ${d.coef > 0 ? 'contrib-pos' : 'contrib-neg'}`}>
                    {d.coef >= 0 ? '+' : ''}
                    {d.coef.toFixed(4)}
                  </td>
                  <td data-label="Odds ratio" className="num">
                    {d.oddsRatio.toFixed(3)}×
                    {d.altStepOddsRatio !== null && d.altStepLabel && (
                      <div className="small-note">
                        {d.altStepOddsRatio.toFixed(2)}× {d.altStepLabel}
                      </div>
                    )}
                  </td>
                  <td data-label="Association">{d.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
