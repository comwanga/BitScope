"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  advanceReviewerDemo,
  downloadReviewerProofBundle,
  fetchReviewerDemo,
  fetchScenarioEvidence,
  fetchScenarioLifecycle,
  ReviewerDemoRun,
  ReviewerEvidenceRecord,
  startReviewerDemo,
  TransactionLifecycleEvent,
  TransactionLifecycleTimeline
} from "@/lib/api";
import {
  EnvironmentChecklist,
  LabHeader,
  NextStepCard,
  PrimaryActionCard,
  ResultExplanation,
  StepProgress,
  UnderTheHood
} from "@/components/learning/LearningLab";

const POINTER_KEY = "bitscope-first-transaction-run";
const SCENARIO_ID = "transaction-lifecycle";

const JOURNEY_STEPS = [
  { id: "prepare", label: "Prepare" },
  { id: "address", label: "Create address" },
  { id: "fund", label: "Fund wallet" },
  { id: "utxo", label: "Choose UTXO" },
  { id: "build", label: "Build" },
  { id: "sign", label: "Sign & check" },
  { id: "broadcast", label: "Confirm" },
  { id: "inspect", label: "Inspect" },
  { id: "failure", label: "Expected failure" },
  { id: "finish", label: "Finish safely" }
] as const;

export function FirstTransactionJourney() {
  const [demo, setDemo] = useState<ReviewerDemoRun | null>(null);
  const [evidence, setEvidence] = useState<ReviewerEvidenceRecord[]>([]);
  const [lifecycle, setLifecycle] = useState<TransactionLifecycleTimeline | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    let active = true;
    async function restore() {
      const pointer = readPointer();
      if (!pointer) {
        setLoading(false);
        return;
      }
      try {
        const restored = await fetchReviewerDemo(pointer.runId, pointer.labSessionId);
        if (!active || restored.run.scenario_id !== SCENARIO_ID) return;
        await accept(restored, active);
        setNotice("Your backend-owned lab was restored. Continue from its last persisted checkpoint.");
      } catch {
        clearPointer();
      } finally {
        if (active) setLoading(false);
      }
    }
    void restore();
    return () => {
      active = false;
    };
  }, []);

  async function accept(next: ReviewerDemoRun, active = true) {
    if (!active) return;
    setDemo(next);
    writePointer(next);
    const [nextEvidence, nextLifecycle] = await Promise.all([
      fetchScenarioEvidence(next.run.run_id, next.lab.session_id),
      fetchScenarioLifecycle(next.run.run_id, next.lab.session_id)
    ]);
    if (!active) return;
    setEvidence(nextEvidence.evidence);
    setLifecycle(nextLifecycle);
  }

  async function start() {
    setWorking(true);
    setError("");
    setNotice("");
    try {
      const started = await startReviewerDemo(SCENARIO_ID);
      await accept(started);
      setNotice("A clean, isolated regtest lab is ready. Next, let BitScope verify Bitcoin Core.");
    } catch (caught) {
      setError(messageFrom(caught, "The guided lab could not start."));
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
      await accept(advanced);
      setNotice(
        advanced.run.current_state === "ready"
          ? "Bitcoin Core and regtest are verified. The next action performs one safe transaction run, then opens every recorded stage for inspection."
          : "The transaction run reached a persisted terminal checkpoint. Explore each recorded stage below."
      );
    } catch (caught) {
      setError(`${messageFrom(caught, "The guided run stopped.")} The backend did not silently skip a checkpoint.`);
      try {
        await accept(await fetchReviewerDemo(demo.run.run_id, demo.lab.session_id));
      } catch {
        // Preserve the last persisted client snapshot when the backend is unavailable.
      }
    } finally {
      setWorking(false);
    }
  }

  async function downloadProof() {
    if (!demo?.can_export) return;
    setWorking(true);
    setError("");
    try {
      const blob = await downloadReviewerProofBundle(demo);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `bitscope-first-transaction-${demo.run.run_id}.zip`;
      anchor.click();
      URL.revokeObjectURL(url);
      setDownloaded(true);
      setNotice("Your deterministic proof bundle was downloaded.");
    } catch (caught) {
      setError(messageFrom(caught, "The proof bundle could not be downloaded."));
    } finally {
      setWorking(false);
    }
  }

  const terminal = demo ? !demo.can_advance : false;
  const progress = useMemo(
    () =>
      JOURNEY_STEPS.map((step, index) => ({
        ...step,
        status: terminal
          ? ("complete" as const)
          : demo?.run.current_state === "ready"
            ? index === 0
              ? ("complete" as const)
              : index === 1
                ? ("active" as const)
                : ("upcoming" as const)
            : index === 0
              ? ("active" as const)
              : ("upcoming" as const)
      })),
    [demo, terminal]
  );

  const primary = primaryActionFor(demo);

  return (
    <div className="space-y-8">
      <LabHeader
        eyebrow="Your first guided lab"
        question="What happens when I send bitcoin?"
        description="Follow one real transaction on regtest. BitScope prepares the wallet, builds and signs the transaction, asks Bitcoin Core whether it is acceptable, broadcasts it, confirms it, and records the evidence."
        badges={["Beginner", "About 5 minutes", "Regtest only"]}
      />

      <EnvironmentChecklist
        items={[
          {
            label: "Bitcoin Core",
            detail: demo?.run.bitcoin_core_version ? `Verified ${demo.run.bitcoin_core_version}` : "Verified by the backend before any transaction runs.",
            status: demo?.run.bitcoin_core_version ? "ready" : "pending"
          },
          {
            label: "Safe network",
            detail: demo ? `Backend reports ${demo.run.runtime_chain}.` : "This journey is restricted to regtest.",
            status: demo ? "ready" : "pending"
          },
          {
            label: "Wallet and funds",
            detail: demo ? "Isolated session created; the scenario prepares its own wallet and spendable coins." : "Created inside a session after you start.",
            status: demo ? "ready" : "pending"
          },
          {
            label: "Cleanup",
            detail: terminal ? `Backend cleanup is ${demo?.run.cleanup_status}.` : "Only session-owned resources are eligible for cleanup.",
            status: demo?.run.cleanup_status === "failed" ? "blocked" : terminal ? "ready" : "pending"
          }
        ]}
      />

      <StepProgress steps={progress} />

      {error ? (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-700">
          <span className="font-semibold">The lab paused.</span> {error}
        </div>
      ) : null}
      {notice ? <p role="status" className="rounded-xl border border-forest/30 bg-forest/10 p-4 text-sm text-stone-800">{notice}</p> : null}
      {loading ? <p role="status" className="text-sm font-semibold text-forest">Checking for a previous guided run…</p> : null}

      {!loading && primary ? (
        <PrimaryActionCard
          title={primary.title}
          description={primary.description}
          actionLabel={primary.label}
          onAction={demo ? advance : start}
          busy={working}
        >
          <p className="mt-2 text-xs text-stone-600">Each action persists a backend revision before the next checkpoint begins.</p>
        </PrimaryActionCard>
      ) : null}

      {terminal && demo ? (
        <>
          <ResultExplanation
            title={demo.run.current_state === "verified" || demo.run.current_state === "verified_with_warnings" ? "Your transaction was verified" : "The run reached a terminal state"}
            tone={demo.run.unexpected_failures.length ? "warning" : "success"}
          >
            <p>
              Bitcoin Core version {demo.run.bitcoin_core_version ?? "unknown"} produced the evidence for this run. BitScope recorded {lifecycle?.events.length ?? 0} lifecycle events and {evidence.length} evidence records; the browser did not infer the result.
            </p>
          </ResultExplanation>

          <JourneyResults lifecycle={lifecycle} demo={demo} />

          <PrimaryActionCard
            title="Keep your proof"
            description="Export the manifest, report, bounded Core evidence, safe command equivalents, lifecycle records, and cleanup result as one deterministic ZIP."
            actionLabel={downloaded ? "Download again" : "Download proof bundle"}
            onAction={downloadProof}
            busy={working}
            disabled={!demo.can_export}
          />

          <NextStepCard
            title="How can several keys control the same bitcoin?"
            description="Continue into multisig and see how a signing threshold changes who can authorize a spend."
            href="/multisig"
            actionLabel="Continue to multisig"
            alternatives={[
              { href: "/transactions", label: "Inspect UTXOs and transactions" },
              { href: "/mempool", label: "Understand the mempool" },
              { href: "/fees", label: "Learn about fees" },
              { href: "/psbt", label: "Explore PSBTs" },
              { href: "/timelocks", label: "Explore timelocks" }
            ]}
          />
        </>
      ) : null}
    </div>
  );
}

