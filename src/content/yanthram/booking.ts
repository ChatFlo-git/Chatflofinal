import { machines, OTHER, type Lang, type Machine } from "./owner-form";

// Booking a machine on WhatsApp: wording, the short machine list, and finding a machine by name.
// Meta's limits: button and list button titles 20 characters, list rows 24 (checked when this loads).

export const RADIUS_KM = 20;

/** The list customers see first. WhatsApp shows 10 rows at most, the last one is "other". */
const popular = ["backhoe-loader", "crawler-excavator", "mini-excavator", "tipper-taurus", "vibratory-road-roller", "hydra-crane", "self-loading-concrete-mixer", "tractor-trolley", "portable-air-compressor"];

interface BookingText {
  whichMachine: string;
  machineButton: string;
  other: string;
  otherHint: string;
  typeName: string;
  didYouMean: string;
  noneOfThese: string;
  when: string;
  dateButton: string;
  today: string;
  tomorrow: string;
  where: string;
  /** {n}, {km}, {machine}, {date} are filled in. */
  found: string;
  none: string;
  choose: string;
  chooseButton: string;
  away: string;
  perHour: string;
  perDay: string;
  perTrip: string;
  withOperator: string;
  withoutOperator: string;
}

export const booking: Record<Lang, BookingText> = {
  en: {
    whichMachine: "🚜 *Which machine do you need?*\n\nChoose from the list, or type its name.",
    machineButton: "See machines",
    other: "Other machine",
    otherHint: "Type the name",
    typeName: "✏️ *Other machine*\n\nPlease type the name of the machine you need.",
    didYouMean: "🔎 *Which one do you mean?*\n\nChoose from the list.",
    noneOfThese: "None of these",
    when: "📅 *When do you need it?*\n\nChoose the date from the list. For a later date, type it like 25/01.",
    dateButton: "Choose the date",
    today: "Today",
    tomorrow: "Tomorrow",
    where: "📍 *Where is the site?*\n\nTap the button below and send the location. If you are somewhere else now, pick the site on the map.",
    found: "✅ *Machines available: {n}*\n\n🚜 {machine}\n📅 {date}\n📍 Within {km} km of your site",
    none: "🔎 *No machine is available nearby right now*\n\n🚜 {machine}\n📅 {date}\n📍 Within {km} km of your site\n\nWe have saved your request. We'll look for one and message you here.",
    choose: "👉 *Which one do you want?*\nChoose from the list. We'll ask the owner if it is free.",
    chooseButton: "Choose a machine",
    away: "about {km} km away",
    perHour: "per hour",
    perDay: "per day",
    perTrip: "per trip",
    withOperator: "With operator",
    withoutOperator: "Without operator",
  },
  ml: {
    whichMachine: "🚜 *ഏത് മെഷീൻ വേണം?*\n\nലിസ്റ്റിൽ നിന്ന് തിരഞ്ഞെടുക്കൂ, അല്ലെങ്കിൽ പേര് എഴുതൂ.",
    machineButton: "മെഷീൻ കാണുക",
    other: "മറ്റ് മെഷീൻ",
    otherHint: "പേര് എഴുതൂ",
    typeName: "✏️ *മറ്റ് മെഷീൻ*\n\nവേണ്ട മെഷീന്റെ പേര് എഴുതൂ.",
    didYouMean: "🔎 *ഇതിൽ ഏതാണ് വേണ്ടത്?*\n\nലിസ്റ്റിൽ നിന്ന് തിരഞ്ഞെടുക്കൂ.",
    noneOfThese: "ഇതൊന്നുമല്ല",
    when: "📅 *എന്നാണ് വേണ്ടത്?*\n\nലിസ്റ്റിൽ നിന്ന് തീയതി തിരഞ്ഞെടുക്കൂ. പിന്നീടുള്ള തീയതി ആണെങ്കിൽ 25/01 എന്ന പോലെ എഴുതൂ.",
    dateButton: "തീയതി",
    today: "ഇന്ന്",
    tomorrow: "നാളെ",
    where: "📍 *സൈറ്റ് എവിടെയാണ്?*\n\nതാഴെയുള്ള ബട്ടൺ അമർത്തി ലൊക്കേഷൻ അയയ്ക്കൂ. നിങ്ങൾ ഇപ്പോൾ മറ്റൊരിടത്താണെങ്കിൽ, മാപ്പിൽ സൈറ്റ് തിരഞ്ഞെടുക്കൂ.",
    found: "✅ *ലഭ്യമായ മെഷീനുകൾ: {n}*\n\n🚜 {machine}\n📅 {date}\n📍 സൈറ്റിന്റെ {km} കിലോമീറ്ററിനുള്ളിൽ",
    none: "🔎 *ഇപ്പോൾ അടുത്ത് മെഷീൻ ലഭ്യമല്ല*\n\n🚜 {machine}\n📅 {date}\n📍 സൈറ്റിന്റെ {km} കിലോമീറ്ററിനുള്ളിൽ\n\nനിങ്ങളുടെ ആവശ്യം ഞങ്ങൾ രേഖപ്പെടുത്തി. അന്വേഷിച്ച് ഇവിടെ അറിയിക്കാം.",
    choose: "👉 *ഏതാണ് വേണ്ടത്?*\nലിസ്റ്റിൽ നിന്ന് തിരഞ്ഞെടുക്കൂ. ഫ്രീ ആണോ എന്ന് ഞങ്ങൾ ഉടമയോട് ചോദിക്കാം.",
    chooseButton: "തിരഞ്ഞെടുക്കൂ",
    away: "ഏകദേശം {km} കി.മീ. ദൂരം",
    perHour: "മണിക്കൂറിന്",
    perDay: "ദിവസത്തിന്",
    perTrip: "ട്രിപ്പിന്",
    withOperator: "ഓപ്പറേറ്റർ ഉണ്ട്",
    withoutOperator: "ഓപ്പറേറ്റർ ഇല്ല",
  },
  hi: {
    whichMachine: "🚜 *आपको कौन सी मशीन चाहिए?*\n\nलिस्ट से चुनें, या मशीन का नाम लिखें।",
    machineButton: "मशीनें देखें",
    other: "अन्य मशीन",
    otherHint: "नाम लिखें",
    typeName: "✏️ *अन्य मशीन*\n\nजो मशीन चाहिए उसका नाम लिखें।",
    didYouMean: "🔎 *इनमें से कौन सी?*\n\nलिस्ट से चुनें।",
    noneOfThese: "इनमें से कोई नहीं",
    when: "📅 *मशीन कब चाहिए?*\n\nलिस्ट से तारीख चुनें। बाद की तारीख हो तो 25/01 की तरह लिखें।",
    dateButton: "तारीख चुनें",
    today: "आज",
    tomorrow: "कल",
    where: "📍 *साइट कहाँ है?*\n\nनीचे का बटन दबाकर लोकेशन भेजें। अगर आप अभी कहीं और हैं, तो मैप पर साइट चुनें।",
    found: "✅ *उपलब्ध मशीनें: {n}*\n\n🚜 {machine}\n📅 {date}\n📍 आपकी साइट के {km} किमी के अंदर",
    none: "🔎 *अभी पास में कोई मशीन उपलब्ध नहीं है*\n\n🚜 {machine}\n📅 {date}\n📍 आपकी साइट के {km} किमी के अंदर\n\nआपकी रिक्वेस्ट सेव हो गई है। हम ढूँढकर आपको यहीं बताएँगे।",
    choose: "👉 *आपको कौन सी चाहिए?*\nलिस्ट से चुनें। हम मालिक से पूछेंगे कि वह फ्री है या नहीं।",
    chooseButton: "मशीन चुनें",
    away: "करीब {km} किमी दूर",
    perHour: "प्रति घंटा",
    perDay: "प्रति दिन",
    perTrip: "प्रति ट्रिप",
    withOperator: "ऑपरेटर के साथ",
    withoutOperator: "बिना ऑपरेटर",
  },
  ta: {
    whichMachine: "🚜 *எந்த மெஷின் வேண்டும்?*\n\nபட்டியலில் தேர்ந்தெடுங்கள், அல்லது பெயரை எழுதுங்கள்.",
    machineButton: "மெஷின்கள்",
    other: "மற்ற மெஷின்",
    otherHint: "பெயரை எழுதுங்கள்",
    typeName: "✏️ *மற்ற மெஷின்*\n\nஉங்களுக்கு வேண்டிய மெஷினின் பெயரை எழுதுங்கள்.",
    didYouMean: "🔎 *இதில் எது வேண்டும்?*\n\nபட்டியலில் தேர்ந்தெடுங்கள்.",
    noneOfThese: "இவற்றில் எதுவும் இல்லை",
    when: "📅 *எப்போது வேண்டும்?*\n\nபட்டியலில் தேதியைத் தேர்ந்தெடுங்கள். பிந்தைய தேதி என்றால் 25/01 என்று எழுதுங்கள்.",
    dateButton: "தேதி",
    today: "இன்று",
    tomorrow: "நாளை",
    where: "📍 *சைட் எங்கே உள்ளது?*\n\nகீழே உள்ள பட்டனை அழுத்தி லொகேஷனை அனுப்புங்கள். நீங்கள் இப்போது வேறு இடத்தில் இருந்தால், மேப்பில் சைட்டைத் தேர்ந்தெடுங்கள்.",
    found: "✅ *கிடைக்கும் மெஷின்கள்: {n}*\n\n🚜 {machine}\n📅 {date}\n📍 உங்கள் சைட்டிலிருந்து {km} கி.மீ.க்குள்",
    none: "🔎 *இப்போது அருகில் மெஷின் இல்லை*\n\n🚜 {machine}\n📅 {date}\n📍 உங்கள் சைட்டிலிருந்து {km} கி.மீ.க்குள்\n\nஉங்கள் கோரிக்கையைப் பதிவு செய்துள்ளோம். தேடி இங்கேயே தெரிவிக்கிறோம்.",
    choose: "👉 *எது வேண்டும்?*\nபட்டியலில் தேர்ந்தெடுங்கள். ஃப்ரீயா என்று உரிமையாளரிடம் கேட்கிறோம்.",
    chooseButton: "தேர்ந்தெடுங்கள்",
    away: "சுமார் {km} கி.மீ. தூரம்",
    perHour: "மணிக்கு",
    perDay: "நாளுக்கு",
    perTrip: "ட்ரிப்புக்கு",
    withOperator: "ஆபரேட்டருடன்",
    withoutOperator: "ஆபரேட்டர் இல்லாமல்",
  },
  kn: {
    whichMachine: "🚜 *ಯಾವ ಮೆಷಿನ್ ಬೇಕು?*\n\nಪಟ್ಟಿಯಿಂದ ಆಯ್ಕೆಮಾಡಿ, ಅಥವಾ ಹೆಸರು ಬರೆಯಿರಿ.",
    machineButton: "ಮೆಷಿನ್ ನೋಡಿ",
    other: "ಇತರೆ ಮೆಷಿನ್",
    otherHint: "ಹೆಸರು ಬರೆಯಿರಿ",
    typeName: "✏️ *ಇತರೆ ಮೆಷಿನ್*\n\nನಿಮಗೆ ಬೇಕಾದ ಮೆಷಿನ್ ಹೆಸರು ಬರೆಯಿರಿ.",
    didYouMean: "🔎 *ಇವುಗಳಲ್ಲಿ ಯಾವುದು ಬೇಕು?*\n\nಪಟ್ಟಿಯಿಂದ ಆಯ್ಕೆಮಾಡಿ.",
    noneOfThese: "ಇವುಗಳಲ್ಲಿ ಯಾವುದೂ ಅಲ್ಲ",
    when: "📅 *ಯಾವಾಗ ಬೇಕು?*\n\nಪಟ್ಟಿಯಿಂದ ದಿನಾಂಕ ಆಯ್ಕೆಮಾಡಿ. ನಂತರದ ದಿನಾಂಕವಾದರೆ 25/01 ಎಂದು ಬರೆಯಿರಿ.",
    dateButton: "ದಿನಾಂಕ",
    today: "ಇಂದು",
    tomorrow: "ನಾಳೆ",
    where: "📍 *ಸೈಟ್ ಎಲ್ಲಿದೆ?*\n\nಕೆಳಗಿನ ಬಟನ್ ಒತ್ತಿ ಲೊಕೇಶನ್ ಕಳುಹಿಸಿ. ನೀವು ಈಗ ಬೇರೆ ಕಡೆ ಇದ್ದರೆ, ಮ್ಯಾಪ್‌ನಲ್ಲಿ ಸೈಟ್ ಆಯ್ಕೆಮಾಡಿ.",
    found: "✅ *ಲಭ್ಯವಿರುವ ಮೆಷಿನ್‌ಗಳು: {n}*\n\n🚜 {machine}\n📅 {date}\n📍 ನಿಮ್ಮ ಸೈಟ್‌ನಿಂದ {km} ಕಿ.ಮೀ. ಒಳಗೆ",
    none: "🔎 *ಈಗ ಹತ್ತಿರದಲ್ಲಿ ಮೆಷಿನ್ ಲಭ್ಯವಿಲ್ಲ*\n\n🚜 {machine}\n📅 {date}\n📍 ನಿಮ್ಮ ಸೈಟ್‌ನಿಂದ {km} ಕಿ.ಮೀ. ಒಳಗೆ\n\nನಿಮ್ಮ ವಿನಂತಿಯನ್ನು ಉಳಿಸಿದ್ದೇವೆ. ಹುಡುಕಿ ಇಲ್ಲಿಯೇ ತಿಳಿಸುತ್ತೇವೆ.",
    choose: "👉 *ಯಾವುದು ಬೇಕು?*\nಪಟ್ಟಿಯಿಂದ ಆಯ್ಕೆಮಾಡಿ. ಫ್ರೀ ಇದೆಯೇ ಎಂದು ಮಾಲೀಕರನ್ನು ಕೇಳುತ್ತೇವೆ.",
    chooseButton: "ಆಯ್ಕೆಮಾಡಿ",
    away: "ಸುಮಾರು {km} ಕಿ.ಮೀ. ದೂರ",
    perHour: "ಗಂಟೆಗೆ",
    perDay: "ದಿನಕ್ಕೆ",
    perTrip: "ಟ್ರಿಪ್‌ಗೆ",
    withOperator: "ಆಪರೇಟರ್ ಜೊತೆ",
    withoutOperator: "ಆಪರೇಟರ್ ಇಲ್ಲ",
  },
};

