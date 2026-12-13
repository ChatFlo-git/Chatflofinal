// Prints fresh random values for the secrets ChatFlo needs. Run locally:
//   node scripts/gen-secrets.mjs
// Copy each value straight into Vercel → Project → Settings → Environment Variables.
import { randomBytes } from "node:crypto";
console.log("TOKEN_ENCRYPTION_KEY=" + randomBytes(32).toString("base64"));
console.log("SESSION_SECRET=" + randomBytes(32).toString("base64url"));
console.log("WHATSAPP_VERIFY_TOKEN=" + randomBytes(24).toString("base64url"));
