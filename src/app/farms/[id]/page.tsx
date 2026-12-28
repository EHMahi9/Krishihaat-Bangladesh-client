"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { BatchCard } from "@/components/BatchCard";
import { useStock } from "@/components/HarvestTools";
import { apiFetch, type Batch } from "@/lib/api";

type Profile = {
  farm: { name: string; farmName: string; farmBio?: string; district?: string; image?: string };
  batches: Batch[];
  stats: { stars: number | null; reviews: number; delivered: number };
};

export default function FarmPage() {
  const { id } = useParams<{ id: string }>();
  return <><Navbar /><Farm key={id} id={id} /><Footer /></>;
}

function Farm({ id }: { id: string }) {
  const [data, setData] = useState<Profile>();
  const [failed, setFailed] = useState(false);
  const stock = useStock(data?.batches.map((b) => b._id).join(",") || "");
  useEffect(() => {
    const controller = new AbortController();
    apiFetch<Profile>("/api/batches/" + encodeURIComponent(id) + "/farm", { signal: controller.signal })
      .then(setData).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [id]);
  if (!data) return <main className="min-h-[60vh] p-12 text-center" role="status">{failed ? "Farm profile unavailable." : "Loading farm…"}</main>;
  const { farm, stats, batches } = data;
  return (
    <main className="mx-auto max-w-6xl space-y-7 px-5 py-10">
      <section className="rounded-3xl bg-emerald-950 p-7 text-white sm:p-10">
        <p className="flex items-center gap-2 text-sm text-emerald-200"><BadgeCheck /> Verified operator</p>
        <h1 className="my-3 text-3xl font-extrabold sm:text-5xl">{farm.farmName}</h1>
        <p>{[farm.name, farm.district].filter(Boolean).join(" · ")}</p>
        <p className="mt-4 max-w-2xl whitespace-pre-wrap break-words text-emerald-100">{farm.farmBio}</p>
        <p className="mt-6 font-semibold text-amber-300">{stats.delivered} deliveries · {stats.stars ? "★ " + stats.stars.toFixed(1) + " from " + stats.reviews + " reviews" : "No reviews yet"}</p>
      </section>
      <h2 className="text-2xl font-bold">Upcoming harvests</h2>
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {batches.map((batch) => <BatchCard key={batch._id} batch={{ ...batch, ...stock?.rows.find((row) => row._id === batch._id) }} />)}
        {!batches.length && <p>No open harvests right now.</p>}
      </div>
    </main>
  );
}
