"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { MotionConfig, motion } from "framer-motion";
import { toast } from "sonner";
import { authClient, type AppUser } from "@/lib/auth-client";
import { apiFetch, type Batch } from "@/lib/api";

type Saved = {
  batches: Batch[] | null;
  failed: boolean;
  toggle: (batch: Batch) => Promise<void>;
};
const SavedContext = createContext<Saved | null>(null);
export function useSaved() {
  const value = useContext(SavedContext);
  if (!value) throw new Error("Saved harvest provider missing");
  return value;
}

export function HarvestTools({ children }: { children: React.ReactNode }) {
  const { data, isPending } = authClient.useSession();
  const user = data?.user as unknown as AppUser | undefined;
  const buyer = user?.role === "user" ? user.email : "";
  const router = useRouter();
  const [list, setList] = useState<{ email: string; batches: Batch[] }>();
  const [failedFor, setFailedFor] = useState<string>();
  const batches = buyer && list?.email === buyer ? list.batches : null;

  useEffect(() => {
    if (!buyer) return;
    let active = true;
    apiFetch<{ batches: Batch[] }>("/api/batches/saved", { auth: true })
      .then(({ batches }) => {
        if (active) {
          setList({ email: buyer, batches });
          setFailedFor(undefined);
        }
      })
      .catch(() => { if (active) setFailedFor(buyer); });
    return () => { active = false; };
  }, [buyer]);

  async function toggle(batch: Batch) {
    if (isPending) return;
    if (!user) {
      router.push("/login?redirect=" + encodeURIComponent("/batches/" + batch._id));
      return;
    }
    if (!buyer) return void toast.info("Save harvests with a buyer account.");
    if (!batches) return void toast.info("Saved harvests are unavailable. Please refresh.");
    const saved = !batches.some((b) => b._id === batch._id);
    try {
      await apiFetch("/api/batches/" + batch._id + "/saved", {
        auth: true, method: "PUT", body: JSON.stringify({ saved }),
      });
      setList((old) => {
        if (!old || old.email !== buyer) return old;
        const rest = old.batches.filter((b) => b._id !== batch._id);
        return { email: buyer, batches: saved ? [batch, ...rest] : rest };
      });
      toast.success(saved ? "Harvest saved" : "Removed from saved harvests");
    } catch {
      toast.error("Could not update saved harvests.");
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <SavedContext.Provider value={{ batches, failed: failedFor === buyer, toggle }}>
        {children}
      </SavedContext.Provider>
    </MotionConfig>
  );
}

export function SaveHarvest({ batch }: { batch: Batch }) {
  const { batches, toggle } = useSaved();
  const [busy, setBusy] = useState(false);
  const saved = !!batches?.some((item) => item._id === batch._id);
  return (
    <motion.button type="button" aria-label={"Save " + batch.title} aria-pressed={saved}
      disabled={busy} whileTap={{ scale: 0.85 }}
      onClick={async () => {
        setBusy(true);
        try { await toggle(batch); } finally { setBusy(false); }
      }}
      className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-rose-600 shadow-sm ring-1 ring-black/5 transition-colors hover:bg-rose-50 disabled:opacity-60 dark:bg-slate-800 dark:text-rose-400">
      <Heart className="size-5" fill={saved ? "currentColor" : "none"} />
    </motion.button>
  );
}

// Poll once per visible listing, with no overlapping requests or background work.
type Stock = Pick<Batch, "_id" | "status" | "availableKg" | "totalKg" | "minOrderKg" | "harvestDate" | "pricePerKg" | "deliveryCharge">;
export function useStock(ids: string) {
  const [snapshot, setSnapshot] = useState<{ ids: string; rows: Stock[]; stale: boolean }>();
  const refresh = useCallback(async (signal: AbortSignal) => {
    const all = ids.split(",");
    const rows: Stock[] = [];
    for (let i = 0; i < all.length; i += 100) {
      const group = all.slice(i, i + 100).join(",");
      const data = await apiFetch<{ batches: Stock[] }>("/api/batches/stock?ids=" + encodeURIComponent(group), {
        signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      });
      rows.push(...data.batches);
    }
    if (!signal.aborted) setSnapshot({ ids, rows, stale: false });
  }, [ids]);
  useEffect(() => {
    if (!ids) return;
    const controller = new AbortController();
    let running = false;
    async function tick() {
      if (document.hidden || running) return;
      running = true;
      try { await refresh(controller.signal); }
      catch {
        if (!controller.signal.aborted) setSnapshot((old) => ({
          ids, rows: old?.ids === ids ? old.rows : [], stale: true,
        }));
      } finally { running = false; }
    }
    void tick();
    const timer = setInterval(tick, 20000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      controller.abort();
      document.removeEventListener("visibilitychange", tick);
    };
  }, [ids, refresh]);
  return snapshot?.ids === ids ? snapshot : undefined;
}