/** Names too long for a list row in any sensible cut. */
const shortNames: Record<string, Record<Lang, string>> = {
  "self-loading-concrete-mixer": { en: "Concrete mixer (Ajax)", ml: "കോൺക്രീറ്റ് മിക്സർ", hi: "कंक्रीट मिक्सर (अजैक्स)", ta: "கான்கிரீட் மிக்சர்", kn: "ಕಾಂಕ್ರೀಟ್ ಮಿಕ್ಸರ್" },
};

/** Without the sizes in brackets: "Tipper / Taurus (6 / 10 / 12 wheel)" → "Tipper / Taurus". */
export const plainName = (m: Machine, lang: Lang) => m.name[lang].replace(/\s*\([^)]*\)/g, "").trim();

/** A list row: a title WhatsApp accepts, and the full name under it when it was cut. */
function machineRow(m: Machine, lang: Lang) {
  const full = plainName(m, lang);
  const short = shortNames[m.code]?.[lang] ?? (full.length <= 24 ? full : full.split(" / ")[0]);
  const title = short.length <= 24 ? short : `${short.slice(0, 23)}…`;
  return { id: `mc:${m.code}`, title, ...(title === full ? {} : { description: full.slice(0, 72) }) };
}

export function popularRows(lang: Lang) {
  const t = booking[lang];
  return [...popular.map((c) => machineRow(machines.find((m) => m.code === c)!, lang)), { id: `mc:${OTHER}`, title: t.other, description: t.otherHint }];
}
export const matchRows = (found: Machine[], lang: Lang) => [...found.map((m) => machineRow(m, lang)), { id: "mc:asis", title: booking[lang].noneOfThese }];

