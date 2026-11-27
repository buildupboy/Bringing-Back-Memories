// 현대 한글 음절을 초성·중성·종성으로 분해한다. 조합 가능성만 측정하며 품질을 보장하지 않는다.
export const INITIALS = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
export const MEDIALS = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
export const FINALS = [...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];

export function handwritingCoverage(text) {
  const found = { initial: new Set(), medial: new Set(), final: new Set() };
  const syllables = new Set();
  for (const char of text.normalize('NFC')) {
    const code = char.codePointAt(0) - 0xac00;
    if (code < 0 || code >= 11172) continue;
    syllables.add(char);
    found.initial.add(INITIALS[Math.floor(code / 588)]);
    found.medial.add(MEDIALS[Math.floor(code % 588 / 28)]);
    const final = code % 28;
    if (final) found.final.add(FINALS[final - 1]);
  }
  return { syllableCount: syllables.size, groups: [
    { label: '초성', total: INITIALS.length, found: found.initial.size, missing: INITIALS.filter(char => !found.initial.has(char)) },
    { label: '중성', total: MEDIALS.length, found: found.medial.size, missing: MEDIALS.filter(char => !found.medial.has(char)) },
    { label: '종성', total: FINALS.length, found: found.final.size, missing: FINALS.filter(char => !found.final.has(char)) },
  ] };
}
