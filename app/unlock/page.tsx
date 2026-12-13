"use client";

import { useState } from "react";
import { api } from "@/lib/client";

export default function UnlockPage() {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api("/api/unlock", { method: "POST", body: JSON.stringify({ passcode: code }) });
      const next = new URLSearchParams(window.location.search).get("next");
      window.location.replace(next && next.startsWith("/") ? next : "/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not unlock.");
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-sand px-4 py-10">
      <div className="card w-full max-w-md p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl2 bg-ink font-display text-lg text-gold">
            TJ
          </div>
          <div>
            <p className="eyebrow">Private</p>
            <h1 className="font-display text-2xl leading-tight">Trishul Jewels</h1>
          </div>
        </div>

        <div className="gold-rule my-6" />

        <h2 className="text-base font-semibold">Enter the passcode</h2>
        <p className="mt-1 text-sm text-muted">
          Only the owner and the team have this code. This device stays unlocked for 30 days.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-3">
          <div>
            <label className="label" htmlFor="passcode">
              Passcode
            </label>
            <input
              id="passcode"
              className="input"
              type="password"
              autoFocus
              autoComplete="current-password"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Enter passcode"
            />
          </div>
          {error ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          ) : null}
          <button className="btn-primary w-full" type="submit" disabled={busy || !code.trim()}>
            {busy ? "Checking…" : "Unlock"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-muted">Lost the passcode? Ask the owner to reset it.</p>
      </div>
    </main>
  );
}
