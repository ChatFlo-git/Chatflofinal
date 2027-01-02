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
}

export const setup: Record<Lang, SetupText> = {
  en: {
    whereOne: "📍 *Where is this machine kept?*\n\n{machines}\n\nTap the button below and send the location. If you are somewhere else now, pick the place on the map.",
    whereOthers: "📍 *Where is your other machine kept?*\n\n{machines}\n\nIs it at the place you just sent?",
    samePlace: "Same place",
    otherPlace: "Different place",
    located: "✅ *Thank you, location saved*\n\nWe'll message you here.",
  },
  ml: {
    whereOne: "📍 *ഈ മെഷീൻ എവിടെയാണ് ഉള്ളത്?*\n\n{machines}\n\nതാഴെയുള്ള ബട്ടൺ അമർത്തി ലൊക്കേഷൻ അയയ്ക്കൂ. നിങ്ങൾ ഇപ്പോൾ മറ്റൊരിടത്താണെങ്കിൽ, മാപ്പിൽ ആ സ്ഥലം തിരഞ്ഞെടുക്കൂ.",
    whereOthers: "📍 *നിങ്ങളുടെ മറ്റേ മെഷീൻ എവിടെയാണ്?*\n\n{machines}\n\nഇപ്പോൾ അയച്ച സ്ഥലത്ത് തന്നെയാണോ?",
    samePlace: "അതേ സ്ഥലം",
    otherPlace: "മറ്റൊരു സ്ഥലം",
    located: "✅ *നന്ദി, ലൊക്കേഷൻ കിട്ടി*\n\nഞങ്ങൾ ഇവിടെ മെസ്സേജ് അയയ്ക്കാം.",
  },
  hi: {
    whereOne: "📍 *यह मशीन कहाँ रहती है?*\n\n{machines}\n\nनीचे का बटन दबाकर लोकेशन भेजें। अगर आप अभी कहीं और हैं, तो मैप पर वह जगह चुनें।",
    whereOthers: "📍 *आपकी दूसरी मशीन कहाँ रहती है?*\n\n{machines}\n\nक्या वह अभी भेजी गई जगह पर ही है?",
    samePlace: "वही जगह",
    otherPlace: "दूसरी जगह",
    located: "✅ *धन्यवाद, लोकेशन मिल गई*\n\nहम आपको यहीं मैसेज करेंगे।",
  },
  ta: {
    whereOne: "📍 *இந்த மெஷின் எங்கே உள்ளது?*\n\n{machines}\n\nகீழே உள்ள பட்டனை அழுத்தி லொகேஷனை அனுப்புங்கள். நீங்கள் இப்போது வேறு இடத்தில் இருந்தால், மேப்பில் அந்த இடத்தைத் தேர்ந்தெடுங்கள்.",
    whereOthers: "📍 *உங்கள் மற்ற மெஷின் எங்கே உள்ளது?*\n\n{machines}\n\nஇப்போது அனுப்பிய இடத்திலேயே உள்ளதா?",
    samePlace: "அதே இடம்",
    otherPlace: "வேறு இடம்",
    located: "✅ *நன்றி, லொகேஷன் கிடைத்தது*\n\nநாங்கள் இங்கேயே மெசேஜ் அனுப்புவோம்.",
  },
  kn: {
    whereOne: "📍 *ಈ ಮೆಷಿನ್ ಎಲ್ಲಿದೆ?*\n\n{machines}\n\nಕೆಳಗಿನ ಬಟನ್ ಒತ್ತಿ ಲೊಕೇಶನ್ ಕಳುಹಿಸಿ. ನೀವು ಈಗ ಬೇರೆ ಕಡೆ ಇದ್ದರೆ, ಮ್ಯಾಪ್‌ನಲ್ಲಿ ಆ ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
    whereOthers: "📍 *ನಿಮ್ಮ ಇನ್ನೊಂದು ಮೆಷಿನ್ ಎಲ್ಲಿದೆ?*\n\n{machines}\n\nಈಗ ಕಳುಹಿಸಿದ ಸ್ಥಳದಲ್ಲೇ ಇದೆಯೇ?",
    samePlace: "ಅದೇ ಸ್ಥಳ",
    otherPlace: "ಬೇರೆ ಸ್ಥಳ",
    located: "✅ *ಧನ್ಯವಾದ, ಲೊಕೇಶನ್ ಸಿಕ್ಕಿದೆ*\n\nನಾವು ಇಲ್ಲಿಯೇ ಮೆಸೇಜ್ ಕಳುಹಿಸುತ್ತೇವೆ.",
  },
};

const tooLong = Object.values(setup).flatMap((t) => [t.samePlace, t.otherPlace]).filter((s) => s.length > 20);
if (tooLong.length) throw new Error(`Longer than WhatsApp allows: ${tooLong.join(", ")}`);
