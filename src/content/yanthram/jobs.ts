import type { Lang } from "./owner-form";

// Asking owners whether a machine is available, and what both sides are told.
// {machine}, {date} and {km} are filled in. Buttons: 20 characters at most (checked when this loads).

interface JobText {
  /** Also the job_offer template: change it and Meta must approve it again. */
  ask: string;
  yes: string;
  no: string;
  ownerYes: string;
  ownerNo: string;
  /** Also the machine_chosen template. */
  ownerChosen: string;
  ownerNotChosen: string;
  closed: string;
  /** {minutes} is filled in. */
  customerWait: string;
  customerYes: string;
  customerClosed: string;
  /** The machines_ready template, for a customer who last wrote more than 24 hours ago. Its button opens the list. */
  readyTemplate: string;
  readyButton: string;
}

export const jobs: Record<Lang, JobText> = {
  en: {
    ask: "🚜 New job request\n\nMachine: {machine}\nDate: {date}\nDistance from your machine: about {km} km\n\nIs this machine available on that day?",
    yes: "✅ Available",
    no: "❌ Not available",
    ownerYes: "👍 *Thank you, we will show your machine to the customer*\n\n🚜 {machine}\n📅 {date}\n\nWe'll message you here if the customer chooses it.",
    ownerNo: "👍 *Thank you for telling us*\n\nWe'll message you when there is another job.",
    closed: "ℹ️ *This job is closed or already answered*\n\nIf something has changed, please write to us here.",
    customerYes: "🎉 *Your machine is available*\n\n🚜 {machine}\n📅 {date}\n\nWe have kept it for you. We'll message you here to finish the booking.",
    customerClosed: "ℹ️ *This request is closed*\n\nTo book again, send: machine",
    ownerChosen: "🎉 The customer chose your machine\n\nMachine: {machine}\nDate: {date}\n\nPlease keep it free. We'll message you the next step here.",
    ownerNotChosen: "ℹ️ *The customer chose another machine this time*\n\n🚜 {machine}\n📅 {date}\n\nYour machine is free for other jobs on that day. We'll message you about the next one.",
    customerWait: "⏳ *We are checking with machine owners near you*\n\n🚜 {machine}\n📅 {date}\n\nWe'll send you the available machines here within about {minutes} minutes.",
    readyTemplate: "✅ Your machine request has an answer\n\nMachine: {machine}\nDate: {date}\n\nA machine is available near your site. Tap the button to see it and choose.",
    readyButton: "See machines",
  },
  ml: {
    ask: "🚜 പുതിയ ജോലി\n\nമെഷീൻ: {machine}\nതീയതി: {date}\nനിങ്ങളുടെ മെഷീനിൽ നിന്ന് ദൂരം: ഏകദേശം {km} കി.മീ.\n\nഈ ദിവസം ഈ മെഷീൻ ലഭ്യമാണോ?",
    yes: "✅ ലഭ്യമാണ്",
    no: "❌ ലഭ്യമല്ല",
    ownerYes: "👍 *നന്ദി, നിങ്ങളുടെ മെഷീൻ ഞങ്ങൾ കസ്റ്റമറെ കാണിക്കാം*\n\n🚜 {machine}\n📅 {date}\n\nകസ്റ്റമർ ഇത് തിരഞ്ഞെടുത്താൽ ഇവിടെ അറിയിക്കാം.",
    ownerNo: "👍 *അറിയിച്ചതിന് നന്ദി*\n\nഅടുത്ത ജോലി വരുമ്പോൾ ഞങ്ങൾ മെസ്സേജ് അയയ്ക്കാം.",
    closed: "ℹ️ *ഈ ജോലി കഴിഞ്ഞു, അല്ലെങ്കിൽ നേരത്തെ മറുപടി നൽകിയതാണ്*\n\nഎന്തെങ്കിലും മാറ്റമുണ്ടെങ്കിൽ ഇവിടെ എഴുതൂ.",
    customerYes: "🎉 *നിങ്ങൾ ചോദിച്ച മെഷീൻ ലഭ്യമാണ്*\n\n🚜 {machine}\n📅 {date}\n\nനിങ്ങൾക്കായി മാറ്റിവെച്ചിട്ടുണ്ട്. ബുക്കിംഗ് പൂർത്തിയാക്കാൻ ഞങ്ങൾ ഇവിടെ മെസ്സേജ് അയയ്ക്കാം.",
    customerClosed: "ℹ️ *ഈ ബുക്കിംഗ് അവസാനിച്ചു*\n\nവീണ്ടും ബുക്ക് ചെയ്യാൻ അയയ്ക്കൂ: machine",
    ownerChosen: "🎉 കസ്റ്റമർ നിങ്ങളുടെ മെഷീൻ തിരഞ്ഞെടുത്തു\n\nമെഷീൻ: {machine}\nതീയതി: {date}\n\nആ ദിവസം മെഷീൻ മറ്റാർക്കും കൊടുക്കരുത്. അടുത്ത കാര്യങ്ങൾ ഞങ്ങൾ ഇവിടെ അറിയിക്കാം.",
    ownerNotChosen: "ℹ️ *ഇത്തവണ കസ്റ്റമർ മറ്റൊരു മെഷീൻ തിരഞ്ഞെടുത്തു*\n\n🚜 {machine}\n📅 {date}\n\nആ ദിവസം നിങ്ങളുടെ മെഷീൻ മറ്റ് ജോലികൾക്ക് നൽകാം. അടുത്ത ജോലി വരുമ്പോൾ അറിയിക്കാം.",
    customerWait: "⏳ *അടുത്തുള്ള മെഷീൻ ഉടമകളോട് ഞങ്ങൾ ചോദിക്കുന്നു*\n\n🚜 {machine}\n📅 {date}\n\nഏകദേശം {minutes} മിനിറ്റിനുള്ളിൽ ലഭ്യമായ മെഷീനുകൾ ഇവിടെ അയയ്ക്കാം.",
    readyTemplate: "✅ നിങ്ങളുടെ മെഷീൻ ബുക്കിംഗിന് മറുപടി വന്നു\n\nമെഷീൻ: {machine}\nതീയതി: {date}\n\nസൈറ്റിന് അടുത്ത് മെഷീൻ ലഭ്യമാണ്. കാണാനും തിരഞ്ഞെടുക്കാനും ബട്ടൺ അമർത്തൂ.",
    readyButton: "മെഷീൻ കാണുക",
  },
  hi: {
    ask: "🚜 नया काम\n\nमशीन: {machine}\nतारीख: {date}\nआपकी मशीन से दूरी: करीब {km} किमी\n\nक्या उस दिन यह मशीन उपलब्ध है?",
    yes: "✅ उपलब्ध है",
    no: "❌ उपलब्ध नहीं",
    ownerYes: "👍 *धन्यवाद, हम आपकी मशीन ग्राहक को दिखाएँगे*\n\n🚜 {machine}\n📅 {date}\n\nग्राहक इसे चुनेगा तो हम यहीं बताएँगे।",
    ownerNo: "👍 *बताने के लिए धन्यवाद*\n\nअगला काम आने पर हम मैसेज करेंगे।",
    closed: "ℹ️ *यह काम बंद हो गया है या इसका जवाब दिया जा चुका है*\n\nकुछ बदला हो तो यहीं लिखें।",
    customerYes: "🎉 *आपकी मशीन उपलब्ध है*\n\n🚜 {machine}\n📅 {date}\n\nयह आपके लिए रख ली गई है। बुकिंग पूरी करने के लिए हम यहीं मैसेज करेंगे।",
    customerClosed: "ℹ️ *यह रिक्वेस्ट बंद हो गई है*\n\nफिर से बुक करने के लिए भेजें: machine",
    ownerChosen: "🎉 ग्राहक ने आपकी मशीन चुनी है\n\nमशीन: {machine}\nतारीख: {date}\n\nकृपया इसे उस दिन खाली रखें। आगे की जानकारी हम यहीं भेजेंगे।",
    ownerNotChosen: "ℹ️ *इस बार ग्राहक ने दूसरी मशीन चुनी*\n\n🚜 {machine}\n📅 {date}\n\nउस दिन आपकी मशीन दूसरे काम के लिए फ्री है। अगला काम आने पर हम बताएँगे।",
    customerWait: "⏳ *हम आपके पास के मशीन मालिकों से पूछ रहे हैं*\n\n🚜 {machine}\n📅 {date}\n\nउपलब्ध मशीनें हम करीब {minutes} मिनट में यहीं भेजेंगे।",
    readyTemplate: "✅ आपकी मशीन रिक्वेस्ट का जवाब आ गया है\n\nमशीन: {machine}\nतारीख: {date}\n\nआपकी साइट के पास मशीन उपलब्ध है। देखने और चुनने के लिए बटन दबाएँ।",
    readyButton: "मशीनें देखें",
  },
  ta: {
    ask: "🚜 புதிய வேலை\n\nமெஷின்: {machine}\nதேதி: {date}\nஉங்கள் மெஷினிலிருந்து தூரம்: சுமார் {km} கி.மீ.\n\nஅந்த நாளில் இந்த மெஷின் கிடைக்குமா?",
    yes: "✅ கிடைக்கும்",
    no: "❌ கிடைக்காது",
    ownerYes: "👍 *நன்றி, உங்கள் மெஷினை வாடிக்கையாளருக்குக் காட்டுவோம்*\n\n🚜 {machine}\n📅 {date}\n\nவாடிக்கையாளர் தேர்ந்தெடுத்தால் இங்கேயே தெரிவிப்போம்.",
    ownerNo: "👍 *தெரிவித்ததற்கு நன்றி*\n\nஅடுத்த வேலை வரும்போது மெசேஜ் அனுப்புவோம்.",
    closed: "ℹ️ *இந்த வேலை முடிந்துவிட்டது அல்லது ஏற்கனவே பதில் அளிக்கப்பட்டது*\n\nஏதாவது மாறியிருந்தால் இங்கே எழுதுங்கள்.",
    customerYes: "🎉 *நீங்கள் கேட்ட மெஷின் கிடைக்கிறது*\n\n🚜 {machine}\n📅 {date}\n\nஉங்களுக்காக ஒதுக்கியுள்ளோம். புக்கிங்கை முடிக்க இங்கேயே மெசேஜ் அனுப்புவோம்.",
    customerClosed: "ℹ️ *இந்தக் கோரிக்கை முடிந்துவிட்டது*\n\nமீண்டும் புக் செய்ய அனுப்புங்கள்: machine",
    ownerChosen: "🎉 வாடிக்கையாளர் உங்கள் மெஷினைத் தேர்ந்தெடுத்தார்\n\nமெஷின்: {machine}\nதேதி: {date}\n\nஅந்த நாளில் மெஷினை வேறு யாருக்கும் கொடுக்க வேண்டாம். அடுத்த விவரங்களை இங்கேயே அனுப்புவோம்.",
    ownerNotChosen: "ℹ️ *இந்த முறை வாடிக்கையாளர் வேறு மெஷினைத் தேர்ந்தெடுத்தார்*\n\n🚜 {machine}\n📅 {date}\n\nஅந்த நாளில் உங்கள் மெஷினை வேறு வேலைக்குக் கொடுக்கலாம். அடுத்த வேலை வரும்போது தெரிவிப்போம்.",
    customerWait: "⏳ *அருகிலுள்ள மெஷின் உரிமையாளர்களிடம் கேட்கிறோம்*\n\n🚜 {machine}\n📅 {date}\n\nகிடைக்கும் மெஷின்களை சுமார் {minutes} நிமிடங்களில் இங்கேயே அனுப்புவோம்.",
    readyTemplate: "✅ உங்கள் மெஷின் கோரிக்கைக்குப் பதில் வந்துள்ளது\n\nமெஷின்: {machine}\nதேதி: {date}\n\nஉங்கள் சைட் அருகில் மெஷின் கிடைக்கிறது. பார்த்துத் தேர்ந்தெடுக்க பட்டனை அழுத்துங்கள்.",
    readyButton: "மெஷின்கள்",
  },
  kn: {
    ask: "🚜 ಹೊಸ ಕೆಲಸ\n\nಮೆಷಿನ್: {machine}\nದಿನಾಂಕ: {date}\nನಿಮ್ಮ ಮೆಷಿನ್‌ನಿಂದ ದೂರ: ಸುಮಾರು {km} ಕಿ.ಮೀ.\n\nಆ ದಿನ ಈ ಮೆಷಿನ್ ಲಭ್ಯವಿದೆಯೇ?",
    yes: "✅ ಲಭ್ಯವಿದೆ",
    no: "❌ ಲಭ್ಯವಿಲ್ಲ",
    ownerYes: "👍 *ಧನ್ಯವಾದ, ನಿಮ್ಮ ಮೆಷಿನ್ ಅನ್ನು ಗ್ರಾಹಕರಿಗೆ ತೋರಿಸುತ್ತೇವೆ*\n\n🚜 {machine}\n📅 {date}\n\nಗ್ರಾಹಕರು ಆಯ್ಕೆ ಮಾಡಿದರೆ ಇಲ್ಲಿಯೇ ತಿಳಿಸುತ್ತೇವೆ.",
    ownerNo: "👍 *ತಿಳಿಸಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ*\n\nಮುಂದಿನ ಕೆಲಸ ಬಂದಾಗ ಮೆಸೇಜ್ ಕಳುಹಿಸುತ್ತೇವೆ.",
    closed: "ℹ️ *ಈ ಕೆಲಸ ಮುಗಿದಿದೆ ಅಥವಾ ಈಗಾಗಲೇ ಉತ್ತರಿಸಲಾಗಿದೆ*\n\nಏನಾದರೂ ಬದಲಾಗಿದ್ದರೆ ಇಲ್ಲಿಯೇ ಬರೆಯಿರಿ.",
    customerYes: "🎉 *ನೀವು ಕೇಳಿದ ಮೆಷಿನ್ ಲಭ್ಯವಿದೆ*\n\n🚜 {machine}\n📅 {date}\n\nನಿಮಗಾಗಿ ಕಾಯ್ದಿರಿಸಿದ್ದೇವೆ. ಬುಕಿಂಗ್ ಮುಗಿಸಲು ಇಲ್ಲಿಯೇ ಮೆಸೇಜ್ ಕಳುಹಿಸುತ್ತೇವೆ.",
    customerClosed: "ℹ️ *ಈ ವಿನಂತಿ ಮುಗಿದಿದೆ*\n\nಮತ್ತೆ ಬುಕ್ ಮಾಡಲು ಕಳುಹಿಸಿ: machine",
    ownerChosen: "🎉 ಗ್ರಾಹಕರು ನಿಮ್ಮ ಮೆಷಿನ್ ಆಯ್ಕೆ ಮಾಡಿದ್ದಾರೆ\n\nಮೆಷಿನ್: {machine}\nದಿನಾಂಕ: {date}\n\nದಯವಿಟ್ಟು ಆ ದಿನ ಮೆಷಿನ್ ಅನ್ನು ಬೇರೆಯವರಿಗೆ ಕೊಡಬೇಡಿ. ಮುಂದಿನ ವಿವರಗಳನ್ನು ಇಲ್ಲಿಯೇ ಕಳುಹಿಸುತ್ತೇವೆ.",
    ownerNotChosen: "ℹ️ *ಈ ಬಾರಿ ಗ್ರಾಹಕರು ಬೇರೆ ಮೆಷಿನ್ ಆಯ್ಕೆ ಮಾಡಿದ್ದಾರೆ*\n\n🚜 {machine}\n📅 {date}\n\nಆ ದಿನ ನಿಮ್ಮ ಮೆಷಿನ್ ಬೇರೆ ಕೆಲಸಕ್ಕೆ ಕೊಡಬಹುದು. ಮುಂದಿನ ಕೆಲಸ ಬಂದಾಗ ತಿಳಿಸುತ್ತೇವೆ.",
    customerWait: "⏳ *ಹತ್ತಿರದ ಮೆಷಿನ್ ಮಾಲೀಕರನ್ನು ಕೇಳುತ್ತಿದ್ದೇವೆ*\n\n🚜 {machine}\n📅 {date}\n\nಲಭ್ಯವಿರುವ ಮೆಷಿನ್‌ಗಳನ್ನು ಸುಮಾರು {minutes} ನಿಮಿಷಗಳಲ್ಲಿ ಇಲ್ಲಿಯೇ ಕಳುಹಿಸುತ್ತೇವೆ.",
    readyTemplate: "✅ ನಿಮ್ಮ ಮೆಷಿನ್ ವಿನಂತಿಗೆ ಉತ್ತರ ಬಂದಿದೆ\n\nಮೆಷಿನ್: {machine}\nದಿನಾಂಕ: {date}\n\nನಿಮ್ಮ ಸೈಟ್ ಹತ್ತಿರ ಮೆಷಿನ್ ಲಭ್ಯವಿದೆ. ನೋಡಿ ಆಯ್ಕೆ ಮಾಡಲು ಬಟನ್ ಒತ್ತಿ.",
    readyButton: "ಮೆಷಿನ್ ನೋಡಿ",
  },
};

export const fillJob = (text: string, v: { machine: string; date: string; km?: string }) =>
  text.replace("{machine}", () => v.machine).replace("{date}", () => v.date).replace("{km}", () => v.km ?? "");

const tooLong = Object.values(jobs).flatMap((t) => [t.yes, t.no, t.readyButton]).filter((s) => s.length > 20);
if (tooLong.length) throw new Error(`Longer than WhatsApp allows: ${tooLong.join(", ")}`);

/** Owners who have not answered by then are on the list to call; after the second the customer gets the machines available so far. */
export const CALL_AFTER_MINUTES = 5;
export const LIST_AFTER_MINUTES = 20;

/** To the founder. Also the owners_to_call template, where {owners} must stay on one line. */
export const ownersToCall = "📞 Owners to call\n\nMachine: {machine}\nDate: {date}\nNot answered yet: {owners}\n\nPlease give them a missed call, or call and enter their answer in /admin.";
