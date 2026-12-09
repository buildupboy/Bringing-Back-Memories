import { glyphMap } from './handwritingText.js';

export default function HandwrittenText({ text = '', glyphs = [], highlightMissing = false }) {
  const byCharacter = glyphMap(glyphs);
  return <span aria-label={text}>{Array.from(text.normalize('NFC')).map((char, index) => {
    const glyph = byCharacter.get(char);
    return glyph ? <img key={index} src={glyph.data} alt="" className="memory__handwritten-glyph" /> : <span key={index} className={highlightMissing && /^[가-힣]$/u.test(char) ? 'handwriting-missing' : undefined}>{char}</span>;
  })}</span>;
}
