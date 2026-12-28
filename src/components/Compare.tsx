"use client";

import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { useStock } from "./HarvestTools";
import type { Batch } from "@/lib/api";

const Comparison = createContext<{ items: Batch[]; toggle: (b: Batch) => void } | null>(null);

export function CompareButton({ batch }: { batch: Batch }) {
  const comparison = useContext(Comparison)!;
  const added = comparison.items.some((item) => item._id === batch._id);
  return (
    <label className="mt-3 flex items-center gap-2 text-xs font-semibold">
      <input type="checkbox" className="size-4 accent-emerald-700" checked={added}
        disabled={!added && comparison.items.length >= 3} onChange={() => comparison.toggle(batch)} />
      {added ? "Added to comparison" : "Compare"}
    </label>
  );
}

export function CompareProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Batch[]>([]);
  const [quantity, setQuantity] = useState("5");
  const dialog = useRef<HTMLDialogElement>(null);
  const stock = useStock(items.map((item) => item._id).join(","));
  const kg = Number(quantity);
  function toggle(batch: Batch) {
    setItems((old) => old.some((item) => item._id === batch._id)
      ? old.filter((item) => item._id !== batch._id) : [...old, batch].slice(0, 3));
  }
  return (
    <Comparison.Provider value={{ items, toggle }}>
      {children}
      {items.length > 0 && <>
        <button type="button" onClick={() => dialog.current?.showModal()}
          className="fixed bottom-5 left-4 z-40 rounded-full bg-emerald-950 px-4 py-3 text-sm font-semibold text-white shadow-lg ring-1 ring-emerald-400">
          Compare {items.length}/3
        </button>
        <dialog ref={dialog} aria-label="Compare harvests" className="m-auto max-h-[85dvh] w-[94vw] max-w-4xl rounded-3xl bg-white p-5 text-slate-900 backdrop:bg-black/50 dark:bg-slate-900 dark:text-white">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">Compare harvests</h2>
            <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
          </div>
          <label className="my-4 block text-sm">Order size (kg)
            <input type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)}
              className="ml-3 w-24 rounded-lg border bg-transparent px-3 py-2" />
          </label>
          {stock?.stale && <p role="alert">Showing last known stock. Check availability before ordering.</p>}
          <div className="grid gap-4 sm:grid-cols-3">
            {items.map((item) => {
              const row = stock?.rows.find((b) => b._id === item._id);
              const b = { ...item, ...row };
              const valid = (!stock || stock.stale || row) && b.status === "open" && new Date(b.harvestDate) > new Date()
                && Number.isSafeInteger(kg) && kg >= b.minOrderKg && kg <= b.availableKg;
              return <section key={b._id} className="flex flex-col gap-2 rounded-2xl border p-4 text-sm">
                <Link href={"/batches/" + b._id} onClick={() => dialog.current?.close()} className="font-bold underline">{b.title}</Link>
                <p>{b.farmName} · {b.district}</p>
                <p>Harvest {new Date(b.harvestDate).toLocaleDateString("en-GB")}</p>
                <p>{b.minOrderKg} kg minimum · {b.availableKg} kg left</p>
                <p>৳{b.pricePerKg}/kg + ৳{b.deliveryCharge} delivery</p>
                <strong className="mt-auto text-emerald-700 dark:text-emerald-400">{valid ? "৳" + (kg * b.pricePerKg + b.deliveryCharge).toFixed(2) + " total" : "Unavailable for this quantity"}</strong>
                <button type="button" className="self-start text-xs underline" onClick={() => toggle(item)}>Remove</button>
              </section>;
            })}
          </div>
        </dialog>
      </>}
    </Comparison.Provider>
  );
}
