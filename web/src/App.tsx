import { useEffect, useState } from 'react';
import { Header } from './components/Header.tsx';
import { KpiStrip } from './components/KpiStrip.tsx';
import { KeyFindings } from './components/KeyFindings.tsx';
import { SqlExplorer } from './components/SqlExplorer.tsx';
import { ModelSection } from './components/ModelSection.tsx';
import { TryCustomer } from './components/TryCustomer.tsx';
import { RevenueSimulator } from './components/RevenueSimulator.tsx';
import { LimitationsSection } from './components/LimitationsSection.tsx';
import type {
  ModelMetricsData,
  ModelParams,
  SimulatorCustomer,
  SqlPayload,
  SummaryData,
} from './lib/types.ts';

interface DashboardData {
  summary: SummaryData;
  sql: SqlPayload;
  modelMetrics: ModelMetricsData;
  modelParams: ModelParams;
  simulatorCustomers: SimulatorCustomer[];
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load ${url} (HTTP ${response.status})`);
  }
  return (await response.json()) as T;
}

export default function App() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadAll() {
      try {
        const [summary, sql, modelMetrics, modelParams, simulatorCustomers] =
          await Promise.all([
            fetchJson<SummaryData>('/data/summary.json'),
            fetchJson<SqlPayload>('/data/sql_results.json'),
            fetchJson<ModelMetricsData>('/data/model_metrics.json'),
            fetchJson<ModelParams>('/data/model_params.json'),
            fetchJson<SimulatorCustomer[]>('/data/simulator_customers.json'),
          ]);
        if (active) {
          setData({ summary, sql, modelMetrics, modelParams, simulatorCustomers });
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
        }
      }
    }
    void loadAll();
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <main>
        <div className="status-box" role="alert">
          <h1>Dashboard data failed to load</h1>
          <p>{error}</p>
          <button
            type="button"
            className="copy-btn"
            onClick={() => window.location.reload()}
          >
            Retry
          </button>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main>
        <div className="status-box" role="status">
          <h1>Loading analysis…</h1>
          <p>Fetching precomputed SQL, model, and simulation artifacts from static assets.</p>
          <progress aria-label="Loading dashboard data" />
        </div>
      </main>
    );
  }

  return (
    <>
      <Header />
      <main className="container">
        <KpiStrip kpis={data.summary.kpis} />
        <KeyFindings findings={data.summary.findings} />
        <SqlExplorer data={data.sql} />
        <ModelSection data={data.modelMetrics} />
        <TryCustomer params={data.modelParams} />
        <RevenueSimulator customers={data.simulatorCustomers} />
        <LimitationsSection
          dataChecks={data.summary.dataChecks}
          generatedAt={data.summary.generatedAt}
        />
      </main>
      <footer className="site-footer">
        <div className="container footer-inner">
          <span>
            Portfolio project by a B.Tech CSE (AI/ML) student · Built with Python, SQLite,
            scikit-learn, React, TypeScript &amp; Recharts.
          </span>
          <span>
            IBM fictional sample data only — not affiliated with any telecom operator.
          </span>
        </div>
      </footer>
    </>
  );
}
