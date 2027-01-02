import type { Lang } from "./owner-form";

// Wording of Yanthram's opening menu on WhatsApp. Meta's limits: list button and
// reply button titles 20 characters, list row titles 24 (checked when this loads).

export type Role = "customer" | "owner";

/**
 * For everyone: the language is not known yet. WhatsApp allows 3 buttons under a message, so the first
 * three languages are under the menu and the others under a short second message. Typing the number works too.
 */
export const languageMenu = {
  welcome: "🌐 *Welcome to Yanthram*\nConstruction equipment rental across Kerala",
  change: "🌐 *Change language*",
  body: "Please select your preferred language:\nതുടരാൻ നിങ്ങളുടെ ഭാഷ തിരഞ്ഞെടുക്കുക:\nதொடர உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்:\nआगे बढ़ने के लिए अपनी भाषा चुनें:\nಮುಂದುವರಿಯಲು ನಿಮ್ಮ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ:",
  tap: "Tap a button below, or type the number.",
  later: "To change it later, send: language",
  /** The second message, in the languages it has buttons for. */
  second: "अपनी भाषा चुनें / ನಿಮ್ಮ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ",
  rows: [
    { lang: "ml", title: "മലയാളം", english: "Malayalam" },
    { lang: "en", title: "English", english: "" },
    { lang: "ta", title: "தமிழ்", english: "Tamil" },
    { lang: "hi", title: "हिन्दी", english: "Hindi" },
    { lang: "kn", title: "ಕನ್ನಡ", english: "Kannada" },
  ] as { lang: Lang; title: string; english: string }[],
};

/** "1" to "5", as numbered in the message. */
export const numberedLanguage = (t: string): Lang | null => (/^[1-9]$/.test(t) ? (languageMenu.rows[Number(t) - 1]?.lang ?? null) : null);

interface ChatText {
  roleQuestion: string;
  bookTitle: string;
  bookHint: string;
  bookButton: string;
  registerTitle: string;
  registerHint: string;
  registerButton: string;
  languageButton: string;
  /** Only until the booking tables exist in the database; then src/content/yanthram/booking.ts asks step by step. */
  customer: string;
  /** Sent once, for the first message after the booking steps are done. */
  customerReceived: string;
  owner: string;
  ownerRegistered: string;
  ownerButton: string;
  /** Also the text of the owner_approved template: change both, and Meta must approve the template again. */
  ownerApproved: string;
}

