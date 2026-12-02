export const LETTER_PAPERS = [
  { id: 'white', label: '흰 종이' },
  { id: 'cream', label: '따뜻한 크림' },
  { id: 'lined', label: '줄 편지지' },
  { id: 'border', label: '테두리' },
];

export function letterPaper(book, letter) {
  const id = letter?.paper ?? book?.letterPaper;
  return LETTER_PAPERS.some(paper => paper.id === id) ? id : 'white';
}
