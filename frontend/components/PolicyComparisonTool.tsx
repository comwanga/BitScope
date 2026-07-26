"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  comparePolicies,
  fetchPolicyCatalog,
  PolicyBranchEstimate,
  PolicyCatalogResponse,
  PolicyComparisonEntry,
  PolicyComparisonResponse,
  PolicyMetric,
  PolicyMetricCertainty
} from "@/lib/api";

const CERTAINTY_STYLES: Record<PolicyMetricCertainty, string> = {
  exact: "border-forest/40 bg-forest/10 text-forest",
  derived: "border-blue-300 bg-blue-50 text-blue-800",
  estimated: "border-brass/50 bg-brass/10 text-stone-800",
  unknown: "border-stone-300 bg-stone-100 text-stone-700",
  unsupported: "border-rust/40 bg-rust/10 text-rust"
};

export function PolicyComparisonTool() {
  const [catalog, setCatalog] = useState<PolicyCatalogResponse | null>(null);
  const [leftId, setLeftId] = useState("");
  const [rightId, setRightId] = useState("");
  const [feeRate, setFeeRate] = useState("2");
  const [comparison, setComparison] = useState<PolicyComparisonResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await fetchPolicyCatalog();
        if (!active) return;
        setCatalog(result);
        setLeftId(result.default_left_policy_id);
        setRightId(result.default_right_policy_id);
        const initial = await comparePolicies(result.default_left_policy_id, result.default_right_policy_id, "2");
        if (active) setComparison(initial);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "The policy comparison tool could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function submitComparison(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setComparing(true);
    try {
      setComparison(await comparePolicies(leftId, rightId, feeRate));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The policies could not be compared.");
    } finally {
      setComparing(false);
    }
  }

  const policyOptions = catalog?.policies ?? [];

  return (
    <div className="space-y-8">
      <header className="max-w-4xl">
        <p className="text-sm font-semibold uppercase text-forest">Policy comparison</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-normal text-ink sm:text-4xl">Compare what a spending policy actually guarantees</h1>
        <p className="mt-4 text-base leading-7 text-stone-700 sm:text-lg sm:leading-8">
          Put reviewed Bitcoin policies side by side without blending facts, deterministic calculations, bounded estimates, and unavailable claims.
        </p>
      </header>

      <form onSubmit={submitComparison} className="grid gap-4 rounded-xl border border-stone-300 bg-panel p-5 shadow-sm lg:grid-cols-[1fr_auto_1fr_12rem_auto] lg:items-end">
        <PolicySelect label="First policy" value={leftId} onChange={setLeftId} options={policyOptions} />
        <span aria-hidden="true" className="hidden pb-2 text-center text-stone-500 lg:block">versus</span>
        <PolicySelect label="Second policy" value={rightId} onChange={setRightId} options={policyOptions} />
        <label className="block">
          <span className="text-sm font-semibold text-ink">Teaching fee rate</span>
          <span className="mt-1 flex rounded-md border border-stone-300 bg-white focus-within:border-forest focus-within:ring-1 focus-within:ring-forest">
            <input
              type="number"
              min="0.1"
              max="10000"
              step="0.1"
              required
              value={feeRate}
              onChange={(event) => setFeeRate(event.target.value)}
              className="min-w-0 flex-1 rounded-l-md border-0 px-3 py-2 text-sm focus:outline-none"
            />
            <span className="flex items-center border-l border-stone-300 px-3 text-xs font-semibold text-stone-600">sat/vB</span>
          </span>
        </label>
        <button
          type="submit"
          disabled={loading || comparing || !leftId || !rightId || leftId === rightId}
          className="rounded-md bg-forest px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {comparing ? "Comparing…" : "Compare"}
        </button>
      </form>

      {leftId && rightId && leftId === rightId ? <p role="alert" className="text-sm font-semibold text-rust">Choose two different policies.</p> : null}
      {error ? <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-700">{error}</p> : null}
      {loading ? <p role="status" className="text-sm text-stone-600">Loading reviewed policy definitions…</p> : null}

      {comparison ? <ComparisonResult comparison={comparison} /> : null}
    </div>
  );
}

function PolicySelect({
  label,
  value,
  onChange,
  options
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: PolicyCatalogResponse["policies"];
}) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-ink">{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-ink focus:border-forest focus:outline-none focus:ring-1 focus:ring-forest">
        {options.map((policy) => <option key={policy.policy_id} value={policy.policy_id}>{policy.title}</option>)}
      </select>
    </label>
  );
}

