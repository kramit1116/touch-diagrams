import type { Lang } from './words';

/** Half a page for the teacher: how to put the sheet into a student's hands. */
export const together = (lang: Lang): string[] => (lang === 'hi' ? [
  'कटा हुआ कोना ऊपर बाईं ओर रखिए।',
  'पहले दोनों हाथों से पूरा पन्ना घूम लेने दीजिए। कुछ मत बताइए।',
  'फिर सबसे लंबी रेखा पर उँगली रखवाइए और पूछिए: यह कहाँ तक जाती है?',
  'उसके बाद बाक़ी रेखाएँ, और आख़िर में नाम पढ़िए।',
  'जो समझ न आए, उसे पन्ने पर लिख लीजिए। अगली बार वह बदला जा सकता है।',
] : [
  'Put the cut corner at the top left.',
  'First let both hands go over the whole sheet. Say nothing.',
  'Then rest a finger on the longest line and ask: how far does it go?',
  'After that the other lines, and the names last.',
  'Note on the sheet what did not make sense. It can be changed next time.',
]);
