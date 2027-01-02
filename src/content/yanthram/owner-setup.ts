import type { Lang } from "./owner-form";

// What we ask a machine owner on WhatsApp after the web form.
// Button titles: 20 characters at most (checked when this loads).

interface SetupText {
  /** {machines} becomes a list, one machine per line. */
  whereOne: string;
  whereOthers: string;
  samePlace: string;
  otherPlace: string;
  located: string;
  /** The list where an owner switches machines between free and busy. */
  mine: string;
  mineButton: string;
  free: string;
  busy: string;
  add: string;
  until: string;
  untilButton: string;
  days: string;
  noEnd: string;
  busyUntil: string;
  booked: string;
}

export const setup: Record<Lang, SetupText> = {
  en: {
    whereOne: "📍 *Where is this machine kept?*\n\n{machines}\n\nTap the button below and send the location. If you are somewhere else now, pick the place on the map.",
    whereOthers: "📍 *Where is your other machine kept?*\n\n{machines}\n\nIs it at the place you just sent?",
    samePlace: "Same place",
    otherPlace: "Different place",
    located: "✅ *Thank you, location saved*\n\nWe'll message you here.",
    mine: "🚜 *Your machines*\n\nTap one to change it between free and busy. Customers see only free machines.",
    mineButton: "My machines",
    free: "✅ Free. Tap to mark busy",
    busy: "⛔ Busy. Tap to mark free",
    add: "➕ Add a machine",
    until: "⛔ *Until when is it busy?*\n\n🚜 {machine}",
    untilButton: "Busy until",
    days: "{n} days",
    noEnd: "Until I change it",
    busyUntil: "Busy until {date}",
    booked: "Booked: {date}",
  },
  ml: {
    whereOne: "📍 *ഈ മെഷീൻ എവിടെയാണ് ഉള്ളത്?*\n\n{machines}\n\nതാഴെയുള്ള ബട്ടൺ അമർത്തി ലൊക്കേഷൻ അയയ്ക്കൂ. നിങ്ങൾ ഇപ്പോൾ മറ്റൊരിടത്താണെങ്കിൽ, മാപ്പിൽ ആ സ്ഥലം തിരഞ്ഞെടുക്കൂ.",
    whereOthers: "📍 *നിങ്ങളുടെ മറ്റേ മെഷീൻ എവിടെയാണ്?*\n\n{machines}\n\nഇപ്പോൾ അയച്ച സ്ഥലത്ത് തന്നെയാണോ?",
    samePlace: "അതേ സ്ഥലം",
    otherPlace: "മറ്റൊരു സ്ഥലം",
    located: "✅ *നന്ദി, ലൊക്കേഷൻ കിട്ടി*\n\nഞങ്ങൾ ഇവിടെ മെസ്സേജ് അയയ്ക്കാം.",
    mine: "🚜 *നിങ്ങളുടെ മെഷീനുകൾ*\n\nഫ്രീ / ബിസി മാറ്റാൻ മെഷീൻ അമർത്തൂ. ഫ്രീ ആയ മെഷീനുകൾ മാത്രമേ കസ്റ്റമർ കാണൂ.",
    mineButton: "എന്റെ മെഷീനുകൾ",
    free: "✅ ഫ്രീ. ബിസി ആക്കാൻ അമർത്തൂ",
    busy: "⛔ ബിസി. ഫ്രീ ആക്കാൻ അമർത്തൂ",
    add: "➕ മെഷീൻ ചേർക്കുക",
    until: "⛔ *എന്നു വരെ ബിസിയാണ്?*\n\n🚜 {machine}",
    untilButton: "എന്നു വരെ",
    days: "{n} ദിവസം",
    noEnd: "ഞാൻ മാറ്റുന്നത് വരെ",
    busyUntil: "{date} വരെ ബിസി",
    booked: "ബുക്കിംഗ്: {date}",
  },
  hi: {
    whereOne: "📍 *यह मशीन कहाँ रहती है?*\n\n{machines}\n\nनीचे का बटन दबाकर लोकेशन भेजें। अगर आप अभी कहीं और हैं, तो मैप पर वह जगह चुनें।",
    whereOthers: "📍 *आपकी दूसरी मशीन कहाँ रहती है?*\n\n{machines}\n\nक्या वह अभी भेजी गई जगह पर ही है?",
    samePlace: "वही जगह",
    otherPlace: "दूसरी जगह",
    located: "✅ *धन्यवाद, लोकेशन मिल गई*\n\nहम आपको यहीं मैसेज करेंगे।",
    mine: "🚜 *आपकी मशीनें*\n\nफ्री / बिज़ी बदलने के लिए मशीन दबाएँ। ग्राहक को सिर्फ़ फ्री मशीनें दिखती हैं।",
    mineButton: "मेरी मशीनें",
    free: "✅ फ्री। बिज़ी करने के लिए दबाएँ",
    busy: "⛔ बिज़ी। फ्री करने के लिए दबाएँ",
    add: "➕ मशीन जोड़ें",
    until: "⛔ *यह कब तक बिज़ी है?*\n\n🚜 {machine}",
    untilButton: "कब तक",
    days: "{n} दिन",
    noEnd: "जब तक मैं न बदलूँ",
    busyUntil: "{date} तक बिज़ी",
    booked: "बुकिंग: {date}",
  },
  ta: {
    whereOne: "📍 *இந்த மெஷின் எங்கே உள்ளது?*\n\n{machines}\n\nகீழே உள்ள பட்டனை அழுத்தி லொகேஷனை அனுப்புங்கள். நீங்கள் இப்போது வேறு இடத்தில் இருந்தால், மேப்பில் அந்த இடத்தைத் தேர்ந்தெடுங்கள்.",
    whereOthers: "📍 *உங்கள் மற்ற மெஷின் எங்கே உள்ளது?*\n\n{machines}\n\nஇப்போது அனுப்பிய இடத்திலேயே உள்ளதா?",
    samePlace: "அதே இடம்",
    otherPlace: "வேறு இடம்",
    located: "✅ *நன்றி, லொகேஷன் கிடைத்தது*\n\nநாங்கள் இங்கேயே மெசேஜ் அனுப்புவோம்.",
    mine: "🚜 *உங்கள் மெஷின்கள்*\n\nஃப்ரீ / பிஸி மாற்ற மெஷினை அழுத்துங்கள். ஃப்ரீ மெஷின்கள் மட்டுமே வாடிக்கையாளருக்குத் தெரியும்.",
    mineButton: "என் மெஷின்கள்",
    free: "✅ ஃப்ரீ. பிஸி ஆக்க அழுத்துங்கள்",
    busy: "⛔ பிஸி. ஃப்ரீ ஆக்க அழுத்துங்கள்",
    add: "➕ மெஷின் சேர்க்க",
    until: "⛔ *எப்போது வரை பிஸி?*\n\n🚜 {machine}",
    untilButton: "எப்போது வரை",
    days: "{n} நாட்கள்",
    noEnd: "நான் மாற்றும் வரை",
    busyUntil: "{date} வரை பிஸி",
    booked: "புக்கிங்: {date}",
  },
  kn: {
    whereOne: "📍 *ಈ ಮೆಷಿನ್ ಎಲ್ಲಿದೆ?*\n\n{machines}\n\nಕೆಳಗಿನ ಬಟನ್ ಒತ್ತಿ ಲೊಕೇಶನ್ ಕಳುಹಿಸಿ. ನೀವು ಈಗ ಬೇರೆ ಕಡೆ ಇದ್ದರೆ, ಮ್ಯಾಪ್‌ನಲ್ಲಿ ಆ ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
    whereOthers: "📍 *ನಿಮ್ಮ ಇನ್ನೊಂದು ಮೆಷಿನ್ ಎಲ್ಲಿದೆ?*\n\n{machines}\n\nಈಗ ಕಳುಹಿಸಿದ ಸ್ಥಳದಲ್ಲೇ ಇದೆಯೇ?",
    samePlace: "ಅದೇ ಸ್ಥಳ",
    otherPlace: "ಬೇರೆ ಸ್ಥಳ",
    located: "✅ *ಧನ್ಯವಾದ, ಲೊಕೇಶನ್ ಸಿಕ್ಕಿದೆ*\n\nನಾವು ಇಲ್ಲಿಯೇ ಮೆಸೇಜ್ ಕಳುಹಿಸುತ್ತೇವೆ.",
    mine: "🚜 *ನಿಮ್ಮ ಮೆಷಿನ್‌ಗಳು*\n\nಫ್ರೀ / ಬ್ಯುಸಿ ಬದಲಿಸಲು ಮೆಷಿನ್ ಒತ್ತಿ. ಗ್ರಾಹಕರಿಗೆ ಫ್ರೀ ಮೆಷಿನ್‌ಗಳು ಮಾತ್ರ ಕಾಣುತ್ತವೆ.",
    mineButton: "ನನ್ನ ಮೆಷಿನ್‌ಗಳು",
    free: "✅ ಫ್ರೀ. ಬ್ಯುಸಿ ಮಾಡಲು ಒತ್ತಿ",
    busy: "⛔ ಬ್ಯುಸಿ. ಫ್ರೀ ಮಾಡಲು ಒತ್ತಿ",
    add: "➕ ಮೆಷಿನ್ ಸೇರಿಸಿ",
    until: "⛔ *ಯಾವಾಗಿನವರೆಗೆ ಬ್ಯುಸಿ?*\n\n🚜 {machine}",
    untilButton: "ಯಾವಾಗಿನವರೆಗೆ",
    days: "{n} ದಿನ",
    noEnd: "ನಾನು ಬದಲಿಸುವವರೆಗೆ",
    busyUntil: "{date} ವರೆಗೆ ಬ್ಯುಸಿ",
    booked: "ಬುಕಿಂಗ್: {date}",
  },
};

const tooLong = Object.values(setup).flatMap((t) => [t.samePlace, t.otherPlace, t.mineButton, t.add, t.untilButton, t.noEnd]).filter((s) => s.length > 20);
if (tooLong.length) throw new Error(`Longer than WhatsApp allows: ${tooLong.join(", ")}`);
