// Only attach labels if every line and character count agrees with the crops.
export function matchOcrRows(rows, fileIndex, text) {
  const next = rows.map(row => ({ ...row, candidates: row.candidates.map(candidate => ({ ...candidate })) }));
  const lines = String(text || '').split(/\r?\n/).map(value => Array.from(value.normalize('NFC')).filter(char => !/\s/u.test(char)));
  const matching = next.filter(row => row.fileIndex === fileIndex);
  if (!text?.trim() || lines.length !== matching.length || matching.some((row, i) => row.candidates.length !== lines[i].length)) return { rows: next, matched: 0 };
  let matched = 0;
  matching.forEach((row, i) => row.candidates.forEach((candidate, j) => { candidate.label = lines[i][j]; matched++; }));
  return { rows: next, matched };
}

export function normalizeGlyphLabel(value) {
  const label = String(value || '').normalize('NFC').trim();
  if (!/^[가-힣]$/u.test(label)) throw new Error('완성된 한글 한 글자만 입력해 주세요. 숫자와 문장부호는 저장할 수 없어요.');
  return label;
}
