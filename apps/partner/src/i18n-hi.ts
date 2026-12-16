/**
 * Hindi for the shop app, keyed by the English sentence (see i18n.tsx).
 * Simple everyday Hindi as spoken in shops; common words like order, menu, OTP and staff
 * stay as people say them. Grouped by screen.
 */
export const HI: Record<string, string> = {
  // ---------- Frame: menu, tabs, Open/Closed, banners ----------
  Orders: 'ऑर्डर',
  Menu: 'मेन्यू',
  Earnings: 'कमाई',
  More: 'और',
  Owner: 'मालिक',
  Staff: 'स्टाफ',
  owner: 'मालिक',
  staff: 'स्टाफ',
  Open: 'खुली',
  Closed: 'बंद',
  'Taking orders': 'ऑर्डर ले रहे हैं',
  'Not taking orders': 'ऑर्डर नहीं ले रहे',
  'Shop open': 'दुकान खुली',
  'Order sound is off.': 'ऑर्डर की आवाज़ बंद है।',
  'Tap here to turn it on.': 'चालू करने के लिए यहाँ दबाएँ।',
  '1 new order': '1 नया ऑर्डर',
  '{n} new orders': '{n} नए ऑर्डर',
  ': accept or reject to stop the ring': ': घंटी बंद करने के लिए मंज़ूर करें या मना करें',
  "Closed: students can't order from you right now.": 'बंद: अभी छात्र आपसे ऑर्डर नहीं कर सकते।',
  ' Your hours: {open} to {close}.': ' आपका समय: {open} से {close} तक।',
  'Busy mode: +{n} min on delivery time until {time}':
    'व्यस्त मोड: {time} तक डिलीवरी समय में +{n} मिनट',
  'Demo with sample data. Nothing is saved; refresh to start again.':
    'नमूना डेटा वाला डेमो। कुछ सेव नहीं होता; दोबारा शुरू करने के लिए पेज रीफ़्रेश करें।',
  '+ New student order': '+ नया छात्र ऑर्डर',

  // ---------- Login ----------
  'Orders from students near you, at a lower commission.': 'आपके पास के छात्रों से ऑर्डर, कम कमीशन पर।',
  'New orders show up by themselves': 'नए ऑर्डर अपने आप दिखते हैं',
  'Switch items in or out of stock in one tap': 'एक टैप में आइटम स्टॉक में या ख़त्म करें',
  'Momu riders pick up from your counter': 'Momu राइडर आपके काउंटर से ऑर्डर ले जाते हैं',
  'Log in to your shop': 'अपनी दुकान में लॉग इन करें',
  'Enter the OTP': 'OTP डालें',
  'Shop phone number': 'दुकान का फ़ोन नंबर',
  '10-digit number': '10 अंकों का नंबर',
  'Use the number Momu registered for your shop.':
    'वही नंबर डालें जो Momu ने आपकी दुकान के लिए दर्ज किया है।',
  'Demo test numbers (fake):': 'डेमो टेस्ट नंबर (नकली):',
  'shop owner': 'मालिक',
  'another shop': 'दूसरी दुकान',
  'momo shop': 'मोमो की दुकान',
  'Sending…': 'भेज रहे हैं…',
  'Send OTP': 'OTP भेजें',
  'Enter the 6-digit OTP sent to +91 {phone}': '+91 {phone} पर भेजा गया 6 अंकों का OTP डालें',
  'Test mode: your OTP is': 'टेस्ट मोड: आपका OTP है',
  '(a real shop gets it by SMS)': '(असली दुकान को यह SMS से मिलता है)',
  'The OTP works for 5 minutes. (Test mode: it is printed in the API terminal.)':
    'OTP 5 मिनट तक चलता है। (टेस्ट मोड: यह API टर्मिनल में छपता है।)',
  'Checking…': 'जाँच रहे हैं…',
  'Verify and log in': 'जाँचें और लॉग इन करें',
  'Change number': 'नंबर बदलें',

  // ---------- More ----------
  'You are logged in as the {role}.': 'आप {role} के रूप में लॉग इन हैं।',
  'Packaging per order': 'हर ऑर्डर पर पैकिंग',
  'Usual cooking time': 'आम तौर पर बनाने का समय',
  'Not set': 'तय नहीं',
  'Opening hours': 'खुलने का समय',
  'No limit': 'कोई सीमा नहीं',
  'Most orders at one time': 'एक साथ ज़्यादा से ज़्यादा ऑर्डर',
  '{n} min': '{n} मिनट',
  'Shop status': 'दुकान की स्थिति',
  'Open or closed, busy mode and order limit': 'खुली या बंद, व्यस्त मोड और ऑर्डर की सीमा',
  'Shop profile': 'दुकान की प्रोफ़ाइल',
  'Opening hours and usual cooking time': 'खुलने का समय और बनाने का समय',
  'Add or remove the phones of people who take orders': 'ऑर्डर लेने वालों के फ़ोन जोड़ें या हटाएँ',
  'Set up this device': 'यह डिवाइस सेट करें',
  'Order sound, notifications, keep the screen on': 'ऑर्डर की आवाज़, नोटिफ़िकेशन, स्क्रीन चालू रखना',
  Help: 'मदद',
  'Common questions and Report a problem': 'आम सवाल और समस्या बताएँ',
  'Log out': 'लॉग आउट',
  'Language / भाषा': 'भाषा / Language',
  'Hindi or English, on this device': 'इस डिवाइस पर हिंदी या अंग्रेज़ी',

  // ---------- Messages from the server (most common) ----------
  'Something went wrong': 'कुछ गड़बड़ हो गई',
  'Please log in': 'कृपया लॉग इन करें',
  'This number is not registered for a shop. Call Momu to join':
    'यह नंबर किसी दुकान के लिए दर्ज नहीं है। जुड़ने के लिए Momu को कॉल करें',
  'Wrong OTP. Try again': 'गलत OTP। फिर से कोशिश करें',
  'OTP expired. Ask for a new one': 'OTP का समय ख़त्म हो गया। नया OTP मँगाएँ',
  'Too many wrong tries. Try again later': 'बहुत बार गलत कोशिश हुई। थोड़ी देर बाद कोशिश करें',
  'Only the shop owner can do this': 'यह सिर्फ़ दुकान का मालिक कर सकता है',
  'This account is not active': 'यह खाता चालू नहीं है',
};
