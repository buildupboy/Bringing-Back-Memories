export function splitCharacters(text) {
  const chars = Array.from(String(text || '').normalize('NFC').replace(/\s/gu, ''));
  if (chars.length < 2 || chars.length > 20 || chars.some(char => !/^[가-힣]$/u.test(char))) throw new Error('나눌 한글을 2~20자 입력해 주세요.');
  return chars;
}

export function splitRanges(width, cuts, count) {
  if (!Number.isInteger(width) || width < count || cuts.length !== count - 1) throw new Error('글자 사이 경계선을 모두 지정해 주세요.');
  const boundaries = cuts.map(value => Math.round(value * width / 100));
  const edges = [0, ...boundaries, width];
  if (edges.some((edge, i) => !Number.isFinite(edge) || i > 0 && edge <= edges[i - 1])) throw new Error('경계선이 겹치지 않도록 조절해 주세요.');
  return edges.slice(0, -1).map((start, i) => ({ start, end: edges[i + 1] }));
}
