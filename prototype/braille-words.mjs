import { writeFileSync, mkdirSync } from 'node:fs';
import { toBraille, asUnicode } from './braille.js';
const hi = `त्रिभुज आधार ऊँचाई शीर्ष शीर्षलंब कर्ण कोण समकोण भुजा वृत्त केंद्र त्रिज्या व्यास जीवा रेखा बिंदु अक्ष मूल क्षेत्रफल परिमाप घन बेलन शंकु गोला
ग्राफ़ समय दूरी चाल ताप परिपथ बैटरी बल्ब स्विच तार प्रतिरोध धारा विद्युत चुंबक दर्पण लेंस किरण प्रकाश छाया
कोशिका केंद्रक झिल्ली रिक्तिका भित्ति हरितलवक पत्ती जड़ तना फूल फल बीज आँख पुतली रेटिना कॉर्निया लेंस तंत्रिका हृदय फेफड़ा मस्तिष्क
जलचक्र बादल वर्षा वाष्पीकरण संघनन समुद्र नदी पर्वत झील भूजल सूर्य चंद्रमा पृथ्वी ग्रह तारा ऋतु उत्तर दक्षिण पूर्व पश्चिम राज्य राजधानी
ज्ञान विज्ञान यज्ञ कक्षा क्षय पढ़ना बड़ा गाढ़ा ज़मीन फ़सल क़लम ख़ून ग़लत कई गई गऊ आओ इकाई भाई नई दुःख प्रातः डॉक्टर ऑक्सीजन कार्बन औषधि ऐनक ओस एक
९० 90 ४५ १०० 3 ५ सेमी`.split(/\s+/).filter(Boolean);
const en = 'triangle base height angle A B C ABC PQ 90 45 cell nucleus wall lens iris pupil cloud rain sea sun river north x y time speed 5 cm 3a 12 battery bulb switch Delhi'.split(' ');
mkdirSync('out', { recursive: true });
writeFileSync('out/ours.json', JSON.stringify([...hi.map((w) => ['hi', w]), ...en.map((w) => ['en', w])].map(([l, w]) => [l, w, asUnicode(toBraille(w).cells), toBraille(w).unknown])));
