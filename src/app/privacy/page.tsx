import { pageMeta } from "@/lib/seo";
import { site } from "@/content/site";
import { LegalPage } from "@/components/LegalPage";

export const metadata = pageMeta({
  title: "Privacy Policy",
  description:
    "How ChatFlo collects, uses, shares, stores and deletes personal data, including data received through Meta's WhatsApp Business Platform. Aligned with India's DPDP Act 2023.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="13 December 2026"
      intro={`${site.name} ("we", "us") provides a WhatsApp business messaging platform built on Meta's WhatsApp Business Platform (Cloud API). This policy explains what personal data we collect, why, who we share it with, how long we keep it, and how you can have it deleted. It applies to chatflo.in, the ${site.name} dashboard and our WhatsApp integrations, and is written in line with India's Digital Personal Data Protection Act, 2023 (DPDP Act).`}
      sections={[
        {
          heading: "1. Who we are",
          paragraphs: [
            `${site.name} is based in ${site.city}, India. For questions about this policy or your data, contact us at ${site.email}.`,
            `When a business (our "customer") uses ${site.name} to message its own customers, that business is the data fiduciary (controller) for those conversations, and ${site.name} processes the data on its behalf as a data processor.`,
          ],
        },
        {
          heading: "2. Data we collect",
          paragraphs: [
            "Business customer account data: name, business name, phone number, email address, city, billing and invoice details, and dashboard login details.",
            "Data we receive from Meta when a business connects WhatsApp through Meta's Embedded Signup (Facebook Login for Business): the business's Meta business portfolio ID, WhatsApp Business Account (WABA) ID, phone number ID, display phone number, verified display name, quality rating and messaging limits, message template names and contents, and an access token that lets us act on the business's WhatsApp account. We request only the permissions needed for this: whatsapp_business_messaging, whatsapp_business_management, business_management and public_profile (your public Facebook name and ID, used to identify the person who completed signup).",
            "Messaging data processed on behalf of our business customers: the WhatsApp phone number and profile name of people who message the business or receive its messages, message contents (text, media and template parameters), message timestamps, and delivery and read statuses.",
            "Technical data: IP address, browser type and basic usage logs, used for security and troubleshooting.",
          ],
        },
        {
          heading: "3. How we use data",
          paragraphs: [
            "To provide the service: connecting a business's WhatsApp number, sending and receiving messages, creating and managing message templates, running automated replies configured by the business, and showing conversations and delivery statuses in the dashboard.",
            "To bill for the service, provide support, keep the platform secure, prevent abuse, and meet legal obligations.",
            "We do not sell personal data. We do not use WhatsApp message content for advertising, and we do not use data received from Meta for any purpose other than providing the service to the business that connected its account.",
          ],
        },
        {
          heading: "4. Consent and lawful basis",
          paragraphs: [
            "We process business customer data to perform our contract with them. Businesses are responsible for obtaining their own customers' opt-in consent before sending them WhatsApp messages, as required by WhatsApp's Business Messaging Policy and the DPDP Act. People can opt out of a business's messages at any time by replying STOP or by contacting that business.",
          ],
        },
        {
          heading: "5. Sharing with third parties",
          paragraphs: [
            "Meta Platforms: messages are delivered through Meta's WhatsApp Cloud API, so message data is processed by Meta under its own terms and privacy policy.",
            "Service providers who host or support the platform on our behalf: cloud hosting and database providers, email delivery providers and payment processors. They may use the data only to provide their service to us.",
            "Authorities, where the law requires it.",
            "We do not share data received from Meta with any other third party, data broker or advertiser.",
          ],
        },
        {
          heading: "6. Security",
          paragraphs: [
            "Data is encrypted in transit (HTTPS/TLS). WhatsApp access tokens are encrypted at rest with AES-256-GCM, and only the service's backend can decrypt them. Dashboard access is password-protected and limited to authorised staff. Incoming webhooks from Meta are checked against Meta's signature.",
          ],
        },
        {
          heading: "7. Retention",
          paragraphs: [
            "We keep account data while the business's account is active. Message history is kept for as long as the business needs it to run its customer service, and by default for no more than 12 months. Within 30 days after an account is closed or a deletion request is confirmed, we delete or anonymise the data, unless the law requires us to keep part of it (for example, invoices for tax purposes).",
          ],
        },
        {
          heading: "8. Deleting your data",
          paragraphs: [
            `You can ask us to delete your data at any time. See our Data Deletion Instructions at ${site.url}/data-deletion, or email ${site.email} with the subject "Data deletion request". A business can also disconnect ${site.name} from its WhatsApp Business Account in Meta Business Settings, which stops our access immediately.`,
          ],
        },
        {
          heading: "9. Your rights",
          paragraphs: [
            `Under the DPDP Act you may ask to access, correct or erase your personal data, withdraw consent, nominate someone to exercise your rights, and raise a grievance. If you message a business that uses ${site.name}, please contact that business first; we will help them respond. To exercise your rights with us, email ${site.email}. We aim to respond within 30 days.`,
          ],
        },
        {
          heading: "10. Children",
          paragraphs: [`${site.name} is a business service and is not directed at children under 18.`],
        },
        {
          heading: "11. Changes",
          paragraphs: [
            "We will post any changes to this policy on this page and update the date at the top. If the changes are significant, we will tell business customers by email.",
          ],
        },
        {
          heading: "12. Contact and grievance officer",
          paragraphs: [`${site.name}, ${site.city}, India. Email: ${site.email}.`],
        },
      ]}
    />
  );
}
