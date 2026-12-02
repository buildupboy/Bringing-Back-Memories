export default function HandwrittenText({ text = '', glyphs = [] }) {
  const byCharacter = new Map(glyphs.filter(glyph => glyph?.label && glyph?.data).map(glyph => [glyph.label.normalize('NFC'), glyph.data]));
  return <span aria-label={text}>{Array.from(text.normalize('NFC')).map((char, index) => {
    const image = byCharacter.get(char);
    return image ? <img key={index} src={image} alt="" className="memory__handwritten-glyph" /> : <span key={index}>{char}</span>;
  })}</span>;
}
