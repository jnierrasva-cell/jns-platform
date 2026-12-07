"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { TrafficRow, VisitSummary } from "@/app/dashboard/admin/traffic/page";
import { exportTrafficCsv } from "@/app/dashboard/admin/traffic/actions";

export function TrafficSourcesClient({
  rows,
  allRows,
  visitSummaries,
  sources,
  from,
  to,
  sourceFilter,
}: {
  rows: TrafficRow[];
  allRows: TrafficRow[];
  visitSummaries: VisitSummary[];
  sources: string[];
  from: string | null;
  to: string | null;
  sourceFilter: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [refName, setRefName] = useState("");
  const [copied, setCopied] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // Always generate public links on the custom domain.
  // Never use the Vercel preview host.
  const baseUrl = "https://www.jnsystem.app";

  // Keep refs short and clean. If someone pastes a full URL, strip it to a slug.
  function cleanRef(raw: string) {
    let s = raw.trim();
    if (!s) return "";
    try {
      if (s.includes("://")) {
        const u = new URL(s);
        s = u.pathname.replace(/^\/+|\/+$/g, "") || u.hostname.replace(/^www\./, "");
      }
    } catch {}
    s = s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40);
    return s || "link";
  }
  const clean = cleanRef(refName);
  const builtUrl = clean
    ? `${baseUrl}/?ref=${clean}`
    : `${baseUrl}/`;

  const bySource = new Map<string, { trials: number; paid: number }>();
  for (const r of allRows) {
    const key = r.source;
    if (!bySource.has(key)) bySource.set(key, { trials: 0, paid: 0 });
    const entry = bySource.get(key)!;
    entry.trials += 1;
    if (r.is_paid) entry.paid += 1;
  }

  const visitMap = new Map(visitSummaries.map((v) => [v.source, v.visits]));

  function applyFilters(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const params = new URLSearchParams();
    const f = fd.get("from") as string;
    const t = fd.get("to") as string;
    const s = fd.get("source") as string;
    if (f) params.set("from", f);
    if (t) params.set("to", t);
    if (s && s !== "all") params.set("source", s);
    router.push(`/dashboard/admin/traffic?${params.toString()}`);
  }

  function handleExport() {
    setExportError(null);
    startTransition(async () => {
      const result = await exportTrafficCsv({
        from,
        to,
        source: sourceFilter === "all" ? null : sourceFilter,
      });
      if (!result.ok) {
        setExportError(result.error);
        return;
      }
      const blob = new Blob([result.csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `jns-traffic-sources-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(builtUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  return (
    <div className="mx-auto max-w-7xl">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 pb-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
            Platform · CEO
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Traffic Sources
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-slate-500">
            First-touch attribution for trial signups. Visible only in JNS Admin.
          </p>
        </div>
        <a
          href="/dashboard/admin"
          className="text-sm text-slate-500 underline hover:text-slate-800"
        >
          ← JNS Command
        </a>
      </header>

      <section className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">Link builder</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Enter a short name (e.g. <code className="rounded bg-slate-100 px-1">linkedin-dec</code>). Links always use jnsystem.app — never paste a full URL.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="flex-1 min-w-[180px]">
            <span className="text-xs text-slate-500">ref / campaign name</span>
            <input
              type="text"
              value={refName}
              onChange={(e) => setRefName(e.target.value)}
              placeholder="linkedin-dec-post1"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm outline-none focus:border-sky-300 focus:ring-2 focus:ring-sky-100"
            />
          </label>
          <button
            type="button"
            onClick={copyLink}
            className="rounded-xl bg-[#0B132B] px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            {copied ? "Copied" : "Copy URL"}
          </button>
        </div>
        <p className="mt-2 break-all text-xs text-slate-600">{builtUrl}</p>
      </section>

      <form
        onSubmit={applyFilters}
        className="mt-4 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"
      >
        <label className="text-xs text-slate-500">
          From
          <input
            type="date"
            name="from"
            defaultValue={from ?? ""}
            className="mt-1 block rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="text-xs text-slate-500">
          To
          <input
            type="date"
            name="to"
            defaultValue={to ?? ""}
            className="mt-1 block rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="text-xs text-slate-500">
          Source
          <select
            name="source"
            defaultValue={sourceFilter}
            className="mt-1 block rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="all">All sources</option>
            {sources.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50"
        >
          Filter
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={handleExport}
          className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-medium text-white hover:bg-sky-700 disabled:opacity-50"
        >
          {isPending ? "Exporting…" : "Export CSV"}
        </button>
      </form>
      {exportError && (
        <p className="mt-2 text-sm text-red-600">{exportError}</p>
      )}

      <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from(bySource.entries())
          .sort((a, b) => b[1].trials - a[1].trials)
          .map(([src, counts]) => (
            <div
              key={src}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"
            >
              <p className="text-xs font-medium text-slate-500">{src}</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">
                {counts.trials}{" "}
                <span className="text-sm font-normal text-slate-500">trials</span>
              </p>
              <p className="text-xs text-slate-500">
                {visitMap.get(src) ?? "—"} visits · {counts.paid} paid
              </p>
            </div>
          ))}
      </section>

      <p className="mt-4 text-xs text-slate-400">
        Visits are anonymous unique visitors (if the traffic_visits table exists).
        Trials = workspaces created. Paid = active starter/pro/business.
      </p>

      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/80 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Workspace</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Medium</th>
                <th className="px-4 py-3">Campaign</th>
                <th className="px-4 py-3">Ref</th>
                <th className="px-4 py-3">Landing</th>
                <th className="px-4 py-3">Plan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                    No signups match the filters.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/50">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      {new Date(r.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {r.name || "Untitled"}
                      </div>
                      <div className="text-xs text-slate-400">{r.slug}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {r.owner_email || "—"}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {r.source}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {r.medium || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {r.campaign || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {r.ref || "—"}
                    </td>
                    <td className="max-w-[160px] truncate px-4 py-3 text-xs text-slate-500">
                      {r.landing || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span
                        className={`rounded-full px-2 py-0.5 ${
                          r.is_paid
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {r.plan || "none"}
                        {r.billing_status ? ` · ${r.billing_status}` : ""}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
