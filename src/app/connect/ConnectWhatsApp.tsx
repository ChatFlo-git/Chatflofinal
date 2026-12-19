"use client";

import { useEffect, useRef, useState } from "react";

// Meta's Embedded Signup (v4: the flow is defined by the Facebook Login for
// Business configuration whose ID is passed as config_id).

type FBLoginResponse = { authResponse?: { code?: string } | null; status?: string };
declare global {
  interface Window {
    FB?: {
      init: (o: Record<string, unknown>) => void;
      login: (cb: (r: FBLoginResponse) => void, o: Record<string, unknown>) => void;
    };
    fbAsyncInit?: () => void;
  }
}

interface SessionInfo {
  /** Last Embedded Signup event seen (FINISH…, CANCEL, ERROR), for server logs. */
  event?: string;
  wabaId?: string;
  phoneNumberId?: string;
  businessId?: string;
}

type State =
  | { kind: "idle" }
  | { kind: "working"; msg: string }
  | { kind: "done"; msg: string }
  | { kind: "error"; msg: string };

export function ConnectWhatsApp({ appId, configId, graphVersion }: { appId: string; configId: string; graphVersion: string }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<State>({ kind: "idle" });
  const [companyName, setCompanyName] = useState("");
  const session = useRef<SessionInfo>({});

  // Load the Facebook JS SDK once.
  useEffect(() => {
    if (!appId) return;
    window.fbAsyncInit = () => {
      window.FB!.init({ appId, autoLogAppEvents: true, xfbml: false, version: graphVersion });
      setReady(true);
    };
    if (window.FB) {
      window.fbAsyncInit();
      return;
    }
    const s = document.createElement("script");
    s.src = "https://connect.facebook.net/en_US/sdk.js";
    s.async = true;
    s.defer = true;
    s.crossOrigin = "anonymous";
    document.body.appendChild(s);
  }, [appId, graphVersion]);

  // Embedded Signup reports the chosen WABA / phone number via postMessage.
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      let host = "";
      try {
        host = new URL(event.origin).hostname;
      } catch {
        return;
      }
      if (host !== "facebook.com" && !host.endsWith(".facebook.com")) return;
      try {
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data?.type !== "WA_EMBEDDED_SIGNUP") return;
        session.current.event = String(data.event ?? "");
        if (String(data.event).startsWith("FINISH")) {
          session.current = {
            event: String(data.event),
            wabaId: data.data?.waba_id,
            phoneNumberId: data.data?.phone_number_id,
            businessId: data.data?.business_id,
          };
        } else if (data.event === "CANCEL") {
          setState({ kind: "error", msg: `Signup was closed before finishing${data.data?.current_step ? ` (at: ${data.data.current_step})` : ""}. You can try again.` });
        } else if (data.event === "ERROR") {
          setState({ kind: "error", msg: data.data?.error_message ?? "Meta reported an error. Please try again." });
        }
      } catch {
        /* ignore non-JSON messages */
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  async function finish(code?: string) {
    setState({ kind: "working", msg: "Connecting your number to ChatFlo…" });
    // The session-info message can arrive just after the login callback.
    for (let i = 0; i < 10 && !session.current.wabaId; i++) await new Promise((r) => setTimeout(r, 300));
    try {
      const res = await fetch("/api/onboarding/embedded-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          companyName,
          pageUrl: window.location.origin + window.location.pathname,
          wabaId: session.current.wabaId,
          phoneNumberId: session.current.phoneNumberId,
          businessId: session.current.businessId,
          sessionEvent: session.current.event,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      setState({
        kind: "done",
        msg: data.pending
          ? "Your WhatsApp signup is complete. We're finishing the connection to ChatFlo now; it usually takes a minute, and we'll be in touch on WhatsApp."
          : "Your WhatsApp number is connected to ChatFlo. We'll be in touch on WhatsApp to set up your templates and automations.",
      });
    } catch (e) {
      setState({ kind: "error", msg: (e as Error).message });
    }
  }

  function launch() {
    if (!window.FB) return;
    session.current = {};
    setState({ kind: "working", msg: "Complete the steps in the Meta window…" });
    // FB.login needs a synchronous callback.
    window.FB.login(
      (response) => {
        const code = response.authResponse?.code;
        if (code) void finish(code);
        // Some finished signups return no code; the session info still names the account.
        else
          void (async () => {
            // Give the session-info message a moment to arrive.
            for (let i = 0; i < 10 && !session.current.wabaId; i++) await new Promise((r) => setTimeout(r, 300));
            if (session.current.wabaId) void finish();
            else setState((s) => (s.kind === "error" ? s : { kind: "error", msg: "Signup was not completed. You can try again." }));
          })();
      },
      {
        config_id: configId,
        response_type: "code",
        override_default_response_type: true,
        extras: { setup: {}, sessionInfoVersion: "3" },
      },
    );
  }

  if (!appId || !configId) {
    return <p className="text-sm text-ink-500">WhatsApp signup is not configured yet.</p>;
  }

  return (
    <div className="space-y-4">
      <label className="block">
        <span className="text-sm font-medium text-ink-700">Your business name (optional)</span>
        <input
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
          className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2"
          placeholder="e.g. Green Leaf Store"
        />
      </label>
      <button
        onClick={launch}
        disabled={!ready || state.kind === "working"}
        className="inline-flex items-center justify-center rounded-full bg-whatsapp px-7 py-3.5 font-semibold text-white hover:bg-whatsapp-dark disabled:opacity-60"
      >
        {ready ? "Connect WhatsApp" : "Loading…"}
      </button>
      {state.kind !== "idle" && (
        <p
          role="status"
          className={
            state.kind === "error" ? "text-red-700" : state.kind === "done" ? "font-semibold text-brand-700" : "text-ink-600"
          }
        >
          {state.msg}
        </p>
      )}
    </div>
  );
}