function JourneyResults({ lifecycle, demo }: { lifecycle: TransactionLifecycleTimeline | null; demo: ReviewerDemoRun }) {
  const events = lifecycle?.events ?? [];
  const groups = [
    { title: "Prepare, address, and fund", types: ["wallet_prepared"] },
    { title: "Choose a UTXO", types: ["utxo_selected"] },
    { title: "Build the transaction", types: ["raw_transaction_created", "transaction_funded", "psbt_created"] },
    { title: "Sign and preflight", types: ["psbt_partially_signed", "psbt_completed", "transaction_finalized", "mempool_preflight_completed"] },
    { title: "Broadcast and confirm", types: ["transaction_broadcast", "transaction_entered_mempool", "transaction_confirmed"] },
    { title: "Finish safely", types: ["scenario_cleaned_up"] }
  ];

  return (
    <section aria-labelledby="inspect-title">
      <div className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-forest">Inspect the recorded journey</p>
        <h2 id="inspect-title" className="mt-2 text-2xl font-semibold text-ink">What did Bitcoin Core actually do?</h2>
        <p className="mt-2 text-sm leading-6 text-stone-600">The executor completed one safe run. These cards now reveal it in learning order.</p>
      </div>
      <div className="mt-5 grid gap-4">
        {groups.map((group, index) => {
          const matching = events.filter((event) => group.types.includes(event.event_type));
          return (
            <article key={group.title} className="rounded-xl border border-stone-300 bg-panel p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forest text-sm font-bold text-white">{index + 1}</span>
                <div className="min-w-0">
                  <h3 className="text-lg font-semibold text-ink">{group.title}</h3>
                  {matching.length ? (
                    <ul className="mt-3 space-y-3">
                      {matching.map((event) => <EventSummary key={event.event_id} event={event} />)}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-stone-600">This outcome is represented in the scenario evidence rather than a separate lifecycle event.</p>
                  )}
                </div>
              </div>
            </article>
          );
        })}

        <article className="rounded-xl border border-forest/40 bg-forest/10 p-5">
          <h3 className="text-lg font-semibold text-ink">Expected failure: an invalid overspend</h3>
          {demo.run.expected_failures.length ? (
            demo.run.expected_failures.map((failure) => (
              <div key={failure.failure_id} className="mt-3">
                <p className="font-semibold text-forest">Rejected as expected · {failure.code}</p>
                <p className="mt-1 text-sm leading-6 text-stone-700">{failure.safe_message}</p>
              </div>
            ))
          ) : (
            <p className="mt-2 text-sm text-stone-700">No expected rejection was persisted for this run.</p>
          )}
        </article>
      </div>

      <ResultExplanation title="BitScope explanation: what the locking data means" tone="neutral">
        <p>
          A transaction does not send coins into an account. It spends earlier outputs and creates new outputs with locking conditions. The summaries above are BitScope’s teaching interpretation of typed Core results—not an opcode-by-opcode execution trace from Bitcoin Core.
        </p>
      </ResultExplanation>

      <UnderTheHood summary="Under the hood: RPC commands and bounded Core results">
        {events.length ? (
          <ol className="space-y-4">
            {events.map((event) => (
              <li key={event.event_id} className="rounded-lg border border-stone-300 bg-stone-100 p-4">
                <p className="font-semibold capitalize text-ink">{event.event_type.replaceAll("_", " ")}</p>
                <code className="mt-2 block break-all rounded bg-ink p-3 text-xs leading-5 text-stone-100">
                  {event.cli_command.executable} {event.cli_command.arguments.join(" ")}
                </code>
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs font-semibold text-forest">Raw safe result</summary>
                  <pre className="mt-2 max-h-72 overflow-auto rounded bg-ink p-3 text-xs text-stone-100">
                    {JSON.stringify(event.raw_safe_core_result, null, 2)}
                  </pre>
                </details>
              </li>
            ))}
          </ol>
        ) : (
          <p>No lifecycle events were returned.</p>
        )}
      </UnderTheHood>

      <p className="mt-4 text-sm text-stone-600">
        Want the general-purpose view?{" "}
        <Link href={`/scenarios?run=${demo.run.run_id}&session=${demo.lab.session_id}`} className="font-semibold text-forest underline underline-offset-4">
          Open this run in scenario tools
        </Link>
        .
      </p>
    </section>
  );
}

