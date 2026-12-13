import type { NewTemplate } from "./graph";

// Starter template library. Variables are positional ({{1}}, {{2}}…) and
// Meta requires an example value for each. Meta may re-categorise a template
// (e.g. UTILITY → MARKETING) during review; that's expected.

export const starterTemplates: NewTemplate[] = [
  {
    name: "welcome_message",
    language: "en",
    category: "MARKETING",
    components: [
      {
        type: "BODY",
        text: "Hi {{1}}, welcome to {{2}}! 🎉 We're glad to have you. Reply to this message any time if you have a question, and we'll get back to you.",
        example: { body_text: [["Anita", "Green Leaf Store"]] },
      },
      { type: "FOOTER", text: "Reply STOP to unsubscribe" },
    ],
  },
  {
    name: "order_update",
    language: "en",
    category: "UTILITY",
    components: [
      {
        type: "BODY",
        text: "Hi {{1}}, your order {{2}} is now {{3}}. Thank you for shopping with us!",
        example: { body_text: [["Anita", "#1042", "out for delivery"]] },
      },
    ],
  },
  {
    name: "payment_reminder",
    language: "en",
    category: "UTILITY",
    components: [
      {
        type: "BODY",
        text: "Hi {{1}}, this is a reminder that payment of ₹{{2}} for invoice {{3}} is due on {{4}}. Please ignore this message if you have already paid.",
        example: { body_text: [["Anita", "1,499", "INV-2031", "20 Dec 2026"]] },
      },
    ],
  },
  {
    name: "special_offer",
    language: "en",
    category: "MARKETING",
    components: [
      {
        type: "BODY",
        text: "Hi {{1}}, {{2}} 🎁 Use code {{3}} before {{4}}. Reply to this message to order.",
        example: { body_text: [["Anita", "get 20% off everything this weekend!", "SAVE20", "31 Dec"]] },
      },
      { type: "FOOTER", text: "Reply STOP to unsubscribe" },
    ],
  },
];
