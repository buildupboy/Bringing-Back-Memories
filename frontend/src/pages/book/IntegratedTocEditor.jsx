// 목차 추가하기: 추가할 챕터를 고르고, 목차 이름을 쓰고, 그 챕터의 쪽을 여러 개 골라 목차 줄을 더한다. 더하면 목차 쪽에 바로 반영된다.
// 줄은 가리키는 쪽을 기억하므로 쪽을 옮겨도 번호가 따라간다.
import { useState } from 'react';
import { seedTocLines } from './integratedBook.js';

export default function IntegratedTocEditor({ draft, setDraft, toc, setNotice }) {
  const [open, setOpen] = useState(true); // 접었다 폈다
  const [chapter, setChapter] = useState('');
  const [name, setName] = useState('');
  const [picked, setPicked] = useState(() => new Set());
  // 챕터의 쪽: 목차 항목의 시작 쪽부터 다음 챕터 시작 전까지
  const rangeOf = (label) => {
    const at = toc.findIndex((entry) => entry.chapter === label);
    if (at < 0) return [];
    const from = toc[at].page - 1;
    const to = at + 1 < toc.length ? toc[at + 1].page - 1 : draft.pages.length;
    return draft.pages.slice(from, to).map((page, i) => ({ id: page.id, number: from + i + 1 }));
  };
  const chapterPages = rangeOf(chapter);
  const mine = (draft.tocLines || []).filter((line) => String(line.id).startsWith('toc-'));
  // 이미 내가 만든 목차에 들어간 쪽은 다시 고를 수 없다
  const usedIds = new Set(mine.flatMap((line) => line.pageIds || []));
  const freePages = chapterPages.filter((entry) => !usedIds.has(entry.id));
  const choose = (label) => { setChapter(label); setPicked(new Set()); };
  const toggle = (id) => setPicked((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const add = () => {
    const pageIds = freePages.filter((entry) => picked.has(entry.id)).map((entry) => entry.id);
    if (!chapter || !name.trim() || !pageIds.length) return;
    setDraft((d) => ({ ...d, tocLines: [...(d.tocLines || seedTocLines(toc, d.items, d.pages)), { id: `toc-${Date.now().toString(36)}`, level: 1, title: name.trim(), pageIds }] }));
    setNotice?.('목차에 추가했어요. 위 목차에 바로 반영됐어요.');
    setName(''); setPicked(new Set());
  };
  const removeLine = (id) => setDraft((d) => ({ ...d, tocLines: d.tocLines.filter((line) => line.id !== id) }));
  return <section className="integrated-book__card integrated-book__toc-editor">
    <button type="button" className="integrated-book__fold" aria-expanded={open} onClick={() => setOpen((value) => !value)}><h3>목차 추가하기</h3><span aria-hidden="true">{open ? '접기 ▴' : '펼치기 ▾'}</span></button>
    {open && <>
    <div className="integrated-book__toc-add-form">
      <label>추가할 챕터 선택하기<select value={chapter} onChange={(event) => choose(event.target.value)}><option value="">챕터를 골라 주세요</option>{toc.map((entry) => <option key={entry.chapter} value={entry.chapter}>{entry.chapter}</option>)}</select></label>
      {chapter && <>
        <label>목차 이름<input value={name} maxLength={30} onChange={(event) => setName(event.target.value)} placeholder="예: 봄 소풍" /></label>
        <div className="integrated-book__toc-pick-head"><strong>페이지 선택하기</strong><span>{picked.size}쪽 선택됨</span>
          <button type="button" onClick={() => setPicked(new Set(picked.size === freePages.length ? [] : freePages.map((entry) => entry.id)))}>{picked.size === freePages.length ? '모두 해제' : '모두 선택'}</button></div>
        <div className="integrated-book__toc-pick-grid">{chapterPages.map((entry) => { const used = usedIds.has(entry.id); return <button type="button" key={entry.id} className={used ? 'is-used' : ''} disabled={used} title={used ? '이미 목차에 들어간 쪽이에요' : undefined} aria-pressed={picked.has(entry.id)} onClick={() => toggle(entry.id)}>{entry.number}쪽</button>; })}</div>
        {chapterPages.length > freePages.length && <small className="integrated-book__toc-used-note">회색 쪽은 이미 목차에 들어가서 고를 수 없어요.</small>}
        <div className="integrated-book__toc-form-actions"><button type="button" disabled={!name.trim() || !picked.size} onClick={add}>목차에 추가</button></div>
      </>}
    </div>
    {mine.length > 0 && <div className="integrated-book__toc-mine"><small>추가한 목차 (×를 누르면 지워져요)</small>
      <div>{mine.map((line) => <span key={line.id}>{line.title}<button type="button" aria-label={`${line.title} 지우기`} onClick={() => removeLine(line.id)}>×</button></span>)}</div></div>}
    {draft.tocLines && <div className="integrated-book__toc-save"><button type="button" onClick={() => { setDraft((d) => ({ ...d, tocLines: null })); setNotice?.('자동 목차로 되돌렸어요.'); }}>자동 목차로 되돌리기</button></div>}
    </>}
  </section>;
}