export const chat: Record<Lang, ChatText> = {
  en: {
    roleQuestion: "How can we help you today?",
    bookTitle: "Book a machine",
    bookHint: "Find available machines near your site.",
    bookButton: "Book a machine",
    registerTitle: "Register your machine",
    registerHint: "Get job requests near you. Registration is free.",
    registerButton: "Register machine",
    languageButton: "Change language",
    customer:
      "Please send us:\n1. Which machine?\n2. What work?\n3. Site location (send a pin or the place name)\n4. Date, time, and for how many hours or days?\n\nWe'll check with machine owners and message you here. You pay the owner directly.",
    customerReceived: "🙏 *Thank you, we got your message*\n\nWe'll check with machine owners and reply here. If you have more details, send them here.",
    owner: "🔑 *Register your machine*\n\n📍 Job requests near you\n💰 Free registration\n⏱️ Takes about 2 minutes\n\nTap the button below to start.",
    ownerRegistered: "✅ *You are already registered*\n\n➕ To add another machine, tap the button below.\n💬 For anything else, write to us here.",
    ownerButton: "Register my machine",
    ownerApproved: "🎉 You're approved!\n\nYour machine registration with Yanthram is complete. We'll message you here when someone needs your machine.\n\nTo add another machine, send: register",
  },
  ml: {
    roleQuestion: "ഞങ്ങൾ എങ്ങനെയാണ് സഹായിക്കേണ്ടത്?",
    bookTitle: "മെഷീൻ ബുക്ക് ചെയ്യൂ",
    bookHint: "സൈറ്റിന് അടുത്ത് ലഭ്യമായ മെഷീനുകൾ കണ്ടെത്താം.",
    bookButton: "ബുക്ക് ചെയ്യൂ",
    registerTitle: "നിങ്ങളുടെ മെഷീൻ രജിസ്റ്റർ ചെയ്യൂ",
    registerHint: "അടുത്തുള്ള ജോലികൾ നേടാം. രജിസ്ട്രേഷൻ സൗജന്യമാണ്.",
    registerButton: "രജിസ്റ്റർ ചെയ്യൂ",
    languageButton: "ഭാഷ മാറ്റുക",
    customer:
      "ഈ വിവരങ്ങൾ അയയ്ക്കൂ:\n1. ഏത് മെഷീൻ?\n2. എന്ത് ജോലി?\n3. സൈറ്റ് എവിടെ? (ലൊക്കേഷൻ പിൻ അല്ലെങ്കിൽ സ്ഥലപ്പേര്)\n4. തീയതി, സമയം, എത്ര മണിക്കൂർ അല്ലെങ്കിൽ ദിവസം?\n\nമെഷീൻ ഉടമകളോട് ചോദിച്ച് ഞങ്ങൾ ഇവിടെ അറിയിക്കാം. പണം നേരിട്ട് ഉടമയ്ക്ക് നൽകിയാൽ മതി.",
    customerReceived: "🙏 *നന്ദി, നിങ്ങളുടെ മെസ്സേജ് കിട്ടി*\n\nമെഷീൻ ഉടമകളോട് ചോദിച്ച് ഞങ്ങൾ ഇവിടെ മറുപടി നൽകാം. കൂടുതൽ വിവരങ്ങൾ ഉണ്ടെങ്കിൽ ഇവിടെ അയയ്ക്കൂ.",
    owner: "🔑 *നിങ്ങളുടെ മെഷീൻ രജിസ്റ്റർ ചെയ്യൂ*\n\n📍 അടുത്തുള്ള ജോലികൾ ലഭിക്കും\n💰 രജിസ്ട്രേഷൻ സൗജന്യം\n⏱️ ഏകദേശം 2 മിനിറ്റ് മതി\n\nതുടങ്ങാൻ താഴെയുള്ള ബട്ടൺ അമർത്തൂ.",
    ownerRegistered: "✅ *നിങ്ങൾ നേരത്തെ രജിസ്റ്റർ ചെയ്തിട്ടുണ്ട്*\n\n➕ മറ്റൊരു മെഷീൻ ചേർക്കാൻ താഴെയുള്ള ബട്ടൺ അമർത്തൂ.\n💬 മറ്റെന്തിനും ഇവിടെ എഴുതൂ.",
    ownerButton: "രജിസ്റ്റർ ചെയ്യൂ",
    ownerApproved: "🎉 നിങ്ങളുടെ രജിസ്ട്രേഷൻ അംഗീകരിച്ചു!\n\nYanthram-ൽ നിങ്ങളുടെ മെഷീൻ രജിസ്ട്രേഷൻ പൂർത്തിയായി. നിങ്ങളുടെ മെഷീൻ ആർക്കെങ്കിലും വേണ്ടിവരുമ്പോൾ ഞങ്ങൾ ഇവിടെ മെസ്സേജ് അയയ്ക്കാം.\n\nമറ്റൊരു മെഷീൻ ചേർക്കാൻ അയയ്ക്കൂ: register",
  },
  hi: {
    roleQuestion: "हम आपकी क्या सहायता कर सकते हैं?",
    bookTitle: "मशीन बुक करें",
    bookHint: "अपनी साइट के पास उपलब्ध मशीनें देखें।",
    bookButton: "मशीन बुक करें",
    registerTitle: "अपनी मशीन रजिस्टर करें",
    registerHint: "अपने पास के काम पाएँ। रजिस्ट्रेशन मुफ़्त है।",
    registerButton: "रजिस्टर करें",
    languageButton: "भाषा बदलें",
    customer:
      "कृपया ये जानकारी भेजें:\n1. कौन सी मशीन?\n2. क्या काम है?\n3. साइट कहाँ है? (लोकेशन पिन या जगह का नाम)\n4. तारीख, समय, और कितने घंटे या दिन?\n\nहम मशीन मालिकों से पूछकर आपको यहीं बताएँगे। पैसे सीधे मालिक को देने हैं।",
    customerReceived: "🙏 *धन्यवाद, आपका मैसेज मिल गया*\n\nहम मशीन मालिकों से पूछकर यहीं जवाब देंगे। और जानकारी हो तो यहीं भेजें।",
    owner: "🔑 *अपनी मशीन रजिस्टर करें*\n\n📍 आपके पास के काम\n💰 रजिस्ट्रेशन मुफ़्त\n⏱️ करीब 2 मिनट लगते हैं\n\nशुरू करने के लिए नीचे का बटन दबाएँ।",
    ownerRegistered: "✅ *आप पहले से रजिस्टर हैं*\n\n➕ एक और मशीन जोड़ने के लिए नीचे का बटन दबाएँ।\n💬 बाकी किसी भी बात के लिए यहीं लिखें।",
    ownerButton: "रजिस्टर करें",
    ownerApproved: "🎉 आपका रजिस्ट्रेशन मंज़ूर हो गया!\n\nYanthram में आपकी मशीन का रजिस्ट्रेशन पूरा हो गया है। जब किसी को आपकी मशीन चाहिए होगी, हम यहीं मैसेज करेंगे।\n\nएक और मशीन जोड़ने के लिए भेजें: register",
  },
  ta: {
    roleQuestion: "நாங்கள் உங்களுக்கு எப்படி உதவலாம்?",
    bookTitle: "மெஷின் புக் செய்யுங்கள்",
    bookHint: "உங்கள் சைட்டுக்கு அருகில் கிடைக்கும் மெஷின்களைப் பாருங்கள்.",
    bookButton: "புக் செய்ய",
    registerTitle: "உங்கள் மெஷினைப் பதிவு செய்யுங்கள்",
    registerHint: "அருகிலுள்ள வேலைகளைப் பெறுங்கள். பதிவு இலவசம்.",
    registerButton: "பதிவு செய்ய",
    languageButton: "மொழி மாற்ற",
    customer:
      "இந்த விவரங்களை அனுப்புங்கள்:\n1. எந்த மெஷின்?\n2. என்ன வேலை?\n3. சைட் எங்கே? (லொகேஷன் பின் அல்லது இடத்தின் பெயர்)\n4. தேதி, நேரம், எத்தனை மணி நேரம் அல்லது நாட்கள்?\n\nமெஷின் உரிமையாளர்களிடம் கேட்டு இங்கேயே தெரிவிக்கிறோம். பணத்தை நேரடியாக உரிமையாளரிடம் கொடுக்கலாம்.",
    customerReceived: "🙏 *நன்றி, உங்கள் மெசேஜ் கிடைத்தது*\n\nமெஷின் உரிமையாளர்களிடம் கேட்டு இங்கேயே பதில் தருகிறோம். மேலும் விவரங்கள் இருந்தால் இங்கே அனுப்புங்கள்.",
    owner: "🔑 *உங்கள் மெஷினைப் பதிவு செய்யுங்கள்*\n\n📍 அருகிலுள்ள வேலைகள்\n💰 பதிவு இலவசம்\n⏱️ சுமார் 2 நிமிடம் போதும்\n\nதொடங்க கீழே உள்ள பட்டனை அழுத்துங்கள்.",
    ownerRegistered: "✅ *நீங்கள் ஏற்கனவே பதிவு செய்துள்ளீர்கள்*\n\n➕ இன்னொரு மெஷின் சேர்க்க கீழே உள்ள பட்டனை அழுத்துங்கள்.\n💬 வேறு எதற்கும் இங்கே எழுதுங்கள்.",
    ownerButton: "பதிவு செய்",
    ownerApproved: "🎉 உங்கள் பதிவு அங்கீகரிக்கப்பட்டது!\n\nYanthram-இல் உங்கள் மெஷின் பதிவு முடிந்தது. யாருக்காவது உங்கள் மெஷின் தேவைப்படும்போது இங்கேயே மெசேஜ் அனுப்புவோம்.\n\nஇன்னொரு மெஷின் சேர்க்க அனுப்புங்கள்: register",
  },
  kn: {
    roleQuestion: "ನಾವು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಬಹುದು?",
    bookTitle: "ಮೆಷಿನ್ ಬುಕ್ ಮಾಡಿ",
    bookHint: "ನಿಮ್ಮ ಸೈಟ್ ಹತ್ತಿರ ಲಭ್ಯವಿರುವ ಮೆಷಿನ್‌ಗಳನ್ನು ನೋಡಿ.",
    bookButton: "ಬುಕ್ ಮಾಡಿ",
    registerTitle: "ನಿಮ್ಮ ಮೆಷಿನ್ ನೋಂದಾಯಿಸಿ",
    registerHint: "ಹತ್ತಿರದ ಕೆಲಸಗಳನ್ನು ಪಡೆಯಿರಿ. ನೋಂದಣಿ ಉಚಿತ.",
    registerButton: "ನೋಂದಾಯಿಸಿ",
    languageButton: "ಭಾಷೆ ಬದಲಿಸಿ",
    customer:
      "ಈ ವಿವರಗಳನ್ನು ಕಳುಹಿಸಿ:\n1. ಯಾವ ಮೆಷಿನ್?\n2. ಏನು ಕೆಲಸ?\n3. ಸೈಟ್ ಎಲ್ಲಿದೆ? (ಲೊಕೇಶನ್ ಪಿನ್ ಅಥವಾ ಸ್ಥಳದ ಹೆಸರು)\n4. ದಿನಾಂಕ, ಸಮಯ, ಎಷ್ಟು ಗಂಟೆ ಅಥವಾ ದಿನ?\n\nಮೆಷಿನ್ ಮಾಲೀಕರನ್ನು ಕೇಳಿ ಇಲ್ಲಿಯೇ ತಿಳಿಸುತ್ತೇವೆ. ಹಣವನ್ನು ನೇರವಾಗಿ ಮಾಲೀಕರಿಗೆ ಕೊಡಿ.",
    customerReceived: "🙏 *ಧನ್ಯವಾದ, ನಿಮ್ಮ ಮೆಸೇಜ್ ಸಿಕ್ಕಿದೆ*\n\nಮೆಷಿನ್ ಮಾಲೀಕರನ್ನು ಕೇಳಿ ಇಲ್ಲಿಯೇ ಉತ್ತರಿಸುತ್ತೇವೆ. ಹೆಚ್ಚಿನ ವಿವರಗಳಿದ್ದರೆ ಇಲ್ಲಿಯೇ ಕಳುಹಿಸಿ.",
    owner: "🔑 *ನಿಮ್ಮ ಮೆಷಿನ್ ನೋಂದಾಯಿಸಿ*\n\n📍 ಹತ್ತಿರದ ಕೆಲಸಗಳು\n💰 ನೋಂದಣಿ ಉಚಿತ\n⏱️ ಸುಮಾರು 2 ನಿಮಿಷ ಸಾಕು\n\nಪ್ರಾರಂಭಿಸಲು ಕೆಳಗಿನ ಬಟನ್ ಒತ್ತಿ.",
    ownerRegistered: "✅ *ನೀವು ಈಗಾಗಲೇ ನೋಂದಾಯಿಸಿದ್ದೀರಿ*\n\n➕ ಇನ್ನೊಂದು ಮೆಷಿನ್ ಸೇರಿಸಲು ಕೆಳಗಿನ ಬಟನ್ ಒತ್ತಿ.\n💬 ಬೇರೆ ಏನಿದ್ದರೂ ಇಲ್ಲಿಯೇ ಬರೆಯಿರಿ.",
    ownerButton: "ನೋಂದಾಯಿಸಿ",
    ownerApproved: "🎉 ನಿಮ್ಮ ನೋಂದಣಿ ಅನುಮೋದನೆಯಾಗಿದೆ!\n\nYanthram ನಲ್ಲಿ ನಿಮ್ಮ ಮೆಷಿನ್ ನೋಂದಣಿ ಪೂರ್ಣಗೊಂಡಿದೆ. ಯಾರಿಗಾದರೂ ನಿಮ್ಮ ಮೆಷಿನ್ ಬೇಕಾದಾಗ ಇಲ್ಲಿಯೇ ಮೆಸೇಜ್ ಕಳುಹಿಸುತ್ತೇವೆ.\n\nಇನ್ನೊಂದು ಮೆಷಿನ್ ಸೇರಿಸಲು ಕಳುಹಿಸಿ: register",
  },
};

