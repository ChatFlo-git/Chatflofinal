import type { Lang } from "./owner-form";

// Asking an owner whether a machine is free, and what both sides are told.
// {machine}, {date} and {km} are filled in. Buttons: 20 characters at most (checked when this loads).

interface JobText {
  /** Also the job_request template: change it and Meta must approve it again. */
  ask: string;
  yes: string;
  no: string;
  ownerYes: string;
  ownerNo: string;
  closed: string;
  customerAsked: string;
  customerYes: string;
  customerNo: string;
  customerClosed: string;
  /** The machine_available and machine_not_free templates: after 24 hours only these can be sent. Changing them needs Meta's approval again. */
  availableTemplate: string;
  notFreeTemplate: string;
}

export const jobs: Record<Lang, JobText> = {
  en: {
    ask: "🚜 New job request\n\nMachine: {machine}\nDate: {date}\nDistance from your machine: about {km} km\n\nIs this machine free on that day?",
    yes: "✅ Yes, free",
    no: "❌ No",
    ownerYes: "✅ *Thank you, your machine is kept for this job*\n\n🚜 {machine}\n📅 {date}\n\nWe'll message you the job details here.",
    ownerNo: "👍 *Thank you for telling us*\n\nWe'll message you when there is another job.",
    closed: "ℹ️ *This job is closed or already answered*\n\nIf something has changed, please write to us here.",
    customerAsked: "⏳ *We are asking the owner*\n\n🚜 {machine}\n📅 {date}\n\nWe'll message you the answer here. You can also choose another machine from the list.",
    customerYes: "🎉 *Your machine is available*\n\n🚜 {machine}\n📅 {date}\n\nWe have kept it for you. We'll message you here to finish the booking.",
    customerNo: "❌ *Sorry, this machine is not free*\n\n🚜 {machine}\n📅 {date}",
    customerClosed: "ℹ️ *This request is closed*\n\nTo book again, send: machine",
    availableTemplate: "✅ Your machine is available\n\nMachine: {machine}\nDate: {date}\n\nWe have kept it for you. We'll message you here to finish the booking.",
    notFreeTemplate: "About your machine request\n\nMachine: {machine}\nDate: {date}\n\nSorry, this machine is not free on that day. To see other machines, send: machine",
  },
  ml: {
    ask: "🚜 പുതിയ ജോലി\n\nമെഷീൻ: {machine}\nതീയതി: {date}\nനിങ്ങളുടെ മെഷീനിൽ നിന്ന് ദൂരം: ഏകദേശം {km} കി.മീ.\n\nഈ ദിവസം ഈ മെഷീൻ ഫ്രീ ആണോ?",
    yes: "✅ അതെ, ഫ്രീ ആണ്",
    no: "❌ അല്ല",
    ownerYes: "✅ *നന്ദി, നിങ്ങളുടെ മെഷീൻ മാറ്റിവെച്ചു*\n\n🚜 {machine}\n📅 {date}\n\nജോലിയുടെ വിവരങ്ങൾ ഞങ്ങൾ ഇവിടെ അയയ്ക്കാം.",
    ownerNo: "👍 *അറിയിച്ചതിന് നന്ദി*\n\nഅടുത്ത ജോലി വരുമ്പോൾ ഞങ്ങൾ മെസ്സേജ് അയയ്ക്കാം.",
    closed: "ℹ️ *ഈ ജോലി കഴിഞ്ഞു, അല്ലെങ്കിൽ നേരത്തെ മറുപടി നൽകിയതാണ്*\n\nഎന്തെങ്കിലും മാറ്റമുണ്ടെങ്കിൽ ഇവിടെ എഴുതൂ.",
    customerAsked: "⏳ *ഞങ്ങൾ ഉടമയോട് ചോദിക്കുന്നു*\n\n🚜 {machine}\n📅 {date}\n\nമറുപടി ഇവിടെ അറിയിക്കാം. ലിസ്റ്റിൽ നിന്ന് മറ്റൊരു മെഷീനും തിരഞ്ഞെടുക്കാം.",
    customerYes: "🎉 *നിങ്ങൾ ചോദിച്ച മെഷീൻ ലഭ്യമാണ്*\n\n🚜 {machine}\n📅 {date}\n\nനിങ്ങൾക്കായി മാറ്റിവെച്ചിട്ടുണ്ട്. ബുക്കിംഗ് പൂർത്തിയാക്കാൻ ഞങ്ങൾ ഇവിടെ മെസ്സേജ് അയയ്ക്കാം.",
    customerNo: "❌ *ക്ഷമിക്കണം, ഈ മെഷീൻ ഫ്രീ അല്ല*\n\n🚜 {machine}\n📅 {date}",
    customerClosed: "ℹ️ *ഈ ബുക്കിംഗ് അവസാനിച്ചു*\n\nവീണ്ടും ബുക്ക് ചെയ്യാൻ അയയ്ക്കൂ: machine",
    availableTemplate: "✅ നിങ്ങൾ ചോദിച്ച മെഷീൻ ലഭ്യമാണ്\n\nമെഷീൻ: {machine}\nതീയതി: {date}\n\nനിങ്ങൾക്കായി മാറ്റിവെച്ചിട്ടുണ്ട്. ബുക്കിംഗ് പൂർത്തിയാക്കാൻ ഞങ്ങൾ ഇവിടെ മെസ്സേജ് അയയ്ക്കാം.",
    notFreeTemplate: "നിങ്ങളുടെ മെഷീൻ ബുക്കിംഗിനെക്കുറിച്ച്\n\nമെഷീൻ: {machine}\nതീയതി: {date}\n\nക്ഷമിക്കണം, ആ ദിവസം ഈ മെഷീൻ ഫ്രീ അല്ല. മറ്റ് മെഷീനുകൾ കാണാൻ അയയ്ക്കൂ: machine",
  },
  hi: {
    ask: "🚜 नया काम\n\nमशीन: {machine}\nतारीख: {date}\nआपकी मशीन से दूरी: करीब {km} किमी\n\nक्या उस दिन यह मशीन फ्री है?",
    yes: "✅ हाँ, फ्री है",
    no: "❌ नहीं",
    ownerYes: "✅ *धन्यवाद, आपकी मशीन रख ली गई है*\n\n🚜 {machine}\n📅 {date}\n\nकाम की जानकारी हम यहीं भेजेंगे।",
    ownerNo: "👍 *बताने के लिए धन्यवाद*\n\nअगला काम आने पर हम मैसेज करेंगे।",
    closed: "ℹ️ *यह काम बंद हो गया है या इसका जवाब दिया जा चुका है*\n\nकुछ बदला हो तो यहीं लिखें।",
    customerAsked: "⏳ *हम मालिक से पूछ रहे हैं*\n\n🚜 {machine}\n📅 {date}\n\nजवाब यहीं बताएँगे। आप लिस्ट से दूसरी मशीन भी चुन सकते हैं।",
    customerYes: "🎉 *आपकी मशीन उपलब्ध है*\n\n🚜 {machine}\n📅 {date}\n\nयह आपके लिए रख ली गई है। बुकिंग पूरी करने के लिए हम यहीं मैसेज करेंगे।",
    customerNo: "❌ *माफ़ कीजिए, यह मशीन फ्री नहीं है*\n\n🚜 {machine}\n📅 {date}",
    customerClosed: "ℹ️ *यह रिक्वेस्ट बंद हो गई है*\n\nफिर से बुक करने के लिए भेजें: machine",
    availableTemplate: "✅ आपकी मशीन उपलब्ध है\n\nमशीन: {machine}\nतारीख: {date}\n\nयह आपके लिए रख ली गई है। बुकिंग पूरी करने के लिए हम यहीं मैसेज करेंगे।",
    notFreeTemplate: "आपकी मशीन रिक्वेस्ट के बारे में\n\nमशीन: {machine}\nतारीख: {date}\n\nमाफ़ कीजिए, उस दिन यह मशीन फ्री नहीं है। दूसरी मशीनें देखने के लिए भेजें: machine",
  },
  ta: {
    ask: "🚜 புதிய வேலை\n\nமெஷின்: {machine}\nதேதி: {date}\nஉங்கள் மெஷினிலிருந்து தூரம்: சுமார் {km} கி.மீ.\n\nஅந்த நாளில் இந்த மெஷின் ஃப்ரீயா?",
    yes: "✅ ஆம், ஃப்ரீ",
    no: "❌ இல்லை",
    ownerYes: "✅ *நன்றி, உங்கள் மெஷின் ஒதுக்கப்பட்டது*\n\n🚜 {machine}\n📅 {date}\n\nவேலை விவரங்களை இங்கேயே அனுப்புவோம்.",
    ownerNo: "👍 *தெரிவித்ததற்கு நன்றி*\n\nஅடுத்த வேலை வரும்போது மெசேஜ் அனுப்புவோம்.",
    closed: "ℹ️ *இந்த வேலை முடிந்துவிட்டது அல்லது ஏற்கனவே பதில் அளிக்கப்பட்டது*\n\nஏதாவது மாறியிருந்தால் இங்கே எழுதுங்கள்.",
    customerAsked: "⏳ *உரிமையாளரிடம் கேட்கிறோம்*\n\n🚜 {machine}\n📅 {date}\n\nபதிலை இங்கேயே தெரிவிக்கிறோம். பட்டியலில் வேறு மெஷினையும் தேர்ந்தெடுக்கலாம்.",
    customerYes: "🎉 *நீங்கள் கேட்ட மெஷின் கிடைக்கிறது*\n\n🚜 {machine}\n📅 {date}\n\nஉங்களுக்காக ஒதுக்கியுள்ளோம். புக்கிங்கை முடிக்க இங்கேயே மெசேஜ் அனுப்புவோம்.",
    customerNo: "❌ *மன்னிக்கவும், இந்த மெஷின் ஃப்ரீ இல்லை*\n\n🚜 {machine}\n📅 {date}",
    customerClosed: "ℹ️ *இந்தக் கோரிக்கை முடிந்துவிட்டது*\n\nமீண்டும் புக் செய்ய அனுப்புங்கள்: machine",
    availableTemplate: "✅ நீங்கள் கேட்ட மெஷின் கிடைக்கிறது\n\nமெஷின்: {machine}\nதேதி: {date}\n\nஉங்களுக்காக ஒதுக்கியுள்ளோம். புக்கிங்கை முடிக்க இங்கேயே மெசேஜ் அனுப்புவோம்.",
    notFreeTemplate: "உங்கள் மெஷின் கோரிக்கை பற்றி\n\nமெஷின்: {machine}\nதேதி: {date}\n\nமன்னிக்கவும், அந்த நாளில் இந்த மெஷின் ஃப்ரீ இல்லை. மற்ற மெஷின்களைப் பார்க்க அனுப்புங்கள்: machine",
  },
  kn: {
    ask: "🚜 ಹೊಸ ಕೆಲಸ\n\nಮೆಷಿನ್: {machine}\nದಿನಾಂಕ: {date}\nನಿಮ್ಮ ಮೆಷಿನ್‌ನಿಂದ ದೂರ: ಸುಮಾರು {km} ಕಿ.ಮೀ.\n\nಆ ದಿನ ಈ ಮೆಷಿನ್ ಫ್ರೀ ಇದೆಯೇ?",
    yes: "✅ ಹೌದು, ಫ್ರೀ ಇದೆ",
    no: "❌ ಇಲ್ಲ",
    ownerYes: "✅ *ಧನ್ಯವಾದ, ನಿಮ್ಮ ಮೆಷಿನ್ ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ*\n\n🚜 {machine}\n📅 {date}\n\nಕೆಲಸದ ವಿವರಗಳನ್ನು ಇಲ್ಲಿಯೇ ಕಳುಹಿಸುತ್ತೇವೆ.",
    ownerNo: "👍 *ತಿಳಿಸಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ*\n\nಮುಂದಿನ ಕೆಲಸ ಬಂದಾಗ ಮೆಸೇಜ್ ಕಳುಹಿಸುತ್ತೇವೆ.",
    closed: "ℹ️ *ಈ ಕೆಲಸ ಮುಗಿದಿದೆ ಅಥವಾ ಈಗಾಗಲೇ ಉತ್ತರಿಸಲಾಗಿದೆ*\n\nಏನಾದರೂ ಬದಲಾಗಿದ್ದರೆ ಇಲ್ಲಿಯೇ ಬರೆಯಿರಿ.",
    customerAsked: "⏳ *ಮಾಲೀಕರನ್ನು ಕೇಳುತ್ತಿದ್ದೇವೆ*\n\n🚜 {machine}\n📅 {date}\n\nಉತ್ತರವನ್ನು ಇಲ್ಲಿಯೇ ತಿಳಿಸುತ್ತೇವೆ. ಪಟ್ಟಿಯಿಂದ ಬೇರೆ ಮೆಷಿನ್ ಕೂಡ ಆಯ್ಕೆ ಮಾಡಬಹುದು.",
    customerYes: "🎉 *ನೀವು ಕೇಳಿದ ಮೆಷಿನ್ ಲಭ್ಯವಿದೆ*\n\n🚜 {machine}\n📅 {date}\n\nನಿಮಗಾಗಿ ಕಾಯ್ದಿರಿಸಿದ್ದೇವೆ. ಬುಕಿಂಗ್ ಮುಗಿಸಲು ಇಲ್ಲಿಯೇ ಮೆಸೇಜ್ ಕಳುಹಿಸುತ್ತೇವೆ.",
    customerNo: "❌ *ಕ್ಷಮಿಸಿ, ಈ ಮೆಷಿನ್ ಫ್ರೀ ಇಲ್ಲ*\n\n🚜 {machine}\n📅 {date}",
    customerClosed: "ℹ️ *ಈ ವಿನಂತಿ ಮುಗಿದಿದೆ*\n\nಮತ್ತೆ ಬುಕ್ ಮಾಡಲು ಕಳುಹಿಸಿ: machine",
    availableTemplate: "✅ ನೀವು ಕೇಳಿದ ಮೆಷಿನ್ ಲಭ್ಯವಿದೆ\n\nಮೆಷಿನ್: {machine}\nದಿನಾಂಕ: {date}\n\nನಿಮಗಾಗಿ ಕಾಯ್ದಿರಿಸಿದ್ದೇವೆ. ಬುಕಿಂಗ್ ಮುಗಿಸಲು ಇಲ್ಲಿಯೇ ಮೆಸೇಜ್ ಕಳುಹಿಸುತ್ತೇವೆ.",
    notFreeTemplate: "ನಿಮ್ಮ ಮೆಷಿನ್ ವಿನಂತಿಯ ಬಗ್ಗೆ\n\nಮೆಷಿನ್: {machine}\nದಿನಾಂಕ: {date}\n\nಕ್ಷಮಿಸಿ, ಆ ದಿನ ಈ ಮೆಷಿನ್ ಫ್ರೀ ಇಲ್ಲ. ಬೇರೆ ಮೆಷಿನ್ ನೋಡಲು ಕಳುಹಿಸಿ: machine",
  },
};

export const fillJob = (text: string, v: { machine: string; date: string; km?: string }) =>
  text.replace("{machine}", () => v.machine).replace("{date}", () => v.date).replace("{km}", () => v.km ?? "");

const tooLong = Object.values(jobs).flatMap((t) => [t.yes, t.no]).filter((s) => s.length > 20);
if (tooLong.length) throw new Error(`Longer than WhatsApp allows: ${tooLong.join(", ")}`);
