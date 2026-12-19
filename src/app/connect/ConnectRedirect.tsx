"use client";

import { useState } from "react";

/** Default signup: a plain form that sends the browser to Meta and back. */
export function ConnectRedirect() {
  const [going, setGoing] = useState(false);
  return (
    <form action="/api/onboarding/start" method="get" onSubmit={() => setGoing(true)} className="space-y-4">
      <label className="block">
        <span className="text-sm font-medium text-ink-700">Your business name (optional)</span>
        <input
          name="name"
          maxLength={120}
          className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2"
          placeholder="e.g. Green Leaf Store"
        />
      </label>
      <button
        type="submit"
        disabled={going}
        className="inline-flex items-center justify-center rounded-full bg-whatsapp px-7 py-3.5 font-semibold text-white hover:bg-whatsapp-dark disabled:opacity-60"
      >
        {going ? "Opening Meta…" : "Connect WhatsApp"}
      </button>
    </form>
  );
}
