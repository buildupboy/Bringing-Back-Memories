import { useEffect, useState } from 'react';
import { LETTER_PAPERS, letterPaper } from './letterPaper.js';
import './letterPaper.css';
import './LetterPaperPicker.css';

export default function LetterPaperPicker({ book, letter, setBook, all = false }) {
  const [selected, setSelected] = useState(() => letterPaper(book, letter));
  useEffect(() => setSelected(letterPaper(book, letter)), [book.letterPaper, letter?.id, letter?.paper]);
  const applyOne = () => setBook(current => ({ ...current, letters: current.letters.map(item => item.id === letter.id ? { ...item, paper: selected } : item) }));
  const applyAll = () => setBook(current => ({ ...current, letterPaper: selected }));
  const applyUnified = () => setBook(current => ({ ...current, letterPaper: selected, letters: current.letters.map(({ paper, ...item }) => item) }));
  const resetOne = () => setBook(current => ({ ...current, letters: current.letters.map(item => { if (item.id !== letter.id) return item; const { paper, ...rest } = item; return rest; }) }));
  return <section className="letter-paper-picker"><h3>{all ? '전체 기본 편지지' : '선택한 편지 한 통의 편지지'}</h3><p>{all ? '편지별로 따로 지정하지 않은 편지에 적용돼요. 원본 사진은 그대로 보여요.' : '여기서 고른 디자인은 선택한 편지 한 통에만 적용돼요. 원본 사진은 그대로 보여요.'}</p>
    <div className="letter-paper-picker__choices" role="group" aria-label="편지지 디자인">
      {LETTER_PAPERS.map(paper => <button type="button" key={paper.id} aria-pressed={selected === paper.id} onClick={() => setSelected(paper.id)}><span className={`letter-paper-picker__swatch letter-paper--${paper.id}`} /><span>{paper.label}</span></button>)}
    </div>
    <div className={`letter-paper-picker__preview letter-paper--${selected}`}><strong>{letter?.title || '편지 제목'}</strong><p>{letter?.text?.trim() || '여기에 편지 내용이 표시돼요.'}</p></div>
    <div className="letter-paper-picker__actions">{all ? <><button type="button" className="memory__secondary" onClick={applyAll}>기본 편지지로 적용</button><button type="button" className="memory__secondary" onClick={applyUnified}>모든 편지에 통일하기</button></> : <><button type="button" className="memory__secondary" onClick={applyOne}>이 편지에 적용</button><button type="button" className="memory__secondary" onClick={resetOne}>전체 기본값으로 되돌리기</button></>}</div><p>{all ? '‘모든 편지에 통일하기’를 누르면 편지별 설정을 지우고 이 디자인으로 맞춰요.' : '이 편지의 설정이 전체 기본값보다 우선해요.'}</p>
    <p role="status">현재 적용: {LETTER_PAPERS.find(paper => paper.id === letterPaper(book, letter))?.label}</p>
  </section>;
}
