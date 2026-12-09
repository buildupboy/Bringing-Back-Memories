// Original samples take precedence over approved generated versions.
export function glyphMap(glyphs = []) {
  const result = new Map();
  for (const glyph of glyphs || []) {
    if (!glyph?.label || !glyph?.data) continue;
    const label = glyph.label.normalize('NFC');
    const previous = result.get(label);
    if (!previous || previous.source === 'ai' || glyph.source !== 'ai') result.set(label, glyph);
  }
  return result;
}

export function handwritingCoverageForText(text = '', glyphs = []) {
  const available = glyphMap(glyphs);
  const characters = [...new Set(Array.from(text.normalize('NFC')).filter(char => /^[가-힣]$/u.test(char)))];
  return { present: characters.filter(char => available.has(char)), missing: characters.filter(char => !available.has(char)) };
}
