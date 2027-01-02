import type { Lang } from "./owner-form";

// What we ask a machine owner on WhatsApp after the web form.
// Button titles: 20 characters at most (checked when this loads).

interface SetupText {
  /** {machine} is the one asked about, {other} the last one with a place. */
  whereOne: string;
  whereOthers: string;
  samePlace: string;
  otherPlace: string;
  /** After "Change location". */
  located: string;
  /** After the last location: an owner still to be checked in /admin (gets no jobs until approved), and an approved one. */
  registered: string;
  added: string;
}

export const setup: Record<Lang, SetupText> = {
  en: {
    whereOne: "📍 *Where is your {machine} kept?*\n\nWe need the location of your machine to send you jobs near you. Customers see only how far away it is, not the exact place.\n\nTap the button below and send its location. If you are somewhere else now, pick the place on the map.",
    whereOthers: "📍 *Where is your {machine} kept?*\n\nWe need the location of your machine to send you jobs near you.\n\nIs it at the same place as your {other}?",
    samePlace: "Same place",
    otherPlace: "Different place",
    located: "✅ *Thank you, location saved*\n\nWe'll message you here.",
    registered: "✅ *Thank you, your registration is complete!*\n\nWe will check your details and message you here once you are approved. After that, you will get a job notification here when there is a job near your machine.",
    added: "✅ *Thank you, your machine is added!*\n\nYou will get a job notification here when there is a job near your machine.",
  },
  ml: {
    whereOne: "📍 *നിങ്ങളുടെ {machine} എവിടെയാണ് ഉള്ളത്?*\n\nനിങ്ങളുടെ അടുത്തുള്ള ജോലികൾ അറിയിക്കാൻ മെഷീന്റെ ലൊക്കേഷൻ ആവശ്യമാണ്. കസ്റ്റമർക്ക് ദൂരം മാത്രമേ കാണൂ, കൃത്യമായ സ്ഥലം കാണില്ല.\n\nതാഴെയുള്ള ബട്ടൺ അമർത്തി അതിന്റെ ലൊക്കേഷൻ അയയ്ക്കൂ. നിങ്ങൾ ഇപ്പോൾ മറ്റൊരിടത്താണെങ്കിൽ, മാപ്പിൽ ആ സ്ഥലം തിരഞ്ഞെടുക്കൂ.",
    whereOthers: "📍 *നിങ്ങളുടെ {machine} എവിടെയാണ് ഉള്ളത്?*\n\nനിങ്ങളുടെ അടുത്തുള്ള ജോലികൾ അറിയിക്കാൻ മെഷീന്റെ ലൊക്കേഷൻ ആവശ്യമാണ്.\n\n{other} ഉള്ള അതേ സ്ഥലത്താണോ?",
    samePlace: "അതേ സ്ഥലം",
    otherPlace: "മറ്റൊരു സ്ഥലം",
    located: "✅ *നന്ദി, ലൊക്കേഷൻ കിട്ടി*\n\nഞങ്ങൾ ഇവിടെ മെസ്സേജ് അയയ്ക്കാം.",
    registered: "✅ *നന്ദി, നിങ്ങളുടെ രജിസ്ട്രേഷൻ പൂർത്തിയായി!*\n\nഞങ്ങൾ വിവരങ്ങൾ പരിശോധിച്ച് അംഗീകരിച്ചാൽ ഇവിടെ അറിയിക്കാം. അതിനുശേഷം, നിങ്ങളുടെ മെഷീന്റെ അടുത്ത് ജോലി വരുമ്പോൾ ഇവിടെ അറിയിപ്പ് ലഭിക്കും.",
    added: "✅ *നന്ദി, നിങ്ങളുടെ മെഷീൻ ചേർത്തു!*\n\nനിങ്ങളുടെ മെഷീന്റെ അടുത്ത് ജോലി വരുമ്പോൾ ഇവിടെ അറിയിപ്പ് ലഭിക്കും.",
  },
  hi: {
    whereOne: "📍 *आपकी {machine} कहाँ रहती है?*\n\nआपके पास के काम भेजने के लिए हमें आपकी मशीन की लोकेशन चाहिए। ग्राहक को सिर्फ़ दूरी दिखती है, सही जगह नहीं।\n\nनीचे का बटन दबाकर उसकी लोकेशन भेजें। अगर आप अभी कहीं और हैं, तो मैप पर वह जगह चुनें।",
    whereOthers: "📍 *आपकी {machine} कहाँ रहती है?*\n\nआपके पास के काम भेजने के लिए हमें आपकी मशीन की लोकेशन चाहिए।\n\nक्या यह उसी जगह है जहाँ आपकी {other} है?",
    samePlace: "वही जगह",
    otherPlace: "दूसरी जगह",
    located: "✅ *धन्यवाद, लोकेशन मिल गई*\n\nहम आपको यहीं मैसेज करेंगे।",
    registered: "✅ *धन्यवाद, आपका रजिस्ट्रेशन पूरा हो गया!*\n\nहम आपकी जानकारी जाँचेंगे और मंज़ूरी मिलने पर यहीं मैसेज करेंगे। उसके बाद, जब आपकी मशीन के पास कोई काम होगा, आपको यहीं सूचना मिलेगी।",
    added: "✅ *धन्यवाद, आपकी मशीन जुड़ गई!*\n\nजब आपकी मशीन के पास कोई काम होगा, आपको यहीं सूचना मिलेगी।",
  },
  ta: {
    whereOne: "📍 *உங்கள் {machine} எங்கே உள்ளது?*\n\nஉங்கள் அருகிலுள்ள வேலைகளை அனுப்ப, உங்கள் மெஷினின் லொகேஷன் தேவை. வாடிக்கையாளருக்குத் தூரம் மட்டுமே தெரியும், சரியான இடம் தெரியாது.\n\nகீழே உள்ள பட்டனை அழுத்தி அதன் லொகேஷனை அனுப்புங்கள். நீங்கள் இப்போது வேறு இடத்தில் இருந்தால், மேப்பில் அந்த இடத்தைத் தேர்ந்தெடுங்கள்.",
    whereOthers: "📍 *உங்கள் {machine} எங்கே உள்ளது?*\n\nஉங்கள் அருகிலுள்ள வேலைகளை அனுப்ப, உங்கள் மெஷினின் லொகேஷன் தேவை.\n\nஉங்கள் {other} இருக்கும் அதே இடத்தில் உள்ளதா?",
    samePlace: "அதே இடம்",
    otherPlace: "வேறு இடம்",
    located: "✅ *நன்றி, லொகேஷன் கிடைத்தது*\n\nநாங்கள் இங்கேயே மெசேஜ் அனுப்புவோம்.",
    registered: "✅ *நன்றி, உங்கள் பதிவு முடிந்தது!*\n\nஉங்கள் விவரங்களைச் சரிபார்த்து, அங்கீகரித்ததும் இங்கேயே தெரிவிப்போம். அதன் பிறகு, உங்கள் மெஷின் அருகில் வேலை வரும்போது இங்கேயே அறிவிப்பு வரும்.",
    added: "✅ *நன்றி, உங்கள் மெஷின் சேர்க்கப்பட்டது!*\n\nஉங்கள் மெஷின் அருகில் வேலை வரும்போது இங்கேயே அறிவிப்பு வரும்.",
  },
  kn: {
    whereOne: "📍 *ನಿಮ್ಮ {machine} ಎಲ್ಲಿದೆ?*\n\nನಿಮ್ಮ ಹತ್ತಿರದ ಕೆಲಸಗಳನ್ನು ಕಳುಹಿಸಲು ನಿಮ್ಮ ಮೆಷಿನ್‌ನ ಲೊಕೇಶನ್ ಬೇಕು. ಗ್ರಾಹಕರಿಗೆ ದೂರ ಮಾತ್ರ ಕಾಣುತ್ತದೆ, ನಿಖರ ಸ್ಥಳ ಕಾಣುವುದಿಲ್ಲ.\n\nಕೆಳಗಿನ ಬಟನ್ ಒತ್ತಿ ಅದರ ಲೊಕೇಶನ್ ಕಳುಹಿಸಿ. ನೀವು ಈಗ ಬೇರೆ ಕಡೆ ಇದ್ದರೆ, ಮ್ಯಾಪ್‌ನಲ್ಲಿ ಆ ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
    whereOthers: "📍 *ನಿಮ್ಮ {machine} ಎಲ್ಲಿದೆ?*\n\nನಿಮ್ಮ ಹತ್ತಿರದ ಕೆಲಸಗಳನ್ನು ಕಳುಹಿಸಲು ನಿಮ್ಮ ಮೆಷಿನ್‌ನ ಲೊಕೇಶನ್ ಬೇಕು.\n\nನಿಮ್ಮ {other} ಇರುವ ಸ್ಥಳದಲ್ಲೇ ಇದೆಯೇ?",
    samePlace: "ಅದೇ ಸ್ಥಳ",
    otherPlace: "ಬೇರೆ ಸ್ಥಳ",
    located: "✅ *ಧನ್ಯವಾದ, ಲೊಕೇಶನ್ ಸಿಕ್ಕಿದೆ*\n\nನಾವು ಇಲ್ಲಿಯೇ ಮೆಸೇಜ್ ಕಳುಹಿಸುತ್ತೇವೆ.",
    registered: "✅ *ಧನ್ಯವಾದ, ನಿಮ್ಮ ನೋಂದಣಿ ಪೂರ್ಣಗೊಂಡಿದೆ!*\n\nನಿಮ್ಮ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ, ಅನುಮೋದಿಸಿದ ನಂತರ ಇಲ್ಲಿಯೇ ತಿಳಿಸುತ್ತೇವೆ. ಆ ನಂತರ, ನಿಮ್ಮ ಮೆಷಿನ್ ಹತ್ತಿರ ಕೆಲಸ ಬಂದಾಗ ಇಲ್ಲಿಯೇ ಸೂಚನೆ ಸಿಗುತ್ತದೆ.",
    added: "✅ *ಧನ್ಯವಾದ, ನಿಮ್ಮ ಮೆಷಿನ್ ಸೇರಿಸಲಾಗಿದೆ!*\n\nನಿಮ್ಮ ಮೆಷಿನ್ ಹತ್ತಿರ ಕೆಲಸ ಬಂದಾಗ ಇಲ್ಲಿಯೇ ಸೂಚನೆ ಸಿಗುತ್ತದೆ.",
  },
};

const tooLong = Object.values(setup).flatMap((t) => [t.samePlace, t.otherPlace]).filter((s) => s.length > 20);
if (tooLong.length) throw new Error(`Longer than WhatsApp allows: ${tooLong.join(", ")}`);
