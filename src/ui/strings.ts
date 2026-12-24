import type { Lang } from '../core/words';

/** Every word on the page, Hindi and English side by side. */
export const STRINGS = {
  title: ['छूकर देखो', 'Feel it first'],
  lead: ['पाठ्यपुस्तक का चित्र, जिसे उँगलियों से पढ़ा जा सके। सब कुछ आपके ही कंप्यूटर पर होता है; कुछ भी कहीं भेजा नहीं जाता।', 'A textbook diagram that fingers can read. Everything happens on your own computer; nothing is sent anywhere.'],
  other: ['English', 'हिन्दी'],
  eye: ['आँख से', 'With the eye'],
  finger: ['उँगली से', 'With the finger'],
  book: ['किताब जैसा चित्र', 'As the book prints it'],
  ours: ['उँगलियों के लिए चित्र', 'Made for fingers'],
  sound: ['आवाज़', 'Sound'],
  tryIt: ['समकोण ढूँढ़िए। यह एक अंदाज़ा है, वह नहीं जो कोई नेत्रहीन महसूस करता है। असली पन्ना आँख बंद करके छूइए; बेहतर है, अपने विद्यार्थी से पूछिए।', 'Find the right angle. This is an estimate, not what a blind person feels. Close your eyes and try the real sheet; better, ask your student.'],
  canvas: ['चित्र। तीर वाली कुंजियों से उँगली चलाइए, Shift के साथ धीरे। H: कहाँ हूँ। N: अगली चीज़। Esc: बाहर।', 'The sheet. Arrow keys move a finger, slower with Shift. H: where am I. N: next thing. Esc: leave.'],
  nothing: ['खाली जगह', 'bare sheet'],
  names: ['हिस्सों के नाम', 'Name the parts'],
  list: ['पन्ने पर क्या है', 'What is on the sheet'],
  corners: ['कोने (मिमी में, बाएँ से और ऊपर से)', 'Corners (mm from the left and from the top)'],
  corner: ['कोना', 'Corner'],
  across: ['बाएँ से', 'from left'],
  down: ['ऊपर से', 'from top'],
  changed: ['उँगलियों के लिए हमने क्या किया', 'What we changed for the fingers'],
  make: ['बनाइए', 'Make it'],
  stl: ['3D प्रिंटर की फ़ाइल (STL)', 'File for a 3D printer (STL)'],
  stlHelp: ['प्लास्टिक की प्लेट। आम प्रिंटर पर लगभग एक घंटा, तेज़ प्रिंटर पर कोई 15 मिनट (यह अंदाज़ा है, अभी छापकर देखा नहीं गया)।', 'A plastic plate. About an hour on an ordinary printer, about 15 minutes on a fast one (an estimate from a slicer; nothing has been printed yet).'],
  making: ['फ़ाइल बन रही है…', 'Making the file…'],
  made: ['फ़ाइल तैयार है।', 'The file is ready.'],
  failed: ['फ़ाइल नहीं बन पाई। पन्ना दोबारा खोलकर कोशिश कीजिए।', 'The file could not be made. Reload the page and try again.'],
  onSheet: ['पन्ने पर', 'on the sheet'],
  inKey: ['कुंजी में, पन्ने पर', 'in the key; on the sheet'],
  noRoom: ['सिर्फ़ कुंजी में', 'only in the key'],
  cells: ['खाने', 'cells'],
  go: ['वहाँ ले चलिए', 'Go to it'],
} as const;

export type Key = keyof typeof STRINGS;
export const say = (lang: Lang, key: Key) => STRINGS[key][lang === 'hi' ? 0 : 1];
