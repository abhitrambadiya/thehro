import type { SummaryData } from '../lib/types.ts';

interface LimitationsSectionProps {
  dataChecks: SummaryData['dataChecks'];
  generatedAt: string;
}

export function LimitationsSection({ dataChecks, generatedAt }: LimitationsSectionProps) {
  return (
    <section className="page-section" id="limitations" aria-labelledby="limits-heading">
      <div className="section-heading">
        <p className="section-eyebrow">Transparency</p>
        <h2 id="limits-heading">Limitations &amp; method</h2>
        <p className="section-subtitle">
          Honest scope boundaries, data-hygiene steps, leakage guards, and modeling assumptions.
        </p>
      </div>

      <div className="limits-grid">
        <article className="card limit-card">
          <h3>Scope &amp; external validity</h3>
          <ul>
            <li>
              <strong>Fictional sample data:</strong> Built from IBM’s synthetic California telecom
              sample (7,043 rows, 33 columns, single quarter snapshot).
            </li>
            <li>
              <strong>No market generalization:</strong> Findings say nothing about Jio, Indian
              telecom subscribers, or any real-world operator.
            </li>
            <li>
              <strong>Association, not causation:</strong> Observational patterns (such as fiber
              without tech support having higher churn) cannot prove that adding a feature will
              prevent churn. A randomized holdout test is required for causal lift.
            </li>
          </ul>
        </article>

        <article className="card limit-card">
          <h3>Simulator &amp; financial caveats</h3>
          <ul>
            <li>
              <strong>Gross revenue, not profit:</strong> Monthly charges ignore gross margin,
              network service costs, and cannibalization of customers who would stay without an
              offer.
            </li>
            <li>
              <strong>Uniform success rate:</strong> Real campaigns rarely convert high-risk and
              moderate-risk customers at the same rate.
            </li>
            <li>
              <strong>No survival decay:</strong> Multiplying by fixed months assumes saved
              customers stay the entire window with zero discounting.
            </li>
            <li>
              <strong>CLTV excluded from sums:</strong> Unit and derivation of IBM’s CLTV field are
              undefined, so it is context only.
            </li>
          </ul>
        </article>

        <article className="card limit-card">
          <h3>Leakage prevention &amp; excluded columns</h3>
          <p className="small-note mt-sm">
            Validation fails loudly if any excluded column enters the 16-feature pipeline:
          </p>
          <div className="feature-chips" aria-label="Excluded columns">
            {dataChecks.excludedFeatures.map((col) => (
              <span className="chip" key={col}>
                {col}
              </span>
            ))}
          </div>
          <ul>
            <li>
              <code>Churn Score</code>, <code>Churn Label</code>, <code>Churn Reason</code>, and{' '}
              <code>CLTV</code> are excluded as target leakage or unclear post-hoc origin.
            </li>
            <li>
              <code>Gender</code> and <code>Senior Citizen</code> are excluded so retention offers
              do not depend on demographic attributes.
            </li>
            <li>
              <code>Total Charges</code> is cleaned (11 blanks at tenure = 0 set to 0) for SQL, then
              excluded from the model because it overlaps with tenure × monthly charges.
            </li>
          </ul>
        </article>

        <article className="card limit-card">
          <h3>Fairness, collinearity &amp; reproducibility</h3>
          <ul>
            <li>
              <strong>Household-status note:</strong> <code>Dependents</code> and{' '}
              <code>Partner</code> are kept per spec; <code>Dependents = Yes</code> carries the
              largest negative coefficient (−1.63; a notable IBM synthetic artifact). Production
              teams should review proxy/fairness policy before targeting offers on household status.
            </li>
            <li>
              <strong>Collinear flags:</strong> Add-on columns repeat “No internet service” and
              “No phone service”, overlapping with <code>Internet Service</code>,{' '}
              <code>Phone Service</code>, and <code>Monthly Charges</code>. Predictions remain well
              calibrated; read individual odds ratios as joint associations.
            </li>
            <li>
              <strong>One-command rebuild:</strong> Run{' '}
              <code>.venv/bin/python pipeline/run.py</code> to validate, clean, rebuild SQLite, run
              all 8 queries, train models, and regenerate JSON + Looker CSV.
            </li>
            <li>
              <strong>Last pipeline export:</strong> <span className="mono">{generatedAt}</span>
            </li>
          </ul>
        </article>
      </div>
    </section>
  );
}
