import { useState } from 'react';
import type { SqlPayload } from '../lib/types.ts';
import { formatNumber, formatPercent, formatSqlCell, formatSqlHeader } from '../lib/format.ts';

interface SqlExplorerProps {
  data: SqlPayload;
}

export function SqlExplorer({ data }: SqlExplorerProps) {
  const [selectedId, setSelectedId] = useState(data.queries[0]?.id ?? '');
  const [copied, setCopied] = useState(false);
  const [showMapping, setShowMapping] = useState(true);

  const activeQuery =
    data.queries.find((q) => q.id === selectedId) ?? data.queries[0];

  async function handleCopy() {
    if (!activeQuery) return;
    try {
      await navigator.clipboard.writeText(activeQuery.sql);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  if (!activeQuery) return null;

  return (
    <section className="page-section" id="sql" aria-labelledby="sql-heading">
      <div className="section-heading">
        <p className="section-eyebrow">SQL Analysis</p>
        <h2 id="sql-heading">SQL explorer</h2>
        <p className="section-subtitle">
          All eight queries live in standalone commented <span className="mono">.sql</span> files,
          run against a cleaned SQLite database during the build, and export directly here.
        </p>
      </div>

      <div className="card">
        <div className="sql-picker" role="tablist" aria-label="Choose an SQL query">
          {data.queries.map((query, index) => (
            <button
              key={query.id}
              type="button"
              role="tab"
              aria-selected={query.id === activeQuery.id}
              aria-controls="sql-active-panel"
              id={`tab-${query.id}`}
              className="tab-btn"
              onClick={() => {
                setSelectedId(query.id);
                setCopied(false);
              }}
            >
              {index + 1}. {query.title}
            </button>
          ))}
        </div>

        <div
          id="sql-active-panel"
          role="tabpanel"
          aria-labelledby={`tab-${activeQuery.id}`}
        >
          <div className="sql-panel-head">
            <div>
              <h3>{activeQuery.title}</h3>
              <p className="small-note">{activeQuery.question} · <span className="mono">{activeQuery.filename}</span></p>
            </div>
            <button type="button" className="copy-btn" onClick={handleCopy}>
              {copied ? 'Copied SQL' : 'Copy SQL'}
            </button>
          </div>

          <pre className="code-block">
            <code>{activeQuery.sql}</code>
          </pre>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="sql-result-caption"
            className="table-wrapper"
          >
            <table className="data-table stacked-table">
              <caption id="sql-result-caption">
                Query result — {activeQuery.rows.length} rows
              </caption>
              <thead>
                <tr>
                  {activeQuery.columns.map((col) => {
                    const isNum = activeQuery.rows.some((r) => typeof r[col] === 'number');
                    return (
                      <th key={col} scope="col" className={isNum ? 'num' : ''}>
                        {formatSqlHeader(col)}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {activeQuery.rows.map((row, rowIdx) => (
                  <tr key={rowIdx}>
                    {activeQuery.columns.map((col, colIdx) => {
                      const val = row[col];
                      const formatted = formatSqlCell(col, val);
                      if (colIdx === 0) {
                        return (
                          <th key={col} scope="row">
                            {formatted}
                          </th>
                        );
                      }
                      return (
                        <td
                          key={col}
                          data-label={formatSqlHeader(col)}
                          className={typeof val === 'number' ? 'num' : ''}
                        >
                          {formatted}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-lg">
          <div className="sql-panel-head">
            <div>
              <h3>Explicit churn reason mapping (Query 7)</h3>
              <p className="small-note">
                Every raw <span className="mono">Churn Reason</span> (20 values, 1,869 churners) is mapped transparently into four groups in SQLite.
              </p>
            </div>
            <button
              type="button"
              className="disclosure-btn"
              aria-expanded={showMapping}
              aria-controls="reason-mapping-panel"
              onClick={() => setShowMapping((prev) => !prev)}
            >
              {showMapping ? 'Hide mapping table' : 'Show mapping table'}
            </button>
          </div>

          {showMapping && (
            <div
              id="reason-mapping-panel"
              tabIndex={0}
              role="region"
              aria-labelledby="mapping-caption"
              className="table-wrapper"
            >
              <table className="data-table stacked-table">
                <caption id="mapping-caption">
                  20 raw churn reasons mapped to Competitor, Service or Support, Price, and Other
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Raw churn reason</th>
                    <th scope="col">Group</th>
                    <th scope="col" className="num">Churned</th>
                    <th scope="col" className="num">Share</th>
                    <th scope="col">Mapping note</th>
                  </tr>
                </thead>
                <tbody>
                  {data.reasonMapping.map((item) => (
                    <tr key={item.churnReason}>
                      <th scope="row">{item.churnReason}</th>
                      <td data-label="Group">
                        <span
                          className={
                            item.reasonGroup === 'Competitor'
                              ? 'badge badge-red'
                              : item.reasonGroup === 'Service or Support'
                              ? 'badge badge-teal'
                              : item.reasonGroup === 'Price'
                              ? 'badge badge-sample'
                              : 'badge badge-neutral'
                          }
                        >
                          {item.reasonGroup}
                        </span>
                      </td>
                      <td data-label="Churned" className="num">
                        {formatNumber(item.churnedCustomers)}
                      </td>
                      <td data-label="Share" className="num">
                        {formatPercent(item.shareOfChurnersPct)}
                      </td>
                      <td data-label="Mapping note">{item.note}</td>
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