function ComparisonResult({ comparison }: { comparison: PolicyComparisonResponse }) {
  const [left, right] = comparison.policies;
  const leftMetrics = useMemo(() => new Map(left.metrics.map((metric) => [metric.metric_id, metric])), [left.metrics]);
  const rightMetrics = useMemo(() => new Map(right.metrics.map((metric) => [metric.metric_id, metric])), [right.metrics]);

  return (
    <div className="space-y-8">
      <section aria-labelledby="certainty-title" className="rounded-xl border border-stone-300 bg-panel p-5 shadow-sm">
        <h2 id="certainty-title" className="text-lg font-semibold text-ink">How to read the values</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {(["exact", "derived", "estimated", "unknown", "unsupported"] as PolicyMetricCertainty[]).map((certainty) => <CertaintyBadge key={certainty} certainty={certainty} />)}
        </div>
        <p className="mt-4 text-sm leading-6 text-stone-700">{comparison.transaction_template}</p>
        <div className="mt-4 rounded-md border border-brass/40 bg-brass/10 p-3 text-sm text-stone-800">
          <span className="font-semibold">Fee input: {comparison.selected_fee_rate_sat_vb} sat/vB.</span>{" "}
          {comparison.market_fee_estimate.explanation}
        </div>
      </section>

      <section aria-labelledby="metric-comparison-title">
        <h2 id="metric-comparison-title" className="text-2xl font-semibold text-ink">Policy metrics</h2>
        <div className="mt-4 overflow-x-auto rounded-xl border border-stone-300 bg-panel shadow-sm">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="border-b border-stone-300 bg-stone-100">
                <th scope="col" className="w-48 px-4 py-3 text-sm font-semibold text-ink">Metric</th>
                <PolicyHeading policy={left} />
                <PolicyHeading policy={right} />
              </tr>
            </thead>
            <tbody>
              {comparison.metric_order.map((metricId) => {
                const leftMetric = leftMetrics.get(metricId);
                const rightMetric = rightMetrics.get(metricId);
                if (!leftMetric || !rightMetric) return null;
                return (
                  <tr key={metricId} className="border-b border-stone-200 last:border-0">
                    <th scope="row" className="px-4 py-4 align-top text-sm font-semibold text-ink">{leftMetric.label}</th>
                    <MetricCell metric={leftMetric} />
                    <MetricCell metric={rightMetric} />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="branch-title" className="space-y-4">
        <div>
          <h2 id="branch-title" className="text-2xl font-semibold text-ink">Branch-by-branch estimates</h2>
          <p className="mt-2 text-sm leading-6 text-stone-700">Each card uses the same transaction shape and selected fee rate, so branch differences remain comparable.</p>
        </div>
        <div className="grid gap-5 xl:grid-cols-2">
          <PolicyBranches policy={left} />
          <PolicyBranches policy={right} />
        </div>
      </section>

      <section aria-labelledby="limitations-title" className="rounded-xl border border-stone-300 bg-panel p-5 shadow-sm">
        <h2 id="limitations-title" className="text-lg font-semibold text-ink">Boundaries and next evidence</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-stone-700">
          {comparison.warnings.map((warning) => <li key={warning}>{warning}</li>)}
        </ul>
        <div className="mt-5 flex flex-wrap gap-3">
          {comparison.policies.flatMap((policy) => policy.scenario_links).map((scenario) => (
            <Link key={scenario.scenario_id} href={scenario.href} className="rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-forest">{scenario.label}</Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function PolicyHeading({ policy }: { policy: PolicyComparisonEntry }) {
  return (
    <th scope="col" className="min-w-64 px-4 py-3 align-top">
      <span className="block text-base font-semibold text-ink">{policy.title}</span>
      <span className="mt-1 block text-xs font-normal leading-5 text-stone-600">{policy.summary}</span>
    </th>
  );
}

function MetricCell({ metric }: { metric: PolicyMetric }) {
  const unavailable = metric.certainty === "unknown" || metric.certainty === "unsupported";
  return (
    <td className="px-4 py-4 align-top text-sm text-stone-700">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-ink">{unavailable ? (metric.certainty === "unknown" ? "Not established" : "Not supported") : formatMetricValue(metric.value, metric.unit)}</span>
        <CertaintyBadge certainty={metric.certainty} />
      </div>
      <p className="mt-2 text-xs leading-5 text-stone-600">{metric.explanation}</p>
    </td>
  );
}

function CertaintyBadge({ certainty }: { certainty: PolicyMetricCertainty }) {
  return <span className={`inline-flex rounded-full border px-2 py-0.5 text-[0.68rem] font-bold uppercase tracking-wide ${CERTAINTY_STYLES[certainty]}`}>{certainty}</span>;
}

function PolicyBranches({ policy }: { policy: PolicyComparisonEntry }) {
  return (
    <article className="rounded-xl border border-stone-300 bg-panel p-5 shadow-sm">
      <h3 className="text-lg font-semibold text-ink">{policy.title}</h3>
      <div className="mt-4 grid gap-3">
        {policy.branches.map((branch) => <BranchCard key={branch.branch_id} branch={branch} />)}
      </div>
    </article>
  );
}

function BranchCard({ branch }: { branch: PolicyBranchEstimate }) {
  return (
    <div className="rounded-lg border border-stone-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h4 className="font-semibold text-ink">{branch.label}</h4>
        <span className="rounded-full border border-forest/40 bg-forest/10 px-2 py-0.5 text-xs font-semibold text-forest">{branch.required_signatures}-of-{branch.eligible_signers}</span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <BranchValue label="Relative delay" value={branch.relative_delay_blocks === null ? "None" : `${branch.relative_delay_blocks} blocks`} />
        <BranchValue label="Script" value={`${branch.script_size_bytes} bytes`} />
        <BranchValue label="Witness estimate" value={`${branch.estimated_witness_bytes} bytes`} />
        <BranchValue label="Weight estimate" value={`${branch.estimated_transaction_weight_wu} WU`} />
        <BranchValue label="Virtual size" value={`${branch.estimated_transaction_vbytes} vB`} />
        <BranchValue label="Fee estimate" value={`${branch.estimated_fee_sats} sats`} />
      </dl>
    </div>
  );
}

function BranchValue({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs text-stone-500">{label}</dt><dd className="mt-0.5 font-semibold text-ink">{value}</dd></div>;
}

function formatMetricValue(value: unknown, unit: string | null): string {
  const formatted = Array.isArray(value) ? value.join(", ") : typeof value === "object" ? JSON.stringify(value) : String(value);
  return unit ? `${formatted} ${unit}` : formatted;
}