const clean = (s: string) => s.toLowerCase().replace(/[()[\],.!?&–—-]/g, " ").replace(/\s+/g, " ").trim();
const named = machines.map((m) => ({
  m,
  names: [...Object.values(m.name), ...Object.values(m.name).flatMap((n) => n.replace(/\([^)]*\)/g, "").split("/")), ...(m.alt ?? "").split(",")].map(clean).filter((n) => n.length > 1),
}));

/** Say nothing about which machine. */
const generic = new Set(["machine", "machines", "a", "the", "need", "മെഷീൻ", "मशीन", "மெஷின்", "ಮೆಷಿನ್", "വേണം", "चाहिए", "வேண்டும்", "ಬೇಕು"]);

/** Machines meant by what someone typed, best first: the exact name, else names holding all the words, else a name inside the text. 9 at most. */
export function findMachines(typed: string): Machine[] {
  const q = clean(typed);
  if (q.length < 3 || q.length > 80) return [];
  const exact = named.filter((x) => x.names.includes(q));
  if (exact.length) return exact.slice(0, 9).map((x) => x.m);
  const words = q.split(" ").filter((w) => !generic.has(w));
  if (!words.length) return [];
  const holding = named.filter((x) => words.every((w) => x.names.some((n) => n.includes(w))));
  if (holding.length) return holding.slice(0, 9).map((x) => x.m);
  const inside = named
    .map((x) => ({ m: x.m, size: Math.max(0, ...x.names.filter((n) => n.length > 2 && ` ${q} `.includes(` ${n} `)).map((n) => n.length)) }))
    .filter((x) => x.size > 0);
  const best = Math.max(0, ...inside.map((x) => x.size));
  return inside.filter((x) => x.size === best).slice(0, 9).map((x) => x.m);
}

/** The website's "I need a <machine>" texts → the machines named, or none when it is not such a text. */
const websiteTexts = [/^i need an? (.+)$/, /^എനിക്ക് ഒരു (.+) വേണം$/, /^मुझे (.+) चाहिए$/];
export function machinesAskedFor(text: string): Machine[] {
  const name = websiteTexts.map((r) => r.exec(text)?.[1]).find(Boolean);
  return name ? findMachines(name) : [];
}

const tooLong = (Object.keys(booking) as Lang[]).flatMap((l) => [
  ...[booking[l].machineButton, booking[l].dateButton, booking[l].chooseButton].map((s) => [s, 20] as const),
  ...[...popularRows(l).map((r) => r.title), booking[l].noneOfThese, booking[l].today, booking[l].tomorrow].map((s) => [s, 24] as const),
]).filter(([s, max]) => s.length > max);
if (tooLong.length) throw new Error(`Longer than WhatsApp allows: ${tooLong.map(([s]) => s).join(", ")}`);
