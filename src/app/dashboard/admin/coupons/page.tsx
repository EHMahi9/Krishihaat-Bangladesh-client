"use client";

import { useEffect, useState } from "react";
import { Plus, Tag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/DashboardShell";
import { apiFetch } from "@/lib/api";

interface Coupon {
  _id: string;
  code: string;
  description: string;
  discountType: "percent" | "flat";
  discountValue: number;
  minOrderAmount: number;
  maxDiscount?: number;
  usageLimit?: number;
  usedCount: number;
  expiresAt?: string;
  isActive: boolean;
}

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  // Create form state
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "flat">("percent");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderAmount, setMinOrderAmount] = useState("0");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [creating, setCreating] = useState(false);

  async function loadCoupons() {
    try {
      const res = await apiFetch<{ success: boolean; coupons: Coupon[] }>("/api/admin/coupons", {
        auth: true,
      });
      setCoupons(res.coupons || []);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    apiFetch<{ success: boolean; coupons: Coupon[] }>("/api/admin/coupons", { auth: true })
      .then((res) => {
        if (active) setCoupons(res.coupons || []);
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await apiFetch("/api/admin/coupons", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          description: description.trim(),
          discountType,
          discountValue: Number(discountValue),
          minOrderAmount: Number(minOrderAmount || 0),
          ...(maxDiscount ? { maxDiscount: Number(maxDiscount) } : {}),
          ...(usageLimit ? { usageLimit: Number(usageLimit) } : {}),
          ...(expiresAt ? { expiresAt } : {}),
        }),
      });
      toast.success(`Coupon ${code.trim().toUpperCase()} created.`);
      setCode("");
      setDescription("");
      setMaxDiscount("");
      setUsageLimit("");
      setExpiresAt("");
      await loadCoupons();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create coupon.");
    } finally {
      setCreating(false);
    }
  }

  async function handleToggle(c: Coupon) {
    try {
      await apiFetch(`/api/admin/coupons/${c._id}`, {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({ isActive: !c.isActive }),
      });
      toast.success(`${c.code} ${c.isActive ? "disabled" : "activated"}.`);
      await loadCoupons();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    }
  }

  async function handleDelete(c: Coupon) {
    try {
      await apiFetch(`/api/admin/coupons/${c._id}`, { method: "DELETE", auth: true });
      toast.success(`${c.code} deleted.`);
      await loadCoupons();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <DashboardShell loadFailed={loadFailed} allowedRoles={["admin"]}>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Promo Coupons</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Create percentage or flat BDT discount codes validated server-side on single and cart checkouts.
      </p>

      <form
        onSubmit={handleCreate}
        className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-4"
      >
        <input
          type="text"
          required
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Code (e.g. HARVEST10)"
          className="rounded-xl border border-slate-200 bg-stone-50 px-3 py-2 text-xs uppercase dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
        <select
          value={discountType}
          onChange={(e) => setDiscountType(e.target.value as "percent" | "flat")}
          className="rounded-xl border border-slate-200 bg-stone-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="percent">Percent (%)</option>
          <option value="flat">Flat (BDT)</option>
        </select>
        <input
          type="number"
          required
          min="0.01"
          step="any"
          value={discountValue}
          onChange={(e) => setDiscountValue(e.target.value)}
          placeholder="Value"
          className="rounded-xl border border-slate-200 bg-stone-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
        <input
          type="number"
          min="0"
          value={minOrderAmount}
          onChange={(e) => setMinOrderAmount(e.target.value)}
          placeholder="Min subtotal (BDT)"
          className="rounded-xl border border-slate-200 bg-stone-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
        <input
          type="number"
          min="1"
          value={maxDiscount}
          onChange={(e) => setMaxDiscount(e.target.value)}
          placeholder="Max cap (optional)"
          className="rounded-xl border border-slate-200 bg-stone-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
        <input
          type="number"
          min="1"
          step="1"
          value={usageLimit}
          onChange={(e) => setUsageLimit(e.target.value)}
          placeholder="Usage limit (optional)"
          className="rounded-xl border border-slate-200 bg-stone-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
        <input
          type="date"
          value={expiresAt}
          onChange={(e) => setExpiresAt(e.target.value)}
          className="rounded-xl border border-slate-200 bg-stone-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description (optional)"
          className="rounded-xl border border-slate-200 bg-stone-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 sm:col-span-2 lg:col-span-4"
        >
          <Plus className="h-4 w-4" />
          {creating ? "Creating..." : "Create Promo Coupon"}
        </button>
      </form>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading coupons...</p>
        ) : coupons.length === 0 ? (
          <div className="p-10 text-center">
            <Tag className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">No promo coupons yet.</p>
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
              <tr>
                <th className="px-4 py-3 font-semibold">Code</th>
                <th className="px-4 py-3 font-semibold">Discount</th>
                <th className="px-4 py-3 font-semibold">Min Order</th>
                <th className="px-4 py-3 font-semibold">Usage</th>
                <th className="px-4 py-3 font-semibold">Expires</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {coupons.map((c) => (
                <tr key={c._id}>
                  <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                    {c.code}
                    {c.description && (
                      <p className="font-normal text-slate-500 dark:text-slate-400">{c.description}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {c.discountType === "percent" ? `${c.discountValue}%` : `৳${c.discountValue}`}
                    {c.maxDiscount ? ` (max ৳${c.maxDiscount})` : ""}
                  </td>
                  <td className="px-4 py-3">৳{c.minOrderAmount || 0}</td>
                  <td className="px-4 py-3">
                    {c.usedCount} / {c.usageLimit ?? "∞"}
                  </td>
                  <td className="px-4 py-3">
                    {c.expiresAt ? new Date(c.expiresAt).toLocaleDateString("en-GB") : "No expiry"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        c.isActive
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300"
                          : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {c.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggle(c)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        {c.isActive ? "Disable" : "Enable"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        aria-label={`Delete ${c.code}`}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </DashboardShell>
  );
}
