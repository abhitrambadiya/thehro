import { useMemo, useState } from 'react';
import { scoreCustomerDetailed } from '../lib/churnModel.ts';
import type { CustomerFeatures, ModelParams } from '../lib/types.ts';
import { formatPercent } from '../lib/format.ts';

interface TryCustomerProps {
  params: ModelParams;
}

const INTERNET_ADDONS = [
  'Online Security',
  'Online Backup',
  'Device Protection',
  'Tech Support',
  'Streaming TV',
  'Streaming Movies',
];

const PRESETS: Array<{ label: string; values: CustomerFeatures }> = [
  {
    label: 'High-risk: new M2M fiber',
    values: {
      'Tenure Months': 3,
      'Monthly Charges': 95,
      Partner: 'No',
      Dependents: 'No',
      'Phone Service': 'Yes',
      'Multiple Lines': 'Yes',
      'Internet Service': 'Fiber optic',
      'Online Security': 'No',
      'Online Backup': 'No',
      'Device Protection': 'No',
      'Tech Support': 'No',
      'Streaming TV': 'Yes',
      'Streaming Movies': 'Yes',
      Contract: 'Month-to-month',
      'Paperless Billing': 'Yes',
      'Payment Method': 'Electronic check',
    },
  },
  {
    label: 'Mid-risk: DSL 1-year',
    values: {
      'Tenure Months': 18,
      'Monthly Charges': 62,
      Partner: 'Yes',
      Dependents: 'No',
      'Phone Service': 'Yes',
      'Multiple Lines': 'No',
      'Internet Service': 'DSL',
      'Online Security': 'No',
      'Online Backup': 'Yes',
      'Device Protection': 'No',
      'Tech Support': 'No',
      'Streaming TV': 'No',
      'Streaming Movies': 'No',
      Contract: 'One year',
      'Paperless Billing': 'Yes',
      'Payment Method': 'Mailed check',
    },
  },
  {
    label: 'Low-risk: loyal 2-year',
    values: {
      'Tenure Months': 60,
      'Monthly Charges': 74,
      Partner: 'Yes',
      Dependents: 'Yes',
      'Phone Service': 'Yes',
      'Multiple Lines': 'No',
      'Internet Service': 'DSL',
      'Online Security': 'Yes',
      'Online Backup': 'Yes',
      'Device Protection': 'Yes',
      'Tech Support': 'Yes',
      'Streaming TV': 'No',
      'Streaming Movies': 'No',
      Contract: 'Two year',
      'Paperless Billing': 'No',
      'Payment Method': 'Bank transfer (automatic)',
    },
  },
];

const SELECT_OPTIONS: Record<string, string[]> = {
  Partner: ['No', 'Yes'],
  Dependents: ['No', 'Yes'],
  'Phone Service': ['No', 'Yes'],
  'Multiple Lines': ['No', 'No phone service', 'Yes'],
  'Internet Service': ['DSL', 'Fiber optic', 'No'],
  'Online Security': ['No', 'No internet service', 'Yes'],
  'Online Backup': ['No', 'No internet service', 'Yes'],
  'Device Protection': ['No', 'No internet service', 'Yes'],
  'Tech Support': ['No', 'No internet service', 'Yes'],
  'Streaming TV': ['No', 'No internet service', 'Yes'],
  'Streaming Movies': ['No', 'No internet service', 'Yes'],
  Contract: ['Month-to-month', 'One year', 'Two year'],
  'Paperless Billing': ['No', 'Yes'],
  'Payment Method': [
    'Bank transfer (automatic)',
    'Credit card (automatic)',
    'Electronic check',
    'Mailed check',
  ],
};

