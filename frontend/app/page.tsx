import Link from "next/link";
import { WarningBox } from "@/components/WarningBox";
import { fetchNodeStatus } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let nodeStatus: Awaited<ReturnType<typeof fetchNodeStatus>> | null = null;
  let errorMessage = "";

  try {
    nodeStatus = await fetchNodeStatus();
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : "Bitcoin Core node status is not available.";
  }

  const ready = nodeStatus !== null && nodeStatus.chain === "regtest" && !nodeStatus.initial_block_download;

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-2xl border border-stone-300 bg-panel shadow-sm">
        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.35fr_0.65fr] lg:p-10">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-wide text-forest">Your local Bitcoin laboratory</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight text-ink sm:text-5xl">See how Bitcoin works</h1>
            <p className="mt-5 text-lg leading-8 text-stone-700">
              Create a real regtest transaction with your own Bitcoin Core node, then inspect what happened from wallet funding to confirmation.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/learn/first-transaction" className="rounded-md bg-forest px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-ink">
                Start your first transaction
              </Link>
              <Link href="/curriculum" className="rounded-md border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-ink hover:border-forest">
                Explore something
              </Link>
            </div>
          </div>

          <aside className="rounded-xl border border-stone-300 bg-stone-100 p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-stone-500">Lab readiness</p>
            <div className="mt-4 flex items-center gap-3">
              <span aria-hidden="true" className={`h-3 w-3 rounded-full ${ready ? "bg-forest" : "bg-brass"}`} />
              <div>
                <p className="font-semibold text-ink">{ready ? "Ready on regtest" : "Check your local setup"}</p>
                <p className="mt-1 text-sm text-stone-600">
                  {nodeStatus ? `${nodeStatus.chain ?? "Unknown chain"} · ${formatNumber(nodeStatus.blocks)} blocks` : "Backend or Bitcoin Core unavailable"}
                </p>
              </div>
            </div>
            <Link href="/node" className="mt-5 inline-block text-sm font-semibold text-forest underline decoration-forest/40 underline-offset-4">
              View node details
            </Link>
          </aside>
        </div>
      </section>

      {!nodeStatus ? (
        <WarningBox title="The lab is not connected yet">
          <p>{errorMessage}</p>
          <p className="mt-2">You can still browse the learning library. Start FastAPI and Bitcoin Core before running an interactive lab.</p>
        </WarningBox>
      ) : null}

      <section aria-labelledby="choose-title">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-wide text-forest">Choose by intent</p>
          <h2 id="choose-title" className="mt-2 text-2xl font-semibold text-ink">What would you like to understand?</h2>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <HomeCard href="/learn/first-transaction" title="Follow one transaction" description="A guided path through creating, signing, checking, broadcasting, and confirming." />
          <HomeCard href="/transactions" title="Explore Bitcoin data" description="Inspect transactions, blocks, scripts, fees, and your node’s current view." />
          <HomeCard href="/multisig" title="Build something advanced" description="Move into multisig, PSBTs, timelocks, policy, and controlled regtest experiments." />
        </div>
      </section>

      <p className="max-w-3xl text-sm leading-6 text-stone-600">
        BitScope talks only to your configured Bitcoin Core node. Guided labs use isolated regtest sessions and keep execution evidence on the backend.
      </p>
    </div>
  );
}

function HomeCard({ href, title, description }: { href: string; title: string; description: string }) {
  return (
    <Link href={href} className="group rounded-xl border border-stone-300 bg-panel p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-forest hover:shadow-md">
      <h3 className="text-lg font-semibold text-ink group-hover:text-forest">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-stone-700">{description}</p>
      <span className="mt-4 inline-block text-sm font-semibold text-forest">Open path →</span>
    </Link>
  );
}

function formatNumber(value: number | null) {
  return value === null ? "unknown" : new Intl.NumberFormat("en-US").format(value);
}
