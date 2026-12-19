import { pageMeta } from "@/lib/seo";
import { Container } from "@/components/ui/Container";
import { ConnectWhatsApp } from "./ConnectWhatsApp";
import { ConnectRedirect } from "./ConnectRedirect";

const REASONS: Record<string, string> = {
  cancelled: "Signup was closed before it finished. You can try again.",
  state: "Your signup session expired or was opened in another browser. Please start again from this page.",
  exchange: "Could not complete the connection with Meta. Please try again.",
  no_account: "No usable WhatsApp Business Account was shared. Please run the signup again and choose your account, or contact us.",
  setup: "Connected to Meta, but setup did not finish. Our team has been notified.",
  config: "WhatsApp signup is not configured yet.",
};

export const metadata = pageMeta({
  title: "Connect WhatsApp",
  description: "Connect your business's WhatsApp number to ChatFlo in a few minutes with Meta's secure signup.",
  path: "/connect",
});

export default async function ConnectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const status = one("status");
  const reason = one("reason");
  const numbers = Number(one("numbers") ?? 0);
  // Default: the JavaScript SDK popup (shows every WhatsApp step). Other flows stay
  // reachable: ?mode=hosted (Meta-hosted page) and ?mode=redirect.
  const mode = one("mode");
  const popup = mode !== "hosted" && mode !== "redirect";
  // Meta-hosted Embedded Signup link (App Dashboard). Only an https Meta link is used.
  const hostedRaw = mode !== "hosted" ? "" : process.env.NEXT_PUBLIC_META_HOSTED_ES_URL ?? "";
  const hostedUrl = /^https:\/\/([a-z0-9-]+\.)*facebook\.com\//i.test(hostedRaw) ? hostedRaw : "";
  return (
    <section className="py-14 sm:py-20">
      <Container className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">Connect your WhatsApp number</h1>
        <p className="mt-4 text-lg text-ink-700">
          Use Meta&apos;s secure signup to create or choose your WhatsApp Business Account and add your number. Your
          account, number and display name stay yours. ChatFlo sends and receives messages for you through the official
          WhatsApp Cloud API.
        </p>
        <ol className="mt-8 space-y-3 text-ink-700">
          <li>1. Log in with the Facebook account that manages your business.</li>
          <li>2. Choose or create your business portfolio and WhatsApp Business Account.</li>
          <li>3. Add your number and verify it with the code Meta sends (by SMS or call).</li>
          <li>4. Add a payment method in Meta for WhatsApp message charges (you pay Meta directly).</li>
        </ol>
        <p className="mt-6 rounded-xl bg-ink-50 p-4 text-sm text-ink-600">
          Before you start: the number must not be active on the WhatsApp or WhatsApp Business app. If it is, delete
          that WhatsApp account first (in the app: Settings → Account → Delete account).
        </p>
        <div className="mt-10 space-y-6">
          {status === "ok" && (
            <p role="status" className="rounded-xl bg-brand-50 p-4 font-semibold text-brand-700">
              Your WhatsApp {numbers === 1 ? "number is" : "account is"} connected to ChatFlo. We&apos;ll be in touch on
              WhatsApp to set up your templates and automations.
            </p>
          )}
          {status === "error" && (
            <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
              {REASONS[reason ?? ""] ?? REASONS.exchange}
            </p>
          )}
          {status !== "ok" &&
            (popup ? (
              <ConnectWhatsApp
                appId={process.env.NEXT_PUBLIC_META_APP_ID ?? ""}
                configId={process.env.NEXT_PUBLIC_META_ES_CONFIG_ID ?? ""}
                graphVersion={process.env.META_GRAPH_VERSION || "v26.0"}
              />
            ) : hostedUrl ? (
              <div className="space-y-3">
                <a
                  href={hostedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-full bg-whatsapp px-7 py-3.5 font-semibold text-white hover:bg-whatsapp-dark"
                >
                  Connect WhatsApp
                </a>
                <p className="text-sm text-ink-600">
                  Meta&apos;s secure signup opens in a new tab. When you finish there, your number connects to ChatFlo
                  automatically, usually within a minute, and we&apos;ll contact you on WhatsApp.
                </p>
              </div>
            ) : process.env.NEXT_PUBLIC_META_ES_CONFIG_ID ? (
              <ConnectRedirect />
            ) : (
              <p className="text-sm text-ink-500">WhatsApp signup is not configured yet.</p>
            ))}
        </div>
      </Container>
    </section>
  );
}