/** What someone typed → the language they named, if that is all they typed. */
const languageNames: Record<string, Lang> = {
  malayalam: "ml", "മലയാളം": "ml", english: "en", tamil: "ta", thamil: "ta", "தமிழ்": "ta", hindi: "hi", "हिन्दी": "hi", "हिंदी": "hi", kannada: "kn", "ಕನ್ನಡ": "kn",
};
export const namedLanguage = (t: string): Lang | null => (Object.hasOwn(languageNames, t) ? languageNames[t] : null);

const languageWords = new Set(["language", "change language", "ഭാഷ", "भाषा", "மொழி", "ಭಾಷೆ"]);
export const asksForLanguage = (t: string) => languageWords.has(t);

const greetings = new Set([
  "hi", "hii", "hiii", "hello", "helo", "hey", "hai", "menu", "start over", "namaste", "namaskaram", "vanakkam", "namaskara",
  "ഹായ്", "ഹലോ", "നമസ്കാരം", "नमस्ते", "हाय", "हेलो", "हैलो", "வணக்கம்", "ஹாய்", "ஹலோ", "ನಮಸ್ಕಾರ", "ಹಾಯ್", "ಹಲೋ",
]);
/** A bare greeting gets the menu even while a person is chatting with them. */
export const isGreeting = (t: string) => greetings.has(t.replace(/[\s!.,?🙏👋]+$/u, ""));

