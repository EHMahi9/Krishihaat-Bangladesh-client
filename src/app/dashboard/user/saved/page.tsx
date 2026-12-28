"use client";

import Link from "next/link";
import { DashboardShell } from "@/components/DashboardShell";
import { BatchCard } from "@/components/BatchCard";
import { useSaved, useStock } from "@/components/HarvestTools";

export default function SavedPage() {
  const { batches, failed } = useSaved();
  const stock = useStock(batches?.map((b) => b._id).join(",") || "");
  return (
    <DashboardShell allowedRoles={["user"]} loadFailed={failed}>
      <h1 className="text-2xl font-bold">Saved harvests</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">Saving a harvest does not reserve its stock.</p>
      {!batches ? <p role="status">Loading harvests…</p> : batches.length ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {batches.map((batch) => <BatchCard key={batch._id} batch={{ ...batch, ...stock?.rows.find((row) => row._id === batch._id) }} />)}
        </div>
      ) : <Link className="font-semibold text-emerald-700 dark:text-emerald-400" href="/batches">Browse harvests and tap a heart to save one →</Link>}
    </DashboardShell>
  );
}
