"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

const input = "mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm";
const btn = "rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60";
const btnGhost = "rounded-full px-4 py-1.5 text-sm font-semibold text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50 disabled:opacity-60";

async function api(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data;
}

function Msg({ m }: { m: { ok: boolean; text: string } | null }) {
  if (!m) return null;
  return <p className={`mt-2 text-sm ${m.ok ? "text-brand-700" : "text-red-700"}`}>{m.text}</p>;
}

export function LogoutButton() {
  return (
    <form method="post" action="/api/admin/logout">
      <button className={btnGhost}>Sign out</button>
    </form>
  );
}

export function AddClientForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMsg(null);
    try {
      const r = await api("/api/admin/clients", "POST", {
        name: f.get("name"),
        wabaId: String(f.get("wabaId") ?? "").trim(),
        token: f.get("token"),
        register: f.get("register") === "on",
      });
      const warn = (r.warnings ?? []).join(" ");
      setMsg(
        warn
          ? { ok: false, text: `Connected "${r.name}" with ${r.numbers} number(s), with a warning: ${warn}` }
          : { ok: true, text: `Connected "${r.name}" with ${r.numbers} number(s). Webhooks subscribed.` },
      );
      (e.target as HTMLFormElement).reset();
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
      <label>
        <span className="text-sm text-ink-700">Client name</span>
        <input name="name" className={input} placeholder="ChatFlo" />
      </label>
      <label>
        <span className="text-sm text-ink-700">WABA ID</span>
        <input name="wabaId" required className={input} placeholder="1359054982878499" />
      </label>
      <label className="sm:col-span-2">
        <span className="text-sm text-ink-700">System User access token</span>
        <input name="token" required type="password" autoComplete="off" className={input} />
      </label>
      <label className="flex items-center gap-2 text-sm text-ink-700 sm:col-span-2">
        <input type="checkbox" name="register" /> Register unregistered numbers on the Cloud API (sets a new random two-step PIN)
      </label>
      <div className="sm:col-span-2">
        <button disabled={busy} className={btn}>{busy ? "Connecting…" : "Connect account"}</button>
        <Msg m={msg} />
      </div>
    </form>
  );
}

