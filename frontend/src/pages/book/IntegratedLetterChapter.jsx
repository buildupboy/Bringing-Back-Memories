// 서간집 챕터 편집: 서간집의 편지지 고르기(LetterPaperPicker)를 그대로 가져와 책에 담긴 편지에 적용한다.
import { useState } from 'react';
import LetterPaperPicker from '../memories/LetterPaperPicker.jsx';

const paperOfItem = (item) => item.content?.paper;

// 책(draft) ↔ 서간집 편집기가 쓰는 book 모양 { letterPaper, letters:[{id,title,text,paper?}] }
export function toLetterBook(draft) {
  return {
    letterPaper: draft.letterPaper,
    letters: (draft.items || []).filter((item) => item.type === 'letter')
      .map((item) => ({ id: item.id, title: item.title, text: item.body || item.content?.text || '', ...(paperOfItem(item) ? { paper: paperOfItem(item) } : {}) })),
  };
}

// 편집기가 바꾼 book 을 책(draft)에 돌려 쓴다. 항목과 그 항목의 쪽 모두에 편지지를 넣는다.
export function applyLetterBook(draft, next) {
  const byId = new Map(next.letters.map((letter) => [letter.id, letter.paper]));
  const withPaper = (content, paper) => { const { paper: _old, ...rest } = content || {}; return paper ? { ...rest, paper } : rest; };
  return {
    ...draft,
    letterPaper: next.letterPaper,
    items: draft.items.map((item) => (item.type === 'letter' && byId.has(item.id) ? { ...item, content: withPaper(item.content, byId.get(item.id)) } : item)),
    pages: draft.pages.map((page) => (page.type === 'letter' && byId.has(page.itemId) ? { ...page, content: withPaper(page.content, byId.get(page.itemId)) } : page)),
  };
}

export default function IntegratedLetterChapter({ draft, setDraft }) {
  const book = toLetterBook(draft);
  const [letterId, setLetterId] = useState('');
  if (!book.letters.length) return null;
  const letter = book.letters.find((item) => item.id === letterId);
  const setBook = (update) => setDraft((current) => applyLetterBook(current, typeof update === 'function' ? update(toLetterBook(current)) : update));
  return (
    <section className="integrated-book__chapter-edit" aria-label="서간집 챕터 편집">
      <h4>서간집 챕터 · 편지지</h4>
      <details open><summary>편지별 편지지 설정</summary>
        <label className="memory__field">편지 선택
          <select value={letterId} onChange={(event) => setLetterId(event.target.value)}>
            <option value="">편지 선택</option>
            {book.letters.map((item) => <option key={item.id} value={item.id}>{item.title || '제목 없음'}</option>)}
          </select>
        </label>
        {letter && <LetterPaperPicker book={book} letter={letter} setBook={setBook} />}
      </details>
      <LetterPaperPicker book={book} setBook={setBook} all />
    </section>
  );
}
