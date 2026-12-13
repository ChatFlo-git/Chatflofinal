import { pageMeta } from "@/lib/seo";
import { Container } from "@/components/ui/Container";
import { ConnectWhatsApp } from "./ConnectWhatsApp";

export const metadata = pageMeta({
  title: "Connect WhatsApp",
  description: "Connect your business's WhatsApp number to ChatFlo in a few minutes with Meta's secure signup.",
  path: "/connect",
});

export default function ConnectPage() {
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
        <div className="mt-10">
          <ConnectWhatsApp
            appId={process.env.NEXT_PUBLIC_META_APP_ID ?? ""}
            configId={process.env.NEXT_PUBLIC_META_ES_CONFIG_ID ?? ""}
            graphVersion={process.env.META_GRAPH_VERSION || "v26.0"}
          />
        </div>
      </Container>
    </section>
  );
}
