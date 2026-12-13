import { pageMeta } from "@/lib/seo";
import { site } from "@/content/site";
import { LegalPage } from "@/components/LegalPage";

export const metadata = pageMeta({
  title: "Data Deletion Instructions",
  description: `How to ask ${site.name} to delete your data, including data received through Meta and WhatsApp.`,
  path: "/data-deletion",
});

export default function DataDeletionPage() {
  return (
    <LegalPage
      title="Data Deletion Instructions"
      updated="13 December 2026"
      intro={`You can ask ${site.name} to delete your personal data at any time, including data we received from Meta when you connected WhatsApp or logged in with Facebook. Here is how.`}
      sections={[
        {
          heading: "1. If you are a business using ChatFlo",
          paragraphs: [
            `Step 1: Email ${site.email} from your registered email address with the subject "Data deletion request". Include your business name and the WhatsApp number you connected.`,
            "Step 2: We confirm your request within 3 working days.",
            `Step 3: Within 30 days we delete your account, your stored WhatsApp access token, your contacts, message history, templates stored with us and automation settings. Invoices we must keep for tax law are kept only for the legally required period.`,
            `To stop ${site.name}'s access to your WhatsApp Business Account straight away, open Meta Business Suite → Settings → Accounts → WhatsApp accounts → select your account → Partners, and remove ${site.name}. You can also remove the ${site.name} app under Settings → Integrations → Connected apps (labels may vary as Meta updates its interface).`,
          ],
        },
        {
          heading: "2. If you logged in to ChatFlo with Facebook",
          paragraphs: [
            `Open Facebook → Settings & privacy → Settings → Apps and websites, find ${site.name}, and click Remove. Then email ${site.email} and we will delete the data we received from Facebook within 30 days.`,
          ],
        },
        {
          heading: "3. If you messaged a business that uses ChatFlo",
          paragraphs: [
            `The business you messaged controls your conversation data. Contact it first, or email ${site.email} with your WhatsApp number and the business's name, and we will pass on your request and help the business delete your data within 30 days.`,
            "Reply STOP to a business's WhatsApp messages at any time to opt out of further messages.",
          ],
        },
        {
          heading: "4. What we cannot delete",
          paragraphs: [
            "Messages already delivered to a person's WhatsApp app stay on their phone. Data that Meta holds under its own policies is deleted according to Meta's processes.",
          ],
        },
        {
          heading: "5. Contact",
          paragraphs: [`${site.name}, ${site.city}, India. Email: ${site.email}.`],
        },
      ]}
    />
  );
}