function EventSummary({ event }: { event: TransactionLifecycleEvent }) {
  return (
    <li className="border-l-2 border-forest pl-3">
      <p className="font-semibold capitalize text-ink">{event.event_type.replaceAll("_", " ")}</p>
      <p className="mt-1 text-sm leading-6 text-stone-700">{event.explanation}</p>
      {event.transaction_id ? <p className="mt-1 break-all font-mono text-xs text-stone-500">txid {event.transaction_id}</p> : null}
    </li>
  );
}

function primaryActionFor(demo: ReviewerDemoRun | null) {
  if (!demo) {
    return {
      title: "Prepare a safe lab",
      description: "Create an isolated session. Nothing is broadcast to mainnet or testnet.",
      label: "Start guided lab"
    };
  }
  if (!demo.can_advance) return null;
  if (demo.run.current_state === "created") {
    return {
      title: "Verify your environment",
      description: "Ask the backend to verify Bitcoin Core, its version, and the regtest safety boundary.",
      label: "Verify Core and regtest"
    };
  }
  return {
    title: "Create your first transaction",
    description: "Run the registered transaction lifecycle once. BitScope will then reveal each backend-recorded stage for inspection.",
    label: "Create and verify transaction"
  };
}

function messageFrom(caught: unknown, fallback: string) {
  return caught instanceof Error ? caught.message : fallback;
}

function writePointer(demo: ReviewerDemoRun) {
  try {
    window.localStorage.setItem(POINTER_KEY, JSON.stringify({ runId: demo.run.run_id, labSessionId: demo.lab.session_id }));
  } catch {
    // The pointer is only a convenience; the backend remains authoritative.
  }
}

function readPointer(): { runId: string; labSessionId: string } | null {
  try {
    const raw = window.localStorage.getItem(POINTER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { runId?: unknown; labSessionId?: unknown };
    return typeof parsed.runId === "string" && typeof parsed.labSessionId === "string"
      ? { runId: parsed.runId, labSessionId: parsed.labSessionId }
      : null;
  } catch {
    return null;
  }
}

function clearPointer() {
  try {
    window.localStorage.removeItem(POINTER_KEY);
  } catch {
    // Nothing else depends on this convenience pointer.
  }
}
