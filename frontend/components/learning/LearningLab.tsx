import Link from "next/link";
import type { ReactNode } from "react";

export type LearningStepStatus = "complete" | "active" | "upcoming";

export function LabHeader({
  eyebrow = "Guided learning",
  question,
  description,
  badges = []
}: {
  eyebrow?: string;
  question: string;
  description: string;
  badges?: string[];
}) {
  return (
    <header className="max-w-4xl">
      <p className="text-sm font-semibold uppercase tracking-wide text-forest">{eyebrow}</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-normal text-ink sm:text-4xl">{question}</h1>
      <p className="mt-4 text-base leading-7 text-stone-700 sm:text-lg sm:leading-8">{description}</p>
      {badges.length ? (
        <div className="mt-4 flex flex-wrap gap-2" aria-label="Lab details">
          {badges.map((badge) => (
            <span key={badge} className="rounded-full border border-stone-300 bg-panel px-3 py-1 text-xs font-semibold text-stone-600">
              {badge}
            </span>
          ))}
        </div>
      ) : null}
    </header>
  );
}

export function EnvironmentChecklist({
  items
}: {
  items: Array<{ label: string; detail: string; status: "ready" | "pending" | "blocked" }>;
}) {
  return (
    <section aria-labelledby="environment-title" className="rounded-xl border border-stone-300 bg-panel p-5 shadow-sm">
      <h2 id="environment-title" className="text-lg font-semibold text-ink">Before you begin</h2>
      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {items.map((item) => (
          <li key={item.label} className="flex items-start gap-3 rounded-lg bg-stone-100 p-3">
            <span
              aria-hidden="true"
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                item.status === "ready"
                  ? "bg-forest text-white"
                  : item.status === "blocked"
                    ? "bg-red-700 text-white"
                    : "bg-brass text-ink"
              }`}
            >
              {item.status === "ready" ? "✓" : item.status === "blocked" ? "!" : "·"}
            </span>
            <span>
              <span className="block font-semibold text-ink">{item.label}</span>
              <span className="mt-1 block text-sm leading-5 text-stone-600">{item.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function StepProgress({
  steps
}: {
  steps: Array<{ id: string; label: string; status: LearningStepStatus }>;
}) {
  return (
    <nav aria-label="Lab progress" className="overflow-x-auto rounded-xl border border-stone-300 bg-panel p-4 shadow-sm">
      <ol className="flex min-w-max items-start gap-2">
        {steps.map((step, index) => (
          <li key={step.id} className="flex items-center">
            <div
              aria-current={step.status === "active" ? "step" : undefined}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${
                step.status === "complete"
                  ? "bg-forest/10 text-forest"
                  : step.status === "active"
                    ? "bg-forest text-white shadow-sm ring-2 ring-forest/20 ring-offset-2"
                    : "bg-stone-100 text-stone-500"
              }`}
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-current text-xs">
                {step.status === "complete" ? "✓" : index + 1}
              </span>
              {step.label}
            </div>
            {index < steps.length - 1 ? <span aria-hidden="true" className="mx-1 h-px w-5 bg-stone-300" /> : null}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PrimaryActionCard({
  title,
  description,
  actionLabel,
  onAction,
  disabled = false,
  busy = false,
  children
}: {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
  disabled?: boolean;
  busy?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-forest/40 bg-forest/10 p-5 shadow-sm">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-2xl">
          <h2 className="text-xl font-semibold text-ink">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-stone-700">{description}</p>
          {children}
        </div>
        <button
          type="button"
          onClick={onAction}
          disabled={disabled || busy}
          className="shrink-0 rounded-md bg-forest px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-ink disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? "Working…" : actionLabel}
        </button>
      </div>
    </section>
  );
}

export function ResultExplanation({
  title,
  children,
  tone = "success"
}: {
  title: string;
  children: ReactNode;
  tone?: "success" | "neutral" | "warning";
}) {
  const toneClass =
    tone === "success"
      ? "border-forest/40 bg-forest/10"
      : tone === "warning"
        ? "border-brass/50 bg-brass/10"
        : "border-stone-300 bg-panel";
  return (
    <section className={`rounded-xl border p-5 ${toneClass}`}>
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <div className="mt-2 text-sm leading-6 text-stone-700">{children}</div>
    </section>
  );
}

export function UnderTheHood({ summary = "Under the hood", children }: { summary?: string; children: ReactNode }) {
  return (
    <details className="rounded-xl border border-stone-300 bg-panel p-5 shadow-sm">
      <summary className="cursor-pointer font-semibold text-ink marker:text-forest">{summary}</summary>
      <div className="mt-4 text-sm leading-6 text-stone-700">{children}</div>
    </details>
  );
}

export function NextStepCard({
  title,
  description,
  href,
  actionLabel,
  alternatives = []
}: {
  title: string;
  description: string;
  href: string;
  actionLabel: string;
  alternatives?: Array<{ href: string; label: string }>;
}) {
  return (
    <aside className="rounded-xl border border-stone-300 bg-panel p-5 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-forest">Continue learning</p>
      <h2 className="mt-2 text-xl font-semibold text-ink">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-700">{description}</p>
      <Link href={href} className="mt-4 inline-flex rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-forest">
        {actionLabel}
      </Link>
      {alternatives.length ? (
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-stone-300 pt-4" aria-label="Other learning paths">
          {alternatives.map((item) => (
            <Link key={item.href} href={item.href} className="text-sm font-semibold text-forest underline decoration-forest/40 underline-offset-4">
              {item.label}
            </Link>
          ))}
        </div>
      ) : null}
    </aside>
  );
}
