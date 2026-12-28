"use client";

import { useState } from "react";
import { toast } from "sonner";

export function ImageField({ value, change, required = false, avatar = false }: {
  value: string; change: (image: string) => void; required?: boolean; avatar?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  async function upload(file: File) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      toast.error("Choose a JPEG, PNG or WebP up to 5 MB.");
      return;
    }
    setBusy(true);
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, (avatar ? 320 : 1000) / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      let data = canvas.toDataURL("image/jpeg", 0.8);
      if (data.length > 260000) data = canvas.toDataURL("image/jpeg", 0.55);
      if (data.length > 260000) throw new Error();
      change(data);
    } catch { toast.error("Could not prepare this photo. Try a smaller image."); }
    finally { setBusy(false); }
  }
  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold">Photo · JPEG, PNG or WebP up to 5 MB
        <input className="mt-2 block w-full text-sm file:mr-3 file:rounded-lg file:bg-emerald-700 file:px-3 file:py-2 file:text-white"
          type="file" disabled={busy} accept="image/png,image/jpeg,image/webp" onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void upload(file);
          }} />
      </label>
      {busy && <p role="status">Preparing photo…</p>}
      <input type="url" aria-label="Photo URL" placeholder="Or paste a photo URL"
        required={busy || (required && !value)} value={busy || value.startsWith("data:") ? "" : value}
        onChange={(e) => { if (!busy) change(e.target.value); }}
        className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm" />
      {value && <div className="flex items-center gap-3">
        <div role="img" aria-label="Photo preview" className="h-20 w-24 rounded-xl bg-cover bg-center" style={{ backgroundImage: 'url(' + JSON.stringify(value) + ')' }} />
        <button type="button" disabled={busy} className="text-sm text-rose-600" onClick={() => change("")}>Remove photo</button>
      </div>}
    </div>
  );
}
