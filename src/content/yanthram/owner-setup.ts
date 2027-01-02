import type { Lang } from "./owner-form";

// What we ask a machine owner on WhatsApp after the web form.
// Button titles: 20 characters at most (checked when this loads).

interface SetupText {
  /** {machine} is the one asked about, {other} the last one with a place. */
  whereOne: string;
  whereOthers: string;
  samePlace: string;
  otherPlace: string;
  located: string;
}

export const setup: Record<Lang, SetupText> = {
  en: {
    whereOne: "📍 *Where is your {machine} kept?*\n\nTap the button below and send its location. If you are somewhere else now, pick the place on the map.",
    whereOthers: "📍 *Where is your {machine} kept?*\n\nIs it at the same place as your {other}?",
    samePlace: "Same place",
    otherPlace: "Different place",
    located: "✅ *Thank you, location saved*\n\nWe'll message you here.",
  },
  ml: {
    whereOne: "📍 *നിങ്ങളുടെ {machine} എവിടെയാണ് ഉള്ളത്?*\n\nതാഴെയുള്ള ബട്ടൺ അമർത്തി അതിന്റെ ലൊക്കേഷൻ അയയ്ക്കൂ. നിങ്ങൾ ഇപ്പോൾ മറ്റൊരിടത്താണെങ്കിൽ, മാപ്പിൽ ആ സ്ഥലം തിരഞ്ഞെടുക്കൂ.",
    whereOthers: "📍 *നിങ്ങളുടെ {machine} എവിടെയാണ് ഉള്ളത്?*\n\n{other} ഉള്ള അതേ സ്ഥലത്താണോ?",
    samePlace: "അതേ സ്ഥലം",
    otherPlace: "മറ്റൊരു സ്ഥലം",
    located: "✅ *നന്ദി, ലൊക്കേഷൻ കിട്ടി*\n\nഞങ്ങൾ ഇവിടെ മെസ്സേജ് അയയ്ക്കാം.",
  },
  hi: {
    whereOne: "📍 *आपकी {machine} कहाँ रहती है?*\n\nनीचे का बटन दबाकर उसकी लोकेशन भेजें। अगर आप अभी कहीं और हैं, तो मैप पर वह जगह चुनें।",
    whereOthers: "📍 *आपकी {machine} कहाँ रहती है?*\n\nक्या यह उसी जगह है जहाँ आपकी {other} है?",
    samePlace: "वही जगह",
    otherPlace: "दूसरी जगह",
    located: "✅ *धन्यवाद, लोकेशन मिल गई*\n\nहम आपको यहीं मैसेज करेंगे।",
  },
  ta: {
    whereOne: "📍 *உங்கள் {machine} எங்கே உள்ளது?*\n\nகீழே உள்ள பட்டனை அழுத்தி அதன் லொகேஷனை அனுப்புங்கள். நீங்கள் இப்போது வேறு இடத்தில் இருந்தால், மேப்பில் அந்த இடத்தைத் தேர்ந்தெடுங்கள்.",
    whereOthers: "📍 *உங்கள் {machine} எங்கே உள்ளது?*\n\nஉங்கள் {other} இருக்கும் அதே இடத்தில் உள்ளதா?",
    samePlace: "அதே இடம்",
    otherPlace: "வேறு இடம்",
    located: "✅ *நன்றி, லொகேஷன் கிடைத்தது*\n\nநாங்கள் இங்கேயே மெசேஜ் அனுப்புவோம்.",
  },
  kn: {
    whereOne: "📍 *ನಿಮ್ಮ {machine} ಎಲ್ಲಿದೆ?*\n\nಕೆಳಗಿನ ಬಟನ್ ಒತ್ತಿ ಅದರ ಲೊಕೇಶನ್ ಕಳುಹಿಸಿ. ನೀವು ಈಗ ಬೇರೆ ಕಡೆ ಇದ್ದರೆ, ಮ್ಯಾಪ್‌ನಲ್ಲಿ ಆ ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
    whereOthers: "📍 *ನಿಮ್ಮ {machine} ಎಲ್ಲಿದೆ?*\n\nನಿಮ್ಮ {other} ಇರುವ ಸ್ಥಳದಲ್ಲೇ ಇದೆಯೇ?",
    samePlace: "ಅದೇ ಸ್ಥಳ",
    otherPlace: "ಬೇರೆ ಸ್ಥಳ",
    located: "✅ *ಧನ್ಯವಾದ, ಲೊಕೇಶನ್ ಸಿಕ್ಕಿದೆ*\n\nನಾವು ಇಲ್ಲಿಯೇ ಮೆಸೇಜ್ ಕಳುಹಿಸುತ್ತೇವೆ.",
  },
};

const tooLong = Object.values(setup).flatMap((t) => [t.samePlace, t.otherPlace]).filter((s) => s.length > 20);
if (tooLong.length) throw new Error(`Longer than WhatsApp allows: ${tooLong.join(", ")}`);
