import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { CHANGELOG, type ChangelogType } from "@/lib/changelog";
import { createPublicMetadata } from "@/lib/seo";

export const metadata = createPublicMetadata({
  title: "What's New | JNS Systems",
  description:
    "Product updates for JNS Systems. New features, improvements, and fixes, logged when they ship.",
  pathname: "/changelog",
});

const typeStyle: Record<ChangelogType, string> = {
  New: "bg-sky-50 text-sky-700 ring-sky-200",
  Improved: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  Fixed: "bg-amber-50 text-amber-800 ring-amber-200",
};

function formatDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function ChangelogPage() {
  const entries = [...CHANGELOG].sort((a, b) =>
    a.implementedDate < b.implementedDate ? 1 : -1,
  );

  return (
    <div className="min-h-full bg-zinc-50 text-zinc-900">
      <header className="border-b border-[#1e2a4a] bg-[#0B132B]">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-5">
          <BrandMark />
          <Link href="/" className="text-sm text-slate-300 hover:text-white">
            Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-12">
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
          Product
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">What's New</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-600">
          Updates that are finished and live. Each item is logged once, on the
          date it shipped.
        </p>

        {entries.length === 0 ? (
          <div className="mt-8 rounded-xl border border-zinc-200 bg-white p-6">
            <p className="text-sm font-medium text-zinc-900">No public updates yet</p>
            <p className="mt-2 text-sm leading-6 text-zinc-600">
              Finished product changes will appear here. Work in progress is not
              listed.
            </p>
          </div>
        ) : (
          <ol className="mt-8 space-y-4">
            {entries.map((entry) => (
              <li
                key={`${entry.implementedDate}-${entry.title}`}
                className="rounded-xl border border-zinc-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <time
                    dateTime={entry.implementedDate}
                    className="text-xs text-zinc-500"
                  >
                    {formatDate(entry.implementedDate)}
                  </time>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ring-1 ${typeStyle[entry.type]}`}
                  >
                    {entry.type}
                  </span>
                </div>
                <h2 className="mt-2 text-sm font-semibold text-zinc-900">
                  {entry.title}
                </h2>
                <p className="mt-1.5 text-sm leading-6 text-zinc-600">
                  {entry.summary}
                </p>
              </li>
            ))}
          </ol>
        )}
      </main>
    </div>
  );
}