export function SyncButton({ clientId, registerPhoneNumberId, label }: { clientId: number; registerPhoneNumberId?: string; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <span>
      <button
        className={btnGhost}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr("");
          try {
            await api(`/api/admin/clients/${clientId}/sync`, "POST", { registerPhoneNumberId });
            router.refresh();
          } catch (e) {
            setErr((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Working…" : (label ?? "Refresh from Meta")}
      </button>
      {err && <span className="ml-2 text-xs text-red-700">{err}</span>}
    </span>
  );
}

interface Tpl {
  id: string;
  name: string;
  status: string;
  category: string;
  language: string;
  rejected_reason?: string;
  components: { type: string; text?: string }[];
}

function bodyOf(t: Tpl) {
  return t.components.find((c) => c.type === "BODY")?.text ?? "";
}
function varCount(text: string) {
  return new Set(text.match(/\{\{\d+\}\}/g) ?? []).size;
}

function useTemplates(clientId: number) {
  const [templates, setTemplates] = useState<Tpl[] | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    api(`/api/admin/clients/${clientId}/templates`, "GET").then(
      (r) => { if (live) { setTemplates(r.templates); setError(""); } },
      (e) => { if (live) { setTemplates([]); setError((e as Error).message); } },
    );
    return () => { live = false; };
  }, [clientId, version]);
  const reload = () => setVersion((v) => v + 1);
  return { templates, error, reload };
}

export function SendForm({ clientId, numbers, fixedTo }: { clientId: number; numbers: { id: string; label: string }[]; fixedTo?: string }) {
  const router = useRouter();
  const { templates } = useTemplates(clientId);
  const [mode, setMode] = useState<"text" | "template">("text");
  const [tplKey, setTplKey] = useState("");
  const [params, setParams] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const approved = useMemo(() => (templates ?? []).filter((t) => t.status === "APPROVED"), [templates]);
  const tpl = approved.find((t) => `${t.name}|${t.language}` === tplKey);
  const nVars = tpl ? varCount(bodyOf(tpl)) : 0;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMsg(null);
    try {
      await api(`/api/admin/clients/${clientId}/send`, "POST", {
        phoneNumberId: f.get("phoneNumberId"),
        to: fixedTo ?? f.get("to"),
        type: mode,
        text: f.get("text"),
        templateName: tpl?.name,
        language: tpl?.language,
        bodyParams: params.slice(0, nVars),
      });
      setMsg({ ok: true, text: "Sent. Delivery status updates appear in the conversation." });
      if (mode === "text") (e.target as HTMLFormElement).querySelector("textarea")!.value = "";
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  if (numbers.length === 0) return <p className="mt-2 text-sm text-ink-500">No phone numbers yet. Click “Refresh from Meta”.</p>;

  return (
    <form onSubmit={submit} className="mt-4 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className="text-sm text-ink-700">From</span>
          <select name="phoneNumberId" className={input}>
            {numbers.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
          </select>
        </label>
        {!fixedTo && (
          <label>
            <span className="text-sm text-ink-700">To (WhatsApp number with country code)</span>
            <input name="to" required className={input} placeholder="91 98765 43210" />
          </label>
        )}
      </div>
      <div className="flex gap-4 text-sm">
        <label className="flex items-center gap-1"><input type="radio" checked={mode === "text"} onChange={() => setMode("text")} /> Text (within 24h window)</label>
        <label className="flex items-center gap-1"><input type="radio" checked={mode === "template"} onChange={() => setMode("template")} /> Approved template</label>
      </div>
      {mode === "text" ? (
        <textarea name="text" rows={3} className={input} placeholder="Type a message…" />
      ) : (
        <div className="space-y-2">
          <select className={input} value={tplKey} onChange={(e) => { setTplKey(e.target.value); setParams([]); }}>
            <option value="">{templates === null ? "Loading templates…" : approved.length ? "Choose a template" : "No approved templates yet"}</option>
            {approved.map((t) => <option key={t.id} value={`${t.name}|${t.language}`}>{t.name} ({t.language}, {t.category.toLowerCase()})</option>)}
          </select>
          {tpl && <p className="rounded-lg bg-ink-50 p-3 text-sm text-ink-700">{bodyOf(tpl)}</p>}
          {Array.from({ length: nVars }, (_, i) => (
            <input key={i} className={input} placeholder={`Value for {{${i + 1}}}`} value={params[i] ?? ""} required
              onChange={(e) => setParams((p) => { const n = [...p]; n[i] = e.target.value; return n; })} />
          ))}
        </div>
      )}
      <button disabled={busy || (mode === "template" && !tpl)} className={btn}>{busy ? "Sending…" : "Send"}</button>
      <Msg m={msg} />
    </form>
  );
}

export function TemplatesPanel({ clientId }: { clientId: number }) {
  const { templates, error, reload } = useTemplates(clientId);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [body, setBody] = useState("");
  const n = varCount(body);

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMsg(null);
    try {
      const r = await api(`/api/admin/clients/${clientId}/templates`, "POST", {
        name: f.get("name"),
        category: f.get("category"),
        language: f.get("language"),
        body,
        footer: f.get("footer"),
        examples: Array.from({ length: n }, (_, i) => String(f.get(`ex${i}`) ?? "")),
      });
      setMsg({ ok: true, text: `Submitted to Meta for review (status: ${r.status}, category: ${r.category}).` });
      (e.target as HTMLFormElement).reset();
      setBody("");
      reload();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function starter() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api(`/api/admin/clients/${clientId}/templates`, "POST", { starter: true });
      setMsg({ ok: true, text: r.results.map((x: { name: string; ok: boolean; status?: string; error?: string }) => `${x.name}: ${x.ok ? x.status : x.error}`).join(" · ") });
      reload();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function remove(name: string) {
    if (!confirm(`Delete template "${name}" (all languages) from Meta?`)) return;
    try {
      await api(`/api/admin/clients/${clientId}/templates?name=${encodeURIComponent(name)}`, "DELETE");
      reload();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
  }

  return (
    <div className="mt-4 space-y-6">
      <div className="flex gap-2">
        <button className={btnGhost} onClick={() => reload()}>Refresh</button>
        <button className={btnGhost} disabled={busy} onClick={() => void starter()}>Create starter templates</button>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <table className="w-full text-left text-sm">
        <thead className="border-b border-ink-200 text-ink-500"><tr><th className="py-2">Name</th><th>Language</th><th>Category</th><th>Status</th><th>Body</th><th /></tr></thead>
        <tbody>
          {(templates ?? []).map((t) => (
            <tr key={t.id} className="border-b border-ink-100 align-top">
              <td className="py-2 font-mono text-xs">{t.name}</td>
              <td>{t.language}</td>
              <td>{t.category}</td>
              <td className={t.status === "APPROVED" ? "text-brand-700" : t.status === "REJECTED" ? "text-red-700" : ""}>
                {t.status}{t.rejected_reason && t.rejected_reason !== "NONE" ? ` (${t.rejected_reason})` : ""}
              </td>
              <td className="max-w-md text-ink-600">{bodyOf(t)}</td>
              <td><button className="text-xs text-red-700 hover:underline" onClick={() => void remove(t.name)}>Delete</button></td>
            </tr>
          ))}
          {templates === null && <tr><td colSpan={6} className="py-3 text-ink-500">Loading…</td></tr>}
        </tbody>
      </table>

      <form onSubmit={create} className="grid gap-3 border-t border-ink-100 pt-4 sm:grid-cols-3">
        <h3 className="font-semibold text-ink-900 sm:col-span-3">Create a template</h3>
        <label>
          <span className="text-sm text-ink-700">Name</span>
          <input name="name" required pattern="[a-z0-9_]+" className={input} placeholder="appointment_reminder" />
        </label>
        <label>
          <span className="text-sm text-ink-700">Category</span>
          <select name="category" className={input}>
            <option value="UTILITY">Utility</option>
            <option value="MARKETING">Marketing</option>
          </select>
        </label>
        <label>
          <span className="text-sm text-ink-700">Language</span>
          <select name="language" className={input}>
            <option value="en">English (en)</option>
            <option value="en_US">English US (en_US)</option>
            <option value="hi">Hindi (hi)</option>
            <option value="ml">Malayalam (ml)</option>
          </select>
        </label>
        <label className="sm:col-span-3">
          <span className="text-sm text-ink-700">Body: use {"{{1}}"}, {"{{2}}"}… for variables</span>
          <textarea required rows={3} className={input} value={body} onChange={(e) => setBody(e.target.value)}
            placeholder="Hi {{1}}, your appointment is confirmed for {{2}}." />
        </label>
        {Array.from({ length: n }, (_, i) => (
          <label key={i}>
            <span className="text-sm text-ink-700">Example for {`{{${i + 1}}}`}</span>
            <input name={`ex${i}`} required className={input} />
          </label>
        ))}
        <label className="sm:col-span-3">
          <span className="text-sm text-ink-700">Footer (optional)</span>
          <input name="footer" className={input} placeholder="Reply STOP to unsubscribe" />
        </label>
        <div className="sm:col-span-3">
          <button disabled={busy} className={btn}>{busy ? "Submitting…" : "Submit for approval"}</button>
          <Msg m={msg} />
        </div>
      </form>
    </div>
  );
}

export function AutoRepliesPanel({ clientId, rules }: { clientId: number; rules: { id: number; match_type: string; keyword: string | null; reply: string }[] }) {
  const router = useRouter();
  const [matchType, setMatchType] = useState("contains");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api(`/api/admin/clients/${clientId}/auto-replies`, "POST", { matchType, keyword: f.get("keyword"), reply: f.get("reply") });
      (e.target as HTMLFormElement).reset();
      setMsg(null);
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
  }

  return (
    <div className="mt-4 space-y-4">
      <ul className="divide-y divide-ink-100 text-sm">
        {rules.map((r) => (
          <li key={r.id} className="flex items-start justify-between gap-4 py-2">
            <span>
              <span className="font-semibold">
                {r.match_type === "default" ? "Default reply (first message in 24h, no keyword matched)" : `${r.match_type === "exact" ? "Message is" : "Message contains"} “${r.keyword}”`}
              </span>
              <span className="block text-ink-600">→ {r.reply}</span>
            </span>
            <button className="text-xs text-red-700 hover:underline" onClick={async () => { await api(`/api/admin/clients/${clientId}/auto-replies?ruleId=${r.id}`, "DELETE"); router.refresh(); }}>
              Delete
            </button>
          </li>
        ))}
        {rules.length === 0 && <li className="py-2 text-ink-500">No auto-replies yet.</li>}
      </ul>
      <form onSubmit={add} className="grid gap-3 sm:grid-cols-3">
        <label>
          <span className="text-sm text-ink-700">When</span>
          <select className={input} value={matchType} onChange={(e) => setMatchType(e.target.value)}>
            <option value="contains">Message contains</option>
            <option value="exact">Message is exactly</option>
            <option value="default">No keyword matched (welcome/away)</option>
          </select>
        </label>
        {matchType !== "default" && (
          <label>
            <span className="text-sm text-ink-700">Keyword</span>
            <input name="keyword" required className={input} placeholder="price" />
          </label>
        )}
        <label className="sm:col-span-3">
          <span className="text-sm text-ink-700">Reply</span>
          <textarea name="reply" required rows={2} className={input} />
        </label>
        <div className="sm:col-span-3">
          <button className={btn}>Add auto-reply</button>
          <Msg m={msg} />
        </div>
      </form>
    </div>
  );
}

export function PartnerButton({ clientId, action, label }: { clientId: number; action: "make_partner" | "switch"; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <span>
      <button
        className={btnGhost}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr("");
          try {
            await api(`/api/admin/clients/${clientId}/partner`, "POST", { action });
            router.refresh();
          } catch (e) {
            setErr((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Working…" : label}
      </button>
      {err && <span className="ml-2 text-xs text-red-700">{err}</span>}
    </span>
  );
}

export function ConnectSharedButton({ wabaId }: { wabaId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function go() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api("/api/admin/shared", "POST", { wabaId });
      const issues = [...(r.registerErrors ?? []), ...(r.warnings ?? [])].join(" ");
      setMsg(r.alreadyConnected ? { ok: true, text: "Already connected." } : issues ? { ok: false, text: `Connected, with issues: ${issues}` } : { ok: true, text: `Connected with ${r.numbers} number(s).` });
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <span>
      <button onClick={go} disabled={busy} className={btnGhost}>{busy ? "Connecting…" : "Connect"}</button>
      <Msg m={msg} />
    </span>
  );
}

export function OwnerStatusButtons({ clientId, ownerId, status }: { clientId: number; ownerId: number; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function set(next: string) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api(`/api/admin/clients/${clientId}/owners`, "POST", { ownerId, status: next });
      if (r.told) setMsg({ ok: true, text: "Approved. WhatsApp message sent." });
      if (r.told === false) setMsg({ ok: false, text: `Approved, but the WhatsApp message was not sent: ${r.reason}` });
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <div className="flex gap-2">
        {status !== "approved" && <button className={btn} disabled={busy} onClick={() => set("approved")}>Approve</button>}
        {status !== "rejected" && <button className={btnGhost} disabled={busy} onClick={() => set("rejected")}>Reject</button>}
        {status !== "pending" && <button className={btnGhost} disabled={busy} onClick={() => set("pending")}>Check again</button>}
      </div>
      <Msg m={msg} />
    </div>
  );
}

/** Sends every template Meta does not have yet for review. */
export function RentalTemplatesButton({ clientId, missing }: { clientId: number; missing: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function create() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api(`/api/admin/clients/${clientId}/templates`, "POST", { rental: true });
      const failed = (r.results as { name: string; language: string; ok: boolean; error?: string }[]).filter((x) => !x.ok);
      setMsg(failed.length ? { ok: false, text: failed.map((x) => `${x.name} ${x.language}: ${x.error}`).join(" · ") } : { ok: true, text: "Sent. Meta is checking them." });
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <button className={btn} disabled={busy || missing === 0} onClick={() => void create()}>
        {busy ? "Sending…" : missing ? `Send ${missing} to Meta for approval` : "All sent to Meta"}
      </button>
      <Msg m={msg} />
    </div>
  );
}

/** One button (or several) that post to an admin API, show the outcome and reload the page. */
function useAction(url: string) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function run(body: unknown) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api(url, "POST", body);
      setMsg(r.problem ? { ok: false, text: r.problem } : { ok: true, text: "Saved." });
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }
  return { busy, msg, run };
}

/** The WhatsApp number that gets the owners who have not answered. */
export function AlertNumber({ clientId, value }: { clientId: number; value: string | null }) {
  const { busy, msg, run } = useAction(`/api/admin/clients/${clientId}/requests`);
  const [number, setNumber] = useState(value ? value.slice(2) : "");
  return (
    <div className="rounded-2xl border border-ink-200 p-5">
      <label htmlFor="alert-number" className="block font-semibold text-ink-900">Your WhatsApp number</label>
      <p className="text-sm text-ink-600">Owners who have not answered after 5 minutes are sent here, so that you can give them a missed call.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input id="alert-number" className="min-h-10 rounded-lg border border-ink-300 px-3" inputMode="tel" placeholder="10-digit mobile number" value={number} onChange={(e) => setNumber(e.target.value)} />
        <button className={btnGhost} disabled={busy} onClick={() => void run({ action: "alert", number })}>Save</button>
      </div>
      <Msg m={msg} />
    </div>
  );
}

export function RequestButtons({ clientId, buttons }: { clientId: number; buttons: { label: string; body: Record<string, unknown>; confirm?: string }[] }) {
  const { busy, msg, run } = useAction(`/api/admin/clients/${clientId}/requests`);
  return (
    <div className="mt-2">
      <div className="flex flex-wrap gap-2">
        {buttons.map((b) => (
          <button key={b.label} className={btnGhost} disabled={busy} onClick={() => { if (!b.confirm || confirm(b.confirm)) void run(b.body); }}>{b.label}</button>
        ))}
      </div>
      <Msg m={msg} />
    </div>
  );
}
