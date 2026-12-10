"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { t } from "@/content/strings";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Upload a product photo straight to storage; a background job makes the shop sizes. */
export function PhotoUpload({
  listingId,
  garment,
  colours,
}: {
  listingId: string;
  garment: string;
  colours: { id: string; name: string }[];
}) {
  const router = useRouter();
  const id = useId();
  const [colourId, setColourId] = useState("");
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const copy = t.admin.designs;

  async function upload(file: File, input: HTMLInputElement) {
    setStatus({ text: copy.uploading });
    try {
      const base = `/api/admin/listings/${listingId}/photos`;
      const start = await fetch(base, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: file.type, size: file.size }),
      });
      const s = await start.json();
      if (!start.ok) throw new Error(s.error?.message ?? copy.uploadFailed);
      const put = await fetch(s.url, { method: "PUT", headers: s.headers, body: file });
      if (!put.ok) throw new Error(copy.uploadFailed);
      const done = await fetch(base, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: s.key, ...(colourId ? { colourId } : {}) }),
      });
      const d = await done.json();
      if (!done.ok) throw new Error(d.error?.message ?? copy.uploadFailed);
      setStatus({ text: copy.processing });
      input.value = "";
      for (let i = 0; i < 45; i++) {
        await wait(i < 10 ? 1000 : 3000);
        const r = await fetch(`${base}?key=${encodeURIComponent(s.key)}`, { cache: "no-store" });
        if (r.ok && (await r.json()).ready) {
          setStatus({ text: copy.photoReady });
          router.refresh();
          return;
        }
      }
      setStatus({ text: copy.photoSlow });
    } catch (err) {
      setStatus({ text: err instanceof Error ? err.message : copy.uploadFailed, error: true });
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {copy.photoColour}
          <select
            value={colourId}
            onChange={(e) => setColourId(e.target.value)}
            className="rounded-control border-border-strong bg-surface h-10 border px-3 font-normal"
          >
            <option value="">{copy.anyColour}</option>
            {colours.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-1">
          <label htmlFor={id} className="text-sm font-semibold">
            {copy.uploadPhoto(garment)}
          </label>
          <input
            id={id}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f, e.target);
            }}
            className="text-sm"
          />
        </div>
      </div>
      <p className="text-fg-muted text-xs">{copy.photoHint}</p>
      <p role="status" className={status?.error ? "text-danger text-sm" : "text-success text-sm"}>
        {status?.text}
      </p>
    </div>
  );
}