export function TryCustomer({ params }: TryCustomerProps) {
  const [values, setValues] = useState<CustomerFeatures>(PRESETS[0].values);

  function updateField(name: string, nextValue: string | number) {
    setValues((prev) => {
      const updated: CustomerFeatures = { ...prev, [name]: nextValue };

      // Keep dependent service flags consistent with real dataset values.
      if (name === 'Internet Service') {
        if (nextValue === 'No') {
          for (const addon of INTERNET_ADDONS) {
            updated[addon] = 'No internet service';
          }
        } else if (prev['Internet Service'] === 'No') {
          for (const addon of INTERNET_ADDONS) {
            updated[addon] = 'No';
          }
        }
      }

      if (name === 'Phone Service') {
        if (nextValue === 'No') {
          updated['Multiple Lines'] = 'No phone service';
        } else if (prev['Phone Service'] === 'No') {
          updated['Multiple Lines'] = 'No';
        }
      }

      return updated;
    });
  }

  const scored = useMemo(() => {
    const safeTenure = Math.max(0, Math.min(72, Number(values['Tenure Months']) || 0));
    const safeMonthly = Math.max(18, Math.min(125, Number(values['Monthly Charges']) || 18));
    return scoreCustomerDetailed(
      { ...values, 'Tenure Months': safeTenure, 'Monthly Charges': safeMonthly },
      params,
    );
  }, [values, params]);

  const pct = scored.probability * 100;
  const riskTier =
    pct >= 50
      ? { label: 'High estimated risk', color: '#b43e2b', badge: 'badge badge-red' }
      : pct >= 25
      ? { label: 'Moderate estimated risk', color: '#9b6012', badge: 'badge badge-sample' }
      : { label: 'Lower estimated risk', color: '#246a4f', badge: 'badge badge-green' };

  const topContributions = scored.contributions
    .filter((c) => Math.abs(c.contribution) >= 0.01)
    .slice(0, 6);

  const hasInternet = values['Internet Service'] !== 'No';
  const hasPhone = values['Phone Service'] !== 'No';

  return (
    <section className="page-section" id="try-customer" aria-labelledby="try-heading">
      <div className="section-heading">
        <p className="section-eyebrow">Live Browser Inference</p>
        <h2 id="try-heading">Try a customer</h2>
        <p className="section-subtitle">
          Adjust the 16 account and service inputs below. Churn probability is calculated live in
          TypeScript using the exact intercept, means, scales, and coefficients exported by
          scikit-learn — zero API or server calls.
        </p>
      </div>

      <div className="try-layout">
        <div className="card">
          <div className="preset-row" role="group" aria-label="Customer example presets">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="copy-btn"
                onClick={() => setValues({ ...preset.values })}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <form className="form-grid" onSubmit={(e) => e.preventDefault()}>
            <div className="field">
              <label htmlFor="field-tenure">Tenure Months</label>
              <span id="hint-tenure" className="field-hint">0 to 72 months</span>
              <input
                id="field-tenure"
                type="number"
                min={0}
                max={72}
                step={1}
                value={Number(values['Tenure Months'])}
                aria-describedby="hint-tenure"
                onChange={(e) => updateField('Tenure Months', Number(e.target.value))}
              />
            </div>

            <div className="field">
              <label htmlFor="field-monthly">Monthly Charges (USD)</label>
              <span id="hint-monthly" className="field-hint">Typical range: $18 to $119</span>
              <input
                id="field-monthly"
                type="number"
                min={18}
                max={125}
                step={0.5}
                value={Number(values['Monthly Charges'])}
                aria-describedby="hint-monthly"
                onChange={(e) => updateField('Monthly Charges', Number(e.target.value))}
              />
            </div>

            {Object.keys(SELECT_OPTIONS).map((fieldName) => {
              const id = `field-${fieldName.toLowerCase().replace(/\s+/g, '-')}`;
              const disabledAddon =
                (INTERNET_ADDONS.includes(fieldName) && !hasInternet) ||
                (fieldName === 'Multiple Lines' && !hasPhone);
              const rawOpts = SELECT_OPTIONS[fieldName];
              const displayOpts = disabledAddon
                ? rawOpts
                : INTERNET_ADDONS.includes(fieldName)
                ? rawOpts.filter((o) => o !== 'No internet service')
                : fieldName === 'Multiple Lines'
                ? rawOpts.filter((o) => o !== 'No phone service')
                : rawOpts;

              return (
                <div className="field" key={fieldName}>
                  <label htmlFor={id}>{fieldName}</label>
                  <select
                    id={id}
                    value={String(values[fieldName])}
                    disabled={disabledAddon}
                    onChange={(e) => updateField(fieldName, e.target.value)}
                  >
                    {displayOpts.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </form>
        </div>

        <aside className="card score-panel" aria-labelledby="score-panel-heading">
          <h3 id="score-panel-heading">Predicted churn probability</h3>
          <div aria-live="polite" aria-atomic="true">
            <p className="score-readout tabular" style={{ color: riskTier.color }}>
              {formatPercent(pct)}
            </p>
            <p className="mt-sm">
              <span className={riskTier.badge}>{riskTier.label}</span>
            </p>
            <p className="small-note mt-sm">
              Log-odds: <span className="mono">{scored.logOdds.toFixed(3)}</span> (intercept{' '}
              <span className="mono">{params.intercept.toFixed(3)}</span>)
            </p>
          </div>

          <div className="risk-meter" aria-hidden="true">
            <div
              className="risk-meter-fill"
              style={{ width: `${Math.min(100, Math.max(2, pct))}%`, background: riskTier.color }}
            />
          </div>

          <h4 className="small-note" style={{ margin: '0.75rem 0 0', fontWeight: 600, color: '#171c22' }}>
            Largest log-odds contributions
          </h4>
          <ul className="contrib-list">
            {topContributions.map((item) => (
              <li className="contrib-item" key={item.feature}>
                <span>{item.label}</span>
                <span className={item.contribution >= 0 ? 'contrib-pos' : 'contrib-neg'}>
                  {item.contribution >= 0 ? '+' : ''}
                  {item.contribution.toFixed(3)}
                </span>
              </li>
            ))}
          </ul>

          <p className="small-note mt-md">
            Associations only: changing an input changes the model score based on historical
            patterns, not guaranteed real-world behavior.
          </p>
        </aside>
      </div>
    </section>
  );
}
