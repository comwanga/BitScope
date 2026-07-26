"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  advanceReviewerDemo,
  downloadReviewerProofBundle,
  fetchReviewerDefinition,
  fetchReviewerDemo,
  fetchScenarioEvidence,
  fetchScenarioLifecycle,
  resetReviewerDemo,
  reviewerBackendUrl,
  ReviewerDemoDefinition,
  ReviewerDemoRun,
  ReviewerEvidenceRecord,
  startReviewerDemo,
  TransactionLifecycleTimeline
} from "@/lib/api";

const POINTER_KEY = "bitscope-reviewer-run";

export function CapstoneReviewerDemo() {
  const [manifest, setManifest] = useState<ReviewerDemoDefinition | null>(null);
  const [selectedScenario, setSelectedScenario] = useState("");
  const [demo, setDemo] = useState<ReviewerDemoRun | null>(null);
  const [evidence, setEvidence] = useState<ReviewerEvidenceRecord[]>([]);
  const [lifecycle, setLifecycle] = useState<TransactionLifecycleTimeline | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [bundleDownloaded, setBundleDownloaded] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const definition = await fetchReviewerDefinition();
        if (!active) return;
        setManifest(definition);
        setSelectedScenario(definition.default_scenario_id);
        const pointer = readPointer();
        if (pointer) {
          try {
            const restored = await fetchReviewerDemo(pointer.runId, pointer.labSessionId);
            if (!active) return;
            setDemo(restored);
            setSelectedScenario(restored.run.scenario_id);
            setNotice("Restored the backend-owned reviewer run. Continue it or reset safely.");
            const artifacts = await loadArtifacts(restored);
            if (active) {
              setEvidence(artifacts.evidence);
              setLifecycle(artifacts.lifecycle);
            }
          } catch {
            clearPointer();
          }
        }
      } catch (caught) {
        if (active) setError(messageFrom(caught, "Reviewer Mode prerequisites could not be loaded."));
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function start() {
    setWorking(true);
    setError("");
    setNotice("");
    setBundleDownloaded(false);
    try {
      const started = await startReviewerDemo(selectedScenario);
      await acceptDemo(started);
      setNotice("Clean lab created. The first checkpoint will verify Bitcoin Core and confirm regtest.");
    } catch (caught) {
      setError(messageFrom(caught, "Reviewer Mode could not start."));
    } finally {
      setWorking(false);
    }
  }

  async function advance() {
    if (!demo) return;
    setWorking(true);
    setError("");
    setNotice("");
    try {
      const advanced = await advanceReviewerDemo(demo);
      await acceptDemo(advanced);
      setNotice(
        advanced.run.current_state === "ready"
          ? "Bitcoin Core and regtest are verified. The reviewed scenario is ready to execute."
          : "Scenario execution reached a persisted terminal checkpoint."
      );
    } catch (caught) {
      setError(`${messageFrom(caught, "The reviewer run stopped.")} No step was silently skipped; reload or use Reset safely.`);
      try {
        const refreshed = await fetchReviewerDemo(demo.run.run_id, demo.lab.session_id);
        await acceptDemo(refreshed);
      } catch {
        // Keep the last persisted client snapshot when the backend is unavailable.
      }
    } finally {
      setWorking(false);
    }
  }

  async function reset() {
    if (!demo) return;
    setWorking(true);
    setError("");
    setNotice("");
    setBundleDownloaded(false);
    try {
      let current = demo;
      try {
        current = await fetchReviewerDemo(demo.run.run_id, demo.lab.session_id);
      } catch {
        // The reset endpoint still performs optimistic revision validation.
      }
      const result = await resetReviewerDemo(current, selectedScenario);
      await acceptDemo(result.replacement);
      setNotice(
        result.interrupted_run_recovered
          ? `Interrupted run preserved as ${result.previous_final_state}; session-owned resources were cleaned before replacement.`
          : `Previous run preserved as ${result.previous_final_state}; a fresh isolated lab is ready.`
      );
    } catch (caught) {
      setError(messageFrom(caught, "Reviewer Mode could not reset safely."));
    } finally {
      setWorking(false);
    }
  }

  async function exportBundle() {
    if (!demo?.can_export) return;
    setWorking(true);
    setError("");
    try {
      const blob = await downloadReviewerProofBundle(demo);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `bitscope-proof-${demo.run.run_id}.zip`;
      anchor.click();
      URL.revokeObjectURL(url);
      setBundleDownloaded(true);
      setNotice("Deterministic proof bundle downloaded.");
    } catch (caught) {
      setError(messageFrom(caught, "The proof bundle could not be downloaded."));
    } finally {
      setWorking(false);
    }
  }

  async function acceptDemo(next: ReviewerDemoRun) {
    setDemo(next);
    writePointer(next);
    const artifacts = await loadArtifacts(next);
    setEvidence(artifacts.evidence);
    setLifecycle(artifacts.lifecycle);
  }

  return (
    <div className="space-y-8">
      <header className="max-w-4xl">
        <p className="text-sm font-semibold uppercase text-forest">Reviewer Mode</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-normal text-ink sm:text-4xl">Run the capstone from node check to cleanup proof</h1>
        <p className="mt-4 text-base leading-7 text-stone-700 sm:text-lg sm:leading-8">
          One persistent walkthrough shows the reviewed scenario, expected attacks, actual Bitcoin Core output, lifecycle, deterministic export, and final cleanup state.
        </p>
      </header>

      {error ? <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-700"><span className="font-semibold">Reviewer action stopped.</span> {error}</div> : null}
      {notice ? <p role="status" className="rounded-lg border border-forest/30 bg-forest/10 p-4 text-sm text-stone-800">{notice}</p> : null}
      {loading ? <p role="status" className="text-sm text-stone-600">Loading the deterministic reviewer manifest…</p> : null}

      {manifest ? (
        <>
          <Prerequisites manifest={manifest} />
          <ScenarioPicker manifest={manifest} selected={selectedScenario} onSelect={setSelectedScenario} disabled={working} />

          <section className="rounded-xl border border-stone-300 bg-panel p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-semibold text-ink">Run controls</h2>
                <p className="mt-1 text-sm text-stone-600">Every action persists a revision before moving forward. Reset never overwrites run history.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {!demo ? <ActionButton onClick={start} disabled={working}>Start clean demo</ActionButton> : null}
                {demo?.can_advance ? <ActionButton onClick={advance} disabled={working}>{demo.run.current_state === "created" ? "Verify node" : "Run scenario"}</ActionButton> : null}
                {demo ? <button type="button" onClick={reset} disabled={working} className="rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-ink hover:border-forest disabled:opacity-50">Reset into selected path</button> : null}
                {demo?.can_export ? <button type="button" onClick={exportBundle} disabled={working} className="rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-forest disabled:opacity-50">{bundleDownloaded ? "Bundle downloaded" : "Download proof bundle"}</button> : null}
              </div>
            </div>
            {working ? <p className="mt-4 text-sm font-semibold text-forest" role="status">Persisting the next reviewer checkpoint…</p> : null}
          </section>

          {demo ? <RunOverview demo={demo} /> : null}
          <Walkthrough manifest={manifest} demo={demo} evidence={evidence} lifecycle={lifecycle} bundleDownloaded={bundleDownloaded} />
          {demo ? <ExpectedFailures demo={demo} /> : null}
          {lifecycle?.events.length ? <LifecycleEvidence timeline={lifecycle} /> : null}
          {evidence.length ? <CoreEvidence records={evidence} /> : null}
          {demo ? <ExportAndCleanup demo={demo} onExport={exportBundle} downloaded={bundleDownloaded} /> : null}
          <Limitations manifest={manifest} />
        </>
      ) : null}
    </div>
  );
}

function Prerequisites({ manifest }: { manifest: ReviewerDemoDefinition }) {
  return (
    <section className="rounded-xl border border-brass/40 bg-brass/10 p-5">
      <h2 className="text-lg font-semibold text-ink">Before the five-minute demo</h2>
      <ul className="mt-3 grid gap-2 text-sm leading-6 text-stone-700 md:grid-cols-2">{manifest.prerequisites.map((item) => <li key={item} className="flex gap-2"><span aria-hidden="true" className="text-brass">◆</span><span>{item}</span></li>)}</ul>
    </section>
  );
}

function ScenarioPicker({ manifest, selected, onSelect, disabled }: { manifest: ReviewerDemoDefinition; selected: string; onSelect: (id: string) => void; disabled: boolean }) {
  return (
    <section aria-labelledby="scenario-picker-title">
      <h2 id="scenario-picker-title" className="text-2xl font-semibold text-ink">Choose the reviewer path</h2>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {manifest.scenarios.map((scenario) => {
          const active = selected === scenario.scenario_id;
          const fallback = scenario.scenario_id === manifest.fallback_scenario_id;
          return (
            <button key={scenario.scenario_id} type="button" aria-pressed={active} disabled={disabled} onClick={() => onSelect(scenario.scenario_id)} className={`rounded-xl border p-5 text-left transition disabled:cursor-not-allowed disabled:opacity-70 ${active ? "border-forest bg-forest/10 ring-2 ring-forest/20" : "border-stone-300 bg-panel hover:border-forest"}`}>
              <span className="text-xs font-bold uppercase tracking-wide text-forest">{fallback ? "Short fallback" : "Default flagship"}</span>
              <span className="mt-2 block text-lg font-semibold text-ink">{scenario.name}</span>
              <span className="mt-2 block text-sm leading-6 text-stone-700">{scenario.summary}</span>
              <span className="mt-3 block text-xs text-stone-500">{scenario.step_count} steps · {scenario.assertion_count} assertions · {scenario.required_network}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function RunOverview({ demo }: { demo: ReviewerDemoRun }) {
  const definition = demo.definition.definition;
  return (
    <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4" aria-label="Current reviewer run">
      <FactCard label="Scenario" value={definition.name} detail={definition.summary} />
      <FactCard label="Bitcoin Core" value={demo.run.bitcoin_core_version ?? "Pending verification"} detail={`Runtime chain: ${demo.run.runtime_chain}`} />
      <FactCard label="Persistent run" value={demo.run.current_state} detail={`Revision ${demo.run.revision} · ${demo.run.run_id}`} />
      <FactCard label="Cleanup" value={demo.run.cleanup_status} detail={`${demo.lab.owned_wallets.length} session-owned wallet namespace(s)`} />
    </section>
  );
}

function Walkthrough({ manifest, demo, evidence, lifecycle, bundleDownloaded }: { manifest: ReviewerDemoDefinition; demo: ReviewerDemoRun | null; evidence: ReviewerEvidenceRecord[]; lifecycle: TransactionLifecycleTimeline | null; bundleDownloaded: boolean }) {
  return (
    <section aria-labelledby="walkthrough-title">
      <h2 id="walkthrough-title" className="text-2xl font-semibold text-ink">Twelve reviewer checkpoints</h2>
      <ol className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {manifest.walkthrough.map((step) => {
          const status = walkthroughStatus(step.ordinal, demo, evidence, lifecycle, bundleDownloaded);
          return (
            <li key={step.step_id} className={`rounded-lg border p-4 ${status === "complete" ? "border-forest/40 bg-forest/10" : status === "ready" ? "border-brass/50 bg-brass/10" : "border-stone-300 bg-panel"}`}>
              <div className="flex items-start gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">{step.ordinal}</span><div><h3 className="font-semibold text-ink">{step.title}</h3><p className="mt-1 text-xs font-bold uppercase tracking-wide text-stone-500">{status}</p></div></div>
              <p className="mt-3 text-sm leading-6 text-stone-700">{step.explanation}</p>
              <p className="mt-2 text-xs text-stone-500">Evidence: {step.evidence_source}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function ExpectedFailures({ demo }: { demo: ReviewerDemoRun }) {
  return (
    <section aria-labelledby="attacks-title" className="rounded-xl border border-stone-300 bg-panel p-5 shadow-sm">
      <h2 id="attacks-title" className="text-xl font-semibold text-ink">Expected attacks and failed steps</h2>
      {!demo.run.expected_failures.length && !demo.run.unexpected_failures.length ? <p className="mt-3 text-sm text-stone-600">Expected attack results appear here after scenario execution.</p> : null}
      <div className="mt-4 grid gap-3">
        {demo.run.expected_failures.map((failure) => <FailureCard key={failure.failure_id} expected failure={failure} />)}
        {demo.run.unexpected_failures.map((failure) => <FailureCard key={failure.failure_id} expected={false} failure={failure} />)}
      </div>
    </section>
  );
}

function FailureCard({ failure, expected }: { failure: ReviewerDemoRun["run"]["expected_failures"][number]; expected: boolean }) {
  return (
    <article className={`rounded-lg border p-4 ${expected ? "border-forest/30 bg-forest/10" : "border-red-300 bg-red-50"}`}>
      <div className="flex flex-wrap items-center gap-2"><span className="font-semibold text-ink">{failure.code}</span><span className="rounded-full border border-current px-2 py-0.5 text-[0.68rem] font-bold uppercase">{expected ? "rejected as expected" : "unexpected failure"}</span></div>
      <p className="mt-2 text-sm leading-6 text-stone-700">{failure.safe_message}</p>
      {failure.raw_safe_details ? <details className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-forest">Raw bounded failure details</summary><JsonBlock value={failure.raw_safe_details} /></details> : null}
    </article>
  );
}

function LifecycleEvidence({ timeline }: { timeline: TransactionLifecycleTimeline }) {
  return (
    <section aria-labelledby="lifecycle-title">
      <div className="flex items-end justify-between gap-3"><div><h2 id="lifecycle-title" className="text-2xl font-semibold text-ink">Recorded transaction lifecycle</h2><p className="mt-2 text-sm text-stone-600">{timeline.events.length} backend-recorded events; the frontend does not infer state.</p></div><Link href={`/scenarios?run=${timeline.run_id}&session=${timeline.lab_session_id}`} className="text-sm font-semibold text-forest underline underline-offset-4">Open scenario tools</Link></div>
      <ol className="mt-4 space-y-3 border-l-2 border-stone-300 pl-5">
        {timeline.events.map((event) => <li key={event.event_id} className="relative rounded-lg border border-stone-300 bg-panel p-4 shadow-sm before:absolute before:-left-[1.72rem] before:top-5 before:h-3 before:w-3 before:rounded-full before:bg-forest"><div className="flex flex-wrap items-center gap-2"><span className="font-semibold text-ink">{event.event_type.replaceAll("_", " ")}</span><span className="text-xs text-stone-500">{event.track_id}</span></div><p className="mt-2 text-sm leading-6 text-stone-700">{event.explanation}</p><CommandLine executable={event.cli_command.executable} arguments={event.cli_command.arguments} /><details className="mt-2"><summary className="cursor-pointer text-xs font-semibold text-forest">Raw Core result</summary><JsonBlock value={event.raw_safe_core_result} /></details></li>)}
      </ol>
    </section>
  );
}

function CoreEvidence({ records }: { records: ReviewerEvidenceRecord[] }) {
  const coreRecords = records.filter((record) => record.core_output !== null || record.commands.length > 0);
  return (
    <section aria-labelledby="core-evidence-title">
      <h2 id="core-evidence-title" className="text-2xl font-semibold text-ink">Bitcoin Core responses and equivalent commands</h2>
      <div className="mt-4 grid gap-4">
        {coreRecords.map((record) => <details key={record.evidence_id} className="rounded-lg border border-stone-300 bg-panel p-4 shadow-sm"><summary className="cursor-pointer font-semibold text-ink">{record.label} <span className="ml-2 font-mono text-xs font-normal text-stone-500">{record.evidence_id}</span></summary><p className="mt-3 text-sm leading-6 text-stone-700">{record.bitscope_interpretation.summary}</p>{record.commands.map((command, index) => <CommandLine key={`${record.evidence_id}-${index}`} executable={command.executable} arguments={command.arguments} />)}{record.core_output ? <JsonBlock value={record.core_output} /> : null}</details>)}
      </div>
    </section>
  );
}

function ExportAndCleanup({ demo, onExport, downloaded }: { demo: ReviewerDemoRun; onExport: () => void; downloaded: boolean }) {
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <article className="rounded-xl border border-stone-300 bg-panel p-5 shadow-sm"><h2 className="text-xl font-semibold text-ink">Proof export</h2><p className="mt-2 text-sm leading-6 text-stone-700">The archive includes the manifest, report, redacted evidence, safe commands, and lifecycle.</p><div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={onExport} disabled={!demo.can_export} className="rounded-md bg-forest px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{downloaded ? "Downloaded" : "Download ZIP"}</button><a href={reviewerBackendUrl(demo.report_url)} target="_blank" rel="noreferrer" className="rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-ink">Open report</a></div></article>
      <article className={`rounded-xl border p-5 shadow-sm ${demo.run.cleanup_status === "completed" ? "border-forest/40 bg-forest/10" : "border-stone-300 bg-panel"}`}><h2 className="text-xl font-semibold text-ink">Final cleanup state</h2><p className="mt-2 text-2xl font-semibold capitalize text-ink">{demo.run.cleanup_status.replaceAll("_", " ")}</p><p className="mt-2 text-sm leading-6 text-stone-700">Lab status: {demo.lab.status}. Only wallets in session <span className="font-mono text-xs">{demo.lab.session_id}</span> are eligible for cleanup.</p></article>
    </section>
  );
}

function Limitations({ manifest }: { manifest: ReviewerDemoDefinition }) {
  return <section className="rounded-xl border border-stone-300 bg-panel p-5"><h2 className="text-lg font-semibold text-ink">Known limitations</h2><ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-stone-700">{manifest.limitations.map((item) => <li key={item}>{item}</li>)}</ul></section>;
}

function FactCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <article className="min-w-0 rounded-lg border border-stone-300 bg-panel p-4 shadow-sm"><p className="text-xs font-bold uppercase tracking-wide text-stone-500">{label}</p><p className="mt-2 break-words text-lg font-semibold capitalize text-ink">{value}</p><p className="mt-2 break-words text-xs leading-5 text-stone-600">{detail}</p></article>;
}

function ActionButton({ onClick, disabled, children }: { onClick: () => void; disabled: boolean; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} disabled={disabled} className="rounded-md bg-forest px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:cursor-wait disabled:opacity-50">{children}</button>;
}

function CommandLine({ executable, arguments: args }: { executable: string; arguments: string[] }) {
  return <pre className="mt-3 overflow-x-auto rounded-md bg-ink p-3 text-xs text-white"><code>{[executable, ...args].join(" ")}</code></pre>;
}

function JsonBlock({ value }: { value: unknown }) {
  return <pre className="mt-3 max-h-96 overflow-auto rounded-md bg-stone-100 p-3 text-xs leading-5 text-ink"><code>{JSON.stringify(value, null, 2)}</code></pre>;
}

function walkthroughStatus(ordinal: number, demo: ReviewerDemoRun | null, evidence: ReviewerEvidenceRecord[], lifecycle: TransactionLifecycleTimeline | null, bundleDownloaded: boolean): "pending" | "ready" | "complete" {
  if (!demo) return "pending";
  const state = demo.run.current_state;
  const terminal = ["verified", "verified_with_warnings", "failed", "incomplete", "cleanup_failed"].includes(state);
  if (ordinal === 1) return state !== "created" ? "complete" : "ready";
  if (ordinal === 2) return state !== "created" ? "complete" : "pending";
  if (ordinal >= 3 && ordinal <= 5) return "complete";
  if (ordinal === 6) return state === "verified" || state === "verified_with_warnings" ? "complete" : terminal ? "ready" : "pending";
  if (ordinal === 7) return demo.run.expected_failures.length ? "complete" : terminal ? "ready" : "pending";
  if (ordinal === 8) return evidence.some((record) => record.core_output !== null) ? "complete" : "pending";
  if (ordinal === 9) return state === "verified" || state === "verified_with_warnings" ? "complete" : terminal ? "ready" : "pending";
  if (ordinal === 10) return lifecycle?.events.length ? "complete" : "pending";
  if (ordinal === 11) return bundleDownloaded ? "complete" : demo.can_export ? "ready" : "pending";
  return demo.run.cleanup_status === "completed" ? "complete" : demo.run.cleanup_status === "failed" ? "ready" : "pending";
}

async function loadArtifacts(demo: ReviewerDemoRun): Promise<{ evidence: ReviewerEvidenceRecord[]; lifecycle: TransactionLifecycleTimeline }> {
  const [evidence, lifecycle] = await Promise.all([
    fetchScenarioEvidence(demo.run.run_id, demo.lab.session_id),
    fetchScenarioLifecycle(demo.run.run_id, demo.lab.session_id)
  ]);
  return { evidence: evidence.evidence, lifecycle };
}

function writePointer(demo: ReviewerDemoRun) {
  try {
    window.localStorage.setItem(POINTER_KEY, JSON.stringify({ runId: demo.run.run_id, labSessionId: demo.lab.session_id }));
  } catch {
    // Backend ownership remains authoritative when browser storage is unavailable.
  }
}

function readPointer(): { runId: string; labSessionId: string } | null {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(POINTER_KEY) ?? "null") as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const pointer = parsed as Record<string, unknown>;
    return typeof pointer.runId === "string" && typeof pointer.labSessionId === "string" ? { runId: pointer.runId, labSessionId: pointer.labSessionId } : null;
  } catch {
    return null;
  }
}

function clearPointer() {
  try {
    window.localStorage.removeItem(POINTER_KEY);
  } catch {
    // Nothing to clear.
  }
}

function messageFrom(value: unknown, fallback: string): string {
  return value instanceof Error ? value.message : fallback;
}