const ownerWords = ["register", "രജിസ്റ്റർ", "रजिस्टर", "பதிவு", "ನೋಂದ", "i own"];
const customerWords = ["i need a", "i need another", "വേണം", "ആവശ്യമുണ്ട്", "चाहिए", "வேண்டும்", "ಬೇಕು"];
/** For someone whose role is not known yet. Short messages only, so a long enquiry is not judged by one word. */
export function intendedRole(t: string): Role | null {
  if (!t || t.length > 120) return null;
  if (ownerWords.some((w) => t.includes(w))) return "owner";
  if (t === "machine" || customerWords.some((w) => t.includes(w))) return "customer";
  return null;
}

/** For someone whose role is known: only the menu words and the website's own button texts, so normal chat changes nothing. */
const ownerTexts = ["register", "register my machine", "എന്റെ മെഷീൻ രജിസ്റ്റർ ചെയ്യണം", "मेरी मशीन रजिस्टर करनी है"];
const customerTexts = ["machine", "i need a machine", "എനിക്ക് ഒരു മെഷീൻ വേണം", "मुझे मशीन चाहिए"];
export const switchesRole = (t: string): Role | null => (ownerTexts.includes(t) ? "owner" : customerTexts.includes(t) ? "customer" : null);

/** The website's "delete my data" link: for a person to handle, never answered with a menu. */
export const asksForDeletion = (t: string) => t.includes("delete my data");

const tooLong = [
    ...languageMenu.rows.map((r) => [r.title, 20] as const),
  ...Object.values(chat).flatMap((c) => [`🚜 ${c.bookButton}`, `🔑 ${c.registerButton}`, `🌐 ${c.languageButton}`, c.ownerButton].map((s) => [s, 20] as const)),
].filter(([s, max]) => s.length > max);
if (tooLong.length) throw new Error(`Longer than WhatsApp allows: ${tooLong.map(([s]) => s).join(", ")}`);
