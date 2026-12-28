"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Download } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { downloadSalesReport } from "@/lib/invoice";

type Feed = { seenAt: string | null; items: { at: string; label: string; href: string }[] };

export function Notifications() {
  const [feed, setFeed] = useState<Feed>();
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      if (document.hidden) return;
      try {
        const data = await apiFetch<Feed>("/api/notifications", { auth: true, signal: controller.signal });
        setFeed((old) => old?.seenAt && old.seenAt > (data.seenAt || "") ? { ...data, seenAt: old.seenAt } : data);
        setFailed(false);
      } catch { if (!controller.signal.aborted) setFailed(true); }
    }
    void refresh();
    const interval = setInterval(refresh, 45000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  async function markSeen() {
    try {
      const { seenAt } = await apiFetch<{ seenAt: string }>("/api/notifications/seen", { auth: true, method: "PATCH" });
      setFeed((old) => old && { ...old, seenAt });
    } catch { toast.error("Could not mark notifications as read."); }
  }
  const unread = feed?.items.filter((item) => item.at > (feed.seenAt || "")).length || 0;
  return (
    <div className="relative" onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button type="button" aria-label={"Notifications, " + unread + " unread"} aria-expanded={open}
        className="relative p-2" onClick={() => setOpen(!open)}>
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute right-0 top-0 rounded-full bg-amber-400 px-1 text-[10px] font-bold text-black">{unread}</span>}
      </button>
      {open && <section className="fixed right-3 top-16 z-50 max-h-[65dvh] w-[min(22rem,92vw)] overflow-y-auto rounded-2xl border bg-white p-4 text-sm shadow-xl dark:bg-slate-900 sm:absolute sm:right-0 sm:top-full">
        <div className="flex justify-between pb-3"><strong>Recent activity</strong>
          {unread > 0 && <button type="button" className="text-xs underline" onClick={markSeen}>Mark all read</button>}
        </div>
        {failed ? <p role="alert">Couldn’t refresh activity.</p> : !feed ? <p>Loading…</p> : !feed.items.length && <p>No updates yet.</p>}
        {feed?.items.map((item, index) => <Link key={index} href={item.href} onClick={() => setOpen(false)}
          className={"block border-t py-3 hover:underline " + (item.at > (feed.seenAt || "") ? "font-semibold" : "")}>
          {item.label}<time className="block text-xs font-normal text-slate-500">{new Date(item.at).toLocaleString()}</time>
        </Link>)}
      </section>}
    </div>
  );
}

type Month = { _id: string; sales: number; orders: number; kg: number; refunds: number };
const taka = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", maximumFractionDigits: 2 });

export function Trends({
  role,
  reportTitle,
  revenueByCategory,
}: {
  role: "operator" | "admin";
  reportTitle?: string;
  revenueByCategory?: Array<{ category: string; revenue: number }>;
}) {
  const [months, setMonths] = useState<Month[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    apiFetch<{ months: Month[] }>("/api/" + role + "/trends", { auth: true, signal: controller.signal })
      .then((res) => setMonths(res.months)).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [role]);
  const peak = Math.max(1, ...(months || []).map((month) => month.sales));
  const handleExportPdf = () => {
    if (!months) return;
    downloadSalesReport({ role, title: reportTitle, months, revenueByCategory });
    toast.success("Sales report PDF downloaded.");
  };
  return (
    <section className="mt-6 rounded-2xl border bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Monthly sales</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Latest 12 active months by order date in Dhaka. Sales include delivery and exclude pending refunds.</p>
        </div>
        <button
          type="button"
          onClick={handleExportPdf}
          disabled={!months || months.length === 0}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" />
          Export PDF Report
        </button>
      </div>
      {failed ? <p role="alert">Couldn’t load monthly sales.</p> : !months ? <p>Loading…</p> : !months.length ? <p>No sales yet.</p> :
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap tabular-nums">
            <thead><tr>{["Month", "Paid orders", "Kg sold", "Sales", "Average order", "Refunds pending"].map((title) =>
              <th className="py-2 pr-5" key={title}>{title}</th>)}</tr></thead>
            <tbody>{months.map((m) => <tr key={m._id} className="border-t">
              <td className="py-3 pr-5">{m._id}</td><td>{m.orders}</td><td>{m.kg}</td>
              <td className="pr-5 font-semibold">{taka.format(m.sales)}
                <div className="mt-1 h-1 rounded-full bg-emerald-500" style={{ width: (100 * m.sales / peak) + "%" }} />
              </td>
              <td className="pr-5">{m.orders ? taka.format(m.sales / m.orders) : "—"}</td>
              <td>{taka.format(m.refunds)}</td>
            </tr>)}</tbody>
          </table>
        </div>}
    </section>
  );
}
