import { pageMeta } from "@/lib/seo";
import { site } from "@/content/site";
import { LegalPage } from "@/components/LegalPage";

export const metadata = pageMeta({
  title: "Terms of Service",
  description: `The terms governing use of ${site.name}.`,
  path: "/terms",
});

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      updated="13 December 2026"
      intro={`These terms govern your use of ${site.name}. By using the service you agree to them.`}
      sections={[
        {
          heading: "1. The service",
          paragraphs: [
            `${site.name} provides software for managing bookings, reminders, payments and customer communication over the WhatsApp Cloud API, with a web dashboard.`,
            `${site.name} is a Meta Tech Provider. You connect your own WhatsApp Business Account to ${site.name} through Meta's Embedded Signup. You keep ownership of your Meta business portfolio, WhatsApp Business Account, phone number and display name, and you authorise ${site.name} to send and receive messages and manage message templates on your behalf.`,
          ],
        },
        {
          heading: "2. Accounts and acceptable use",
          paragraphs: [
            "You are responsible for activity under your account and for keeping credentials secure.",
            "You agree to use the service lawfully, to obtain any necessary consents from your customers, and to comply with WhatsApp's and Meta's policies, including messaging and opt-in rules.",
            "You must comply with the WhatsApp Business Terms of Service, the WhatsApp Business Messaging Policy and the WhatsApp Commerce Policy. You must not use the service for spam, unsolicited bulk messaging, or prohibited goods and services. Meta may limit or ban a number that breaks its policies, and we may suspend your account if you do.",
          ],
        },
        {
          heading: "3. Fees and billing",
          paragraphs: [
            "Plans are billed monthly or annually as selected. All fees are exclusive of applicable taxes (including GST) unless stated.",
            "WhatsApp message charges are set by Meta and billed by Meta directly to the payment method you add to your WhatsApp Business Account. They are separate from your plan fee.",
          ],
        },
        {
          heading: "4. Compliance",
          paragraphs: [
            "We aim to operate in line with the DPDP Act 2023 and, for healthcare customers, to support workflows consistent with the Telemedicine Practice Guidelines 2020. You remain responsible for your own regulatory and professional obligations.",
          ],
        },
        {
          heading: "5. Availability and liability",
          paragraphs: [
            "We work to keep the service available but do not guarantee uninterrupted operation. To the extent permitted by law, our liability is limited to the fees you paid in the preceding three months.",
          ],
        },
        {
          heading: "6. Termination",
          paragraphs: [
            "You may cancel at any time and retain access until the end of your billing period. We may suspend or terminate accounts that breach these terms.",
            `You can disconnect ${site.name} from your WhatsApp Business Account at any time in Meta Business Settings. Your WhatsApp number and account stay yours. Data deletion is described at ${site.url}/data-deletion.`,
          ],
        },
        {
          heading: "7. Contact",
          paragraphs: [`Questions about these terms? Email ${site.email}.`],
        },
      ]}
    />
  );
}
